/**
 * Castor — single source of truth for the site.
 *
 * Every number rendered on the site comes from this file (or from
 * recipes.ts / notes.ts). The 88-day ledger is a `castor stats --json`
 * snapshot taken 2026-12-01. Benchmark rows are labelled by who ran them:
 * "independent" means a third-party harness, "vendor" means the model card.
 * Never move a vendor number into an independent column.
 */

export const SITE = {
  name: 'Castor',
  legalName: 'Castor Technologies',
  tagline: 'The deployment bench for coding agents.',
  description:
    'Castor deploys, tunes, and proves coding agents on your own GPUs — hybrid today, sovereign as a fixed-scope pilot. Frontier reasoning stays in the cloud; file reads, edits, and tests run locally at $0.0033 per million tokens.',
  email: 'm.abdullah.ali.2523@gmail.com',
  github: 'https://github.com/usecastor/castor',
  npm: 'https://www.npmjs.com/package/mcp-castor',
  bookingUrl: 'mailto:m.abdullah.ali.2523@gmail.com?subject=Castor%20%E2%80%94%20deployment%20review',
  install: 'npx -y mcp-castor install --client all',
  updated: '2026-12-01',
  updatedLabel: '1 December 2026',
} as const;

export const LEDGER = {
  windowStart: '4 Sep 2026',
  windowEnd: '1 Dec 2026',
  days: 88,
  turns: 57_647,
  sessions: 1_395,
  historicalSessions: 432,
  tasks: 427,
  toolCalls: 79_257,
  toolErrors: 2_153,
  toolSuccessPct: 97.3,
  totalTokens: 3_264_512_094,
  totalTokensDisplay: '3.26B',
  promptTokens: 3_192_417_727,
  promptTokensDisplay: '3.19B',
  cachedTokens: 2_964_658_552,
  cachedTokensDisplay: '2.97B',
  cacheEligibleTokens: 3_159_106_283,
  cacheHitPct: 93.8,
  completionTokens: 72_094_367,
  completionTokensDisplay: '72.10M',
  reasoningTokens: 59_288_850,
  reasoningTokensDisplay: '59.29M',
  reasoningSharePct: 82.2,
  decodeTps: 111.2,
  prefillTps: 914,
  ingestionTps: 12_827,
  cloudCounterfactualUsd: 1_813.55,
  electricityUsd: 10.62,
  electricityKwh: 59.0,
  electricityRateUsdPerKwh: 0.18,
  powerWatts: 250,
  netSavingsUsd: 1_802.93,
  netSavingsPct: 99.41,
  cloudPerMillionUsd: 0.555,
  localPerMillionUsd: 0.0033,
  localMultiple: 171,
  gpu: 'RTX 3090 24 GB',
  engine: 'vLLM 0.33.0',
  model: 'Qwen3.8-27B-W4A16',
  context: '150K',
} as const;

export const TOOL_DISTRIBUTION = [
  { name: 'bash', calls: 34_047, share: 43.0, errors: 52 },
  { name: 'read_file', calls: 19_731, share: 24.9, errors: 891 },
  { name: 'edit_file', calls: 9_849, share: 12.4, errors: 574 },
  { name: 'search_code', calls: 5_908, share: 7.5, errors: 36 },
  { name: 'write_file', calls: 2_455, share: 3.1, errors: 62 },
  { name: 'list_dir', calls: 2_425, share: 3.1, errors: 47 },
  { name: 'web_search', calls: 1_819, share: 2.3, errors: 111 },
  { name: 'web_fetch', calls: 1_792, share: 2.3, errors: 318 },
  { name: 'other', calls: 1_231, share: 1.6, errors: 62 },
] as const;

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
    note: 'Frontier ceiling',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'DeepSeek V4 Pro 0813',
    lab: 'DeepSeek',
    score: 96.4,
    cost: 0.10,
    note: 'Open-weight; cheapest per test',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'GPT-5.6 Sol',
    lab: 'OpenAI',
    score: 96.2,
    cost: 1.15,
    note: 'Frontier',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'GLM 5.3',
    lab: 'Z.ai',
    score: 95.4,
    cost: 0.34,
    note: 'Open-weight',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'Kimi K3',
    lab: 'Moonshot',
    score: 93.4,
    cost: 0.76,
    note: 'Open-weight',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'Qwen3.8-27B',
    lab: 'Alibaba',
    score: 86.0,
    cost: 1.08,
    note: 'Single-GPU open-weight',
    url: 'https://www.vals.ai/benchmarks/swebench',
    highlight: true,
  },
];

export const QWEN_BENCH = {
  vendor: [
    { suite: 'SWE-bench Pro', score: 61.7 },
    { suite: 'Terminal-Bench 2.1', score: 73.0 },
    { suite: 'LiveCodeBench v6', score: 90.3 },
    { suite: 'OSWorld-Verified', score: 84.3 },
  ],
  independent: [
    { suite: 'SWE-bench Verified', score: 86.0 },
    { suite: 'Terminal-Bench 2.1', score: 58.4 },
    { suite: 'LiveCodeBench v6', score: 84.0 },
    { suite: 'GPQA Diamond', score: 88.9 },
    { suite: 'MMLU-Pro', score: 84.3 },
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
    claim: '88-day ledger, 3.26B tokens, 57,647 turns',
    source: 'castor stats --json',
    method: 'Session ledger plus terminal task records, projection cache disabled',
    measuredAt: '2026-12-01',
    confidence: 'Measured locally',
  },
  {
    id: 'swebench',
    claim: 'Qwen3.8-27B: 86.0% SWE-bench Verified',
    source: 'Vals AI',
    method: 'Mini-SWE-agent harness, 500 human-validated tasks',
    measuredAt: '2026-09-01',
    confidence: 'Independent',
  },
  {
    id: 'tb21',
    claim: 'Qwen3.8-27B: 58.4% Terminal-Bench 2.1',
    source: 'Vals AI',
    method: 'Independent harness; vendor card reports 73.0%',
    measuredAt: '2026-09-01',
    confidence: 'Independent',
  },
  {
    id: 'hyperqwen',
    claim: 'Qwen3.8-27B: 127 tok/s single-stream on RTX 3090',
    source: 'syv-ai/HyperQwen',
    method: 'Upstream benchmark harness, 250 W RTX 3090, single-user profile',
    measuredAt: '2026-11-30',
    confidence: 'Upstream measured',
  },
  {
    id: 'decode',
    claim: '111.2 tok/s token-weighted decode over 88 days',
    source: 'castor stats',
    method: 'Engine-reported vLLM per-request metrics plus labelled backfill from 3,176 requests',
    measuredAt: '2026-12-01',
    confidence: 'Measured locally',
  },
  {
    id: 'cache',
    claim: '93.8% of cache-eligible prompt tokens served from KV cache',
    source: 'castor stats',
    method: 'Engine-reported cache-read tokens over cache-eligible prompt tokens',
    measuredAt: '2026-12-01',
    confidence: 'Measured locally',
  },
  {
    id: 'cost',
    claim: '$1,813.55 cloud list price vs $10.62 local electricity',
    source: 'castor stats',
    method: 'Claude Sonnet 5 list price, 5-minute cache TTL, $0.18/kWh, 250 W',
    measuredAt: '2026-12-01',
    confidence: 'Derived; assumptions published',
  },
] as const;

export const FAQ = [
  {
    q: 'Is Castor a model?',
    a: 'No. Castor is an execution layer. A frontier model plans; Castor runs the file, shell, search, and test loop on a local model inside a sandbox.',
  },
  {
    q: 'Do I need a GPU?',
    a: 'For the hybrid and sovereign deployments, yes: 24 GB of VRAM is the practical floor for a 27B coding model at 4-bit. The deployment review will tell you if a smaller card or a CPU/RAM fallback is enough for your workload.',
  },
  {
    q: 'Which agents work today?',
    a: 'Claude Code and Antigravity register with one command. Cursor, Codex, and other stdio MCP clients connect through manual MCP config. opencode, goose, and aider can act as local orchestrators in a sovereign pilot.',
  },
  {
    q: 'Is the local model as good as the cloud model?',
    a: 'On SWE-bench Verified, Qwen3.8-27B scores 86.0% on Vals’ independent harness. Claude Opus 5 scores 97.0%. It is not equal; it is good enough for the execution loop while the frontier model keeps the planning.',
  },
  {
    q: 'What does “sovereign” mean here?',
    a: 'A deployment where the model, the agent, and the tools run on your hardware, and the build excludes outbound web tools. It is delivered as a fixed-scope pilot, not a shrink-wrapped product.',
  },
  {
    q: 'Do you publish your benchmarks?',
    a: 'Yes. The 88-day ledger, the independent and vendor rows, and the method behind each number are on the proof page. Every claim has a source and a date.',
  },
] as const;
