/** Audited implementation scope, not a result for the currently selected run. */
export const PS_COMPLIANCE = {
  phase:'1B', performance_status:'NOT VERIFIED',
  categories:[
    {name:'Camera',status:'PARTIAL',detail:'Rectangular scene, raster and FOV contracts verified; sustained wall-clock cadence unqualified.'},
    {name:'Target',status:'PARTIAL',detail:'Square sizes 5–20 verified; independently rectangular target dimensions remain open.'},
    {name:'Motion',status:'PASS',detail:'Four mandatory synthetic trajectories verified by deterministic contract tests.'},
    {name:'Control',status:'PARTIAL',detail:'Per-axis rate and acceleration limits verified; complete timing envelope unqualified.'},
    {name:'Disturbances',status:'PARTIAL',detail:'Injection semantics tested; noise-unit interpretation, jitter displacement and atmospheric controls remain open.'},
    {name:'Benchmark-2',status:'PARTIAL',detail:'MP4 and reference scoring verified on synthetic fixtures; official evaluator footage and references pending.'},
    {name:'Performance',status:'NOT VERIFIED',detail:'SIH acceptance campaign (acquisition, error, loss, recovery, throughput) pending.'},
  ],
} as const;
