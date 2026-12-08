import data from '../../data/games.json';
import changeLog from '../../data/changes.json';

export type Game = {
  repo: string; url: string; description: string | null; stars: number; archived: boolean;
  pushedAt: string; license: string | null; release: { tag: string; date: string } | null;
  title: string; slug: string; type?: string; stage?: string; platform?: string;
  original?: string; summary?: string; buy?: string; buyConsole?: string; featured?: boolean;
  hosts?: string[]; playability?: string; requires?: string[]; gameVersion?: string; verifiedAt?: string;
  aliasOf?: string;
};

const TYPES: Record<string, string> = { recomp: 'Recomp', port: 'Source port', decomp: 'Decomp', remake: 'Engine remake' };
const STAGES: Record<string, string> = { playable: 'Playable', 'builds-rom': 'Builds a ROM' };
export const typeLabel = (t?: string) => (t && TYPES[t]) || null;
export const stageLabel = (s?: string) => (s && STAGES[s]) || null;

// Owner-maintained metadata. Values come from each project's own documentation;
// see /standards/ for the rules and /glossary/ for what they mean.
export const HOSTS = [
  'Windows',
  'Linux',
  'macOS',
  'Steam Deck',
  'Android',
  'Nintendo Switch (homebrew)',
  'PlayStation 5 (jailbroken)',
  'Nintendo 3DS (homebrew)',
  'Dreamcast',
  'iOS',
  'PlayStation Vita (homebrew)',
] as const;
const HOST_SET = new Set<string>(HOSTS);

export const PLAYABILITY: Record<string, string> = {
  finished: 'Finished',
  playable: 'Playable',
  partial: 'Partly playable',
  demo: 'Demo',
  'builds-only': 'Builds only',
};
export const playabilityLabel = (p?: string) => (p && PLAYABILITY[p]) || null;

export const REQUIREMENTS: Record<string, string> = {
  disc: 'Game disc or disc image',
  dump: 'Game dump',
  keys: 'Console keys',
  update: 'Game update',
  bios: 'BIOS',
  patch: 'Official patch',
  none: 'No extra files',
};
export const requirementLabel = (r: string) => REQUIREMENTS[r] ?? r;

const PALETTE = ['#A7F3D0', '#7DD3FC', '#FDA4AF', '#FDE68A', '#93C5FD', '#C4B5FD', '#F9A8D4', '#FFB547'];
export const color = (s: string) => PALETTE[[...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % PALETTE.length];
export const initials = (t: string) => t.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
export const fmt = (s?: string) => (s ? new Date(s).toISOString().slice(0, 10) : '');
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// slugify never produces "--", so owner--name cannot collide (a-b/c vs a/b-c).
const pageSlug = (repo: string) => repo.split('/').map(slugify).join('--');
const prettify = (name: string) => name.replace(/[-_.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();

export const games: Game[] = Object.values(data as Record<string, any>)
  .filter((g) => g.approved && !g.gone && !g.aliasOf)
  .map((g) => ({ ...g, title: g.title || prettify(g.repo.split('/')[1]), slug: pageSlug(g.repo) }))
  .sort((a, b) => b.stars - a.stars);

// Fail the build loudly if two repos would share a page URL.
const seen = new Set<string>();
for (const g of games) {
  if (seen.has(g.slug)) throw new Error(`Duplicate page slug: ${g.slug}`);
  seen.add(g.slug);
  const hosts = g.hosts ?? [];
  if (new Set(hosts).size !== hosts.length) throw new Error(`Duplicate host on ${g.repo}`);
  for (const h of hosts) if (!HOST_SET.has(h)) throw new Error(`Unknown host ${h} on ${g.repo}`);
  if (g.playability && !PLAYABILITY[g.playability]) throw new Error(`Unknown playability ${g.playability} on ${g.repo}`);
  const requires = g.requires ?? [];
  if (new Set(requires).size !== requires.length) throw new Error(`Duplicate requirement on ${g.repo}`);
  for (const r of requires) if (!(r in REQUIREMENTS)) throw new Error(`Unknown requirement ${r} on ${g.repo}`);
  if (g.verifiedAt && !/^\d{4}-\d{2}-\d{2}$/.test(g.verifiedAt)) throw new Error(`Bad verifiedAt ${g.verifiedAt} on ${g.repo}`);
}

export const platforms = [...new Set(games.map((g) => g.platform).filter(Boolean) as string[])]
  .sort()
  .map((name) => ({ name, slug: slugify(name) }));

// Game groups use the owner-maintained `original` field. Slugs are independent of
// repository page slugs, and clean up accents and apostrophes for readable URLs.
export const gameSlug = (name: string) =>
  slugify(name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, ''));

export type OriginalGroup = { name: string; slug: string; games: Game[] };

const normalizedOriginal = (s: string) => s.trim().replace(/\s+/g, ' ');
const grouped = new Map<string, { name: string; games: Game[] }>();
for (const g of games) {
  if (!g.original) continue;
  const name = normalizedOriginal(g.original);
  const key = name.toLowerCase();
  const entry = grouped.get(key) ?? { name, games: [] };
  entry.games.push(g);
  grouped.set(key, entry);
}

export const originals: OriginalGroup[] = [...grouped.values()]
  .map((o) => ({ ...o, slug: gameSlug(o.name), games: [...o.games].sort((a, b) => b.stars - a.stars) }))
  .sort((a, b) => a.name.localeCompare(b.name));

const originalSlugs = new Set<string>();
for (const o of originals) {
  if (originalSlugs.has(o.slug)) throw new Error(`Duplicate original game slug: ${o.slug}`);
  originalSlugs.add(o.slug);
}

export type HostGroup = { name: string; slug: string; games: Game[] };

export const hostGroups: HostGroup[] = HOSTS
  .map((name) => ({ name, slug: slugify(name), games: games.filter((g) => g.hosts?.includes(name)) }))
  .filter((h) => h.games.length > 0);

const hostSlugs = new Set<string>();
for (const h of hostGroups) {
  if (hostSlugs.has(h.slug)) throw new Error(`Duplicate host slug: ${h.slug}`);
  hostSlugs.add(h.slug);
}

export const recentChanges = (n: number) => {
  const known = new Map(games.map((g) => [g.repo, g]));
  return (changeLog as any[])
    .filter((c) => known.has(c.repo))
    .slice(0, n)
    .map((c) => ({ ...c, game: known.get(c.repo)! }));
};
