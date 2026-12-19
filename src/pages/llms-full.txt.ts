import type { APIRoute } from 'astro';
import { SITE, LEDGER, V2_ENGINE_COHORT, INDEPENDENT_BENCH, CANONICAL_STACK, REPO_BENCHMARKS, SWE_REBENCH, COUNTERFACTUAL_TIERS, PRICING, CLAIMS, FAQ, TOOL_DISTRIBUTION } from '../data/site';
import { RECIPES } from '../data/recipes';
import { NOTES } from '../data/notes';

export const GET: APIRoute = () => {
  const lines: string[] = [];
  lines.push('# Castor — full specification');
  lines.push('');
  lines.push(`Updated ${SITE.updatedLabel}. ${SITE.description}`);
  lines.push('');
  lines.push('## 1. Product');
  lines.push('');
  lines.push('Castor is an agent runtime written in Rust. It exposes three MCP tools over stdio: `castor_coworker` (dispatch), `castor_task` (status/cancel/list/stats/lease, including `castor_task(action="wait")`), and `castor_server` (engine lifecycle). The coworker loop exposes ten tools: bash, read_file, write_file, edit_file, search_code, list_dir, job, web, execute, finish. Filesystem, shell, AST, and web tools are internal to the worker loop. Every completion is a receipt: a deterministic workspace diff plus command-completion records. Headless operation runs through `castor run`; `castor gc` reclaims state. Session hygiene: `reasoning_effort="high"` with KV-warm sessions keeps prefix-cache hit rates high.');
  lines.push('');
  lines.push('Architecture at v' + SITE.version + ': an OpenAI-compatible wire contract (llama.cpp, llamAmpere, vLLM, SGLang, LM Studio, Ollama, Strata, and any OpenAI-compatible /v1 server) for local serving on a single 24 GB GPU, a flat `config.json` parsed with `deny_unknown_fields` plus per-request `extra_body`, native Windows and POSIX support (zero WSL), a FIFO `TaskGate` (`N=1` default), Job Object / POSIX process-tree kill with a 2s drain, refusal of `nohup` / `setsid` / `disown` escapes, and streaming bounded salvage (KV-invariant). State lives under `~/.castor`.');
  lines.push('');
  lines.push(`## 2. Ledger (${LEDGER.days} days)`);
  lines.push('');
  lines.push(`Window: ${LEDGER.windowStart} to ${LEDGER.windowEnd}.`);
  lines.push('');
  lines.push(`- Total processed: ${LEDGER.totalTokensDisplay} (${LEDGER.totalTokens.toLocaleString('en-US')})`);
  lines.push(`- Prompt: ${LEDGER.promptTokensDisplay}; cached: ${LEDGER.cachedTokensDisplay}; cache-eligible: ${LEDGER.cacheEligibleTokens.toLocaleString('en-US')}`);
  lines.push(`- Completion: ${LEDGER.completionTokensDisplay}; reasoning: ${LEDGER.reasoningTokensDisplay} (${LEDGER.reasoningSharePct}%)`);
  lines.push(`- Turns: ${LEDGER.turns.toLocaleString('en-US')}; sessions: ${LEDGER.sessions.toLocaleString('en-US')} (${LEDGER.historicalSessions} historical); tasks: ${LEDGER.tasks}`);
  lines.push(`- Tool calls: ${LEDGER.toolCalls.toLocaleString('en-US')} at ${LEDGER.toolSuccessPct}% success (${LEDGER.toolErrors.toLocaleString('en-US')} errors)`);
  lines.push(`- Decode: ${LEDGER.decodeTps} tok/s token-weighted; prefill: ${LEDGER.prefillTps} tok/s; ingestion: ${LEDGER.ingestionTps.toLocaleString('en-US')} tok/s`);
  lines.push(`- KV cache hit: ${LEDGER.cacheHitPct}% of cache-eligible prompt tokens`);
  lines.push(`- Cloud counterfactual: $${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} (Claude Sonnet 5 list: $2.00/M in, $0.20/M cache read, $2.50/M 5-min-TTL cache write, $10.00/M out — same formula as castor stats)`);
  lines.push(`- Local electricity: $${LEDGER.electricityUsd.toFixed(2)} (${LEDGER.electricityKwh} kWh @ $${LEDGER.electricityRateUsdPerKwh}/kWh, ${LEDGER.powerWatts} W, session wall clock)`);
  lines.push(`- Net: $${LEDGER.netSavingsUsd.toFixed(2)} (${LEDGER.netSavingsPct}%)`);
  lines.push(`- Marginal cost: $${LEDGER.cloudPerMillionUsd.toFixed(3)}/1M cloud vs $${LEDGER.localPerMillionUsd.toFixed(4)}/1M local (${LEDGER.localMultiple}x lower)`);
  lines.push(`- Offload savings ladder (same workload, three Dec 2026 API tiers; updated ${SITE.updatedLabel}):`);
  for (const t of COUNTERFACTUAL_TIERS) {
    lines.push(`  - ${t.name} (${t.model}): $${t.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} — $${t.inPerMillion.toFixed(2)}/$${t.readPerMillion.toFixed(2)}/$${t.writePerMillion.toFixed(2)}/$${t.outPerMillion.toFixed(2)} per 1M in/read/write/out`);
  }
  lines.push('');
  if (V2_ENGINE_COHORT) {
    lines.push(`v2 engine cohort (${V2_ENGINE_COHORT.sessions} finalized sessions with llama.cpp engine timing on the v2 stack, ${V2_ENGINE_COHORT.turns.toLocaleString('en-US')} turns, engine-reported only):`);
    lines.push(`- Tokens: ${V2_ENGINE_COHORT.totalTokens.toLocaleString('en-US')} (${V2_ENGINE_COHORT.promptTokens.toLocaleString('en-US')} prompt / ${V2_ENGINE_COHORT.completionTokens.toLocaleString('en-US')} completion); reasoning share ${V2_ENGINE_COHORT.reasoningSharePct}%`);
    lines.push(`- KV cache hit: ${V2_ENGINE_COHORT.cacheHitPct}% of prompt tokens`);
    lines.push(`- Weighted decode: ${V2_ENGINE_COHORT.decodeTps} tok/s (p95 ${V2_ENGINE_COHORT.p95DecodeTps}, peak ${V2_ENGINE_COHORT.peakDecodeTps} over ${V2_ENGINE_COHORT.decodeSampleTurns.toLocaleString('en-US')} turns with ≥64 decode tokens)`);
    lines.push(`- Uncached prefill: ${V2_ENGINE_COHORT.prefillTps.toLocaleString('en-US')} tok/s; ingestion ${V2_ENGINE_COHORT.ingestionTps.toLocaleString('en-US')} tok/s`);
    lines.push(`- Median TTFT: ${V2_ENGINE_COHORT.medianTtftMs} ms`);
    lines.push('');
  }
  lines.push(`Hardware: RTX 3090 24 GB, ${CANONICAL_STACK.model} (${CANONICAL_STACK.quant}) on ${CANONICAL_STACK.engine} with ${CANONICAL_STACK.profiles}, ${CANONICAL_STACK.dailyContext}-token daily context, ${CANONICAL_STACK.vram} VRAM, native Windows.`);
  lines.push('');
  lines.push('## 3. Benchmarks');
  lines.push('');
  lines.push('Independent benchmarks (each row names its benchmark; SWE-bench Verified rows from Vals AI, Mini-SWE-agent, updated 2026-09-01):');
  for (const row of INDEPENDENT_BENCH) {
    lines.push(`- ${row.model} (${row.benchmark}): ${row.score.toFixed(1)}% at $${row.cost.toFixed(2)}/test`);
  }
  lines.push('');
  lines.push(`${CANONICAL_STACK.model} on ${CANONICAL_STACK.engine} (measured, ${CANONICAL_STACK.measuredAtLabel}):`);
  for (const row of CANONICAL_STACK.throughput) {
    lines.push(`- Decode @ ${row.ctx}: ${row.tps} tok/s`);
  }
  lines.push(`- Cached TTFT: ${CANONICAL_STACK.cachedPrefill.ttft} at ${CANONICAL_STACK.cachedPrefill.tps} tok/s (${CANONICAL_STACK.cachedPrefill.growth}, streaming bounded salvage)`);
  lines.push(`- Multi-needle recall: ${CANONICAL_STACK.multiNeedle.score} at ${CANONICAL_STACK.multiNeedle.at}`);
  lines.push(`- Specialty context: ${CANONICAL_STACK.specialtyContext}`);
  lines.push('');
  lines.push('Repo-level coding suites (contamination-free, original tasks):');
  for (const row of REPO_BENCHMARKS) {
    lines.push(`- ${row.suite} (${row.harness}): ${row.qwen4.toFixed(1)}%. ${row.detail}${row.peerBand !== '—' ? `; peer band ${row.peerBand}% (${row.peers})` : ''}`);
    for (const c of row.comparators) lines.push(`  - ${c.model}: ${c.score.toFixed(1)}%`);
  }
  lines.push('');
  lines.push(`Delegation benchmarks (${SWE_REBENCH.suite}, ${SWE_REBENCH.harness}, ${SWE_REBENCH.subset}, seed ${SWE_REBENCH.seed}):`);
  lines.push(`- castor-delegation: ${SWE_REBENCH.delegation.castorScore}/10, matching ${SWE_REBENCH.delegation.baseline} (${SWE_REBENCH.delegation.baselineScore}/10), with ${SWE_REBENCH.delegation.cloudPromptTokens.reductionPct}% fewer cloud prompt tokens (${SWE_REBENCH.delegation.cloudPromptTokens.castor} vs ${SWE_REBENCH.delegation.cloudPromptTokens.baseline}), ${SWE_REBENCH.delegation.cloudOutputTokens.reductionPct}% fewer cloud output tokens (${SWE_REBENCH.delegation.cloudOutputTokens.castor} vs ${SWE_REBENCH.delegation.cloudOutputTokens.baseline}), and ${SWE_REBENCH.delegation.localSharePct}% of total prompt volume executed locally (${SWE_REBENCH.delegation.localPromptVolume} local prompt tokens at a ${SWE_REBENCH.delegation.localPrefixCacheHitPct}% prefix-cache hit rate).`);
  lines.push(`- castor-local: ${SWE_REBENCH.local.castorScore}/10 vs ${SWE_REBENCH.local.baseline} ${SWE_REBENCH.local.baselineScore}/10 on the identical local model, with ${SWE_REBENCH.local.localPromptTokens.reductionPct}% fewer local prompt tokens (${SWE_REBENCH.local.localPromptTokens.castor} vs ${SWE_REBENCH.local.localPromptTokens.baseline}).`);
  lines.push('');
  lines.push('## 4. Deployment atlas');
  lines.push('');
  for (const r of RECIPES) {
    lines.push(`### ${r.model} on ${r.gpu}`);
    lines.push(`- Engine: ${r.engine}; quantisation: ${r.quant}; context: ${r.context}; RAM: ${r.ram}`);
    lines.push(`- Throughput: ${r.speed}`);
    lines.push(`- Evidence: ${r.evidenceLabel} (${r.source})`);
    lines.push(`- Sizing: ${r.capacityNote}`);
    lines.push('');
  }
  lines.push('## 5. Pricing');
  lines.push('');
  for (const offer of PRICING) {
    lines.push(`### ${offer.name} — ${offer.price} ${offer.unit}`);
    lines.push(`${offer.summary} (${offer.time})`);
    for (const item of offer.includes) lines.push(`- ${item}`);
    lines.push('');
  }
  lines.push('- Team licence: $29/seat/month, minimum 5 seats.');
  lines.push('');
  lines.push('## 6. Security model');
  lines.push('');
  lines.push('Four-stage OS confinement: Linux Landlock v7 + seccomp, Windows restricted tokens + Job Objects, macOS Seatbelt, and environment scrubbing, plus a lexical shell scanner and a `sandbox_level` policy knob. Five path layers: canonical root, symlink realpath, out-of-tree refusal, traversal normalisation, binary sniff. 27-grammar tree-sitter AST gate before writes. 137 sandbox vectors: 123 blocked, 14 allowed.');
  lines.push('');
  lines.push('Default build: no phone-home analytics, no auto-updater, loopback-only ports. `web_search` and `web_fetch` are part of the lean tool core. The sovereign pilot delivers a build with outbound web tools excluded, a hash-chained audit ledger, a local orchestrator, SSO/SAML, and an egress attestation.');
  lines.push('');
  lines.push('## 7. Claims index');
  lines.push('');
  for (const c of CLAIMS) {
    lines.push(`- ${c.claim} — ${c.source} (${c.confidence}, ${c.measuredAt})`);
  }
  lines.push('');
  lines.push('## 8. FAQ');
  lines.push('');
  for (const f of FAQ) {
    lines.push(`### ${f.q}`);
    lines.push(f.a);
    lines.push('');
  }
  lines.push('## 9. Tool distribution');
  lines.push('');
  for (const t of TOOL_DISTRIBUTION) {
    lines.push(`- ${t.name}: ${t.calls.toLocaleString('en-US')} calls (${t.share}%), ${t.errors} errors`);
  }
  lines.push('');
  lines.push('## 10. Field notes');
  lines.push('');
  for (const n of NOTES) {
    lines.push(`- [${n.title}](https://usecastor.dev/notes/${n.slug}/) — ${n.summary}`);
  }
  lines.push('');
  lines.push('## 11. Links');
  lines.push('');
  lines.push(`- Site: https://usecastor.dev`);
  lines.push(`- Raw ledger JSON: https://usecastor.dev/ledger.json`);
  lines.push(`- GitHub: ${SITE.github}`);
  lines.push(`- npm: ${SITE.npm}`);
  lines.push(`- Email: ${SITE.email}`);
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
