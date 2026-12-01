/**
 * Castor — single source of truth for the site.
 *
 * `LEDGER` and `TOOL_DISTRIBUTION` are synced automatically from
 * `~/.castor/telemetry/` via `pnpm run sync:ledger` into `./ledger.json`.
 * Benchmark rows are labelled by who ran them: "independent" means a
 * third-party harness, "vendor" means the model card.
 */

import ledgerData from './ledger.json';

export const SITE = {
  name: 'Castor',
  legalName: 'Castor Technologies',
  tagline: 'Private LLM infrastructure without the cloud tax.',
  description:
    'We size, tune, and deploy private inference, hybrid coding agents, and air-gapped AI systems measured on your real workload.',
  email: 'm.abdullah.ali.2523@gmail.com',
  github: 'https://github.com/usecastor/castor',
  npm: 'https://www.npmjs.com/package/mcp-castor',
  bookingUrl: 'mailto:m.abdullah.ali.2523@gmail.com?subject=Castor%20%E2%80%94%20deployment%20review',
  install: 'npx -y mcp-castor install',
  updated: ledgerData.updated,
  updatedLabel: ledgerData.updatedLabel,
} as const;

export const LEDGER = ledgerData.ledger;

export const TOOL_DISTRIBUTION = ledgerData.toolDistribution;

export interface BenchRow {
  model: string;
  lab: string;
  score: number;
  cost: number;
  note: string;
  url: string;
  highlight?: boolean;
}

export const INDEPENDENT_BENCH: BenchRow[] = [
  {
    model: 'Claude Opus 5',
    lab: 'Anthropic',
    score: 97.0,
    cost: 1.29,
    note: 'Frontier ceiling (SWE-bench Verified)',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'DeepSeek V4 Pro',
    lab: 'DeepSeek',
    score: 96.4,
    cost: 0.10,
    note: 'MIT open-weight · frontier efficiency',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'GPT-5.6 Sol',
    lab: 'OpenAI',
    score: 96.2,
    cost: 1.15,
    note: 'Proprietary frontier',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'GLM-5.3',
    lab: 'Z.ai',
    score: 95.4,
    cost: 0.34,
    note: 'Open-weight multi-turn reasoning',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'Kimi K3',
    lab: 'Moonshot',
    score: 93.4,
    cost: 0.76,
    note: 'Open-weight · 1M+ native context',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'Qwen3.8-27B',
    lab: 'Alibaba',
    score: 84.0,
    cost: 1.08,
    note: 'LiveCodeBench v6 (86.0% SWE-bench Verified)',
    url: 'https://www.vals.ai/benchmarks/swebench',
    highlight: true,
  },
];

export const QWEN_BENCH = {
  vendor: [
    { suite: 'LiveCodeBench v6', score: 90.3 },
    { suite: 'Terminal-Bench 2.1', score: 73.0 },
    { suite: 'SWE-bench Pro', score: 61.7 },
    { suite: 'OSWorld-Verified', score: 84.3 },
  ],
  independent: [
    { suite: 'LiveCodeBench v6', score: 84.0 },
    { suite: 'Terminal-Bench 2.1', score: 58.4 },
    { suite: 'GPQA Diamond', score: 88.9 },
    { suite: 'MMLU-Pro', score: 84.3 },
    { suite: 'SWE-bench Verified (legacy)', score: 86.0 },
  ],
  vendorDate: '14 Aug 2026',
  independentDate: '1 Sep 2026',
} as const;

export const PRICING = [
  {
    id: 'review',
    name: 'Deployment review',
    price: 'Free',
    unit: '30 minutes',
    time: '30 min',
    summary: 'A straight read on your stack, workload, and whether local is worth it.',
    includes: [
      'Current GPU, engine, and agent stack',
      'Token volume and concurrency profile',
      'An honest go / no-go and expected range',
    ],
    cta: 'Book the review',
    href: '/contact/?offer=review',
    featured: false,
  },
  {
    id: 'xray',
    name: 'Deployment X-ray',
    price: '$2,500',
    unit: 'fixed',
    time: '5 business days',
    summary: 'We benchmark three candidate stacks on your GPU and hand you the winning launch config.',
    includes: [
      'Baseline: TTFT p50/p95, decode at C=1/4/16, VRAM, power, cost per 1M',
      'Three candidate stacks on your hardware',
      'Quality check on a 30-task slice of your repo or a public suite',
      'Working launch config, report, and one-hour handover',
      'Fee credited toward a sprint within 30 days',
    ],
    cta: 'Book the X-ray',
    href: '/contact/?offer=xray',
    featured: true,
  },
  {
    id: 'sprint',
    name: 'Performance sprint',
    price: '$8,500',
    unit: 'fixed',
    time: '10 business days',
    summary: 'We implement the winning stack, tune it against your workload, and prove the improvement.',
    includes: [
      'Engine, quantization, batching, prefix cache, speculative decode',
      'Before / after with raw logs and reproducible commands',
      'Quality check at the agreed settings',
      'Handover and 14 days of support',
      'Agreed metric not improved: no fee',
    ],
    cta: 'Scope a sprint',
    href: '/contact/?offer=sprint',
    featured: false,
  },
  {
    id: 'hybrid',
    name: 'Hybrid rollout',
    price: '$5,500',
    unit: 'fixed',
    time: '5 business days',
    summary: 'Castor, your engine, and your team wired together — up to 10 seats.',
    includes: [
      'Castor install and MCP registration',
      'Engine profile and workspace skeleton',
      'Team routing and sandbox policy',
      'Telemetry and a 30-day support window',
    ],
    cta: 'Plan a rollout',
    href: '/contact/?offer=hybrid',
    featured: false,
  },
  {
    id: 'sovereign',
    name: 'Sovereign pilot',
    price: '$18,000',
    unit: 'fixed',
    time: '4 weeks',
    summary: 'A local-only deployment for teams that cannot send code out. Up to 10 seats.',
    includes: [
      'Air-gapped build with web tools excluded',
      'Local orchestrator integration',
      'Hash-chained audit ledger and verification command',
      'Egress attestation and runbook',
      'SSO/SAML integration and 90 days of support',
    ],
    cta: 'Scope a pilot',
    href: '/contact/?offer=sovereign',
    featured: false,
  },
  {
    id: 'retainer',
    name: 'Deployment retainer',
    price: '$2,500',
    unit: 'per month',
    time: 'ongoing',
    summary: 'We keep the stack current and re-benchmark when models or drivers move.',
    includes: [
      'Monitoring and upgrades',
      'Quarterly re-benchmark against the current board',
      'Priority support and a named engineer',
      'Cancel any time',
    ],
    cta: 'Talk retainer',
    href: '/contact/?offer=retainer',
    featured: false,
  },
] as const;

export const TEAM_LICENSE = {
  price: '$29',
  unit: 'per seat / month',
  minimum: 'Minimum 5 seats',
  note: 'Packaged hybrid deployment. The open-source engine stays free under AGPL-3.0.',
} as const;

export const CLAIMS = [
  {
    id: 'ledger',
    claim: `${LEDGER.days}-day ledger, ${LEDGER.totalTokensDisplay} tokens, ${LEDGER.turns.toLocaleString('en-US')} turns`,
    source: 'pnpm run sync:ledger',
    method: 'Combined session ledger and archived baseline across active workloads',
    measuredAt: SITE.updated,
    confidence: 'Measured locally',
  },
  {
    id: 'livecodebench',
    claim: 'Qwen3.8-27B: 84.0% LiveCodeBench v6',
    source: 'Vals AI',
    method: 'Independent dynamic coding evaluation on unreleased problems',
    measuredAt: '2026-09-01',
    confidence: 'Independent',
  },
  {
    id: 'tb21',
    claim: 'Qwen3.8-27B: 58.4% Terminal-Bench 2.1',
    source: 'Vals AI',
    method: 'Independent terminal harness; model card reports 73.0%',
    measuredAt: '2026-09-01',
    confidence: 'Independent',
  },
  {
    id: 'swebench-pro',
    claim: 'Qwen3.8-27B: 61.7% SWE-bench Pro',
    source: 'Qwen model card',
    method: 'Multi-file enterprise repository tasks',
    measuredAt: '2026-08-14',
    confidence: 'Model card',
  },
  {
    id: 'decode',
    claim: `${LEDGER.decodeTps} tok/s token-weighted decode over ${LEDGER.days} days`,
    source: 'castor stats',
    method: 'Token-weighted vLLM per-request decode speed (127 tok/s single-stream peak)',
    measuredAt: SITE.updated,
    confidence: 'Measured locally',
  },
  {
    id: 'cache',
    claim: `${LEDGER.cacheHitPct}% of cache-eligible prompt tokens served from KV cache`,
    source: 'castor stats',
    method: 'Engine-reported cache-read tokens over cache-eligible prompt tokens',
    measuredAt: SITE.updated,
    confidence: 'Measured locally',
  },
  {
    id: 'cost',
    claim: `$${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} cloud list price vs $${LEDGER.electricityUsd.toFixed(2)} local electricity`,
    source: 'castor stats',
    method: 'Claude Sonnet 5 list price ($3/$0.30/$15), $0.18/kWh, 250 W',
    measuredAt: SITE.updated,
    confidence: 'Derived; assumptions published',
  },
] as const;

export const FAQ = [
  {
    q: 'Is Castor a model?',
    a: 'Castor is an execution and deployment layer. A frontier model plans; Castor runs the file, shell, search, and test loop on tuned private or local inference inside a sandbox.',
  },
  {
    q: 'What hardware do I need?',
    a: 'For a single developer workstation, 24 GB of VRAM runs a 27B coding model cleanly at 4-bit. Teams sharing concurrent sessions step up to 48 GB (L40S) or 80 GB+ (H100 / multi-GPU) servers sized during our Deployment Review.',
  },
  {
    q: 'Which agents work today?',
    a: 'Claude Code and Antigravity register with one command. Cursor, Codex, and other stdio MCP clients connect through standard MCP config, while pi and OpenCode pair cleanly for fully air-gapped deployments.',
  },
  {
    q: 'How does local quality compare to frontier models?',
    a: 'Qwen3.8-27B scores 84.0% on LiveCodeBench v6 and 58.4% on Terminal-Bench 2.1 in independent Vals AI testing, giving solid execution reliability while frontier models keep high-level planning in hybrid mode.',
  },
  {
    q: 'What does sovereign mean here?',
    a: 'A fixed-scope pilot where the model, agent harness, tools, and hash-chained audit ledger run strictly inside your network boundary with outbound web tools disabled at build time.',
  },
  {
    q: 'Are your benchmarks public?',
    a: 'Yes. The full ledger, independent and model-card benchmark columns, and methodology are published openly on the proof page.',
  },
] as const;
