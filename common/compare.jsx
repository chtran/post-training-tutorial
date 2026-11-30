// =====================================================================
// compare.jsx: one comparison of Beam and Inkling 2 Small, included by
// both tutorials' build.py so the two Map pages report the same numbers.
// "derived" values are our arithmetic from the reported figures.
// =====================================================================
const MODEL_STATS = {
  beam: [
    { label: "Parameters", value: "501.3B", caption: "23.4B active per token" },
    { label: "Next-token training", value: "24.75T", caption: "tokens: 23.8T pretraining + 0.95T midtraining" },
    { label: "RL rollouts", value: "100M+", caption: "high-compute RL run; the report also gives 100M+ for its whole campaign" },
    { label: "RL compute", value: "~294K", caption: "GPU-days: 10.5K GB300 for ~4 weeks (our arithmetic)" },
  ],
  inkling: [
    { label: "Parameters", value: "594B", caption: "17B active per token" },
    { label: "Next-token training", value: "~12.55T", caption: "tokens: 12.2T pretraining + ~0.35T midtraining" },
    { label: "RL rollouts", value: "17M+", caption: "the one joint RL run" },
    { label: "RL compute", value: "~18.4K", caption: "GPU-days: 2,048 GPUs for 9 days (our arithmetic)" },
  ],
};

function ModelStats({ model }) {
  return (
    <StatsRow columns={4}>
      {MODEL_STATS[model].map((s) => (
        <StatCard key={s.label} label={s.label}><StatCardValue>{s.value}</StatCardValue><StatCardCaption>{s.caption}</StatCardCaption></StatCard>
      ))}
    </StatsRow>
  );
}

// [row, Beam, Inkling 2 Small, note]
const COMPARE_ROWS = [
  ["group", "Model"],
  ["Total parameters", "501.3B", "594B", ""],
  ["Active per token", "23.4B", "17B", "Inkling is larger in total but does less work per token."],
  ["group", "Next-token training"],
  ["Pretraining tokens", "23.8T (13.7T unique, 1.73 epochs)", "12.2T (H1 8.4T + H2 3.8T)", "Inkling's H2 already runs at 512K context; Beam reaches long context only in midtraining."],
  ["Midtraining tokens", "0.95T (850B at 32K, 100B at 512K)", "~0.35T (H3 ~320B at 1M, H4 ~34B)", "Beam: rewritten and synthesized tasks. Inkling: agent trajectories from earlier models."],
  ["All next-token tokens", "24.75T", "~12.55T", "The cleanest comparison, since the two labs draw the pretraining/midtraining line differently."],
  ["Tokens per active parameter", "~1,060", "~740", "Derived. Both far beyond the ~20 of compute-optimal scaling."],
  ["Training compute, 6·N·D", "~3.5×10²⁴ FLOPs", "~1.3×10²⁴ FLOPs", "Derived estimate from active parameters and tokens; neither lab reports it."],
  ["group", "Reinforcement learning"],
  ["Structure", "Two experts (agentic, alignment), merged by MOPD", "One joint run over all task families", ""],
  ["Rollouts", "100M+ (RL, derisking and MOPD)", "17M+ (main run)", "Both are main-run figures, but Beam's report also uses 100M+ for its whole campaign including derisking and MOPD, so read Beam's as an upper bound."],
  ["RL GPUs × time", "10.5K GB300 × ~4 weeks ≈ 294K GPU-days", "2,048 × 9 days ≈ 18.4K GPU-days", "Derived. About 16× apart. Inkling does not name its RL GPU type."],
  ["RL FLOPs", "not reported", ">4×10²³", ""],
  ["Median rollout", "~12 min", "8 min (p99 4 h)", ""],
  ["Policy staleness", "mean 5 versions", "median 17 updates", "Mean versus median, so only roughly comparable."],
  ["Policy-gradient loss", "GRPO-style", "StableReinforce (score centering)", ""],
];

function ModelCompare({ current }) {
  const hl = (m) => (m === current ? "font-semibold text-primary" : "");
  return (
    <Table wrapText rowLines>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[150px]"></TableHead>
          <TableHead className={hl("beam")}>Beam</TableHead>
          <TableHead className={hl("inkling")}>Inkling 2 Small</TableHead>
          <TableHead>Read it as</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {COMPARE_ROWS.map((r, i) => r[0] === "group" ? (
          <TableRow key={i}><TableCell colSpan={4} className="bg-wash text-[11px] font-semibold uppercase tracking-[0.08em] text-secondary">{r[1]}</TableCell></TableRow>
        ) : (
          <TableRow key={i}>
            <TableCell className="font-medium">{r[0]}</TableCell>
            <TableCell className={current === "beam" ? "font-medium" : ""}>{r[1]}</TableCell>
            <TableCell className={current === "inkling" ? "font-medium" : ""}>{r[2]}</TableCell>
            <TableCell className="text-secondary">{r[3]}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function CompareSection({ current }) {
  const other = current === "beam" ? "Inkling 2 Small" : "Beam";
  const href = current === "beam" ? "../inkling-2-small/" : "../beam/";
  return (
    <section className="flex flex-col gap-3">
      <H3>Beam and Inkling 2 Small side by side</H3>
      <P>
        The two models are close in size and were released by labs that published unusually detailed recipes, so they are worth
        reading together. The four numbers above are the same four on both tutorials' maps. The table lines them up stage by
        stage. Values marked derived are our arithmetic from the reported figures.
      </P>
      <ModelCompare current={current} />
      <P>
        The short version: <b>Beam spends more at every stage</b>. It trained on about twice as many tokens, with more active
        parameters, and used roughly 16 times the RL GPU-days. <b>Inkling 2 Small spends less and simplifies</b>. Its RL is one
        run, not two experts and a merge, and its midtraining copies finished agent work from earlier models instead of
        building tasks from documents. The <a className="underline" href={href}>{other} tutorial</a> covers the other recipe.
      </P>
      <Small>Sources: the Beam technical report (sections 1, 2.2, 3, 4.1.2 and 4.4) and Thinking Machines' Inkling 2 Small announcement.</Small>
    </section>
  );
}
