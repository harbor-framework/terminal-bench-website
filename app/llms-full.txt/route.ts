import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { blog } from '@/lib/source';
import { HOME_BENCHMARKS } from '@/lib/leaderboard';

export const revalidate = false;

const SITE_URL = 'https://www.tbench.ai';

export function GET() {
  const runMdx = readFileSync(
    join(process.cwd(), 'content/pages/run.mdx'),
    'utf8',
  ).replace(/^---[\s\S]*?---\s*/, '');

  const posts = [...blog.getPages()].sort(
    (a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime(),
  );

  const sections = [
    `# Terminal-Bench (${SITE_URL})\n\nA benchmark to measure and evolve with the frontier of agent work.`,
    `## Benchmarks\n\n${HOME_BENCHMARKS.map(
      (b) => `- **${b.label}**: \`harbor run -d ${b.runDataset}\` (${SITE_URL}/?version=${b.id})`,
    ).join('\n')}`,
    `## Run Terminal-Bench (${SITE_URL}/run)\n\n${runMdx.trim()}`,
    `## Blog Posts (${SITE_URL}/news)\n\n${posts
      .map((post) => {
        const date = new Date(post.data.date).toISOString().slice(0, 10);
        const desc = post.data.description ? ` — ${post.data.description}` : '';
        return `- ${date} [${post.data.title}](${SITE_URL}${post.url})${desc}`;
      })
      .join('\n')}`,
  ];

  return new Response(sections.join('\n\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
