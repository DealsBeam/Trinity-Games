import type { APIRoute } from 'astro';
import { games, gameSlug } from '../../../lib/games';
import { u } from '../../../site';

// Public, read-only catalog export. Owner-maintained fields only; no review
// notes, rejected entries or unapproved repositories are included.
export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL('https://owner.github.io');
  const abs = (p: string) => new URL(u(p), base).href;
  const entries = [...games]
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((g) => ({
      repo: g.repo,
      url: g.url,
      title: g.title,
      type: g.type ?? null,
      stage: g.stage ?? null,
      platform: g.platform ?? null,
      original: g.original ?? null,
      summary: g.summary ?? null,
      hosts: g.hosts ?? [],
      playability: g.playability ?? null,
      requires: g.requires ?? [],
      gameVersion: g.gameVersion ?? null,
      verifiedAt: g.verifiedAt ?? null,
      stars: g.stars,
      license: g.license,
      release: g.release,
      pushedAt: g.pushedAt,
      page: abs(`games/${g.slug}/`),
      originalPage: g.original ? abs(`original/${gameSlug(g.original)}/`) : null,
    }));
  const payload = {
    version: 1,
    site: abs(''),
    count: entries.length,
    games: entries,
  };
  return new Response(JSON.stringify(payload, null, 1) + '\n', {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
