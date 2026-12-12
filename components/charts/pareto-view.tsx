"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  parseAsArrayOf,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
} from "nuqs";
import { useMemo } from "react";

import {
  DEFAULT_PARETO_SCALE,
  DEFAULT_PARETO_X,
  DEFAULT_PARETO_Y,
  PARETO_AXES,
  PARETO_SCALE_MODES,
  PARETO_X_AXIS_IDS,
  isParetoXAxisId,
  type ParetoScaleMode,
  type ParetoXAxisId,
  type ParetoYAxisId,
} from "@/components/charts/pareto-axes";
import {
  ParetoScatterChart,
  type ParetoMarks,
  type ParetoDatum,
  buildParetoData,
} from "@/components/charts/pareto-scatter-chart";
import {
  BenchmarkSelect,
  useHomeBenchmark,
} from "@/components/leaderboard/benchmark-select";
import { LeaderboardToolbar } from "@/components/leaderboard/leaderboard-toolbar";
import { useLeaderboardFilters } from "@/components/leaderboard/use-leaderboard-filters";
import { buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ViewExportActions } from "@/components/view-export-actions";
import { fetchLeaderboard, leaderboardQueryKey } from "@/lib/leaderboard";
import { cn } from "@/lib/utils";

const parseParetoXAxis = parseAsStringLiteral(PARETO_X_AXIS_IDS);
const parseParetoScale = parseAsStringLiteral(PARETO_SCALE_MODES);
const PARETO_EXPORT_TARGET_ID = "terminal-bench-pareto-export";
const DEFAULT_OFF_MARKS = ["agent", "reasoning"];

const PARETO_MARK_OPTIONS = [
  { id: "whiskers", label: "Whiskers", canHide: true },
  { id: "line", label: "Line", canHide: true },
  { id: "shade", label: "Shade", canHide: true },
  { id: "model", label: "Model", canHide: true },
  { id: "agent", label: "Agent", canHide: true },
  { id: "reasoning", label: "Reasoning", canHide: true },
];

const PARETO_CAPTIONS: Record<(typeof PARETO_X_AXIS_IDS)[number], string> = {
  cost: "against total cost, summed across all trials.",
  tokens:
    "against total token usage, summing input, output, and cached tokens across all trials.",
  time: "against total wall-clock time, summed across all trials.",
  release_date: "against model release date.",
};

function escapeMarkdownCell(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("|", "\\|")
    .replace(/[\r\n]+/g, " ")
    .trim();
}

function buildParetoMarkdownTable(
  data: ParetoDatum[],
  xAxisId: ParetoXAxisId,
  yAxisId: ParetoYAxisId,
): string {
  const xAxis = PARETO_AXES[xAxisId];
  const yAxis = PARETO_AXES[yAxisId];
  const formatX = xAxis.formatDetail ?? xAxis.format;
  const formatY = yAxis.formatDetail ?? yAxis.format;
  const header = ["Model", "Agent", yAxis.label, xAxis.label, "Pareto"];
  const divider = ["---", "---", "---:", "---:", "---"];
  const body = data.map((datum) => [
    datum.label.model,
    datum.label.agent || "-",
    formatY(datum.y),
    formatX(datum.x),
    datum.onFrontier ? "Yes" : "No",
  ]);

  return [header, divider, ...body]
    .map((line) => `| ${line.map(escapeMarkdownCell).join(" | ")} |`)
    .join("\n");
}

export function ParetoView() {
  const [xAxisId, setXAxisId] = useQueryState(
    "x",
    parseParetoXAxis.withDefault(DEFAULT_PARETO_X),
  );
  const [scaleMode, setScaleMode] = useQueryState(
    "scale",
    parseParetoScale
      .withDefault(DEFAULT_PARETO_SCALE)
      .withOptions({ clearOnDefault: true }),
  );

  const yAxisId = DEFAULT_PARETO_Y;
  const { benchmark } = useHomeBenchmark();

  const { data, error, isPending } = useQuery({
    queryKey: leaderboardQueryKey(benchmark.package, benchmark.leaderboard),
    queryFn: () => fetchLeaderboard(benchmark.package, benchmark.leaderboard),
    placeholderData: keepPreviousData,
  });

  const { facets, filters, handleFiltersChange, filteredRows, toolbarColumns } =
    useLeaderboardFilters(data);

  const chartData = useMemo(
    () => buildParetoData(filteredRows, xAxisId, yAxisId),
    [filteredRows, xAxisId, yAxisId],
  );

  // Chart-mark toggles surfaced through the shared columns box.
  const [offMarks, setOffMarks] = useQueryState(
    "marks",
    parseAsArrayOf(parseAsString).withDefault(DEFAULT_OFF_MARKS),
  );
  const markVisibility = Object.fromEntries(
    PARETO_MARK_OPTIONS.map((option) => [
      option.id,
      !offMarks.includes(option.id),
    ]),
  );
  const setMarkVisibility = (next: Record<string, boolean>) =>
    void setOffMarks(
      PARETO_MARK_OPTIONS.filter((option) => next[option.id] === false).map(
        (option) => option.id,
      ),
    );
  const marks: ParetoMarks = {
    whiskers: markVisibility.whiskers !== false,
    line: markVisibility.line !== false,
    shade: markVisibility.shade !== false,
    model: markVisibility.model !== false,
    agent: markVisibility.agent !== false,
    reasoning: markVisibility.reasoning !== false,
  };

  const longestXLabel = PARETO_X_AXIS_IDS.map(
    (axisId) => PARETO_AXES[axisId].label,
  ).reduce((a, b) => (b.length > a.length ? b : a), "");

  const xAxisDef = PARETO_AXES[xAxisId];
  const xLabel = xAxisDef.label;
  const yLabel = PARETO_AXES[yAxisId].label;
  const supportsLog = Boolean(xAxisDef.supportsLog);
  const effectiveScale: ParetoScaleMode = supportsLog ? scaleMode : "linear";
  const caption = `Resolution rate of ${benchmark.label} tasks ${PARETO_CAPTIONS[xAxisId]}`;

  if (isPending) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-1.5">
          <ViewExportActions
            targetId={PARETO_EXPORT_TARGET_ID}
            fileBaseName={`terminal-bench-${benchmark.id}-pareto`}
            getMarkdown={() => ""}
            disabled
          />
          <div className="flex min-w-0 items-center gap-1.5 max-[529px]:contents">
            <BenchmarkSelect />
            <LeaderboardToolbar
              columns={toolbarColumns}
              columnOptions={PARETO_MARK_OPTIONS}
              filters={filters}
              onFiltersChange={handleFiltersChange}
              numberBounds={facets.numberBounds}
              dateBounds={facets.dateBounds}
              setOptions={facets.setOptions}
              columnVisibility={markVisibility}
              onColumnVisibilityChange={(next) =>
                setMarkVisibility(
                  typeof next === "function" ? next(markVisibility) : next,
                )
              }
            />
          </div>
        </div>
        <div className="-mx-4 flex min-h-[calc((100vw-32px)*0.96+160px)] items-center justify-center rounded-none border border-x-0 px-4 py-10 text-center text-sm text-muted-foreground sm:min-h-[702px] md:mx-0 md:rounded-xl md:border-x">
          Loading Pareto…
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-1.5">
          <ViewExportActions
            targetId={PARETO_EXPORT_TARGET_ID}
            fileBaseName={`terminal-bench-${benchmark.id}-pareto`}
            getMarkdown={() => ""}
            disabled
          />
          <div className="flex min-w-0 items-center gap-1.5 max-[529px]:contents">
            <BenchmarkSelect />
            <LeaderboardToolbar
              columns={toolbarColumns}
              columnOptions={PARETO_MARK_OPTIONS}
              filters={filters}
              onFiltersChange={handleFiltersChange}
              numberBounds={facets.numberBounds}
              dateBounds={facets.dateBounds}
              setOptions={facets.setOptions}
              columnVisibility={markVisibility}
              onColumnVisibilityChange={(next) =>
                setMarkVisibility(
                  typeof next === "function" ? next(markVisibility) : next,
                )
              }
            />
          </div>
        </div>
        <div className="-mx-4 flex min-h-[calc((100vw-32px)*0.96+160px)] items-center justify-center rounded-none border border-x-0 border-destructive/30 bg-destructive/5 px-4 py-10 text-center text-sm text-destructive sm:min-h-[702px] md:mx-0 md:rounded-xl md:border-x">
          {error?.message ?? "Failed to load Pareto data"}
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-1.5">
        <ViewExportActions
          targetId={PARETO_EXPORT_TARGET_ID}
          fileBaseName={`terminal-bench-${benchmark.id}-pareto`}
          getMarkdown={() =>
            buildParetoMarkdownTable(chartData, xAxisId, yAxisId)
          }
        />
        <div className="flex min-w-0 items-center gap-1.5 max-[529px]:contents">
          <BenchmarkSelect />
          <LeaderboardToolbar
            columns={toolbarColumns}
            columnOptions={PARETO_MARK_OPTIONS}
            filters={filters}
            onFiltersChange={handleFiltersChange}
            numberBounds={facets.numberBounds}
            dateBounds={facets.dateBounds}
            setOptions={facets.setOptions}
            columnVisibility={markVisibility}
            onColumnVisibilityChange={(next) =>
              setMarkVisibility(
                typeof next === "function" ? next(markVisibility) : next,
              )
            }
          />
        </div>
      </div>
      <div
        id={PARETO_EXPORT_TARGET_ID}
        className="-mx-4 min-w-0 overflow-hidden rounded-none border border-x-0 bg-card md:mx-0 md:rounded-xl md:border-x"
      >
        <div className="flex min-h-12 flex-wrap items-center gap-x-2.5 gap-y-2 border-b px-4 py-2 uppercase sm:px-6">
          <span className="text-sm font-medium text-foreground">
            {yLabel} vs
          </span>
          <Select
            value={xAxisId}
            onValueChange={(next) => {
              if (typeof next === "string" && isParetoXAxisId(next)) {
                void setXAxisId(next);
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="bg-background uppercase dark:bg-card"
            >
              <SelectValue>
                <span className="grid text-left">
                  <span aria-hidden className="invisible [grid-area:1/1]">
                    {longestXLabel}
                  </span>
                  <span className="[grid-area:1/1]">{xLabel}</span>
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent
              align="start"
              alignItemWithTrigger={false}
              className="min-w-(--anchor-width)"
            >
              {PARETO_X_AXIS_IDS.map((axisId) => (
                <SelectItem key={axisId} value={axisId} className="uppercase">
                  {PARETO_AXES[axisId].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {supportsLog ? (
            <ToggleGroupPrimitive
              aria-label="X-axis scale"
              value={[effectiveScale]}
              onValueChange={(next) => {
                const value = next[0];
                if (value === "log" || value === "linear") {
                  void setScaleMode(value);
                }
              }}
              className="inline-flex h-7 items-center overflow-hidden border border-input bg-background dark:bg-card"
            >
              {PARETO_SCALE_MODES.map((mode) => (
                <TogglePrimitive
                  key={mode}
                  value={mode}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "xs" }),
                    "relative h-7 rounded-none border-0 px-2 text-xs uppercase",
                    "not-last:border-r not-last:border-input",
                    "text-muted-foreground",
                    "data-pressed:bg-muted data-pressed:text-foreground",
                    "dark:data-pressed:bg-input",
                  )}
                >
                  {mode === "log" ? "Log" : "Linear"}
                </TogglePrimitive>
              ))}
            </ToggleGroupPrimitive>
          ) : null}
          <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="relative inline-flex items-center justify-center"
              >
                {marks.line ? (
                  <span className="h-[1.5px] w-4 bg-foreground/80" />
                ) : null}
                <span
                  className={cn(
                    "size-2 bg-foreground",
                    marks.line && "absolute",
                  )}
                />
              </span>
              Frontier
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="inline-block size-[7px] bg-muted-foreground/60"
              />
              Other
            </span>
          </div>
        </div>
        <ParetoScatterChart
          benchmark={benchmark}
          data={chartData}
          xAxisId={xAxisId}
          yAxisId={yAxisId}
          scaleMode={effectiveScale}
          marks={marks}
          className="px-2 py-3"
        />
        <footer className="flex min-h-12 items-center justify-center border-t px-6 py-3 text-center text-sm text-muted-foreground">
          {caption}
        </footer>
      </div>
    </div>
  );
}
