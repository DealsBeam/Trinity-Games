import { readFile, writeFile } from 'node:fs/promises';

const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error('GITHUB_TOKEN missing');

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Bounded concurrency: enough to overlap network latency, far below GitHub's
// limits (100 concurrent requests; 2,000 GraphQL points/min secondary).
const CONCURRENCY = 4;
// Per-attempt deadline (headers + body). GitHub terminates API processing
// after ~10s, and the largest source payload is a few MB, so 30s is generous
// while still bounding a hung peer instead of waiting on undici defaults.
const FETCH_TIMEOUT_MS = 30000;

async function http(url, opts = {}, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { ...opts, signal: opts.signal ?? AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { 'User-Agent': 'games-sync', ...(opts.headers || {}) } });
      if (!res.ok) { const e = new Error(`HTTP ${res.status} ${url}`); e.status = res.status; throw e; }
      return res;
    } catch (e) {
      const permanent = e.status && e.status !== 429 && e.status < 500;
      if (i >= tries - 1 || permanent) throw e;
      await sleep(1000 * 2 ** i + Math.random() * 500);
    }
  }
}

// Run fn over items with at most `limit` in flight. Results keep input
// order. On the first failure no new items are started (in-flight ones may
// settle); the caller writes nothing in that case, exactly as before.
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  let failed = false;
  async function worker() {
    while (!failed && next < items.length) {
      const i = next++;
      try { results[i] = await fn(items[i], i); }
      catch (e) { failed = true; throw e; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const readJSON = async (p, fallback) => { try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fallback; } };

const sources = await readJSON('data/sources.json', []);
const prev = await readJSON('data/games.json', {});
const prevKeys = Object.keys(prev);

const SKIP = new Set(['topics','features','orgs','sponsors','settings','login','marketplace','apps','about','pricing','enterprise','collections','trending','security','resources','contact','site','signup','readme','user-attachments']);
const found = new Map();

function add(owner, name, src) {
  name = name.replace(/\.git$/i, '').replace(/\.+$/, '');
  if (!owner || !name || SKIP.has(owner.toLowerCase())) return;
  const key = `${owner}/${name}`.toLowerCase();
  if (!found.has(key)) found.set(key, { owner, name, sources: new Set() });
  found.get(key).sources.add(src);
}

// Fetch payloads concurrently, but parse below in source order so the
// first-seen owner/name casing (add() keeps the first) and log order are
// unchanged. Holding all texts at once costs ~17 MiB for current sources.
const sourceTexts = await mapLimit(sources, CONCURRENCY, async s => {
  try { return { ok: true, text: await (await http(s.url)).text() }; }
  catch (e) { return { ok: false, error: e }; }
});
for (let idx = 0; idx < sources.length; idx++) {
  const s = sources[idx];
  const fetched = sourceTexts[idx];
  if (!fetched.ok) {
    console.warn(`${s.name}: FAILED (${fetched.error.message})`);
    continue;
  }
  const text = fetched.text;
  for (const m of text.matchAll(/github\.com\/([\w.-]+)\/([\w.-]+)/g)) add(m[1], m[2], s.name);
  for (const m of text.matchAll(/"repo"\s*:\s*"([\w.-]+)\/([\w.-]+)"/g)) add(m[1], m[2], s.name);
  console.log(`${s.name}: ok`);
}

const TOPICS = ['recompilation','static-recompilation','decompilation','pc-port','n64recomp','source-port'];
const topicResults = await mapLimit(TOPICS, CONCURRENCY, async t => {
  try {
    const res = await http(`https://api.github.com/search/repositories?q=topic:${t}&sort=updated&per_page=100`, { headers: { Authorization: `bearer ${TOKEN}` } });
    return { ok: true, items: (await res.json()).items ?? [] };
  } catch (e) { return { ok: false, error: e }; }
});
TOPICS.forEach((t, idx) => {
  const fetched = topicResults[idx];
  if (!fetched.ok) {
    console.warn(`topic ${t}: FAILED (${fetched.error.message})`);
    return;
  }
  for (const r of fetched.items) add(r.owner.login, r.name, `topic:${t}`);
});

// Guard: a source outage must not look like "everything vanished".
if (prevKeys.length && found.size < prevKeys.length * 0.5) {
  throw new Error(`Only ${found.size} repos found vs ${prevKeys.length} known; refusing to continue`);
}
console.log(`found ${found.size} candidate repos`);

const keys = [...new Set([...found.keys(), ...prevKeys])];
const meta = new Map();
const missing = new Set();
const FIELDS = 'nameWithOwner url description stargazerCount isArchived isFork pushedAt licenseInfo{spdxId} latestRelease{tagName publishedAt}';

const batches = [];
for (let i = 0; i < keys.length; i += 50) batches.push(keys.slice(i, i + 50));
// Batches run CONCURRENCY-at-a-time. meta/missing are keyed by repo key and
// the output below iterates `keys` then sorts, so completion order cannot
// affect the result; each batch only mutates them synchronously after its
// response arrives.
await mapLimit(batches, CONCURRENCY, async kb => {
  const query = 'query{' + kb.map((k, j) => {
    const f = found.get(k);
    const [o, n] = f ? [f.owner, f.name] : prev[k].repo.split('/');
    return `r${j}:repository(owner:${JSON.stringify(o)},name:${JSON.stringify(n)}){${FIELDS}}`;
  }).join(' ') + '}';
  const res = await http('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const body = await res.json();
  if (!body.data) throw new Error('GraphQL returned no data');
  const errType = new Map();
  for (const e of body.errors ?? []) if (e.path?.[0]) errType.set(e.path[0], e.type);
  kb.forEach((k, j) => {
    const alias = `r${j}`;
    const r = body.data[alias];
    if (r) meta.set(k, r);
    else if (errType.get(alias) === 'NOT_FOUND') missing.add(k);
    // null for any other reason: unknown, keep the previous entry untouched
  });
});

// Guard: only entries we already published can trip this; junk candidates are expected to 404.
const newlyGone = [...missing].filter(k => prev[k]?.repo);
if (newlyGone.length > Math.max(5, prevKeys.length * 0.1)) {
  throw new Error(`${newlyGone.length} known repos reported missing at once; refusing to write`);
}

const today = new Date().toISOString().slice(0, 10);
const out = {};
for (const k of keys) {
  const r = meta.get(k);
  const old = prev[k] || {};
  const f = found.get(k);
  if (!r) {
    if (old.repo) out[k] = missing.has(k) ? { ...old, gone: true } : old;
    continue;
  }
  out[k] = {
    ...old, // keeps manual fields: type, stage, notes, approved
    repo: r.nameWithOwner,
    url: r.url,
    description: r.description,
    stars: r.stargazerCount,
    archived: r.isArchived,
    fork: r.isFork,
    pushedAt: r.pushedAt,
    license: r.licenseInfo?.spdxId ?? null,
    release: r.latestRelease ? { tag: r.latestRelease.tagName, date: r.latestRelease.publishedAt } : null,
    sources: [...(f ? f.sources : old.sources || [])].sort(),
    firstSeen: old.firstSeen || today,
    approved: old.approved ?? false,
    gone: false,
  };
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));

// Validate before writing, so a bad run fails the workflow instead of publishing junk.
for (const [k, v] of Object.entries(sorted)) {
  if (v.gone) continue;
  if (!v.repo || !String(v.url).startsWith('https://github.com/') || typeof v.stars !== 'number') {
    throw new Error(`Invalid entry: ${k}`);
  }
}

const changes = await readJSON('data/changes.json', []);
for (const [k, v] of Object.entries(sorted)) {
  if (v.gone || !v.approved) continue;
  if (v.release && v.release.tag !== prev[k]?.release?.tag) {
    changes.unshift({ at: today, type: 'release', repo: v.repo, tag: v.release.tag });
  }
}
await writeFile('data/changes.json', JSON.stringify(changes.slice(0, 200), null, 1) + '\n');
await writeFile('data/games.json', JSON.stringify(sorted, null, 1) + '\n');
console.log(`wrote ${Object.keys(sorted).length} entries (${missing.size} missing)`);
