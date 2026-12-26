# scripts/CONTEXT.md — script contracts

`scripts/` regenerates and guards the data the site publishes. The build
sequence is authoritative in [`../CONTEXT.md`](../CONTEXT.md); this file
states each script's own reads, writes, and check.

## sync-ledger.mjs (`pnpm run sync:ledger`)

- Reads `~/.castor/telemetry/` and `~/.castor/sessions/` (disk-only, no GPU)
  and the first `version` in `../castor/Cargo.toml`.
- Writes `src/data/ledger.json` (including `productVersion` and `sha256`),
  then regenerates the OG card via `og-card.py` when Pillow is available.
- If local telemetry is absent, validates the committed `ledger.json` and
  exits 0. This is the CI path.
- Check: `pnpm run verify:data`.

## verify-data.mjs (`pnpm run verify:data`)

- Reads `src/data/ledger.json`, local telemetry freshness, `../castor/Cargo.toml`
  version, `src/data/og-card-meta.json` and `public/assets/og-card.png`, and
  scans for forbidden hard-coded legacy figures.
- Writes nothing. With `--dist` (used by `pnpm run build`), also checks
  `dist/ledger.json`, `dist/index.html`, and `dist/calculator/index.html`.
- Check: exit 0 is the pass; any failure names the stale or hand-edited
  artifact and the regeneration command.

## og-card.py

- Reads `src/data/ledger.json` and renders the 1200×630 social card.
- Writes `public/assets/og-card.png` and `src/data/og-card-meta.json`.
- Run automatically by `sync-ledger.mjs`; also runnable directly. Skips
  cleanly when Pillow is not installed.
- Check: `pnpm run verify:data` compares the sidecar against the ledger.
