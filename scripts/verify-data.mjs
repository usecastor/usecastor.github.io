#!/usr/bin/env node
/**
 * Guard against stale or hand-edited figures.
 *
 * 1. Local telemetry vs committed ledger freshness (when ~/.castor exists).
 * 2. Product version vs sibling Castor checkout (when present).
 * 3. OG card sidecar metadata vs ledger.json (fails if PNG was not regenerated).
 * 4. Hard-coded legacy figures that must stay data-driven.
 * 5. Built dist/ values vs ledger.json (with --dist).
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const failures = [];
const notes = [];
const allowStale = process.env.ALLOW_STALE_LEDGER === '1';
const distMode = process.argv.includes('--dist');
const MAX_AGE_DAYS = Number(process.env.MAX_LEDGER_AGE_DAYS || 2);

function fail(msg) {
  failures.push(msg);
}
function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

const ledgerPath = path.join(root, 'src', 'data', 'ledger.json');
const payload = readJson(ledgerPath);
const ledger = payload.ledger;

// 1. Freshness
const updatedMs = Date.parse(`${payload.updated}T00:00:00Z`);
if (!Number.isFinite(updatedMs)) fail(`ledger.json has invalid updated date: ${payload.updated}`);
const ageDays = Math.floor((Date.now() - updatedMs) / 86_400_000);
if (ageDays > MAX_AGE_DAYS && !allowStale) {
  fail(
    `ledger.json is ${ageDays} days old (updated ${payload.updated}); run \`pnpm run sync:ledger\` (or set ALLOW_STALE_LEDGER=1).`,
  );
}
const statsPath = path.join(os.homedir(), '.castor', 'telemetry', 'stats.json');
if (fs.existsSync(statsPath)) {
  const stats = readJson(statsPath);
  const last = String(stats.last_recorded_session || stats.last_updated || '').slice(0, 10);
  if (last && payload.updated < last) {
    fail(`ledger.json (${payload.updated}) is behind local telemetry (${last}); run \`pnpm run sync:ledger\`.`);
  }
} else {
  notes.push('Local ~/.castor/telemetry not present; skipped live-telemetry comparison.');
}

// 2. Product version drift
const cargoPath = path.resolve(root, '..', 'castor', 'Cargo.toml');
if (fs.existsSync(cargoPath)) {
  const m = fs.readFileSync(cargoPath, 'utf8').match(/^\s*version\s*=\s*"([^"]+)"/m);
  if (m && payload.productVersion !== m[1]) {
    fail(`ledger.json productVersion ${payload.productVersion} != Castor Cargo.toml ${m[1]}; run \`pnpm run sync:ledger\`.`);
  }
}

// 3. OG card sidecar
const metaPath = path.join(root, 'src', 'data', 'og-card-meta.json');
const pngPath = path.join(root, 'public', 'assets', 'og-card.png');
const v2 = payload.v2EngineCohort || {};
const expectedMeta = {
  updated: payload.updated,
  updatedLabel: payload.updatedLabel,
  days: ledger.days,
  totalTokensDisplay: ledger.totalTokensDisplay,
  decodeTps: v2.decodeTps ?? ledger.decodeTps,
  cacheHitPct: v2.cacheHitPct ?? ledger.cacheHitPct,
  context: String(ledger.context || '500K daily').replace(' daily', ' ctx'),
  netSavingsPct: ledger.netSavingsPct,
  model: ledger.model,
  engine: ledger.engine,
};
if (!fs.existsSync(metaPath)) {
  fail('src/data/og-card-meta.json missing; run `python scripts/og-card.py`.');
} else {
  const meta = readJson(metaPath);
  for (const [k, v] of Object.entries(expectedMeta)) {
    if (meta[k] !== v) {
      fail(`OG card is stale: ${k} is ${JSON.stringify(meta[k])}, ledger has ${JSON.stringify(v)}; run \`python scripts/og-card.py\` (or pnpm sync:ledger).`);
    }
  }
}
if (!fs.existsSync(pngPath)) fail('public/assets/og-card.png missing.');

// 4. Legacy hard-coded figures that must not reappear
const forbidden = [
  ['src/components/Calculator.astro', '98.2%'],
  ['src/pages/calculator.astro', '98.2%'],
  ['src/data/notes.ts', '$0.365'],
  ['src/layouts/Layout.astro', "softwareVersion: '2.1.0'"],
  ['src/pages/about.astro', '<span>v2.1.0</span>'],
  ['src/pages/llms-full.txt.ts', 'Architecture at v2.1.0'],
  ['src/pages/services/hybrid.astro', 'v2.1.0'],
  ['src/components/SandboxInspector.astro', 'Castor v2.1.0'],
];
for (const [rel, needle] of forbidden) {
  const p = path.join(root, rel);
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8').includes(needle)) {
    fail(`Hard-coded legacy value ${JSON.stringify(needle)} found in ${rel}.`);
  }
}

// 5. Built output consistency
if (distMode) {
  const distDir = path.join(root, 'dist');
  const distLedger = path.join(distDir, 'ledger.json');
  if (!fs.existsSync(distLedger)) {
    fail('dist/ledger.json missing; build did not run.');
  } else if (readJson(distLedger).sha256 !== payload.sha256) {
    fail('dist/ledger.json hash differs from src/data/ledger.json.');
  }
  const indexHtml = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    const html = fs.readFileSync(indexHtml, 'utf8');
    if (!html.includes(`${ledger.totalTokensDisplay}`) || !html.includes(payload.updatedLabel)) {
      fail('dist/index.html does not contain the current ledger token total / updated label.');
    }
  }
  const calcHtml = path.join(distDir, 'calculator', 'index.html');
  if (fs.existsSync(calcHtml) && fs.readFileSync(calcHtml, 'utf8').includes('98.2%')) {
    fail('dist/calculator/index.html still contains the legacy 98.2% prompt share.');
  }
  const ogDist = path.join(distDir, 'assets', 'og-card.png');
  if (fs.existsSync(ogDist) && fs.existsSync(pngPath)) {
    const a = fs.readFileSync(ogDist);
    const b = fs.readFileSync(pngPath);
    if (!a.equals(b)) fail('dist/assets/og-card.png differs from public/assets/og-card.png.');
  }
}

for (const n of notes) console.log(`[verify:data] note: ${n}`);
if (failures.length) {
  console.error(`[verify:data] FAILED (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `[verify:data] OK — ledger ${payload.updated} (${ledger.days}d, ${ledger.totalTokensDisplay} tokens), v${payload.productVersion ?? '?'}, OG card fresh${distMode ? ', dist consistent' : ''}.`,
);
