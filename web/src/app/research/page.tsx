/**
 * Methodology (route /research, nav label "Methodology").
 *
 * Describes the CURRENT implementation: the web Darkhorse (CGT) tracker, the T1-C+ search
 * study, the PS feasibility envelope, and the phone-camera / ESP32 hardware backend.
 * Content and every labelled claim live in src/components/methodology/data.ts, which also
 * feeds the claim-audit table in docs/METHODOLOGY.md.
 *
 * Server shell; the interactive parts are client islands: ArchitectureDiagram (hero console),
 * SectionNav, MethodControls and TraceTabs (components/methodology/interactive.tsx).
 */
import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUp, BookOpen, CodeXml, FlaskConical, Gauge, Microscope, ShieldCheck, TrendingUp, TriangleAlert, type LucideIcon } from 'lucide-react';
import HelpTip from '@/components/guide/HelpTip';
import { HudPanel, Reveal, ScanLine, StatusDot } from '@/components/ui/fx';
import ArchitectureDiagram from '@/components/methodology/ArchitectureDiagram';
import { MethodControls, SectionNav, TraceTabs } from '@/components/methodology/interactive';
import { ClaimList, Kicker, LabelLegend, MethodCard, P, Section, Status, Tag } from '@/components/methodology/parts';
import css from '@/components/methodology/methodology.module.css';
import {
  BASELINE_CHAIN, BENCHMARK, DARKHORSE_CHAIN, DESIGN_SPACE, LIMITATIONS, METHODS, PS_REQUIREMENTS, TRACEABILITY, WHY_CLAIMS,
  type Trace,
} from '@/components/methodology/data';

export const metadata: Metadata = {
  title: 'Methodology | OptiTrack',
  description: 'How OptiTrack performs coarse alignment for mobile FSOC (SIH26169): architecture, Adaptive Tracker, search, feasibility, hardware pipeline, evidence and limitations.',
};

const TOC: [string, string][] = [
  ['problem', 'Problem'], ['architecture', 'Architecture'], ['why', 'Why the Adaptive Tracker?'], ['method', 'Method A-V'],
  ['traceability', 'Why these features exist'], ['design-space', 'Design-space review'], ['benchmarking', 'Benchmarking'], ['limitations', 'Limitations'],
];
const LINKS = [
  { href: '/guide', text: 'Guide', icon: <BookOpen size={14} /> },
  { href: '/benchmark', text: 'Benchmark', icon: <FlaskConical size={14} /> },
  { href: '/dashboard', text: 'Mission Control', icon: <Gauge size={14} /> },
];

export default function MethodologyPage() {
  return (
    <div className="relative z-10 mx-auto max-w-[1240px] px-4 py-10 sm:px-6 lg:px-8">
      {/* ------------------------------------------------------------- hero */}
      <header className="relative mb-14">
        <div aria-hidden className="pointer-events-none absolute -inset-x-4 -top-10 h-[520px] bg-[radial-gradient(ellipse_at_top_right,rgba(0,212,255,0.10),transparent_55%),radial-gradient(ellipse_at_20%_10%,rgba(0,255,136,0.05),transparent_45%)] sm:-inset-x-6 lg:-inset-x-8" />
        <ArchitectureDiagram>
          <div className="flex h-full flex-col">
            <div className="mb-3 flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-plasma-blue/75">
              <StatusDot tone="cyan" pulse />SIH26169 · METHODOLOGY · CURRENT IMPLEMENTATION
            </div>
            <h1 className="mb-4 font-orbitron text-[28px] font-bold leading-[1.12] text-star-white sm:text-4xl xl:text-[44px]">
              Coarse alignment for{' '}
              <span className="bg-gradient-to-r from-cyan-200 via-plasma-blue to-lock-green bg-clip-text text-transparent">mobile FSOC terminals</span>
            </h1>
            <p className="max-w-2xl text-[14.5px] leading-relaxed text-star-white/65">
              How OptiTrack finds, tracks, loses and re-finds an optical beacon: the shared loop, the Adaptive
              Tracker (consistency-governed tracking: physical and statistical gates, adaptive noise, estimate-based
              lock), the search study, the PS feasibility envelope and the phone-camera / ESP32 rig. Every
              number carries a label and the preserved source it comes from.
            </p>
            <nav className="mt-6 flex flex-wrap gap-2" aria-label="Related pages">
              {LINKS.map(l => (
                <Link key={l.href} href={l.href} className="inline-flex items-center gap-1.5 rounded-md border border-plasma-blue/30 bg-plasma-blue/[0.08] px-3.5 py-2 text-[12.5px] font-medium text-plasma-blue shadow-[0_0_20px_-10px_rgba(0,212,255,0.8)] transition-colors hover:border-plasma-blue/60 hover:bg-plasma-blue/15">
                  {l.icon}{l.text}
                </Link>
              ))}
            </nav>
            <ScanLine className="my-7" />
            <HudPanel as="div" title={<span className="text-cyan-300/80">THE PROBLEM · SIH26169</span>} className="mb-4">
              <p className="text-[13.5px] leading-relaxed text-star-white/75">
                A free-space optical link is carried by a very narrow beam, so before fine pointing can take over, a
                coarse stage must keep the remote terminal inside the camera field of view. SIH26169 asks for that
                stage in software: observe the scene, acquire and detect the beacon, estimate its position, and
                continuously re-point a virtual pan-tilt camera, under noise, jitter, atmosphere and platform motion.
              </p>
            </HudPanel>
            <HudPanel as="div" title="CLAIM LABELS">
              <LabelLegend />
              <p className="mt-3.5 border-t border-white/[0.06] pt-3 text-[11.5px] leading-relaxed text-star-white/50">
                Tracker performance numbers come from closed-loop runs of the virtual system on the PS profile unless
                labelled MEASURED. Rig rows come from the cardboard backup gimbal with a phone camera; closed-loop
                tracking now also runs live on the final 3D-printed gimbal (ESP32 firmware, phone camera at 30 fps).
              </p>
            </HudPanel>
          </div>
        </ArchitectureDiagram>
      </header>

      <div className="lg:grid lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-10">
        <SectionNav items={TOC} />
        <div className="min-w-0">
          {/* ---------------------------------------------------------- problem */}
          <Section id="problem" n="01" title="Problem" tips={['COARSE_POINTING']}>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_1fr]">
              <div>
                <P>
                  The software must also run as a standalone application, generate its own performance log, and for
                  <strong className="text-star-white/90"> Benchmark Performance-2</strong> bypass its PTZ camera and take
                  the evaluators&apos; MP4 files as input to the same coarse pointing system.
                </P>
                <P className="text-star-white/55">
                  OptiTrack keeps both paths on one loop: the virtual camera and MP4 files for the PS benchmarks, and a
                  real phone camera driving an ESP32 pan/tilt rig to show the same tracker on hardware.
                </P>
              </div>
              <HudPanel as="div" title={<span className="text-signal-gold/85">WHAT THE PS REQUIRES</span>}>
                <ClaimList claims={PS_REQUIREMENTS} />
              </HudPanel>
            </div>
          </Section>

          {/* ----------------------------------------------------- architecture */}
          <Section id="architecture" n="02" title="Architecture">
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.2fr_1fr]">
              <div>
                <P>
                  One loop runs per frame. Frames arrive from the phone over USB or from a benchmark MP4 (the simulation
                  renders into the same boundary), pass the detector, then two gates before the Kalman update: is the
                  candidate physically possible, and is it statistically consistent with the prediction? The state
                  machine decides lock on the estimate, the search supervisor handles loss, and the controller turns the
                  error into pan/tilt commands that the ESP32 executes.
                </P>
                <P>
                  With the phone on the gimbal the loop is closed physically: moving the servos moves the next frame. On
                  an MP4 the camera cannot move, so commands are advisory and lock is persistent measurement association.
                </P>
                <P>
                  The parallel services read the loop without being part of the decision chain, except calibration,
                  which converts between pixels, real degrees and servo degrees.
                </P>
                <a href="#loop" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-plasma-blue hover:underline">
                  <ArrowUp size={13} /> Interactive architecture diagram
                </a>
              </div>
              <HudPanel as="div" title="THREE EXPLICIT SWITCHES (recorded in every run)">
                <ul className="space-y-2.5 text-[12.5px] leading-snug text-star-white/70">
                  <li><b className="text-star-white/90">Tracker:</b> baseline (default, unchanged) or adaptive <HelpTip term="CGT" /></li>
                  <li><b className="text-star-white/90">Search:</b> spiral (default), hybrid / lawnmower / auto (experimental), hold</li>
                  <li><b className="text-star-white/90">Run mode:</b> SIMULATION, RECORDED, PHONE_USB, MAC_WEBCAM (explicit only), REAL_HARDWARE (only with a serial port that answered HELLO)</li>
                </ul>
              </HudPanel>
            </div>
          </Section>

          {/* ------------------------------------------------------------- why */}
          <Section id="why" n="03" title="Why the Adaptive Tracker?" tour="meth-why">
            <HudPanel as="div" className="sm:!p-5">
              <div className="space-y-7">
                <Lane label="BASELINE" steps={BASELINE_CHAIN.map(step => ({ step }))} />
                <Lane label="ADAPTIVE TRACKER" dh steps={DARKHORSE_CHAIN} />
              </div>
              <div className="mt-7 border-t border-white/[0.06] pt-5">
                <P>
                  The baseline trusts every detection that passes one per-axis gate and declares lock after a frame
                  count. The Adaptive Tracker separates <em>could this be the beacon?</em> from <em>does it agree with the
                  estimate?</em>, lets the measurement noise follow observed jitter, locks on the estimate with its
                  uncertainty, keeps the posterior through short losses, labels which PS thresholds are reachable, and
                  leaves a replayable record. The baseline stays selectable and unchanged.
                </P>
                <ClaimList claims={WHY_CLAIMS} />
              </div>
            </HudPanel>
          </Section>

          {/* ---------------------------------------------------------- method */}
          <Section id="method" n="04" title="Method A-V">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <nav aria-label="Methods A to V" className="flex flex-wrap gap-1">
                {METHODS.map(m => (
                  <a key={m.id} href={`#m-${m.id}`} title={m.title}
                    className="flex h-7 w-7 items-center justify-center rounded border border-white/10 font-mono text-[11px] text-star-white/55 transition-colors hover:border-cyan-300/50 hover:bg-cyan-300/[0.06] hover:text-cyan-100">
                    {m.id}
                  </a>
                ))}
              </nav>
              <MethodControls />
            </div>
            <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-2">
              {METHODS.map(m => <MethodCard key={m.id} m={m} />)}
            </div>
          </Section>

          {/* ---------------------------------------------------- traceability */}
          <Section id="traceability" n="05" title="Why these features exist" tour="meth-trace">
            <P className="text-star-white/55">
              Each feature traces from a preserved research observation to the engineering problem, the code, the
              measured effect and its verification status (preserved research notes, 2026-09-29). A feature
              with no measured benefit is reported as such.
            </P>
            <TraceTabs labels={TRACEABILITY.map(t => t.feature)}>
              {TRACEABILITY.map(tr => <TracePanel key={tr.feature} tr={tr} />)}
            </TraceTabs>
          </Section>

          {/* ---------------------------------------------------- design space */}
          <Section id="design-space" n="06" title="Design-space review">
            <P className="text-star-white/55">
              What public SIH26169 implementations were observed to do, next to the approach OptiTrack took. This is
              not a ranking and does not compare scores; metric definitions and geometry differ between projects.
            </P>
            <div className="mb-4 flex items-start gap-2 text-[11.5px] text-star-white/50">
              <Tag l="SOURCE-REPORTED" />
              <span className="min-w-0 [overflow-wrap:anywhere]">Observations from COMPETITOR_VIDEO_INSIGHTS.md, _raw/INDEPENDENT_GITHUB_YT_FINDINGS.md and COMPETITOR_FEATURE_GAP_MATRIX.md (sampled frames every 10 s, shallow code reads), plus one visit to a public site on 2026-09-30. Per-source accounting: docs/COMPETITOR_FEATURE_ACCOUNTING.md.</span>
            </div>
            <HudPanel as="div" className="!p-0 overflow-hidden">
              <table className="w-full border-collapse text-left">
                <thead className="hidden md:table-header-group">
                  <tr className="border-b border-white/[0.08] bg-white/[0.03] font-mono text-[10px] tracking-[0.12em] text-star-white/45">
                    <th scope="col" className="w-[190px] px-4 py-2.5 font-normal">FEATURE</th>
                    <th scope="col" className="px-4 py-2.5 font-normal">OBSERVED IN PUBLIC IMPLEMENTATIONS</th>
                    <th scope="col" className="px-4 py-2.5 font-normal text-plasma-blue/70">OPTITRACK APPROACH</th>
                  </tr>
                </thead>
                <tbody>
                  {DESIGN_SPACE.map(d => (
                    <tr key={d.feature} className="block border-b border-white/[0.05] px-4 py-3 transition-colors last:border-0 hover:bg-white/[0.025] md:table-row md:p-0">
                      <th scope="row" className="block text-[13px] font-semibold text-star-white md:table-cell md:px-4 md:py-3 md:align-top">{d.feature}</th>
                      <td className="mt-1.5 block text-[12.5px] leading-snug text-star-white/60 md:mt-0 md:table-cell md:px-4 md:py-3 md:align-top">
                        <b className="mr-1 font-mono text-[9.5px] font-normal text-star-white/35 md:hidden">OBSERVED</b>{d.observed}
                      </td>
                      <td className="mt-1.5 block text-[12.5px] leading-snug text-star-white/85 md:mt-0 md:table-cell md:border-l md:border-plasma-blue/15 md:bg-plasma-blue/[0.025] md:px-4 md:py-3 md:align-top">
                        <b className="mr-1 font-mono text-[9.5px] font-normal text-plasma-blue/60 md:hidden">OPTITRACK</b>{d.approach}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </HudPanel>
          </Section>

          {/* ---------------------------------------------------- benchmarking */}
          <Section id="benchmarking" n="07" title="Benchmarking">
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
              {BENCHMARK.map((b, i) => (
                <Reveal key={b.title} delay={(i % 2) * 0.06}>
                  <HudPanel as="div">
                    <article>
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <h3 className="text-[14.5px] font-semibold text-star-white">{b.title}</h3>
                        <Status>{b.status}</Status>
                      </div>
                      <P className="!text-[13px]">{b.body}</P>
                      <ClaimList claims={b.claims} dense />
                      {b.href && (
                        <Link href={b.href} className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-plasma-blue hover:underline">
                          Open {b.href} <ArrowRight size={13} />
                        </Link>
                      )}
                    </article>
                  </HudPanel>
                </Reveal>
              ))}
            </div>
          </Section>

          {/* ----------------------------------------------------- limitations */}
          <Section id="limitations" n="08" title="Limitations">
            <HudPanel as="div" className="overflow-hidden sm:!p-5">
              <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-warn-amber/60 to-transparent" />
              <ClaimList claims={LIMITATIONS} />
            </HudPanel>
          </Section>

          <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/8 pt-6">
            <p className="max-w-xl text-[11px] leading-relaxed text-star-white/40">
              The claim audit (claim, source, label) for this page is in <code className="code">docs/METHODOLOGY.md</code>.
              Content source: <code className="code">src/components/methodology/data.ts</code>.
            </p>
            <Link href="/dashboard" className="flex items-center gap-2 rounded-lg border border-plasma-blue/35 bg-plasma-blue/12 px-5 py-2.5 text-sm font-semibold text-plasma-blue transition-colors hover:bg-plasma-blue/20">
              Open Mission Control <ArrowRight size={15} />
            </Link>
          </footer>
        </div>
      </div>
    </div>
  );
}

/** One lane of the Why-Darkhorse pipeline: nodes reveal stage by stage, connectors carry a flowing dash. */
function Lane({ label, steps, dh = false }: { label: string; steps: { step: string; where?: string }[]; dh?: boolean }) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-2.5">
        <StatusDot tone={dh ? 'lock' : 'muted'} pulse={dh} />
        <span className={`font-mono text-[10px] tracking-[0.18em] ${dh ? 'text-lock-green/85' : 'text-star-white/50'}`}>{label}</span>
        <span aria-hidden className={`h-px flex-1 bg-gradient-to-r ${dh ? 'from-lock-green/40' : 'from-white/15'} to-transparent`} />
      </div>
      <ol className="grid grid-cols-2 gap-x-5 gap-y-3 overflow-hidden py-1 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
        {steps.map((s, i) => (
          <li key={s.step} className="relative">
            <Reveal delay={(dh ? 0.3 : 0) + i * 0.08} y={8} className="h-full">
              <div className={`h-full rounded-md border px-3 py-2.5 ${dh
                ? 'border-lock-green/35 bg-lock-green/[0.06] shadow-[0_0_20px_-12px_rgba(0,255,136,0.9)]'
                : 'border-white/15 bg-white/[0.03]'}`}>
                <div className={`font-mono text-[9px] ${dh ? 'text-lock-green/55' : 'text-star-white/35'}`}>{String(i + 1).padStart(2, '0')}</div>
                <div className={`text-[12.5px] font-semibold leading-snug ${dh ? 'text-lock-green' : 'text-star-white/80'}`}>{s.step}</div>
                {s.where && <div className="mt-1 [overflow-wrap:anywhere] font-mono text-[9.5px] leading-snug text-star-white/40">{s.where}</div>}
              </div>
            </Reveal>
            {i < steps.length - 1 && (
              <span aria-hidden className={`absolute left-full top-1/2 h-px w-5 ${css.flowX} ${dh ? 'text-lock-green/70' : 'text-star-white/30'}`} />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

const TRACE_STEPS: [string, LucideIcon, (t: Trace) => ReactNode][] = [
  ['Research observation', Microscope, t => <ClaimList claims={[t.observation]} dense />],
  ['Engineering problem', TriangleAlert, t => <span className="text-star-white/75">{t.problem}</span>],
  ['Implementation', CodeXml, t => <span className="[overflow-wrap:anywhere] text-star-white/75">{t.implementation}</span>],
  ['Measurable benefit', TrendingUp, t => <ClaimList claims={[t.benefit]} dense />],
  ['Verification', ShieldCheck, t => <span className="text-star-white/75">{t.verification}</span>],
];

/** One traceability chain: research observation -> problem -> implementation -> benefit -> verification. */
function TracePanel({ tr }: { tr: Trace }) {
  return (
    <HudPanel as="div" className="sm:!p-5">
      <article>
        <h3 className="mb-4 font-orbitron text-[15px] font-bold tracking-wide text-star-white">{tr.feature}</h3>
        <ol className="relative">
          <span aria-hidden className={`absolute bottom-4 left-[13px] top-4 w-px bg-gradient-to-b from-cyan-300/70 via-plasma-blue/40 to-lock-green/60 ${css.traceLine}`} />
          {TRACE_STEPS.map(([k, Icon, body], i) => (
            <li key={k} className={`relative flex gap-4 pb-5 last:pb-0 ${css.traceStep}`} style={{ '--i': i } as CSSProperties}>
              <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cyan-300/40 bg-[#070b18] text-cyan-200 shadow-[0_0_12px_-4px_rgba(103,232,249,0.7)]">
                <Icon size={13} aria-hidden />
              </span>
              <div className="min-w-0 pt-0.5 text-[12.5px] leading-snug">
                <Kicker className="!mb-1 !text-[9.5px]">{k.toUpperCase()}</Kicker>
                {body(tr)}
              </div>
            </li>
          ))}
        </ol>
      </article>
    </HudPanel>
  );
}
