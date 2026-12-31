import { SITE, LEDGER, V2_ENGINE_COHORT, CURRENT_BENCH, QWEN4_ARCHIVE_STACK, TOOL_DISTRIBUTION, SWE_REBENCH, GLIMMER_VS_QWEN4_H2H } from './site';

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
  /** True when rendered copy interpolates live ledger.json values. */
  ledgerDerived?: boolean;
  body: string;
}

/**
 * Engineering notes and deep dives on private LLM inference, security,
 * hardware sizing, and production telemetry.
 */
export const NOTES: Note[] = [
  {
    slug: 'castor-v2-architecture',
    title: `Castor v${SITE.version}: one wire contract, every inference backend`,
    category: 'Architecture',
    date: '2026-12-05',
    ledgerDerived: true,
    dateLabel: '5 December 2026',
    summary:
      'Three MCP tools, a ten-tool coworker, deterministic completion receipts, and one OpenAI wire contract for every engine.',
    reading: '8 min',
    body: `
<p>Castor v2 is the release line where the engine story and the agent story decoupled. The worker speaks a <strong>backend-agnostic OpenAI wire contract</strong> and points at whatever is on the other end.</p>

<h2>One OpenAI contract for every backend</h2>
<p>Glimmer Forge, llama.cpp, vLLM, SGLang, llamAmpere, or any OpenAI API: the agent side cannot tell them apart. Swapping engines is a config change, and every Deployment X-ray benchmarks candidates behind the same contract. The canonical v${SITE.version} stack is <strong>${CURRENT_BENCH.model} at ${CURRENT_BENCH.quant} on ${CURRENT_BENCH.engine}</strong>, holding a <strong>500,224-token (500K daily) context</strong>, TaskGate <code>N=1</code>, and <strong>21.21 GiB</strong> of VRAM (21,723 MiB, 2.79 GiB headroom) on one RTX 3090. The same weights were measured at a <strong>1,048,576-token</strong> specialty context on an internal benchmark rig — a non-client configuration, published for transparency.</p>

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

<h2>Delegation results</h2>
<p>On ${SWE_REBENCH.suite} (${SWE_REBENCH.harness}, ${SWE_REBENCH.subset}, seed ${SWE_REBENCH.seed}), Castor delegating to a cloud architect scored ${SWE_REBENCH.delegation.castorScore}/10, matching ${SWE_REBENCH.delegation.baseline} at ${SWE_REBENCH.delegation.baselineScore}/10, with ${SWE_REBENCH.delegation.cloudPromptTokens.reductionPct}% fewer cloud prompt tokens (${SWE_REBENCH.delegation.cloudPromptTokens.castor} vs ${SWE_REBENCH.delegation.cloudPromptTokens.baseline}) and ${SWE_REBENCH.delegation.cloudOutputTokens.reductionPct}% fewer cloud output tokens (${SWE_REBENCH.delegation.cloudOutputTokens.castor} vs ${SWE_REBENCH.delegation.cloudOutputTokens.baseline}). ${SWE_REBENCH.delegation.localSharePct}% of total prompt volume ran locally at a ${SWE_REBENCH.delegation.localPrefixCacheHitPct}% prefix-cache hit rate. Run alone on the local model, Castor scored ${SWE_REBENCH.local.castorScore}/10 against ${SWE_REBENCH.local.baseline} at ${SWE_REBENCH.local.baselineScore}/10, using ${SWE_REBENCH.local.localPromptTokens.reductionPct}% fewer local prompt tokens (${SWE_REBENCH.local.localPromptTokens.castor} vs ${SWE_REBENCH.local.localPromptTokens.baseline}).</p>

<h2>The ledger behind this release</h2>
<p>The ${LEDGER.days}-day telemetry ledger (${LEDGER.windowStart} → ${LEDGER.windowEnd}) records <strong>${fmt(LEDGER.turns)} turns</strong> across <strong>${fmt(LEDGER.sessions)} sessions</strong>, <strong>${fmt(LEDGER.toolCalls)} tool calls at ${LEDGER.toolSuccessPct}% success</strong>, and <strong>${LEDGER.totalTokensDisplay} tokens at ${LEDGER.cacheHitPct}% cache hit</strong>. Against a ${usd(LEDGER.cloudCounterfactualUsd)} Claude Sonnet 5 cloud counterfactual (same rates <code>castor stats</code> bills: $2.00 in / $0.20 cache read / $2.50 5-min cache write / $10.00 out), local power cost was <strong>${usd(LEDGER.electricityUsd)}</strong> on the conservative session-wall-clock basis, <strong>${usd(LEDGER.netSavingsUsd)} saved</strong>, ${LEDGER.netSavingsPct}% lower, ${LEDGER.localMultiple}× cheaper per token. Throughput on the current bench: <strong>${CURRENT_BENCH.throughput[0].tps} tok/s @ ${CURRENT_BENCH.throughput[0].ctx}</strong>, ${CURRENT_BENCH.throughput[1].tps} @ ${CURRENT_BENCH.throughput[1].ctx}, ${CURRENT_BENCH.throughput[2].tps} @ ${CURRENT_BENCH.throughput[2].ctx}, ${CURRENT_BENCH.throughput[3].tps} @ ${CURRENT_BENCH.throughput[3].ctx}, with <strong>${CURRENT_BENCH.prefill.tps.toLocaleString('en-US')} tok/s prefill @ ${CURRENT_BENCH.prefill.at}</strong>, a <strong>${CURRENT_BENCH.cachedPrefill.ttft} warm-cache turn-1 TTFT</strong>, <strong>${CURRENT_BENCH.multiNeedle.score} needle recall</strong>, and <strong>${CURRENT_BENCH.toolJson}</strong>.</p>

<p><a href="/proof/">Inspect the ledger and benchmark method →</a></p>
`,
  },
  {
    slug: 'cutting-enterprise-gpu-waste',
    title: 'Where 2x A100 clusters waste capacity',
    category: 'Economics',
    date: '2026-12-01',
    dateLabel: '1 December 2026',
    summary:
      'What a 15-20 seat team loses to uncached prompt re-prefill and oversized FP16 weights, and what changes when both are fixed.',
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

<h2>Where the savings come from</h2>
<p>Replacing legacy defaults with a tuned private stack (modern dense 27B-32B checkpoints or sparse MoE flash architectures in FP8/W4A16, RadixAttention or PagedAttention prefix caching, and continuous batching) removes the redundant prefill work and packs more concurrent seats onto fewer cards.</p>

<div class="table-wrap">
<table>
  <thead><tr><th>Deployment pattern</th><th>Default setup</th><th>Castor-tuned architecture</th><th>Spend impact</th></tr></thead>
  <tbody>
    <tr><td>15–20 seat SQL / agent team</td><td>Multi-GPU managed endpoint (~$40k/mo)</td><td>Single H100 80 GB or dual L40S with shared schema prefix cache</td><td>$3,500–$6,500/mo (75–90% lower)</td></tr>
    <tr><td>Dedicated 2× A100 80 GB node</td><td>Legacy 70B FP16 (~15–25 tok/s, tight KV)</td><td>Muse Glimmer 1.5 30B on Glimmer Forge, Qwen4-35B-A3B on llamAmpere, or gpt-oss-120b MXFP4 + prefix caching</td><td>3–5× higher concurrent seat capacity</td></tr>
    <tr><td>Mixed complexity coding team</td><td>100% frontier cloud APIs</td><td>Cloud frontier planner + local/VPC execution loop</td><td>85%+ offloaded from frontier billing</td></tr>
  </tbody>
</table>
</div>

<h2>Proving savings before production</h2>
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
    slug: '24gb-sweet-spot',
    title: 'Qwen4-35B-A3B on one 24 GB card: 21.21 GiB, 174 tok/s',
    category: 'Architecture',
    date: '2026-12-04',
    dateLabel: '4 December 2026',
    summary:
      'A 35B sparse MoE at 4.6bpw fits a 500,224-token window in 21.21 GiB on one 24 GB RTX 3090. The full VRAM bill, line by line.',
    reading: '6 min',
    body: `
<p><strong>A 35B sparse mixture-of-experts model runs on a single 24 GB card with a 500,224-token window and 2.79 GiB left over. Decode holds ${QWEN4_ARCHIVE_STACK.throughput[0].tps} tok/s at 14K context and ${QWEN4_ARCHIVE_STACK.throughput[3].tps} tok/s at 209K. The trick is choosing a model whose shape fits the card.</strong></p>

<h2>Sparse activation and VRAM</h2>
<p>A dense 35B model at 4.6 bits per weight needs roughly 20 GiB just for weights, and then you have nothing left for the KV cache. A sparse MoE of the same total size activates about 3B parameters per token, so it decodes like a 3B model, but every expert still has to be resident.</p>
<p>That gives two independent numbers. Active parameters set speed. Total parameters set VRAM. Confusing them is why people conclude that a "35B" model cannot fit on 24 GB. It fits, as long as you measure the total weight footprint instead of the active slice.</p>

<h2>The VRAM bill</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Component</th><th>GiB</th><th>What it is</th></tr></thead>
  <tbody>
    <tr><td>Model weights</td><td>18.20</td><td>${QWEN4_ARCHIVE_STACK.model} at ${QWEN4_ARCHIVE_STACK.quant}</td></tr>
    <tr><td>KV cache and context</td><td>2.26</td><td>Hybrid attention with host paging for cold KV</td></tr>
    <tr><td>Runtime</td><td>0.75</td><td>Engine, CUDA context, buffers</td></tr>
    <tr><td><strong>Used</strong></td><td><strong>${QWEN4_ARCHIVE_STACK.vram}</strong></td><td>${QWEN4_ARCHIVE_STACK.vramDetail}</td></tr>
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
    <tr><td>14K</td><td>${QWEN4_ARCHIVE_STACK.throughput[0].tps} tok/s</td><td>n/a</td><td>Everything cached, nothing evicted</td></tr>
    <tr><td>58K</td><td>${QWEN4_ARCHIVE_STACK.throughput[1].tps} tok/s</td><td>n/a</td><td>Still fully resident</td></tr>
    <tr><td>92K</td><td>${QWEN4_ARCHIVE_STACK.throughput[2].tps} tok/s</td><td>${QWEN4_ARCHIVE_STACK.prefill.tps.toLocaleString('en-US')} tok/s</td><td>Warm-cache turn-1 TTFT ${QWEN4_ARCHIVE_STACK.cachedPrefill.ttft}</td></tr>
    <tr><td>209K</td><td>${QWEN4_ARCHIVE_STACK.throughput[3].tps} tok/s</td><td>n/a</td><td>Cold KV pages fetched from host memory</td></tr>
  </tbody>
</table>
</div>
<p>The dip at 58K and the recovery at 92K reflect different prompt shapes hitting different cache states. The meaningful drop is 209K, where decode falls about 40% because part of the KV state is no longer in VRAM.</p>

<h2>Limits of a 24 GB card</h2>
<p><strong>Two developers at once.</strong> TaskGate runs N=1. A second concurrent session evicts the first one's KV state and both cache hit rates collapse. 48 GB is where two becomes viable, and that is an arithmetic limit, not a tuning problem.</p>
<p><strong>Full precision on a 35B model.</strong> Weights alone exceed the card. Nothing recovers that.</p>
<p><strong>Sustained 200K+ context with high cache residency.</strong> It works, and it is slower. If every turn genuinely needs 200K of live context, the card is the bottleneck.</p>

<h2>Upgrade triggers</h2>
<p>The trigger is usually the second person, or the first workload that needs a file set larger than one repository. At that point the comparison is 48 GB for two to six seats or 80 GB for a team, and the break-even arithmetic in our cost cluster applies.</p>
<p>Until then, one 3090 is enough, and the question that matters is how much of the prompt you can keep stable.</p>

<h2>Method</h2>
<p>All figures are measured on one RTX 3090 running ${QWEN4_ARCHIVE_STACK.engine} on native Windows with ${QWEN4_ARCHIVE_STACK.profiles}. Throughput is decode tokens per second at the stated context after warm-up, prefilling from a cached prefix. VRAM figures are engine-reported at runtime rather than estimated from parameter counts.</p>
<p>The controlled bench behind these numbers was run on ${QWEN4_ARCHIVE_STACK.measuredAtLabel} against ${QWEN4_ARCHIVE_STACK.engineBuild}. Production traffic from the ledger is a separate dataset and is dated separately. When the engine moves, both get re-run and the dates move with them.</p>

  `,
  },
  {
    slug: 'one-gpu-ledger',
    title: `${LEDGER.days} days on one GPU: what ${LEDGER.totalTokensDisplay} tokens actually cost`,
    category: 'Economics',
    date: '2026-12-14',
    ledgerDerived: true,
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
    <tr><th>Models</th><td>Qwen4-35B-A3B (Sep–Dec) → Muse Glimmer 1.5 30B (23 Dec onward)</td></tr>
    <tr><th>Engines</th><td>llamAmpere, Seppia, llama.cpp (glimmer-turbo-win), Glimmer Forge</td></tr>
    <tr><th>Context</th><td>500,224 (Qwen4 era) → 1,048,576 (current bench)</td></tr>
    <tr><th>VRAM</th><td>21.21 GiB (Qwen4 era) → 22.2 GiB (current bench)</td></tr>
    <tr><th>Concurrency</th><td>TaskGate serialised (Qwen4 era) → 8 KV slots (Forge P1)</td></tr>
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
<p>Neither figure is single-stream steady state. Measured decode on the current bench is ${CURRENT_BENCH.throughput[0].tps} tok/s at ${CURRENT_BENCH.throughput[0].ctx} context, ${CURRENT_BENCH.throughput[2].tps} at ${CURRENT_BENCH.throughput[2].ctx} and ${CURRENT_BENCH.throughput[3].tps} at ${CURRENT_BENCH.throughput[3].ctx}. The ledger number runs higher because it weights short, cache-warm turns, which is what production looks like.</p>

<h2>Limits of this result</h2>
<p>Three conditions carry the result, and each one is easy to break.</p>
<p><strong>One developer on this ledger.</strong> Concurrent sessions on a 24 GB card evict each other's KV state and cache hits collapse; the 48 GB and 80 GB tiers cover teams.</p>
<p><strong>A prompt-heavy workload.</strong> ${((LEDGER.completionTokens / LEDGER.totalTokens) * 100).toFixed(1)}% of this traffic was prompt. A workload that generates long documents inverts the ratio and the local advantage shrinks.</p>
<p><strong>A quantisation you have accepted.</strong> Fewer bits buy the VRAM headroom for long context. Work that needs full precision needs a bigger card.</p>
<p>The cloud figure is a counterfactual, not an invoice. It prices this exact token mix at published list rates with a 5-minute cache TTL. A buyer on committed-use pricing will see a smaller gap, and that is the first question worth asking before commissioning a benchmark.</p>

<h2>Method</h2>
<p>Every number above comes from <code>castor stats</code> reading the local telemetry ledger. The same telemetry backs the <a href="/proof/">ledger on the proof page</a> and <code>/ledger.json</code>.</p>
<p>Cloud rates mirror the Sonnet 5 list with a 5-minute cache TTL: $2.00/M uncached input, $0.20/M cache read, $2.50/M expired-TTL write, $10.00/M output. Electricity is session wall clock at 250 W and $0.18/kWh, never the lower active-GPU bound.</p>
<p>Reproduce it: <code>npx -y mcp-castor install</code>, run a session, then <code>castor stats --verify</code>.</p>
`,
  },
  {
    slug: 'claude-code-local-model',
    title: 'Claude Code on a local model: the config that survives',
    category: 'Inference',
    date: '2026-12-14',
    ledgerDerived: true,
    dateLabel: '14 December 2026',
    summary: 'Claude Code registers against a local endpoint in one command. The model behind it needs valid tool JSON and a 90K horizon.',
    reading: '8 min',
    body: `
<p>Measured 14 December 2026 on Qwen4-35B-A3B with llamAmpere. That was the current bench before the Muse Glimmer 1.5 / Glimmer Forge switch; the configuration and numbers are kept as the dated record.</p>
<p><strong>Claude Code can run its file, shell, search and test loop entirely on your own GPU. One command registers it: <code>npx -y mcp-castor install</code>. What decides whether the loop is usable is the model's ability to emit valid tool JSON at 90K context, and whether your prompt keeps the prefix cacheable.</strong></p>

<h2>Agent requirements</h2>
<p>Four properties, in order of how quickly they break a session:</p>
<div class="table-wrap">
<table>
  <thead><tr><th>Property</th><th>Why it kills the loop</th><th>Measured on this stack</th></tr></thead>
  <tbody>
    <tr><td>Valid tool JSON</td><td>One malformed call and the harness stalls or retries blindly</td><td>${QWEN4_ARCHIVE_STACK.toolJson} at 92K</td></tr>
    <tr><td>Context horizon</td><td>A repo map plus tool output exceeds a small window mid-task</td><td>${QWEN4_ARCHIVE_STACK.dailyContext} tokens daily</td></tr>
    <tr><td>Stable prefix</td><td>Cache misses re-bill the whole repository on every turn</td><td>${LEDGER.cacheHitPct}% cumulative cache hit</td></tr>
    <tr><td>Latency floor</td><td>Under ~40 tok/s the agent feels stalled between tool calls</td><td>${QWEN4_ARCHIVE_STACK.throughput[0].tps} tok/s at 14K</td></tr>
  </tbody>
</table>
</div>

<h2>The stack</h2>
<div class="table-wrap">
<table>
  <tbody>
    <tr><th>Card</th><td>1x RTX 3090 24 GB</td></tr>
    <tr><th>Model</th><td>${QWEN4_ARCHIVE_STACK.model}, ${QWEN4_ARCHIVE_STACK.quant}</td></tr>
    <tr><th>Engine</th><td>${QWEN4_ARCHIVE_STACK.engine} with ${QWEN4_ARCHIVE_STACK.profiles}</td></tr>
    <tr><th>VRAM</th><td>${QWEN4_ARCHIVE_STACK.vram} (${QWEN4_ARCHIVE_STACK.vramDetail})</td></tr>
    <tr><th>Concurrency</th><td>${QWEN4_ARCHIVE_STACK.gate}</td></tr>
    <tr><th>Specialty</th><td>${QWEN4_ARCHIVE_STACK.specialtyContext}</td></tr>
  </tbody>
</table>
</div>

<h2>Registration</h2>
<pre><code>npx -y mcp-castor install</code></pre>
<p>The installer writes the MCP entry and points the worker at your endpoint. Any OpenAI-compatible server works: Glimmer Forge, llama.cpp, vLLM, SGLang. The worker speaks one wire contract and does not care which engine answers.</p>
<p>What changes the moment the loop runs locally: nothing in the agent's behaviour, and everything in the bill. Tool calls stop being billed per token. Over ${LEDGER.days} days the bench logged ${LEDGER.toolCalls.toLocaleString('en-US')} tool calls at ${LEDGER.toolSuccessPct}% success on this configuration.</p>

<h2>Context horizon and tool JSON</h2>
<p>A coding turn is not a question. It is a system prompt, a tool schema, a repository map, the last few diffs and a test failure, stacked. That stack crosses 40K tokens before the model has said anything. On a 32K window the harness starts truncating and the agent forgets the file it edited two turns ago.</p>
<p>At ${QWEN4_ARCHIVE_STACK.dailyContext} tokens the stack stays intact. Recall is the only test that counts: ${QWEN4_ARCHIVE_STACK.multiNeedle.score} needle recall at 92K means a fact planted deep in the prompt is still retrieved when the turn arrives. That is the difference between an agent that finishes a refactor and one that repeats itself until you kill it.</p>

<h2>Throughput across the turn</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Context</th><th>Decode</th><th>What it feels like</th></tr></thead>
  <tbody>
    <tr><td>14K</td><td>${QWEN4_ARCHIVE_STACK.throughput[0].tps} tok/s</td><td>Immediate</td></tr>
    <tr><td>58K</td><td>${QWEN4_ARCHIVE_STACK.throughput[1].tps} tok/s</td><td>Immediate</td></tr>
    <tr><td>92K</td><td>${QWEN4_ARCHIVE_STACK.throughput[2].tps} tok/s</td><td>Still faster than reading the diff</td></tr>
    <tr><td>209K</td><td>${QWEN4_ARCHIVE_STACK.throughput[3].tps} tok/s</td><td>Usable, and where KV eviction starts to show</td></tr>
  </tbody>
</table>
</div>
<p>Prefill is what the agent feels first, because every tool call ends with a new block appended to a long prompt. On this stack prefill runs ${QWEN4_ARCHIVE_STACK.prefill.tps.toLocaleString('en-US')} tok/s at ${QWEN4_ARCHIVE_STACK.prefill.at}, and a warm-cache turn-1 lands at ${QWEN4_ARCHIVE_STACK.cachedPrefill.ttft}.</p>

<h2>Failure modes</h2>
<p><strong>Refactors that span a whole module.</strong> The agent will still call tools correctly and still recall facts, but it will propose edits that conflict with each other across files. That is a planning limit rather than a serving limit, and it is the reason hybrid mode exists: keep the architect in the cloud, run the hands locally.</p>
<p><strong>Two developers on one card.</strong> TaskGate serialises at N=1. A second concurrent session evicts KV state and the first developer's cache hit rate collapses. One person per 24 GB card is the rule; 48 GB is where two becomes viable.</p>
<p><strong>Prompts that inject noise at the top.</strong> A timestamp in the system prompt, a shuffled file list, a fresh session id: any of them turns a 96% cache hit into a 0% one and multiplies the cost of every turn.</p>
<p><strong>Work that needs full precision.</strong> 4.6 bits is what fits a 500K window in 21 GiB. If the task needs more, it needs a bigger card.</p>

<h2>Method</h2>
<p>Tool-JSON validity, needle recall and prefill figures come from the bench harness; turn counts and cache behaviour come from <code>castor stats</code> over the local telemetry ledger. Both cover the measurement window dated above.</p>
<p>The agent used for the ledger window is Claude Code against a local endpoint with TaskGate N=1, 24 GB VRAM and a ${QWEN4_ARCHIVE_STACK.dailyContext}-token window. The same registration works for Cursor, Codex and OpenCode over standard MCP config.</p>
`,
  },
  {
    slug: 'self-hosting-break-even',
    title: 'The token volume where self-hosting beats the API',
    category: 'Economics',
    date: '2026-12-14',
    ledgerDerived: true,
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

<h2>Costs outside electricity</h2>
<p><strong>Capital is not free.</strong> The 3090 line assumes you already own a workstation. If the card is bought for this purpose, add its full price and the CPU, RAM and PSU that feed it. A 24 GB build is closer to $3,500 than to the card's own price.</p>
<p><strong>300 hours is generous.</strong> At 150 hours a month the energy term halves but the capex term does not, so the break-even barely moves. Amortisation is the dominant line at every tier, which is why utilisation rarely rescues a bad purchase.</p>
<p><strong>Ops time is the cost nobody enters.</strong> Two hours a month at $75/h is $150, more than the electricity by an order of magnitude. Charge nothing for your time and the 3090 break-even falls to about 300M tokens, which is the figure most blog posts quote.</p>

<h2>Where the curve bends</h2>
<p>The break-even is a straight line against volume only while the workload stays single-stream. Add a second developer and the 3090 does not double its throughput; it evicts KV state and cache hits collapse. That is the real upgrade trigger, and it arrives long before the token bill does: at N=1 the card saturates at what one person can type.</p>
<p>For a team, compare whether the API bill for two to twenty seats exceeds roughly $660 a month including your ops time. Above that, a 48 GB node wins on cost and on latency.</p>

<h2>When the API is cheaper</h2>
<p>Under ~100M tokens a month, on intermittent work, or when the workload changes model requirements every quarter, a managed API is cheaper and better. The economics favour self-hosting on volume and on prompt reuse.</p>

<h2>Method</h2>
<p>Cloud rates come from <code>castor stats</code> using the Sonnet 5 list with a 5-minute cache TTL. Capex, session hours, power draw and ops rate are stated assumptions rather than measurements: change them and the table changes with them.</p>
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
    <tr><td>Serving</td><td>Glimmer Forge / llama.cpp / vLLM / SGLang on local GPUs</td><td>Telemetry, usage reporting, licence callbacks</td></tr>
    <tr><td>Agent</td><td>MCP runtime plus a local harness</td><td>Web search, browser, URL fetch tools</td></tr>
    <tr><td>Tools</td><td>File, shell, test, local search</td><td>Package installs, git push, DNS resolution</td></tr>
    <tr><td>Audit</td><td>Hash-chained local ledger</td><td>Any sync of that ledger off-host</td></tr>
  </tbody>
</table>
</div>
<p>The distinction that matters is <em>removed at build</em> versus <em>disabled by policy</em>. A policy flag is one config edit away from being wrong. A binary that does not contain the egress code cannot be re-enabled by a tired engineer at 2am.</p>

<h2>The agent is the hard part</h2>
<p>The model is easy to box. The agent is not, because its whole job is to execute things. A coding agent that cannot run <code>pytest</code> is a chatbot; one that can run <code>pytest</code> can also run <code>curl</code> unless something structural stops it.</p>
<p>The sandbox answers that with independent layers: path resolution confined to the workspace root, a lexical scan of every shell command against an allow policy, a pre-write syntax check so a malformed edit cannot corrupt a repo mid-session, loopback-only port binding, and egress blocking at the process level. Each layer catches what the one before it misses, so a single mistake stays contained.</p>

<h2>The audit ledger</h2>
<p>Every tool call writes a structured record: timestamp, tool, arguments hash, exit status, bytes touched. Records are chained by hash, so altering entry <em>n</em> invalidates every entry after it.</p>
<pre><code>castor stats --verify</code></pre>
<p>That command walks the chain and reports the first break, or confirms there is none. It runs on the buyer's machine against the buyer's ledger, which is the point: the evidence does not require trusting the vendor.</p>

<h2>Procurement questions</h2>
<p>In order, from the teams that buy this: which ports bind and to what address; whether weights are hashed and where the hashes live; how SSO maps to seat limits when the IdP is also air-gapped; what happens to a session when a node dies mid-task; and who can read the audit ledger.</p>
<p>The answers that survive review are boring. Ports bind to loopback. Weight hashes live in a signed manifest next to the weights. SSO maps through a local IdP assertion with seat count enforced by the serving layer instead of the UI. A dead node loses the in-flight turn and nothing else, because sessions are stateless beyond the ledger. The audit ledger is readable by the security team and writable by nothing human.</p>

<h2>Certification and updates</h2>
<p>SOC 2, ISO 27001 and CMMC are audit opinions issued by auditors against controls; a five-layer path sandbox and a hash-chained ledger are engineering controls that make those audits shorter and cheaper. Teams that need the certificate still need the auditor, and they start from an architecture that already satisfies the controls.</p>
<p>Air-gapped deployments still receive model updates on transferred media: a versioned drop, a hash check and a rollback plan.</p>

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

<h2>How the delegation split works</h2>
<p>The local model runs the loop: reading files, editing code, executing shell commands, running tests. The cloud endpoint sees only the planning questions that need frontier reasoning. In this run ${SWE_REBENCH.delegation.localSharePct}% of total prompt volume (${SWE_REBENCH.delegation.localPromptVolume} local prompt tokens) stayed on the workstation at a ${SWE_REBENCH.delegation.localPrefixCacheHitPct}% prefix-cache hit rate. The cloud side received ${SWE_REBENCH.delegation.cloudPromptTokens.castor} prompt tokens and returned ${SWE_REBENCH.delegation.cloudOutputTokens.castor} output tokens across the whole 10-task run.</p>
<p>The split is a routing decision, not a quality trade. Planning questions go up because they benefit from the strongest available reasoning. Execution stays local because it is high-volume, cache-friendly work that a frontier API bills at prompt rates for tokens the workstation already has resident.</p>

<h2>What the SWE-rebench run measured</h2>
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

<h2>Limits of a 10-task subset</h2>
<p>Ten tasks with a fixed seed is a reproducibility instrument: it proves the delegation path works end to end, that the token economics hold on a fixed harness, and that anyone can rerun the identical subset and get the identical arms. Nine of ten on this subset means nine tasks passed.</p>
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
    ledgerDerived: true,
    dateLabel: '17 December 2026',
    summary:
      'Synthetic single-prompt benchmarks miss the workload. Measure multi-turn prefix reuse, tool-turn length, and concurrency percentiles before sizing GPUs.',
    reading: '5 min',
    body: `
<p><strong>The workload to benchmark is a session, not a prompt. Over ${LEDGER.days} days this bench logged ${fmt(LEDGER.turns)} turns and ${fmt(LEDGER.toolCalls)} tool calls at ${LEDGER.toolSuccessPct}% success, with ${LEDGER.cacheHitPct}% of cache-eligible prompt tokens answered from KV cache and bash running ${TOOL_BASH_SHARE}% of calls. Hardware sized for that shape behaves differently from hardware sized for leaderboard prompts.</strong></p>

<h2>Cold prefill and time to first token</h2>
<p>A single-shot benchmark measures cold prefill of a fresh prompt, and reports that number as the latency users will see. Production agent turns resend a prefix that is nearly identical to the previous turn. In this ledger ${LEDGER.cacheHitPct}% of cache-eligible prompt tokens were cache reads: ${LEDGER.cachedTokensDisplay} of ${(LEDGER.cacheEligibleTokens / 1e9).toFixed(2)}B.</p>
<p>The number that matters is the warm-cache, multi-turn one. On the current bench a warm-cache turn-1 lands at ${CURRENT_BENCH.cachedPrefill.ttft}, with prefill at ${CURRENT_BENCH.prefill.tps.toLocaleString('en-US')} tok/s at ${CURRENT_BENCH.prefill.at} for the genuinely cold case. Measure both. Size for the warm case, and treat cold prefill as the failure mode you are protecting against, not the workload you are optimizing.</p>

<h2>Tool-call turns vs code generation</h2>
<p>No, and the mix decides what to buy. Agent traffic alternates long prompts with short structured tool calls, results, and the next call. The ledger split is ${LEDGER.promptTokensDisplay} prompt tokens against ${LEDGER.completionTokensDisplay} generated, and ${LEDGER.reasoningSharePct}% of that generation was reasoning before the answer. Tool mix matters too: bash ran ${TOOL_BASH_SHARE}% of calls, file reads and code search ${TOOL_READ_SHARE}%, and edits ${toolShare('edit_file')}%.</p>
<p>A decode-throughput benchmark measures only the smallest slice of that shape. Most of the time in an agent session is spent ingesting prefix, not generating tokens, which is why prefix-caching behaviour belongs in the same benchmark run as raw decode.</p>

<h2>Single-stream decode vs multi-user latency</h2>
<p>No. A single-stream number describes one slot at one moment. Sizing needs decode and time-to-first-token at concurrency (C=1, 4, 16), plus how KV residency behaves as slots fill. The workstation this ledger runs on serialises turns with TaskGate N=1 for determinism; the second concurrent session is the step change that moves a deployment from a 24 GB card to 48 GB, and no single-stream figure predicts that. Report percentiles (p50/p95), never peak.</p>

<h2>Sizing from turn-length and concurrency percentiles</h2>
<p>Measure four distributions on your own traffic: prompt tokens per turn, completion tokens per turn, cache-hit rate on cache-eligible prompts, and concurrent sessions at peak. Then map them to hardware: VRAM must hold weights plus KV for peak context at peak concurrency, prefill throughput must clear the warm-turn TTFT budget, and decode must clear the per-seat latency floor. The <a href="/calculator/">calculator</a> takes your token mix; the <a href="/services/inference/">deployment X-ray</a> measures it on your hardware and hands back the launch config.</p>

<h2>Checklist before buying GPUs</h2>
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
<p>Every figure above comes from the same ${LEDGER.days}-day production ledger that backs the rest of this site; the method is published on <a href="/proof/">/proof/</a>, and the prefix-cache mechanics behind the reuse numbers are in <a href="/notes/one-gpu-ledger/">why KV cache, not model size, decides your token bill</a>.</p>
`,
  },
  {
    slug: 'glimmer-1-5-vs-qwen4-rtx-3090',
    title: `Muse Glimmer 1.5 30B vs Qwen4 on RTX 3090: 49/49 vs 46/49`,
    category: 'Benchmarks',
    date: '2026-12-20',
    dateLabel: '20 December 2026',
    summary: `${GLIMMER_VS_QWEN4_H2H.glimmer.model} passed ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenTotal} hidden tests in ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.seconds}s. ${GLIMMER_VS_QWEN4_H2H.qwen4.model} passed ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenTotal} in ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.seconds}s. One controlled run (${GLIMMER_VS_QWEN4_H2H.runs}) on ${GLIMMER_VS_QWEN4_H2H.gpu}, inside Castor.`,
    reading: '2 min',
    body: `
<p><strong>${GLIMMER_VS_QWEN4_H2H.glimmer.model} passed ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenTotal} hidden tests (${GLIMMER_VS_QWEN4_H2H.glimmer.combined.hiddenPct}%) in ${GLIMMER_VS_QWEN4_H2H.glimmer.combined.seconds}s, and ${GLIMMER_VS_QWEN4_H2H.qwen4.model} passed ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPassed}/${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenTotal} (${GLIMMER_VS_QWEN4_H2H.qwen4.combined.hiddenPct}%) in ${GLIMMER_VS_QWEN4_H2H.qwen4.combined.seconds}s. Both ran inside Castor on a single ${GLIMMER_VS_QWEN4_H2H.gpu}. The run below records what each model got wrong.</strong></p>

<h2>Setup</h2>
<p>One ${GLIMMER_VS_QWEN4_H2H.gpu} at a ${GLIMMER_VS_QWEN4_H2H.powerCapWatts} W cap, ${GLIMMER_VS_QWEN4_H2H.os}, Castor v${GLIMMER_VS_QWEN4_H2H.castorVersion} with <code>reasoning_effort: "${GLIMMER_VS_QWEN4_H2H.reasoningEffort}"</code>. The harness used a ${GLIMMER_VS_QWEN4_H2H.isolation}. Sampling was ${GLIMMER_VS_QWEN4_H2H.samplingNote}. The Qwen4 run used ${GLIMMER_VS_QWEN4_H2H.qwen4.engine} ${GLIMMER_VS_QWEN4_H2H.qwen4.engineVersion}; the production ledger records its own engine and model per session in <code>/ledger.json</code>.</p>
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
<p>This was a ${GLIMMER_VS_QWEN4_H2H.runs} controlled run on ${GLIMMER_VS_QWEN4_H2H.measuredAtLabel}, two tasks, one card. Sampling, quantisation and KV settings differ per model because each used its author-recommended settings. The ledger and benchmark method live on <a href="/proof/">/proof/</a>. The run data and harness are at <a href="${GLIMMER_VS_QWEN4_H2H.sourceUrl}">${GLIMMER_VS_QWEN4_H2H.sourceUrl}</a>.</p>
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
      `The part most vendors leave out: of the ${LEDGER.totalTokensDisplay} tokens processed, ${LEDGER.completionTokensDisplay} were generated. The remaining ${((LEDGER.promptTokens / LEDGER.totalTokens) * 100).toFixed(0)}% is prompt traffic, and API pricing charges full rate for that traffic. That split is the economic argument, and it only holds up if the split is published.`,
      'Where it stops being true: below roughly 100M prompt tokens a month, a managed API is cheaper once you price operations time. Self-hosting wins on volume and on prompt reuse.',
    ],
    queries: ['self hosted llm cost', 'llm cost per million tokens', 'self host llm break even'],
    service: { href: '/services/inference/', label: 'Scope a Private AI X-ray' },
  },
  {
    slug: 'sovereign',
    title: 'Architecture, sandboxing and local agents',
    h1: 'Architecture, sandboxing and local coding agents',
    lede: 'Engine internals, sandbox controls, local coding agents and air-gapped deployment patterns we run on the bench.',
    intro: [
      'Local coding agents work when the engine keeps a stable prompt prefix cached, tool calls stay valid, and the sandbox enforces the boundary without slowing the edit loop. This cluster collects the architecture and security notes behind Castor and the Glimmer engines.',
      'The air-gapped reference architecture covers build-time tool removal, a local orchestrator, a hash-chained audit ledger and an egress check the buyer runs on their own machine. The sandbox note covers path resolution, shell scanning, dead-man timeouts and pre-write syntax validation.',
      'The Castor architecture note documents the wire contract, MCP tools, task queue and completion receipts. The Claude Code note covers client registration and the config that survives real repositories.',
    ],
    queries: ['air-gapped llm coding agent', 'mcp server sandbox', 'local coding agent architecture'],
    service: { href: '/security/', label: 'Read the security model' },
  },
] as const;

export type ClusterSlug = (typeof CLUSTERS)[number]['slug'];

/** Which hub each post belongs to. */
export const CLUSTER_OF: Record<string, ClusterSlug> = {
  'one-gpu-ledger': 'cost',
  'cutting-enterprise-gpu-waste': 'cost',
  'self-hosting-break-even': 'cost',
  'swe-rebench-hybrid-delegation': 'cost',
  'benchmarking-real-agent-workloads': 'cost',
  '24gb-sweet-spot': 'cost',
  'glimmer-1-5-vs-qwen4-rtx-3090': 'cost',
  'air-gapped-reference-architecture': 'sovereign',
  'inside-castor-sandbox': 'sovereign',
  'claude-code-local-model': 'sovereign',
  'castor-v2-architecture': 'sovereign',
};

export const clusterOf = (slug: string): ClusterSlug => CLUSTER_OF[slug] ?? 'sovereign';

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