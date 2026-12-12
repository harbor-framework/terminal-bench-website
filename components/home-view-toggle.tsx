"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import {
  createParser,
  parseAsString,
  useQueryState,
  useQueryStates,
} from "nuqs";
import { useCallback, useEffect } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const VIEWS = ["leaderboard", "pareto", "waffle"] as const;
export type HomeViewId = (typeof VIEWS)[number];

const VIEW_LABELS: Record<HomeViewId, string> = {
  leaderboard: "TABLE",
  pareto: "PARETO",
  waffle: "WAFFLE",
};

export const parseHomeView = createParser({
  parse(value) {
    // Former bar/charts view — resolution bars live on the leaderboard now.
    if (value === "bar" || value === "charts") return "leaderboard" as const;
    if ((VIEWS as readonly string[]).includes(value))
      return value as HomeViewId;
    return null;
  },
  serialize(value) {
    return value;
  },
}).withDefault("leaderboard" satisfies HomeViewId);

/** Smoothly bring the view section near the top of the viewport. */
// Sticky nav (56px) plus the same 6px gap that sits between the toggles
// and the view box.
const VIEW_SCROLL_MARGIN = 62;

let releaseListener: (() => void) | null = null;

/**
 * Once the user scrolls back up past the snap point, shrink the height floor
 * with them so the footer rides the bottom of the viewport instead of leaving
 * whitespace below, and drop the floor entirely once the natural page height
 * takes over.
 */
function armSnapRelease(target: number, alreadyThere: boolean) {
  if (releaseListener) window.removeEventListener("scroll", releaseListener);
  let reached = alreadyThere;
  const release = (onScroll: () => void) => {
    document.documentElement.style.removeProperty("--tb-home-min-height");
    try {
      sessionStorage.removeItem("tb-home-min-height");
    } catch {
      // Ignore storage failures.
    }
    window.removeEventListener("scroll", onScroll);
    releaseListener = null;
  };
  const onScroll = () => {
    if (!reached) {
      if (window.scrollY >= target - 4) reached = true;
      return;
    }
    const current = parseFloat(document.documentElement.style.getPropertyValue("--tb-home-min-height")) || 0;
    if (!current) {
      release(onScroll);
      return;
    }
    // The floor no longer extends the page: the content grew past it.
    if (document.documentElement.scrollHeight > current + 1) {
      release(onScroll);
      return;
    }
    const needed = Math.ceil(window.scrollY + window.innerHeight);
    if (needed < current) {
      document.documentElement.style.setProperty("--tb-home-min-height", `${needed}px`);
      try {
        sessionStorage.setItem("tb-home-min-height", String(needed));
      } catch {
        // Ignore storage failures.
      }
    }
  };
  releaseListener = onScroll;
  window.addEventListener("scroll", onScroll, { passive: true });
}

function scrollToViewSection() {
  const element = document.getElementById("home-view-section");
  if (!element) return;
  const target =
    window.scrollY + element.getBoundingClientRect().top - VIEW_SCROLL_MARGIN;
  // Keep the page tall enough for the target to stay reachable even while
  // the outgoing view unmounts (otherwise the scroll clamps and bounces).
  // The body is a flex column, so the extra height pushes the footer to the
  // true bottom of the page instead of leaving space below it.
  const minHeight = Math.ceil(target + window.innerHeight);
  document.documentElement.style.setProperty("--tb-home-min-height", `${minHeight}px`);
  try {
    // Survives reloads so restored scroll positions don't clamp.
    sessionStorage.setItem("tb-home-min-height", String(minHeight));
  } catch {
    // Storage may be unavailable; the snap still works for this page view.
  }
  window.scrollTo({ top: target, behavior: "smooth" });
  armSnapRelease(target, false);
}

/** URL params that belong to a single view; stashed while it isn't active. */
const VIEW_PARAMS: Record<HomeViewId, string[]> = {
  leaderboard: ["hide"],
  pareto: ["x", "scale", "marks"],
  waffle: ["rows", "group", "labels", "big", "transpose"],
};

const stashKey = (view: HomeViewId) => `tb-view-params:${view}`;

const ALL_VIEW_PARAM_PARSERS = Object.fromEntries(
  Object.values(VIEW_PARAMS)
    .flat()
    .map((key) => [key, parseAsString]),
);

export function HomeViewToggle({ className }: { className?: string }) {
  const [view, setView] = useQueryState("view", parseHomeView);
  useEffect(() => {
    const restored = parseFloat(document.documentElement.style.getPropertyValue("--tb-home-min-height")) || 0;
    if (restored > 0 && !releaseListener) {
      const target = restored - window.innerHeight;
      armSnapRelease(target, window.scrollY >= target - 4);
    }
  }, []);
  // Raw access to every view-scoped param so switching views can stash and
  // restore them without a router navigation (which iOS Safari can drop
  // mid-tap); nuqs batches these into one history.replaceState.
  const [viewParams, setViewParams] = useQueryStates(ALL_VIEW_PARAM_PARSERS);

  // Move the outgoing view's params out of the URL (kept in sessionStorage so
  // toggling back restores them) and bring the incoming view's params back.
  const switchView = useCallback(
    (next: HomeViewId) => {
      if (next === view) return;
      const updates: Record<string, string | null> = {};
      try {
        const stash: Record<string, string> = {};
        for (const key of VIEW_PARAMS[view]) {
          const value = viewParams[key];
          if (value != null) stash[key] = value;
          updates[key] = null;
        }
        sessionStorage.setItem(stashKey(view), JSON.stringify(stash));
        const saved = JSON.parse(
          sessionStorage.getItem(stashKey(next)) ?? "{}",
        ) as Record<string, string>;
        for (const [key, value] of Object.entries(saved)) {
          updates[key] = value;
        }
      } catch {
        // Storage unavailable: params simply stay in the URL.
      }
      void setViewParams(updates);
      void setView(next);
      scrollToViewSection();
    },
    [setView, setViewParams, view, viewParams],
  );

  const cycleView = useCallback(
    (direction: 1 | -1) => {
      const index = VIEWS.indexOf(view);
      const next = VIEWS[(index + direction + VIEWS.length) % VIEWS.length]!;
      switchView(next);
    },
    [switchView, view],
  );

  useHotkeys(
    "right,j",
    () => cycleView(1),
    { enableOnFormTags: false, preventDefault: true },
    [cycleView],
  );
  useHotkeys(
    "left,k",
    () => cycleView(-1),
    { enableOnFormTags: false, preventDefault: true },
    [cycleView],
  );

  return (
    <ToggleGroupPrimitive
      value={[view]}
      onValueChange={(next) => {
        const value = next[0];
        if ((VIEWS as readonly string[]).includes(value)) {
          switchView(value as HomeViewId);
        }
      }}
      className={cn(
        "inline-flex h-8 items-center overflow-hidden rounded-lg border border-border",
        className,
      )}
    >
      {VIEWS.map((item) => (
        <TogglePrimitive
          key={item}
          value={item}
          className={cn(
            buttonVariants({ variant: "ghost", size: "default" }),
            "relative h-8 rounded-none border-0 px-3",
            "not-last:border-r not-last:border-border",
            "text-muted-foreground",
            "data-pressed:bg-muted data-pressed:text-foreground",
            "dark:data-pressed:bg-input",
          )}
        >
          {VIEW_LABELS[item]}
        </TogglePrimitive>
      ))}
    </ToggleGroupPrimitive>
  );
}
