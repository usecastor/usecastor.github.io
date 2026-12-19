// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

/** Pages whose content tracks the live telemetry ledger. The standalone
 * calculator page reads its constants from ledger.json, so it moves with it.
 * /install/ is not ledger-driven; it resolves through the git source mapping
 * in lastmodFor below. */
const LEDGER_PAGES = new Set([
  '/',
  '/proof/',
  '/deployments/',
  '/pricing/',
  '/calculator/',
  '/about/',
  '/services/hybrid/',
  '/notes/',
]);

const ledgerPath = path.join(root, 'src', 'data', 'ledger.json');
const ledgerUpdated = /** @type {{ updated?: string }} */ (
  JSON.parse(fs.readFileSync(ledgerPath, 'utf8'))
).updated;

/**
 * Note lastmods: `date` in src/data/notes.ts plays the dateModified ??
 * datePublished role (the Article JSON-LD in notes/[slug].astro publishes the
 * same field for both). Parsed from source so the sitemap never depends on
 * build-time clock state.
 */
function noteLastmods() {
  const src = fs.readFileSync(path.join(root, 'src', 'data', 'notes.ts'), 'utf8');
  // Only the NOTES array region — cluster/hub definitions carry no dates.
  const cutoff = src.indexOf('export function getNote');
  const notesSrc = cutoff > 0 ? src.slice(0, cutoff) : src;
  const map = new Map();
  const re = /slug:\s*'([^']+)'\s*,[\s\S]{0,400}?date:\s*'(\d{4}-\d{2}-\d{2})'/g;
  let m;
  while ((m = re.exec(notesSrc)) !== null) map.set(m[1], m[2]);
  return map;
}

const noteLastmod = noteLastmods();

/** Last commit touching a repo-relative path, ISO 8601; undefined if none.
 * @param {string | undefined} relPath
 * @returns {string | undefined}
 */
function gitLastmod(relPath) {
  if (!relPath) return undefined;
  try {
    const out = execFileSync(
      'git',
      ['log', '-1', '--format=%cI', '--', relPath],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    return out || undefined;
  } catch {
    return undefined;
  }
}

/** Map a URL pathname to its source file, if one exists.
 * @param {string} pathname
 * @returns {string | undefined}
 */
function sourceFileFor(pathname) {
  const cleaned = pathname.replace(/\/+$/, '');
  const candidates = [];
  if (cleaned === '') {
    candidates.push('src/pages/index.astro');
  } else {
    const rel = cleaned.replace(/^\//, '');
    candidates.push(
      `src/pages/${rel}/index.astro`,
      `src/pages/${rel}.astro`,
      `src/pages/${rel}.ts`,
      `src/pages/${rel}/index.ts`,
    );
  }
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(root, candidate))) return candidate;
  }
  return undefined;
}

/**
 * Deterministic lastmod per URL — never a fabricated build timestamp:
 *   /notes/<slug>/        → the note's date from src/data/notes.ts
 *   ledger-driven pages   → ledger.json `updated`
 *   everything else       → last git commit touching the mapped source file
 *   unresolvable           → lastmod omitted (honest absence beats faking it)
 * @param {string} url
 * @returns {string | undefined}
 */
function lastmodFor(url) {
  const pathname = new URL(url).pathname;
  if (LEDGER_PAGES.has(pathname)) return ledgerUpdated;
  const noteMatch = pathname.match(/^\/notes\/([^/]+)\/$/);
  if (noteMatch) {
    // Note pages interpolate live ledger figures into titles, summaries and
    // bodies, so their effective lastmod is the newer of the note date and
    // the ledger update.
    const base = noteLastmod.get(noteMatch[1]) ?? gitLastmod(sourceFileFor(pathname));
    if (!base) return ledgerUpdated;
    if (!ledgerUpdated) return base;
    return base > ledgerUpdated ? base : ledgerUpdated;
  }
  return gitLastmod(sourceFileFor(pathname));
}

// Production target: GitHub Pages via .github/workflows/deploy.yml.
// The workflow sets ASTRO_BASE=/ and ASTRO_SITE=https://usecastor.dev.
export default defineConfig({
  base: process.env.ASTRO_BASE || '/',
  site: process.env.ASTRO_SITE || 'https://usecastor.dev',
  output: 'static',
  integrations: [
    sitemap({
      // Legacy stub pages (/claude-code-local-llm, /enterprise/air-gapped-coding-agent,
      // /benchmarks/qwen3-8-27b-rtx-3090) were removed in favor of true 301s in
      // public/_redirects, so no sitemap exclusion filter is needed.
      serialize(item) {
        const lastmod = lastmodFor(item.url);
        if (!lastmod) {
          const { lastmod: _dropped, ...rest } = item;
          return rest;
        }
        return { ...item, lastmod };
      },
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: 'github-dark-default',
    },
  },
});