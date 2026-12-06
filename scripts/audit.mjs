// Phase 1 candidate audit and dry-run manifest.
// Usage:
//   node scripts/audit.mjs [--limit=100] [--out=/tmp/trinity-phase1] [--no-write] [--include-out]
//
// This script never approves anything. It ranks candidates, flags likely
// out-of-scope or risky entries, and writes a manifest for the owner to review.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.findIndex((a) => a === name || a.startsWith(`${name}=`));
  if (i < 0) return fallback;
  const value = argv[i];
  return value.includes('=') ? value.slice(value.indexOf('=') + 1) : argv[i + 1] ?? fallback;
};

const limit = Math.max(1, Number(arg('--limit', '100')));
const outDir = arg('--out', '/tmp/trinity-phase1');
const write = !argv.includes('--no-write');
const includeOut = argv.includes('--include-out');
const SINCE = '2024-11-25';

const NAME_JUNK = /awesome|[-_]list|list[-_]|resources|tools?|toolkit|tooling|template|starter|example|dotfiles|badge|collection|curated|index|meta$/i;
const IN_SCOPE = /\b(?:port(?:ed|ing)?|recompil\w*|decompil\w*|remak\w*|remaster\w*|re-?implement\w*|recreat\w*|clon\w*|based\s+(?:on|upon)|disassembl\w*|devolv\w*)\b/i;
const TOOL = /\b(emulator|emulation|launcher|frontend|library|framework|sdk|plugin|installer|patcher|script|docker|website|tutorial|benchmark|loader|wrapper|tool|toolkit|engine|decompiler|api)\b/i;
const COMPAT = /\b(compatibility\s+layer|translation\s+layer|runtime|wrapper)\b/i;
const MOD = /\b(mod|mods|mod\s+loader|modding)\b/i;
const CLIENT = /\b(client|server)\b/i;
const ORIGINAL = /\b(open[\s-]?source\s+(?:game|rts|rpg|platformer|shooter|roguelike|strategy|simulation|voxel)|game[\s-]creation|rhythm\s+game|tower\s+defense|survival\s+game|collectible\s+card\s+game|mmorpg|sandbox\s+game|game\s+repository|simulation\s+game|strategy\s+game)\b/i;
const ASSET_MENTION = /\b(?:baserom|base\s+rom|bios|firmware|\.(?:z64|n64|v64|iso|rom|gba|gbc|nds|3ds|cia|wad|pk3|pak|cue|chd|xiso|xbe|dol|elf))\b/i;
const LEAK_MENTION = /\b(?:leaked|confidential|under\s+nda|proprietary\s+sdk|stolen|unreleased\s+build|dev\s+build\s+leak)\b/i;
const BYO = /\b(?:bring\s+your\s+own|your\s+own\s+copy|own\s+the\s+original|dump\s+(?:your|the)\s+(?:game|rom|disc)|requires?\s+(?:a\s+|your\s+own\s+)?(?:rom|iso|game\s+files?|disc))\b/i;

// Prior owner decisions. These stay flagged and out of the default review list.
const KNOWN = new Map([
  ['isledecomp/isle', 'decomp-only'],
  ['zeldaret/oot', 'ships original assets'],
  ['opendriver2/redriver2', 'ships original assets'],
  ['pret/pokeemerald', 'ships original assets'],
  ['lostartefacts/trx', 'asset provenance unclear'],
]);

const games = JSON.parse(await readFile('data/games.json', 'utf8'));

const eligible = (g) => {
  const sources = g.sources?.length || 0;
  return (
    !g.approved &&
    !g.rejected &&
    !g.gone &&
    !g.fork &&
    !g.archived &&
    !g.aliasOf &&
    Boolean(g.description) &&
    (g.pushedAt || '').slice(0, 10) >= SINCE &&
    !NAME_JUNK.test(g.repo || '') &&
    ((g.stars || 0) >= 100 || ((g.stars || 0) >= 50 && sources >= 2))
  );
};

const classify = (g) => {
  const text = `${g.repo || ''} ${g.description || ''} ${g.original || ''}`;
  const inScope = IN_SCOPE.test(text);
  const outReasons = [];
  const prior = KNOWN.get((g.repo || '').toLowerCase());
  if (prior) outReasons.push(`prior decision: ${prior}`);
  if (TOOL.test(text)) outReasons.push('tool/emulator');
  if (COMPAT.test(text)) outReasons.push('compatibility layer');
  if (MOD.test(text)) outReasons.push('mod');
  if (CLIENT.test(text)) outReasons.push('client/server');
  if (ORIGINAL.test(text)) outReasons.push('original-game language');

  const flags = [...outReasons];
  if (!inScope) flags.push('no port/recomp/decomp keyword');
  if (!g.original) flags.push('no original game title');
  if (!g.license) flags.push('no license');
  else if (g.license === 'NOASSERTION') flags.push('license unclear');
  if (!g.release) flags.push('no release');
  if ((g.sources?.length || 0) < 2) flags.push('single source');
  if ((g.stars || 0) < 100) flags.push('under 100 stars');
  if ((g.description || '').length < 80) flags.push('short description');
  if ((g.repo || '').toLowerCase().startsWith('pret/')) flags.push('pret decomp: check assets');
  if (ASSET_MENTION.test(text)) flags.push('asset-file mention');
  if (LEAK_MENTION.test(text)) flags.push('leak-risk language');
  if (BYO.test(text)) flags.push('BYO game files');

  const verdict = prior || (outReasons.length && !inScope)
    ? 'likely-out'
    : inScope && !outReasons.length
      ? 'likely-in'
      : 'needs-review';

  let score = (g.sources?.length || 0) * 150 + Math.min(g.stars || 0, 3000);
  if (g.release) score += 500;
  if (g.license) score += 250;
  if (g.original) score += 300;
  if (inScope) score += 600;
  if (verdict === 'likely-in') score += 1000;
  if (verdict === 'likely-out') score -= 5000;
  score -= outReasons.length * 1200;
  if ((g.description || '').length < 80) score -= 200;
  if (ASSET_MENTION.test(text)) score -= 200;
  if (LEAK_MENTION.test(text)) score -= 1000;

  return { inScope, outReasons, flags, verdict, score };
};

const all = Object.entries(games);
const totals = {
  catalog: all.length,
  approved: all.filter(([, g]) => g.approved && !g.gone).length,
  aliases: all.filter(([, g]) => g.aliasOf).length,
  eligible: 0,
  likelyIn: 0,
  needsReview: 0,
  likelyOut: 0,
  withOriginal: 0,
  withRelease: 0,
  withLicense: 0,
};

const candidates = [];
for (const [key, g] of all) {
  if (!eligible(g)) continue;
  const c = classify(g);
  totals.eligible++;
  if (c.verdict === 'likely-in') totals.likelyIn++;
  else if (c.verdict === 'needs-review') totals.needsReview++;
  else totals.likelyOut++;
  if (g.original) totals.withOriginal++;
  if (g.release) totals.withRelease++;
  if (g.license) totals.withLicense++;
  candidates.push({
    key,
    repo: g.repo,
    url: g.url,
    stars: g.stars,
    sources: g.sources ?? [],
    pushedAt: g.pushedAt,
    release: g.release,
    license: g.license,
    original: g.original ?? null,
    description: g.description ?? '',
    verdict: c.verdict,
    flags: c.flags,
    score: c.score,
  });
}

candidates.sort((a, b) => b.score - a.score || b.stars - a.stars || a.repo.localeCompare(b.repo));
const visible = includeOut ? candidates : candidates.filter((c) => c.verdict !== 'likely-out');
const selected = visible.slice(0, limit);

const escapeCell = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
const truncate = (value, n) => (value.length > n ? `${value.slice(0, n - 1)}…` : value);
const releaseText = (release) => (release ? `${release.tag} (${String(release.date).slice(0, 10)})` : '');

const manifest = {
  generatedAt: new Date().toISOString(),
  gate: 'not approved/rejected/gone/fork/archived/alias; has description; pushed since 2024-11-25; 100+ stars OR 50+ stars with 2+ sources',
  totals,
  selected: selected.length,
  candidates: selected,
};

const md = [
  '# Trinity Games — Phase 1 candidate review',
  '',
  `Generated: ${manifest.generatedAt}`,
  '',
  `Gate: ${manifest.gate}`,
  '',
  `Eligible: ${totals.eligible} · likely in scope: ${totals.likelyIn} · needs review: ${totals.needsReview} · likely out: ${totals.likelyOut}`,
  '',
  `Selected ${selected.length} candidate(s). Likely-out entries are ${includeOut ? 'included' : 'excluded'}; use --include-out to inspect them.`,
  '',
  'The verdict is a heuristic. It is not an approval or rejection. Final decisions are the owner\'s.',
  '',
  '| # | Repo | Stars | Sources | Pushed | Release | License | Verdict | Flags | Description |',
  '|---:|---|---:|---:|---|---|---|---|---|---|',
  ...selected.map((c, i) => `| ${i + 1} | [${escapeCell(c.repo)}](${c.url}) | ${c.stars} | ${c.sources.length} | ${String(c.pushedAt).slice(0, 10)} | ${escapeCell(releaseText(c.release))} | ${escapeCell(c.license ?? '')} | ${c.verdict} | ${escapeCell(c.flags.join(', '))} | ${escapeCell(truncate(c.description, 160))} |`),
  '',
].join('\n');

const csvHeader = ['key', 'repo', 'stars', 'sources', 'pushedAt', 'release', 'license', 'original', 'verdict', 'flags', 'description', 'decision', 'tier', 'type', 'stage', 'platform', 'title', 'summary'];
const csv = [
  csvHeader.join(','),
  ...selected.map((c) => [
    c.key,
    c.repo,
    c.stars,
    c.sources.length,
    String(c.pushedAt).slice(0, 10),
    releaseText(c.release),
    c.license ?? '',
    c.original ?? '',
    c.verdict,
    c.flags.join('; '),
    c.description,
    '', '', '', '', '', '', '',
  ].map(csvCell).join(',')),
].join('\n') + '\n';

if (write) {
  await mkdir(outDir, { recursive: true });
  await writeFile(`${outDir}/manifest.json`, JSON.stringify(manifest, null, 1) + '\n');
  await writeFile(`${outDir}/manifest.md`, md);
  await writeFile(`${outDir}/manifest.csv`, csv);
}

console.log(`Catalog ${totals.catalog}; approved ${totals.approved}; aliases ${totals.aliases}.`);
console.log(`Eligible ${totals.eligible}: likely-in ${totals.likelyIn}, needs-review ${totals.needsReview}, likely-out ${totals.likelyOut}.`);
console.log(`Metadata: original ${totals.withOriginal}, release ${totals.withRelease}, license ${totals.withLicense}.`);
console.log(`Selected ${selected.length} candidate(s).`);
if (write) console.log(`Wrote ${outDir}/manifest.{json,md,csv}`);
else console.log('No files written (--no-write).');
