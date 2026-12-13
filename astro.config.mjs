import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync, readdirSync } from 'node:fs';

// On GitHub Actions GITHUB_REPOSITORY is "owner/repo". Locally we fall back to placeholders.
const [owner, repo] = (process.env.GITHUB_REPOSITORY || 'OWNER/Trinity-Games').split('/');
const domain = process.env.CUSTOM_DOMAIN; // optional, set later as a repo variable

// Last-modified dates for the sitemap: detail pages use each project's
// verifiedAt, guided original pages use their guide's updated date.
// Best-effort only: any failure leaves pages without lastmod.
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const gameSlug = (name) =>
  slugify(name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, ''));
const pageSlug = (repoName) => repoName.split('/').map(slugify).join('--');
const lastmodByPath = new Map();
try {
  const basePrefix = domain ? '' : `/${repo}`;
  const catalog = JSON.parse(readFileSync(new URL('./data/games.json', import.meta.url), 'utf8'));
  for (const g of Object.values(catalog)) {
    if (!g.approved || g.aliasOf || g.gone || !g.verifiedAt) continue;
    lastmodByPath.set(`${basePrefix}/games/${pageSlug(g.repo)}/`, g.verifiedAt);
  }
  const guideDir = new URL('./src/content/guides/', import.meta.url);
  const guideDate = new Map();
  for (const f of readdirSync(guideDir)) {
    if (!f.endsWith('.md')) continue;
    const m = readFileSync(new URL(f, guideDir), 'utf8').match(/^updated:\s*(\d{4}-\d{2}-\d{2})/m);
    if (m) guideDate.set(f.replace(/\.md$/, ''), m[1]);
  }
  const seenOriginals = new Set();
  for (const g of Object.values(catalog)) {
    if (!g.approved || g.aliasOf || g.gone || !g.original) continue;
    const normalized = g.original.trim().replace(/\s+/g, ' ');
    const slug = gameSlug(normalized);
    if (seenOriginals.has(slug)) continue;
    seenOriginals.add(slug);
    const d = guideDate.get(slug);
    if (d) lastmodByPath.set(`${basePrefix}/original/${slug}/`, d);
  }
} catch {
  // Sitemap lastmod is optional; never fail the build over it.
}

export default defineConfig({
  site: domain ? `https://${domain}` : `https://${owner}.github.io`,
  base: domain ? '/' : `/${repo}`,
  integrations: [
    sitemap({
      serialize(item) {
        const lm = lastmodByPath.get(new URL(item.url).pathname);
        return lm ? { ...item, lastmod: lm } : item;
      },
    }),
  ],
});
