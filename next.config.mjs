import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'github.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
        pathname: '/**',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/calendar',
        destination:
          'https://calendar.google.com/calendar/u/0?cid=Y2RiODhhMjg3NTZjOWZjMjYzMTU0ZjMwMWUzYjE1MGNlMTE5ZWUzYTAxMGE0MWI2ZDQ3ZDA1MTJkM2NmNDJiNEBncm91cC5jYWxlbmRhci5nb29nbGUuY29t',
        permanent: false,
      },
      {
        source: '/blog',
        destination: '/news',
        permanent: true,
      },
      {
        source: '/blog/:slug',
        destination: '/news/:slug',
        permanent: true,
      },
      // Legacy tbench.ai per-task pages -> Hub task pages.
      {
        source: '/benchmarks/terminal-bench-2/:task',
        destination: 'https://hub.harborframework.com/tasks/terminal-bench/:task',
        permanent: true,
      },
      // Legacy per-benchmark pages -> the benchmarks index.
      {
        source: '/benchmarks/:slug',
        destination: '/benchmarks',
        permanent: true,
      },
      // Hub-backed leaderboards render on the homepage via ?benchmark=.
      {
        source: '/leaderboard/terminal-bench/2.0',
        destination: '/?version=2.0',
        permanent: true,
      },
      {
        source: '/leaderboard/terminal-bench/4.1',
        destination: '/?version=4.1',
        permanent: true,
      },
      {
        source: '/leaderboard/terminal-bench/4.0',
        destination: '/?version=4.0',
        permanent: true,
      },
      {
        source: '/leaderboard/terminal-bench/3.0',
        destination: '/?version=3.0',
        permanent: true,
      },
      {
        source: '/leaderboard/terminal-bench/2.1',
        destination: '/?version=2.1',
        permanent: true,
      },
      {
        source: '/leaderboard/terminal-bench-science/:path*',
        destination:
          'https://hub.harborframework.com/datasets/terminal-bench-science/terminal-bench-science/10?tab=leaderboard&leaderboard=v0-1-eval',
        permanent: true,
      },
      {
        source: '/leaderboard',
        destination: '/',
        permanent: true,
      },
      // TB 1.0 and the challenge leaderboards have no Hub data -> homepage.
      {
        source: '/leaderboard/:path*',
        destination: '/',
        permanent: true,
      },
      // TB 1.0's registry dataset lives on GitHub, not the Hub.
      {
        source: '/registry/terminal-bench-core/:version',
        destination:
          'https://github.com/harbor-framework/terminal-bench-1/tree/5540a73173a3ab90bf9fc7f8106fddb4fba6bd5e/dataset/tasks',
        permanent: true,
      },
      // The registry's successor is the Harbor Hub.
      {
        source: '/registry/:dataset/:version/:task',
        destination: 'https://hub.harborframework.com/tasks/terminal-bench/:task',
        permanent: true,
      },
      {
        source: '/registry/:path*',
        destination: 'https://hub.harborframework.com/datasets',
        permanent: true,
      },
      {
        source: '/registry',
        destination: 'https://hub.harborframework.com/datasets',
        permanent: true,
      },
      {
        source: '/tasks',
        destination:
          'https://hub.harborframework.com/datasets/terminal-bench/terminal-bench/5',
        permanent: true,
      },
      {
        source: '/terminus',
        destination: '/news/terminus',
        permanent: true,
      },
      // Legacy docs run pages -> the run page; /docs is placeholder for now.
      {
        source: '/docs/:slug(run-.+)',
        destination: '/run',
        permanent: true,
      },
      {
        source: '/docs',
        destination: '/run',
        permanent: false,
      },
      {
        source: '/docs/:path*',
        destination: '/run',
        permanent: false,
      },
      // The science release post took over this slug; the original
      // contribution call lives at its own slug now.
      {
        source: '/news/tb-science-announcement',
        destination: '/news/tbsci-contribution-call',
        permanent: true,
      },
      // Science contributors live on the science site.
      {
        source: '/contributors/terminal-bench-science',
        destination: 'https://www.terminal-bench-science.ai/contributors',
        permanent: true,
      },
      {
        source: '/contributors/terminal-bench-3',
        destination: '/contributors',
        permanent: true,
      },
      {
        source: '/contributors/terminal-bench-2',
        destination: '/contributors?version=2.0',
        permanent: true,
      },
      {
        source: '/contributors/terminal-bench-1',
        destination: '/contributors?version=1.0',
        permanent: true,
      },
      {
        source: '/contributors/terminal-bench-challenges',
        destination: '/contributors',
        permanent: true,
      },
      {
        source: '/harbor-index',
        destination: '/news/harbor-index',
        permanent: true,
      },
      {
        source: '/harbor-index/:path*',
        destination: '/news/harbor-index',
        permanent: true,
      },
    ];
  },
};

export default withMDX(config);
