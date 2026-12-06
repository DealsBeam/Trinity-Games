// Mark duplicate repository entries as aliases of one canonical entry.
// Usage:
//   node scripts/canonicalize.mjs            # dry run, prints changes
//   node scripts/canonicalize.mjs --write    # writes aliasOf fields
import { readFile, writeFile } from 'node:fs/promises';

const path = 'data/games.json';
const write = process.argv.includes('--write');
const games = JSON.parse(await readFile(path, 'utf8'));

const groups = new Map();
for (const [key, g] of Object.entries(games)) {
  const repo = (g.repo || '').toLowerCase();
  if (!repo) continue;
  if (!groups.has(repo)) groups.set(repo, []);
  groups.get(repo).push(key);
}

const score = (key) => {
  const g = games[key];
  return (g.sources?.length || 0) * 1000 + (g.stars || 0);
};

let changed = 0;
const lines = [];

for (const [repo, keys] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
  if (keys.length < 2) continue;

  const approved = keys.filter((k) => games[k].approved && !games[k].gone);
  if (approved.length > 1) {
    throw new Error(`Multiple approved entries share ${repo}: ${approved.join(', ')}`);
  }

  const live = keys.filter((k) => !games[k].gone);
  const canonical =
    approved[0] ??
    live.find((k) => k.toLowerCase() === repo) ??
    [...(live.length ? live : keys)].sort((a, b) => score(b) - score(a) || a.localeCompare(b))[0];

  for (const key of keys) {
    if (key === canonical) {
      if (games[key].aliasOf) {
        delete games[key].aliasOf;
        changed++;
        lines.push(`${key}: cleared stale aliasOf`);
      }
      continue;
    }
    if (games[key].aliasOf !== canonical) {
      games[key].aliasOf = canonical;
      changed++;
      lines.push(`${key} -> ${canonical}`);
    }
  }
}

if (write && changed) {
  await writeFile(path, JSON.stringify(games, null, 1) + '\n');
}

const affected = new Set(lines.map((l) => (l.includes(' -> ') ? l.split(' -> ')[1] : l.split(':')[0])));
console.log(`${affected.size} duplicate group(s), ${changed} alias change(s).`);
for (const line of lines) console.log(`  ${line}`);
if (!write) console.log('Dry run only. Re-run with --write to save.');
