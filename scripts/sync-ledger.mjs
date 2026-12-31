#!/usr/bin/env node
/**
 * Syncs Castor's public telemetry ledger (`src/data/ledger.json`) from local
 * `~/.castor/telemetry/` files (disk-only, never touches the GPU) or from an
 * explicit `--json <path>` export.
 *
 * Cloud counterfactual rates mirror `castor stats` (src/telemetry/mod.rs):
 * Claude Sonnet 5 list with a 5-minute cache TTL — $2.00/M uncached input,
 * $0.20/M cache read, $2.50/M expired-TTL cache write, $10.00/M output.
 * Cache read/write token counts come from the engine-reported
 * `cloud_cache_read_tokens` / `cloud_cache_write_tokens` fields, exactly as
 * `rollup.rs` bills them; only when those fields are absent does it fall back
 * to treating every cached token as a read.
 *
 * Local electricity uses the conservative `castor stats` basis: session wall
 * clock at 250 W × $0.18/kWh (never the active-GPU-only lower bound).
 *
 * When `~/.castor/telemetry` is absent (for example in CI), validates the
 * committed `src/data/ledger.json` and exits 0.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const outPath = path.join(repoRoot, 'src', 'data', 'ledger.json');

function readJsonIfExists(p) {
  try {
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    }
  } catch (err) {
    console.warn(`[sync:ledger] Failed reading ${p}: ${err.message}`);
  }
  return null;
}

// Claude Sonnet 5 list rates (USD per million tokens), mirroring castor's
// src/telemetry/mod.rs constants. Cache reads pay 0.1x base input; expired
// 5-minute-TTL prefixes are re-billed as 1.25x cache writes.
const PROMPT_COST_PER_MILLION = 2.0;
const CACHE_READ_COST_PER_MILLION = 0.2;
const CACHE_WRITE_COST_PER_MILLION = 2.5;
const COMPLETION_COST_PER_MILLION = 10.0;
// Conservative session-wall-time power basis (castor stats): full 250 W draw
// across session wall clock at $0.18/kWh.
const SYSTEM_POWER_WATTS = 250;
const ELECTRICITY_RATE_USD_PER_KWH = 0.18;

// Dec 2026 API tiers for the offload savings ladder. Same workload, same
// 5-min cache-write/read split as the primary baseline; `id` keys the ledger.
const COUNTERFACTUAL_TIERS = [
  {
    id: 'peer-coding',
    name: 'Peer Coding Equivalent',
    model: 'Claude Sonnet 5 / GPT-6.2-Sol',
    role: 'Primary headline baseline',
    in: PROMPT_COST_PER_MILLION,
    read: CACHE_READ_COST_PER_MILLION,
    write: CACHE_WRITE_COST_PER_MILLION,
    out: COMPLETION_COST_PER_MILLION,
  },
  {
    id: 'flagship-architect',
    name: 'Flagship Architect Offload',
    model: 'Claude Opus 5.5 / Gemini 4 Argon',
    role: 'What you avoid when delegating out of a flagship cloud architect',
    in: 4.0,
    read: 0.2,
    write: 5.0,
    out: 20.0,
  },
  {
    id: 'heavy-flagship',
    name: 'Heavy / Fast Flagship Offload',
    model: 'GPT-6.2-Astra / Opus 5.5 Fast',
    role: 'Heavy flagship delegation',
    in: 8.0,
    read: 0.4,
    write: 10.0,
    out: 40.0,
  },
];

function counterfactualFor(tokens, tier) {
  const cached = Math.min(tokens.cachedTokens, tokens.promptTokens);
  const uncached = Math.max(0, tokens.promptTokens - cached);
  const reads = Math.min(tokens.cacheReadTokens, cached);
  const writes = Math.min(tokens.cacheWriteTokens, Math.max(0, cached - reads));
  return Number(
    ((uncached * tier.in + reads * tier.read + writes * tier.write + tokens.completionTokens * tier.out) /
      1_000_000).toFixed(2),
  );
}

function fmtBillionsOrMillions(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  return n.toLocaleString('en-US');
}

function formatDateLabel(ms) {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function formatFullDateLabel(ms) {
  const d = new Date(ms);
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// Live v2 engine cohort: finalized sessions in ~/.castor/sessions whose
// dispatch events are engine-timed (llamAmpere or Seppia, timing_source
// "llama.cpp" or "seppia") on/after the cutoff.
// Pure engine-reported throughput — no backfill calibration, no wall clock.
const V2_ENGINE_CUTOFF = '2026-12-05T00:00:00Z';
const V2_DECODE_P95_MIN_TOKENS = 64;

function percentileSorted(sorted, p) {
  if (sorted.length === 0) return null;
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.min(lo + 1, sorted.length - 1);
  const frac = idx - lo;
  return sorted[lo] + (sorted[hi] - sorted[lo]) * frac;
}

function medianSorted(sorted) {
  return percentileSorted(sorted, 0.5);
}

function buildV2EngineCohort(stats) {
  const sessionsDir = path.join(os.homedir(), '.castor', 'sessions');
  let dirEntries = [];
  try {
    dirEntries = fs.readdirSync(sessionsDir);
  } catch {
    return null;
  }

  const agg = {
    sessions: 0,
    turns: 0,
    promptTokens: 0,
    cachedTokens: 0,
    completionTokens: 0,
    reasoningTokens: 0,
    enginePromptTokens: 0,
    engineDecodeTokens: 0,
    enginePromptMs: 0,
    engineDecodeMs: 0,
  };
  const decodeRates = [];
  const ttfts = [];

  for (const sid of dirEntries) {
    const eventsPath = path.join(sessionsDir, sid, 'events.jsonl');
    let raw;
    try {
      raw = fs.readFileSync(eventsPath, 'utf8');
    } catch {
      continue;
    }
    const events = [];
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      try {
        events.push(JSON.parse(line));
      } catch {
        // tolerate partially flushed trailing lines
      }
    }
    // Finalized sessions only (a `final` event with a completed status).
    const finalized = events.some((e) => e.type === 'final' && e.status === 'completed');
    if (!finalized) continue;
    const v2Turns = events.filter(
      (e) =>
        e.type === 'dispatch' &&
        (e.timestamp || '') >= V2_ENGINE_CUTOFF &&
        ['llama.cpp', 'seppia'].includes(e.metrics?.timing_source ?? ''),
    );
    if (v2Turns.length === 0) continue;

    agg.sessions += 1;
    agg.turns += v2Turns.length;
    for (const e of v2Turns) {
      const m = e.metrics;
      agg.promptTokens += m.prompt_tokens || 0;
      agg.cachedTokens += m.cached_tokens || 0;
      agg.completionTokens += m.completion_tokens || 0;
      agg.reasoningTokens += m.reasoning_tokens || 0;
      // engine_prompt_tokens is the physically uncached prefix; fall back to
      // prompt_tokens for events that predate the field.
      agg.enginePromptTokens += m.engine_prompt_tokens ?? m.prompt_tokens ?? 0;
      agg.engineDecodeTokens += m.engine_decode_tokens || 0;
      agg.enginePromptMs += m.engine_prompt_ms || 0;
      agg.engineDecodeMs += m.engine_decode_ms || 0;
      if (typeof m.ttft_ms === 'number') ttfts.push(m.ttft_ms);
      const decodeTokens = m.engine_decode_tokens || 0;
      const decodeMs = m.engine_decode_ms || 0;
      if (decodeTokens >= V2_DECODE_P95_MIN_TOKENS && decodeMs > 0) {
        decodeRates.push(decodeTokens / (decodeMs / 1000));
      }
    }
  }

  const scanCohort =
    agg.sessions === 0
      ? null
      : (() => {
          decodeRates.sort((a, b) => a - b);
          ttfts.sort((a, b) => a - b);
          return {
            cutoff: V2_ENGINE_CUTOFF,
            engine: 'engine-timed cohort (mixed: Qwen4 + Muse Glimmer)',
            sessions: agg.sessions,
            turns: agg.turns,
            totalTokens: agg.promptTokens + agg.completionTokens,
            promptTokens: agg.promptTokens,
            cachedTokens: agg.cachedTokens,
            cacheHitPct: Number(((agg.cachedTokens / Math.max(1, agg.promptTokens)) * 100).toFixed(1)),
            completionTokens: agg.completionTokens,
            reasoningSharePct: Number(((agg.reasoningTokens / Math.max(1, agg.completionTokens)) * 100).toFixed(1)),
            decodeTps: Number((agg.engineDecodeTokens / (agg.engineDecodeMs / 1000)).toFixed(1)),
            prefillTps: Math.round(agg.enginePromptTokens / (agg.enginePromptMs / 1000)),
            ingestionTps: Math.round(agg.promptTokens / (agg.enginePromptMs / 1000)),
            p95DecodeTps: decodeRates.length
              ? Number(percentileSorted(decodeRates, 0.95).toFixed(1))
              : null,
            peakDecodeTps: decodeRates.length ? Number(decodeRates[decodeRates.length - 1].toFixed(1)) : null,
            decodeSampleTurns: decodeRates.length,
            medianTtftMs: ttfts.length ? Number(medianSorted(ttfts).toFixed(1)) : null,
          };
        })();

  // stats.json's `v2_cohort` is what `castor stats` prints and includes the
  // archived baseline; prefer it for the headline cohort figures so the site
  // reconciles with `castor stats` exactly. The session-event scan supplies
  // the fields stats.json does not publish.
  const sc = stats?.v2_cohort;
  if (!sc) return scanCohort;
  const totalTokens = sc.tokens ?? scanCohort?.totalTokens ?? 0;
  const promptTokens = sc.prompt_tokens ?? scanCohort?.promptTokens ?? 0;
  const cachedTokens = sc.cached_tokens ?? scanCohort?.cachedTokens ?? 0;
  const completionTokens =
    scanCohort && scanCohort.sessions === (sc.sessions ?? 0)
      ? scanCohort.completionTokens
      : Math.max(0, totalTokens - promptTokens);
  return {
    cutoff: V2_ENGINE_CUTOFF,
    engine: 'engine-timed cohort (mixed: Qwen4 + Muse Glimmer)',
    sessions: sc.sessions ?? scanCohort?.sessions ?? 0,
    turns: sc.turns ?? scanCohort?.turns ?? 0,
    totalTokens,
    promptTokens,
    cachedTokens,
    cacheHitPct:
      sc.cache_hit_pct ??
      Number(((cachedTokens / Math.max(1, promptTokens)) * 100).toFixed(1)),
    completionTokens,
    reasoningSharePct: scanCohort?.reasoningSharePct ?? 0,
    decodeTps: sc.decode_tps ?? scanCohort?.decodeTps ?? 0,
    prefillTps: Math.round(sc.prefill_tps ?? scanCohort?.prefillTps ?? 0),
    ingestionTps: Math.round(sc.effective_prefill_tps ?? scanCohort?.ingestionTps ?? 0),
    p95DecodeTps: sc.decode_p95_tps ?? scanCohort?.p95DecodeTps ?? null,
    peakDecodeTps: sc.decode_peak_tps ?? scanCohort?.peakDecodeTps ?? null,
    decodeSampleTurns: scanCohort?.decodeSampleTurns ?? 0,
    medianTtftMs: sc.median_ttft_ms ?? scanCohort?.medianTtftMs ?? null,
  };
}

function basenameLower(p) {
  return String(p || '').replace(/\\\\/g, '\\').split(/[\\/]/).pop().toLowerCase();
}

function cliModelArg(ep) {
  const cli = Array.isArray(ep?.cli_flags) ? ep.cli_flags : [];
  const idx = cli.indexOf('--model');
  return idx >= 0 ? basenameLower(cli[idx + 1]) : '';
}

function classifyProvenance(ep) {
  const bin = basenameLower(ep?.binary_path);
  const model = String(ep?.model || ep?.served_model || ep?.engine_reported_model || '').toLowerCase();
  const arg = cliModelArg(ep);
  if (!bin && !model) return null;
  if ((bin === 'seppia.exe' || bin === 'powershell.exe' || bin === 'powershell') && model.includes('qwen4')) {
    return { id: 'seppia-qwen4', engine: 'Seppia', model: 'Qwen4-35B-A3B', quant: 'not recorded' };
  }
  if (bin === 'seppia.exe' && model.includes('muse')) {
    return { id: 'seppia-muse', engine: 'Seppia', model: 'Muse Glimmer 1.5 30B', quant: 'not recorded' };
  }
  if (bin === 'llama-server.exe' && model.includes('qwen4')) {
    return { id: 'llamacpp-qwen4', engine: 'llama.cpp (glimmer-turbo-win)', model: 'Qwen4-35B-A3B', quant: 'not recorded' };
  }
  if (bin === 'llama-server.exe' && model.includes('muse')) {
    return { id: 'llamacpp-muse', engine: 'llama.cpp (glimmer-turbo-win)', model: 'Muse Glimmer 1.5 30B', quant: 'not recorded' };
  }
  if (bin === 'glimmer-forge.exe' || bin === 'start_castor_live.bat') {
    let quant = 'launcher-recorded';
    if (arg.includes('ud-q4_k_xl')) quant = 'UD-Q4_K_XL';
    else if (arg.includes('gsq-rco-iq3_xxs')) quant = 'GSQ-RCO IQ3_XXS';
    else if (arg.includes('int4-q4_k')) quant = 'Meta INT4 Q4_K';
    return {
      id: 'glimmer-forge-muse',
      engine: 'Glimmer Forge',
      model: 'Muse Glimmer 1.5 30B',
      quant,
      version: String(ep?.engine_version || '').trim() || 'pre-0.3.10',
    };
  }
  return null;
}

function readSessionProvenance() {
  const sessionsDir = path.join(os.homedir(), '.castor', 'sessions');
  const map = new Map();
  let entries = [];
  try {
    entries = fs.readdirSync(sessionsDir);
  } catch {
    return map;
  }
  for (const sid of entries) {
    const f = path.join(sessionsDir, sid, 'events.jsonl');
    let fd;
    try {
      fd = fs.openSync(f, 'r');
      const buf = Buffer.alloc(262144);
      const n = fs.readSync(fd, buf, 0, buf.length, 0);
      const text = buf.toString('utf8', 0, n);
      for (const line of text.split('\n')) {
        if (!line.includes('"session_start"') || !line.includes('engine_provenance')) continue;
        try {
          const e = JSON.parse(line);
          if (e.type === 'session_start' && e.engine_provenance) {
            map.set(sid, { ts: e.timestamp || '', ep: e.engine_provenance });
          }
        } catch {
          // tolerate partial trailing line
        }
        break;
      }
    } catch {
      // skip unreadable session
    } finally {
      if (fd !== undefined) {
        try { fs.closeSync(fd); } catch {}
      }
    }
  }
  return map;
}

/**
 * Versioned ledger: attribute provenance-recorded sessions (session_start
 * engine_provenance, first emitted 2026-12-13) to the engine/model that
 * actually served them, and put the remainder in an explicit pre-provenance
 * residual bucket. This is what prevents the 118-day aggregate from being
 * mislabelled as the current stack.
 */
function buildStackHistory(ledger) {
  const prov = readSessionProvenance();
  const cache = readJsonIfExists(path.join(os.homedir(), '.castor', 'telemetry', '.stats_cache.json'));
  const sessionsMap = cache?.sessions || {};
  const groups = new Map();
  let earliestRecorded = null;

  for (const [sid, s] of Object.entries(sessionsMap)) {
    const p = prov.get(sid);
    if (!p) continue;
    const cls = classifyProvenance(p.ep);
    if (!cls) continue;
    const a = s?.agg || {};
    let g = groups.get(cls.id);
    if (!g) {
      g = {
        ...cls,
        firstTs: p.ts,
        lastTs: p.ts,
        sessions: 0,
        turns: 0,
        promptTokens: 0,
        cachedTokens: 0,
        completionTokens: 0,
        toolCalls: 0,
        toolErrors: 0,
        engineDecodeTokens: 0,
        engineDecodeMs: 0,
        variants: new Map(),
      };
      groups.set(cls.id, g);
    }
    if (p.ts && (!g.firstTs || p.ts < g.firstTs)) g.firstTs = p.ts;
    if (p.ts && (!g.lastTs || p.ts > g.lastTs)) g.lastTs = p.ts;
    if (p.ts && (!earliestRecorded || p.ts < earliestRecorded)) earliestRecorded = p.ts;
    g.sessions += 1;
    g.turns += a.turns || 0;
    g.promptTokens += a.prompt_tokens || 0;
    g.cachedTokens += a.cached_tokens || 0;
    g.completionTokens += a.completion_tokens || 0;
    g.toolCalls += a.tool_calls || 0;
    g.toolErrors += a.tool_errors || 0;
    g.engineDecodeTokens += a.engine_decode_tokens || 0;
    g.engineDecodeMs += a.engine_decode_ms || 0;
    if (g.id === 'glimmer-forge-muse') {
      const vkey = `${cls.version} · ${cls.quant}`;
      const v = g.variants.get(vkey) || { version: cls.version, quant: cls.quant, sessions: 0, turns: 0, tokens: 0 };
      v.sessions += 1;
      v.turns += a.turns || 0;
      v.tokens += (a.prompt_tokens || 0) + (a.completion_tokens || 0);
      g.variants.set(vkey, v);
    }
  }

  const recorded = [...groups.values()]
    .filter((g) => g.sessions > 0)
    .sort((a, b) => (a.firstTs < b.firstTs ? -1 : 1));

  let recSessions = 0, recTurns = 0, recTokens = 0, recPrompt = 0, recCached = 0, recCompletion = 0, recToolCalls = 0, recToolErrors = 0;
  const entries = recorded.map((g) => {
    const tokens = g.promptTokens + g.completionTokens;
    recSessions += g.sessions;
    recTurns += g.turns;
    recTokens += tokens;
    recPrompt += g.promptTokens;
    recCached += g.cachedTokens;
    recCompletion += g.completionTokens;
    recToolCalls += g.toolCalls;
    recToolErrors += g.toolErrors;
    const entry = {
      id: g.id,
      engine: g.engine,
      model: g.model,
      quant: g.quant,
      windowStart: (g.firstTs || '').slice(0, 10),
      windowEnd: (g.lastTs || '').slice(0, 10),
      sessions: g.sessions,
      turns: g.turns,
      tokens,
      promptTokens: g.promptTokens,
      cachedTokens: g.cachedTokens,
      completionTokens: g.completionTokens,
      cacheHitPct: Number(((g.cachedTokens / Math.max(1, g.promptTokens)) * 100).toFixed(1)),
      decodeTps: g.engineDecodeMs > 0 ? Number((g.engineDecodeTokens / (g.engineDecodeMs / 1000)).toFixed(1)) : null,
      toolCalls: g.toolCalls,
      toolErrors: g.toolErrors,
      provenance: 'recorded',
    };
    if (g.variants && g.variants.size > 0) {
      entry.variants = [...g.variants.values()].sort((a, b) => (a.sessions < b.sessions ? 1 : -1));
    }
    if (g.id === 'glimmer-forge-muse') {
      const allVariants = [...g.variants.values()];
      const versioned = allVariants.filter((v) => !String(v.version).startsWith('pre-'));
      const latest = (versioned.length ? versioned : allVariants).sort((a, b) => (a.version < b.version ? -1 : 1)).pop();
      entry.latestVersion = latest?.version || null;
      if (latest?.quant) {
        entry.quant = latest.quant;
        entry.engine = `${entry.engine} ${latest.version}`;
      }
    }
    return entry;
  });

  // Residual: aggregate ledger minus all provenance-attributed sessions.
  const residualEnd = earliestRecorded
    ? new Date(Date.parse(earliestRecorded) - 86_400_000).toISOString().slice(0, 10)
    : ledger.windowEnd;
  const parsedStart = new Date(`${ledger.windowStart} UTC`);
  const residual = {
    id: 'qwen4-pre-provenance',
    engine: 'llamAmpere (pre-provenance)',
    model: 'Qwen4-35B-A3B',
    quant: 'ATX-24GB-4.6bpw + engram-q8_0 PLE sidecar',
    windowStart: Number.isNaN(parsedStart.getTime()) ? ledger.windowStart : parsedStart.toISOString().slice(0, 10),
    windowEnd: residualEnd,
    sessions: Math.max(0, ledger.sessions - recSessions),
    turns: Math.max(0, ledger.turns - recTurns),
    tokens: Math.max(0, ledger.totalTokens - recTokens),
    promptTokens: Math.max(0, ledger.promptTokens - recPrompt),
    cachedTokens: Math.max(0, ledger.cachedTokens - recCached),
    completionTokens: Math.max(0, ledger.completionTokens - recCompletion),
    cacheHitPct: 0,
    decodeTps: ledger.decodeTps,
    toolCalls: Math.max(0, ledger.toolCalls - recToolCalls),
    toolErrors: Math.max(0, ledger.toolErrors - recToolErrors),
    provenance: 'residual',
    notes: 'Total ledger minus sessions with session_start.engine_provenance (first recorded 2026-12-13); includes the 432-session archived baseline.',
  };
  residual.cacheHitPct = Number(((residual.cachedTokens / Math.max(1, residual.promptTokens)) * 100).toFixed(1));
  return [residual, ...entries];
}

function buildFromLocalTelemetry() {
  const telDir = path.join(os.homedir(), '.castor', 'telemetry');
  const statsPath = path.join(telDir, 'stats.json');
  const cachePath = path.join(telDir, '.stats_cache.json');
  const archivePath = path.join(telDir, 'archive', 'archived_baseline.json');
  const backfillPath = path.join(telDir, 'velocity_backfill.json');

  const stats = readJsonIfExists(statsPath);
  const cache = readJsonIfExists(cachePath);
  const archive = readJsonIfExists(archivePath);
  const backfill = readJsonIfExists(backfillPath);

  if (!stats && !cache) {
    return null;
  }

  const base = archive || {
    first_ms: Date.parse(stats?.first_recorded_session || '2026-09-04T22:58:00Z'),
    sessions: 0,
    turns: 0,
    prompt_tokens: 0,
    cached_tokens: 0,
    cache_eligible_prompt_tokens: 0,
    completion_tokens: 0,
    reasoning_tokens: 0,
    tool_calls: 0,
    tool_errors: 0,
    duration_ms: 0,
    inference_compute_ms: 0,
    cloud_cache_read_tokens: null,
    cloud_cache_write_tokens: 0,
    tool_calls_by_name: {},
    tool_errors_by_name: {},
  };

  // Reconcile active sessions from .stats_cache.json (authoritative per-session rollup)
  const sessionsMap = cache?.sessions || {};
  const sessionList = Object.entries(sessionsMap);

  let active = {
    sessions: sessionList.length || stats?.total_sessions || 0,
    turns: 0,
    prompt: 0,
    cached: 0,
    eligible: 0,
    completion: 0,
    reasoning: 0,
    toolCalls: 0,
    toolErrors: 0,
    inferenceMs: 0,
    lastMs: Date.parse(stats?.last_recorded_session || new Date().toISOString()),
    decodeTokens: 0,
    decodeMs: 0,
    prefillTokens: 0,
    prefillMs: 0,
    durationMs: 0,
    cacheRead: null,
    cacheWrite: 0,
    tools: {},
    toolErrorsMap: {},
  };

  if (sessionList.length > 0) {
    for (const [sid, s] of sessionList) {
      const a = s?.agg || {};
      active.turns += a.turns || 0;
      active.prompt += a.prompt_tokens || 0;
      active.cached += a.cached_tokens || 0;
      active.eligible += a.cache_eligible_prompt_tokens || 0;
      active.completion += a.completion_tokens || 0;
      active.reasoning += a.reasoning_tokens || 0;
      active.toolCalls += a.tool_calls || 0;
      active.toolErrors += a.tool_errors || 0;
      active.inferenceMs += a.inference_compute_ms || 0;
      active.durationMs += a.duration_ms || 0;
      if (a.cloud_cache_read_tokens != null) {
        active.cacheRead = (active.cacheRead || 0) + a.cloud_cache_read_tokens;
      } else {
        // Older session aggregates without the read/write split: bill cached
        // tokens as reads, same as the archived-baseline rule in rollup.rs.
        active.cacheRead = (active.cacheRead || 0) + (a.cached_tokens || 0);
      }
      active.cacheWrite += a.cloud_cache_write_tokens || 0;
      if (a.last_ms && a.last_ms > active.lastMs) active.lastMs = a.last_ms;

      const bf = backfill?.sessions?.[sid];
      if (bf && bf.decode_ms > 0) {
        active.decodeTokens += bf.decode_tokens || 0;
        active.decodeMs += bf.decode_ms || 0;
        active.prefillTokens += bf.prefill_tokens || 0;
        active.prefillMs += bf.prefill_ms || 0;
      } else if ((a.decode_duration_ms || 0) > 0 && (a.decode_tokens || 0) > 0) {
        active.decodeTokens += a.decode_tokens;
        active.decodeMs += a.decode_duration_ms;
      }

      for (const [tName, cnt] of Object.entries(a.tool_calls_by_name || {})) {
        active.tools[tName] = (active.tools[tName] || 0) + cnt;
      }
      for (const [tName, cnt] of Object.entries(a.tool_errors_by_name || {})) {
        active.toolErrorsMap[tName] = (active.toolErrorsMap[tName] || 0) + cnt;
      }
    }
  } else if (stats) {
    active.turns = stats.total_turns || 0;
    active.prompt = stats.total_prompt_tokens || 0;
    active.cached = stats.total_cached_tokens || 0;
    active.eligible = stats.total_cache_eligible_prompt_tokens || 0;
    active.completion = stats.total_completion_tokens || 0;
    active.reasoning = stats.total_reasoning_tokens || 0;
    active.toolCalls = stats.total_tool_calls || 0;
    active.toolErrors = stats.total_tool_errors || 0;
    active.inferenceMs = stats.inference_compute_ms || 0;
    active.durationMs = stats.total_duration_ms || 0;
    active.cacheRead = stats.cloud_cache_read_tokens ?? null;
    active.cacheWrite = stats.cloud_cache_write_tokens || 0;
    active.tools = stats.tool_calls || {};
    active.toolErrorsMap = stats.tool_errors || {};
  }

  // Include archived baseline calibration if present
  const archBf = backfill?.sessions?.['__baseline__'];
  if (archBf && archBf.decode_ms > 0) {
    active.decodeTokens += archBf.decode_tokens || 0;
    active.decodeMs += archBf.decode_ms || 0;
    active.prefillTokens += archBf.prefill_tokens || 0;
    active.prefillMs += archBf.prefill_ms || 0;
  }

  const totalTurns = (base.turns || 0) + active.turns;
  const totalSessions = (base.sessions || 0) + active.sessions;
  const promptTokens = (base.prompt_tokens || 0) + active.prompt;
  const cachedTokens = (base.cached_tokens || 0) + active.cached;
  const cacheEligibleTokens = (base.cache_eligible_prompt_tokens || 0) + active.eligible;
  const completionTokens = (base.completion_tokens || 0) + active.completion;
  const reasoningTokens = (base.reasoning_tokens || 0) + active.reasoning;
  const totalTokens = promptTokens + completionTokens;
  const toolCalls = (base.tool_calls || 0) + active.toolCalls;
  const toolErrors = (base.tool_errors || 0) + active.toolErrors;
  // Session wall clock (conservative power basis), mirroring rollup.rs's
  // total_duration_ms = archived baseline duration + active session durations.
  const totalDurationMs = (base.duration_ms || 0) + active.durationMs;
  // Engine-reported cache read/write split. The archived baseline has no such
  // fields; rollup.rs bills its cached tokens as reads there, so mirror that.
  const baseCacheRead = base.cloud_cache_read_tokens ?? base.cached_tokens ?? 0;
  const baseCacheWrite = base.cloud_cache_write_tokens || 0;
  // Mirror rollup.rs's clamps: reads and writes can never exceed the cached
  // pool (counterfactualFor also re-clamps against the final cached total).
  const cacheReadTokens = Math.min(active.cacheRead ?? 0, cachedTokens) + Math.min(baseCacheRead, base.cached_tokens || 0);
  const cacheWriteTokens = active.cacheWrite + baseCacheWrite;

  const firstMs = base.first_ms || Date.parse(stats?.first_recorded_session || '2026-09-04T22:58:00Z');
  const lastMs = active.lastMs;
  const days = Math.max(1, Math.ceil((lastMs - firstMs) / 86_400_000));

  const decodeTps =
    active.decodeMs > 0
      ? Number((active.decodeTokens / (active.decodeMs / 1000)).toFixed(1))
      : Number((backfill?.calibration?.decode_tps || stats?.avg_decode_tps || 111.2).toFixed(1));
  const prefillTps =
    active.prefillMs > 0
      ? Math.round(active.prefillTokens / (active.prefillMs / 1000))
      : Math.round(backfill?.calibration?.prefill_tps || 914);

  // Conservative session-wall-time power basis, matching `castor stats`:
  // full system draw across session wall clock — never the active-GPU-only
  // lower bound. (rollup.rs additionally blends an idle tier for engine-timed
  // sessions; wall clock at full draw is the upper bound and is what we bill.)
  const totalComputeMs = (base.inference_compute_ms || 0) + active.inferenceMs;
  const powerWatts = stats?.system_power_watts || SYSTEM_POWER_WATTS;
  const ratePerKwh = stats?.electricity_rate_usd || ELECTRICITY_RATE_USD_PER_KWH;
  const wallHours = totalDurationMs / 3_600_000;
  const wallKwh = wallHours * (powerWatts / 1000);
  const computeKwh = (totalComputeMs / 3_600_000) * (powerWatts / 1000);
  const electricityKwh = Number(Math.max(wallKwh, computeKwh).toFixed(2));
  const electricityUsd = Number((electricityKwh * ratePerKwh).toFixed(2));

  // Cache-aware cloud counterfactual at Claude Sonnet 5 list ($2.00/M
  // uncached in, $0.20/M cache read, $2.50/M 5-min-TTL cache write, $10.00/M
  // out), billed exactly as rollup.rs bills it.
  const tokens = { promptTokens, cachedTokens, completionTokens, cacheReadTokens, cacheWriteTokens };
  const cloudCounterfactualUsd = counterfactualFor(tokens, COUNTERFACTUAL_TIERS[0]);
  const counterfactualTiers = COUNTERFACTUAL_TIERS.map((tier) => ({
    id: tier.id,
    name: tier.name,
    model: tier.model,
    role: tier.role,
    inPerMillion: tier.in,
    readPerMillion: tier.read,
    writePerMillion: tier.write,
    outPerMillion: tier.out,
    totalUsd: counterfactualFor(tokens, tier),
  }));
  const netSavingsUsd = Number((cloudCounterfactualUsd - electricityUsd).toFixed(2));
  const netSavingsPct = Number(((netSavingsUsd / cloudCounterfactualUsd) * 100).toFixed(2));

  const cloudPerMillionUsd = Number(((cloudCounterfactualUsd / totalTokens) * 1_000_000).toFixed(3));
  const localPerMillionUsd = Number(((electricityUsd / totalTokens) * 1_000_000).toFixed(4));
  const localMultiple = Math.round(cloudPerMillionUsd / Math.max(0.0001, localPerMillionUsd));

  const cacheHitPct = Number(((cachedTokens / Math.max(1, cacheEligibleTokens)) * 100).toFixed(1));
  const toolSuccessPct = Number((((toolCalls - toolErrors) / Math.max(1, toolCalls)) * 100).toFixed(1));
  const reasoningSharePct = Number(((reasoningTokens / Math.max(1, completionTokens)) * 100).toFixed(1));

  // Ingestion is the prefill-side metric (rollup.rs's effective_ingestion_tps
  // basis): all prompt tokens ingested against engine-reported prefill time
  // only. Completion tokens belong to decode, not prefill. Prefers the
  // engine-timed prefill window from stats.json so the cumulative figure
  // matches `castor stats` exactly; falls back to backfill-calibrated prefill
  // ms, then to the rollup value.
  const ingestionBasisMs =
    (stats?.engine_prefill_ms || 0) > 0
      ? stats.engine_prefill_ms
      : active.prefillMs > 0
        ? active.prefillMs
        : 0;
  const ingestionTps =
    ingestionBasisMs > 0
      ? Math.round(promptTokens / (ingestionBasisMs / 1000))
      : Math.round(stats?.effective_ingestion_tps || 12_827);

  // Merge tool distributions
  const mergedCalls = { ...(base.tool_calls_by_name || {}) };
  for (const [k, v] of Object.entries(active.tools)) {
    mergedCalls[k] = (mergedCalls[k] || 0) + v;
  }
  const mergedErrors = { ...(base.tool_errors_by_name || {}) };
  for (const [k, v] of Object.entries(active.toolErrorsMap)) {
    mergedErrors[k] = (mergedErrors[k] || 0) + v;
  }

  const primaryTools = ['bash', 'read_file', 'edit_file', 'search_code', 'write_file', 'list_dir', 'web_search', 'web_fetch'];
  let otherCalls = 0;
  let otherErrors = 0;
  for (const [k, v] of Object.entries(mergedCalls)) {
    if (!primaryTools.includes(k)) otherCalls += v;
  }
  for (const [k, v] of Object.entries(mergedErrors)) {
    if (!primaryTools.includes(k)) otherErrors += v;
  }

  const toolDistribution = primaryTools.map((name) => {
    const calls = mergedCalls[name] || 0;
    const errors = mergedErrors[name] || 0;
    const share = Number(((calls / Math.max(1, toolCalls)) * 100).toFixed(1));
    return { name, calls, share, errors };
  });
  toolDistribution.push({
    name: 'other',
    calls: otherCalls,
    share: Number(((otherCalls / Math.max(1, toolCalls)) * 100).toFixed(1)),
    errors: otherErrors,
  });

  const prev = readJsonIfExists(outPath);
  const tasks = Math.max(prev?.ledger?.tasks || 427, stats?.total_tasks_completed || 0);

  const ledger = {
    windowStart: formatDateLabel(firstMs),
    windowEnd: formatDateLabel(lastMs),
    days,
    turns: totalTurns,
    sessions: totalSessions,
    historicalSessions: base.sessions || 432,
    tasks,
    toolCalls,
    toolErrors,
    toolSuccessPct,
    totalTokens,
    totalTokensDisplay: fmtBillionsOrMillions(totalTokens),
    promptTokens,
    promptTokensDisplay: fmtBillionsOrMillions(promptTokens),
    cachedTokens,
    cachedTokensDisplay: fmtBillionsOrMillions(cachedTokens),
    cacheEligibleTokens,
    cacheHitPct,
    completionTokens,
    completionTokensDisplay: fmtBillionsOrMillions(completionTokens),
    reasoningTokens,
    reasoningTokensDisplay: fmtBillionsOrMillions(reasoningTokens),
    reasoningSharePct,
    decodeTps,
    prefillTps,
    ingestionTps,
    cacheReadTokens,
    cacheWriteTokens,
    cloudCounterfactualUsd,
    electricityUsd,
    electricityKwh,
    electricityRateUsdPerKwh: ratePerKwh,
    powerWatts,
    netSavingsUsd,
    netSavingsPct,
    cloudPerMillionUsd,
    localPerMillionUsd,
    localMultiple,
    gpu: 'RTX 3090 24 GB (native Windows)',
    engine: 'Glimmer Forge (current live stack)',
    model: 'Muse Glimmer 1.5 30B (current live stack)',
    context: '1M daily (current live stack)',
  };

  const stackHistory = buildStackHistory(ledger);

  const payload = {
    updated: new Date(lastMs).toISOString().slice(0, 10),
    updatedLabel: formatFullDateLabel(lastMs),
    source: '~/.castor/telemetry (disk ledger + archived baseline)',
    productVersion: readProductVersion(),
    ledger,
    stackHistory,
    v2EngineCohort: buildV2EngineCohort(stats),
    counterfactualTiers,
    toolDistribution,
  };

  payload.sha256 = crypto.createHash('sha256').update(JSON.stringify(ledger)).digest('hex').slice(0, 16);
  return payload;
}

/** Product version: read the sibling Castor checkout when present locally,
 * otherwise preserve the committed value (CI only checks out this repo). */
function readProductVersion() {
  const prev = readJsonIfExists(outPath);
  const fallback = prev?.productVersion || '2.1.11';
  const cargoPath = path.resolve(repoRoot, '..', 'castor', 'Cargo.toml');
  try {
    if (fs.existsSync(cargoPath)) {
      const m = fs.readFileSync(cargoPath, 'utf8').match(/^\s*version\s*=\s*"([^"]+)"/m);
      if (m) return m[1];
    }
  } catch (err) {
    console.warn(`[sync:ledger] Could not read product version: ${err.message}`);
  }
  return fallback;
}

/** Regenerate the OG card from ledger.json when Pillow is available locally.
 * The PNG and its sidecar metadata are committed; CI validates the sidecar. */
function regenerateOgCard() {
  const script = path.join(repoRoot, 'scripts', 'og-card.py');
  if (!fs.existsSync(script)) return;
  for (const bin of ['python', 'python3']) {
    try {
      execFileSync(bin, [script], { cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'] });
      console.log('[sync:ledger] Regenerated public/assets/og-card.png from ledger.json');
      return;
    } catch (err) {
      if (err?.code !== 'ENOENT') {
        console.warn(`[sync:ledger] OG card generation skipped (${bin}): ${err.message.split('\n')[0]}`);
        return;
      }
    }
  }
}

function main() {
  const args = process.argv.slice(2);
  const jsonIdx = args.indexOf('--json');
  if (jsonIdx !== -1 && args[jsonIdx + 1]) {
    const custom = readJsonIfExists(path.resolve(args[jsonIdx + 1]));
    if (!custom) {
      console.error('[sync:ledger] Could not read custom JSON file.');
      process.exit(1);
    }
    fs.writeFileSync(outPath, JSON.stringify(custom, null, 2) + '\n', 'utf8');
    console.log(`[sync:ledger] Wrote custom ledger to ${outPath}`);
    regenerateOgCard();
    return;
  }

  const synced = buildFromLocalTelemetry();
  if (synced) {
    fs.writeFileSync(outPath, JSON.stringify(synced, null, 2) + '\n', 'utf8');
    console.log(
      `[sync:ledger] Synced ${synced.ledger.days}-day ledger (${synced.ledger.totalTokensDisplay} tokens, ${synced.ledger.turns} turns, ${synced.ledger.decodeTps} tok/s) -> ${path.relative(repoRoot, outPath)}`,
    );
    regenerateOgCard();
    return;
  }

  // Fallback for CI: validate existing committed ledger.json
  const existing = readJsonIfExists(outPath);
  if (!existing || !existing.ledger || !existing.toolDistribution) {
    console.error('[sync:ledger] No local telemetry found and src/data/ledger.json is missing or invalid.');
    process.exit(1);
  }
  console.log(
    `[sync:ledger] Validated committed ledger.json (${existing.ledger.days} days, ${existing.ledger.totalTokensDisplay} tokens, hash ${existing.sha256}).`,
  );
}

main();
