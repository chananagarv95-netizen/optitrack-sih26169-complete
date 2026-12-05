/**
 * /guide — the evaluator guide. Short answers first; detail sits behind <details> (progressive disclosure).
 * Content lives in src/lib/guide/content.ts and glossary.ts; this file is layout only.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { GLOSSARY } from '@/lib/guide/glossary';
import { BACKEND_DIR, CMD, FLOW, HARDWARE, LAYERS, LINKS, METRICS, MODES, STATES, TROUBLE, WALKTHROUGH } from '@/lib/guide/content';
import CopyCommand from '@/components/guide/CopyCommand';
import FirstSessionWizard from '@/components/guide/FirstSessionWizard';
import GuideStartHere from '@/components/guide/GuideStartHere';
import RigCheck from '@/components/guide/RigCheck';
import { Chip, HudPanel, Reveal, ScanLine, SectionHeader } from '@/components/ui/fx';

export const metadata: Metadata = {
  title: 'OptiTrack | Evaluator Guide',
  description: 'How to evaluate OptiTrack (SIH26169 coarse alignment): modes, first session, benchmark video, evidence, walkthrough and troubleshooting.',
};

const TOC: [id: string, label: string][] = [
  ['rig', 'Gimbal quick start'], ['what', 'What it does'], ['hardware', 'Hardware'], ['modes', 'Choose mode'], ['first-session', 'First session'],
  ['screen', 'Read the screen'], ['benchmark', 'SIH benchmark'], ['evidence', 'Evidence'], ['walkthrough', 'Walkthrough'],
  ['glossary', 'Glossary'], ['troubleshooting', 'Troubleshooting'],
];

const TONE = { green: 'lock', amber: 'warn', red: 'alert', blue: 'info' } as const;
const TILE = 'rounded-lg border border-white/[0.09] bg-gradient-to-b from-white/[0.035] to-white/[0.01] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]';

/** One guide section: kit header (index + title + scan line), fade-up on first view (always visible in print). */
function Section({ id, n, title, lead, children }: { id: string; n: number; title: string; lead: string; children: React.ReactNode }) {
  return (
    <section id={id} data-tour={`guide-${id}`} className="scroll-mt-32 py-10">
      <Reveal className="print:!transform-none print:!opacity-100">
        <SectionHeader index={String(n).padStart(2, '0')} title={title} sub={lead} />
        <div className="mt-5">{children}</div>
      </Reveal>
    </section>
  );
}

function More({ summary, children, open }: { summary: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-lg border border-white/[0.09] bg-white/[0.02] transition-colors open:border-cyan-300/20 open:bg-white/[0.035]">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm text-slate-200 marker:hidden hover:text-cyan-100">
        <span className="mr-2 inline-block font-mono text-cyan-300/70 transition-transform group-open:rotate-90">›</span>{summary}
      </summary>
      <div className="px-4 pb-4 text-sm leading-relaxed text-slate-400">{children}</div>
    </details>
  );
}

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="text-cyan-300 underline-offset-2 hover:underline">{children}</Link>
);

export default function GuidePage() {
  return (
    <div className="relative z-10 mx-auto w-full max-w-5xl overflow-x-clip px-4 pb-24 pt-8 text-star-white sm:px-6">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="cyan">SIH26169</Chip>
          <span className="font-mono text-[10px] tracking-[0.18em] text-star-white/40">COARSE ALIGNMENT FOR MOBILE FSOC</span>
        </div>
        <h1 className="mt-3 font-orbitron text-3xl font-semibold tracking-wide sm:text-4xl">Evaluator <span className="text-cyan-300">guide</span></h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-400">
          OptiTrack finds an optical beacon in a camera image, estimates where it is and how certain that estimate is,
          points a pan/tilt gimbal at it, and recovers when the beacon is lost. Every number says where it came from:
          the live rig, a recorded video or the virtual engine.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={LINKS.demo.href} className="rounded border border-cyan-300/30 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100 hover:bg-cyan-300/20">Run 60-second demo</Link>
          <Link href="#walkthrough" className="rounded border border-white/10 px-3 py-2 text-sm text-slate-200 hover:bg-white/5">14-step walkthrough</Link>
          <Link href={LINKS.benchmark.href} className="rounded border border-white/10 px-3 py-2 text-sm text-slate-200 hover:bg-white/5">Benchmark video</Link>
          <Link href={LINKS.dashboard.href} className="rounded border border-white/10 px-3 py-2 text-sm text-slate-200 hover:bg-white/5">Mission Control</Link>
        </div>
        <ScanLine className="mt-6" />
      </header>

      <GuideStartHere />

      <nav aria-label="Guide sections" data-tour="guide-toc" className="z-20 -mx-4 mt-8 sm:sticky sm:top-16 flex flex-wrap gap-1.5 border-y border-white/8 bg-black/80 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6">
        {TOC.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded px-2 py-1 font-mono text-[10px] text-slate-400 hover:bg-white/5 hover:text-cyan-200">{label}</a>
        ))}
      </nav>

      <Section id="rig" n={0} title="Gimbal quick start" lead="A live checklist for the real 3D gimbal. The first three rows check this Mac automatically; tick the rest as you go, then start tracking in one click.">
        <RigCheck />
      </Section>

      <Section id="what" n={1} title="What OptiTrack does" lead="One pipeline, from photons to servo commands. The same tracker runs in the virtual engine, on recorded video and on the real gimbal.">
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {FLOW.map(([name, what], k) => (
            <li key={name} className={`relative p-3 ${TILE}`}>
              <span className="font-mono text-[10px] text-cyan-200/60">{k + 1}{k < FLOW.length - 1 ? ' →' : ''}</span>
              <div className="mt-1 font-orbitron text-[13px] font-semibold text-slate-100">{name}</div>
              <p className="mt-1 text-[11px] leading-snug text-slate-400">{what}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="hardware" n={2} title="Hardware" lead="Phone camera on the final 3D-printed pan/tilt gimbal, USB to a Mac, ESP32 driving two servos.">
        <div className="grid gap-3 md:grid-cols-3">
          {LAYERS.map(l => (
            <HudPanel as="div" key={l.tag}>
              <Chip tone={TONE[l.tone]}>{l.tag}</Chip>
              <p className="mt-2 text-sm text-slate-200">{l.title}</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-400">{l.items.map(i => <li key={i}>{i}</li>)}</ul>
            </HudPanel>
          ))}
        </div>
        <div className="mt-4">
          <More summary="The six parts of the rig, with measured values">
            <dl className="grid gap-3 sm:grid-cols-2">
              {HARDWARE.map(([k, v]) => (
                <div key={k}><dt className="font-mono text-[11px] text-slate-200">{k.toUpperCase()}</dt><dd className="mt-0.5 text-xs">{v}</dd></div>
              ))}
            </dl>
            <p className="mt-3 text-xs">Setup: <A href="/guide#first-session">first session → Real hardware</A>. Full notes in docs/REAL_HARDWARE.md and docs/CAMERA_SETUP.md.</p>
          </More>
        </div>
      </Section>

      <Section id="modes" n={3} title="Choose a mode" lead="Four ways to run it. Each result is labelled with the mode that produced it.">
        <div className="grid gap-3 md:grid-cols-2">
          {MODES.map(m => (
            <HudPanel as="div" key={m.id} className="min-w-0">
              <div className="font-orbitron text-sm font-semibold text-slate-100">{m.title}</div>
              <div className="mt-1 font-mono text-[10px] text-warn-amber/80">LABEL: {m.label}</div>
              <p className="mt-2 text-xs text-slate-400"><b className="text-slate-300">Needs:</b> {m.needs}</p>
              <p className="mt-1 text-xs text-slate-400">{m.how}</p>
              {m.link && <p className="mt-2 text-xs"><A href={m.link.href}>Open {m.link.label} →</A></p>}
              {m.cmd && <details className="mt-2 text-xs text-slate-400"><summary className="cursor-pointer text-slate-300">Mac command</summary><CopyCommand cmd={BACKEND_DIR} /><CopyCommand cmd={m.cmd} /></details>}
            </HudPanel>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          The <b className="text-slate-300">60-second demo</b> opens Mission Control with <code>/dashboard?mode=demo</code>.
          Without hardware, Simulation and Recorded video cover the whole pipeline in the browser.
        </p>
      </Section>

      <Section id="first-session" n={4} title="Run your first session" lead="Pick a source. Each one goes through the same seven steps: select source → connect camera → verify → calibrate → preview → run tracking → review telemetry.">
        <FirstSessionWizard />
      </Section>

      <Section id="screen" n={5} title="Understand the screen" lead="The tracker state tells you what the system believes; the numbers tell you how much to trust it.">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {STATES.map(([s, tone, meaning]) => (
            <div key={s} className={`p-3 ${TILE}`}>
              <Chip tone={TONE[tone]}>{s}</Chip>
              <p className="mt-2 text-xs leading-snug text-slate-400">{meaning}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-2">
          {METRICS.map(([key, where]) => {
            const g = GLOSSARY[key];
            return (
              <More key={key} summary={g.term}>
                <p>{g.short}</p>
                {g.more && <p className="mt-1">{g.more}</p>}
                <p className="mt-1 text-xs text-slate-500">Where: {where}</p>
              </More>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">Hardware states: PREVIEW (no motion) → ARMED by TRACK → HOLD (PWM on) on loss or dropout → SAFE_STOP on a fault; E-STOP latches.</p>
      </Section>

      <Section id="benchmark" n={6} title="SIH benchmark: feeding the provided video" lead="Benchmark Performance-2 bypasses the PTZ camera: the provided ~30 FPS MP4 is the input to coarse pointing. Nothing is steered.">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-300">
          <li>Open <A href={LINKS.benchmark.href}>/benchmark</A> (or <A href={LINKS.mp4.href}>Mission Control → MP4</A>).</li>
          <li>Choose the provided MP4. It is decoded with its own timestamps; each frame goes to the same detector and tracker as a live camera.</li>
          <li>The PTZ is bypassed: no gimbal or virtual PTZ is driven (a recording cannot be steered); the output is the per-frame detection and coarse-pointing estimate.</li>
          <li>Add the ground-truth CSV/JSON if one is provided. Accuracy is scored from those reference labels; without them the run reports FPS, detections and processing time.</li>
          <li>Compare the original and tracked frames, then open the run report (JSON / CSV / NDJSON).</li>
        </ol>
        <div className="mt-4">
          <More summary="Same video through the Python backend (optional)">
            <p>Writes annotated.mp4, telemetry.csv, trajectory and summary.json to runs/video-*; commands go to a virtual ESP32 and are advisory.</p>
            <CopyCommand cmd={BACKEND_DIR} /><CopyCommand cmd={CMD.videoCli} />
          </More>
        </div>
      </Section>

      <Section id="evidence" n={7} title="Evidence: run, record, replay, metrics, report" lead="A result you can re-check, not a screenshot.">
        <div className="grid gap-3 md:grid-cols-2">
          <HudPanel as="div" className="text-xs leading-relaxed text-slate-400">
            <div className="font-orbitron text-sm text-slate-100">Simulation campaigns</div>
            <p className="mt-2"><A href={LINKS.evidence.href}>Mission Control → Evidence</A>: paired baseline vs Adaptive Tracker results with 95 % intervals, failure list, <b>Re-simulate to failure frame</b> and <b>Recompute &amp; verify</b> (0 differences expected). The hosted site reads a static export (campaign summaries, failure tables, 2 replayable failure runs per arm × failure class) and shows the stored verification; a fresh recompute needs the local web backend.</p>
            <CopyCommand cmd={CMD.webLaunch} />
          </HudPanel>
          <HudPanel as="div" className="min-w-0 text-xs leading-relaxed text-slate-400">
            <div className="font-orbitron text-sm text-slate-100">Hardware and phone runs</div>
            <p className="mt-2">Each demo_phone.py run writes runs/phone-*: run.json (kind, commit, config_sha256, camera, profile), telemetry.csv, frames.csv, darkhorse.jsonl, tracker_inputs.jsonl, serial_wire.log, annotated.mp4.</p>
            <p className="mt-2">Replay re-runs the tracker on the recorded inputs: exit 0 = IDENTICAL, 1 = DIFFERENT (first diverging frame), 2 = bad input.</p>
            <CopyCommand cmd={CMD.replay} /><CopyCommand cmd={CMD.report} />
          </HudPanel>
        </div>
      </Section>

      <Section id="walkthrough" n={8} title="Evaluator walkthrough" lead="Fourteen steps, in the order a judge would ask. Open each for what is happening, why it matters, what is measured, and where to see it.">
        <ol className="space-y-2">
          {WALKTHROUGH.map((s, k) => (
            <li key={s.title}>
              <More summary={<><span className="font-mono text-cyan-200/60">{String(k + 1).padStart(2, '0')}</span> {s.title}</>}>
                <dl className="space-y-2">
                  <div><dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500">WHAT IS HAPPENING</dt><dd>{s.what}</dd></div>
                  <div><dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500">WHY IT MATTERS</dt><dd>{s.why}</dd></div>
                  <div><dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500">WHAT IS MEASURED</dt><dd>{s.measured}</dd></div>
                </dl>
                <p className="mt-2"><A href={s.see.href}>See it: {s.see.label} →</A></p>
              </More>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="glossary" n={9} title="Glossary" lead="The same definitions as the “?” tips across the app.">
        <More summary={`All ${Object.keys(GLOSSARY).length} terms`}>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {Object.entries(GLOSSARY).map(([k, g]) => (
              <div key={k}><dt className="text-[13px] text-slate-200">{g.term}</dt><dd className="text-xs">{g.short}{g.more ? ` ${g.more}` : ''}</dd></div>
            ))}
          </dl>
        </More>
      </Section>

      <Section id="troubleshooting" n={10} title="Troubleshooting" lead="Commands run on the Mac, in the backend folder, unless they start with node / npm (web app folder).">
        <CopyCommand cmd={BACKEND_DIR} />
        <div className="mt-3 space-y-2">
          {TROUBLE.map(t => (
            <div key={t.id} id={`t-${t.id}`} className="scroll-mt-32">
              <More summary={t.title}>
                <dl className="space-y-2">
                  <div><dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500">WHAT HAPPENED</dt><dd>{t.what}</dd></div>
                  <div><dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500">WHY</dt><dd>{t.why}</dd></div>
                  <div><dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500">WHAT TO DO</dt><dd>{t.fix}</dd></div>
                </dl>
                {t.cmds?.map(c => <CopyCommand key={c} cmd={c} />)}
              </More>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
