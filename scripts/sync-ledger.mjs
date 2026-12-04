#!/usr/bin/env node
/**
 * Syncs Castor's public telemetry ledger (`src/data/ledger.json`) from local
 * `~/.castor/telemetry/` files (disk-only, never touches the GPU) or from an
 * explicit `--json <path>` export.
 *
 * When `~/.castor/telemetry` is absent (for example in CI), validates the
 * committed `src/data/ledger.json` and exits 0.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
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

  const totalComputeMs = (base.inference_compute_ms || 0) + active.inferenceMs;
  const powerWatts = stats?.system_power_watts || 250;
  const ratePerKwh = stats?.electricity_rate_usd || 0.18;
  const electricityKwh = Number(((totalComputeMs / 3_600_000) * (powerWatts / 1000)).toFixed(1));
  const electricityUsd = Number((electricityKwh * ratePerKwh).toFixed(2));

  // Cache-aware cloud counterfactual at Claude Sonnet 5 list ($3/M uncached in, $0.30/M cached in, $15/M out)
  const uncachedPrompt = Math.max(0, promptTokens - cachedTokens);
  const cloudCounterfactualUsd = Number(
    ((uncachedPrompt * 3.0 + cachedTokens * 0.3 + completionTokens * 15.0) / 1_000_000).toFixed(2),
  );
  const netSavingsUsd = Number((cloudCounterfactualUsd - electricityUsd).toFixed(2));
  const netSavingsPct = Number(((netSavingsUsd / cloudCounterfactualUsd) * 100).toFixed(2));

  const cloudPerMillionUsd = Number(((cloudCounterfactualUsd / totalTokens) * 1_000_000).toFixed(3));
  const localPerMillionUsd = Number(((electricityUsd / totalTokens) * 1_000_000).toFixed(4));
  const localMultiple = Math.round(cloudPerMillionUsd / Math.max(0.0001, localPerMillionUsd));

  const cacheHitPct = Number(((cachedTokens / Math.max(1, cacheEligibleTokens)) * 100).toFixed(1));
  const toolSuccessPct = Number((((toolCalls - toolErrors) / Math.max(1, toolCalls)) * 100).toFixed(1));
  const reasoningSharePct = Number(((reasoningTokens / Math.max(1, completionTokens)) * 100).toFixed(1));

  const activeInferenceMs = active.decodeMs + active.prefillMs;
  const ingestionTps =
    activeInferenceMs > 0 ? Math.round((promptTokens + completionTokens) / (activeInferenceMs / 1000)) : 12_827;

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
    engine: 'Strata',
    model: 'Qwen4-35B-A3B · UD-IQ4_XS',
    context: '262K daily',
  };

  const payload = {
    updated: new Date(lastMs).toISOString().slice(0, 10),
    updatedLabel: formatFullDateLabel(lastMs),
    source: '~/.castor/telemetry (disk ledger + archived baseline)',
    ledger,
    toolDistribution,
  };

  payload.sha256 = crypto.createHash('sha256').update(JSON.stringify(ledger)).digest('hex').slice(0, 16);
  return payload;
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
    return;
  }

  const synced = buildFromLocalTelemetry();
  if (synced) {
    fs.writeFileSync(outPath, JSON.stringify(synced, null, 2) + '\n', 'utf8');
    console.log(
      `[sync:ledger] Synced ${synced.ledger.days}-day ledger (${synced.ledger.totalTokensDisplay} tokens, ${synced.ledger.turns} turns, ${synced.ledger.decodeTps} tok/s) -> ${path.relative(repoRoot, outPath)}`,
    );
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
