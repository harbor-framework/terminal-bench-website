"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  chartRowLabel,
  type ChartRowLabel,
} from "@/components/charts/chart-labels";
import {
  DEFAULT_PARETO_SCALE,
  PARETO_AXES,
  type ParetoAxisDef,
  type ParetoAxisId,
  type ParetoScaleMode,
} from "@/components/charts/pareto-axes";
import {
  placeParetoLabels,
  type LayoutPoint,
} from "@/components/charts/pareto-layout";
import {
  buildLinearTicks,
  buildParetoXScale,
} from "@/components/charts/pareto-scale";
import { RouterModelGlyph } from "@/components/leaderboard/router-model-indicator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  getAccessorValue,
  harborLeaderboardRowUrl,
  isRouterModel,
  type LeaderboardRow,
  type HomeBenchmark,
} from "@/lib/leaderboard";

export type ParetoDatum = {
  id: string;
  label: ChartRowLabel;
  x: number;
  y: number;
  /** 95% CI half-width on the y value, when the leaderboard provides one. */
  yCi: number | null;
  onFrontier: boolean;
  isRouter: boolean;
};

const MIN_WIDTH = 480;
const HEIGHT = 540;
// Below MIN_WIDTH the whole chart scales down with the viewport; lay it out
// on a shorter canvas there so the scaled result isn't disproportionately
// tall on thin screens.
const NARROW_HEIGHT = 440;
const MARGIN = { top: 24, right: 32, bottom: 54, left: 72 };
/** Half-side length of plot markers (squares). */
const DOT_HALF = 3.5;
const FRONTIER_DOT_HALF = 4.5;
const AXIS_TICK_FONT = 12;
const AXIS_TITLE_FONT = 12;

function isBetterOrEqual(
  a: number,
  b: number,
  prefer: ParetoAxisDef["prefer"],
): boolean {
  return prefer === "max" ? a >= b : a <= b;
}

function isStrictlyBetter(
  a: number,
  b: number,
  prefer: ParetoAxisDef["prefer"],
): boolean {
  return prefer === "max" ? a > b : a < b;
}

export function computeParetoFrontier(
  points: Omit<ParetoDatum, "onFrontier">[],
  xAxis: ParetoAxisDef,
  yAxis: ParetoAxisDef,
): Set<string> {
  const frontier = new Set<string>();
  for (const point of points) {
    const dominated = points.some(
      (other) =>
        other.id !== point.id &&
        isBetterOrEqual(other.x, point.x, xAxis.prefer) &&
        isBetterOrEqual(other.y, point.y, yAxis.prefer) &&
        (isStrictlyBetter(other.x, point.x, xAxis.prefer) ||
          isStrictlyBetter(other.y, point.y, yAxis.prefer)),
    );
    if (!dominated) frontier.add(point.id);
  }
  return frontier;
}

export function buildParetoData(
  rows: LeaderboardRow[],
  xAxisId: ParetoAxisId,
  yAxisId: ParetoAxisId,
): ParetoDatum[] {
  const xAxis = PARETO_AXES[xAxisId];
  const yAxis = PARETO_AXES[yAxisId];

  const points = rows
    .map((row) => {
      const x = xAxis.read(row);
      const y = yAxis.read(row);
      if (x == null || y == null) return null;
      const ci = getAccessorValue(row, "metrics.accuracy_ci95_half_width");
      const stderr = getAccessorValue(row, "metrics.accuracy_stderr");
      // Older leaderboards publish only the standard error.
      const halfWidth =
        typeof ci === "number" && ci > 0
          ? ci
          : typeof stderr === "number" && stderr > 0
            ? 1.96 * stderr
            : null;
      return {
        id: row.id,
        label: chartRowLabel(row),
        x,
        y,
        yCi: yAxisId === "accuracy" ? halfWidth : null,
        isRouter: isRouterModel(row),
      };
    })
    .filter((row): row is Omit<ParetoDatum, "onFrontier"> => row != null);

  const frontier = computeParetoFrontier(points, xAxis, yAxis);
  return points
    .map((point) => ({
      ...point,
      onFrontier: frontier.has(point.id),
    }))
    .sort((a, b) => a.x - b.x);
}

export type ParetoMarks = {
  whiskers: boolean;
  line: boolean;
  shade: boolean;
  model: boolean;
  agent: boolean;
  reasoning: boolean;
};

type ParetoScatterChartProps = {
  benchmark: HomeBenchmark;
  data: ParetoDatum[];
  xAxisId: ParetoAxisId;
  yAxisId: ParetoAxisId;
  scaleMode?: ParetoScaleMode;
  marks: ParetoMarks;
  className?: string;
};

type ActiveTip = {
  id: string;
  model: string;
  subtitle: string;
  onFrontier: boolean;
  isRouter: boolean;
  yValue: string;
  ciValue: string | null;
  xValue: string;
  cx: number;
  cy: number;
};

function Whisker({
  cx,
  yTop,
  yBottom,
  capHalf,
  className,
}: {
  cx: number;
  yTop: number;
  yBottom: number;
  capHalf: number;
  className: string;
}) {
  return (
    <g style={{ pointerEvents: "none" }}>
      <line
        x1={cx}
        x2={cx}
        y1={yTop}
        y2={yBottom}
        className={className}
        strokeWidth={1}
      />
      <line
        x1={cx - capHalf}
        x2={cx + capHalf}
        y1={yTop}
        y2={yTop}
        className={className}
        strokeWidth={1}
      />
      <line
        x1={cx - capHalf}
        x2={cx + capHalf}
        y1={yBottom}
        y2={yBottom}
        className={className}
        strokeWidth={1}
      />
    </g>
  );
}

export function ParetoScatterChart({
  benchmark,
  data,
  xAxisId,
  yAxisId,
  scaleMode = DEFAULT_PARETO_SCALE,
  className,
  marks,
}: ParetoScatterChartProps) {
  const [width, setWidth] = useState(MIN_WIDTH);
  const [containerWidth, setContainerWidth] = useState(MIN_WIDTH);
  // SSR can't measure, so the first paint would show the MIN_WIDTH chart
  // until hydration; keep it hidden until the client has measured once.
  const [measured, setMeasured] = useState(false);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  // Callback ref so the observer re-attaches whenever the plot node remounts
  // (the empty-data branch unmounts it; an effect with [] deps would never
  // re-observe and the chart would stay at MIN_WIDTH).
  const plotRef = useCallback((el: HTMLDivElement | null) => {
    resizeObserverRef.current?.disconnect();
    resizeObserverRef.current = null;
    if (!el) return;
    const update = () => {
      setWidth(Math.max(MIN_WIDTH, Math.floor(el.clientWidth)));
      setContainerWidth(Math.floor(el.clientWidth));
      setMeasured(true);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    resizeObserverRef.current = observer;
  }, []);
  const [active, setActive] = useState<ActiveTip | null>(null);
  const [tipOpen, setTipOpen] = useState(false);
  const xAxis = PARETO_AXES[xAxisId];
  const yAxis = PARETO_AXES[yAxisId];

  // Clear tip when axes or scale change so we don't show stale content.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setTipOpen(false);
      setActive(null);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [xAxisId, yAxisId, scaleMode]);

  const plotW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const chartHeight = containerWidth < MIN_WIDTH ? NARROW_HEIGHT : HEIGHT;
  const plotH = Math.max(0, chartHeight - MARGIN.top - MARGIN.bottom);

  const layout = useMemo(() => {
    if (data.length === 0) return null;

    const xs = data.map((d) => d.x);
    const ys = data.map((d) => d.y);
    const xScaleSpec = buildParetoXScale(xAxisId, xs, plotW, scaleMode);
    // Resolution rate always spans the full 0-100% scale.
    const yTicks =
      yAxisId === "accuracy"
        ? [0, 20, 40, 60, 80, 100]
        : buildLinearTicks(yAxisId, ys, 0.12);
    const yMin = yTicks[0]!;
    const yMax = yTicks[yTicks.length - 1]!;

    const xScale = (value: number) => MARGIN.left + xScaleSpec.scale(value);
    const yScale = (value: number) =>
      MARGIN.top + (1 - (value - yMin) / (yMax - yMin || 1)) * plotH;

    const frontier = data.filter((d) => d.onFrontier).sort((a, b) => a.x - b.x);
    const nonFrontier = data.filter((d) => !d.onFrontier);
    const frontierPolyline = frontier.map((d) => ({
      x: xScale(d.x),
      y: yScale(d.y),
    }));

    // Wash the unattained region up-left of the frontier (min-x, max-y charts).
    const washPath =
      frontier.length > 0 && xAxis.prefer === "min" && yAxis.prefer === "max"
        ? [
            `M ${MARGIN.left} ${MARGIN.top + plotH}`,
            `L ${MARGIN.left} ${MARGIN.top}`,
            `L ${MARGIN.left + plotW} ${MARGIN.top}`,
            `L ${MARGIN.left + plotW} ${yScale(frontier[frontier.length - 1]!.y)}`,
            ...[...frontier]
              .reverse()
              .map((d) => `L ${xScale(d.x)} ${yScale(d.y)}`),
            `L ${xScale(frontier[0]!.x)} ${MARGIN.top + plotH}`,
            "Z",
          ].join(" ")
        : null;

    const frontierLine =
      frontier.length > 1
        ? frontier
            .map(
              (datum, index) =>
                `${index === 0 ? "M" : "L"} ${xScale(datum.x)} ${yScale(datum.y)}`,
            )
            .join(" ")
        : null;

    const layoutPoints: LayoutPoint[] = data.map((datum) => {
      const model = marks.model ? datum.label.model : "";
      const agent = marks.agent && datum.label.agent ? datum.label.agent : "";
      const reasoning =
        marks.reasoning && datum.label.reasoning
          ? `(${datum.label.reasoning})`
          : "";
      const ci = marks.whiskers ? datum.yCi : null;
      return {
        id: datum.id,
        cx: xScale(datum.x),
        cy: yScale(datum.y),
        half: datum.onFrontier ? FRONTIER_DOT_HALF : DOT_HALF,
        onFrontier: datum.onFrontier,
        y: datum.y,
        yCiTop: ci != null ? yScale(Math.min(yMax, datum.y + ci)) : null,
        yCiBottom: ci != null ? yScale(Math.max(yMin, datum.y - ci)) : null,
        model,
        tail: [agent, reasoning].filter(Boolean).join(" "),
        agent: datum.label.agent,
        reasoning: datum.label.reasoning,
      };
    });

    const labels = placeParetoLabels(
      layoutPoints,
      {
        left: MARGIN.left,
        right: MARGIN.left + plotW,
        top: MARGIN.top,
        bottom: MARGIN.top + plotH,
      },
      marks.line ? frontierPolyline : [],
    );

    return {
      xScaleSpec,
      xScale,
      yTicks,
      yMin,
      yMax,
      yScale,
      frontier,
      nonFrontier,
      washPath,
      frontierLine,
      labels,
    };
  }, [
    data,
    marks.agent,
    marks.line,
    marks.model,
    marks.reasoning,
    marks.whiskers,
    plotH,
    plotW,
    scaleMode,
    xAxis.prefer,
    xAxisId,
    yAxis.prefer,
    yAxisId,
  ]);

  if (!layout) {
    return (
      <p className="px-4 py-16 text-center text-sm text-muted-foreground">
        No Pareto data to chart.
      </p>
    );
  }

  const {
    xScaleSpec,
    xScale,
    yTicks,
    yMin,
    yMax,
    yScale,
    frontier,
    nonFrontier,
    washPath,
    frontierLine,
    labels,
  } = layout;

  const baseXLabel = xAxis.axisLabel ?? xAxis.label;
  const xAxisTitle =
    xScaleSpec.mode === "log" ? `${baseXLabel} (log scale)` : baseXLabel;
  const formatXDetail = xAxis.formatDetail ?? xAxis.format;
  const formatYDetail = yAxis.formatDetail ?? yAxis.format;

  const topFrontier = frontier[frontier.length - 1] ?? null;
  const activeDatum =
    tipOpen && active ? data.find((d) => d.id === active.id) ?? null : null;
  const hasActive = activeDatum != null;

  const buildTip = (
    datum: ParetoDatum,
    cx: number,
    cy: number,
  ): ActiveTip => {
    const subtitleParts = [
      datum.label.agent,
      datum.label.reasoning && datum.label.reasoning !== "none"
        ? datum.label.reasoning
        : "",
    ].filter(Boolean);
    return {
      id: datum.id,
      model: datum.label.model,
      subtitle: subtitleParts.join(" · "),
      onFrontier: datum.onFrontier,
      isRouter: datum.isRouter,
      yValue: formatYDetail(datum.y),
      ciValue: datum.yCi != null ? `\u00b1${datum.yCi.toFixed(1)}%` : null,
      xValue: formatXDetail(datum.x),
      cx,
      cy,
    };
  };

  // Render non-frontier hit targets first so frontier points always win
  // pointer selection when two markers sit close together.
  const hitOrder = [...nonFrontier, ...frontier];

  return (
    <div className={className}>
      <div
        ref={plotRef}
        className="relative w-full overflow-hidden"
        // Below MIN_WIDTH the svg scales down via max-w-full; shrink the
        // wrapper with it so no dead space is reserved.
        style={{
          height: Math.round(chartHeight * Math.min(1, containerWidth / width)),
        }}
      >
        <svg
          style={measured ? undefined : { visibility: "hidden" }}
          viewBox={`0 0 ${width} ${chartHeight}`}
          width={width}
          height={chartHeight}
          role="img"
          aria-label={`Pareto scatter of ${yAxis.label} versus ${xAxisTitle}`}
          className="block h-auto max-w-full"
        >
          {/* Major gridlines */}
          {xScaleSpec.ticks.map((tick) => {
            const x = xScale(tick);
            if (x <= MARGIN.left + 2 || x >= MARGIN.left + plotW - 2) {
              return null;
            }
            return (
              <line
                key={`x-grid-${tick}`}
                x1={x}
                y1={MARGIN.top}
                x2={x}
                y2={MARGIN.top + plotH}
                className="stroke-border/80"
                strokeDasharray="2 4"
                strokeWidth={1}
              />
            );
          })}
          {yTicks.slice(1, -1).map((tick) => (
            <line
              key={`y-grid-${tick}`}
              x1={MARGIN.left}
              y1={yScale(tick)}
              x2={MARGIN.left + plotW}
              y2={yScale(tick)}
              className="stroke-border/80"
              strokeDasharray="2 4"
              strokeWidth={1}
            />
          ))}

          {/* Top subtle plot boundary line (100% ceiling) */}
          <line
            x1={MARGIN.left}
            y1={MARGIN.top}
            x2={MARGIN.left + plotW}
            y2={MARGIN.top}
            className="stroke-border/50"
            strokeWidth={1}
          />

          {/* Unattained region & Pareto frontier */}
          {marks.shade && washPath ? (
            <path d={washPath} className="fill-foreground/[0.035]" />
          ) : null}
          {marks.line && topFrontier && xAxis.prefer === "min" ? (
            <>
              <line
                x1={xScale(topFrontier.x)}
                y1={yScale(topFrontier.y)}
                x2={MARGIN.left + plotW}
                y2={yScale(topFrontier.y)}
                className="stroke-foreground/25"
                strokeDasharray="3 4"
                strokeWidth={1}
              />
              {MARGIN.left + plotW - xScale(topFrontier.x) > 48 ? (
                <text
                  x={MARGIN.left + plotW - 2}
                  y={yScale(topFrontier.y) - 6}
                  textAnchor="end"
                  className="fill-muted-foreground/70 font-normal"
                  fontSize={11}
                >
                  {formatYDetail(topFrontier.y)}
                </text>
              ) : null}
            </>
          ) : null}
          {marks.line && frontierLine ? (
            <path
              d={frontierLine}
              fill="none"
              className="stroke-foreground/80"
              strokeWidth={1.75}
              strokeLinejoin="round"
            />
          ) : null}

          {/* Axes & ticks */}
          <line
            x1={MARGIN.left}
            y1={MARGIN.top + plotH}
            x2={MARGIN.left + plotW}
            y2={MARGIN.top + plotH}
            className="stroke-muted-foreground/45"
            strokeWidth={1}
          />
          <line
            x1={MARGIN.left}
            y1={MARGIN.top}
            x2={MARGIN.left}
            y2={MARGIN.top + plotH}
            className="stroke-muted-foreground/45"
            strokeWidth={1}
          />

          {/* Minor logarithmic axis ticks */}
          {xScaleSpec.minorTicks.map((tick) => {
            const x = xScale(tick);
            return (
              <line
                key={`x-minor-${tick}`}
                x1={x}
                y1={MARGIN.top + plotH}
                x2={x}
                y2={MARGIN.top + plotH + 3.5}
                className="stroke-muted-foreground/35"
                strokeWidth={1}
              />
            );
          })}

          {/* Major X ticks & labels */}
          {xScaleSpec.ticks.map((tick) => {
            const x = xScale(tick);
            return (
              <g key={`x-tick-${tick}`}>
                <line
                  x1={x}
                  y1={MARGIN.top + plotH}
                  x2={x}
                  y2={MARGIN.top + plotH + 6}
                  className="stroke-muted-foreground/55"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={MARGIN.top + plotH + 20}
                  textAnchor="middle"
                  className="fill-muted-foreground font-normal"
                  fontSize={AXIS_TICK_FONT}
                >
                  {xAxis.format(tick)}
                </text>
              </g>
            );
          })}

          {/* Major Y ticks & labels */}
          {yTicks.map((tick) => {
            const y = yScale(tick);
            return (
              <g key={`y-tick-${tick}`}>
                <line
                  x1={MARGIN.left - 5}
                  y1={y}
                  x2={MARGIN.left}
                  y2={y}
                  className="stroke-muted-foreground/55"
                  strokeWidth={1}
                />
                <text
                  x={MARGIN.left - 10}
                  y={y}
                  textAnchor="end"
                  dominantBaseline="central"
                  className="fill-muted-foreground font-normal"
                  fontSize={AXIS_TICK_FONT}
                >
                  {yAxis.format(tick)}
                </text>
              </g>
            );
          })}

          {/* Axis titles */}
          <text
            x={MARGIN.left + plotW / 2}
            y={chartHeight - 10}
            textAnchor="middle"
            className="fill-muted-foreground font-normal"
            fontSize={AXIS_TITLE_FONT}
          >
            {xAxisTitle}
          </text>
          <g transform={`translate(16 ${MARGIN.top + plotH / 2}) rotate(-90)`}>
            <text
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-muted-foreground font-normal"
              fontSize={AXIS_TITLE_FONT}
            >
              {yAxis.label}
            </text>
          </g>

          {/* Non-frontier whiskers (subtle) */}
          {marks.whiskers
            ? nonFrontier.map((datum) => {
                if (datum.yCi == null) return null;
                return (
                  <Whisker
                    key={`w-${datum.id}`}
                    cx={xScale(datum.x)}
                    yTop={yScale(Math.min(yMax, datum.y + datum.yCi))}
                    yBottom={yScale(Math.max(yMin, datum.y - datum.yCi))}
                    capHalf={2.5}
                    className={
                      hasActive
                        ? "stroke-muted-foreground/15"
                        : "stroke-muted-foreground/22"
                    }
                  />
                );
              })
            : null}

          {/* Non-frontier markers */}
          {nonFrontier.map((datum) => {
            const cx = xScale(datum.x);
            const cy = yScale(datum.y);
            const size = DOT_HALF * 2;
            const dimmed = hasActive && activeDatum?.id !== datum.id;
            return (
              <rect
                key={`dot-${datum.id}`}
                x={cx - DOT_HALF}
                y={cy - DOT_HALF}
                width={size}
                height={size}
                className={
                  dimmed
                    ? "fill-muted-foreground/30 stroke-card"
                    : "fill-muted-foreground/60 stroke-card"
                }
                strokeWidth={1}
                style={{ pointerEvents: "none" }}
              />
            );
          })}

          {/* Frontier whiskers */}
          {marks.whiskers
            ? frontier.map((datum) => {
                if (datum.yCi == null) return null;
                return (
                  <Whisker
                    key={`w-${datum.id}`}
                    cx={xScale(datum.x)}
                    yTop={yScale(Math.min(yMax, datum.y + datum.yCi))}
                    yBottom={yScale(Math.max(yMin, datum.y - datum.yCi))}
                    capHalf={3.5}
                    className={
                      hasActive && activeDatum?.id !== datum.id
                        ? "stroke-foreground/30"
                        : "stroke-foreground/55"
                    }
                  />
                );
              })
            : null}

          {/* Frontier markers */}
          {frontier.map((datum) => {
            const cx = xScale(datum.x);
            const cy = yScale(datum.y);
            const size = FRONTIER_DOT_HALF * 2;
            const dimmed = hasActive && activeDatum?.id !== datum.id;
            return (
              <rect
                key={`dot-${datum.id}`}
                x={cx - FRONTIER_DOT_HALF}
                y={cy - FRONTIER_DOT_HALF}
                width={size}
                height={size}
                className={
                  dimmed
                    ? "fill-foreground/60 stroke-card"
                    : "fill-foreground stroke-card"
                }
                strokeWidth={1.5}
                style={{ pointerEvents: "none" }}
              />
            );
          })}

          {/* Leader lines for offset labels */}
          {data.map((datum) => {
            const label = labels.get(datum.id);
            if (!label?.leader) return null;
            const dimmed = hasActive && activeDatum?.id !== datum.id;
            return (
              <line
                key={`leader-${datum.id}`}
                x1={label.leader.x1}
                y1={label.leader.y1}
                x2={label.leader.x2}
                y2={label.leader.y2}
                className={
                  datum.onFrontier
                    ? dimmed
                      ? "stroke-foreground/20"
                      : "stroke-foreground/40"
                    : "stroke-muted-foreground/30"
                }
                strokeWidth={1}
                style={{ pointerEvents: "none" }}
              />
            );
          })}

          {/* Non-frontier labels */}
          {nonFrontier.map((datum) => {
            const label = labels.get(datum.id);
            if (!label) return null;
            const isHovered = activeDatum?.id === datum.id;
            const dimmed = hasActive && !isHovered;
            const tailPart = label.tail
              ? `${label.model ? " " : ""}${label.tail}`
              : "";
            return (
              <text
                key={`label-${datum.id}`}
                x={label.x}
                y={label.y}
                dominantBaseline="central"
                paintOrder="stroke"
                strokeWidth={3.5}
                strokeLinejoin="round"
                className={
                  isHovered
                    ? "fill-foreground stroke-card font-medium"
                    : dimmed
                      ? "fill-muted-foreground/35 stroke-card font-normal"
                      : "fill-muted-foreground/85 stroke-card font-normal"
                }
                fontSize={label.fontSize}
                style={{ pointerEvents: "none" }}
              >
                <tspan>{label.model}</tspan>
                {tailPart ? (
                  <tspan className="fill-muted-foreground/55">{tailPart}</tspan>
                ) : null}
              </text>
            );
          })}

          {/* Frontier labels (always on top of non-frontier labels) */}
          {frontier.map((datum) => {
            const label = labels.get(datum.id);
            if (!label) return null;
            const isHovered = activeDatum?.id === datum.id;
            const dimmed = hasActive && !isHovered;
            const tailPart = label.tail
              ? `${label.model ? " " : ""}${label.tail}`
              : "";
            return (
              <text
                key={`label-${datum.id}`}
                x={label.x}
                y={label.y}
                dominantBaseline="central"
                paintOrder="stroke"
                strokeWidth={4}
                strokeLinejoin="round"
                className={
                  dimmed
                    ? "fill-foreground/55 stroke-card font-medium"
                    : "fill-foreground stroke-card font-medium"
                }
                fontSize={label.fontSize}
                style={{ pointerEvents: "none" }}
              >
                <tspan>{label.model}</tspan>
                {tailPart ? (
                  <tspan
                    className={
                      dimmed
                        ? "fill-muted-foreground/45 font-normal"
                        : "fill-muted-foreground font-normal"
                    }
                  >
                    {tailPart}
                  </tspan>
                ) : null}
              </text>
            );
          })}

          {/* Active hover/focus crosshair, axis callouts, and focus frame */}
          {activeDatum
            ? (() => {
                const acx = xScale(activeDatum.x);
                const acy = yScale(activeDatum.y);
                const half = activeDatum.onFrontier
                  ? FRONTIER_DOT_HALF
                  : DOT_HALF;
                const xCallout = xAxis.format(activeDatum.x);
                const yCallout = formatYDetail(activeDatum.y);
                const xPillW = Math.max(40, xCallout.length * 7.4 + 12);
                const yPillW = Math.max(42, yCallout.length * 7.4 + 10);
                const xPillCenter = Math.min(
                  Math.max(acx, MARGIN.left + xPillW / 2),
                  MARGIN.left + plotW - xPillW / 2,
                );
                const hasVisibleLabel = labels.has(activeDatum.id);
                const hoverText = activeDatum.label.model;
                const hoverLabelW = hoverText.length * 12 * 0.63;
                const hoverLeft =
                  acx + half + 10 + hoverLabelW <= MARGIN.left + plotW - 4
                    ? acx + half + 10
                    : Math.max(MARGIN.left + 4, acx - half - 10 - hoverLabelW);

                return (
                  <g style={{ pointerEvents: "none" }}>
                    <line
                      x1={acx}
                      y1={acy}
                      x2={acx}
                      y2={MARGIN.top + plotH}
                      className="stroke-foreground/35"
                      strokeDasharray="3 3"
                      strokeWidth={1}
                    />
                    <line
                      x1={MARGIN.left}
                      y1={acy}
                      x2={acx}
                      y2={acy}
                      className="stroke-foreground/35"
                      strokeDasharray="3 3"
                      strokeWidth={1}
                    />
                    {marks.whiskers && activeDatum.yCi != null ? (
                      <Whisker
                        cx={acx}
                        yTop={yScale(
                          Math.min(yMax, activeDatum.y + activeDatum.yCi),
                        )}
                        yBottom={yScale(
                          Math.max(yMin, activeDatum.y - activeDatum.yCi),
                        )}
                        capHalf={4}
                        className="stroke-foreground/85"
                      />
                    ) : null}
                    <rect
                      x={acx - half - 3}
                      y={acy - half - 3}
                      width={(half + 3) * 2}
                      height={(half + 3) * 2}
                      fill="none"
                      className="stroke-foreground"
                      strokeWidth={1.25}
                    />
                    <rect
                      x={acx - half}
                      y={acy - half}
                      width={half * 2}
                      height={half * 2}
                      className="fill-foreground"
                    />
                    {/* X-axis callout badge */}
                    <rect
                      x={xPillCenter - xPillW / 2}
                      y={MARGIN.top + plotH + 8}
                      width={xPillW}
                      height={20}
                      className="fill-foreground"
                    />
                    <text
                      x={xPillCenter}
                      y={MARGIN.top + plotH + 18}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-background font-medium"
                      fontSize={11}
                    >
                      {xCallout}
                    </text>
                    {/* Y-axis callout badge */}
                    <rect
                      x={MARGIN.left - 6 - yPillW}
                      y={acy - 10}
                      width={yPillW}
                      height={20}
                      className="fill-foreground"
                    />
                    <text
                      x={MARGIN.left - 6 - yPillW / 2}
                      y={acy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-background font-medium"
                      fontSize={11}
                    >
                      {yCallout}
                    </text>
                    {/* Show model name on canvas when hovering an unlabeled point */}
                    {!hasVisibleLabel && hoverText ? (
                      <text
                        x={hoverLeft}
                        y={acy}
                        dominantBaseline="central"
                        paintOrder="stroke"
                        strokeWidth={4}
                        strokeLinejoin="round"
                        className="fill-foreground stroke-card font-medium"
                        fontSize={12}
                      >
                        {hoverText}
                      </text>
                    ) : null}
                  </g>
                );
              })()
            : null}

          {/* Invisible hit targets (frontier last so frontier wins close ties) */}
          {hitOrder.map((datum) => {
            const cx = xScale(datum.x);
            const cy = yScale(datum.y);
            const hitHalf = datum.onFrontier ? 12 : 10;
            const ariaLabel = `${datum.label.full}: ${formatYDetail(datum.y)} resolution rate, ${formatXDetail(datum.x)} ${xAxis.label.toLowerCase()}`;
            return (
              <rect
                key={`hit-${datum.id}`}
                x={cx - hitHalf}
                y={cy - hitHalf}
                width={hitHalf * 2}
                height={hitHalf * 2}
                tabIndex={0}
                role="button"
                aria-label={ariaLabel}
                className="fill-transparent outline-none"
                style={{ cursor: "pointer" }}
                onClick={() =>
                  window.open(
                    harborLeaderboardRowUrl(
                      benchmark.package,
                      benchmark.leaderboard,
                      datum.id,
                      benchmark.datasetVersion,
                    ),
                    "_blank",
                    "noopener",
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    window.open(
                      harborLeaderboardRowUrl(
                        benchmark.package,
                        benchmark.leaderboard,
                        datum.id,
                        benchmark.datasetVersion,
                      ),
                      "_blank",
                      "noopener",
                    );
                  }
                }}
                onFocus={() => {
                  const scaleRatio = Math.min(1, containerWidth / width);
                  setActive(buildTip(datum, cx * scaleRatio, cy * scaleRatio));
                  setTipOpen(true);
                }}
                onBlur={() => setTipOpen(false)}
                onMouseEnter={(event) => {
                  const svgBounds = (
                    event.currentTarget as SVGElement
                  ).ownerSVGElement!.getBoundingClientRect();
                  setActive(
                    buildTip(
                      datum,
                      event.clientX - svgBounds.left,
                      event.clientY - svgBounds.top,
                    ),
                  );
                  setTipOpen(true);
                }}
                onMouseMove={(event) => {
                  const svgBounds = (
                    event.currentTarget as SVGElement
                  ).ownerSVGElement!.getBoundingClientRect();
                  setActive(
                    (prev) =>
                      prev && {
                        ...prev,
                        cx: event.clientX - svgBounds.left,
                        cy: event.clientY - svgBounds.top,
                      },
                  );
                }}
                onMouseLeave={() => setTipOpen(false)}
              />
            );
          })}
        </svg>

        <Tooltip
          open={tipOpen}
          onOpenChange={setTipOpen}
          onOpenChangeComplete={(open) => {
            // Keep anchor/content until the close animation finishes so it
            // doesn't jump to the top-left while fading out.
            if (!open) setActive(null);
          }}
        >
          <TooltipTrigger
            type="button"
            tabIndex={-1}
            delay={0}
            aria-hidden
            className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 opacity-0"
            style={{
              left: (active?.cx ?? 0) + 19,
              top: active?.cy ?? 0,
            }}
          />
          <TooltipContent
            side="bottom"
            align="start"
            sideOffset={10}
            variant="chart"
            className="pointer-events-none min-w-48"
          >
            {active ? (
              <div className="flex w-full flex-col gap-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-foreground">{active.model}</p>
                  {active.isRouter || active.onFrontier ? (
                    <div className="flex items-center gap-1">
                      {active.isRouter ? (
                        <span className="inline-flex items-center gap-1 border border-border bg-muted/60 px-1 py-px text-[9.5px] tracking-wider text-muted-foreground uppercase">
                          <RouterModelGlyph className="size-2.5" />
                          Router
                        </span>
                      ) : null}
                      {active.onFrontier ? (
                        <span className="border border-foreground/30 px-1 py-px text-[9.5px] tracking-wider text-foreground/80 uppercase">
                          Pareto
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                {active.subtitle ? (
                  <p className="text-[11px] text-muted-foreground">
                    {active.subtitle}
                  </p>
                ) : null}
                <div className="mt-1 flex flex-col gap-0.5 border-t border-border pt-1.5 text-[11.5px] tabular-nums">
                  <p className="flex items-baseline justify-between gap-6">
                    <span className="text-muted-foreground">{yAxis.label}</span>
                    <span className="font-medium text-foreground">
                      {active.yValue}
                      {active.ciValue ? (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          {active.ciValue}
                        </span>
                      ) : null}
                    </span>
                  </p>
                  <p className="flex items-baseline justify-between gap-6">
                    <span className="text-muted-foreground">{xAxis.label}</span>
                    <span className="font-medium text-foreground">
                      {active.xValue}
                    </span>
                  </p>
                </div>
                <p className="mt-1 border-t border-border pt-1.5 text-[10.5px] text-muted-foreground/80">
                  click to view submission
                </p>
              </div>
            ) : null}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
