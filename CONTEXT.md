# CONTEXT.md — present-state overview

Single authoritative home for stack, route inventory, build pipeline, and
external boundaries. `README.md` is the human entry; `AGENTS.md` only routes.
Folder contracts live in [`src/CONTEXT.md`](src/CONTEXT.md) and
[`scripts/CONTEXT.md`](scripts/CONTEXT.md); change impact lives in
[`effects/CONTEXT.md`](effects/CONTEXT.md).

## Stack

- Astro 7, `output: 'static'` in [`astro.config.mjs`](astro.config.mjs), with
  `@astrojs/sitemap`. No framework UI library; pages are Astro plus small
  vanilla TypeScript islands.
- TypeScript strict: [`tsconfig.json`](tsconfig.json) extends
  `astro/tsconfigs/strict`; `pnpm run check` runs `astro check`.
- Cloudflare Workers: [`wrangler.jsonc`](wrangler.jsonc) serves `dist/` as
  static assets on the `usecastor.dev` custom domain (`workers_dev: false`).

## Route inventory (authoritative)

| Route | Source | Purpose |
|---|---|---|
| `/` | `src/pages/index.astro` | Home: promise, ledger, finder, services, proof |
| `/install/` | `src/pages/install.astro` | Install guide for the MCP runtime |
| `/calculator/` | `src/pages/calculator.astro` | Offload calculator on ledger constants |
| `/deployments/` | `src/pages/deployments/index.astro` | Deployment recipe atlas |
| `/services/` | `src/pages/services/index.astro` | Service overview |
| `/services/inference/` | `src/pages/services/inference.astro` | Inference service |
| `/services/hybrid/` | `src/pages/services/hybrid.astro` | Hybrid service |
| `/services/sovereign/` | `src/pages/services/sovereign.astro` | Sovereign service |
| `/pricing/` | `src/pages/pricing.astro` | Published prices |
| `/proof/` | `src/pages/proof.astro` | Ledger, benchmarks, method |
| `/security/` | `src/pages/security.astro` | Threat model and controls |
| `/about/` | `src/pages/about.astro` | Story and principles |
| `/contact/` | `src/pages/contact.astro` | Review-request form |
| `/notes/` | `src/pages/notes/index.astro` | Field-notes index |
| `/notes/[slug]/` | `src/pages/notes/[slug].astro` | Note detail |
| `/notes/agents/` | `src/pages/notes/agents/index.astro` | Agents cluster hub |
| `/notes/cost/` | `src/pages/notes/cost/index.astro` | Cost cluster hub |
| `/notes/engines/` | `src/pages/notes/engines/index.astro` | Engines cluster hub |
| `/notes/hardware/` | `src/pages/notes/hardware/index.astro` | Hardware cluster hub |
| `/notes/sovereign/` | `src/pages/notes/sovereign/index.astro` | Sovereign cluster hub |
| `/privacy/` | `src/pages/privacy.astro` | Privacy policy |
| `/terms/` | `src/pages/terms.astro` | Terms |
| `/ledger.json` | `src/pages/ledger.json.ts` | Ledger endpoint, served verbatim |
| `/llms.txt` | `src/pages/llms.txt.ts` | LLM summary |
| `/llms-full.txt` | `src/pages/llms-full.txt.ts` | Full LLM text |
| `/rss.xml` | `src/pages/rss.xml.ts` | Field-notes feed |
| `/sitemap.xml` | `src/pages/sitemap.xml.ts` | Sitemap index aliasing `sitemap-0.xml` |
| `/404` | `src/pages/404.astro` | Not found |

Legacy and trailing-slash 301s live in [`public/_redirects`](public/_redirects),
not in this table.

## Build pipeline

`pnpm run build` runs, in order:

1. `sync:ledger` — `node scripts/sync-ledger.mjs`
2. `astro build`
3. `verify:data` with `--dist` — `node scripts/verify-data.mjs --dist`

The build is the only path that regenerates `src/data/ledger.json` before
building; `pnpm run check` and `pnpm run verify:data` alone do not regenerate it.

## External boundaries

- `~/.castor/telemetry/` (and `~/.castor/sessions/`) — read-only local
  telemetry. `scripts/sync-ledger.mjs` regenerates `src/data/ledger.json`
  from it; `scripts/verify-data.mjs` checks the committed ledger against it.
  Absent in CI, `sync:ledger` validates the committed ledger instead.
- `../castor/Cargo.toml` — sibling checkout, read-only. Its first
  `version = "..."` becomes `productVersion` in `src/data/ledger.json` via
  `scripts/sync-ledger.mjs` and is checked by `scripts/verify-data.mjs`.
