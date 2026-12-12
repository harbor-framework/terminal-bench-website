import { getAccessorValue, type LeaderboardRow } from '@/lib/leaderboard';

export const PARETO_AXIS_IDS = [
  'accuracy',
  'cost',
  'tokens',
  'time',
  'release_date',
] as const;

export type ParetoAxisId = (typeof PARETO_AXIS_IDS)[number];

export const PARETO_SCALE_MODES = ['log', 'linear'] as const;

export type ParetoScaleMode = (typeof PARETO_SCALE_MODES)[number];

export const DEFAULT_PARETO_SCALE: ParetoScaleMode = 'log';

export type ParetoAxisDef = {
  id: ParetoAxisId;
  label: string;
  /** Longer label for the chart axis when it differs from the dropdown label. */
  axisLabel?: string;
  /** Prefer higher (`max`) or lower (`min`) values on the Pareto frontier. */
  prefer: 'max' | 'min';
  /** Whether the axis spans positive magnitudes suited to a logarithmic scale. */
  supportsLog?: boolean;
  /** Compact tick formatting for axis labels. */
  format: (value: number) => string;
  /** Higher-precision formatting for tooltips and markdown exports. */
  formatDetail?: (value: number) => string;
  read: (row: LeaderboardRow) => number | null;
};

function trimDecimals(value: number, decimals: number): string {
  return String(Number(value.toFixed(decimals)));
}

function formatCost(value: number): string {
  if (value >= 1000) return `$${trimDecimals(value / 1000, 1)}k`;
  if (value > 0 && value < 1) return `$${value.toFixed(2)}`;
  return `$${Math.round(value)}`;
}

function formatCostDetail(value: number): string {
  if (value >= 100) return `$${Math.round(value).toLocaleString('en-US')}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toFixed(3)}`;
}

function formatTokens(value: number): string {
  if (value >= 1e9) return `${trimDecimals(value / 1e9, 1)}B`;
  if (value >= 1e6) return `${trimDecimals(value / 1e6, 1)}M`;
  if (value >= 1e3) return `${trimDecimals(value / 1e3, 1)}k`;
  return Math.round(value).toString();
}

function formatTokensDetail(value: number): string {
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}k`;
  return Math.round(value).toLocaleString('en-US');
}

function formatAccuracy(value: number): string {
  return `${value.toFixed(0)}%`;
}

function formatAccuracyDetail(value: number): string {
  return `${value.toFixed(1)}%`;
}

function formatDuration(value: number): string {
  if (value === 0) return '0';
  if (value >= 36000) return `${Math.round(value / 3600)}h`;
  if (value >= 3600) {
    const hours = Math.floor(value / 3600);
    const minutes = Math.round((value % 3600) / 60);
    if (minutes === 0) return `${hours}h`;
    if (minutes === 60) return `${hours + 1}h`;
    return `${hours}h ${minutes}m`;
  }
  if (value >= 60) return `${Math.round(value / 60)}m`;
  return `${Math.round(value)}s`;
}

function formatDurationDetail(value: number): string {
  if (value >= 3600) {
    const totalMinutes = Math.round(value / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
  }
  if (value >= 60) {
    const minutes = Math.floor(value / 60);
    const seconds = Math.round(value % 60);
    return seconds === 0 ? `${minutes}m` : `${minutes}m ${seconds}s`;
  }
  return `${Math.round(value)}s`;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** Locale-stable date labels for SSR/client hydration. */
function formatReleaseDate(value: number): string {
  const date = new Date(value);
  return `${SHORT_MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

function formatReleaseDateDetail(value: number): string {
  const date = new Date(value);
  return `${SHORT_MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

function readNumber(row: LeaderboardRow, accessor: string): number | null {
  const value = getAccessorValue(row, accessor);
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  return value;
}

function readDateMs(row: LeaderboardRow, accessor: string): number | null {
  const value = getAccessorValue(row, accessor);
  if (typeof value !== 'string' || !value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

export const PARETO_AXES: Record<ParetoAxisId, ParetoAxisDef> = {
  accuracy: {
    id: 'accuracy',
    label: 'Resolution Rate',
    prefer: 'max',
    format: formatAccuracy,
    formatDetail: formatAccuracyDetail,
    read: (row) => readNumber(row, 'metrics.accuracy'),
  },
  cost: {
    id: 'cost',
    label: 'Cost',
    prefer: 'min',
    supportsLog: true,
    format: formatCost,
    formatDetail: formatCostDetail,
    read: (row) => {
      const value = readNumber(row, 'metrics.total_cost_usd');
      return value != null && value > 0 ? value : null;
    },
  },
  tokens: {
    id: 'tokens',
    label: 'Tokens',
    prefer: 'min',
    supportsLog: true,
    format: formatTokens,
    formatDetail: formatTokensDetail,
    read: (row) => {
      const value = readNumber(row, 'metrics.total_tokens');
      return value != null && value > 0 ? value : null;
    },
  },
  time: {
    id: 'time',
    label: 'Time',
    prefer: 'min',
    supportsLog: true,
    format: formatDuration,
    formatDetail: formatDurationDetail,
    read: (row) => {
      const average = readNumber(row, 'metrics.avg_trial_duration_sec');
      const trials = readNumber(row, 'metrics.n_trials');
      if (average == null || average <= 0) return null;
      return trials != null && trials > 0 ? average * trials : average;
    },
  },
  release_date: {
    id: 'release_date',
    label: 'Release',
    axisLabel: 'Release Date',
    prefer: 'min',
    format: formatReleaseDate,
    formatDetail: formatReleaseDateDetail,
    read: (row) =>
      readDateMs(row, 'metadata.release_date') ??
      readDateMs(row, 'metadata.date'),
  },
};

/** X is the selectable tradeoff axis; Y is always resolution rate. */
export const PARETO_X_AXIS_IDS = ['cost', 'tokens', 'time', 'release_date'] as const;

export type ParetoXAxisId = (typeof PARETO_X_AXIS_IDS)[number];
export type ParetoYAxisId = 'accuracy';

export const DEFAULT_PARETO_X: ParetoXAxisId = 'cost';
export const DEFAULT_PARETO_Y: ParetoYAxisId = 'accuracy';

export function isParetoXAxisId(value: string): value is ParetoXAxisId {
  return (PARETO_X_AXIS_IDS as readonly string[]).includes(value);
}
