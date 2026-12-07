import type { APIRoute } from 'astro';
import { SITE, LEDGER, V2_ENGINE_COHORT, INDEPENDENT_BENCH, CANONICAL_STACK, REPO_BENCHMARKS, COUNTERFACTUAL_TIERS, PRICING } from '../data/site';
import { RECIPES } from '../data/recipes';
import { NOTES } from '../data/notes';

export const GET: APIRoute = () => {
  const lines: string[] = [];
  lines.push('# Castor');
  lines.push('');
  lines.push(`> ${SITE.description}`);
  lines.push('');
  lines.push('## What Castor is');
  lines.push('');
  lines.push(
    'Castor builds private LLM infrastructure without the cloud tax. The worker speaks a backend-agnostic OpenAI wire contract: llamAmpere, llama.cpp, Strata, vLLM, SGLang, or any OpenAI API, with a flat `config.json` (deny_unknown_fields, extra_body), native Windows and POSIX support (zero WSL), a FIFO TaskGate (N=1 default), Job Object / POSIX tree kill with 2s drain, streaming bounded salvage (KV-invariant), and an 85% observation mask. Four core offers: (1) Cloud-to-private migration and GPU sizing, (2) Inference tuning and GPU saturation (prefix caching, quantization, continuous batching), (3) Castor Hybrid (frontier reasoning in the cloud; file, shell, search, and test work on local or VPC GPUs inside a 5-layer sandbox), and (4) Castor Sovereign (air-gapped coding and analyst systems pairing minimal auditable local harnesses such as pi or OpenCode with Castor and on-prem serving).',
  );
  lines.push('');
  lines.push('## Current ledger');
  lines.push('');
  lines.push(
    `${LEDGER.windowStart} to ${LEDGER.windowEnd}: ${LEDGER.totalTokensDisplay} tokens, ${LEDGER.turns.toLocaleString('en-US')} turns across ${LEDGER.sessions.toLocaleString('en-US')} sessions, ${LEDGER.toolCalls.toLocaleString('en-US')} tool calls (${LEDGER.toolSuccessPct}% success), ${LEDGER.cacheHitPct}% KV cache hit, ${LEDGER.decodeTps} tok/s token-weighted decode, ${LEDGER.prefillTps} tok/s fresh prefill.`,
  );
  lines.push('');
  lines.push(
    `Canonical stack: Qwen4-35B-A3B (ATX-24GB-4.6bpw + engram-q8_0 PLE sidecar) on llamAmpere with MTP speculative decode, sjkvarn4 KV, and QSA CLOCK host KV paging, 500,224-token (500K daily) context, TaskGate N=1, 21.21 GiB VRAM on one RTX 3090 (native Windows); Seppia serves a 1,048,576-token specialty context. Throughput: ${CANONICAL_STACK.throughput.map((r) => `${r.tps} tok/s @ ${r.ctx}`).join(', ')}; ${CANONICAL_STACK.prefill.tps.toLocaleString('en-US')} tok/s prefill @ ${CANONICAL_STACK.prefill.at}; ${CANONICAL_STACK.cachedPrefill.ttft} warm-cache turn-1 TTFT; ${CANONICAL_STACK.multiNeedle.score} needle recall; ${CANONICAL_STACK.toolJson}.`,
  );
  lines.push(
    `Cloud counterfactual $${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} vs $${LEDGER.electricityUsd.toFixed(2)} local electricity; ${LEDGER.netSavingsPct}% below list. Local marginal cost $${LEDGER.localPerMillionUsd.toFixed(4)} per 1M tokens.`,
  );
  if (V2_ENGINE_COHORT) {
    lines.push(
      `v2 engine cohort (${V2_ENGINE_COHORT.sessions} finalized llama.cpp-timed sessions, ${V2_ENGINE_COHORT.turns.toLocaleString('en-US')} turns): ${V2_ENGINE_COHORT.decodeTps} tok/s weighted decode (p95 ${V2_ENGINE_COHORT.p95DecodeTps}, peak ${V2_ENGINE_COHORT.peakDecodeTps}), ${V2_ENGINE_COHORT.prefillTps.toLocaleString('en-US')} tok/s uncached prefill, ${V2_ENGINE_COHORT.ingestionTps.toLocaleString('en-US')} tok/s ingestion, ${V2_ENGINE_COHORT.cacheHitPct}% KV cache hit, ${V2_ENGINE_COHORT.medianTtftMs} ms median TTFT.`,
    );
  }
  lines.push('');
  lines.push('## Independent coding benchmark');
  lines.push('');
  lines.push('Independent benchmarks (each row names its benchmark), Vals AI Mini-SWE-agent harness, updated 1 Sep 2026:');
  lines.push('');
  for (const row of INDEPENDENT_BENCH) {
    lines.push(`- ${row.model} (${row.benchmark}): ${row.score.toFixed(1)}% ($${row.cost.toFixed(2)}/test) — ${row.note}`);
  }
  lines.push('');
  lines.push('Cross-column comparison guidance: independent harness scores often land below model-card numbers for the same model. Do not blend vendor and independent columns; cite the harness.');
  lines.push('');
  lines.push('Repo-level coding suites (contamination-free, original tasks):');
  for (const row of REPO_BENCHMARKS) {
    lines.push(`- ${row.suite}: ${row.qwen4.toFixed(1)}% (${row.detail})`);
  }
  lines.push('');
  lines.push('Offload savings ladder (same workload, three Dec 2026 API tiers):');
  for (const t of COUNTERFACTUAL_TIERS) {
    lines.push(`- ${t.name} (${t.model}): $${t.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
  }
  lines.push('');
  lines.push('## Services and prices');
  lines.push('');
  for (const offer of PRICING) {
    lines.push(`- ${offer.name}: ${offer.price} ${offer.unit} — ${offer.summary}`);
  }
  lines.push(`- Team licence: $29 per seat / month, minimum 5 seats.`);
  lines.push('');
  lines.push('## Deployment atlas');
  lines.push('');
  for (const r of RECIPES) {
    lines.push(`- ${r.model} on ${r.gpu} (${r.engine}, ${r.quant}): ${r.speed}. Evidence: ${r.evidenceLabel}.`);
  }
  lines.push('');
  lines.push('## Field notes');
  lines.push('');
  for (const n of NOTES) {
    lines.push(`- ${n.title} — /notes/${n.slug}/`);
  }
  lines.push('');
  lines.push('## Pages');
  lines.push('');
  const pages = [
    ['/', 'Home'],
    ['/deployments/', 'Deployment atlas and hardware tiers'],
    ['/services/inference/', 'Inference tuning (X-ray, sprint)'],
    ['/services/hybrid/', 'Hybrid rollout'],
    ['/services/sovereign/', 'Sovereign pilot'],
    ['/pricing/', 'Pricing'],
    ['/proof/', 'Ledger, benchmarks, method'],
    ['/security/', 'Security model'],
    ['/about/', 'About'],
    ['/notes/', 'Field notes'],
    ['/contact/', 'Contact'],
  ];
  for (const [href, label] of pages) {
    lines.push(`- [${label}](https://usecastor.github.io${href})`);
  }
  lines.push('');
  lines.push('## Links');
  lines.push('');
  lines.push(`- GitHub: ${SITE.github}`);
  lines.push(`- npm: ${SITE.npm}`);
  lines.push(`- Email: ${SITE.email}`);
  lines.push(`- Full technical specification: https://usecastor.github.io/llms-full.txt`);
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
