# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The audience is deliberately broad: everyone (owner-confirmed; no segment is prioritized over another). Groups evidenced in the repository include players who own a game and want to run it natively on PC or a handheld, Steam Deck and handheld owners checking device support, developers and modders studying decompilations and recompilations, and readers arriving from the owner's gaming and tech blog. Prioritization among these groups is an open decision.

## Product Purpose

Trinity Games is a hand-reviewed index of game decompilations, recompilations, ports and remakes. It links to each project's own repository and never hosts games, ROMs, downloads or game assets; visitors need their own copy of the original game. Success means a trusted catalog people return to in order to find, compare and choose the right native project for a game they own. Stated targets: 400 entries at 90 days (reached, 400 approved) and 2,000 entries over 9–12 months.

## Positioning

Owner-confirmed positioning is deliberately broad: everything — one place to discover projects, compare them, check what is required, and buy the original game. The confirmed mechanism a neighboring catalog could not truthfully copy without the same work: owner-approved entries grouped by original game, with comparison tables, host-device and playability metadata, requirement notes, and public verification standards. A narrower positioning claim is an open decision.

## Operating Context

Static Astro site on GitHub Pages. A daily workflow refreshes GitHub facts (stars, releases, licenses, activity) in `data/games.json`; owner-maintained fields (titles, types, platforms, originals, summaries, hosts, playability, requirements, approval) survive syncs. The owner approves every entry through batch review manifests; the site builds with Node >= 22.23.4 and is checked with `npm run build` and `npm run check` (internal links). Local development uses `npm run dev`; the owner works on Linux (Bazzite).

## Capabilities and Constraints

Binding constraints (all owner-confirmed):

- Legal and trust: never host or link game files, ROMs, keys or downloads; no projects built from leaked material or distributing copyrighted game assets; owner approval for every entry; public verification standards on `/standards/`.
- Technical: static site only; no new dependencies without approval; no analytics, cookies, trackers or third-party runtime requests; reuse existing code and platform features before adding anything.
- Brand system: dark launcher layout with the tokens in `src/styles/global.css` (Inter and Space Grotesk, amber accent); no box art or third-party imagery.
- Affiliate policy: Amazon buy links are labelled sponsored with on-page disclosure and never affect which projects are listed.

Functional scope: game decompilations, recompilations, source ports and engine remakes only. Tools, emulators, launchers, compatibility layers, mods and original games are out of scope. `platform` means the original game's platform; `hosts` means where a project runs, recorded only when the project states it.

Open decisions (do not invent answers): audience prioritization, a narrower positioning claim, a "listed" tier below curated review (deferred), custom domain, and the trademark check on the name.

## Brand Commitments

Name: Trinity Games. Tagline: "Decomps. Recomps. Ports." Voice is plain and factual: summaries are written in our own words, unknowns are shown as "Not recorded", and experimental or incomplete projects say so. The no-hosting rule and the affiliate disclosure are brand commitments, not just legal ones.

## Evidence on Hand

- Catalog data: `data/games.json` (400 approved entries, 117 aliases at the time of writing) and the daily release log in `data/changes.json`.
- Public machine-readable export: `/api/v1/games.json` (the same approved catalog, without buy links or internal notes).
- Editorial content: guides in `src/content/guides/` (24 original-game guides), plus `/standards/` and `/glossary/`.
- Verification practice: batch manifests and asset/playability checks recorded outside the site content; entry facts refresh daily from GitHub.

Absences future work must not fabricate: no testimonials, user counts, benchmarks or press claims are on hand.

## Product Principles

1. Trust over coverage: approval, evidence and asset checks come before adding entries.
2. Your copy, your machine: visitors bring their own game; we link to projects and host nothing.
3. Small and static: reuse the platform and existing code first; add nothing that needs a runtime service.
4. Decide per game: organize by original game and device, compare options, then recommend honestly, including experimental status.
5. Say what is known: record only project-stated facts, mark gaps as not recorded, and correct mistakes openly.

## Accessibility & Inclusion

Established practice (see also Vercel's Web Interface Guidelines, adopted as the UI checklist): full keyboard support with visible focus, at least 44px targets, 16px+ form text, `prefers-reduced-motion` respected, URL-reflected browse state, labelled controls, contrast at AA or better, and a skip link to main content. No product-specific user needs beyond this standard have been confirmed.
