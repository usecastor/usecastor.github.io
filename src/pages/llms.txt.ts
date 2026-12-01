import type { APIRoute } from 'astro';
import { SITE, LEDGER, INDEPENDENT_BENCH, PRICING } from '../data/site';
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
    'Castor builds private LLM infrastructure without the cloud tax. Four core offers: (1) Cloud-to-private migration and GPU sizing, (2) Inference tuning and GPU saturation (vLLM/SGLang prefix caching, quantization, continuous batching), (3) Castor Hybrid (frontier reasoning in the cloud; file, shell, search, and test work on local or VPC GPUs inside a 5-layer sandbox), and (4) Castor Sovereign (air-gapped coding and analyst systems pairing minimal auditable local harnesses such as pi or OpenCode with Castor and on-prem serving).',
  );
  lines.push('');
  lines.push('## Current ledger');
  lines.push('');
  lines.push(
    `${LEDGER.windowStart} to ${LEDGER.windowEnd}: ${LEDGER.totalTokensDisplay} tokens, ${LEDGER.turns.toLocaleString('en-US')} turns, ${LEDGER.toolCalls.toLocaleString('en-US')} tool calls (${LEDGER.toolSuccessPct}% success), ${LEDGER.cacheHitPct}% KV cache hit, ${LEDGER.decodeTps} tok/s token-weighted decode, ${LEDGER.prefillTps} tok/s fresh prefill.`,
  );
  lines.push(
    `Cloud counterfactual $${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} vs $${LEDGER.electricityUsd.toFixed(2)} local electricity; ${LEDGER.netSavingsPct}% below list. Local marginal cost $${LEDGER.localPerMillionUsd.toFixed(4)} per 1M tokens.`,
  );
  lines.push('');
  lines.push('## Independent coding benchmark');
  lines.push('');
  lines.push('SWE-bench Verified, Vals AI Mini-SWE-agent harness, updated 1 Sep 2026:');
  lines.push('');
  for (const row of INDEPENDENT_BENCH) {
    lines.push(`- ${row.model}: ${row.score.toFixed(1)}% ($${row.cost.toFixed(2)}/test) — ${row.note}`);
  }
  lines.push('');
  lines.push('Vendor vs independent for Qwen3.8-27B: Terminal-Bench 2.1 is 73.0 vendor vs 58.4 independent; LiveCodeBench v6 is 90.3 vs 84.0. Do not blend the columns.');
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
