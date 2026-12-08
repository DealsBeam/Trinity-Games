# Plan: entry metadata (P1)

**Status: approved by the owner on 2026-12-08 and implemented.** `tier` was deferred.

## Problem

Each entry has `platform` (the original game's platform) and `stage` (`playable` or `builds-rom`). That cannot answer the questions people actually have:

- Can I run it on Windows, Linux, Steam Deck, macOS or Android?
- Is it finished, playable, partly playable or a demo?
- What must I supply: my disc, a dump, keys, a specific game version?

## Proposed fields

Additive and owner-maintained. `scripts/sync.mjs` spreads the previous entry (`...old`), so these fields survive the daily sync without touching the workflow or the sync safeguards.

| Field | Type | Allowed values | Public |
|---|---|---|---|
| `hosts` | string[] | Windows, Linux, macOS, Steam Deck, Android, Nintendo Switch (homebrew), PlayStation 5 (jailbroken) | yes |
| `playability` | string | finished, playable, partial, demo, builds-only | yes |
| `requires` | string[] | disc, dump, keys, update, bios, patch, none | yes |
| `gameVersion` | string | free text, e.g. `1.9.0` | yes |
| `verifiedAt` | string | ISO date, e.g. `2026-12-08` | yes |
| `tier` | string | curated (default), listed | yes |

`stage` stays unchanged for compatibility. `playability` refines it:

- `stage: playable` becomes finished, playable, partial or demo.
- `stage: builds-rom` or no stage becomes builds-only.

Meaning of the playability values:

- **finished**: the maintainer reports the game can be played start to finish.
- **playable**: it boots and plays, possibly with bugs.
- **partial**: some modes, levels or sections work.
- **demo**: a tech demo or limited preview.
- **builds-only**: it produces a binary or ROM but is not presented as playable.

`requires` describes what you must supply. It never links to where to get it. `hosts` records only what the project states; silence is not evidence that a platform is unsupported. `tier` records the review level described on `/standards/`; all current entries are curated, and listed is not used until the owner changes that policy.

## UI changes after approval

1. **Project page**: "Runs on" tags, a playability badge, a specific "What you need" list in place of the generic two bullets, and "Last verified".
2. **Original page comparison table**: add "Runs on" and "Playability" columns; keep type, platform, release, stars and license.
3. **Home filters**: host-platform and playability selects; URL parameters `host` and `play` beside `q`, `type`, `platform`, `stage` and `sort`.
4. **Host pages** at `/on/<slug>/` for Windows, Linux and the rest, cross-linked from project pages and the glossary. `/platform/` keeps meaning the original platform.
5. **Glossary**: add host platform and playability terms.

## Data rules

- Record only what the repository states. Never infer "Windows only" from silence.
- Missing values render as "Not recorded", never as "unsupported".
- New approvals must set `hosts` and `playability` before publishing; existing entries are backfilled in batches.
- Validate: known values only, no duplicates, non-empty `hosts` for new approvals, and playability consistent with stage.

## Backfill

260 approved entries. Use the READMEs already cached in the batch verification files and each repo page, working platform by platform. Windows will dominate, Linux and Steam Deck will be common, and Android, Switch homebrew and PS5 will be rare. Batches are owner-approved like catalog batches.

## Rollout

1. Owner approves this plan, the vocabulary and the meanings.
2. Add validation and field documentation; set 20 sample entries; build and check.
3. Add the UI; verify with a throwaway catalog; present the pages for review.
4. Backfill the rest in batches, then require the fields for new approvals.

Estimated effort: one to two days of implementation plus the backfill.

## Decisions (resolved 2026-12-08)

- The vocabulary and the five playability levels were approved.
- Steam Deck implies Linux: an entry that supports Steam Deck also records Linux.
- Host pages were included (`/on/` and `/on/<slug>/`).
- `tier` is deferred until listed entries are actually planned.

## What does not change

- No new dependencies.
- No workflow or sync-safeguard changes.
- No change to `platform` or `stage` meanings.
- No game files or downloads.
