// Guide drift check (warning-only except orphans).
//
// Guides cite star counts that go stale as the daily sync refreshes
// data. Run this before committing guide tranches: it reports guide
// star claims that no longer match any project of that guide's
// original, and fails only on orphan guides (no matching original).
// Usage: node scripts/verify-guides.mjs
import { readFileSync, readdirSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../data/games.json', import.meta.url), 'utf8'));
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const gameSlug = (name) =>
  slugify(name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, ''));

const byOriginalSlug = new Map();
for (const g of Object.values(catalog)) {
  if (!g.approved || g.aliasOf || g.gone || !g.original) continue;
  const slug = gameSlug(g.original.trim().replace(/\s+/g, ' '));
  if (!byOriginalSlug.has(slug)) byOriginalSlug.set(slug, []);
  byOriginalSlug.get(slug).push(g);
}

const guideDir = new URL('../src/content/guides/', import.meta.url);
const files = readdirSync(guideDir).filter((f) => f.endsWith('.md')).sort();
let orphans = 0;
let warnings = 0;
for (const f of files) {
  const slug = f.replace(/\.md$/, '');
  const projects = byOriginalSlug.get(slug);
  if (!projects) {
    console.log(`ORPHAN ${f}: no approved original with slug ${slug}`);
    orphans++;
    continue;
  }
  const text = readFileSync(new URL(f, guideDir), 'utf8');
  const claimed = [...text.matchAll(/\(([\d,]+) stars/g)].map((m) => Number(m[1].replace(/,/g, '')));
  const actual = new Set(projects.map((g) => g.stars));
  for (const c of claimed) {
    if (!actual.has(c)) {
      console.log(`WARN ${f}: guide claims ${c} stars; catalog has ${[...actual].sort((a, b) => b - a).join(', ')}`);
      warnings++;
    }
  }
}
console.log(`checked ${files.length} guides: ${warnings} star drift warning(s), ${orphans} orphan(s)`);
process.exit(orphans > 0 ? 1 : 0);
