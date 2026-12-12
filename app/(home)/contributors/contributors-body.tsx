"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import type { ReactNode } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// The trigger renders as part of the subtitle sentence: same font, no box.
const TRIGGER_CLASS =
  "h-auto gap-1 rounded-none border border-input bg-transparent px-1.5 py-0 [font:inherit] tracking-[inherit] text-inherit transition-colors hover:text-foreground";

export type ReleaseCredits = {
  /** Release versions, newest first. */
  versions: string[];
  /** Each version's rendered contributors file. */
  credits: Record<string, ReactNode>;
};

export function ContributorsView({
  versions,
  credits,
  version,
  onVersionChange,
}: ReleaseCredits & {
  version: string;
  onVersionChange?: (next: string) => void;
}) {
  return (
    <>
      <p className="page-subtitle mb-10 mt-2 flex flex-wrap items-center gap-x-2 text-muted-foreground">
        The people and organizations behind Terminal-Bench
        <Select
          value={version}
          onValueChange={(next) => {
            if (typeof next === "string" && versions.includes(next))
              onVersionChange?.(next);
          }}
        >
          <SelectTrigger className={TRIGGER_CLASS} aria-label="Version">
            <SelectValue>{version}</SelectValue>
          </SelectTrigger>
          <SelectContent
            align="start"
            alignOffset={0}
            alignItemWithTrigger={false}
            className="min-w-0 font-[family-name:var(--font-google-sans-code)]"
          >
            {versions.map((entry) => (
              <SelectItem
                key={entry}
                value={entry}
                className="text-[1.125rem] tracking-[-0.05em] text-muted-foreground"
              >
                {entry}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </p>

      <div>{credits[version]}</div>
    </>
  );
}

export function ContributorsBody({ versions, credits }: ReleaseCredits) {
  const [version, setVersion] = useQueryState(
    "version",
    parseAsStringLiteral(versions).withDefault(versions[0]),
  );
  return (
    <ContributorsView
      versions={versions}
      credits={credits}
      version={version}
      onVersionChange={(next) => void setVersion(next)}
    />
  );
}
