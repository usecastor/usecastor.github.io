export type NoteCategory = 'Economics' | 'Security' | 'Architecture' | 'Inference' | 'Benchmarks';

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
    slug: 'cutting-enterprise-gpu-waste',
    title: 'Why 2x A100 clusters and $40k/mo managed endpoints waste most of their capacity',
    category: 'Economics',
    date: '2026-12-01',
    dateLabel: '1 December 2026',
    summary:
      'Default enterprise LLM deployments leave 40 to 60% of GPU bandwidth idle. Practical field math on cutting cluster spend by 75 to 90% without sacrificing accuracy.',
    reading: '7 min',
    featured: true,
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
<p>Replacing legacy defaults with a tuned private stack — modern dense 27B–32B checkpoints or sparse MoE flash architectures in FP8/W4A16, RadixAttention or PagedAttention prefix caching, and continuous batching — removes the redundant prefill work and packs more concurrent seats onto fewer cards.</p>

<table>
  <thead><tr><th>Deployment pattern</th><th>Default setup</th><th>Castor-tuned architecture</th><th>Typical spend impact</th></tr></thead>
  <tbody>
    <tr><td>15–20 seat SQL / agent team</td><td>Multi-GPU managed endpoint (~$40k/mo)</td><td>Single H100 80 GB or dual L40S with shared schema prefix cache</td><td>$3,500–$6,500/mo (75–90% lower)</td></tr>
    <tr><td>Dedicated 2× A100 80 GB node</td><td>Legacy 70B FP16 (~15–25 tok/s, tight KV)</td><td>Qwen3.8-27B FP8 or gpt-oss-120b MXFP4 + prefix caching</td><td>3–5× higher concurrent seat capacity</td></tr>
    <tr><td>Mixed complexity coding team</td><td>100% frontier cloud APIs</td><td>Cloud frontier planner + local/VPC execution loop</td><td>85%+ offloaded from frontier billing</td></tr>
  </tbody>
</table>

<h2>How we prove the savings before production</h2>
<p>We never promise a fixed dollar target before measuring your actual load. A 5-day Deployment X-ray replays a sanitized slice of your prompts across three tuned candidates and measures p50/p95 latency, tokens per second under your concurrency, and accuracy on a 30-task evaluation slice before anything changes in production.</p>

<p><a href="/services/inference/">Explore the 5-day Deployment X-ray →</a></p>
`,
  },
  {
    slug: 'inside-castor-sandbox',
    title: 'Inside Castor’s zero-trust sandbox: 5 path layers, Landlock, and a 27-language AST gate',
    category: 'Security',
    date: '2026-11-30',
    dateLabel: '30 November 2026',
    summary:
      'Giving an autonomous coding model shell and filesystem tools requires structural guardrails before the process runs, not prompt-level politeness.',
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
    title: 'Inside 88 days and 3.30B tokens: why KV prefix caching is the real multiplier',
    category: 'Architecture',
    date: '2026-11-29',
    dateLabel: '29 November 2026',
    summary:
      'Across 58,045 real coding turns, 93.9% of eligible prompt tokens hit the KV cache. Here is how prompt stability determines both local throughput and cloud bills.',
    reading: '7 min',
    body: `
<p>When teams evaluate local LLM serving, they almost always benchmark raw decode tokens per second on a short 500-token prompt. In real coding and analyst agents, raw decode accounts for less than half of perceived waiting time. The hidden bottleneck is repeated prefill.</p>

<h2>What 58,045 agent turns look like</h2>
<p>Across our 88-day telemetry ledger (4 September to 1 December 2026), a single RTX 3090 workstation processed <strong>3.30 billion tokens</strong> across <strong>58,045 turns</strong> and <strong>79,683 tool calls</strong>. Notice the tool breakdown:</p>
<ul>
  <li><strong>43%</strong> of all actions were shell runs (builds, compilers, test gates, git status checks).</li>
  <li><strong>33%</strong> were file reads and targeted code searches.</li>
  <li><strong>82.2%</strong> of output tokens went to explicit model reasoning before emitting final patches or answers.</li>
</ul>
<p>Every tool call appends a short result to a shared multi-turn prompt whose base — system prompt, tool schemas, project map, and opened files — remains byte-identical turn after turn. Out of 3.19 billion prompt tokens, <strong>2.97 billion (93.9% of cache-eligible tokens)</strong> were served directly as engine-reported KV cache hits, yielding an effective ingestion rate of <strong>12,800 tok/s</strong>.</p>

<h2>Why naive prompts break prefix reuse</h2>
<p>Even small formatting mistakes destroy prefix caching. Injecting a changing wall-clock timestamp at the top of a system prompt, reordering tool definitions dynamically, or summarizing older messages early invalidates every downstream KV block. Keeping immutable system instructions and workspace structure pinned at the start of the conversation lets vLLM PagedAttention and SGLang RadixAttention skip redundant matrix multiplications across turns.</p>

<h2>The cloud TTL cliff</h2>
<p>Frontier cloud APIs offer prompt caching too, typically with a 5-minute TTL. When a developer pauses for a coffee or waits 6 minutes for an integration test suite, the cloud cache expires and the next turn triggers a full uncached cache-write charge. On dedicated private hardware, your prefix stays resident in GPU memory until evicted by active competing traffic.</p>

<p><a href="/proof/">Inspect all 88 days of ledger numbers →</a></p>
`,
  },
  {
    slug: 'inference-engines-2026',
    title: 'Choosing an inference engine in late 2026: vLLM, SGLang, TensorRT-LLM, llama.cpp, and MLX',
    category: 'Inference',
    date: '2026-11-27',
    dateLabel: '27 November 2026',
    summary:
      'There is no single best inference backend. The right choice depends on concurrency, shared prompt structure, quantization format, and hardware family.',
    reading: '8 min',
    body: `
<p>Deploying the right open-weight checkpoint on the wrong inference runtime wastes both latency and hardware budget. Late-2026 serving engines have specialized around distinct hardware classes and workload shapes.</p>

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

<h2>When SGLang beats vLLM (and vice versa)</h2>
<p>For single-prompt throughput benchmarks, tuned SGLang and vLLM frequently trade blows within single-digit percentages. For <strong>coding and database agents</strong> sharing a 20K–60K base prefix across dozens of parallel tool calls, SGLang's RadixAttention tree retains reusable prefix nodes more aggressively, cutting time-to-first-token noticeably at high concurrency.</p>
<p>Conversely, when an organization runs newly released weights on day one, needs multi-LoRA adapter routing, or standardizes on custom OpenAI/Anthropic wrapper middleware, vLLM's broader model registry and ecosystem compatibility often win out.</p>

<h2>Why Ollama lags multi-user server engines</h2>
<p>Ollama wraps <code>llama.cpp</code> cleanly for single-developer experimentation. Under multi-user load, however, a single-user wrapper lacks server-grade continuous batching and paged multi-tenant KV isolation. During every Deployment X-ray, we replace ad-hoc local daemons with continuously batched vLLM or SGLang profiles calibrated specifically to your card and prompt length.</p>

<p><a href="/deployments/">Browse hardware and engine pairings →</a></p>
`,
  },
  {
    slug: 'sparse-moe-memory-math',
    title: 'Sparse MoE memory math: why active parameters set speed and total parameters set VRAM',
    category: 'Inference',
    date: '2026-11-26',
    dateLabel: '26 November 2026',
    summary:
      'Ultra-sparse models like Qwen3.8-Flash-Next (6B active) and DeepSeek V4.1 Flash (8–16B active) decode like compact models, but all expert weights must still fit in memory.',
    reading: '7 min',
    body: `
<p>One of the most expensive sizing mistakes in 2026 happens when an engineering team reads that a new Mixture-of-Experts checkpoint only has 6B or 18B active parameters and assumes it will run comfortably on a single 24 GB GPU.</p>

<h2>Active vs total parameters</h2>
<p>In a sparse MoE architecture, a router selects a small subset of experts for every generated token. Compute cost and raw memory-bandwidth per token scale with <strong>active parameters</strong> — making a 6B- or 18B-active MoE generate text remarkably fast. However, different tokens route to different experts, so <strong>all expert weights and embedding tables must stay resident in fast memory</strong>.</p>

<table>
  <thead><tr><th>Model</th><th>Total params</th><th>Active per token</th><th>Practical memory footprint</th></tr></thead>
  <tbody>
    <tr><td><strong>Qwen3.8-Flash-Next</strong></td><td>125B MoE + 51B N-gram table</td><td>~6B</td><td>4×–8× 80 GB GPUs (FP8 EP) or 128–192 GB unified (Q4)</td></tr>
    <tr><td><strong>GLM-5.3-Flash</strong></td><td>320B sparse MoE</td><td>~18B</td><td>~306 GB (FP8 cluster) or ~185 GB (Q4 unified/multi-GPU)</td></tr>
    <tr><td><strong>DeepSeek V4.1 Flash</strong></td><td>552B MoE backbone</td><td>8B prefill / 16B decode</td><td>~510–614 GB (FP8 EP) or ~462 GB (Q4)</td></tr>
    <tr><td><strong>DeepSeek V4 Pro / Kimi K3</strong></td><td>1.6T+ frontier MoE</td><td>49B–104B</td><td>~960 GB+ (Q4 cluster) to 2 TB+ (FP8)</td></tr>
  </tbody>
</table>

<h2>Choosing between Expert Parallelism and dense 27B–120B</h2>
<p>For a single developer or small 2–10 seat team on 24 GB to 80 GB hardware, dense <strong>Qwen3.8-27B</strong> (or <strong>gpt-oss-120b</strong> quantized to MXFP4 on an 80 GB H100) beats CPU-offloaded giant MoEs by an order of magnitude in predictability and tail latency.</p>
<p>Once an organization has multi-GPU 4×–8× 80 GB infrastructure or 192 GB+ unified memory capacity, sparse flash MoEs unlock frontier-grade intelligence at near-tiny-model decode speeds — provided you launch them with Expert Parallelism enabled and reserve explicit KV headroom.</p>

<p><a href="/deployments/">Compare all 8 validated hardware envelopes →</a></p>
`,
  },
  {
    slug: 'peak-vs-average',
    title: 'Peak single-stream speed vs 88-day weighted throughput.',
    category: 'Benchmarks',
    date: '2026-11-25',
    dateLabel: '25 November 2026',
    summary:
      'Controlled single-stream benchmarks measure peak kernel speed (127 tok/s). A multi-month ledger measures what real agent sessions deliver (111.1 tok/s).',
    reading: '5 min',
    body: `
<p>Controlled single-stream benchmarks and long-running production ledgers answer two different questions. Both belong in a serious deployment evaluation.</p>

<h2>What 127 tok/s measures</h2>
<p>A single-stream test against a warm server at a fixed GPU power cap measures peak kernel speed, memory-bandwidth efficiency, and speculative draft acceptance under clean, isolated conditions.</p>

<p>Live engineering sessions carry growing 50K–150K context histories, asynchronous test-suite pauses, mixed shell outputs, and varying reasoning depths. As KV occupancy grows, decode velocity responds proportionally.</p>

<h2>What 111.1 tok/s measures</h2>
<p>Our 88-day ledger computes token-weighted decode speed across every completion token over 58,045 production turns on a single RTX 3090. Weighting by completion tokens ensures 4,000-token file rewrites and 80-token tool calls contribute proportionally to real wall-clock developer wait time.</p>

<h2>How we test client stacks</h2>
<p>During every 5-day Deployment X-ray, we run reproducible <code>vllm bench serve</code> concurrency sweeps (<code>C=1</code>, <code>C=4</code>, <code>C=16</code>) paired with <code>nvidia-smi</code> power traces on anonymized prompt shapes from your own repository, reporting TTFT p50/p95 alongside sustained decode.</p>

<p><a href="/services/inference/">Explore the Deployment X-ray →</a></p>
`,
  },
  {
    slug: 'vendor-vs-independent',
    title: 'Independent agentic benchmarks vs model-card scores.',
    category: 'Benchmarks',
    date: '2026-11-24',
    dateLabel: '24 November 2026',
    summary:
      'Qwen3.8-27B reports 73.0 on Terminal-Bench 2.1; Vals AI measured 58.4. LiveCodeBench v6 moves from 90.3 to 84.0. Always verify on your own harness.',
    reading: '6 min',
    body: `
<p>Model cards measure optimal prompt templates, tuned retry budgets, and scaffold configurations tailored to the lab's weights. Independent third-party harnesses keep the execution harness fixed across competing models, revealing real differences in tool formatting reliability and recovery under errors.</p>

<h2>Qwen3.8-27B across evaluation harnesses</h2>
<table>
  <thead><tr><th>Benchmark</th><th>Vendor card (14 Aug 2026)</th><th>Independent (Vals AI, 1 Sep 2026)</th></tr></thead>
  <tbody>
    <tr><td>LiveCodeBench v6</td><td>90.3</td><td><strong>84.0</strong></td></tr>
    <tr><td>Terminal-Bench 2.1</td><td>73.0</td><td><strong>58.4</strong></td></tr>
    <tr><td>SWE-bench Pro</td><td>61.7</td><td>—</td></tr>
    <tr><td>GPQA Diamond</td><td>89.2</td><td><strong>88.9</strong></td></tr>
    <tr><td>SWE-bench Verified (legacy)</td><td>—</td><td><strong>86.0</strong> ($1.08/test)</td></tr>
  </tbody>
</table>

<h2>Why the Terminal-Bench spread matters</h2>
<p>Static reasoning math (GPQA Diamond: 89.2 vs 88.9) barely moves across evaluators. By contrast, Terminal-Bench 2.1 drops 14.6 points because multi-step shell loops punish minor JSON tool-call quirks or recovery hesitation. That is why benchmarking a 30-task slice of your actual codebase on your actual agent harness tells you more than any public leaderboard row.</p>

<p><a href="/proof/#benchmarks">See full benchmark tables →</a></p>
`,
  },
  {
    slug: '24gb-sweet-spot',
    title: 'Why 24 GB is still the sweet spot for solo developers — and when teams outgrow it',
    category: 'Architecture',
    date: '2026-11-20',
    dateLabel: '20 November 2026',
    summary:
      'A 27B model at 4-bit leaves headroom for a 150K KV pool on a single 24 GB card. Once multiple engineers share an endpoint, KV eviction decides the upgrade threshold.',
    reading: '6 min',
    body: `
<p>Conversations about workstation AI usually start with parameter count. In production, they should start with how much VRAM remains left over for the KV cache.</p>

<h2>The 24 GB solo developer budget</h2>
<p>A 27.8B dense model quantized cleanly with W4A16 AutoRound or NVFP4 takes roughly 16 to 19 GB of weights. On a 24 GB card (RTX 3090 or 4090), that leaves 5 to 8 GB for CUDA workspaces and a 150K+ context KV pool — enough for one active developer running multi-file edits and local test gates at 111.1 tok/s weighted.</p>
<p>Drop to a 12–16 GB card, and you move down to a 14B checkpoint (Qwen3-14B or Phi-4) to preserve responsive context headroom.</p>

<table>
  <thead><tr><th>VRAM envelope</th><th>Recommended model</th><th>Context pool</th><th>Optimal team fit</th></tr></thead>
  <tbody>
    <tr><td>12–16 GB</td><td>Qwen3-14B / Phi-4 (Q4/FP8)</td><td>64K–128K</td><td>1 developer (laptop / mid-range GPU autocomplete &amp; light tools)</td></tr>
    <tr><td>24–32 GB</td><td>Qwen3.8-27B W4A16 / NVFP4</td><td>150K–262K</td><td>1 active developer full-repo coding loop</td></tr>
    <tr><td>48 GB (L40S / 2×24)</td><td>Qwen3.8-27B FP8</td><td>262K shared</td><td>2–6 concurrent developers or SQL analysts</td></tr>
    <tr><td>80 GB (H100 / A100)</td><td>Qwen3.8-27B BF16 or gpt-oss-120b</td><td>128K–262K</td><td>8–20 concurrent team seats on one VPC card</td></tr>
  </tbody>
</table>

<h2>When concurrency forces an upgrade</h2>
<p>A single 24 GB card works well for one person because their turns hit the same workspace prefix sequentially. Put two or three developers working on unrelated repositories onto one 24 GB card, and their active KV states evict one another constantly, tanking cache hits and stalling TTFT. Moving small teams onto 48 GB L40S or 80 GB H100 nodes restores high cache residency across concurrent seats.</p>

<p><a href="/deployments/">Explore workstation and team sizing →</a></p>
`,
  },
];

export function getNote(slug: string): Note | undefined {
  return NOTES.find((note) => note.slug === slug);
}
