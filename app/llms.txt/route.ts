import { blog } from '@/lib/source';
import { HOME_BENCHMARKS } from '@/lib/leaderboard';

export const revalidate = false;

const SITE_URL = 'https://www.tbench.ai';

export function GET() {
  const posts = [...blog.getPages()].sort(
    (a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime(),
  );

  const lines = [
    '# Terminal-Bench',
    '',
    '> A benchmark to measure and evolve with the frontier of agent work.',
    '',
    '## Main Pages',
    `- [Leaderboard](${SITE_URL}/): Live Terminal-Bench results, Pareto frontier, and per-trial waffle views`,
    `- [Run](${SITE_URL}/run): How to install Harbor and run Terminal-Bench`,
    `- [Benchmarks](${SITE_URL}/benchmarks): Terminal-Bench releases (${HOME_BENCHMARKS.map((b) => b.label).join(', ')})`,
    `- [Blog](${SITE_URL}/news): Updates and release announcements`,
    `- [Contributors](${SITE_URL}/contributors): People and organizations behind Terminal-Bench`,
    '',
    '## Blog Posts',
    ...posts.map((post) => {
      const desc = post.data.description ? `: ${post.data.description}` : '';
      return `- [${post.data.title}](${SITE_URL}${post.url})${desc}`;
    }),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
