export interface Note {
  slug: string;
  title: string;
  date: string;
  dateLabel: string;
  summary: string;
  reading: string;
  body: string;
}

/**
 * Field notes. Present-state analysis of measured data; no changelog.
 */
export const NOTES: Note[] = [
  {
    slug: 'peak-vs-average',
    title: '127 tok/s is a peak. 111.2 is what 88 days look like.',
    date: '2026-12-01',
    dateLabel: '1 December 2026',
    summary:
      'The upstream HyperQwen benchmark and our ledger measure different things. Both are honest. Publishing only one of them is not.',
    reading: '4 min',
    body: `
<p>There are two numbers on this site that look like they disagree: <strong>127 tok/s</strong> for Qwen3.8-27B on an RTX 3090, and <strong>111.2 tok/s</strong> for the same model on the same card. They are not the same measurement.</p>

<h2>What 127 tok/s means</h2>
<p>HyperQwen's harness runs a single stream against a freshly started server, at a fixed power limit, with a controlled prompt. That is the right way to compare serving stacks. It answers: <em>what is the peak single-stream decode rate of this kernel and this quantization on this card?</em></p>

<p>It is not a promise about a real agent session. A real session carries a growing prompt, a workspace skeleton, tool output, and pauses while a test runs. Decode speed moves with batch composition, prefix-cache state, and how much of the context was already resident.</p>

<h2>What 111.2 tok/s means</h2>
<p>Our ledger is a token-weighted average over 88 days and 57,647 turns. Every completion token counts once, whether it was produced in a clean single stream or in the middle of a four-slot batch. It answers a different question: <em>what did the engine actually deliver across the work we did?</em></p>

<p>The weighting matters. A fast 200-token answer and a slow 20,000-token answer do not get equal say. The average follows the tokens, because that is what the caller waits for.</p>

<h2>Why publish both</h2>
<p>Because a buyer will ask both questions. If we publish only 127, the first real session looks like a regression. If we publish only 111.2, we hide the headroom that a tuned stack actually has. The pair is the honest picture:</p>
<ul>
  <li><strong>127 tok/s</strong> is what the stack can do in its best single-stream case.</li>
  <li><strong>111.2 tok/s</strong> is what it did across 3.26 billion tokens of real work.</li>
</ul>

<p>The same rule applies to the 260 tok/s aggregate figure. It is four concurrent streams sharing a warm prefix. It is real, but it is not a single-user number. We label it as <code>n=4 aggregate</code> wherever it appears.</p>

<h2>The test we would run for you</h2>
<p>A deployment X-ray measures both: a controlled single-stream peak, then a replay of your workload at your concurrency. If the two numbers diverge by more than you can tolerate, the recipe is wrong for you, even if the peak is impressive.</p>

<p><a href="/services/inference/">How the X-ray works →</a></p>
`,
  },
  {
    slug: 'vendor-vs-independent',
    title: 'Vendor benchmarks are not independent benchmarks.',
    date: '2026-11-28',
    dateLabel: '28 November 2026',
    summary:
      'Qwen3.8-27B reports 73.0 on Terminal-Bench 2.1. Vals measured 58.4. Gemma 4 31B reports 73.4 on SWE-bench Verified; Vals measured 53.92. The gap is the story.',
    reading: '5 min',
    body: `
<p>Model cards are marketing documents written by the people who trained the model. That does not make them dishonest. It makes them optimistic: the prompt format, the retry policy, the tool scaffold, and the sampling settings are all chosen by the lab.</p>

<p>The gap is large enough to change a purchase decision.</p>

<h2>Qwen3.8-27B</h2>
<table>
  <thead><tr><th>Benchmark</th><th>Vendor</th><th>Independent</th></tr></thead>
  <tbody>
    <tr><td>SWE-bench Pro</td><td>61.7</td><td>—</td></tr>
    <tr><td>SWE-bench Verified</td><td>—</td><td><strong>86.0</strong></td></tr>
    <tr><td>Terminal-Bench 2.1</td><td>73.0</td><td><strong>58.4</strong></td></tr>
    <tr><td>LiveCodeBench v6</td><td>90.3</td><td><strong>84.0</strong></td></tr>
    <tr><td>GPQA Diamond</td><td>89.2</td><td><strong>88.9</strong></td></tr>
  </tbody>
</table>

<p>The 14.6-point Terminal-Bench gap is not noise. Terminal-Bench is an agentic benchmark: the model has to use a shell, recover from errors, and finish a task. A harness that retries more, or gives the model a friendlier terminal, can move the number a lot.</p>

<h2>Gemma 4 31B</h2>
<p>The vendor card reports 73.4 on SWE-bench Verified. Vals measured <strong>53.92</strong> on the same benchmark name. That is a 19.5-point gap, and it is the difference between "near-frontier" and "not ready for the execution loop."</p>

<h2>What we do instead</h2>
<p>We publish three columns, never two:</p>
<ol>
  <li><strong>Vendor</strong> — what the model card says, with the date.</li>
  <li><strong>Independent</strong> — what a third-party harness measured, with the harness name.</li>
  <li><strong>Your workload</strong> — what the model does on a 30-task slice of your repository, at your settings.</li>
</ol>

<p>The third column is the only one that decides a deployment. The first two tell you whether it is worth the test.</p>

<h2>The one number we trust most</h2>
<p>Qwen3.8-27B at <strong>86.0% SWE-bench Verified</strong> on Vals' Mini-SWE-agent harness. That is an independent run, with a single bash tool, on the public 500-task split. It is not the frontier — Claude Opus 5 is at 97.0 — but it is a genuine single-GPU open-weight result, and it is the reason the hybrid architecture works.</p>

<p><a href="/proof/">See the full receipts →</a></p>
`,
  },
  {
    slug: '24gb-sweet-spot',
    title: 'Why 24 GB is still the sweet spot for local coding agents.',
    date: '2026-11-24',
    dateLabel: '24 November 2026',
    summary:
      'A 27B model at 4-bit, a 150K KV pool, and a used RTX 3090. The economics only work when the model fits with room for context.',
    reading: '4 min',
    body: `
<p>The local-model conversation usually starts with parameter count. It should start with the KV pool.</p>

<p>A 27B dense model at 4-bit takes roughly 16–18 GB of weights. On a 24 GB card that leaves 6–8 GB for the KV cache, the CUDA context, and the draft model if you use speculative decoding. At 150K context that is tight but workable. On a 16 GB card it is not: you either shrink the context, shrink the model, or offload to system RAM and lose the latency that made local attractive.</p>

<h2>What fits</h2>
<table>
  <thead><tr><th>VRAM</th><th>Model</th><th>Context</th><th>Reality</th></tr></thead>
  <tbody>
    <tr><td>16 GB</td><td>Ternary-Bonsai-2-27B PQ2_0</td><td>up to 524K</td><td>Low-bit; validate quality on your repo.</td></tr>
    <tr><td>24 GB</td><td>Qwen3.8-27B W4A16</td><td>150K–262K</td><td>The default. 127 tok/s peak, 111.2 tok/s over 88 days.</td></tr>
    <tr><td>32 GB</td><td>Qwen3.8-27B W4A16</td><td>262K</td><td>More headroom for a second model or a larger pool.</td></tr>
    <tr><td>48 GB</td><td>Qwen3.8-27B TP=2</td><td>262K</td><td>Two to four sessions; measure aggregate before buying.</td></tr>
    <tr><td>80 GB</td><td>Qwen3.8-27B FP8</td><td>262K</td><td>8+ concurrent sessions; rent first.</td></tr>
  </tbody>
</table>

<h2>Why the 3090 is still the reference</h2>
<p>A used RTX 3090 has 24 GB, 936 GB/s of memory bandwidth, and a mature kernel path. It is not the fastest card, but it is the cheapest way to get the 24 GB floor. The 5090 adds VRAM and bandwidth; the price difference is 3–4×. For one developer, the 3090 is usually the better buy. For a team with concurrent sessions, the 5090 or a 48 GB pair starts to pay.</p>

<h2>What the card does not solve</h2>
<p>The model still has to be good enough. Qwen3.8-27B at 86.0% SWE-bench Verified is good enough for the execution loop; it is not a frontier planner. The architecture that works is not "replace the cloud." It is "keep the frontier model for the plan, put the file reads and test runs on the card."</p>

<p>That is the whole thesis. The 24 GB card is not a datacenter. It is the cheapest place to put the agent's hands.</p>

<p><a href="/deployments/">See the deployment atlas →</a></p>
`,
  },
];

export function getNote(slug: string): Note | undefined {
  return NOTES.find((note) => note.slug === slug);
}
