import { SITE, LEDGER, V2_ENGINE_COHORT, CANONICAL_STACK, TOOL_DISTRIBUTION, SWE_REBENCH, GLIMMER_VS_QWEN4_H2H } from './site';

export type NoteCategory = 'Economics' | 'Security' | 'Architecture' | 'Inference' | 'Benchmarks';

const fmt = (n: number) => n.toLocaleString('en-US');
const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
const toolShare = (name: string) => TOOL_DISTRIBUTION.find((t) => t.name === name)?.share ?? 0;
const TOOL_BASH_SHARE = toolShare('bash');
const TOOL_READ_SHARE = Number(
  (toolShare('read_file') + toolShare('search_code')).toFixed(1),
);

// Break-even model for the self-hosting note: monthly floor / blended cloud rate.
const BLENDED_CLOUD_PER_MILLION = (LEDGER.cloudCounterfactualUsd / LEDGER.totalTokens) * 1e6;
const BLENDED_CLOUD_LABEL = BLENDED_CLOUD_PER_MILLION.toFixed(3);
const BREAKEVEN_3090_M = Math.round(261 / BLENDED_CLOUD_PER_MILLION);
const BREAKEVEN_48_B = (661 / (BLENDED_CLOUD_PER_MILLION * 1000)).toFixed(2);
const BREAKEVEN_80_B = (1155 / (BLENDED_CLOUD_PER_MILLION * 1000)).toFixed(2);

export interface Note {
  slug: string;
  title: string;
  category: NoteCategory;
  date: string;
  dateLabel: string;
  summary: string;
  reading: string;
  featured?: boolean;
  body: string;
}

/**
 * Engineering notes and deep dives on private LLM inference, security,
 * hardware sizing, and production telemetry.
 */
export const NOTES: Note[] = [
  {
    slug: 'castor-v2-architecture',
    title: 'Castor v2.1.0: one wire contract, every inference backend',
    category: 'Architecture',
    date: '2026-12-05',
    dateLabel: '5 December 2026',
    summary:
      'Three MCP tools, a ten-tool coworker, deterministic completion receipts, and one OpenAI wire contract for every engine. What shipped in v2.1.0.',
    reading: '8 min',
    body: `
<p>Castor v2.1.0 is the release where the engine story and the agent story decoupled. The worker speaks a <strong>backend-agnostic OpenAI wire contract</strong> and points at whatever is on the other end.</p>

<h2>One contract, every backend</h2>
<p>llamAmpere, llama.cpp, Strata, vLLM, SGLang, or any OpenAI API: the agent side cannot tell them apart. Swapping engines is a config change, and every Deployment X-ray benchmarks candidates behind the same contract. The canonical v${SITE.version} stack is <strong>${CANONICAL_STACK.model} at ${CANONICAL_STACK.quant} on ${CANONICAL_STACK.engine}</strong>, holding a <strong>500,224-token (500K daily) context</strong>, TaskGate <code>N=1</code>, and <strong>21.21 GiB</strong> of VRAM (21,723 MiB, 2.79 GiB headroom) on one RTX 3090. The same weights were measured at a <strong>1,048,576-token</strong> specialty context on an internal benchmark rig — a non-client configuration, published for transparency.</p>

<h2>Three MCP tools, ten coworker tools</h2>
<p>The runtime exposes three MCP tools over stdio: <code>castor_coworker</code> (dispatch), <code>castor_task</code> (status/cancel/list/stats/lease, including <code>castor_task(action="wait")</code>), and <code>castor_server</code> (engine lifecycle). Inside a dispatched coworker loop, ten tools cover the work: <code>bash</code>, <code>read_file</code>, <code>write_file</code>, <code>edit_file</code>, <code>search_code</code>, <code>list_dir</code>, <code>job</code>, <code>web</code>, <code>execute</code>, and <code>finish</code>.</p>

<h2>Every completion is a receipt</h2>
<p>Each finished task produces a deterministic workspace diff plus command-completion records, so a result can be inspected without replaying the session. Headless operation runs through <code>castor run</code>, which makes the same loop scriptable in CI, and <code>castor gc</code> reclaims state.</p>

<h2>Flat config, no hidden state</h2>
<p>Configuration is a single flat <code>config.json</code> parsed with <code>deny_unknown_fields</code>: a typo fails loudly at startup instead of silently defaulting. Per-request extras ride on <code>extra_body</code> and go nowhere the contract does not expect. There is no nested profiles tree and no engine_type switch to keep in sync.</p>

<h2>Native Windows and POSIX, zero WSL</h2>
<p>v${SITE.version} runs natively on Windows and POSIX hosts. Process teardown uses a <strong>Job Object</strong> on Windows and a POSIX process-group tree kill on Linux and macOS, followed by a <strong>2s drain</strong> so child engines flush before the slot is released. Commands that try to escape the tree (<code>nohup</code>, <code>setsid</code>, <code>disown</code>) are refused by the shell scanner. The whole ledger on this site was collected on native Windows; WSL2 is not in the loop anywhere.</p>

<h2>Four-stage OS confinement</h2>
<p>Confinement adapts per platform: <strong>Landlock v7 plus seccomp</strong> on Linux, <strong>restricted tokens plus Job Objects</strong> on Windows, <strong>Seatbelt</strong> on macOS, and environment scrubbing everywhere. A lexical shell scanner sits in front of every spawned command, and a 27-grammar tree-sitter AST gate checks modified regions before writes reach disk. The full layer list lives in the <a href="/notes/inside-castor-sandbox/">sandbox note</a>.</p>

<h2>The FIFO TaskGate and bounded salvage</h2>
<p>A single FIFO <code>TaskGate</code> (default <code>N=1</code>) keeps a workstation deterministic: tasks queue, run to completion, and release in order. Mid-stream failures are handled by <strong>streaming bounded salvage</strong>, a KV-invariant recovery path that keeps the shared prefix intact so partial generations can be salvaged without corrupting the cached context.</p>

<h2>Delegation, measured apples-to-apples</h2>
<p>On ${SWE_REBENCH.suite} (${SWE_REBENCH.harness}, ${SWE_REBENCH.subset}, seed ${SWE_REBENCH.seed}), Castor delegating to a cloud architect scored ${SWE_REBENCH.delegation.castorScore}/10, matching ${SWE_REBENCH.delegation.baseline} at ${SWE_REBENCH.delegation.baselineScore}/10, with ${SWE_REBENCH.delegation.cloudPromptTokens.reductionPct}% fewer cloud prompt tokens (${SWE_REBENCH.delegation.cloudPromptTokens.castor} vs ${SWE_REBENCH.delegation.cloudPromptTokens.baseline}) and ${SWE_REBENCH.delegation.cloudOutputTokens.reductionPct}% fewer cloud output tokens (${SWE_REBENCH.delegation.cloudOutputTokens.castor} vs ${SWE_REBENCH.delegation.cloudOutputTokens.baseline}). ${SWE_REBENCH.delegation.localSharePct}% of total prompt volume ran locally at a ${SWE_REBENCH.delegation.localPrefixCacheHitPct}% prefix-cache hit rate. Run alone on the local model, Castor scored ${SWE_REBENCH.local.castorScore}/10 against ${SWE_REBENCH.local.baseline} at ${SWE_REBENCH.local.baselineScore}/10, using ${SWE_REBENCH.local.localPromptTokens.reductionPct}% fewer local prompt tokens (${SWE_REBENCH.local.localPromptTokens.castor} vs ${SWE_REBENCH.local.localPromptTokens.baseline}).</p>

<h2>What the numbers look like</h2>
<p>The ${LEDGER.days}-day telemetry ledger (${LEDGER.windowStart} → ${LEDGER.windowEnd}) records <strong>${fmt(LEDGER.turns)} turns</strong> across <strong>${fmt(LEDGER.sessions)} sessions</strong>, <strong>${fmt(LEDGER.toolCalls)} tool calls at ${LEDGER.toolSuccessPct}% success</strong>, and <strong>${LEDGER.totalTokensDisplay} tokens at ${LEDGER.cacheHitPct}% cache hit</strong>. Against a ${usd(LEDGER.cloudCounterfactualUsd)} Claude Sonnet 5 cloud counterfactual (same rates <code>castor stats</code> bills: $2.00 in / $0.20 cache read / $2.50 5-min cache write / $10.00 out), local power cost was <strong>${usd(LEDGER.electricityUsd)}</strong> on the conservative session-wall-clock basis, <strong>${usd(LEDGER.netSavingsUsd)} saved</strong>, ${LEDGER.netSavingsPct}% lower, ${LEDGER.localMultiple}× cheaper per token. Throughput on the canonical stack: <strong>${CANONICAL_STACK.throughput[0].tps} tok/s @ ${CANONICAL_STACK.throughput[0].ctx}</strong>, ${CANONICAL_STACK.throughput[1].tps} @ ${CANONICAL_STACK.throughput[1].ctx}, ${CANONICAL_STACK.throughput[2].tps} @ ${CANONICAL_STACK.throughput[2].ctx}, ${CANONICAL_STACK.throughput[3].tps} @ ${CANONICAL_STACK.throughput[3].ctx}, with <strong>${CANONICAL_STACK.prefill.tps.toLocaleString('en-US')} tok/s prefill @ ${CANONICAL_STACK.prefill.at}</strong>, a <strong>${CANONICAL_STACK.cachedPrefill.ttft} warm-cache turn-1 TTFT</strong>, <strong>${CANONICAL_STACK.multiNeedle.score} needle recall</strong>, and <strong>${CANONICAL_STACK.toolJson}</strong>.</p>

<p><a href="/proof/">Inspect the ledger and benchmark method →</a></p>
`,
  },
  {
    slug: 'cutting-enterprise-gpu-waste',
    title: 'Why 2x A100 clusters waste most of their capacity',
    category: 'Economics',
    date: '2026-12-01',
    dateLabel: '1 December 2026',
    summary: 'Default enterprise LLM deployments leave 40-60% of GPU bandwidth idle. Field math on cutting spend 75-90% without losing quality.',
    reading: '7 min',
    body: `
<p>Most self-hosted and managed enterprise LLM clusters overspend for two structural reasons: legacy dense parameter counts left in 16-bit weights, and uncached agentic prefixes that recompute the same context on every turn.</p>

<h2>Where the $40,000/month bill goes</h2>
<p>Consider a common internal setup: 15 to 20 analysts or engineers running SQL, BI, and code-query agents against a provisioned multi-GPU cloud cluster costing roughly <strong>$40,000 per month</strong>. In practice, three bottlenecks inflate that bill simultaneously:</p>
<ul>
  <li><strong>Repeated prefill on every turn:</strong> When an agent resends a 15K to 25K warehouse schema or workspace tree on every turn without active prefix caching, the GPU spends 80%+ of its compute re-reading identical tokens.</li>
  <li><strong>24/7 provisioned capacity for daytime bursts:</strong> A cluster sized for worst-case simultaneous lunchtime requests sits near 0% utilization overnight while billing full hourly cluster rates.</li>
  <li><strong>Oversized unquantized weights:</strong> Running older 70B FP16 checkpoints across multiple A100 cards consumes most of VRAM on static weights, starving the KV pool under even modest concurrency.</li>
</ul>

<h2>The tuning lever: 75 to 90% cost reduction</h2>
<p>Replacing legacy defaults with a tuned private stack (modern dense 27B–32B checkpoints or sparse MoE flash architectures in FP8/W4A16, RadixAttention or PagedAttention prefix caching, and continuous batching) removes the redundant prefill work and packs more concurrent seats onto fewer cards.</p>

<div class="table-wrap">
<table>
  <thead><tr><th>Deployment pattern</th><th>Default setup</th><th>Castor-tuned architecture</th><th>Typical spend impact</th></tr></thead>
  <tbody>
    <tr><td>15–20 seat SQL / agent team</td><td>Multi-GPU managed endpoint (~$40k/mo)</td><td>Single H100 80 GB or dual L40S with shared schema prefix cache</td><td>$3,500–$6,500/mo (75–90% lower)</td></tr>
    <tr><td>Dedicated 2× A100 80 GB node</td><td>Legacy 70B FP16 (~15–25 tok/s, tight KV)</td><td>Qwen4-35B-A3B at 4.6bpw + engram Q8_0 on llamAmpere or gpt-oss-120b MXFP4 + prefix caching</td><td>3–5× higher concurrent seat capacity</td></tr>
    <tr><td>Mixed complexity coding team</td><td>100% frontier cloud APIs</td><td>Cloud frontier planner + local/VPC execution loop</td><td>85%+ offloaded from frontier billing</td></tr>
  </tbody>
</table>
</div>

<h2>How we prove the savings before production</h2>
<p>We never promise a fixed dollar target before measuring your actual load. A 5-day Deployment X-ray replays a sanitized slice of your prompts across three tuned candidates and measures p50/p95 latency, tokens per second under your concurrency, and accuracy on a 30-task evaluation slice before anything changes in production.</p>

<p><a href="/services/inference/">Explore the 5-day Deployment X-ray →</a></p>
`,
  },
  {
    slug: 'inside-castor-sandbox',
    title: 'Sandboxing a shell tool: five layers, in order',
    category: 'Security',
    date: '2026-11-30',
    dateLabel: '30 November 2026',
    summary:
      'Giving an autonomous coding model shell and filesystem tools requires structural guardrails before the process runs. Prompt-level politeness enforces nothing.',
    reading: '8 min',
    body: `
<p>Asking a language model in its system prompt not to touch <code>/etc</code>, <code>~/.ssh</code>, or parent directories fails the moment a prompt injection or subtle path traversal slips into a repository file. An agent runtime that exposes filesystem and shell tools needs hard boundaries enforced in compiled native code.</p>

<h2>Five sequential path verification layers</h2>
<p>Every file read, write, or search call in Castor passes through five deterministic checks before opening a file descriptor:</p>
<ol>
  <li><strong>Canonical workspace root:</strong> Resolve the pinned project root at startup so relative assumptions cannot drift.</li>
  <li><strong>Symlink realpath resolution:</strong> Follow every symlink target and verify the resolved physical path before access, blocking symlink escapes pointing outside the repo.</li>
  <li><strong>Out-of-tree refusal:</strong> Reject any path whose canonical prefix exits the pinned workspace tree.</li>
  <li><strong>Traversal normalization:</strong> Strip and collapse mixed separators, encoded dot-segments, and trailing components before prefix comparison.</li>
  <li><strong>Binary sniffing:</strong> Prevent blind text reads or corrupt partial writes into compiled binaries and archive blobs.</li>
</ol>

<h2>Shell scanning, dead-man fuse, and Linux Landlock</h2>
<p>Before spawning a shell child process, Castor parses the command lexically rather than relying on fragile naive regexes. Every spawned shell command runs inside a strict dead-man fuse timeout, and on Linux 5.13+ hosts, child processes enter a kernel-level <strong>Landlock confinement</strong> domain restricting filesystem writes strictly to approved workspace paths.</p>

<h2>Pre-write syntax validation across 27 languages</h2>
<p>A subtle failure mode in autonomous coding loops happens when an edit writes half a broken file and sends the agent into a multi-turn spiral trying to fix syntax errors it just introduced. Castor parses modified regions through a <strong>27-grammar tree-sitter AST gate</strong> prior to committing edits, catching structural syntax regressions before they hit disk.</p>

<p>Across our 137-vector adversarial test suite covering traversal tricks, chained shell escapes, and out-of-tree symlinks, <strong>123 blocked paths fail cleanly</strong> while the 14 legitimate workspace edge cases execute cleanly.</p>

<p><a href="/security/">Inspect the full security specification →</a></p>
`,
  },
  {
    slug: 'prefix-caching-multiplier',
    title: 'Why KV cache, not model size, decides your token bill',
    category: 'Architecture',
    date: '2026-12-05',
    dateLabel: '5 December 2026',
    summary: `Across ${fmt(LEDGER.turns)} coding turns, ${LEDGER.cacheHitPct}% of eligible prompt tokens hit the KV cache. Here is how prompt stability sets the bill.`,
    reading: '7 min',
    body: `
<p>When teams evaluate local LLM serving, they almost always benchmark raw decode tokens per second on a short 500-token prompt. In real coding and analyst agents, raw decode accounts for less than half of perceived waiting time. The hidden bottleneck is repeated prefill.</p>

<h2>What ${fmt(LEDGER.turns)} agent turns look like</h2>
<p>Across our ${LEDGER.days}-day telemetry ledger (${LEDGER.windowStart} to ${LEDGER.windowEnd}), a single RTX 3090 workstation on native Windows processed <strong>${LEDGER.totalTokensDisplay} tokens</strong> across <strong>${fmt(LEDGER.turns)} turns</strong> and <strong>${fmt(LEDGER.toolCalls)} tool calls</strong> at ${LEDGER.toolSuccessPct}% success. Notice the tool breakdown:</p>
<ul>
  <li><strong>${TOOL_BASH_SHARE}%</strong> of all actions were shell runs (builds, compilers, test gates, git status checks).</li>
  <li><strong>${TOOL_READ_SHARE}%</strong> were file reads and targeted code searches.</li>
  <li><strong>${LEDGER.reasoningSharePct}%</strong> of output tokens went to explicit model reasoning before emitting final patches or answers.</li>
</ul>
<p>Every tool call appends a short result to a shared multi-turn prompt whose base (system prompt, tool schemas, project map, and opened files) remains byte-identical turn after turn. Out of ${LEDGER.promptTokensDisplay} prompt tokens, <strong>${LEDGER.cachedTokensDisplay} (${LEDGER.cacheHitPct}% of cache-eligible tokens)</strong> were served directly as engine-reported KV cache hits, yielding an effective ingestion rate of <strong>${fmt(LEDGER.ingestionTps)} tok/s</strong>. On the v${SITE.version} stack, cached prefill turns in <strong>${CANONICAL_STACK.cachedPrefill.ttft} TTFT at ${CANONICAL_STACK.cachedPrefill.tps} tok/s</strong> under streaming bounded salvage.</p>

<h2>Why naive prompts break prefix reuse</h2>
<p>Even small formatting mistakes destroy prefix caching. Injecting a changing wall-clock timestamp at the top of a system prompt, reordering tool definitions dynamically, or summarizing older messages early invalidates every downstream KV block. Keeping immutable system instructions and workspace structure pinned at the start of the conversation lets vLLM PagedAttention and SGLang RadixAttention skip redundant matrix multiplications across turns.</p>

<h2>The cloud TTL cliff</h2>
<p>Frontier cloud APIs offer prompt caching too, typically with a 5-minute TTL. When a developer pauses for a coffee or waits 6 minutes for an integration test suite, the cloud cache expires and the next turn triggers a full uncached cache-write charge. On dedicated private hardware, your prefix stays resident in GPU memory until evicted by active competing traffic.</p>

<p><a href="/proof/">Inspect all ${LEDGER.days} days of ledger numbers →</a></p>
`,
  },
  {
    slug: 'inference-engines-2026',
    title: 'Choosing an inference engine by concurrency, not benchmarks',
    category: 'Inference',
    date: '2026-11-27',
    dateLabel: '27 November 2026',
    summary:
      'There is no single best inference backend. The right choice depends on concurrency, shared prompt structure, quantization format, and hardware family.',
    reading: '8 min',
    body: `
<p>Deploying the right open-weight checkpoint on the wrong inference runtime wastes both latency and hardware budget. Late-2026 serving engines have specialized around distinct hardware classes and workload shapes.</p>

<div class="table-wrap">
<table>
  <thead><tr><th>Runtime</th><th>Core strength</th><th>Best workload</th><th>Hardware fit</th></tr></thead>
  <tbody>
    <tr><td><strong>SGLang</strong></td><td>RadixAttention prefix tree &amp; zero-overhead XGrammar JSON</td><td>Multi-turn agents, SQL copilots, structured tool calls</td><td>48–80 GB GPUs &amp; clusters</td></tr>
    <tr><td><strong>vLLM</strong></td><td>Mature PagedAttention, wide model support, LoRA hot-swap</td><td>Multi-tenant production APIs, heterogeneous clusters</td><td>24 GB+ NVIDIA GPUs &amp; clusters</td></tr>
    <tr><td><strong>TensorRT-LLM</strong></td><td>Compiled custom CUDA kernels &amp; FP8/INT4 AWQ primitives</td><td>Fixed production models needing minimal single-stream TTFT</td><td>NVIDIA H100 / H200 / Blackwell</td></tr>
    <tr><td><strong>ExLlamaV2</strong></td><td>EXL2 fractional bit quantization on single GPUs</td><td>Fast personal desktop decode on 24–32 GB cards</td><td>Single RTX 3090 / 4090 / 5090</td></tr>
    <tr><td><strong>llama.cpp / MLX</strong></td><td>GGUF hybrid CPU/GPU offload &amp; unified Apple memory</td><td>Laptops, 128–512 GB Mac Studios, mixed CPU/GPU rigs</td><td>Apple Silicon, x86, edge rigs</td></tr>
  </tbody>
</table>
</div>

<h2>When SGLang beats vLLM (and vice versa)</h2>
<p>For single-prompt throughput benchmarks, tuned SGLang and vLLM frequently trade blows within single-digit percentages. For <strong>coding and database agents</strong> sharing a 20K–60K base prefix across dozens of parallel tool calls, SGLang's RadixAttention tree retains reusable prefix nodes more aggressively, cutting time-to-first-token noticeably at high concurrency.</p>
<p>Conversely, when an organization runs newly released weights on day one, needs multi-LoRA adapter routing, or standardizes on custom OpenAI/Anthropic wrapper middleware, vLLM's broader model registry and ecosystem compatibility often win out.</p>

<h2>Why Ollama lags multi-user server engines</h2>
<p>Ollama wraps <code>llama.cpp</code> cleanly for single-developer experimentation. Under multi-user load, however, a single-user wrapper lacks server-grade continuous batching and paged multi-tenant KV isolation. During every Deployment X-ray, we replace ad-hoc local daemons with continuously batched vLLM, SGLang, or llamAmpere engines calibrated specifically to your card and prompt length, always through the same backend-agnostic OpenAI wire contract, so swapping the engine never changes the agent side.</p>

<p><a href="/deployments/">Browse hardware and engine pairings →</a></p>
`,
  },
  {
    slug: 'sparse-moe-memory-math',
    title: 'Active parameters set speed. Total parameters set VRAM.',
    category: 'Inference',
    date: '2026-11-26',
    dateLabel: '26 November 2026',
    summary: 'Ultra-sparse models decode like compact ones but still need every expert in memory. The two numbers that decide your GPU.',
    reading: '7 min',
    body: `
<p>One of the most expensive sizing mistakes in 2026 happens when an engineering team reads that a new Mixture-of-Experts checkpoint only has 6B or 18B active parameters and assumes it will run comfortably on a single 24 GB GPU.</p>

<h2>Active vs total parameters</h2>
<p>In a sparse MoE architecture, a router selects a small subset of experts for every generated token. Compute cost and raw memory-bandwidth per token scale with <strong>active parameters</strong>, making a 6B- or 18B-active MoE generate text remarkably fast. However, different tokens route to different experts, so <strong>all expert weights and embedding tables must stay resident in fast memory</strong>.</p>

<div class="table-wrap">
<table>
  <thead><tr><th>Model</th><th>Total params</th><th>Active per token</th><th>Practical memory footprint</th></tr></thead>
  <tbody>
    <tr><td><strong>Qwen3.8-Flash-Next</strong></td><td>125B MoE + 51B N-gram table</td><td>~6B</td><td>4×–8× 80 GB GPUs (FP8 EP) or 128–192 GB unified (Q4)</td></tr>
    <tr><td><strong>GLM-5.3-Flash</strong></td><td>320B sparse MoE</td><td>~18B</td><td>~306 GB (FP8 cluster) or ~185 GB (Q4 unified/multi-GPU)</td></tr>
    <tr><td><strong>DeepSeek V4.1 Flash</strong></td><td>552B MoE backbone</td><td>8B prefill / 16B decode</td><td>~510–614 GB (FP8 EP) or ~462 GB (Q4)</td></tr>
    <tr><td><strong>DeepSeek V4 Pro / Kimi K3</strong></td><td>1.6T+ frontier MoE</td><td>49B–104B</td><td>~960 GB+ (Q4 cluster) to 2 TB+ (FP8)</td></tr>
  </tbody>
</table>
</div>

<h2>Choosing between Expert Parallelism and dense 27B–120B</h2>
<p>For a single developer or small 2–10 seat team on 24 GB to 80 GB hardware, <strong>Qwen4-35B-A3B</strong> (~3B active, 4.6bpw + engram Q8_0 on a single 24 GB RTX 3090) or <strong>gpt-oss-120b</strong> quantized to MXFP4 on an 80 GB H100 beats CPU-offloaded giant MoEs by an order of magnitude in predictability and tail latency.</p>
<p>Once an organization has multi-GPU 4×–8× 80 GB infrastructure or 192 GB+ unified memory capacity, sparse flash MoEs deliver frontier-grade capability at near-tiny-model decode speeds, provided you launch them with Expert Parallelism enabled and reserve explicit KV headroom.</p>

<h2>Active parameters and real repo tasks agree</h2>
<p>The memory math shows up in contamination-free coding suites. On <strong>DeepSWE v1.1</strong> (113 original tasks across 91 repos in Rust, Python, TS, Go, and JS), Alibaba's launch figures put <strong>Qwen4-35B-A3B at 61.8%</strong>, ahead of the 125B Qwen3.8-Flash-Next (58.7%), Inkling 2 Mini (48.2%), and dense Qwen3.8-27B (42.2%). On <strong>NL2Repo</strong> (natural language → multi-file repository implementation and bug fixes), the same launch figures put it at <strong>51.7%</strong>, above Claude Opus 4.6 (49.8%). A ~3B-active model spends its active compute where the task actually is.</p>

<p><a href="/deployments/">Compare all 8 validated hardware envelopes →</a></p>
`,
  },
  {
    slug: 'peak-vs-average',
    title: `Peak speed vs production throughput: ${CANONICAL_STACK.throughput[0].tps} vs ${LEDGER.decodeTps} tok/s`,
    category: 'Benchmarks',
    date: '2026-12-05',
    dateLabel: '5 December 2026',
    summary: `Controlled single-stream benchmarks measure peak kernel speed. A ${LEDGER.days}-day ledger measures what sessions deliver. Both, labelled.`,
    reading: '5 min',
    body: `
<p>Controlled single-stream benchmarks and long-running production ledgers answer two different questions. Both belong in a serious deployment evaluation.</p>

<h2>What ${CANONICAL_STACK.throughput[0].tps} tok/s measures</h2>
<p>A single-stream test against a warm llamAmpere server at a fixed GPU power cap measures peak kernel speed, memory-bandwidth efficiency, and MTP speculative acceptance under clean, isolated conditions: ${CANONICAL_STACK.throughput.map((t) => `${t.ctx} context`).join(', ')} on the canonical Qwen4-35B-A3B stack.</p>

<p>Live engineering sessions carry growing 50K–250K context histories, asynchronous test-suite pauses, mixed shell outputs, and varying reasoning depths. As KV occupancy grows, decode velocity responds proportionally.</p>

<h2>What ${LEDGER.decodeTps} tok/s measures</h2>
<p>Our ${LEDGER.days}-day ledger computes token-weighted decode speed across every completion token over ${fmt(LEDGER.turns)} production turns on a single RTX 3090 running native Windows. Weighting by completion tokens ensures 4,000-token file rewrites and 80-token tool calls contribute proportionally to real wall-clock developer wait time.</p>
${V2_ENGINE_COHORT ? `<p>On the finalized v2 engine cohort (${fmt(V2_ENGINE_COHORT.turns)} engine-timed turns), token-weighted decode reaches ${V2_ENGINE_COHORT.decodeTps} tok/s (p95 ${V2_ENGINE_COHORT.p95DecodeTps}, peak ${V2_ENGINE_COHORT.peakDecodeTps}) with a ${V2_ENGINE_COHORT.medianTtftMs} ms median time to first token.</p>` : ''}

<h2>How we test client stacks</h2>
<p>During every 5-day Deployment X-ray, we run reproducible concurrency sweeps against your engine of choice (llamAmpere, vLLM, SGLang, or llama.cpp) behind the same OpenAI wire contract, paired with <code>nvidia-smi</code> power traces on anonymized prompt shapes from your own repository, reporting TTFT p50/p95 alongside sustained decode.</p>

<p><a href="/services/inference/">Explore the Deployment X-ray →</a></p>
`,
  },
  {
    slug: 'contamination-free-repo-benchmarks',
    title: 'Contamination-free repo benchmarks: DeepSWE and NL2Repo',
    category: 'Benchmarks',
    date: '2026-12-05',
    dateLabel: '5 December 2026',
    summary: 'Qwen4-35B-A3B scores 61.8% on DeepSWE v1.1 and 51.7% on NL2Repo, suites built from tasks that never appeared in public corpora.',
    reading: '6 min',
    body: `
<p>A score is only as good as the gap between the benchmark tasks and the model's training corpus. Once a suite's problems leak into public code, a model can pass by recall instead of engineering. Contamination-free suites close that gap by construction.</p>

<h2>DeepSWE v1.1 (Datacurve)</h2>
<p>DeepSWE v1.1 is 113 original tasks across 91 repositories in Rust, Python, TypeScript, Go, and JavaScript. None of the tasks exist in public corpora, so the score reflects actual repository engineering: reading unfamiliar code, making multi-file changes, and passing the repo's own tests.</p>
<p><strong>Qwen4-35B-A3B scores 61.8%, an Alibaba launch figure.</strong> On the same suite the published comparators sit at 58.7% (Qwen3.8-Flash-Next, 125B), 48.2% (Inkling 2 Mini), and 42.2% (dense Qwen3.8-27B). A 3B-active model outscoring dense models three times its size is the claim worth checking, and the suite is built so recall cannot fake it.</p>

<h2>NL2Repo</h2>
<p>NL2Repo takes a natural-language description and asks for a multi-file repository implementation or bug fix, the shape of real work requests. <strong>Qwen4-35B-A3B scores 51.7%, also an Alibaba launch figure.</strong> The published comparators: Claude Opus 4.6 at 49.8%, Qwen3.7-Max at 47.6%, and GPT-5.4 and GLM-5.1 in the 41–43% range.</p>

<h2>What we take from this</h2>
<p>Both suites reward active-parameter efficiency, and the gaps between harnesses are wide enough that no single number should be quoted alone. That is why our X-ray measures a 30-task slice of your repository on your harness before any rollout decision.</p>

<p><a href="/proof/#benchmarks">See the full benchmark tables →</a></p>
`,
  },
  {
    slug: 'vendor-vs-independent',
    title: 'Model cards vs independent harnesses: the 6-point gap',
    category: 'Benchmarks',
    date: '2026-11-24',
    dateLabel: '24 November 2026',
    summary:
      'Qwen3.8-27B posts 90.3 on LiveCodeBench v6 in its model card; Vals AI measured 84.0. Static reasoning scores agree. Verify on your own harness.',
    reading: '6 min',
    body: `
<p>Model cards measure optimal prompt templates, tuned retry budgets, and scaffold configurations tailored to the lab's weights. Independent third-party harnesses keep the execution harness fixed across competing models, revealing real differences in tool formatting reliability and recovery under errors.</p>

<h2>Qwen3.8-27B across evaluation harnesses</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Benchmark</th><th>Vendor card (14 Aug 2026)</th><th>Independent (Vals AI, 1 Sep 2026)</th></tr></thead>
  <tbody>
    <tr><td>LiveCodeBench v6</td><td>90.3</td><td><strong>84.0</strong></td></tr>
    <tr><td>SWE-bench Pro</td><td>61.7</td><td></td></tr>
    <tr><td>OSWorld-Verified</td><td>84.3</td><td></td></tr>
    <tr><td>GPQA Diamond</td><td></td><td><strong>88.9</strong></td></tr>
    <tr><td>MMLU-Pro</td><td></td><td><strong>84.3</strong></td></tr>
    <tr><td>SWE-bench Verified (legacy)</td><td></td><td><strong>86.0</strong> ($1.08/test)</td></tr>
  </tbody>
</table>
</div>

<h2>Where the gap lives</h2>
<p>Static reasoning math barely moves across evaluators: GPQA Diamond sits at 89.2 on the card and 88.9 under Vals AI. Code generation moves 6.3 points, from 90.3 to 84.0, because live coding harnesses expose tool-call formatting and recovery behavior that a tuned card never tests. That is why benchmarking a 30-task slice of your actual codebase on your actual agent harness tells you more than any public leaderboard row.</p>

<p><a href="/proof/#benchmarks">See full benchmark tables →</a></p>
`,
  },
  {
    slug: '24gb-sweet-spot',
    title: 'A 35B MoE on one 24 GB card: 21.21 GiB, 174 tok/s',
    category: 'Architecture',
    date: '2026-12-04',
    dateLabel: '4 December 2026',
    summary:
      'A 35B sparse MoE at 4.6bpw fits a 500,224-token window in 21.21 GiB on one 24 GB RTX 3090. The full VRAM bill, line by line.',
    reading: '6 min',
    body: `
<p><strong>A 35B sparse mixture-of-experts model runs on a single 24 GB card with a 500,224-token window and 2.79 GiB left over. Decode holds ${CANONICAL_STACK.throughput[0].tps} tok/s at 14K context and ${CANONICAL_STACK.throughput[3].tps} tok/s at 209K. The trick is choosing a model whose shape fits the card.</strong></p>

<h2>Why sparse changes the arithmetic</h2>
<p>A dense 35B model at 4.6 bits per weight needs roughly 20 GiB just for weights, and then you have nothing left for the KV cache. A sparse MoE of the same total size activates about 3B parameters per token, so it decodes like a 3B model, but every expert still has to be resident.</p>
<p>That gives two independent numbers. Active parameters set speed. Total parameters set VRAM. Confusing them is why people conclude that a "35B" model cannot fit on 24 GB. It fits, as long as you measure the total weight footprint instead of the active slice.</p>

<h2>The VRAM bill</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Component</th><th>GiB</th><th>What it is</th></tr></thead>
  <tbody>
    <tr><td>Model weights</td><td>18.20</td><td>${CANONICAL_STACK.model} at ${CANONICAL_STACK.quant}</td></tr>
    <tr><td>KV cache and context</td><td>2.26</td><td>Hybrid attention with host paging for cold KV</td></tr>
    <tr><td>Runtime</td><td>0.75</td><td>Engine, CUDA context, buffers</td></tr>
    <tr><td><strong>Used</strong></td><td><strong>${CANONICAL_STACK.vram}</strong></td><td>${CANONICAL_STACK.vramDetail}</td></tr>
    <tr><td>Capacity</td><td>24.00</td><td>1x RTX 3090</td></tr>
  </tbody>
</table>
</div>
<p>The KV line is small because the model uses a hybrid attention stack that keeps state growth sublinear, and because host paging moves cold KV to system RAM rather than evicting it. On a conventional transformer of this size, the KV cache alone at 500K context would not fit in 24 GB at any quantisation.</p>

<h2>The quantisation decision</h2>
<p>4.6 bits per weight is a deliberate trade. It buys the headroom that makes a 500K window possible on this card, and the engram-q8_0 PLE sidecar keeps the embedding pathway at higher precision than the rest of the network. The cost is measurable on tasks that need fine numeric work; the benefit is that the whole agent loop fits on hardware you already own.</p>
<p>Full precision on the same model needs roughly 70 GiB. That is a different card and a different budget, and pretending a 4-bit card is equivalent to an 80 GB server is how benchmarks get gamed.</p>

<h2>The throughput ladder</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Context</th><th>Decode</th><th>Prefill</th><th>What changes</th></tr></thead>
  <tbody>
    <tr><td>14K</td><td>${CANONICAL_STACK.throughput[0].tps} tok/s</td><td>n/a</td><td>Everything cached, nothing evicted</td></tr>
    <tr><td>58K</td><td>${CANONICAL_STACK.throughput[1].tps} tok/s</td><td>n/a</td><td>Still fully resident</td></tr>
    <tr><td>92K</td><td>${CANONICAL_STACK.throughput[2].tps} tok/s</td><td>${CANONICAL_STACK.prefill.tps.toLocaleString('en-US')} tok/s</td><td>Warm-cache turn-1 TTFT ${CANONICAL_STACK.cachedPrefill.ttft}</td></tr>
    <tr><td>209K</td><td>${CANONICAL_STACK.throughput[3].tps} tok/s</td><td>n/a</td><td>Cold KV pages fetched from host memory</td></tr>
  </tbody>
</table>
</div>
<p>The dip at 58K and the recovery at 92K reflect different prompt shapes hitting different cache states. The meaningful drop is 209K, where decode falls about 40% because part of the KV state is no longer in VRAM.</p>

<h2>What 24 GB cannot do</h2>
<p><strong>Two developers at once.</strong> TaskGate runs N=1. A second concurrent session evicts the first one's KV state and both cache hit rates collapse. 48 GB is where two becomes viable, and that is an arithmetic limit, not a tuning problem.</p>
<p><strong>Full precision on a 35B model.</strong> Weights alone exceed the card. Nothing recovers that.</p>
<p><strong>Sustained 200K+ context with high cache residency.</strong> It works, and it is slower. If every turn genuinely needs 200K of live context, the card is the bottleneck.</p>

<h2>When to step up</h2>
<p>The trigger is usually the second person, or the first workload that needs a file set larger than one repository. At that point the comparison is 48 GB for two to six seats or 80 GB for a team, and the break-even arithmetic in our cost cluster applies.</p>
<p>Until then, one 3090 is enough, and the question that matters is how much of the prompt you can keep stable.</p>

<h2>Method</h2>
<p>All figures are measured on one RTX 3090 running ${CANONICAL_STACK.engine} on native Windows with ${CANONICAL_STACK.profiles}. Throughput is decode tokens per second at the stated context after warm-up, prefilling from a cached prefix. VRAM figures are engine-reported at runtime rather than estimated from parameter counts.</p>
<p>The controlled bench behind these numbers was run on ${CANONICAL_STACK.measuredAtLabel} against ${CANONICAL_STACK.engineBuild}. Production traffic from the ledger is a separate dataset and is dated separately. When the engine moves, both get re-run and the dates move with them.</p>
<p>The canonical stack, its context, VRAM and throughput are written into the page from <code>src/data/site.ts</code> so that a re-measurement updates every mention at once.</p>
  `,
  },
  {
    slug: 'one-gpu-ledger',
    title: `${LEDGER.days} days on one GPU: what ${LEDGER.totalTokensDisplay} tokens actually cost`,
    category: 'Economics',
    date: '2026-12-14',
    dateLabel: '14 December 2026',
    summary: `${LEDGER.cachedTokensDisplay} of ${LEDGER.promptTokensDisplay} prompt tokens were KV cache reads. Electricity for the window: $${LEDGER.electricityUsd.toFixed(2)}. The same traffic at Claude Sonnet 5 list: $${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`,
    reading: '9 min',
    featured: true,
    body: `
<p><strong>One RTX 3090 processed ${LEDGER.totalTokensDisplay} tokens across ${LEDGER.days} days for $${LEDGER.electricityUsd.toFixed(2)} of electricity. Priced at Claude Sonnet 5 list, the same traffic is $${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}.</strong> ${(LEDGER.cachedTokens / 1e9).toFixed(2)}B of those tokens were prompt reads answered from the KV cache. That ratio is the result worth arguing about, and the GPU is beside the point.</p>

<h2>The setup</h2>
<div class="table-wrap">
<table>
  <tbody>
    <tr><th>Hardware</th><td>1x RTX 3090 24 GB, native Windows</td></tr>
    <tr><th>Model</th><td>Qwen4-35B-A3B, ATX-24GB-4.6bpw + engram-q8_0 PLE sidecar</td></tr>
    <tr><th>Engine</th><td>llamAmpere (llama.cpp Ampere fork), MTP speculative decode</td></tr>
    <tr><th>Context</th><td>500,224 tokens daily, 1,048,576 specialty</td></tr>
    <tr><th>VRAM</th><td>21.21 GiB of 24 GiB, 2.79 GiB headroom</td></tr>
    <tr><th>Concurrency</th><td>TaskGate N=1 (serialised turns)</td></tr>
    <tr><th>Power basis</th><td>Session wall clock at 250 W, $0.18/kWh</td></tr>
    <tr><th>Window</th><td>${LEDGER.windowStart} to ${LEDGER.windowEnd} (${LEDGER.days} days)</td></tr>
  </tbody>
</table>
</div>

<h2>What ${LEDGER.totalTokensDisplay} tokens is actually made of</h2>
<p>The number that gets quoted is the total. The number that decides the economics is the split.</p>
<div class="table-wrap">
<table>
  <thead><tr><th>Component</th><th>Tokens</th><th>Share</th><th>How an API bills it</th></tr></thead>
  <tbody>
    <tr><td>Prompt tokens</td><td>${LEDGER.promptTokensDisplay}</td><td>${((LEDGER.promptTokens / LEDGER.totalTokens) * 100).toFixed(1)}%</td><td>$2.00/M, or $0.20/M on a cache hit</td></tr>
    <tr><td>Served from KV cache</td><td>${LEDGER.cachedTokensDisplay}</td><td>${((LEDGER.cachedTokens / LEDGER.totalTokens) * 100).toFixed(1)}%</td><td>$0.20/M</td></tr>
    <tr><td>Generated tokens</td><td>${LEDGER.completionTokensDisplay}</td><td>${((LEDGER.completionTokens / LEDGER.totalTokens) * 100).toFixed(1)}%</td><td>$10.00/M</td></tr>
    <tr><td>Of which reasoning</td><td>${LEDGER.reasoningTokensDisplay}</td><td>${LEDGER.reasoningSharePct}% of generation</td><td>same rate</td></tr>
  </tbody>
</table>
</div>
<p>Read the bottom row again. The workload generated ${LEDGER.completionTokensDisplay} tokens in ${LEDGER.days} days. Everything else is the agent re-reading a repository it has already read. That is what a coding loop looks like, and it is why prompt reuse determines the bill far more than raw decode speed.</p>

<h2>What the cache did</h2>
<p>Across ${LEDGER.turns.toLocaleString('en-US')} turns and ${LEDGER.toolCalls.toLocaleString('en-US')} tool calls (${LEDGER.toolSuccessPct}% success), ${LEDGER.cacheHitPct}% of cache-eligible prompt tokens were served from the KV cache: ${LEDGER.cachedTokensDisplay} of ${(LEDGER.cacheEligibleTokens / 1e9).toFixed(2)}B.</p>
<p>The engine does not decide that number — prompt structure does. An agent that keeps its system prompt, tool schema and repository map stable at the top of the prompt leaves the prefix cacheable. One that injects a timestamp, a shuffled file list or a fresh session id into the first 2,000 tokens destroys the hit rate and multiplies the bill. The engine decides how fast the cache is; the prompt decides whether there is one.</p>

<h2>The bill</h2>
<div class="table-wrap">
<table>
  <thead><tr><th></th><th>Local</th><th>Cloud list</th></tr></thead>
  <tbody>
    <tr><td>Prompt tokens</td><td>cached on device</td><td>$2.00/M uncached, $0.20/M cached</td></tr>
    <tr><td>Electricity / API spend</td><td>$${LEDGER.electricityUsd.toFixed(2)}</td><td>$${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td></tr>
    <tr><td>Marginal cost per 1M tokens</td><td>$${LEDGER.localPerMillionUsd.toFixed(4)}</td><td>$${((LEDGER.cloudCounterfactualUsd / LEDGER.totalTokens) * 1e6).toFixed(2)} blended</td></tr>
    <tr><td>Below list</td><td>${LEDGER.netSavingsPct}%</td><td>baseline</td></tr>
  </tbody>
</table>
</div>
<p>$${LEDGER.electricityUsd.toFixed(2)} at ${LEDGER.powerWatts} W and $${LEDGER.electricityRateUsdPerKwh}/kWh is about ${LEDGER.electricityKwh} kWh, roughly ${Math.round((LEDGER.electricityKwh * 1000) / LEDGER.powerWatts)} hours of session time spread across ${LEDGER.days} calendar days. The GPU was not idle, and it was not running continuously either. A developer works in bursts, and the meter follows the bursts.</p>

<h2>Two cohorts, two questions</h2>
<p>The cumulative ledger averages every engine used over the window. The v2 cohort isolates sessions the llama.cpp engine timed itself after 5 December. They answer different questions and are never interchangeable.</p>
<div class="table-wrap">
<table>
  <thead><tr><th></th><th>Cumulative, all engines</th><th>v2 engine cohort</th></tr></thead>
  <tbody>
    <tr><td>Window</td><td>${LEDGER.days} days</td><td>${V2_ENGINE_COHORT ? V2_ENGINE_COHORT.cutoff.slice(0, 10) + ' onward' : 'n/a'}</td></tr>
    <tr><td>Turns</td><td>${LEDGER.turns.toLocaleString('en-US')}</td><td>${V2_ENGINE_COHORT ? V2_ENGINE_COHORT.turns.toLocaleString('en-US') : 'n/a'}</td></tr>
    <tr><td>KV cache hit</td><td>${LEDGER.cacheHitPct}%</td><td>${V2_ENGINE_COHORT ? `${V2_ENGINE_COHORT.cacheHitPct}%` : 'n/a'}</td></tr>
    <tr><td>Weighted decode</td><td>${LEDGER.decodeTps} tok/s</td><td>${V2_ENGINE_COHORT ? `${V2_ENGINE_COHORT.decodeTps} tok/s` : 'n/a'}</td></tr>
    <tr><td>Median TTFT</td><td>not reported</td><td>${V2_ENGINE_COHORT ? `${V2_ENGINE_COHORT.medianTtftMs} ms` : 'n/a'}</td></tr>
  </tbody>
</table>
</div>
<p>Neither figure is single-stream steady state. Measured decode on the canonical stack is ${CANONICAL_STACK.throughput[0].tps} tok/s at ${CANONICAL_STACK.throughput[0].ctx} context, ${CANONICAL_STACK.throughput[2].tps} at ${CANONICAL_STACK.throughput[2].ctx} and ${CANONICAL_STACK.throughput[3].tps} at ${CANONICAL_STACK.throughput[3].ctx}. The ledger number runs higher because it weights short, cache-warm turns, which is what production looks like.</p>

<h2>Where this stops applying</h2>
<p>Three conditions carry the result, and each one is easy to break.</p>
<p><strong>One developer.</strong> TaskGate runs N=1. Three engineers on one card evict each other's KV state, cache hits collapse and the economics move toward the API. The 48 GB and 80 GB tiers exist for exactly that reason.</p>
<p><strong>A prompt-heavy workload.</strong> ${((LEDGER.completionTokens / LEDGER.totalTokens) * 100).toFixed(1)}% of this traffic was prompt. A workload that generates long documents inverts the ratio and the local advantage shrinks.</p>
<p><strong>A 4.6-bit quantisation you have accepted.</strong> Fewer bits buy the VRAM headroom that makes a 500K context possible. Work that needs full precision needs a bigger card.</p>
<p>The cloud figure is a counterfactual, not an invoice. It prices this exact token mix at published list rates with a 5-minute cache TTL. A buyer on committed-use pricing will see a smaller gap, and that is the first question worth asking before commissioning a benchmark.</p>

<h2>Method</h2>
<p>Every number above comes from <code>castor stats</code> reading the local telemetry ledger, then written into <code>src/data/ledger.json</code> by <code>scripts/sync-ledger.mjs</code> on every build. This page, the RSS feed, <code>llms.txt</code> and the structured data all read from that one file. There is no second copy of these figures anywhere on this site.</p>
<p>Cloud rates mirror the Sonnet 5 list with a 5-minute cache TTL: $2.00/M uncached input, $0.20/M cache read, $2.50/M expired-TTL write, $10.00/M output. Electricity is session wall clock at 250 W and $0.18/kWh, never the lower active-GPU bound.</p>
<p>Reproduce it: <code>npx -y mcp-castor install</code>, run a session, then <code>castor stats --verify</code>.</p>
`,
  },
  {
    slug: 'claude-code-local-model',
    title: 'Claude Code on a local model: the config that survives',
    category: 'Inference',
    date: '2026-12-14',
    dateLabel: '14 December 2026',
    summary: 'Claude Code registers against a local endpoint in one command. The model behind it needs valid tool JSON and a 90K horizon.',
    reading: '8 min',
    body: `
<p><strong>Claude Code can run its file, shell, search and test loop entirely on your own GPU. One command registers it: <code>npx -y mcp-castor install</code>. What decides whether the loop is usable is the model's ability to emit valid tool JSON at 90K context, and whether your prompt keeps the prefix cacheable.</strong></p>

<h2>What the agent actually needs</h2>
<p>Four properties, in order of how quickly they break a session:</p>
<div class="table-wrap">
<table>
  <thead><tr><th>Property</th><th>Why it kills the loop</th><th>Measured on this stack</th></tr></thead>
  <tbody>
    <tr><td>Valid tool JSON</td><td>One malformed call and the harness stalls or retries blindly</td><td>${CANONICAL_STACK.toolJson} at 92K</td></tr>
    <tr><td>Context horizon</td><td>A repo map plus tool output exceeds a small window mid-task</td><td>${CANONICAL_STACK.dailyContext} tokens daily</td></tr>
    <tr><td>Stable prefix</td><td>Cache misses re-bill the whole repository on every turn</td><td>${LEDGER.cacheHitPct}% cumulative cache hit</td></tr>
    <tr><td>Latency floor</td><td>Under ~40 tok/s the agent feels stalled between tool calls</td><td>${CANONICAL_STACK.throughput[0].tps} tok/s at 14K</td></tr>
  </tbody>
</table>
</div>

<h2>The stack</h2>
<div class="table-wrap">
<table>
  <tbody>
    <tr><th>Card</th><td>1x RTX 3090 24 GB</td></tr>
    <tr><th>Model</th><td>${CANONICAL_STACK.model}, ${CANONICAL_STACK.quant}</td></tr>
    <tr><th>Engine</th><td>${CANONICAL_STACK.engine} with ${CANONICAL_STACK.profiles}</td></tr>
    <tr><th>VRAM</th><td>${CANONICAL_STACK.vram} (${CANONICAL_STACK.vramDetail})</td></tr>
    <tr><th>Concurrency</th><td>${CANONICAL_STACK.gate}</td></tr>
    <tr><th>Specialty</th><td>${CANONICAL_STACK.specialtyContext}</td></tr>
  </tbody>
</table>
</div>

<h2>Registration</h2>
<pre><code>npx -y mcp-castor install</code></pre>
<p>The installer writes the MCP entry and points the worker at your endpoint. Any OpenAI-compatible server works: llamAmpere, llama.cpp, vLLM, SGLang. The worker speaks one wire contract and does not care which engine answers.</p>
<p>What changes the moment the loop runs locally: nothing in the agent's behaviour, and everything in the bill. Tool calls stop being billed per token. Over ${LEDGER.days} days the bench logged ${LEDGER.toolCalls.toLocaleString('en-US')} tool calls at ${LEDGER.toolSuccessPct}% success on this configuration.</p>

<h2>Why the context horizon matters more than the score</h2>
<p>A coding turn is not a question. It is a system prompt, a tool schema, a repository map, the last few diffs and a test failure, stacked. That stack crosses 40K tokens before the model has said anything. On a 32K window the harness starts truncating and the agent forgets the file it edited two turns ago.</p>
<p>At ${CANONICAL_STACK.dailyContext} tokens the stack stays intact. Recall is the only test that counts: ${CANONICAL_STACK.multiNeedle.score} needle recall at 92K means a fact planted deep in the prompt is still retrieved when the turn arrives. That is the difference between an agent that finishes a refactor and one that repeats itself until you kill it.</p>

<h2>Throughput across the turn</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Context</th><th>Decode</th><th>What it feels like</th></tr></thead>
  <tbody>
    <tr><td>14K</td><td>${CANONICAL_STACK.throughput[0].tps} tok/s</td><td>Immediate</td></tr>
    <tr><td>58K</td><td>${CANONICAL_STACK.throughput[1].tps} tok/s</td><td>Immediate</td></tr>
    <tr><td>92K</td><td>${CANONICAL_STACK.throughput[2].tps} tok/s</td><td>Still faster than reading the diff</td></tr>
    <tr><td>209K</td><td>${CANONICAL_STACK.throughput[3].tps} tok/s</td><td>Usable, and where KV eviction starts to show</td></tr>
  </tbody>
</table>
</div>
<p>Prefill is what the agent feels first, because every tool call ends with a new block appended to a long prompt. On this stack prefill runs ${CANONICAL_STACK.prefill.tps.toLocaleString('en-US')} tok/s at ${CANONICAL_STACK.prefill.at}, and a warm-cache turn-1 lands at ${CANONICAL_STACK.cachedPrefill.ttft}.</p>

<h2>Where it breaks</h2>
<p><strong>Refactors that span a whole module.</strong> The agent will still call tools correctly and still recall facts, but it will propose edits that conflict with each other across files. That is a planning limit rather than a serving limit, and it is the reason hybrid mode exists: keep the architect in the cloud, run the hands locally.</p>
<p><strong>Two developers on one card.</strong> TaskGate serialises at N=1. A second concurrent session evicts KV state and the first developer's cache hit rate collapses. One person per 24 GB card is the rule; 48 GB is where two becomes viable.</p>
<p><strong>Prompts that inject noise at the top.</strong> A timestamp in the system prompt, a shuffled file list, a fresh session id: any of them turns a 96% cache hit into a 0% one and multiplies the cost of every turn.</p>
<p><strong>Work that needs full precision.</strong> 4.6 bits is what fits a 500K window in 21 GiB. If the task needs more, it needs a bigger card.</p>

<h2>Method</h2>
<p>Tool-JSON validity, needle recall and prefill figures come from the canonical-stack harness; turn counts and cache behaviour come from <code>castor stats</code> over the local telemetry ledger. Both are written into <code>src/data/ledger.json</code> at build time and read from there by this page.</p>
<p>The agent used for the ledger window is Claude Code against a local endpoint with TaskGate N=1, 24 GB VRAM and a ${CANONICAL_STACK.dailyContext}-token window. The same registration works for Cursor, Codex and OpenCode over standard MCP config.</p>
`,
  },
  {
    slug: 'self-hosting-break-even',
    title: 'The token volume where self-hosting beats the API',
    category: 'Economics',
    date: '2026-12-14',
    dateLabel: '14 December 2026',
    summary:
      `At $${BLENDED_CLOUD_LABEL} per 1M blended tokens, a single-3090 build breaks even near ${BREAKEVEN_3090_M}M tokens a month. The arithmetic, with every input stated.`,
    reading: '7 min',
    body: `
<p><strong>A single-RTX-3090 build pays for itself at roughly ${BREAKEVEN_3090_M} million tokens a month at current list prices. A 48 GB team node needs about ${Number(BREAKEVEN_48_B).toFixed(1)} billion. An 80 GB server needs about ${Number(BREAKEVEN_80_B).toFixed(1)} billion. Below those volumes the API is cheaper, and pretending otherwise is how self-hosting projects get cancelled in month four.</strong></p>

<h2>The formula</h2>
<pre><code>break-even tokens/month = (capex/36 + energy + ops) / blended cloud rate</code></pre>
<p>Three inputs dominate: capex amortisation, the hours you actually run the card, and the ops time you charge yourself. Everything else is rounding.</p>

<h2>Inputs, stated</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Input</th><th>3090 workstation</th><th>48 GB node</th><th>80 GB server</th></tr></thead>
  <tbody>
    <tr><td>Capex incl. host</td><td>$3,500</td><td>$15,000</td><td>$30,000</td></tr>
    <tr><td>Amortisation</td><td>36 months</td><td>36 months</td><td>36 months</td></tr>
    <tr><td>Draw at the wall</td><td>250 W</td><td>350 W</td><td>400 W</td></tr>
    <tr><td>Session hours/month</td><td>300</td><td>300</td><td>300</td></tr>
    <tr><td>Electricity</td><td>$0.18/kWh</td><td>$0.18/kWh</td><td>$0.18/kWh</td></tr>
    <tr><td>Ops time charged</td><td>2 h/mo</td><td>3 h/mo</td><td>4 h/mo</td></tr>
  </tbody>
</table>
</div>

<h2>The arithmetic</h2>
<div class="table-wrap">
<table>
  <thead><tr><th></th><th>3090 workstation</th><th>48 GB node</th><th>80 GB server</th></tr></thead>
  <tbody>
    <tr><td>Amortised capex</td><td>$97</td><td>$417</td><td>$833</td></tr>
    <tr><td>Energy (300 h)</td><td>$14</td><td>$19</td><td>$22</td></tr>
    <tr><td>Ops</td><td>$150</td><td>$225</td><td>$300</td></tr>
    <tr><td><strong>Monthly floor</strong></td><td><strong>$261</strong></td><td><strong>$661</strong></td><td><strong>$1,155</strong></td></tr>
    <tr><td><strong>Break-even at $${((LEDGER.cloudCounterfactualUsd / LEDGER.totalTokens) * 1e6).toFixed(3)}/1M</strong></td><td><strong>~${BREAKEVEN_3090_M}M tokens</strong></td><td><strong>~${BREAKEVEN_48_B}B tokens</strong></td><td><strong>~${BREAKEVEN_80_B}B tokens</strong></td></tr>
  </tbody>
</table>
</div>
<p>The blended rate comes from this bench's actual mix: ${LEDGER.promptTokensDisplay} prompt tokens against ${LEDGER.completionTokensDisplay} generated, priced at Sonnet 5 list with a 5-minute cache TTL. A code-generation-heavy workload with a higher output share produces a higher blended rate and a lower break-even; a retrieval-heavy workload does the opposite.</p>

<h2>What the floor hides</h2>
<p><strong>Capital is not free.</strong> The 3090 line assumes you already own a workstation. If the card is bought for this purpose, add its full price and the CPU, RAM and PSU that feed it. A 24 GB build is closer to $3,500 than to the card's own price.</p>
<p><strong>300 hours is generous.</strong> At 150 hours a month the energy term halves but the capex term does not, so the break-even barely moves. Amortisation is the dominant line at every tier, which is why utilisation rarely rescues a bad purchase.</p>
<p><strong>Ops is the honest number nobody enters.</strong> Two hours a month at $75/h is $150, more than the electricity by an order of magnitude. Charge nothing for your time and the 3090 break-even falls to about 300M tokens, which is the figure most blog posts quote.</p>

<h2>Where the curve bends</h2>
<p>The break-even is a straight line against volume only while the workload stays single-stream. Add a second developer and the 3090 does not double its throughput; it evicts KV state and cache hits collapse. That is the real upgrade trigger, and it arrives long before the token bill does: at N=1 the card saturates at what one person can type.</p>
<p>For a team, the honest comparison is whether the API bill for two to twenty seats exceeds roughly $660 a month including your ops time. Above that, a 48 GB node wins on cost and on latency.</p>

<h2>When the API is simply correct</h2>
<p>Under ~100M tokens a month, on intermittent work, or when the workload changes model requirements every quarter, a managed API is cheaper and better. The economics favour self-hosting on volume and on prompt reuse.</p>

<h2>Method</h2>
<p>Cloud rates come from <code>castor stats</code> using the Sonnet 5 list with a 5-minute cache TTL, written to <code>src/data/ledger.json</code> at build time. Capex, session hours, power draw and ops rate are stated assumptions rather than measurements: change them and the table changes with them.</p>
`,
  },
  {
    slug: 'air-gapped-reference-architecture',
    title: 'An air-gapped coding agent, as a reference architecture',
    category: 'Security',
    date: '2026-12-14',
    dateLabel: '14 December 2026',
    summary:
      'Boundary first: web tools removed at build time, a local orchestrator, a hash-chained audit ledger, and one command that proves all of it.',
    reading: '9 min',
    body: `
<p><strong>An air-gapped coding agent is an architectural property: either the build cannot reach the network, or the word means nothing. This is the reference shape: what sits inside the boundary, what is removed at compile time, and what the buyer can verify without believing the seller.</strong></p>

<h2>The boundary</h2>
<div class="table-wrap">
<table>
  <tbody>
    <tr><td>Weights</td><td>Quantised model files, hashed</td><td>Any remote pull or model download at runtime</td></tr>
    <tr><td>Serving</td><td>llamAmpere / llama.cpp / vLLM on local GPUs</td><td>Telemetry, usage reporting, licence callbacks</td></tr>
    <tr><td>Agent</td><td>MCP runtime plus a local harness</td><td>Web search, browser, URL fetch tools</td></tr>
    <tr><td>Tools</td><td>File, shell, test, local search</td><td>Package installs, git push, DNS resolution</td></tr>
    <tr><td>Audit</td><td>Hash-chained local ledger</td><td>Any sync of that ledger off-host</td></tr>
  </tbody>
</table>
</div>
<p>The distinction that matters is <em>removed at build</em> versus <em>disabled by policy</em>. A policy flag is one config edit away from being wrong. A binary that does not contain the egress code cannot be re-enabled by a tired engineer at 2am.</p>

<h2>Why the agent is the hard part</h2>
<p>The model is easy to box. The agent is not, because its whole job is to execute things. A coding agent that cannot run <code>pytest</code> is a chatbot; one that can run <code>pytest</code> can also run <code>curl</code> unless something structural stops it.</p>
<p>The sandbox answers that with independent layers: path resolution confined to the workspace root, a lexical scan of every shell command against an allow policy, a pre-write syntax check so a malformed edit cannot corrupt a repo mid-session, loopback-only port binding, and egress blocking at the process level. Each layer catches what the one before it misses, so a single mistake stays contained.</p>

<h2>The audit ledger</h2>
<p>Every tool call writes a structured record: timestamp, tool, arguments hash, exit status, bytes touched. Records are chained by hash, so altering entry <em>n</em> invalidates every entry after it.</p>
<pre><code>castor stats --verify</code></pre>
<p>That command walks the chain and reports the first break, or confirms there is none. It runs on the buyer's machine against the buyer's ledger, which is the point: the evidence does not require trusting the vendor.</p>

<h2>What procurement actually asks</h2>
<p>In order, from the teams that buy this: which ports bind and to what address; whether weights are hashed and where the hashes live; how SSO maps to seat limits when the IdP is also air-gapped; what happens to a session when a node dies mid-task; and who can read the audit ledger.</p>
<p>The answers that survive review are boring. Ports bind to loopback. Weight hashes live in a signed manifest next to the weights. SSO maps through a local IdP assertion with seat count enforced by the serving layer instead of the UI. A dead node loses the in-flight turn and nothing else, because sessions are stateless beyond the ledger. The audit ledger is readable by the security team and writable by nothing human.</p>

<h2>What this is not</h2>
<p>A sandbox is not a certification. SOC 2, ISO 27001 and CMMC are audit opinions issued by auditors against controls; a five-layer path sandbox and a hash-chained ledger are engineering controls that make those audits shorter and cheaper. Teams that need the certificate still need the auditor. What they should not need is eighteen months of re-architecture to reach the starting line.</p>
<p>Equally, air-gapped does not mean air-gapped forever. Model updates arrive as transferred media, which means a versioned drop, a hash check and a rollback plan. A deployment without an update path is a deployment that becomes stale in one quarter.</p>

<h2>Method</h2>
<p>This architecture describes the sovereign pilot scope. The sandbox layers, the audit record shape and the verification command are the ones that ship in the open-source runtime; the air-gapped build excludes the web and egress tool family at compile time rather than disabling it at runtime.</p>
`,
  },
  {
    slug: 'swe-rebench-hybrid-delegation',
    title: '87.4% fewer cloud tokens at 9/10 SWE-rebench parity',
    category: 'Benchmarks',
    date: '2026-12-17',
    dateLabel: '17 December 2026',
    summary:
      '10-task SWE-rebench subset, seed 42: Castor with cloud delegation tied opencode-cloud 9/10, 87.4% fewer cloud prompt tokens. Local-only: 7/10 vs 6/10.',
    reading: '5 min',
    body: `
<p><strong>As of December 2026, on a 10-task stratified subset of ${SWE_REBENCH.suite} (seed ${SWE_REBENCH.seed}), Castor delegating planning to a cloud architect scored ${SWE_REBENCH.delegation.castorScore}/10 against ${SWE_REBENCH.delegation.baseline} at ${SWE_REBENCH.delegation.baselineScore}/10 while sending ${SWE_REBENCH.delegation.cloudPromptTokens.reductionPct}% fewer cloud prompt tokens. Running the same agent entirely on the local model scored ${SWE_REBENCH.local.castorScore}/10 against ${SWE_REBENCH.local.baselineScore}/10 for ${SWE_REBENCH.local.baseline}. Delegation held quality and moved the token economics off the cloud bill.</strong></p>

<h2>How does cloud-brain, local-hands delegation split work?</h2>
<p>The local model runs the loop: reading files, editing code, executing shell commands, running tests. The cloud endpoint sees only the planning questions that need frontier reasoning. In this run ${SWE_REBENCH.delegation.localSharePct}% of total prompt volume (${SWE_REBENCH.delegation.localPromptVolume} local prompt tokens) stayed on the workstation at a ${SWE_REBENCH.delegation.localPrefixCacheHitPct}% prefix-cache hit rate. The cloud side received ${SWE_REBENCH.delegation.cloudPromptTokens.castor} prompt tokens and returned ${SWE_REBENCH.delegation.cloudOutputTokens.castor} output tokens across the whole 10-task run.</p>
<p>The split is a routing decision, not a quality trade. Planning questions go up because they benefit from the strongest available reasoning. Execution stays local because it is high-volume, cache-friendly work that a frontier API bills at prompt rates for tokens the workstation already has resident.</p>

<h2>What did the SWE-rebench 2026_03 run measure?</h2>
<p>Four arms on the ${SWE_REBENCH.harness} harness: ${SWE_REBENCH.subset}, seed ${SWE_REBENCH.seed}, graded by the suite's oracle test grader. Castor ran twice, once alone on the local model and once delegating to the cloud architect. The opencode baselines ran on the same models and the same tasks.</p>
<div class="table-wrap">
<table>
  <thead><tr><th>Arm</th><th>Score</th><th>Local prompt tokens</th><th>Cloud prompt tokens</th><th>Cloud output tokens</th></tr></thead>
  <tbody>
    <tr><td>castor-local</td><td>${SWE_REBENCH.local.castorScore}/10</td><td>${SWE_REBENCH.local.localPromptTokens.castor}</td><td>&mdash;</td><td>&mdash;</td></tr>
    <tr><td>opencode-local</td><td>${SWE_REBENCH.local.baselineScore}/10</td><td>${SWE_REBENCH.local.localPromptTokens.baseline}</td><td>&mdash;</td><td>&mdash;</td></tr>
    <tr><td>castor-delegation</td><td>${SWE_REBENCH.delegation.castorScore}/10</td><td>${SWE_REBENCH.delegation.localPromptVolume} (${SWE_REBENCH.delegation.localSharePct}% share, ${SWE_REBENCH.delegation.localPrefixCacheHitPct}% cache hit)</td><td>${SWE_REBENCH.delegation.cloudPromptTokens.castor}</td><td>${SWE_REBENCH.delegation.cloudOutputTokens.castor}</td></tr>
    <tr><td>opencode-cloud</td><td>${SWE_REBENCH.delegation.baselineScore}/10</td><td>&mdash;</td><td>${SWE_REBENCH.delegation.cloudPromptTokens.baseline}</td><td>${SWE_REBENCH.delegation.cloudOutputTokens.baseline}</td></tr>
  </tbody>
</table>
</div>
<p>Two comparisons fall out of the table. Locally, castor-local scored ${SWE_REBENCH.local.castorScore}/10 against ${SWE_REBENCH.local.baselineScore}/10 for ${SWE_REBENCH.local.baseline} while using ${SWE_REBENCH.local.localPromptTokens.reductionPct}% fewer local prompt tokens (${SWE_REBENCH.local.localPromptTokens.castor} vs ${SWE_REBENCH.local.localPromptTokens.baseline}). Delegated, castor-delegation matched ${SWE_REBENCH.delegation.baseline} at ${SWE_REBENCH.delegation.baselineScore}/10 with ${SWE_REBENCH.delegation.cloudPromptTokens.reductionPct}% fewer cloud prompt tokens (${SWE_REBENCH.delegation.cloudPromptTokens.castor} vs ${SWE_REBENCH.delegation.cloudPromptTokens.baseline}) and ${SWE_REBENCH.delegation.cloudOutputTokens.reductionPct}% fewer cloud output tokens (${SWE_REBENCH.delegation.cloudOutputTokens.castor} vs ${SWE_REBENCH.delegation.cloudOutputTokens.baseline}).</p>

<h2>Where does a 10-task benchmark stop being enough?</h2>
<p>It stops being a capability claim. Ten tasks with a fixed seed is a reproducibility instrument: it proves the delegation path works end to end, that the token economics hold on a fixed harness, and that anyone can rerun the identical subset and get the identical arms. A 9/10 on ten tasks means nine tasks passed, and the confidence interval around that is wide enough to be honest about.</p>
<p>What the subset does not prove: parity on your repository, your task mix, your languages, or long-horizon work. Those require a team-specific evaluation on your own harness before anyone commits a rollout. That is the step the deployment review exists for.</p>

<h2>Method and how to reproduce it</h2>
<p>The run used the ${SWE_REBENCH.harness} harness, the ${SWE_REBENCH.subset}, seed ${SWE_REBENCH.seed}, and the suite's oracle test grader. Scores are tasks passed out of ten. Token counts are prompt and completion volume as reported by the harness per arm.</p>
<ul>
  <li>Reproduce the loop locally with the <a href="/install/">installer</a> (<code>npx -y mcp-castor install</code>).</li>
  <li>Price your own token mix with the <a href="/calculator/">cost calculator</a>.</li>
  <li>Read the full method and claims ledger on <a href="/proof/">/proof/</a>.</li>
  <li>Teams evaluating this shape can start with the <a href="/services/hybrid/">hybrid agent rollout</a>.</li>
</ul>
`,
  },
  {
    slug: 'benchmarking-real-agent-workloads',
    title: 'Benchmarking local LLMs on real coding-agent traffic',
    category: 'Benchmarks',
    date: '2026-12-17',
    dateLabel: '17 December 2026',
    summary:
      'Synthetic single-prompt benchmarks miss the workload. Measure multi-turn prefix reuse, tool-turn length, and concurrency percentiles before sizing GPUs.',
    reading: '5 min',
    body: `
<p><strong>The workload to benchmark is a session, not a prompt. Over ${LEDGER.days} days this bench logged ${fmt(LEDGER.turns)} turns and ${fmt(LEDGER.toolCalls)} tool calls at ${LEDGER.toolSuccessPct}% success, with ${LEDGER.cacheHitPct}% of cache-eligible prompt tokens answered from KV cache and bash running ${TOOL_BASH_SHARE}% of calls. Hardware sized for that shape behaves differently from hardware sized for leaderboard prompts.</strong></p>

<h2>Why does cold prefill mislead on time to first token?</h2>
<p>A single-shot benchmark measures cold prefill of a fresh prompt, and reports that number as the latency users will see. Production agent turns resend a prefix that is nearly identical to the previous turn. In this ledger ${LEDGER.cacheHitPct}% of cache-eligible prompt tokens were cache reads: ${LEDGER.cachedTokensDisplay} of ${(LEDGER.cacheEligibleTokens / 1e9).toFixed(2)}B.</p>
<p>The number that matters is the warm-cache, multi-turn one. On the canonical stack a warm-cache turn-1 lands at ${CANONICAL_STACK.cachedPrefill.ttft}, with prefill at ${CANONICAL_STACK.prefill.tps.toLocaleString('en-US')} tok/s at ${CANONICAL_STACK.prefill.at} for the genuinely cold case. Measure both. Size for the warm case, and treat cold prefill as the failure mode you are protecting against, not the workload you are optimizing.</p>

<h2>Are short tool-call turns the same workload as continuous code generation?</h2>
<p>No, and the mix decides what to buy. Agent traffic alternates long prompts with short structured tool calls, results, and the next call. The ledger split is ${LEDGER.promptTokensDisplay} prompt tokens against ${LEDGER.completionTokensDisplay} generated, and ${LEDGER.reasoningSharePct}% of that generation was reasoning before the answer. Tool mix matters too: bash ran ${TOOL_BASH_SHARE}% of calls, file reads and code search ${TOOL_READ_SHARE}%, and edits ${toolShare('edit_file')}%.</p>
<p>A decode-throughput benchmark measures only the smallest slice of that shape. Most of the time in an agent session is spent ingesting prefix, not generating tokens, which is why prefix-caching behaviour belongs in the same benchmark run as raw decode.</p>

<h2>Does single-stream decode throughput predict multi-user latency?</h2>
<p>No. A single-stream number describes one slot at one moment. Sizing needs decode and time-to-first-token at concurrency (C=1, 4, 16), plus how KV residency behaves as slots fill. The workstation this ledger runs on serialises turns with TaskGate N=1 for determinism; the second concurrent session is the step change that moves a deployment from a 24 GB card to 48 GB, and no single-stream figure predicts that. Report percentiles (p50/p95), never peak.</p>

<h2>How do you size a serving config from real turn-length and concurrency percentiles?</h2>
<p>Measure four distributions on your own traffic: prompt tokens per turn, completion tokens per turn, cache-hit rate on cache-eligible prompts, and concurrent sessions at peak. Then map them to hardware: VRAM must hold weights plus KV for peak context at peak concurrency, prefill throughput must clear the warm-turn TTFT budget, and decode must clear the per-seat latency floor. The <a href="/calculator/">calculator</a> takes your token mix; the <a href="/services/inference/">deployment X-ray</a> measures it on your hardware and hands back the launch config.</p>

<h2>The checklist before buying GPUs</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Workload dimension</th><th>What a synthetic benchmark assumes</th><th>What to measure before buying GPUs</th></tr></thead>
  <tbody>
    <tr><td>Prefix reuse</td><td>Every prompt is cold</td><td>Cached vs cache-eligible prompt tokens on real sessions (this bench: ${LEDGER.cacheHitPct}%)</td></tr>
    <tr><td>Turn shape</td><td>Uniform prompt length</td><td>Prompt and completion token percentiles per turn (${LEDGER.promptTokensDisplay} prompt vs ${LEDGER.completionTokensDisplay} generated here)</td></tr>
    <tr><td>Tool mix</td><td>Text in, text out</td><td>Share of calls per tool and success rate (bash ${TOOL_BASH_SHARE}%, ${LEDGER.toolSuccessPct}% success here)</td></tr>
    <tr><td>Concurrency</td><td>One stream at a time</td><td>TTFT p50/p95 and decode at C=1/4/16, plus KV residency as slots fill</td></tr>
    <tr><td>Reasoning share</td><td>Output is the answer</td><td>Share of output tokens spent reasoning (${LEDGER.reasoningSharePct}% on this ledger)</td></tr>
  </tbody>
</table>
</div>
<p>Every figure above comes from the same ${LEDGER.days}-day production ledger that backs the rest of this site; the method is published on <a href="/proof/">/proof/</a>, and the prefix-cache mechanics behind the reuse numbers are in <a href="/notes/prefix-caching-multiplier/">why KV cache, not model size, decides your token bill</a>.</p>
`,
  },
  {
    slug: 'glimmer-1-5-vs-qwen4-rtx-3090',
    title: `${GLIMMER_VS_QWEN4_H2H.glimmer.model} vs ${GLIMMER_VS_QWEN4_H2H.qwen4.model} on ${GLIMMER_VS_QWEN4_H2H.gpu}: ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenTotal} vs ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenTotal}`,
    category: 'Benchmarks',
    date: '2026-12-20',
    dateLabel: '20 December 2026',
    summary: `${GLIMMER_VS_QWEN4_H2H.glimmer.model} passed ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenTotal} hidden tests in ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.seconds}s. ${GLIMMER_VS_QWEN4_H2H.qwen4.model} passed ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenTotal} in ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.seconds}s. One controlled run (${GLIMMER_VS_QWEN4_H2H.runs}) on a single ${GLIMMER_VS_QWEN4_H2H.gpu}, inside Castor.`,
    reading: '2 min',
    body: `
<p><strong>${GLIMMER_VS_QWEN4_H2H.glimmer.model} passed ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenTotal} hidden tests (${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPct}%) in ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.seconds}s, and ${GLIMMER_VS_QWEN4_H2H.qwen4.model} passed ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenTotal} (${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPct}%) in ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.seconds}s. Both ran inside Castor on a single ${GLIMMER_VS_QWEN4_H2H.gpu}. The run below records what each model got wrong. It is not a ranking of the two models in general.</strong></p>

<h2>Setup</h2>
<p>One ${GLIMMER_VS_QWEN4_H2H.gpu} at a ${GLIMMER_VS_QWEN4_H2H.powerCapWatts} W cap, ${GLIMMER_VS_QWEN4_H2H.os}, Castor v${GLIMMER_VS_QWEN4_H2H.castorVersion} with <code>reasoning_effort: "${GLIMMER_VS_QWEN4_H2H.reasoningEffort}"</code>. The harness used a ${GLIMMER_VS_QWEN4_H2H.isolation}. Sampling was ${GLIMMER_VS_QWEN4_H2H.samplingNote}. The Qwen4 run below uses ${GLIMMER_VS_QWEN4_H2H.qwen4.engine} ${GLIMMER_VS_QWEN4_H2H.qwen4.engineVersion}. It is not the canonical llamAmpere stack used for the production ledger.</p>
<div class="table-wrap">
<table>
  <thead><tr><th></th><th>${GLIMMER_VS_QWEN4_H2H.glimmer.model}</th><th>${GLIMMER_VS_QWEN4_H2H.qwen4.model}</th></tr></thead>
  <tbody>
    <tr><td>Weights</td><td>${GLIMMER_VS_QWEN4_H2H.glimmer.params}</td><td>${GLIMMER_VS_QWEN4_H2H.qwen4.params}</td></tr>
    <tr><td>Quantisation</td><td>${GLIMMER_VS_QWEN4_H2H.glimmer.quant}</td><td>${GLIMMER_VS_QWEN4_H2H.qwen4.quant}</td></tr>
    <tr><td>Engine</td><td>${GLIMMER_VS_QWEN4_H2H.glimmer.engine} ${GLIMMER_VS_QWEN4_H2H.glimmer.engineVersion}</td><td>${GLIMMER_VS_QWEN4_H2H.qwen4.engine} ${GLIMMER_VS_QWEN4_H2H.qwen4.engineVersion}</td></tr>
    <tr><td>Context</td><td>${fmt(GLIMMER_VS_QWEN4_H2H.glimmer.context)}</td><td>${fmt(GLIMMER_VS_QWEN4_H2H.qwen4.context)}</td></tr>
    <tr><td>KV cache</td><td>${GLIMMER_VS_QWEN4_H2H.glimmer.kv}</td><td>${GLIMMER_VS_QWEN4_H2H.qwen4.kv}</td></tr>
    <tr><td>Sampling</td><td>T=${GLIMMER_VS_QWEN4_H2H.glimmer.sampling.temperature} / top_p=${GLIMMER_VS_QWEN4_H2H.glimmer.sampling.topP} / top_k=${GLIMMER_VS_QWEN4_H2H.glimmer.sampling.topK} / min_p=${GLIMMER_VS_QWEN4_H2H.glimmer.sampling.minP}</td><td>T=${GLIMMER_VS_QWEN4_H2H.qwen4.sampling.temperature} / top_p=${GLIMMER_VS_QWEN4_H2H.qwen4.sampling.topP} / top_k=${GLIMMER_VS_QWEN4_H2H.qwen4.sampling.topK} / min_p=${GLIMMER_VS_QWEN4_H2H.qwen4.sampling.minP}</td></tr>
  </tbody>
</table>
</div>
<p>An exploratory first run showed the same direction. The numbers below come from the controlled rerun after we tightened workspace isolation.</p>

<h2>Tasks</h2>
<p>Two tasks with hidden tests. Task 1: ${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].name}, ${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].hiddenTests} hidden tests. Task 2: ${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].name}, ${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].hiddenTests} hidden tests. Each model ran both tasks on the same harness.</p>
<div class="table-wrap">
<table>
  <thead><tr><th>Task</th><th>Model</th><th class="num">Passed</th><th class="num">Time</th><th class="num">Turns</th><th class="num">Tool errors</th></tr></thead>
  <tbody>
    <tr><td>${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].name}</td><td>${GLIMMER_VS_QWEN4_H2H.glimmer.model}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].passed}/${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].hiddenTests}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].seconds}s</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].turns}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].toolErrors}/${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[0].toolCalls}</td></tr>
    <tr><td>${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[0].name}</td><td>${GLIMMER_VS_QWEN4_H2H.qwen4.model}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[0].passed}/${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[0].hiddenTests}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[0].seconds}s</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[0].turns}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[0].toolErrors}/${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[0].toolCalls}</td></tr>
    <tr><td>${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].name}</td><td>${GLIMMER_VS_QWEN4_H2H.glimmer.model}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].passed}/${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].hiddenTests}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].seconds}s</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].turns}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].toolErrors}/${GLIMMER_VS_QWEN4_H2H.glimmer.tasks[1].toolCalls}</td></tr>
    <tr><td>${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[1].name}</td><td>${GLIMMER_VS_QWEN4_H2H.qwen4.model}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[1].passed}/${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[1].hiddenTests}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[1].seconds}s</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[1].turns}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[1].toolErrors}/${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[1].toolCalls}</td></tr>
  </tbody>
</table>
</div>
<p>${GLIMMER_VS_QWEN4_H2H.qwen4.model} failed Task 2 on ${GLIMMER_VS_QWEN4_H2H.qwen4.tasks[1].failureDetail ?? ''}.</p>

<h2>Combined</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Combined</th><th class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.model}</th><th class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.model}</th></tr></thead>
  <tbody>
    <tr><td>Hidden tests</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenTotal} (${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPct}%)</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenTotal} (${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPct}%)</td></tr>
    <tr><td>Wall clock</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.combined.seconds}s</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.combined.seconds}s</td></tr>
    <tr><td>Turns</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.combined.turns}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.combined.turns}</td></tr>
    <tr><td>Tool errors</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.combined.toolErrors}/${GLIMMER_VS_QWEN4_H2H.glimmer.combined.toolCalls} (${GLIMMER_VS_QWEN4_H2H.glimmer.combined.toolErrorPct}%)</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.combined.toolErrors}/${GLIMMER_VS_QWEN4_H2H.qwen4.combined.toolCalls} (${GLIMMER_VS_QWEN4_H2H.qwen4.combined.toolErrorPct}%)</td></tr>
    <tr><td>Prompt tokens</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.combined.promptTokensDisplay}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.combined.promptTokensDisplay}</td></tr>
    <tr><td>Completion tokens</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.combined.completionTokensDisplay}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.combined.completionTokensDisplay}</td></tr>
    <tr><td>Peak context</td><td class="num">${fmt(GLIMMER_VS_QWEN4_H2H.glimmer.combined.peakContext)}</td><td class="num">${fmt(GLIMMER_VS_QWEN4_H2H.qwen4.combined.peakContext)}</td></tr>
    <tr><td>Median TTFT</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.combined.medianTtftMs} ms</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.combined.medianTtftMs} ms</td></tr>
    <tr><td>Blind judge</td><td class="num">${GLIMMER_VS_QWEN4_H2H.glimmer.combined.blindJudgeScore}/${GLIMMER_VS_QWEN4_H2H.glimmer.combined.judgeScale}</td><td class="num">${GLIMMER_VS_QWEN4_H2H.qwen4.combined.blindJudgeScore}/${GLIMMER_VS_QWEN4_H2H.qwen4.combined.judgeScale}</td></tr>
  </tbody>
</table>
</div>
<p>Throughput has two numbers here, and they answer different questions. Per-turn median decode: ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.medianPerTurnTps} tok/s for ${GLIMMER_VS_QWEN4_H2H.glimmer.model}, ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.medianPerTurnTps} tok/s for ${GLIMMER_VS_QWEN4_H2H.qwen4.model}. That describes a typical turn. Aggregate decode, token-weighted across the whole run: ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.aggregateDecodeTps} tok/s against ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.aggregateDecodeTps} tok/s. The aggregate weights long turns more heavily, so a run with many short turns can show a higher per-turn median and a lower aggregate at the same time.</p>
<p>${GLIMMER_VS_QWEN4_H2H.glimmer.model} finished ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.seconds - GLIMMER_VS_QWEN4_H2H.glimmer.combined.seconds}s sooner despite slower median TTFT (${GLIMMER_VS_QWEN4_H2H.glimmer.combined.medianTtftMs} ms vs ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.medianTtftMs} ms) and lower aggregate decode. The completion-token gap accounts for most of it. ${GLIMMER_VS_QWEN4_H2H.glimmer.model} generated ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.completionTokensDisplay} completion tokens against ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.completionTokensDisplay} for ${GLIMMER_VS_QWEN4_H2H.qwen4.model}, a ${(GLIMMER_VS_QWEN4_H2H.qwen4.combined.completionTokens / GLIMMER_VS_QWEN4_H2H.glimmer.combined.completionTokens).toFixed(2)}× gap, in ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.turns} turns against ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.turns}. ${GLIMMER_VS_QWEN4_H2H.glimmer.model} recorded ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.toolErrors} tool errors. ${GLIMMER_VS_QWEN4_H2H.qwen4.model} had ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.toolErrors}, and one ${GLIMMER_VS_QWEN4_H2H.qwen4.emptyReasoningStallSeconds ?? 0}s empty reasoning stall.</p>
<p>An extra torture set, separate from the ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenTotal} hidden tests, gave ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.torture.pass} pass / ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.torture.fail} fail / ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.torture.timeout ?? 0} timeout for ${GLIMMER_VS_QWEN4_H2H.glimmer.model} (${GLIMMER_VS_QWEN4_H2H.glimmer.combined.torture.timeoutDetail ?? ''}), and ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.torture.pass} pass / ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.torture.fail} fail for ${GLIMMER_VS_QWEN4_H2H.qwen4.model} (${GLIMMER_VS_QWEN4_H2H.qwen4.combined.torture.detail ?? ''}).</p>

<h2>What failed</h2>
<p>${GLIMMER_VS_QWEN4_H2H.glimmer.model}:</p>
<ul>
  <li>${GLIMMER_VS_QWEN4_H2H.glimmer.defects[0]}</li>
  <li>${GLIMMER_VS_QWEN4_H2H.glimmer.defects[1]}</li>
</ul>
<p>${GLIMMER_VS_QWEN4_H2H.qwen4.model}:</p>
<ul>
  <li>${GLIMMER_VS_QWEN4_H2H.qwen4.defects[0]}</li>
  <li>${GLIMMER_VS_QWEN4_H2H.qwen4.defects[1]}</li>
  <li>${GLIMMER_VS_QWEN4_H2H.qwen4.defects[2]}</li>
  <li>${GLIMMER_VS_QWEN4_H2H.qwen4.defects[3]}</li>
  <li>${GLIMMER_VS_QWEN4_H2H.qwen4.defects[4]}</li>
</ul>
<p>Neither model passed everything. The ${GLIMMER_VS_QWEN4_H2H.glimmer.model} defects are performance and atomicity. The ${GLIMMER_VS_QWEN4_H2H.qwen4.model} defects are correctness in the SSI and DAG logic.</p>

<h2>Scope</h2>
<p>This was a ${GLIMMER_VS_QWEN4_H2H.runs} controlled run on ${GLIMMER_VS_QWEN4_H2H.measuredAtLabel}, two tasks, one card. The sampling, quantisation, and KV settings differ per model by design, because each used its author-recommended settings. Treat the result as a datapoint on these two tasks, not a general ranking. The ledger and benchmark method live on <a href="/proof/">/proof/</a>. The run data and harness are at <a href="${GLIMMER_VS_QWEN4_H2H.sourceUrl}">${GLIMMER_VS_QWEN4_H2H.sourceUrl}</a>.</p>
`,
  },
];

export function getNote(slug: string): Note | undefined {
  return NOTES.find((note) => note.slug === slug);
}

/* ------------------------------------------------------------------ *
 * Clusters
 *
 * Buyer-intent grouping, not internal taxonomy. Hubs live at
 * /notes/{cluster}/ and are indexable pages in their own right; posts stay
 * at /notes/{slug}/ so no URL churn and no redirect debt on a static host.
 * ------------------------------------------------------------------ */

export const CLUSTERS = [
  {
    slug: 'cost',
    title: 'LLM inference cost: what self-hosting costs',
    h1: 'What private inference actually costs',
    lede: 'Metered economics: what a self-hosted token costs against list price, where the break-even sits, and how KV cache hits decide the bill.',
    intro: [
      `Self-hosting wins when prompt traffic is large, stable and reuse-heavy. The measured anchor is the ${LEDGER.days}-day ledger ending ${LEDGER.windowEnd}: one RTX 3090 processed ${LEDGER.totalTokensDisplay} tokens, ${LEDGER.cacheHitPct}% of cache-eligible prompt tokens came from KV cache, and electricity ran $${LEDGER.electricityUsd.toFixed(2)} against a $${LEDGER.cloudCounterfactualUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} cloud-list equivalent. Below roughly 100M prompt tokens a month the API stays cheaper.`,
      `Every private-inference decision reduces to one fraction: dollars per million tokens. Cloud pricing hides the numerator behind cache-read discounts and TTL rules; self-hosting hides it behind GPU amortisation and electricity. The counterfactual bills the same workload at Claude Sonnet 5 list ($2.00/M uncached input, $0.20/M cache read, $2.50/M cache write, $10.00/M output).`,
      `The part most vendors leave out: of the ${LEDGER.totalTokensDisplay} tokens processed, ${LEDGER.completionTokensDisplay} were generated. The remaining ${((LEDGER.promptTokens / LEDGER.totalTokens) * 100).toFixed(0)}% is prompt traffic, and prompt traffic is exactly what an API charges full rate for. That split is the entire economic argument, and it only holds up if the split is published.`,
      'Where it stops being true: below roughly 100M prompt tokens a month, a managed API is cheaper once you price operations time. Self-hosting wins on volume and on prompt reuse.',
    ],
    queries: ['self hosted llm cost', 'llm cost per million tokens', 'self host llm break even'],
    service: { href: '/services/inference/', label: 'Scope a Private AI X-ray' },
  },
  {
    slug: 'hardware',
    title: 'Which GPU runs which LLM: measured numbers',
    h1: 'Which GPU runs which model, measured',
    lede: 'VRAM math, quantisation, context length and measured throughput per card, as run, with the config published and every figure dated.',
    intro: [
      `One 24 GB RTX 3090 runs ${CANONICAL_STACK.model} at ${CANONICAL_STACK.quant} in ${CANONICAL_STACK.vram}, decoding ${CANONICAL_STACK.throughput[0].tps} tok/s at ${CANONICAL_STACK.throughput[0].ctx} context with a ${CANONICAL_STACK.dailyContext}-token daily window, measured ${CANONICAL_STACK.measuredAtLabel}. Active parameters set decode speed and total parameters set VRAM. Every figure on this hub carries the card, context and date it was measured on.`,
      'Sparse mixture-of-experts breaks the intuition that model size predicts speed. A 35B model activating ~3B parameters per token decodes like a compact model and still needs every expert resident in memory.',
      'On one RTX 3090 the canonical stack runs Qwen4-35B-A3B at 4.6 bits per weight with an engram-q8_0 PLE sidecar: 21.21 GiB of 24 GiB used, 500,224-token daily context, TaskGate serialisation at N=1. The context ladder is 174.7 tok/s at 14K, 160.1 at 58K, 175.9 at 92K and 103.3 at 209K, with 3,185 tok/s prefill at 92K and 2.25s cached turn-1 TTFT.',
      'The drop at 209K comes from the KV cache failing to stay resident, so every new turn re-materialises state the earlier turns had cached. That single behaviour decides whether a 24 GB card is enough for one developer and hopeless for three.',
      'We publish what we ran: one 3090, measured end to end. Tiers above it are sized from the same weight, KV and runtime maths and labelled as sizing. If a number here was not run on hardware in this building, it does not claim to be.',
    ],
    queries: ['run 35b on 24gb', 'qwen3 30b rtx 3090 tokens per second', 'kv cache sizing'],
    service: { href: '/deployments/', label: 'See the deployment atlas' },
  },
  {
    slug: 'agents',
    title: 'Running coding agents on a local LLM',
    h1: 'Coding agents on local models',
    lede: 'What happens when Claude Code, Codex or OpenCode point at a local endpoint: which model survives a real repo, at what context, and where it breaks.',
    intro: [
      `Coding agents run on local models when the prefix stays cacheable and tool JSON stays valid. Over ${LEDGER.days} days of production traffic this bench logged ${LEDGER.toolCalls.toLocaleString('en-US')} tool calls at ${LEDGER.toolSuccessPct}% success with ${CANONICAL_STACK.toolJson} at 92K context and ${CANONICAL_STACK.multiNeedle.score} needle recall. That loop shape matters more than any benchmark score.`,
      'A coding agent is not a chat model with a file tool bolted on. It reads a repository, edits it, runs tests, reads the failures and edits again: dozens of tool calls per task, each one re-sending a prompt prefix that is almost identical to the last.',
      `That shape is why local inference works at all: the prefix is stable, so the cache hits.`,
      'The failure modes are specific and unglamorous. Prefix instability (anything that injects a timestamp or a shuffled file list near the top) collapses the cache hit rate and the bill with it. Context eviction under concurrency makes a two-developer card feel broken. A model that scores well on a single-file patch can still loop forever on a multi-file refactor.',
      'This cluster documents the loop as measured: which CLI registers against a local endpoint, what quantisation survives a real repository, and at what context the agent stops being useful.',
    ],
    queries: ['claude code local llm', 'self-hosted coding agent', 'local model for coding agent'],
    service: { href: '/services/hybrid/', label: 'Plan a hybrid rollout' },
  },
  {
    slug: 'sovereign',
    title: 'Air-gapped LLM coding agent: the architecture',
    h1: 'Air-gapped and regulated deployment',
    lede: 'Reference architectures, egress attestation and audit ledgers for teams that cannot send code or documents out of their own network boundary.',
    intro: [
      'An air-gapped coding agent is decided at build time and verified afterwards. Web and egress tools are removed from the binary, every tool call writes a hash-chained local record, and the buyer runs one command that proves both without trusting the seller. The architecture documented here is current as of December 2026.',
      'Three properties carry that claim. A policy flag can be flipped back while a removed tool stays out, which is why exclusion happens at build time. Hash chaining means tampering with one entry invalidates every entry after it. And the verification command runs on the buyer\'s own machine, so the evidence does not require trusting the seller.',
      'The rest is ordinary engineering that regulated buyers ask about first: which ports bind, whether the model weights are hashed, how SSO maps to seat limits, and what the runbook says when a node fails at 3am.',
      'This cluster stops short of implying that a sandbox is a certification. SOC 2, ISO 27001 and CMMC are audit opinions issued by auditors; a five-layer path sandbox and an audit ledger are engineering controls that make those audits cheaper. Conflating the two is how vendors get thrown out of procurement.',
    ],
    queries: ['air-gapped llm coding agent', 'air gapped ai coding assistant', 'sovereign ai deployment'],
    service: { href: '/services/sovereign/', label: 'Scope a sovereign pilot' },
  },
  {
    slug: 'engines',
    title: 'llama.cpp vs vLLM vs SGLang: choosing an engine',
    h1: 'Engines, sandboxes and how we measure',
    lede: 'Serving-engine choices, the sandbox that confines an agent, and the measurement method behind every number this site publishes.',
    intro: [
      'There is no best inference engine; concurrency, shared-prefix structure, quantisation format and hardware family decide. Measured on this bench as of December 2026: long shared prefixes decide multi-seat traffic, and a single card decides the workstation case. Every figure published here carries engine, card, context and date.',
      'SGLang with RadixAttention earns its place when many seats share long prefixes: the same repository, the same schema, the same document set. vLLM wins when the quantisation is FP8 or you need expert parallelism across cards. llama.cpp and llamAmpere win when the entire model must sit on a single consumer card with everything else paged carefully, which is the workstation case.',
      'The sandbox is the other half of the decision. Giving a model shell and filesystem access without structural guardrails produces an incident report. Five path layers, a lexical command scan, a pre-write syntax gate, loopback-only ports and egress blocking decide whether the thing can be left running.',
      'Every number in this cluster carries the engine, quantisation, card, context length and date it was measured at. Where a figure is machine-reported rather than independently reproduced, it says so.',
    ],
    queries: ['llama.cpp vs vllm', 'mcp server sandbox', 'vllm vs sglang'],
    service: { href: '/security/', label: 'Read the security model' },
  },
] as const;

export type ClusterSlug = (typeof CLUSTERS)[number]['slug'];

/** Which hub each existing post belongs to. */
export const CLUSTER_OF: Record<string, ClusterSlug> = {
  'one-gpu-ledger': 'cost',
  'castor-v2-architecture': 'engines',
  'inside-castor-sandbox': 'engines',
  'inference-engines-2026': 'engines',
  'cutting-enterprise-gpu-waste': 'cost',
  'peak-vs-average': 'cost',
  'prefix-caching-multiplier': 'hardware',
  'sparse-moe-memory-math': 'hardware',
  '24gb-sweet-spot': 'hardware',
  'contamination-free-repo-benchmarks': 'agents',
  'vendor-vs-independent': 'agents',
  'claude-code-local-model': 'agents',
  'self-hosting-break-even': 'cost',
  'air-gapped-reference-architecture': 'sovereign',
  'swe-rebench-hybrid-delegation': 'cost',
  'benchmarking-real-agent-workloads': 'engines',
  'glimmer-1-5-vs-qwen4-rtx-3090': 'agents',
};

export const clusterOf = (slug: string): ClusterSlug => CLUSTER_OF[slug] ?? 'engines';

export const clusterMeta = (slug: ClusterSlug) =>
  CLUSTERS.find((c) => c.slug === slug) ?? CLUSTERS[CLUSTERS.length - 1];

export const notesIn = (cluster: ClusterSlug) =>
  NOTES.filter((n) => clusterOf(n.slug) === cluster).sort((a, b) => (a.date < b.date ? 1 : -1));

/** Words per minute at 220 wpm, floored at 2. Replaces hand-written estimates. */
export const readingTime = (body: string) => {
  const words = body
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean).length;
  return `${Math.max(2, Math.round(words / 220))} min`;
};