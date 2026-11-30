const meta = {
  id: "midtrain",
  nav: "Midtraining",
  title: "Midtraining: 950B tokens rewritten to show the work",
  question: "What can a base model still learn from next-token prediction once it has read the web, and how do you stretch it to 512K tokens of context?",
  minutes: 10,
  takeaways: [
    "Midtraining is still next-token prediction, in two stages: 850B tokens at 32K context, then 100B at 512K.",
    "Stage 1 is 90% new data and 10% replayed pretraining data, aimed at agentic skills: 45% coding (competitive programming, SWE, terminal), 30% STEM, 15% general knowledge.",
    "The new data is licensed seed documents turned into tasks, worked procedures and tutorials by several open-source models, each in a separate role (rewrite, solve, verify, filter), so no single model's habits dominate.",
    "Stage 2 is 50% organic long documents, 15% synthetic long-context QA and instruction following, 35% replay. It raised RULER at 512K by 58.4 points while ordinary benchmarks moved by at most 1.7.",
    "Variable-length documents are packed whole (filter-best-fit) with document-level attention masks, instead of being cut at sequence boundaries as in pretraining.",
  ],
};

const STAGE2 = [
  { b: "RULER 512K", d: 58.4 }, { b: "RULER 256K", d: 45.4 }, { b: "RULER 128K", d: 23.7 }, { b: "LCB v6", d: 6.0 },
  { b: "WinoGrande", d: 1.5 }, { b: "TriviaQA", d: 0.5 }, { b: "AIME 26", d: 0.0 }, { b: "MATH-500", d: -0.2 },
  { b: "MMLU-Pro", d: -0.4 }, { b: "HumanEval+", d: -0.8 }, { b: "GPQA-D", d: -1.2 }, { b: "Simple Terminal", d: -1.7 },
];

const DOCS = [
  { id: "A", len: 4 }, { id: "B", len: 8 }, { id: "X", len: 12 }, { id: "C", len: 2 }, { id: "D", len: 7 }, { id: "E", len: 3 },
];

function pack(docs, L, bins) {
  // online best-fit over a few open bins: a full bin is emitted; if nothing fits, the oldest open bin is emitted padded
  const done = [], dropped = [];
  let open = [], n = 0;
  docs.forEach((d) => {
    if (d.len > L) { dropped.push(d); return; }
    let fit = open.filter((o) => o.free >= d.len).sort((x, y) => x.free - y.free)[0];
    if (!fit) {
      if (open.length >= bins) done.push(open.shift());
      fit = { i: n++, docs: [], free: L }; open.push(fit);
    }
    fit.docs.push(d); fit.free -= d.len;
    if (!fit.free) { done.push(fit); open = open.filter((o) => o !== fit); }
  });
  return { out: done.concat(open).sort((x, y) => x.i - y.i), dropped };
}

function PackDemo() {
  const [L, setL] = React.useState(10);
  const [mode, setMode] = React.useState("fit");
  const colors = { A: 0, B: 1, C: 2, D: 3, E: 4, X: 5 };
  let rows, dropped = [];
  if (mode === "fit") { const r = pack(DOCS, L, 2); rows = r.out.map((o) => o.docs.map((d) => ({ ...d, cut: false })).concat(o.free ? [{ id: "pad", len: o.free }] : [])); dropped = r.dropped; }
  else {
    rows = []; let cur = [], free = L;
    DOCS.forEach((d) => { let left = d.len; while (left > 0) { const t = Math.min(left, free); cur.push({ id: d.id, len: t, cut: t < d.len }); left -= t; free -= t; if (!free) { rows.push(cur); cur = []; free = L; } } });
    if (cur.length) rows.push(cur.concat([{ id: "pad", len: free }]));
  }
  const cut = new Set(rows.flat().filter((s) => s.cut).map((s) => s.id));
  return (
    <Demo title="Pack whole documents, or cut them to fit"
      takeaway="With L = 10 this reproduces the report's worked example: X (12 tokens) is dropped, and the rest pack as [A, pad], [B, C], [D, E] with no document cut. Concatenate-then-split wastes no space but splits documents across sequences, which is fine for 16K pretraining but loses the long-range structure midtraining is for.">
      <SegmentedControl value={mode} onValueChange={(v) => v && setMode(v)} size="small">
        <SegmentedControlItem value="fit">Filter-best-fit (midtraining)</SegmentedControlItem>
        <SegmentedControlItem value="split">Concatenate then split (pretraining)</SegmentedControlItem>
      </SegmentedControl>
      <Slider label="Sequence length L" value={L} min={8} max={16} step={1} onChange={setL} />
      <div className="flex flex-col gap-1">
        {rows.map((r, i) => (
          <div key={i} className="flex h-7 overflow-hidden rounded border border-primary">
            {r.map((s, j) => (
              <div key={j} className="flex items-center justify-center border-r border-primary font-mono text-[12px] last:border-r-0"
                style={{ width: `${(100 * s.len) / L}%`, background: s.id === "pad" ? "rgb(var(--bg-wash))" : chartColors[colors[s.id] % chartColors.length], color: s.id === "pad" ? "rgb(var(--text-secondary))" : "white" }}>
                {s.id === "pad" ? `pad ${s.len}` : `${s.id}${s.cut ? "✂" : ""} ${s.len}`}
              </div>
            ))}
          </div>
        ))}
      </div>
      <Small>
        Documents: {DOCS.map((d) => `${d.id}=${d.len}`).join(", ")} · padding: {rows.flat().filter((s) => s.id === "pad").reduce((a, s) => a + s.len, 0)} tokens
        {dropped.length ? ` · dropped: ${dropped.map((d) => d.id).join(", ")}` : ""}{cut.size ? ` · cut: ${[...cut].join(", ")}` : ""}
      </Small>
    </Demo>
  );
}

function Lesson() {
  return (
    <div className="flex flex-col gap-10">
      <Stage step={1} title="Same objective, different text">
        <Lead>
          After 23.8T tokens of pretraining, Beam is trained on 950B more tokens with the same next-token loss. What changes
          is the text: it is rewritten so that reasoning, procedures and tool use are written out, and in the second stage
          it is long.
        </Lead>
        <div className="grid gap-3 sm:grid-cols-2">
          <Panel title="Stage 1 · 850B tokens at 32K" caption="90% new data, 10% replayed high-quality pretraining data">
            <Small>Target shares: 45% coding skills (competitive programming, software engineering, terminal use) · 30% advanced and intermediate STEM · 15% general knowledge. The report's shares as extracted sum to 90%, the new-data part.</Small>
          </Panel>
          <Panel title="Stage 2 · 100B tokens at 512K" caption="the model's advertised context is 1M tokens">
            <Small>50% organic long-context documents · 15% synthetic long-context QA and instruction following · 35% replay from pretraining and Stage 1.</Small>
          </Panel>
        </div>
        <P>
          Stage 1's new data starts from <b>licensed seed corpora</b>, which open-source models turn into verifiable tasks,
          worked procedures, dense knowledge documents, tool-use examples and tutorials. Each model has one job (curate, clean,
          rewrite, solve, verify or filter) and several are used, so the data does not inherit one model's style.
        </P>
        <Steps items={[
          <span><b>STEM.</b> Derivations recast as problems that withhold the result; difficulty calibrated with pass@k so problems sit near the frontier; code used as the medium for computation.</span>,
          <span><b>Competitive programming.</b> Decontaminated lexically, by embedding and by an LLM; new problems generated per topic; tests built from solutions that agree with each other.</span>,
          <span><b>Software engineering.</b> Real GitHub repositories turned into repository-understanding questions and commit-to-task pairs, in both diff and bash formats, plus remove-and-reconstruct tasks.</span>,
          <span><b>Terminal.</b> Q&amp;A threads rewritten and answered without the accepted answer; executable tasks kept only if they start valid, fail when nothing is done and pass with the reference solution.</span>,
        ]} />
        <KeyIdea>
          Every generated sample goes through generate → verify → accept, repair or discard. Midtraining data is closer to
          post-training data than to web text, but it is trained with the pretraining loss, so it shapes what the base model
          knows before SFT and RL start.
        </KeyIdea>
        <Src>section 3, introduction and sections 3.1 to 3.3</Src>
      </Stage>

      <Stage step={2} title="Keeping documents whole">
        <P>
          Pretraining cuts a stream of documents into 16K-token pieces. Midtraining's documents are tasks and long files, and a
          task cut in half teaches the wrong thing. Beam therefore packs whole documents into sequences with a best-fit rule,
          drops those longer than the sequence, and masks attention so each document only sees itself.
        </P>
        <PackDemo />
        <P>
          The learning rate restarts at 5% of pretraining's peak in each stage, on a sawtooth schedule, and the optimizer state is
          reset between stages. For the mixture-of-experts layers the router z-loss was disabled during midtraining. New
          sources were tested in ablations by mixing 50% of the stable mixture with 50% of the candidate.
        </P>
        <Src>sections 3.4 and 3.5</Src>
      </Stage>

      <Stage step={3} title="What Stage 2 bought">
        <Panel title="Change after Stage 2, versus the Stage 1 checkpoint (points)" caption="Figure 14 of the report, a selection of its benchmarks.">
          <ChartContainer config={{ d: { label: "Change (points)", color: chartColors[0] } }} style={{ height: 240, width: "100%" }}>
            <BarChart data={STAGE2} margin={{ top: 16, right: 12, bottom: 30, left: 0 }}>
              <ChartGrid /><ChartXAxis dataKey="b" angle={-30} textAnchor="end" interval={0} height={50} /><ChartYAxis />
              <Recharts.ReferenceLine y={0} stroke="rgb(var(--text-secondary))" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartBar dataKey="d" isAnimationActive={false} label={{ position: "top", fontSize: 11, fill: "rgb(var(--text-secondary))", formatter: (v) => (v > 0 ? "+" : "") + v }} />
            </BarChart>
          </ChartContainer>
        </Panel>
        <Findings items={[
          <span><b>Long context came almost entirely from Stage 2.</b> RULER rose 58.4 points at 512K, 45.4 at 256K and 23.7 at 128K.</span>,
          <span><b>Short-context skills held.</b> Every other benchmark in the figure moved between −1.7 and +6.0 points; the 35% replay is there for this.</span>,
          <span><b>Its effects carried into post-training.</b> SFT starts all three branches from this checkpoint (<LessonLink to="sft" />).</span>,
        ]} />
        <Surprise title="100B tokens were enough for a 512K context">
          Stage 2 is about 0.4% of all of Beam's next-token tokens, yet it is where nearly all of the long-context gain
          appears. Inkling 2 Small takes the opposite route and trains long from H2 onward, with 3.8T tokens at 512K.
        </Surprise>
        <Src>section 3.6; figure 14</Src>
      </Stage>
    </div>
  );
}
