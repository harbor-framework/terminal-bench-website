'use client';

import { SplitIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export function RouterModelGlyph({ className }: { className?: string }) {
  return (
    <HugeiconsIcon
      icon={SplitIcon}
      strokeWidth={2}
      aria-hidden="true"
      className={cn('size-3 shrink-0', className)}
    />
  );
}

/** Framed icon badge matching the leaderboard's sharp monochrome aesthetic. */
export function RouterModelLegendIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-4 shrink-0 items-center justify-center border border-border bg-muted/60 text-muted-foreground',
        className,
      )}
    >
      <RouterModelGlyph className="size-2.5" />
    </span>
  );
}

/** Inline router-model indicator with an explanatory hover/focus tooltip. */
export function RouterModelIndicator({ className }: { className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label="Router model: routes prompts across multiple underlying models"
            onClick={(event) => event.stopPropagation()}
            className={cn(
              'inline-flex size-5 shrink-0 cursor-default items-center justify-center border border-border bg-muted/60 text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
              className,
            )}
          />
        }
      >
        <RouterModelGlyph />
      </TooltipTrigger>
      <TooltipContent side="top" variant="chart" className="max-w-60">
        <div className="flex flex-col gap-0.5">
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <RouterModelGlyph />
            <span>Router model</span>
          </p>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Routes prompts across multiple underlying models.
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
