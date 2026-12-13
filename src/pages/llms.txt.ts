import { getCollection } from 'astro:content';
import { games, originals } from '../lib/games';
import { u } from '../site';

export async function GET(context) {
  const guides = await getCollection('guides');
  const guideDates = guides
    .map((g) => g.data.updated)
    .filter(Boolean)
    .sort((a, b) => a.valueOf() - b.valueOf());
  const latestGuide = guideDates.length ? guideDates[guideDates.length - 1].toISOString().slice(0, 10) : '';
  const abs = (p = '') => new URL(u(p), context.site).href;
  const lines = [
    '# Trinity Games',
    '',
    `> A hand-reviewed catalog of ${games.length} game decompilations, recompilations, ports and remakes across ${originals.length} original games. We link to projects and never host games, ROMs or downloads; you need your own copy of the original game to play any of them.`,
    '',
    `Generated ${new Date().toISOString().slice(0, 10)} · ${games.length} projects · ${originals.length} original games · ${guides.length} guides${latestGuide ? ` (latest guide updated ${latestGuide})` : ''}`,
    '',
    '## Browse',
    '',
    `- [All projects](${abs()}): the full catalog, with filters for project type, original game, host device and playability`,
    `- [Guides](${abs('guides/')}): short written guides — which project to start with, what it runs on, and what you need from your own copy`,
    `- [By game](${abs('original/')}): every original title with its projects compared in one table`,
    `- [By device](${abs('on/')}): projects by where they run (Windows, Linux, macOS, Steam Deck, Android, homebrew consoles)`,
    `- [By original platform](${abs('platform/')}): projects grouped by the platform the original game shipped on`,
    `- [New and updated](${abs('updates/')}): recent additions and changes`,
    '',
    '## Learn',
    '',
    `- [How we verify](${abs('standards/')}): inclusion standards, evidence rules and what we exclude`,
    `- [Glossary](${abs('glossary/')}): decompilation, recompilation, port and remake, explained`,
    '',
    '## Data',
    '',
    `- [JSON API documentation](${abs('api/')})`,
    `- [games.json](${abs('api/v1/games.json')}): the full machine-readable catalog`,
    `- [RSS feed](${abs('rss.xml')})`,
    `- [Sitemap](${abs('sitemap-index.xml')})`,
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
