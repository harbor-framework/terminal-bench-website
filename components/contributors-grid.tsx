import type { MDXComponents } from 'mdx/types';
import {
  Children,
  isValidElement,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { cn } from '@/lib/utils';

const CARD_CLASS =
  'flex h-10 items-center bg-card px-2.5 text-xs font-medium tracking-tight uppercase no-underline outline-none transition-colors sm:text-sm';

/** A list item is a contributor: `- [Name](url)` links the card, `- Name` does not. */
function ContributorCard({ children }: { children?: ReactNode }) {
  const items = Children.toArray(children);
  const link = items.length === 1 ? items[0] : null;
  if (
    isValidElement<{ href?: string; children?: ReactNode }>(link) &&
    link.props.href
  ) {
    return (
      <li className="contents">
        <a
          href={link.props.href}
          target="_blank"
          rel="noreferrer"
          className={cn(
            CARD_CLASS,
            'hover:bg-muted/50 focus-visible:bg-muted/50',
          )}
        >
          <span className="truncate">{link.props.children}</span>
        </a>
      </li>
    );
  }
  return (
    <li className={CARD_CLASS}>
      <span className="truncate">{children}</span>
    </li>
  );
}

function rowPadCount(count: number, columns: number): number {
  const remainder = count % columns;
  return remainder === 0 ? 0 : columns - remainder;
}

/** Pads the last row so the grid stays rectangular at 2, 3 and 4 columns. */
function RowPad({
  index,
  pad2,
  pad3,
  pad4,
}: {
  index: number;
  pad2: number;
  pad3: number;
  pad4: number;
}) {
  return (
    <li
      aria-hidden
      className={cn(
        'h-10 bg-card',
        index < pad2 ? 'block' : 'hidden',
        index < pad3 ? 'sm:block' : 'sm:hidden',
        index < pad4 ? 'md:block' : 'md:hidden',
      )}
    />
  );
}

/** A list is one group of contributors, drawn as a grid under its heading. */
function ContributorList({ children }: { children?: ReactNode }) {
  const count = Children.toArray(children).filter(isValidElement).length;
  const pad2 = rowPadCount(count, 2);
  const pad3 = rowPadCount(count, 3);
  const pad4 = rowPadCount(count, 4);

  return (
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-b-xl bg-border p-px sm:grid-cols-3 md:grid-cols-4">
      {children}
      {Array.from({ length: Math.max(pad2, pad3, pad4) }, (_, index) => (
        <RowPad key={index} index={index} pad2={pad2} pad3={pad3} pad4={pad4} />
      ))}
    </ul>
  );
}

function GroupTitle({ children }: { children?: ReactNode }) {
  return (
    <h2 className="mt-8 flex h-10 items-center rounded-t-xl border border-b-0 bg-sidebar px-2.5 text-sm font-medium tracking-tight text-muted-foreground uppercase first:mt-0">
      {children}
    </h2>
  );
}

function Acknowledgement(props: ComponentProps<'p'>) {
  return (
    <p
      className="mt-4 text-sm text-muted-foreground first-of-type:mt-10"
      {...props}
    />
  );
}

function CreditLink({ href, children }: ComponentProps<'a'>) {
  return (
    <a
      href={href}
      className="text-foreground underline underline-offset-4"
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  );
}

/** Renders a release's contributors file from content/contributors. */
export const contributorsMdxComponents = {
  h2: GroupTitle,
  ul: ContributorList,
  li: ContributorCard,
  p: Acknowledgement,
  a: CreditLink,
} satisfies MDXComponents;
