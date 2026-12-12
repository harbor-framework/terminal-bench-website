import {
  PARETO_AXES,
  type ParetoAxisId,
  type ParetoScaleMode,
} from '@/components/charts/pareto-axes';

export type ParetoAxisScale = {
  mode: ParetoScaleMode;
  min: number;
  max: number;
  ticks: number[];
  minorTicks: number[];
  /** Maps a domain value to a pixel offset in `[0, span]`. */
  scale: (value: number) => number;
};

const MIN_MAJOR_TICK_GAP_PX = 58;
const MIN_MINOR_TICK_GAP_PX = 6;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_SEC = 3600;
const MINUTE_SEC = 60;

export function niceTicks(min: number, max: number, count: number): number[] {
  if (!(max > min) || count < 2) return [min, max];
  const span = max - min;
  const step = span / (count - 1);
  const raw = 10 ** Math.floor(Math.log10(step));
  const err = step / raw;
  const niceStep =
    err >= 7.5 ? 10 * raw : err >= 3.5 ? 5 * raw : err >= 1.5 ? 2 * raw : raw;
  const niceMin = Math.floor(min / niceStep) * niceStep;
  const niceMax = Math.ceil(max / niceStep) * niceStep;
  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + niceStep * 0.5; v += niceStep) {
    ticks.push(Math.round(v * 1e6) / 1e6);
  }
  return ticks;
}

function dateTicks(min: number, max: number, count: number): number[] {
  if (!(max > min) || count < 2) return [min, max];
  const ticks: number[] = [];
  for (let i = 0; i < count; i++) {
    ticks.push(min + ((max - min) * i) / (count - 1));
  }
  return ticks;
}

export function buildLinearTicks(
  axisId: ParetoAxisId,
  values: number[],
  padRatio: number,
  targetCount = 5,
): number[] {
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const pad = (maxV - minV) * padRatio || Math.abs(maxV) * 0.05 || 1;

  if (axisId === 'release_date') {
    const datePad = maxV > minV ? DAY_MS * 2 : DAY_MS * 7;
    return dateTicks(minV - datePad, maxV + datePad, Math.max(2, targetCount));
  }

  if (axisId === 'time' && maxV >= HOUR_SEC) {
    const stepsHours = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
    const step =
      stepsHours.find((hours) => (maxV * 1.05) / (hours * HOUR_SEC) <= targetCount + 1) ??
      2000;
    const hi = Math.ceil((maxV * 1.05) / (step * HOUR_SEC)) * step * HOUR_SEC;
    const ticks: number[] = [];
    for (let v = 0; v <= hi; v += step * HOUR_SEC) ticks.push(v);
    return ticks;
  }

  let lo = minV - pad;
  let hi = maxV + pad;
  if (axisId === 'accuracy') {
    lo = Math.max(0, lo);
    hi = Math.min(100, hi);
  } else if (axisId === 'cost' || axisId === 'tokens' || axisId === 'time') {
    lo = Math.max(0, lo);
  }

  return niceTicks(lo, hi, targetCount);
}

function logUnitForAxis(axisId: ParetoAxisId, maxValue: number): number {
  if (axisId !== 'time') return 1;
  if (maxValue >= HOUR_SEC) return HOUR_SEC;
  if (maxValue >= MINUTE_SEC) return MINUTE_SEC;
  return 1;
}

function collectLogCandidates(
  minLog: number,
  maxLog: number,
  unit: number,
  multiples: readonly number[],
): number[] {
  const ticks: number[] = [];
  const startPow = Math.floor(minLog) - 1;
  const endPow = Math.ceil(maxLog) + 1;
  const eps = 1e-9;

  for (let power = startPow; power <= endPow; power++) {
    const base = 10 ** power;
    for (const multiple of multiples) {
      const scaled = multiple * base;
      const logVal = Math.log10(scaled);
      if (logVal >= minLog - eps && logVal <= maxLog + eps) {
        ticks.push(scaled * unit);
      }
    }
  }
  return ticks;
}

function hasMinPixelGap(
  ticks: number[],
  scale: (value: number) => number,
  minGap: number,
): boolean {
  for (let i = 1; i < ticks.length; i++) {
    if (scale(ticks[i]!) - scale(ticks[i - 1]!) < minGap) return false;
  }
  return true;
}

function buildLogScale(
  axisId: ParetoAxisId,
  values: number[],
  span: number,
): ParetoAxisScale {
  const minRaw = Math.min(...values);
  const maxRaw = Math.max(...values);
  const unit = logUnitForAxis(axisId, maxRaw);

  const low = Math.log10(minRaw / unit);
  const high = Math.log10(maxRaw / unit);
  const rawSpan = high - low;
  const pad =
    rawSpan < 0.25 ? (0.8 - rawSpan) / 2 : Math.max(rawSpan * 0.06, 0.06);
  const minLog = low - pad;
  const maxLog = high + pad;
  const logSpan = maxLog - minLog || 1;

  const scale = (value: number) =>
    ((Math.log10(Math.max(value, 1e-12) / unit) - minLog) / logSpan) * span;

  // Prefer richer 1-2-5 ticks when pixel spacing allows; fall back to 1-5,
  // then powers of 10 so tick labels never overlap at narrow viewports.
  const multipleSets: readonly (readonly number[])[] = [
    [1, 2, 5],
    [1, 5],
    [1],
  ];
  let ticks: number[] = [];
  for (const multiples of multipleSets) {
    const candidate = collectLogCandidates(minLog, maxLog, unit, multiples);
    if (candidate.length >= 2 && hasMinPixelGap(candidate, scale, MIN_MAJOR_TICK_GAP_PX)) {
      ticks = candidate;
      break;
    }
  }
  if (ticks.length < 2) {
    // Very narrow filtered span without two standard ticks: try finer steps.
    const fine = collectLogCandidates(minLog, maxLog, unit, [1, 1.5, 2, 3, 5, 7]);
    const filtered: number[] = [];
    for (const tick of fine) {
      if (
        filtered.length === 0 ||
        scale(tick) - scale(filtered[filtered.length - 1]!) >= MIN_MAJOR_TICK_GAP_PX
      ) {
        filtered.push(tick);
      }
    }
    ticks = filtered.length > 0 ? filtered : [minRaw, maxRaw];
  }

  const majorSet = new Set(ticks.map((t) => Math.round(t * 1e6)));
  const allSub = collectLogCandidates(
    minLog,
    maxLog,
    unit,
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
  );
  const minorTicks: number[] = [];
  let lastPx = -Infinity;
  for (const candidate of allSub) {
    const px = scale(candidate);
    if (majorSet.has(Math.round(candidate * 1e6))) {
      lastPx = px;
      continue;
    }
    if (px - lastPx >= MIN_MINOR_TICK_GAP_PX) {
      minorTicks.push(candidate);
      lastPx = px;
    }
  }

  return {
    mode: 'log',
    min: 10 ** minLog * unit,
    max: 10 ** maxLog * unit,
    ticks,
    minorTicks,
    scale,
  };
}

export function buildParetoXScale(
  axisId: ParetoAxisId,
  values: number[],
  span: number,
  requestedMode: ParetoScaleMode,
): ParetoAxisScale {
  const axis = PARETO_AXES[axisId];
  const minRaw = Math.min(...values);
  const useLog = requestedMode === 'log' && Boolean(axis.supportsLog) && minRaw > 0;

  if (useLog) {
    return buildLogScale(axisId, values, span);
  }

  const targetCount = span < 460 ? 4 : 5;
  const ticks = buildLinearTicks(axisId, values, 0.08, targetCount);
  const min = ticks[0]!;
  const max = ticks[ticks.length - 1]!;
  const domainSpan = max - min || 1;
  return {
    mode: 'linear',
    min,
    max,
    ticks,
    minorTicks: [],
    scale: (value: number) => ((value - min) / domainSpan) * span,
  };
}
