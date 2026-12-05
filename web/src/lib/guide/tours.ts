/**
 * Scout's scripts: the "What do you want to do?" launcher and one spotlight tour per page.
 * Scout is a scripted guide - every line here must be true of the current app (checked against the page code,
 * /guide content and docs). A step whose `anchor` (data-tour="...") is not on the page, or is hidden at this
 * screen width, is skipped. `anchor: null` = a centred step with no spotlight.
 * Check: node src/components/companion/tourMath.check.mjs
 */
import type { Placement } from '@/components/companion/tourMath';
import type { CameraPreset } from '@/components/three/CodexSceneMount';

export type ScoutMood = 'idle' | 'happy' | 'excited' | 'focused' | 'thinking' | 'concerned' | 'pointing';
export type TourStep = {
  id: string; anchor: string | null; title: string; body: string; placement?: Placement; mood?: ScoutMood;
  /** Landing page only: fly the 3-D camera to this object when the step opens (existing setPerspective API). */
  perspective?: CameraPreset;
};

export type LaunchItem = {
  id: string; title: string; blurb: string; tag: string; tone: 'lock' | 'warn' | 'alert' | 'info' | 'cyan' | 'muted';
  href?: string; also?: { href: string; label: string }; action?: 'tour' | 'dismiss';
};

export const LAUNCH: LaunchItem[] = [
  { id: 'demo', title: 'Watch the 60-second demo', tag: 'SIMULATION', tone: 'warn', href: '/dashboard?mode=demo',
    blurb: 'A captioned run in Mission Control: the tracker finds the beacon, loses it under jitter and occlusion, and finds it again.' },
  { id: 'bench', title: 'Run the SIH benchmark video', tag: 'REAL VIDEO', tone: 'info', href: '/benchmark',
    blurb: 'Feed the provided MP4 (or one of three real beacon recordings) straight to the tracker. The PTZ is bypassed.' },
  { id: 'rig', title: 'Connect my phone + gimbal', tag: 'HARDWARE', tone: 'alert', href: '/dashboard#gimbal', also: { href: '/guide#hardware', label: 'Setup steps' },
    blurb: 'Phone camera → Mac backend → ESP32 servos. It starts in PREVIEW; nothing moves until you press TRACK.' },
  { id: 'mc', title: 'Explore Mission Control', tag: 'CONSOLE', tone: 'cyan', href: '/dashboard',
    blurb: 'Every mode in one console: Real Camera, MP4, simulation, Adaptive A/B, Demo, Evidence and Gimbal (ESP32).' },
  { id: 'method', title: 'Understand the method', tag: 'READ', tone: 'muted', href: '/research',
    blurb: 'The loop from frame to servo, why the Adaptive Tracker gates and retains its estimate, and the evidence behind each feature.' },
  { id: 'tour', title: 'Take the guided tour', tag: '≈ 1 MIN', tone: 'lock', action: 'tour',
    blurb: 'I walk you through this page step by step. On the Mission page that includes what the 3-D model shows.' },
  { id: 'look', title: 'Just look around', tag: 'NO TOUR', tone: 'muted', action: 'dismiss',
    blurb: 'Close me and explore on your own. “Ask Scout” (or GUIDE on the Mission page) brings me back.' },
];

const landing: TourStep[] = [
  { id: 'hello', anchor: null, mood: 'happy', title: 'Welcome to the Mission view',
    body: 'This is a 3-D scene of a free-space optical link in space. I will point out what matters in about a minute. Next / Back (or the arrow keys) to move, Esc to stop.' },
  { id: 'terminal', anchor: 'hero-scene', placement: 'corner', mood: 'pointing', perspective: 'spacecraft', title: 'The optical terminal',
    body: 'I am flying the camera to OPTITRACK LLCD. Its head sits on a two-axis gimbal: an azimuth ring (pan) and an elevation yoke (tilt). Every frame the scene aims its cyan aperture at the receiver: the same pan/tilt job our real rig does with a phone camera and two servos.' },
  { id: 'beacon', anchor: 'hero-scene', placement: 'corner', mood: 'pointing', perspective: 'beacon', title: 'The beacon and the optical link',
    body: 'At the other end is the DSN BEACON, the receiver node. The cyan beam with travelling pulses is the optical link. On the real rig the beacon is a laser spot, and the job is to keep it in the camera’s view so the link can hold while things move.' },
  { id: 'context', anchor: 'hero-scene', placement: 'corner', mood: 'thinking', perspective: 'orbit', title: 'Context, not telemetry',
    body: 'Earth, the Moon, Artemis II, the survey relay and the asteroid are spatial context. Only the terminal and the beacon are modelled by the tracking simulation. Drag to orbit, scroll or pinch to zoom, click an object to fly to it.' },
  { id: 'status', anchor: 'hero-status', placement: 'right', mood: 'focused', title: 'Mission status: a live simulation',
    body: 'These numbers come from the tracking engine running in your browser right now: track state, quality and boresight error. SELECTED OBJECT says MODELLED or CONTEXT, so a context object never borrows the beacon’s numbers. All of it is SIMULATED.' },
  { id: 'objects', anchor: 'hero-objects', placement: 'top', mood: 'pointing', title: 'Jump to any object',
    body: 'Click a name to fly there. A cyan dot means the simulation models it (terminal, beacon); a grey dot means context only.' },
  { id: 'tools', anchor: 'hero-tools', placement: 'left', mood: 'pointing', title: 'View tools',
    body: 'Home view, focus on the selection, zoom, and show or hide the panels. These change only what is on screen, never the simulation.' },
  { id: 'transport', anchor: 'hero-transport', placement: 'top', mood: 'focused', title: 'Run, pause, step',
    body: 'This one drives the tracking loop itself: pause it, advance a single 16.67 ms step, or reset it. The timeline next to it follows the loop as it runs.' },
  { id: 'problem', anchor: 'evaluate', placement: 'top', mood: 'focused', title: 'The problem: SIH26169',
    body: 'Coarse alignment for mobile free-space optical links: bring the remote beacon into the field of view, keep it centred while the platform moves, and reacquire it after a loss. These cards say what each part demonstrates.' },
  { id: 'next', anchor: 'evaluate-actions', placement: 'top', mood: 'excited', title: 'Where to go next',
    body: 'Start the guided demo (simulation), try a real beacon video, open Mission Control, read the method, or check the evidence. The evaluator guide has every step in detail.' },
  { id: 'bye', anchor: null, mood: 'excited', title: 'That’s the tour!',
    body: 'You can bring me back any time with GUIDE (top right here) or “Ask Scout” on the other pages. I am a scripted guide: no AI chat and no live data of my own.' },
];

const dashboard: TourStep[] = [
  { id: 'hello', anchor: null, mood: 'happy', title: 'Mission Control',
    body: 'One console for every way to run OptiTrack. Every result is labelled with the mode that produced it: VIRTUAL, RECORDED, LIVE or EVIDENCE.' },
  { id: 'modes', anchor: 'mc-modebar', placement: 'bottom', mood: 'pointing', title: 'Pick a mode',
    body: 'Modes are grouped LIVE, RECORDED, VIRTUAL and EVIDENCE. New here? Demo is the easiest start (virtual engine, nothing to install). The MODE line under the buttons says what the selected mode does and does not do.' },
  { id: 'workspace', anchor: 'mc-workspace', placement: 'top', mood: 'focused', title: 'The workspace',
    body: 'Everything here belongs to the mode you picked: camera or video panels, controls and telemetry. Switching mode swaps the whole workspace, so numbers never mix between sources.' },
  { id: 'state', anchor: 'mc-state-card', placement: 'left', mood: 'focused', title: 'Adaptive Tracker state card',
    body: 'One compact read of the loop for the current step: tracker state, the action it is taking (TRACK, HOLD or SEARCH) and the numbers behind it. A dash means the value is not available; nothing is guessed.' },
  { id: 'gimbal', anchor: 'mc-gimbal', placement: 'bottom', mood: 'pointing', title: 'The real rig: Gimbal (ESP32)',
    body: 'Phone camera on the pan/tilt gimbal, an ESP32 driving two servos, run by the backend on your Mac (a website cannot reach USB). It starts in PREVIEW and nothing moves until TRACK. HOLD keeps the servos powered in place; E-STOP latches.' },
  { id: 'evidence', anchor: 'mc-evidence', placement: 'bottom', mood: 'thinking', title: 'Evidence',
    body: 'Paired baseline vs Adaptive Tracker campaign results with 95 % intervals, a failure list, re-simulate to the failure frame, and Recompute & verify. The hosted site shows a static export with 2 replayable failure runs per arm × failure class and the stored verification; a fresh recompute needs the local backend.' },
  { id: 'bye', anchor: null, mood: 'excited', title: 'You’re set',
    body: 'Stuck on hardware? “Something’s not working” in my menu opens the troubleshooting list. Every term with a “?” has a plain-language definition.' },
];

const benchmark: TourStep[] = [
  { id: 'hello', anchor: null, mood: 'happy', title: 'The Benchmark Lab',
    body: 'This is Benchmark Performance-2 from the problem statement: the supplied MP4 goes straight to coarse pointing. Every frame is decoded, detected, tracked and logged in this browser; nothing is uploaded.' },
  { id: 'library', anchor: 'bench-library', placement: 'bottom', mood: 'pointing', title: 'Pick a video',
    body: 'Three recordings from the real phone camera, each with stored baseline and Adaptive Tracker results (MEASURED offline). Press RUN on one, or choose your own MP4 such as the SIH benchmark video.' },
  { id: 'runner', anchor: 'bench-runner', placement: 'top', mood: 'focused', title: 'Raw video | tracked video',
    body: 'The original frame and the tracked frame side by side. The PTZ is bypassed: a recording cannot be steered, so the output is the per-frame detection and pointing estimate.' },
  { id: 'compliance', anchor: 'bench-compliance', placement: 'top', mood: 'thinking', title: 'PS compliance',
    body: 'Each requirement quoted from the problem statement next to the measured value. PASS only where a measured value meets the threshold; INFEASIBLE UNDER ASSUMPTIONS names its assumption. Accuracy is scored from reference labels when they are loaded.' },
  { id: 'report', anchor: 'bench-report', placement: 'top', mood: 'excited', title: 'Report & evidence',
    body: 'Generate a Markdown + JSON report, download the per-frame CSV, replay the video to confirm the result is IDENTICAL, or load a ground-truth reference (evaluation only; it never reaches the tracker).' },
];

const research: TourStep[] = [
  { id: 'hello', anchor: null, mood: 'happy', title: 'Methodology',
    body: 'How the tracker decides, and why. Each claim here is labelled with how it was verified.' },
  { id: 'diagram', anchor: 'meth-diagram', placement: 'right', mood: 'pointing', title: 'The loop, one frame at a time',
    body: 'Frame → detection → physical plausibility gate → NIS gate → Kalman estimate → uncertainty → track / predict / lost → search → control → ESP32 → pan / tilt. The side services read the loop without steering it, except calibration, which converts pixels and degrees.' },
  { id: 'why', anchor: 'meth-why', placement: 'top', mood: 'focused', title: 'Why the Adaptive Tracker?',
    body: 'Baseline and Adaptive Tracker side by side. The Adaptive Tracker separates “could this be the beacon?” from “does it agree with the estimate?”, locks on the estimate and keeps it through short losses. The baseline stays selectable and unchanged.' },
  { id: 'trace', anchor: 'meth-trace', placement: 'top', mood: 'thinking', title: 'Why these features exist',
    body: 'Each feature traces from a research observation to the problem, the code, the measured effect and its verification status. A feature with no measured benefit is reported as such.' },
];

const guide: TourStep[] = [
  { id: 'start', anchor: 'guide-start', placement: 'bottom', mood: 'happy', title: 'Start here',
    body: 'Pick what you want to do; each card jumps straight to the right page. Short answers come first on this page; the detail sits behind the › rows.' },
  { id: 'toc', anchor: 'guide-toc', placement: 'bottom', mood: 'pointing', title: 'Jump to a section',
    body: 'Ten sections, from what OptiTrack does to troubleshooting. The bar follows you as you scroll on wider screens.' },
  { id: 'hardware', anchor: 'guide-hardware', placement: 'top', mood: 'focused', title: 'The rig and the virtual engine',
    body: 'Live software, the real 3D gimbal and the virtual engine, each with its own label. The real gimbal tracks the laser in closed loop from the Gimbal tab.' },
  { id: 'first', anchor: 'guide-first-session', placement: 'top', mood: 'pointing', title: 'Your first session',
    body: 'Choose a source (virtual engine, MP4, phone USB or the final 3D gimbal) and follow the same seven steps, with copyable commands.' },
  { id: 'walk', anchor: 'guide-walkthrough', placement: 'top', mood: 'focused', title: 'Evaluator walkthrough',
    body: 'Fourteen steps in the order a judge would ask: what is happening, why it matters, what is measured, and where to see it.' },
  { id: 'trouble', anchor: 'guide-troubleshooting', placement: 'top', mood: 'concerned', title: 'When something is not working',
    body: 'Phone not detected, camera busy, laser not detected, ESP32 port stuck, Chrome local-network permission and more: what happened, why, and what to do.' },
];

export const TOURS: Record<string, TourStep[]> = { '/': landing, '/dashboard': dashboard, '/benchmark': benchmark, '/research': research, '/guide': guide };

export function tourFor(pathname: string): TourStep[] | null {
  return TOURS[pathname.replace(/\/+$/, '') || '/'] ?? null;
}
