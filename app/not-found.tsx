import { HomeLayout } from 'fumadocs-ui/layouts/home';
import Link from 'next/link';

import { SiteFooter } from '@/components/site-footer';
import { buttonVariants } from '@/components/ui/button';
import { baseOptions } from '@/lib/layout.shared';

export default function NotFound() {
  return (
    <HomeLayout {...baseOptions()}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
          <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
            404
          </p>
          <h1 className="mt-2 font-mono text-3xl font-normal tracking-tighter uppercase sm:text-5xl">
            Page not found
          </h1>
          <p className="page-subtitle mt-3 text-muted-foreground">
            The page you&apos;re looking for doesn&apos;t exist or has moved.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/"
              className={buttonVariants({ variant: 'default', size: 'lg' })}
            >
              Leaderboard
            </Link>
            <Link
              href="/benchmarks"
              className={buttonVariants({ variant: 'outline', size: 'lg' })}
            >
              Benchmarks
            </Link>
            <Link
              href="/news"
              className={buttonVariants({ variant: 'outline', size: 'lg' })}
            >
              Blog
            </Link>
          </div>
        </main>
        <div className="w-full min-w-0 px-4 md:px-8">
          <SiteFooter />
        </div>
      </div>
    </HomeLayout>
  );
}
