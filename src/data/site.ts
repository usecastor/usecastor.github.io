/**
 * Castor — single source of truth for the site.
 *
 * `LEDGER`, `COUNTERFACTUAL_TIERS`, and `TOOL_DISTRIBUTION` are synced
 * automatically from `~/.castor/telemetry/` via `pnpm run sync:ledger` into
 * `./ledger.json`. Benchmark rows are labelled by who ran them: "independent"
 * means a third-party harness, "vendor" means the model card.
 */

import ledgerData from './ledger.json';

/** Product version synced from the sibling Castor checkout by sync-ledger.mjs. */
export const PRODUCT_VERSION =
  (ledgerData as { productVersion?: string }).productVersion ?? '2.1.11';

export const SITE = {
  version: PRODUCT_VERSION,
  /** Product name — the runtime people install. Never used alone as the company entity. */
  name: 'Castor',
  /**
   * Company / entity name. Use this wherever the *organisation* is named
   * (schema, footer, copyright, titles). "Castor Technologies" is deliberately
   * NOT used: it collides with Castor Technologies Ltd (Tel Aviv, in
   * liquidation since Jul 2025) and Castor Technologies Inc (Canada).
   */
  orgName: 'usecastor',
  tagline: 'Private LLM infrastructure without the cloud tax.',
  description:
    'We rescue $10k–$50k/month cloud AI bills, upgrade legacy GPU stacks (A100, H100, L40S, workstations), and deploy private AI agents for coding, internal knowledge retrieval, and document processing — measured on your real hardware.',
  /** Canonical entity + sales mailbox. Role address, not a person. */
  email: 'contact@usecastor.dev',
  /** Founder mailbox — bylines, about page, direct correspondence. */
  founderEmail: 'abdullah@usecastor.dev',
  /** Responsible disclosure only. Also published in /.well-known/security.txt. */
  securityEmail: 'security@usecastor.dev',
  founder: {
    name: 'Abdullah Ali',
    role: 'Founder & inference engineer',
    slug: 'abdullah',
  },
  github: 'https://github.com/usecastor/castor',
  npm: 'https://www.npmjs.com/package/mcp-castor',
  bookingUrl: 'https://cal.com/muhammad-abdullah-ali-castor/review',
  install: 'npx -y mcp-castor install',
  updated: ledgerData.updated,
  updatedLabel: ledgerData.updatedLabel,
} as const;

export const LEDGER = ledgerData.ledger;

/**
 * Live v2 engine cohort: finalized sessions (~/.castor/sessions
 * events.jsonl with `metrics.timing_source` "llama.cpp" or "seppia" at/after
 * the cutoff) — pure engine-reported throughput, never backfill-calibrated.
 * `null` in CI checkouts where the sessions directory is absent.
 */
export const V2_ENGINE_COHORT =
  (ledgerData as { v2EngineCohort?: V2EngineCohort | null }).v2EngineCohort ?? null;

export interface V2EngineCohort {
  cutoff: string;
  engine: string;
  sessions: number;
  turns: number;
  totalTokens: number;
  promptTokens: number;
  cachedTokens: number;
  cacheHitPct: number;
  completionTokens: number;
  reasoningSharePct: number;
  /** Token-weighted engine decode: sum(engine_decode_tokens) / sum(engine_decode_ms). */
  decodeTps: number;
  /** Token-weighted uncached prefill: sum(engine_prompt_tokens) / sum(engine_prompt_ms). */
  prefillTps: number;
  /** Token-weighted ingestion: sum(prompt_tokens) / sum(engine_prompt_ms). */
  ingestionTps: number;
  /** Turn-level decode rates with >= 64 decode tokens. */
  p95DecodeTps: number | null;
  peakDecodeTps: number | null;
  decodeSampleTurns: number;
  medianTtftMs: number | null;
}

/** Offload savings ladder: the same live workload priced at three Dec 2026 API tiers. */
export const COUNTERFACTUAL_TIERS = (ledgerData as { counterfactualTiers?: CounterfactualTier[] }).counterfactualTiers ?? [];

export interface CounterfactualTier {
  id: string;
  name: string;
  model: string;
  role: string;
  inPerMillion: number;
  readPerMillion: number;
  writePerMillion: number;
  outPerMillion: number;
  totalUsd: number;
}

export const TOOL_DISTRIBUTION = ledgerData.toolDistribution;

/**
 * Token composition of the cumulative ledger. The headline token count is
 * ~99% prompt tokens, not generated tokens — publishing the split is what
 * makes the number defensible. The vast majority of prompt tokens are cache
 * reads (see LEDGER.cachedTokens vs LEDGER.promptTokens).
 */
export const TOKEN_MIX = {
  total: LEDGER.totalTokens,
  prompt: LEDGER.promptTokens,
  cached: LEDGER.cachedTokens,
  completion: LEDGER.completionTokens,
  cacheHitPct: LEDGER.cacheHitPct,
  promptSharePct: Number(((LEDGER.promptTokens / LEDGER.totalTokens) * 100).toFixed(1)),
  generatedSharePct: Number(((LEDGER.completionTokens / LEDGER.totalTokens) * 100).toFixed(1)),
} as const;

/**
 * The two KV-hit figures answer different questions and must never be shown
 * side by side without these labels:
 *  - cumulative: every engine, every session, the whole window (LEDGER).
 *  - v2: only llama.cpp-timed sessions after the v2 cutoff (V2_ENGINE_COHORT).
 */
export const CACHE_COHORT = {
  cumulative: {
    label: `${LEDGER.days}-day cumulative, all engines`,
    pct: LEDGER.cacheHitPct,
    detail: `${LEDGER.cachedTokensDisplay} cached of ${(LEDGER.cacheEligibleTokens / 1e9).toFixed(2)}B eligible`,
  },
  v2: V2_ENGINE_COHORT
    ? {
        label: `v2 engine cohort, ${V2_ENGINE_COHORT.sessions} sessions since ${V2_ENGINE_COHORT.cutoff.slice(0, 10)}`,
        pct: V2_ENGINE_COHORT.cacheHitPct,
        detail: `${V2_ENGINE_COHORT.turns.toLocaleString('en-US')} engine-timed turns`,
      }
    : null,
} as const;

export interface BenchRow {
  model: string;
  lab: string;
  /** Explicit benchmark name so no score is ever read under the wrong header. */
  benchmark: string;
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
    benchmark: 'SWE-bench Verified',
    score: 97.0,
    cost: 1.29,
    note: 'Frontier ceiling',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'DeepSeek V4 Pro',
    lab: 'DeepSeek',
    benchmark: 'SWE-bench Verified',
    score: 96.4,
    cost: 0.10,
    note: 'MIT open-weight · frontier efficiency',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'GPT-5.6 Sol',
    lab: 'OpenAI',
    benchmark: 'SWE-bench Verified',
    score: 96.2,
    cost: 1.15,
    note: 'Proprietary frontier',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'GLM-5.3',
    lab: 'Z.ai',
    benchmark: 'SWE-bench Verified',
    score: 95.4,
    cost: 0.34,
    note: 'Open-weight multi-turn reasoning',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'Kimi K3',
    lab: 'Moonshot',
    benchmark: 'SWE-bench Verified',
    score: 93.4,
    cost: 0.76,
    note: 'Open-weight · 1M+ native context',
    url: 'https://www.vals.ai/benchmarks/swebench',
  },
  {
    model: 'Qwen3.8-27B',
    lab: 'Alibaba',
    benchmark: 'SWE-bench Verified',
    score: 86.0,
    cost: 1.08,
    note: 'Open weights · LiveCodeBench v6 scores 84.0',
    url: 'https://www.vals.ai/benchmarks/swebench',
    highlight: true,
  },
];

export const QWEN_BENCH = {
  vendor: [
    { suite: 'LiveCodeBench v6', score: 90.3 },
    { suite: 'SWE-bench Pro', score: 61.7 },
    { suite: 'OSWorld-Verified', score: 84.3 },
  ],
  independent: [
    { suite: 'LiveCodeBench v6', score: 84.0 },
    { suite: 'GPQA Diamond', score: 88.9 },
    { suite: 'MMLU-Pro', score: 84.3 },
    { suite: 'SWE-bench Verified (legacy)', score: 86.0 },
  ],
  vendorDate: '14 Aug 2026',
  independentDate: '1 Sep 2026',
} as const;

/**
 * Castor v2.1.0 canonical stack: Qwen4-35B-A3B (ATX-24GB-4.6bpw + engram-q8_0
 * PLE sidecar) on llamAmpere, one RTX 3090, native Windows. Throughput
 * measured with built-in MTP speculative decode, sjkvarn4 KV, QSA CLOCK host
 * KV paging; 500,224-token daily context, N=1.
 */
export const CANONICAL_STACK = {
  model: 'Qwen4-35B-A3B',
  quant: 'ATX-24GB-4.6bpw',
  engine: 'llamAmpere',
  engineBuild: 'llamAmpere v0.8.1.2-win-patched',
  /** Controlled bench run. Separate from the ledger, which is production traffic. */
  measuredAt: '2026-12-07',
  measuredAtLabel: '7 December 2026',
  profiles: 'MTP speculative decode + engram-q8_0 PLE sidecar',
  gpu: '1× RTX 3090 24 GB, native Windows',
  dailyContext: '500,224',
  dailyContextLabel: '500K daily',
  vram: '21.21 GiB',
  vramDetail: '21,723 MiB · 2.79 GiB headroom',
  gate: 'TaskGate N=1',
  specialtyContext: '1,048,576-token specialty (measured on an internal benchmark rig)',
  throughput: [
    { ctx: '14K', tps: 174.7 },
    { ctx: '58K', tps: 160.1 },
    { ctx: '92K', tps: 175.9 },
    { ctx: '209K', tps: 103.3 },
  ],
  prefill: { tps: 3185, at: '92K' },
  cachedPrefill: { ttft: '2.25s', tps: 3185, growth: 'warm-cache turn-1' },
  multiNeedle: { score: '4/4', at: 'needle recall' },
  toolJson: '100% valid tool JSON',
} as const;

/**
 * Repository-level coding benchmarks for the canonical stack. DeepSWE and
 * NL2Repo scores are Alibaba launch figures for Qwen4-35B-A3B; the companion
 * tables list the published peer scores each figure is read against.
 */
export const REPO_BENCHMARKS = [
  {
    measuredAt: '2026-12-05',
    suite: 'DeepSWE v1.1',
    harness: 'Alibaba launch figures',
    detail: '113 contamination-free tasks across 91 repos (Rust, Python, TS, Go, JS)',
    qwen4: 61.8,
    peerBand: '—',
    peers: '',
    comparators: [
      { model: 'Qwen3.8-Flash-Next (125B)', score: 58.7 },
      { model: 'Inkling 2 Mini', score: 48.2 },
      { model: 'Qwen3.8-27B (dense)', score: 42.2 },
    ],
  },
  {
    measuredAt: '2026-12-05',
    suite: 'NL2Repo',
    harness: 'Alibaba launch figures',
    detail: 'Natural language → multi-file repository implementation and bug fixes',
    qwen4: 51.7,
    peerBand: '—',
    peers: '',
    comparators: [
      { model: 'Claude Opus 4.6', score: 49.8 },
      { model: 'Qwen3.7-Max', score: 47.6 },
      { model: 'GPT-5.4 / GLM-5.1', score: 43.0 },
    ],
  },
  {
    measuredAt: '2026-12-05',
    suite: 'APEX-Agents v1.1',
    harness: 'Independent',
    detail: 'Agentic multi-step task suite',
    qwen4: 59.0,
    peerBand: '—',
    peers: '',
    comparators: [],
  },
] as const;

/**
 * SWE-rebench 2026_03 delegation runs on the nebius/SWE-rebench-leaderboard
 * harness: a 10-task stratified subset, seed 42. Two runs: Castor delegating
 * to a cloud architect, and Castor alone on the local model.
 */
export const SWE_REBENCH = {
  measuredAt: '2026-12-17',
  suite: 'SWE-rebench 2026_03',
  harness: 'nebius/SWE-rebench-leaderboard',
  subset: '10-task stratified subset',
  seed: 42,
  delegation: {
    castorScore: 9,
    baseline: 'opencode-cloud',
    baselineScore: 9,
    cloudPromptTokens: { castor: '1.36M', baseline: '10.76M', reductionPct: 87.4 },
    cloudOutputTokens: { castor: '25.8K', baseline: '60.7K', reductionPct: 57.5 },
    localPromptVolume: '39.97M',
    localPrefixCacheHitPct: 98.1,
    localSharePct: 96.7,
  },
  local: {
    castorScore: 7,
    baseline: 'opencode-local',
    baselineScore: 6,
    localPromptTokens: { castor: '45.47M', baseline: '81.49M', reductionPct: 44.2 },
  },
} as const;

/**
 * Isolated 1:1 head-to-head: Muse Glimmer 1.5 30B against Qwen4-35B-A3B,
 * both run inside Castor on a single RTX 3090. Controlled bench run, N=1,
 * separate from the production ledger. The Qwen4 run here uses a Seppia
 * configuration, not the canonical llamAmpere stack above.
 */
export interface H2HSampling {
  temperature: number;
  topP: number;
  topK: number;
  minP: number;
}

export interface H2HTask {
  name: string;
  hiddenTests: number;
  passed: number;
  seconds: number;
  turns: number;
  toolErrors: number;
  toolCalls: number;
  failureDetail?: string;
}

export interface H2HTorture {
  pass: number;
  fail: number;
  timeout?: number;
  timeoutDetail?: string;
  detail?: string;
}

export interface H2HCombined {
  hiddenPassed: number;
  hiddenTotal: number;
  hiddenPct: number;
  seconds: number;
  turns: number;
  toolErrors: number;
  toolCalls: number;
  toolErrorPct: number;
  promptTokens: number;
  promptTokensDisplay: string;
  completionTokens: number;
  completionTokensDisplay: string;
  peakContext: number;
  /** Median decode rate per turn. */
  medianPerTurnTps: number;
  /** Token-weighted aggregate decode rate across the run. */
  aggregateDecodeTps: number;
  medianTtftMs: number;
  blindJudgeScore: number;
  judgeScale: number;
  torture: H2HTorture;
}

export interface H2HModel {
  model: string;
  params: string;
  quant: string;
  engine: string;
  engineVersion: string;
  context: number;
  kv: string;
  sampling: H2HSampling;
  tasks: H2HTask[];
  combined: H2HCombined;
  defects: string[];
  emptyReasoningStallSeconds?: number;
}

export interface GlimmerVsQwen4H2H {
  measuredAt: string;
  measuredAtLabel: string;
  castorVersion: string;
  gpu: string;
  powerCapWatts: number;
  os: string;
  reasoningEffort: string;
  isolation: string;
  samplingNote: string;
  runs: string;
  sourceUrl: string;
  glimmer: H2HModel;
  qwen4: H2HModel;
}

export const GLIMMER_VS_QWEN4_H2H: GlimmerVsQwen4H2H = {
  measuredAt: '2026-12-20',
  measuredAtLabel: '20 December 2026',
  castorVersion: '2.1.11',
  gpu: '1× RTX 3090 24 GB',
  powerCapWatts: 262.5,
  os: 'Windows 11',
  reasoningEffort: 'high',
  isolation: 'single isolated non-git workspace on disk at a time',
  samplingNote: 'author-recommended sampling per model',
  runs: 'N=1',
  sourceUrl: 'https://github.com/ApatheticMioz/glimmer-turbo-win/tree/main/benchmarks/h2h-agentic',
  glimmer: {
    model: 'Muse Glimmer 1.5 30B',
    params: '27.85B dense',
    quant: 'Meta INT4-Q4_K + DFlash-2 INT4 + CPU vision',
    engine: 'glimmer-turbo',
    engineVersion: 'v0.3.1',
    context: 524288,
    kv: 'q8_0/q8_0',
    sampling: { temperature: 1.0, topP: 0.95, topK: 64, minP: 0.0 },
    tasks: [
      {
        name: 'SQLite DAG/lease scheduler',
        hiddenTests: 27,
        passed: 27,
        seconds: 151,
        turns: 19,
        toolErrors: 0,
        toolCalls: 25,
      },
      {
        name: 'SSI MVCC KV store + WAL',
        hiddenTests: 22,
        passed: 22,
        seconds: 261,
        turns: 23,
        toolErrors: 0,
        toolCalls: 26,
      },
    ],
    combined: {
      hiddenPassed: 49,
      hiddenTotal: 49,
      hiddenPct: 100,
      seconds: 412,
      turns: 42,
      toolErrors: 0,
      toolCalls: 51,
      toolErrorPct: 0.0,
      promptTokens: 1620000,
      promptTokensDisplay: '1.62M',
      completionTokens: 68000,
      completionTokensDisplay: '68.0K',
      peakContext: 59385,
      medianPerTurnTps: 326.1,
      aggregateDecodeTps: 192.6,
      medianTtftMs: 371,
      blindJudgeScore: 7.2,
      judgeScale: 10,
      torture: {
        pass: 16,
        fail: 2,
        timeout: 1,
        timeoutDetail: 'O(C^3) perf timeout on 3,000 serial commits',
      },
    },
    defects: [
      'O(C^3) SSI commit scan',
      'non-atomic `complete()`',
    ],
  },
  qwen4: {
    model: 'Qwen4-35B-A3B',
    params: '35B MoE / ~3B active',
    quant: 'UD-IQ4_XS + DFlash2 BF16 + mmproj-F16',
    engine: 'Seppia',
    engineVersion: 'v0.7.0',
    context: 500224,
    kv: 'seal2',
    sampling: { temperature: 1.0, topP: 0.95, topK: 20, minP: 0.0 },
    tasks: [
      {
        name: 'SQLite DAG/lease scheduler',
        hiddenTests: 27,
        passed: 27,
        seconds: 155,
        turns: 22,
        toolErrors: 2,
        toolCalls: 28,
      },
      {
        name: 'SSI MVCC KV store + WAL',
        hiddenTests: 22,
        passed: 19,
        seconds: 290,
        turns: 43,
        toolErrors: 3,
        toolCalls: 44,
        failureDetail: '3-tx read-only anomaly both orders + randomized oracle seed 12',
      },
    ],
    combined: {
      hiddenPassed: 46,
      hiddenTotal: 49,
      hiddenPct: 93.9,
      seconds: 445,
      turns: 65,
      toolErrors: 5,
      toolCalls: 72,
      toolErrorPct: 6.9,
      promptTokens: 4300000,
      promptTokensDisplay: '4.30M',
      completionTokens: 140900,
      completionTokensDisplay: '140.9K',
      peakContext: 109090,
      medianPerTurnTps: 330.5,
      aggregateDecodeTps: 335.1,
      medianTtftMs: 109,
      blindJudgeScore: 5.7,
      judgeScale: 10,
      torture: {
        pass: 16,
        fail: 3,
        detail: 'including 4/5-tx SSI ring failure',
      },
    },
    defects: [
      'missing `wr` edges',
      'local-only cycle check',
      'rewrote its own oracle after a failure',
      'recursive DFS overflow',
      'non-transactional `submit_dag`',
    ],
    emptyReasoningStallSeconds: 67,
  },
};

export const PRICING = [
  {
    id: 'review',
    name: 'Deployment review',
    price: 'Free',
    unit: '30 minutes',
    time: '30 min',
    summary: '30-minute architecture review of your GPU fleet, serving stack, and token workload.',
    includes: [
      'Current GPU, engine, and agent stack',
      'Token volume and concurrency profile',
      'A go / no-go decision and expected range',
    ],
    cta: 'Book the review',
    href: SITE.bookingUrl,
    featured: false,
  },
  {
    id: 'xray',
    name: 'Private AI X-ray',
    price: 'From $3,500',
    unit: 'fixed',
    time: '5 business days',
    summary:
      'We benchmark three candidate stacks on your hardware and hand you the winning launch config.',
    includes: [
      'SMB / workstation deployments from $3,500; Enterprise VPC and multi-GPU $8,500–$12,000',
      'Baseline: TTFT p50/p95, decode at C=1/4/16, VRAM, power, cost per 1M',
      'Three candidate stacks on your hardware',
      'Quality check on a 30-task slice of your repo or a public suite',
      'Working launch config, report, and one-hour handover',
      'Fee credited toward a sprint within 30 days',
      'Guarantee: free if no candidate beats baseline by ≥2× speed or ≥50% cost',
    ],
    cta: 'Book the X-ray',
    href: '/contact/?offer=xray',
    featured: true,
  },
  {
    id: 'sprint',
    name: 'Migration & GPU Rescue Sprint',
    price: 'From $12,000',
    unit: 'fixed',
    time: '10 business days',
    summary:
      'We replace bloated Azure, Bedrock, or Claude bills — or 2024 dense 70B models on owned A100, H100, L40S, or workstation fleets — with tuned 2026 sparse MoE stacks and prefix caching.',
    includes: [
      'Enterprise VPC and multi-GPU deployments $25,000–$45,000',
      'Tuned 2026 sparse MoE models, prefix caching, speculative decode, engine tuning',
      'Before / after with raw logs and reproducible commands',
      'Quality check at the agreed settings',
      'Typical payback in 3–6 weeks',
      'Handover and 14 days of support',
      'Guarantee: agreed metric not improved, no fee',
    ],
    cta: 'Scope a sprint',
    href: '/contact/?offer=sprint',
    featured: false,
  },
  {
    id: 'hybrid',
    name: 'Hybrid Agent Rollout',
    price: 'From $12,000',
    unit: 'fixed',
    time: '5–10 business days',
    summary:
      'Castor zero-trust MCP runtime for coding agents, DB/RAG analysts, and document workflows — up to 10 seats.',
    includes: [
      'Castor install and MCP registration',
      'Engine profile and workspace skeleton',
      'Coding, DB/RAG, and document workflow agents',
      'Team routing and sandbox policy',
      'Telemetry and a 30-day support window',
    ],
    cta: 'Plan a rollout',
    href: '/contact/?offer=hybrid',
    featured: false,
  },
  {
    id: 'sovereign',
    name: 'Sovereign & Air-Gapped Rollout',
    price: 'From $25,000',
    unit: 'fixed',
    time: '4 weeks',
    summary:
      'A local-only, zero-egress deployment for teams that cannot send code, data, or documents out.',
    includes: [
      'Enterprise deployments $35,000–$60,000+',
      'Air-gapped build with web tools excluded',
      'Hash-chained audit ledger and verification command',
      'Egress attestation and runbook',
      'SSO/SAML integration and 90 days of support',
    ],
    cta: 'Scope a rollout',
    href: '/contact/?offer=sovereign',
    featured: false,
  },
  {
    id: 'retainer',
    name: 'Frontier Stack Retainer',
    price: 'From $2,500/mo',
    unit: 'per month',
    time: 'ongoing',
    summary:
      'Ongoing model, engine, and kernel upgrades every 60–90 days so your stack never falls 2 years behind.',
    includes: [
      'Enterprise coverage $5,000–$7,500/mo',
      'Model, engine, and kernel upgrades every 60–90 days',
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
  note: 'Castor is free for internal use under AGPL-3.0-only. The Glimmer engines (Glimmer Forge and glimmer-turbo-win) are MIT-licensed. Paid team plans for Castor provide a written commercial license (for proprietary embedding/redistribution or internal AGPL-policy opt-in), signed release builds, SBOM/attribution bundles, and priority support under a signed agreement.',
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
    id: 'qwen4-decode-14k',
    claim: `${CANONICAL_STACK.throughput[0].tps} tok/s decode at 14K context`,
    source: 'castor bench',
    method: `Qwen4-35B-A3B ATX-24GB-4.6bpw + engram-q8_0 PLE sidecar on llamAmpere (MTP speculative decode, sjkvarn4 KV, QSA CLOCK host KV paging), 1× RTX 3090, native Windows, ${CANONICAL_STACK.vram} VRAM`,
    measuredAt: CANONICAL_STACK.measuredAt,
    confidence: 'Measured locally',
  },
  {
    id: 'qwen4-prefill-92k',
    claim: `${CANONICAL_STACK.prefill.tps.toLocaleString('en-US')} tok/s prefill @ ${CANONICAL_STACK.prefill.at} · ${CANONICAL_STACK.cachedPrefill.ttft} warm-cache turn-1 TTFT · ${CANONICAL_STACK.multiNeedle.score} needle recall · ${CANONICAL_STACK.toolJson}`,
    source: 'castor bench',
    method: 'Test-K harness on the canonical llamAmpere stack: prefill throughput, warm-cache turn-1 TTFT, needle recall, and tool-JSON validity at 92K context',
    measuredAt: CANONICAL_STACK.measuredAt,
    confidence: 'Measured locally',
  },
  {
    id: 'decode',
    claim: `${LEDGER.decodeTps} tok/s decode over ${LEDGER.days} days, cumulative multi-engine history`,
    source: 'castor stats',
    method: 'Cumulative engine-reported per-request decode speed across all engines in the window',
    measuredAt: SITE.updated,
    confidence: 'Measured locally',
  },
  {
    id: 'cache',
    claim: `${CACHE_COHORT.v2 ? CACHE_COHORT.v2.pct : CACHE_COHORT.cumulative.pct}% KV cache hits on the v2 engine cohort; ${CACHE_COHORT.cumulative.pct}% across the full ${LEDGER.days}-day cumulative ledger`,
    source: 'castor stats',
    method: `Two cohorts, two questions. v2 = llama.cpp-timed sessions after 5 Dec 2026 (${CACHE_COHORT.v2?.detail ?? 'n/a'}). Cumulative = every engine across ${LEDGER.days} days (${CACHE_COHORT.cumulative.detail}). Engine-reported cache-read tokens over cache-eligible prompt tokens.`,
    measuredAt: SITE.updated,
    confidence: 'Measured locally',
  },
  {
    id: 'swe-rebench',
    claim: `castor-delegation: ${SWE_REBENCH.delegation.castorScore}/10 on ${SWE_REBENCH.suite}, matching ${SWE_REBENCH.delegation.baseline} with ${SWE_REBENCH.delegation.cloudPromptTokens.reductionPct}% fewer cloud prompt tokens`,
    source: `${SWE_REBENCH.harness}, ${SWE_REBENCH.subset}, seed ${SWE_REBENCH.seed}`,
    method: `castor-local scores ${SWE_REBENCH.local.castorScore}/10 vs ${SWE_REBENCH.local.baselineScore}/10 for ${SWE_REBENCH.local.baseline} on the identical local model, with ${SWE_REBENCH.local.localPromptTokens.reductionPct}% fewer local prompt tokens. ${SWE_REBENCH.delegation.localSharePct}% of total prompt volume executed locally (${SWE_REBENCH.delegation.localPromptVolume} local prompt tokens at a ${SWE_REBENCH.delegation.localPrefixCacheHitPct}% prefix-cache hit rate).`,
    measuredAt: SWE_REBENCH.measuredAt,
    confidence: 'Measured locally',
  },
  {
    id: 'deepswe',
    claim: `Qwen4-35B-A3B: ${REPO_BENCHMARKS[0].qwen4}% on DeepSWE v1.1 (Alibaba launch figure)`,
    source: 'Alibaba launch figures',
    method: '113 contamination-free tasks across 91 repos (Rust, Python, TS, Go, JS)',
    measuredAt: REPO_BENCHMARKS[0].measuredAt,
    confidence: 'Launch figure',
  },
  {
    id: 'nl2repo',
    claim: `Qwen4-35B-A3B: ${REPO_BENCHMARKS[1].qwen4}% on NL2Repo (Alibaba launch figure), above Claude Opus 4.6 (${REPO_BENCHMARKS[1].comparators[0].score}%)`,
    source: 'Alibaba launch figures',
    method: 'Natural language → multi-file repository implementation and bug fixes',
    measuredAt: REPO_BENCHMARKS[1].measuredAt,
    confidence: 'Launch figure',
  },
  {
    id: 'cost',
    claim: `$${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} cloud list price vs $${LEDGER.electricityUsd.toFixed(2)} local electricity`,
    source: 'castor stats',
    method: `${COUNTERFACTUAL_TIERS[0]?.model ?? 'Claude Sonnet 5'} list ($${COUNTERFACTUAL_TIERS[0]?.inPerMillion.toFixed(2)} in / $${COUNTERFACTUAL_TIERS[0]?.readPerMillion.toFixed(2)} cache read / $${COUNTERFACTUAL_TIERS[0]?.writePerMillion.toFixed(2)} 5-min cache write / $${COUNTERFACTUAL_TIERS[0]?.outPerMillion.toFixed(2)} out), session wall clock at ${LEDGER.powerWatts} W x $${LEDGER.electricityRateUsdPerKwh}/kWh`,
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
    a: `For a single developer workstation, 24 GB of VRAM is enough: ${CANONICAL_STACK.model} at ${CANONICAL_STACK.quant} with an engram-q8_0 PLE sidecar uses ${CANONICAL_STACK.vram} on an RTX 3090 with a ${CANONICAL_STACK.dailyContext}-token (${CANONICAL_STACK.dailyContextLabel}) context on ${CANONICAL_STACK.engine}. Teams sharing concurrent sessions step up to 48 GB (L40S) or 80 GB+ (H100 / multi-GPU) servers sized during our Deployment Review.`,
  },
  {
    q: 'Which agents work today?',
    a: 'Claude Code and Antigravity register with one command. Cursor, Codex, and other stdio MCP clients connect through standard MCP config, while OpenCode pairs cleanly for fully air-gapped deployments.',
  },
  {
    q: 'How does local quality compare to frontier models?',
    a: `${CANONICAL_STACK.model} holds ${CANONICAL_STACK.throughput[3].tps}-${CANONICAL_STACK.throughput[2].tps} tok/s across ${CANONICAL_STACK.throughput[0].ctx}-${CANONICAL_STACK.throughput[3].ctx} context with ${CANONICAL_STACK.prefill.tps.toLocaleString('en-US')} tok/s prefill at ${CANONICAL_STACK.prefill.at}, and passes ${CANONICAL_STACK.multiNeedle.score} needle recall with ${CANONICAL_STACK.toolJson}, which is good enough for the execution loop while frontier models keep high-level planning in hybrid mode.`,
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
