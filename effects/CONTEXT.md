# effects/CONTEXT.md — change-impact index

What breaks when an external input or route changes. Route inventory itself
is authoritative in [`../CONTEXT.md`](../CONTEXT.md); this index names the
consumers, not the routes.

## `../castor/Cargo.toml` version changes

- `scripts/sync-ledger.mjs` writes the new value as `productVersion` in
  `src/data/ledger.json`; `src/data/site.ts` re-exports it as
  `PRODUCT_VERSION` / `SITE.version`, so every version display
  (`src/layouts/Layout.astro`, `src/pages/about.astro`, `src/pages/llms*.ts`,
  components, notes) moves on the next sync.
- `scripts/verify-data.mjs` fails if the committed `ledger.json`
  `productVersion` differs from the sibling `Cargo.toml`. Fix: re-run
  `pnpm run sync:ledger`, then the verification gate.

## `~/.castor/telemetry/` (and `~/.castor/sessions/`) changes

- The next `pnpm run sync:ledger` regenerates `src/data/ledger.json`,
  `src/data/og-card-meta.json`, and `public/assets/og-card.png` (via
  `scripts/og-card.py`). Every ledger-driven page, `src/pages/ledger.json.ts`,
  and the calculator inherit the new figures through `src/data/site.ts`.
- `scripts/verify-data.mjs` fails when the committed ledger is older than
  local telemetry or older than `MAX_LEDGER_AGE_DAYS` (default 2). Fix:
  re-run `pnpm run sync:ledger` before `pnpm run check` / `pnpm run verify:data`.
- Sitemap `lastmod` for ledger-driven pages follows `ledger.json` `updated`
  via `astro.config.mjs`.

## Routes change

- Add, rename, or delete a page under `src/pages/` and update the
  authoritative inventory in [`../CONTEXT.md`](../CONTEXT.md) in the same
  change; `src/components/Header.astro` and `src/components/Footer.astro`
  navigation, `public/_redirects` trailing-slash pins, and
  `astro.config.mjs` `LEDGER_PAGES` (if ledger-driven) must move together.
- `src/pages/notes/[slug].astro` and cluster hubs depend on
  `src/data/notes.ts`; a new note slug needs a note entry, not a new page
  file, unless it is a cluster hub.
- Generated endpoints (`/ledger.json`, `/llms.txt`, `/llms-full.txt`,
  `/rss.xml`, `/sitemap.xml`) are not static files: they rebuild from
  `src/data/` on every `astro build`.

## `public/_redirects` changes

- `public/_redirects` is copied verbatim into `dist/` by the static build;
  a wrong target ships as a live 301. Targets must be canonical trailing-
  slash routes from [`../CONTEXT.md`](../CONTEXT.md).
- Legacy sources must stay paired (both with and without trailing slash)
  unless the legacy URL itself was never served with that form.
- Changing a route and its redirect together is one change: update
  [`../CONTEXT.md`](../CONTEXT.md), the page, and `public/_redirects`.
