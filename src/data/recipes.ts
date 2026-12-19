import { SITE, CANONICAL_STACK } from './site';

export type Evidence = 'measured' | 'independent' | 'upstream' | 'community';
export type Workload = 'coding' | 'chat' | 'rag' | 'long-context';

export interface Recipe {
  slug: string;
  model: string;
  params: string;
  engine: string;
  quant: string;
  gpu: string;
  vram: number;
  ram: string;
  context: string;
  contextMax: number;
  speed: string;
  workloads: Workload[];
  evidence: Evidence;
  evidenceLabel: string;
  source: string;
  sourceUrl: string;
  bestFor: string;
  capacityNote: string;
  score: number;
  costTier: 1 | 2 | 3;
}

/**
 * Validated late-2026 private inference envelopes from single-GPU developer
 * workstations up to multi-node sparse MoE clusters.
 */
export const RECIPES: Recipe[] = [
  {
    slug: 'qwen4-35b-strata-workstation',
    model: 'Qwen4-35B-A3B',
    params: '35B MoE · ~3B active · open weights',
    engine: 'llamAmpere (MTP speculative decode, sjkvarn4 KV, QSA CLOCK host KV paging); llamAmpere, llama.cpp, Strata, vLLM, SGLang, Ollama, or any OpenAI API behind one wire contract',
    quant: `${CANONICAL_STACK.quant} + engram-q8_0 PLE sidecar (${CANONICAL_STACK.vram} VRAM)`,
    gpu: '1× RTX 3090 24 GB, native Windows',
    vram: 24,
    ram: '32 GB+',
    context: `${CANONICAL_STACK.dailyContext} daily (${CANONICAL_STACK.dailyContextLabel}) · 1,048,576 specialty (internal benchmark)`,
    contextMax: 1_048_576,
    speed: `${CANONICAL_STACK.throughput[0].tps} tok/s @ ${CANONICAL_STACK.throughput[0].ctx} · ${CANONICAL_STACK.throughput[2].tps} tok/s @ ${CANONICAL_STACK.throughput[2].ctx} · ${CANONICAL_STACK.throughput[3].tps} tok/s @ ${CANONICAL_STACK.throughput[3].ctx} · ${CANONICAL_STACK.prefill.tps.toLocaleString('en-US')} tok/s prefill @ ${CANONICAL_STACK.prefill.at}`,
    workloads: ['coding', 'long-context'],
    evidence: 'measured',
    evidenceLabel: `Canonical v${SITE.version} stack, measured`,
    source: 'Castor telemetry ledger',
    sourceUrl: '/proof/',
    bestFor: `Canonical single-developer coding stack: ${CANONICAL_STACK.model} on ${CANONICAL_STACK.engine} with a ${CANONICAL_STACK.dailyContext} (${CANONICAL_STACK.dailyContextLabel}) context and TaskGate N=1.`,
    capacityNote: `${CANONICAL_STACK.multiNeedle.score} needle recall and ${CANONICAL_STACK.toolJson}; ${CANONICAL_STACK.cachedPrefill.ttft} warm-cache turn-1 TTFT with 2.79 GiB headroom.`,
    score: 100,
    costTier: 1,
  },
  {
    slug: 'qwen4-35b-team',
    model: 'Qwen4-35B-A3B (Team Node)',
    params: '35B MoE · ~3B active · 2–20 seats',
    engine: 'llamAmpere / SGLang RadixAttention / vLLM continuous batch',
    quant: '4.6bpw (~23 GB) or FP8 (~37 GB)',
    gpu: '1× L40S 48 GB or 1× H100 80 GB',
    vram: 48,
    ram: '64–128 GB+',
    context: '500K shared KV pool',
    contextMax: 262_000,
    speed: 'Sustained multi-session sub-second TTFT',
    workloads: ['coding', 'chat', 'rag', 'long-context'],
    evidence: 'upstream',
    evidenceLabel: 'Validated team envelope',
    source: 'llamAmpere & SGLang production recipes',
    sourceUrl: '/services/inference/',
    bestFor: 'Engineering or analyst teams sharing warm codebase schemas and multi-turn prefixes on one VPC card.',
    capacityNote:
      '2–6 concurrent seats on L40S 48 GB; 8–20 active seats on H100 80 GB with warm repo and schema prefix reuse.',
    score: 96,
    costTier: 2,
  },
  {
    slug: 'qwen3-14b-compact',
    model: 'Qwen3-14B / Phi-4',
    params: '14B dense · Apache 2.0 / MIT',
    engine: 'vLLM / llama.cpp / Apple MLX',
    quant: 'Q4_K_M / FP8 (~9–14 GB)',
    gpu: '1× 12–16 GB GPU (RTX 4070 / 4080) or Apple Silicon',
    vram: 16,
    ram: '16–32 GB',
    context: '64K–128K',
    contextMax: 128_000,
    speed: 'Low-latency autocomplete and local tool routing',
    workloads: ['coding', 'chat'],
    evidence: 'upstream',
    evidenceLabel: 'Compact workstation tier',
    source: 'Hugging Face & local runtime ecosystem',
    sourceUrl: 'https://huggingface.co/',
    bestFor: 'Fast everyday coding assistant, git commit workflows, and lightweight local agent routing on laptops.',
    capacityNote:
      'Fast everyday coding assistant and lightweight agent workflows on laptops and mid-range GPUs.',
    score: 86,
    costTier: 1,
  },
  {
    slug: 'gpt-oss-120b-single80',
    model: 'gpt-oss-120b',
    params: '120B MoE · adjustable reasoning · Apache 2.0',
    engine: 'SGLang / vLLM + prefix cache',
    quant: 'MXFP4 / INT4 (~62–68 GB)',
    gpu: '1× H100 / A100 80 GB (or 2× L40S 48 GB)',
    vram: 80,
    ram: '128 GB+',
    context: '128K',
    contextMax: 128_000,
    speed: 'High-throughput multi-file debugging and tool calling',
    workloads: ['coding', 'chat', 'rag'],
    evidence: 'independent',
    evidenceLabel: 'Apache 2.0 · single-80 GB',
    source: 'Open-weight tool-use benchmarks',
    sourceUrl: 'https://www.vals.ai/benchmarks/swebench',
    bestFor: 'Single-80 GB server deployments requiring configurable low, medium, and high reasoning depth.',
    capacityNote:
      'Strong single-80 GB enterprise option with configurable low, medium, and high reasoning effort.',
    score: 91,
    costTier: 2,
  },
  {
    slug: 'qwen38-flash-next',
    model: 'Qwen3.8-Flash-Next',
    params: '125B MoE + 51B N-gram table · ~6B active',
    engine: 'vLLM (--enable-expert-parallel, Triton MoE)',
    quant: 'FP8 (Expert Parallel) or 4-bit Q4',
    gpu: '4×–8× 80 GB Node (FP8) or 128–192 GB Unified (Q4)',
    vram: 128,
    ram: '256 GB+ (or 128 GB+ unified)',
    context: '262K–1M',
    contextMax: 1_000_000,
    speed: '6B-class decode velocity with frontier breadth',
    workloads: ['coding', 'chat', 'rag', 'long-context'],
    evidence: 'upstream',
    evidenceLabel: 'Ultra-sparse preview MoE',
    source: 'vLLM Expert Parallel recipes',
    sourceUrl: 'https://docs.vllm.ai/',
    bestFor: 'Multi-GPU nodes or high-memory unified workstations balancing ultra-fast token decode with deep knowledge.',
    capacityNote:
      'Qwen4-preview sparse architecture; 6B active compute keeps multi-turn loops fast once memory capacity fits.',
    score: 93,
    costTier: 2,
  },
  {
    slug: 'glm53-flash-cluster',
    model: 'GLM-5.3-Flash',
    params: '320B total / 18B active · multimodal MoE',
    engine: 'SGLang / vLLM (or llama.cpp unified)',
    quant: 'FP8 (datacenter) or Q4_K_M / dynamic 3-bit',
    gpu: '4×–8× H100 / H200 (FP8 ~306 GB) or 192–256 GB Unified (Q4 ~185 GB)',
    vram: 192,
    ram: '256 GB+',
    context: '256K–1M native',
    contextMax: 1_000_000,
    speed: 'Fast 18B-active decode across long agent horizons',
    workloads: ['coding', 'chat', 'rag', 'long-context'],
    evidence: 'independent',
    evidenceLabel: 'Strong multi-turn & SQL agents',
    source: 'Vals AI & agentic leaderboards',
    sourceUrl: 'https://www.vals.ai/benchmarks/swebench',
    bestFor: 'Multi-turn agentic reasoning, repository-wide navigation, and structured SQL/API analyst workloads.',
    capacityNote:
      'Built for long-horizon software engineering, repository navigation, and structured SQL/API workflows.',
    score: 94,
    costTier: 3,
  },
  {
    slug: 'deepseek-v41-flash',
    model: 'DeepSeek V4.1 Flash',
    params: '552B MoE backbone · 8B prefill / 16B decode active · MIT',
    engine: 'SGLang / vLLM Expert Parallel',
    quant: 'FP8 / Q4_K_M',
    gpu: '8× H100 or 4×–8× H200 (~510–614 GB FP8; ~462 GB Q4)',
    vram: 480,
    ram: '512 GB+',
    context: '128K–1M',
    contextMax: 1_000_000,
    speed: 'High-efficiency 8B/16B active compute under MIT terms',
    workloads: ['coding', 'chat', 'rag', 'long-context'],
    evidence: 'independent',
    evidenceLabel: 'MIT licensed · production MoE',
    source: 'Independent 2026 agentic evals',
    sourceUrl: 'https://www.vals.ai/benchmarks/swebench',
    bestFor: 'High-concurrency enterprise deployments needing MIT licensing and fast multi-turn tool throughput.',
    capacityNote:
      'Commercially unconstrained enterprise workhorse pairing low active compute with top-tier agentic reasoning.',
    score: 97,
    costTier: 3,
  },
  {
    slug: 'deepseek-v4-pro-kimi-k3',
    model: 'DeepSeek V4 Pro / Kimi K3',
    params: '1.6T+ Frontier Sparse MoE · 49B–104B active',
    engine: 'Multi-Node SGLang / vLLM TP+EP',
    quant: 'FP8 / INT4',
    gpu: '8×–16× H200 or Multi-Node B200 Cluster (~960 GB+ Q4 / 2 TB+ FP8)',
    vram: 960,
    ram: '1 TB+',
    context: '256K–1M+',
    contextMax: 1_000_000,
    speed: 'Frontier parity for org-wide sovereign platforms',
    workloads: ['coding', 'rag', 'long-context'],
    evidence: 'independent',
    evidenceLabel: '96.4% / 93.4% SWE-bench Verified',
    source: 'Vals AI',
    sourceUrl: 'https://www.vals.ai/benchmarks/swebench',
    bestFor: 'Full-organization software engineering, sovereign internal copilots, and full-corpus synthesis.',
    capacityNote:
      'Consolidates $15k–$40k+/mo frontier API or managed cluster spend onto dedicated private infrastructure.',
    score: 98,
    costTier: 3,
  },
];

export const WORKLOAD_LABEL: Record<Workload, string> = {
  coding: 'Coding agent',
  chat: 'Chat / assistant',
  rag: 'RAG / documents',
  'long-context': 'Long context',
};

export const EVIDENCE_LABEL: Record<Evidence, string> = {
  measured: 'Measured locally',
  independent: 'Independent eval',
  upstream: 'Validated tier',
  community: 'Community report',
};
