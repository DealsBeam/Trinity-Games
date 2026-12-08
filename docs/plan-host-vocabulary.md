# Plan: extend the host-platform vocabulary

**Status: approved by the owner on 2026-12-08 and implemented.** The four labels were added to `HOSTS`; entries will use them as candidates are verified.

## Why

The host vocabulary approved in P1 is Windows, Linux, macOS, Steam Deck, Android, Switch homebrew and PS5 jailbroken. Clean, well-starred game projects are being held only because they run on a device outside that list. Examples found while screening batches 8 and 9:

| Project | Device | Stars | Why it was held |
|---|---|---:|---|
| EstebanPdN/zelda-tmc-3ds | Nintendo 3DS | 862 | Host not in the vocabulary |
| EstebanPdN/zelda-alttp-3ds | Nintendo 3DS | 825 | Host not in the vocabulary |
| MiniBandit/MKW-3DS | Nintendo 3DS | 312 | Host not in the vocabulary |
| jnmartin84/wipeout-dc | Dreamcast | 181 | Host not in the vocabulary |
| chrissotraidis/sunpad | iPhone / iPad | 207 | Host not in the vocabulary |
| Project-Holon/eidos (Vita build) | PS Vita | 156 | Secondary host not in the vocabulary |

A missing host does not make these bad entries, but publishing them as "Runs on: Not recorded" wastes the device pages and filters that P1 added.

## Proposed additions

Add these labels to `HOSTS` in `src/lib/games.ts`:

- `Nintendo 3DS (homebrew)`
- `Dreamcast`
- `iOS`
- `PlayStation Vita (homebrew)`

Keep the existing seven unchanged. `Wii (homebrew)` and `Web browser` can wait until a selected project needs them.

## What changes

- `HOSTS` in `src/lib/games.ts` (validation is already driven by it).
- The glossary's host-platform entry and the home/device page labels, which are generated.
- `README.md` and `AGENTS.md` field notes.

Nothing else: `hosts` is already a string array, the `/on/<slug>/` pages and filters are generated from `HOSTS`, and `scripts/sync.mjs` already preserves the field.

## Backfill after approval

Re-open the held candidates, verify assets and playability as usual, and add them in the next batch. The 3DS ports are mature; Dreamcast and iOS projects need the same evidence gate as everything else.

## Risks and decisions

- **Platform confusion:** labels must say homebrew or jailbroken where the device needs it, and the glossary must repeat that this is the device you run on, not the original game's platform.
- **iOS is closed:** most iOS projects need sideloading or a paid account. The entry can still be useful, but the summary should say so.
- **Dreamcast** is a console, not a PC, but it runs homebrew ports and is a real host.

Decisions for the owner: approve the four labels, or name a different subset.
