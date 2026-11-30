const meta = {
  id: "pretrain",
  nav: "Pretraining data",
  title: "Pretraining data: 23.8T tokens, chosen by measurement",
  question: "How do you decide which documents a 501B-parameter model should read, and how often?",
  minutes: 12,
  takeaways: [
    "Beam pretrained on 23.8T tokens drawn from 13.7T unique ones: code and STEM were repeated about twice, English web 1.5 times, multilingual web less than once.",
    "Web data went through a cascade: exact dedup, a domain split (math, code, STEM, English), domain-specific heuristics, a quality classifier, fuzzy dedup and decontamination. Of 111T partitioned English-and-technical tokens, 9.7T survived.",
    "Every filter was judged by one number, how much it raised average quality per token it removed, and every data decision by compute efficiency on a ladder of small models (300M to 6B active).",
    "Generic web filters were wrong for technical text: the standard MassiveWeb rules would have deleted 80–88% of web math, code and STEM tokens.",
    "Quality buckets were upsampled, not just kept or dropped: the top 9 of 20 tiers, about 45% of web tokens, repeated on a taper capped near 2×.",
  ],
};

const MIX = [
  { src: "English web", uniq: 5.519, train: 8.331, ep: 1.51 },
  { src: "Code", uniq: 3.647, train: 8.444, ep: 2.32 },
  { src: "STEM", uniq: 2.689, train: 5.683, ep: 2.11 },
  { src: "Multilingual web", uniq: 1.669, train: 1.191, ep: 0.71 },
  { src: "Other", uniq: 0.201, train: 0.155, ep: 0.77 },
];

const FUNNEL = {
  math: { name: "Math", v: [0.862, 0.552, 0.303, 0.303], note: "No classifier: everything that passed the heuristics was kept." },
  code: { name: "Code (web)", v: [2.422, 1.167, 0.958, 0.458] },
  stem: { name: "STEM", v: [6.913, 3.992, 3.376, 2.291] },
  english: { name: "English", v: [100.815, 46.956, 14.868, 6.691] },
};
const FUNNEL_STEPS = ["After domain split", "After fuzzy dedup", "After heuristics", "After quality classifier"];

function MixChart() {
  return (
    <Panel title="What 23.8T training tokens were made of (T tokens)" caption="Table 3 of the report. Epochs = training tokens ÷ unique tokens.">
      <ChartContainer config={{ uniq: { label: "Unique tokens", color: chartColors[1] }, train: { label: "Tokens trained on", color: chartColors[0] } }} style={{ height: 230, width: "100%" }}>
        <BarChart data={MIX} margin={{ top: 16, right: 12, bottom: 0, left: 0 }}>
          <ChartGrid /><ChartXAxis dataKey="src" /><ChartYAxis title="T tokens" />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend content={<ChartLegendContent />} />
          <ChartBar dataKey="uniq" isAnimationActive={false} />
          <ChartBar dataKey="train" isAnimationActive={false} label={{ position: "top", fontSize: 11, fill: "rgb(var(--text-secondary))", formatter: (v) => v.toFixed(1) }} />
        </BarChart>
      </ChartContainer>
    </Panel>
  );
}

function FunnelDemo() {
  const [d, setD] = React.useState("english");
  const f = FUNNEL[d];
  const max = f.v[0];
  return (
    <Demo title="Follow one web domain through the filters"
      takeaway="English loses 93% of its tokens; math keeps 35% and code 19%. Technical domains are rarer, so they got gentler, domain-specific filters. Numbers are Table 4 of the report, in trillions of tokens.">
      <SegmentedControl value={d} onValueChange={(v) => v && setD(v)} size="small" className="flex-wrap">
        {Object.entries(FUNNEL).map(([k, x]) => <SegmentedControlItem key={k} value={k}>{x.name}</SegmentedControlItem>)}
      </SegmentedControl>
      <div className="flex flex-col gap-2">
        {f.v.map((v, i) => (
          <div key={i} className="flex items-center gap-3 text-[13px]">
            <span className="w-[170px] shrink-0 text-secondary">{FUNNEL_STEPS[i]}</span>
            <div className="h-5 grow rounded bg-wash"><div className="h-5 rounded" style={{ width: `${Math.max(1, (100 * v) / max)}%`, background: chartColors[0] }} /></div>
            <span className="w-[140px] shrink-0 text-right font-mono whitespace-nowrap">{v.toFixed(3)}T · {Math.round((100 * v) / max)}%</span>
          </div>
        ))}
      </div>
      {f.note ? <Small>{f.note}</Small> : null}
    </Demo>
  );
}

function UpsampleDemo() {
  const [k, setK] = React.useState(9);
  const [cap, setCap] = React.useState(2);
  // illustrative: 20 equal-size tiers, tier 1 best; top-k tiers get a truncated-exponential weight from cap down to 1
  const w = Array.from({ length: 20 }, (_, i) => (i < k ? 1 + (cap - 1) * (Math.exp(-0.5 * (i / Math.max(1, k - 1))) - Math.exp(-0.5)) / (1 - Math.exp(-0.5)) : 0));
  const kept = (100 * k) / 20;
  const mean = k ? w.slice(0, k).reduce((a, b) => a + b, 0) / k : 0;
  return (
    <Demo title="Keep the best tiers, then repeat the best of them more"
      takeaway="Beam's setting is 9 tiers with a cap near 2×: 45% of web tokens kept, repeated about 1.5× on average. The report says this beat uniform sampling by about 10% in compute efficiency. Tier sizes and the taper's steepness here are invented; the 20 tiers, the top-9 choice and the cap are the report's.">
      <Slider label="Tiers kept (of 20, best first)" value={k} min={1} max={20} step={1} onChange={setK} />
      <Slider label="Repetition cap for the best tier" value={cap} min={1} max={3} step={0.1} onChange={setCap} fmt={(v) => v.toFixed(1) + "×"} />
      <div className="flex h-[90px] items-end gap-[3px]">
        {w.map((x, i) => <div key={i} className="grow rounded-t" style={{ height: `${(x / 3) * 100}%`, minHeight: 2, background: x ? chartColors[0] : "rgb(var(--border))" }} title={`tier ${i + 1}: ${x.toFixed(2)}×`} />)}
      </div>
      <Small>Kept: {kept}% of web tokens · mean repetition of kept tokens: {mean.toFixed(2)}×</Small>
    </Demo>
  );
}

function Lesson() {
  return (
    <div className="flex flex-col gap-10">
      <Stage step={1} title="More tokens than the web has to give">
        <Lead>
          A 23B-active-parameter model trained to the usual ratio wants tens of trillions of tokens, more good text than
          there is. Beam's report treats pretraining data as an allocation problem: which documents to keep, and how many times
          to show each one.
        </Lead>
        <MixChart />
        <P>
          Beam trained on <b>23.8T tokens</b> but only <b>13.7T were unique</b>, an average of 1.73 passes. The repetition is
          deliberate and uneven. Code (35% of the mix) and STEM (24%) were seen more than twice, while multilingual web (5%) was
          not even read once in full. The sources were web crawls (Common Crawl plus third-party crawls), source code,
          and PDFs turned into text with a vision-language OCR model.
        </P>
        <KeyIdea>
          Every choice was made the same way: train a <b>ladder</b> of small models (about 300M to 6B active parameters, at a
          constant ratio of tokens to parameters) on each variant of the data, and keep the variant that reaches a given loss
          with less compute. Data was subsampled in proportion so that small runs repeat each source as often as the final run
          would, which keeps repetition effects visible at small scale.
        </KeyIdea>
        <Steps items={[
          <span><b>Extract and dedup exactly.</b> 245B raw HTML pages became 97B documents after MD5 dedup.</span>,
          <span><b>Split by domain.</b> A cascade of classifiers routes each page to math, code, STEM, English or other languages, in that order.</span>,
          <span><b>Filter each domain on its own terms.</b> Heuristic rules found by an iterative search, then a quality classifier.</span>,
          <span><b>Fuzzy dedup and decontaminate.</b> MinHash LSH, and removal of documents overlapping evaluation sets.</span>,
          <span><b>Materialize.</b> Every 16K-token training sequence written to disk in its exact order before training.</span>,
        ]} />
        <FunnelDemo />
        <Src>sections 2.1 and 2.2; tables 3 and 4</Src>
      </Stage>

      <Stage step={2} title="One score for every filter, one for every data decision">
        <P>
          A filter that removes junk also removes tokens, and a filter that removes nothing improves nothing. Beam scores a
          filter by how much average quality rises per token it throws away. Quality comes from an LLM judge scoring documents
          from 0 to 4 (agreement with humans: Cohen's κ 0.82, on labels drawn from a 522M-document sample).
        </P>
        <Eq label="Filter efficiency (report, eq. 2.8)">
          <V>e</V>(<V>F</V>) = ( <V>q̄</V>(<V>D</V><sub>keep</sub>) − <V>q̄</V>(<V>D</V>) ) / <V>r</V><sub>tok</sub>(<V>F</V>)
        </Eq>
        <Where items={[
          [<span><V>q̄</V>(<V>D</V>)</span>, "mean judge score of the domain's documents before the filter"],
          [<span><V>D</V><sub>keep</sub></span>, "documents the filter keeps"],
          [<span><V>r</V><sub>tok</sub>(<V>F</V>)</span>, "fraction of tokens the filter removes"],
        ]} />
        <P>
          Data mixtures are compared by <b>compute efficiency</b>. Fit a scaling law to the baseline ladder, then ask how much
          compute the baseline would need to reach the new mixture's loss.
        </P>
        <Eq label="Compute efficiency (report, eq. 2.6)">
          <V>L</V><sub>base</sub>(<V>C</V>) = <V>a</V> <V>C</V><sup><V>b</V></sup> + <V>c</V>, &nbsp;&nbsp; CE = (1/<V>C</V>) · ( (<V>L</V> − <V>c</V>) / <V>a</V> )<sup>1/<V>b</V></sup>
        </Eq>
        <Where items={[
          [<span><V>C</V></span>, "training compute of the candidate run"],
          [<span><V>L</V></span>, "the candidate's loss; CE = 1.35 means the baseline would need 35% more compute to match it"],
        ]} />
        <P>Changes below about 5% were treated as noise. With that in place, quality was used as a dial, not a threshold.</P>
        <UpsampleDemo />
        <Code>illustrative sketch, not Reflection code</Code>
        <pre className="overflow-x-auto rounded-lg bg-wash px-4 py-3 font-mono text-[12.5px] leading-5 text-primary">{`def contaminated(doc, evals, n=13, thresh=0.30):
    grams = set(ngrams(tokens(doc), n))
    # eval-side containment: does this doc contain >= 30% of some eval sample's 13-grams?
    return any(len(grams & e.grams) >= thresh * len(e.grams) for e in evals)`}</pre>
        <Src>sections 2.2.1 to 2.2.6; equations 2.6 and 2.8</Src>
      </Stage>

      <Stage step={3} title="What the measurements showed">
        <Findings items={[
          <span><b>Generic filters fail on technical text.</b> The MassiveWeb canonical rules would have removed 80–88% of web-STEM, code and math tokens, about 1.8T tokens or 13% of the unique pool.</span>,
          <span><b>The in-house classifier beat public ones.</b> Keep-AUC 0.949 against 0.664 for FineWeb-Edu and 0.595 for DCLM, and 1.35× the compute efficiency of DCLM averaged over the ladder.</span>,
          <span><b>Bigger models wanted more data, less picky.</b> The best number of retained tiers grew from 3 at the smallest scale to 6 at the largest; Beam used 9 to leave headroom.</span>,
          <span><b>OCR quality mattered as much as OCR volume.</b> Detectors for repetitive and blank pages (recall 92% and 96.5%, false-positive rate 0.06%) gave gains comparable to adding more PDFs, especially for math and STEM.</span>,
          <span><b>Code kept the better-starred copy.</b> Exact duplicates were resolved by git blob hash, preferring repositories with more stars; notebooks were turned into scripts with their outputs removed.</span>,
        ]} />
        <Surprise title="Repeating good data beat reading more average data">
          The obvious way to fill a 23.8T budget is to lower the quality bar. Beam did the opposite: it kept less than half of
          the web and read the best of it up to twice. On the small-model ladder that was about 10% more compute-efficient than
          sampling the kept tiers uniformly.
        </Surprise>
        <Small>Comparison: Inkling 2 Small's H1–H2 used 12.2T tokens and reports quality in bits per byte rather than compute efficiency; see the side-by-side on the map.</Small>
        <Src>sections 2.2.3 to 2.2.8; table 5</Src>
      </Stage>
    </div>
  );
}
