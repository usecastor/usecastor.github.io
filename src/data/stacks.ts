/**
 * Model- and hardware-agnostic catalog data for Stacks / Engines pages.
 * Every number here is sourced from a dated bench file or repository receipt.
 */

export interface BenchStack {
  id: string;
  status: 'current' | 'measured' | 'archived';
  model: string;
  params: string;
  engine: string;
  engineVersion: string;
  quant: string;
  hardware: string;
  power: string;
  context: string;
  headline: string;
  secondary: string;
  date: string;
  source: string;
  sourceUrl: string;
}

export const BENCH_STACKS: BenchStack[] = [
  {
    id: 'muse-glimmer-forge-p1',
    status: 'current',
    model: 'Muse Glimmer 1.5 30B',
    params: '27.85B dense, 52 layers, DFlash-2 drafter, ViT-G/14 vision',
    engine: 'Glimmer Forge',
    engineVersion: 'v0.3.10',
    quant: 'UD-Q4_K_XL + DFlash-2 INT4 + mmproj INT4',
    hardware: '1× RTX 3090 24 GB, Windows 11, CUDA 13.1',
    power: '262.5 W',
    context: '1,048,576 (1M P1); 2,097,152 (2M P2)',
    headline: '185.5 tok/s narrative · 811.0 tok/s N=8 peak · 100.0 MiB WDDM shared',
    secondary: '1.86-1.95 GiB free VRAM · 6/6 production gate · 445/445 tests',
    date: '30 December 2026',
    source: 'glimmer-forge v0.3.10 receipts',
    sourceUrl: 'https://github.com/ApatheticMioz/glimmer-forge',
  },
  {
    id: 'muse-glimmer-turbo',
    status: 'measured',
    model: 'Muse Glimmer 1.5 30B',
    params: '27.85B dense, 1M / 2M unified KV pools',
    engine: 'glimmer-turbo-win',
    engineVersion: 'llama.cpp e922afc6 + 17 patches (v0.8.3)',
    quant: 'Meta INT4 Q4_K / UD-Q4_K_XL / ISTA IQ3_XXS',
    hardware: '1× RTX 3090 24 GB, Windows 11',
    power: '262.5 W',
    context: '524,288 (512K) · 1,048,576 · 2,097,152',
    headline: '512K–1M–2M presets; DFlash-2, vision, fused LoRA',
    secondary: '47/47 unit tests · CI-attested release archives v0.8.3',
    date: 'December 2026',
    source: 'glimmer-turbo-win v0.8.3',
    sourceUrl: 'https://github.com/ApatheticMioz/glimmer-turbo-win',
  },
  {
    id: 'qwen4-llamampere',
    status: 'archived',
    model: 'Qwen4-35B-A3B',
    params: '35B MoE / ~3B active',
    engine: 'llamAmpere',
    engineVersion: 'v0.8.1.2-win-patched',
    quant: 'ATX-24GB-4.6bpw + engram-q8_0 PLE sidecar',
    hardware: '1× RTX 3090 24 GB, native Windows',
    power: '262.5 W',
    context: '500,224 daily · 1,048,576 specialty',
    headline: '174.7 tok/s @ 14K · 160.1 @ 58K · 175.9 @ 92K · 103.3 @ 209K',
    secondary: '21.21 GiB used · 3,185 tok/s prefill @ 92K · 2.25s cached TTFT',
    date: '7 December 2026',
    source: 'Castor bench archive',
    sourceUrl: 'https://usecastor.dev/notes/24gb-sweet-spot/',
  },
  {
    id: 'qwen4-seppia',
    status: 'archived',
    model: 'Qwen4-35B-A3B',
    params: '35B MoE',
    engine: 'Seppia',
    engineVersion: 'upstream (BUSL-1.1)',
    quant: 'not recorded',
    hardware: '1× RTX 3090 24 GB, native Windows',
    power: '262.5 W',
    context: '500K',
    headline: '204 production sessions · 2.06B tokens · 98.9% cache hit',
    secondary: '318.8 tok/s engine-reported decode across 18,440 turns',
    date: '13–19 December 2026',
    source: 'Castor ledger provenance',
    sourceUrl: 'https://usecastor.dev/ledger.json',
  },
  {
    id: 'muse-glimmer-seppia-llamacpp',
    status: 'archived',
    model: 'Muse Glimmer 1.5 30B',
    params: '27.85B dense',
    engine: 'Seppia + llama.cpp (glimmer-turbo-win)',
    engineVersion: '20–22 December',
    quant: 'recorded per session',
    hardware: '1× RTX 3090 24 GB, native Windows',
    power: '262.5 W',
    context: '1M / 2M',
    headline: '38 production sessions · 274M tokens · 98.5% cache hit',
    secondary: '137.3 tok/s engine-reported decode across 2,323 turns',
    date: '20–22 December 2026',
    source: 'Castor ledger provenance',
    sourceUrl: 'https://usecastor.dev/ledger.json',
  },
];

export interface EngineEntry {
  name: string;
  role: string;
  status: string;
  license: string;
  stack: string;
  repo: string;
  href?: string;
  summary: string;
  facts: string[];
}

export const ENGINES: EngineEntry[] = [
  {
    name: 'Glimmer Forge',
    role: 'Primary engine',
    status: 'v0.3.10 · active releases',
    license: 'MIT',
    stack: 'Native Rust + CUDA/PTX (sm_86 / sm_89 / sm_120)',
    repo: 'https://github.com/ApatheticMioz/glimmer-forge',
    href: '/glimmer-forge/',
    summary:
      'Single-binary inference server for Muse Glimmer 1.5 30B GGUF weights. OpenAI and Anthropic HTTP/SSE APIs, 1M/2M unified KV pools, DFlash-2 speculative decoding, fused LoRA, ViT-G/14 vision, RAM and disk KV tiers.',
    facts: [
      'P1 1M context: UD-Q4_K_XL or Meta INT4 Q4_K + DFlash-2 + mmproj',
      'P2 2M context: ISTA GSQ-RCO IQ3_XXS + DFlash-2',
      'P3 1M: Unbound INT4-Q4_K + Spellbreak F16 LoRA',
      'Windows 11 and native Linux field reports; sm_86, sm_89 and sm_120 builds',
    ],
  },
  {
    name: 'glimmer-turbo-win',
    role: 'llama.cpp distribution',
    status: 'v0.8.3 · reference',
    license: 'MIT',
    stack: 'Pinned llama.cpp e922afc6 + 17 SHA-256-verified patches',
    repo: 'https://github.com/ApatheticMioz/glimmer-turbo-win',
    summary:
      'Windows sm_86 llama.cpp distribution for Muse Glimmer 1.5 30B with DFlash-2, ViT-G/14 vision, 1M/2M unified KV pools, portable AVX2 CPU binaries and CI-attested release archives.',
    facts: [
      '1m default, 2m, 512k, batch64 and batch128 presets',
      'W8A8 direct INT8 pack and configurable suffix-drafter limits, opt-in',
      'Drop-in llama-server workflow; 47/47 repo tests',
    ],
  },
];

export interface RuntimeEntry {
  name: string;
  note: string;
}

export const COMPATIBLE_RUNTIMES: RuntimeEntry[] = [
  { name: 'Castor', note: 'Open-source MCP execution layer and sandbox around any OpenAI-compatible endpoint.' },
  { name: 'llama.cpp', note: 'GGUF serving, CPU/GPU hybrid offload, llama-server API.' },
  { name: 'vLLM', note: 'PagedAttention serving, continuous batching, FP8 tensor parallelism.' },
  { name: 'SGLang', note: 'RadixAttention prefix reuse, XGrammar structured output, high-concurrency serving.' },
  { name: 'llamAmpere', note: 'Measured Qwen4 stack used on this bench through December 2026.' },
  { name: 'Seppia', note: 'Upstream BUSL-1.1 engine; used on this bench for Qwen4 and early Muse Glimmer sessions.' },
  { name: 'LM Studio / Ollama / Strata', note: 'Local OpenAI-compatible servers Castor can point at.' },
];

export interface HardwareProfile {
  gpu: string;
  vram: string;
  p1: string;
  p2: string;
}

export const FORGE_HARDWARE: HardwareProfile[] = [
  { gpu: 'RTX A4000', vram: '16 GiB', p1: 'No fit with DFlash-2; 147K engine-only without draft/vision', p2: '772,608 (772K)' },
  { gpu: 'RTX A4500', vram: '20 GiB', p1: '848,000 (848K) at 8 slots; ~980K at 1 slot', p2: '1,805,056 (1.80M)' },
  { gpu: 'RTX 3090 / 3090 Ti / A5000', vram: '24 GiB', p1: '1,048,576 (1M) standard; 1,880,448 (1.88M) ceiling', p2: '2,097,152 (2M) standard; 2,837,376 (2.84M) ceiling' },
  { gpu: 'RTX A6000 / A40', vram: '48 GiB', p1: 'Up to 8.07M', p2: 'Up to 9.03M' },
];

export interface FieldReport {
  hardware: string;
  os: string;
  setup: string;
  result: string;
  who: string;
}

export const FORGE_FIELD_REPORTS: FieldReport[] = [
  {
    hardware: 'RTX A4500 20 GB',
    os: 'Windows 11',
    setup: 'Meta INT4 Q4_K + DFlash-2, 500K KV pool, 1 slot',
    result: '92–103 tok/s across 136–1,144-turn Rust/C++ runs, 99.7% cache hit, ~0.5s median TTFT',
    who: '@paciox / tracagnotto · Issue #12',
  },
  {
    hardware: 'RTX 3090 & 3090 Ti 24 GB · RTX 5060 Ti 16 GB (sm_120)',
    os: 'Native Linux (Ubuntu 24.04 / Debian 12)',
    setup: 'Unbound INT4 Q4_K + mmproj, 1M pool',
    result: '64K–976K cold prefill 1,454–2,741 tok/s; 304 tok/s warm decode at 94K; 99.99% concurrent warm resume',
    who: '@mkjplayer · Issue #12 / PR #16 / Issue #21',
  },
  {
    hardware: 'RTX 3090 & 3090 Ti 24 GB',
    os: 'Native Linux (Ubuntu 24.04)',
    setup: 'Meta INT4 Q4_K + DFlash-2',
    result: '4-stream admission 141 → 351 tok/s; 8×32K concurrent reuse 4/8 → 8/8; 6.4K system prompt 1.91s → 0.35s',
    who: '@ChriZzn · PR #8 / PR #15',
  },
];
