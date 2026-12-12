import { contributors } from "collections/server";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { Suspense } from "react";

import {
  ContributorsBody,
  ContributorsView,
} from "@/app/(home)/contributors/contributors-body";
import { contributorsMdxComponents } from "@/components/contributors-grid";
import { cn } from "@/lib/utils";

const CONTRIBUTORS_DESCRIPTION =
  "The people and organizations behind Terminal-Bench";

export const metadata: Metadata = {
  title: "Contributors",
  description: CONTRIBUTORS_DESCRIPTION,
  openGraph: {
    title: "Contributors | TERMINAL-BENCH",
    description: CONTRIBUTORS_DESCRIPTION,
  },
  twitter: {
    title: "Contributors | TERMINAL-BENCH",
    description: CONTRIBUTORS_DESCRIPTION,
  },
};

/** content/contributors/<version>.md, newest version first. */
const releases = contributors
  .map((file) => ({
    version: file.info.path.replace(/\.mdx?$/, ""),
    Body: file.body,
  }))
  .sort((a, b) =>
    b.version.localeCompare(a.version, "en", { numeric: true }),
  );

const versions = releases.map((release) => release.version);
const credits = Object.fromEntries(
  releases.map(({ version, Body }) => [
    version,
    <Body key={version} components={contributorsMdxComponents} />,
  ]),
);

export default function ContributorsPage() {
  return (
    <article
      className={cn(
        "content-page mx-auto w-full max-w-3xl flex-1 px-4 py-12",
        GeistSans.className,
      )}
    >
      <h1>Contributors</h1>
      <Suspense
        fallback={
          <ContributorsView
            versions={versions}
            credits={credits}
            version={versions[0]}
          />
        }
      >
        <ContributorsBody versions={versions} credits={credits} />
      </Suspense>
    </article>
  );
}
