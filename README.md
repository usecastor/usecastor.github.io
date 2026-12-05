# Castor — website

The public site for **Castor**, the deployment bench for coding agents.

Static Astro site in the **Alpine Mineral & Glacial Cobalt** design system: bright
glacial alabaster ground, deep slate granite ink, glacial cobalt accent, and
dark alpine-night instrument panels reserved for real telemetry. No synthetic
"AI" terminal, no glow slop.

## Stack

| Layer | Package |
|---|---|
| Framework | `astro@7` (`output: 'static'`), `@astrojs/sitemap` |
| Type | TypeScript (strict via `astro/tsconfigs/strict`) |
| Styling | Hand-written CSS in `src/styles/global.css`; design tokens are CSS variables |
| Fonts | `@fontsource-variable/archivo`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono` — self-hosted, Latin subsets |
| Interactivity | Small vanilla TypeScript islands in Astro `<script>` blocks: finder, calculator, ledger tabs, contact form, mobile menu |
| Deploy | Vercel (`vercel.json`) or GitHub Pages (`.github/workflows/deploy.yml`) |

No React, no Tailwind, no motion library. The site ships static HTML and a few
kilobytes of interaction.

## Routes

| Route | File | Purpose |
|---|---|---|
| `/` | `src/pages/index.astro` | Promise, live ledger, deployment finder, services, proof, calculator, install |
| `/deployments/` | `src/pages/deployments/index.astro` | Full recipe atlas + finder |
| `/services/` | `src/pages/services/index.astro` | Service overview |
| `/services/inference/` | `src/pages/services/inference.astro` | X-ray, sprint, retainer |
| `/services/hybrid/` | `src/pages/services/hybrid.astro` | Cloud + local rollout, support matrix |
| `/services/sovereign/` | `src/pages/services/sovereign.astro` | Local-only pilot, claim ladder |
| `/pricing/` | `src/pages/pricing.astro` | Published prices and exclusions |
| `/proof/` | `src/pages/proof.astro` | Ledger, benchmarks, method, claims |
| `/security/` | `src/pages/security.astro` | Threat model, controls, egress boundary |
| `/about/` | `src/pages/about.astro` | Story, principles, contact |
| `/contact/` | `src/pages/contact.astro` | Review request form (opens an email draft) |
| `/notes/` | `src/pages/notes/index.astro` | Field notes |
| `/notes/[slug]/` | `src/pages/notes/[slug].astro` | Note detail |
| `/privacy/`, `/terms/` | `src/pages/privacy.astro`, `src/pages/terms.astro` | Plain-language policies |
| `/llms.txt`, `/llms-full.txt` | `src/pages/llms.txt.ts`, `src/pages/llms-full.txt.ts` | Generated from the same data as the pages |
| `/404` | `src/pages/404.astro` | Not found |

Old routes redirect to the new ones (meta refresh + `vercel.json` redirects):
`/claude-code-local-llm/` → `/services/hybrid/`,
`/enterprise/air-gapped-coding-agent/` → `/services/sovereign/`,
`/benchmarks/qwen3-8-27b-rtx-3090/` → `/proof/`.

## Data and claims

`src/data/site.ts` is the single source of truth for telemetry, benchmark rows,
pricing, and the claims index. `src/data/recipes.ts` holds the deployment atlas.
`src/data/notes.ts` holds the field notes.

Rules:

- A number on the site must come from those files, not from a hard-coded string.
- Independent and vendor benchmark rows are separate columns. Never blend them.
- "Shipped" means present tense and verifiable. "Pilot" means delivered in the
  sovereign engagement. "Roadmap" never appears in a comparison table.
- The ledger is a `castor stats --json` snapshot of the current telemetry window. If it is
  refreshed, update `LEDGER` and the `updated` date together.

## Commands

```bash
pnpm install
pnpm dev        # local dev server
pnpm build      # static build -> dist/
pnpm preview    # serve the built site
pnpm check      # astro check (strict TS)
```

On Windows, the scripts run without POSIX env syntax. The old
`ASTRO_TELEMETRY_DISABLED=1` prefix was removed for that reason.

## Design system

- **Ground:** `#f7f9fc` alabaster ground, `#ffffff` surface, `#edf2f7` recessed, `#e2e8f0` stone.
- **Ink:** `#0b1324` / `#334155` / `#526075`.
- **Accent:** Glacial Cobalt `#0f52ee` (`#0a3ec2` hover, `#e8f0fe` soft).
- **Instrument:** `#0a101d` alpine-night panels (`#111a2e` / `#17233b`), 1px hairline, `#38bdf8` river accent, `#34d399` ok.
- **Type:** Archivo display; IBM Plex Sans body; IBM Plex Mono numerals. Sentence case;
  body ≥16px; labels ≥11px and never the only carrier of meaning.
- **Layout:** 12-column mental model, asymmetric 7/5 or 8/4, hairline rules, 8–16px radius.
- **Motion:** CSS transitions only, 120–240ms; `prefers-reduced-motion` respected.

The homepage and subpages share the same language: glacial alabaster for the
argument, dark alpine-night instrument panels only where real data lives.

## Deploy

**Vercel:** import the repo; framework `astro`; `vercel.json` sets clean URLs,
security headers, and redirects. Set `ASTRO_SITE` if the canonical origin is not
`https://usecastor.github.io`.

**GitHub Pages:** `.github/workflows/deploy.yml` builds with `ASTRO_BASE=/` and
`ASTRO_SITE=https://usecastor.github.io`, then publishes `dist/`. GitHub Pages
cannot set custom headers; use Vercel or Cloudflare if you need CSP/HSTS.

## Content notes

- The contact form does not post to a server. It builds a `mailto:` draft in the
  visitor's client, so there is no stored form data and no backend to maintain.
- The calculator includes GPU amortisation, power, and a cache-aware cloud
  counterfactual. It defaults to Sonnet 5.5, not the most expensive model.
- The deployment finder filters a curated list; it does not invent a recipe. If
  no recipe matches, it says so and offers a review.
