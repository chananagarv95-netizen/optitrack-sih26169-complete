'use client';

/**
 * Scout: OptiTrack's original guide mascot. A small hovering optical-tracking robot: round hull on a tilt yoke,
 * one large camera-lens eye whose pupil tracks the pointer (or a tour target), and a beacon antenna that glows.
 * Pure SVG + framer-motion (no per-frame React work); prefers-reduced-motion freezes it in its pose.
 *
 *   <Scout mood="pointing" gaze={angleDeg} size={72} />
 *   <Say text="Hi, I'm Scout." />      word-by-word reveal; the full text is in the DOM for screen readers
 */
import { Fragment, useEffect, useId, useRef } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import type { ScoutMood } from '@/lib/guide/tours';

export type { ScoutMood };

// top/bot = eyelid closure (0 open .. 1 shut), mouth = LED mouth path, tilt = hull tilt in degrees
const MOOD: Record<ScoutMood, { top: number; bot: number; mouth: string; tilt: number; pupil: number; look?: [number, number] }> = {
  idle: { top: 0.02, bot: 0.02, mouth: 'M53 89 Q60 92.5 67 89', tilt: 0, pupil: 1 },
  happy: { top: 0.02, bot: 0.34, mouth: 'M51 88 Q60 95 69 88', tilt: 0, pupil: 1 },
  excited: { top: 0.02, bot: 0.26, mouth: 'M50 87.5 Q60 98 70 87.5', tilt: 0, pupil: 1.2 },
  focused: { top: 0.34, bot: 0.26, mouth: 'M54 90 Q60 90.6 66 90', tilt: 0, pupil: 0.8 },
  thinking: { top: 0.2, bot: 0.02, mouth: 'M54 90.5 Q59 88.5 66 90', tilt: 5, pupil: 0.9, look: [3.6, -3.6] },
  concerned: { top: 0.24, bot: 0.02, mouth: 'M53 92 Q60 87.5 67 92', tilt: -7, pupil: 0.9 },
  pointing: { top: 0.08, bot: 0.12, mouth: 'M53 89 Q60 92.5 67 89', tilt: 0, pupil: 1 },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** CSS rotation about a point in viewBox units (transform-box: view-box), eased by a CSS transition. */
const turn = (deg: number, x: number, y: number) => ({ transform: `rotate(${deg}deg)`, transformOrigin: `${x}px ${y}px`, transformBox: 'view-box' as const, transition: 'transform .45s cubic-bezier(.34,1.4,.64,1)' });

export default function Scout({ mood = 'idle', size = 72, gaze, className = '', title }: {
  mood?: ScoutMood; size?: number;
  /** Direction to look/point at, degrees (0 = right, 90 = down). Without it the pupil follows the pointer. */
  gaze?: number | null; className?: string; title?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  const m = MOOD[mood];
  const px = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });
  const py = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });

  // Gaze: an explicit direction or the mood's own look wins; otherwise follow the pointer (skipped with reduced motion).
  useEffect(() => {
    if (gaze != null) { const a = (gaze * Math.PI) / 180; px.set(4.4 * Math.cos(a)); py.set(4.4 * Math.sin(a)); return; }
    if (m.look) { px.set(m.look[0]); py.set(m.look[1]); return; }
    px.set(0); py.set(0);
    if (reduce) return;
    const onMove = (e: PointerEvent) => {
      const r = svgRef.current?.getBoundingClientRect();
      if (!r) return;
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.47);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260) * 4.4;
      px.set((dx / d) * k); py.set((dy / d) * k);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [gaze, m.look, reduce, px, py]);

  // Antenna leans toward the gaze direction (never below horizontal); the hull leans a little with it.
  const antenna = gaze != null ? clamp(gaze + 90, -70, 70) : mood === 'thinking' ? 14 : 0;
  const tilt = gaze != null ? clamp((gaze > 90 || gaze < -90 ? -1 : 1) * 5, -5, 5) : m.tilt;
  const lively = mood === 'excited';
  const lid = { transformBox: 'fill-box' as const };

  return (
    <svg ref={svgRef} viewBox="0 0 120 132" width={size} height={size * 1.1} className={`overflow-visible ${className}`}
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <radialGradient id={`hull${uid}`} cx="38%" cy="30%" r="80%">
          <stop offset="0" stopColor="#26324f" /><stop offset="0.55" stopColor="#111933" /><stop offset="1" stopColor="#060a17" />
        </radialGradient>
        <radialGradient id={`iris${uid}`} cx="50%" cy="50%" r="55%">
          <stop offset="0" stopColor="#9ff6ff" /><stop offset="0.35" stopColor="#2cc6e8" /><stop offset="0.75" stopColor="#0a5a7a" /><stop offset="1" stopColor="#031a2a" />
        </radialGradient>
        <linearGradient id={`bezel${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9ff3ff" /><stop offset="1" stopColor="#2a8fb0" />
        </linearGradient>
        <clipPath id={`lens${uid}`}><circle cx="60" cy="62" r="15.6" /></clipPath>
      </defs>

      {/* ground shadow: stays put while Scout hovers */}
      <motion.ellipse cx="60" cy="124" rx="20" ry="3.6" fill="#5fe4ff" opacity={0.12}
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        animate={reduce ? undefined : { scaleX: [1, 0.825, 1], opacity: [0.12, 0.07, 0.12] }}
        transition={{ duration: lively ? 0.9 : 4, repeat: Infinity, ease: 'easeInOut' }} />

      <motion.g animate={reduce ? undefined : { y: lively ? [0, -6, 0] : [0, -3, 0] }}
        transition={{ duration: lively ? 0.9 : 4, repeat: Infinity, ease: 'easeInOut' }}>
        {/* tilt yoke + pan pod: the pan/tilt mount Scout is named after */}
        <path d="M27 64 L27 94 Q27 106 39 106 L81 106 Q93 106 93 94 L93 64" fill="none" stroke="#2c3858" strokeWidth="4" strokeLinecap="round" />
        <path d="M27 64 L27 94 Q27 106 39 106 L81 106 Q93 106 93 94 L93 64" fill="none" stroke="#5fe4ff" strokeOpacity="0.18" strokeWidth="1" />
        <rect x="52" y="104" width="16" height="7" rx="3.5" fill="#141d36" stroke="#5fe4ff" strokeOpacity="0.3" strokeWidth="0.8" />

        <g style={turn(tilt, 60, 64)}>
          {/* antenna + beacon */}
          <g style={turn(antenna, 60, 35)}>
            <line x1="60" y1="35" x2="60" y2="19" stroke="#3a4868" strokeWidth="2.2" strokeLinecap="round" />
            {!reduce && <motion.circle cx="60" cy="15.5" r="3.6" fill="none" stroke="#ffc061" strokeWidth="1"
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              animate={{ scale: [1, 2.5], opacity: [0.7, 0] }} transition={{ duration: lively ? 0.8 : 2.2, repeat: Infinity, ease: 'easeOut' }} />}
            <circle cx="60" cy="15.5" r="3.6" fill="#ffc061" style={{ filter: 'drop-shadow(0 0 4px rgba(255,192,97,0.9))' }} />
            <circle cx="59" cy="14.5" r="1.1" fill="#fff6e0" />
          </g>

          {/* hull */}
          <circle cx="60" cy="64" r="30" fill={`url(#hull${uid})`} stroke="white" strokeOpacity="0.12" />
          <path d="M37 50 A27 27 0 0 1 58 36.5" fill="none" stroke="#5fe4ff" strokeOpacity="0.35" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="27" cy="64" r="3.4" fill="#1a2544" stroke="#5fe4ff" strokeOpacity="0.45" strokeWidth="0.8" />
          <circle cx="93" cy="64" r="3.4" fill="#1a2544" stroke="#5fe4ff" strokeOpacity="0.45" strokeWidth="0.8" />

          {/* face plate + lens */}
          <circle cx="60" cy="62" r="21" fill="#040812" stroke="white" strokeOpacity="0.08" />
          {[45, 135, 225, 315].map(a => {
            const r = (a * Math.PI) / 180;
            return <line key={a} x1={60 + 18.2 * Math.cos(r)} y1={62 + 18.2 * Math.sin(r)} x2={60 + 20 * Math.cos(r)} y2={62 + 20 * Math.sin(r)} stroke="#5fe4ff" strokeOpacity="0.55" strokeWidth="1" />;
          })}
          <circle cx="60" cy="62" r="15.6" fill={`url(#iris${uid})`} />
          <g clipPath={`url(#lens${uid})`}>
            <circle cx="60" cy="62" r="10.5" fill="none" stroke="#bff8ff" strokeOpacity="0.25" strokeWidth="0.7" />
            <motion.g style={{ x: px, y: py }}>
              <circle cx="60" cy="62" r="5.4" fill="#01040b" style={{ transform: `scale(${m.pupil})`, transformOrigin: '60px 62px', transformBox: 'view-box', transition: 'transform .3s ease' }} />
              <circle cx="57.6" cy="59.6" r="1.9" fill="white" opacity="0.92" />
              <circle cx="62.4" cy="64.2" r="0.8" fill="white" opacity="0.5" />
            </motion.g>
            {/* eyelids: top blinks; bottom curves up for a smile */}
            <motion.rect x="43" y="45.5" width="34" height="33" fill="#0b1224" style={{ ...lid, originY: 0 }}
              animate={{ scaleY: reduce ? m.top : [m.top, m.top, 1, m.top] }}
              transition={reduce ? { duration: 0.2 } : { duration: 4.6, times: [0, 0.93, 0.965, 1], repeat: Infinity, ease: 'easeInOut' }} />
            <motion.path d="M43 79 L43 70 Q60 58 77 70 L77 79 Z" fill="#0b1224" style={{ ...lid, originY: 1 }}
              animate={{ scaleY: Math.max(m.bot, 0.01) }} transition={{ duration: 0.25 }} />
          </g>
          <circle cx="60" cy="62" r="15.6" fill="none" stroke={`url(#bezel${uid})`} strokeWidth="2.2" />

          {/* LED mouth */}
          {/* plain path + CSS `d` transition: framer's d-morph wrote d="undefined" on mount (console error on every page) */}
          <path d={m.mouth} fill="none" stroke="#5fe4ff" strokeOpacity="0.85" strokeWidth="1.7" strokeLinecap="round"
            style={{ filter: 'drop-shadow(0 0 2px rgba(95,228,255,0.8))', transition: reduce ? undefined : 'd 0.25s ease' }} />
        </g>
      </motion.g>
    </svg>
  );
}

/** Speech text with a light word-by-word reveal. Key it by the text so a new line re-animates. */
export function Say({ text, className = '', id }: { text: string; className?: string; id?: string }) {
  const reduce = useReducedMotion();
  const words = text.split(' ');
  return (
    <p id={id} className={className}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <motion.span initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i * 0.02, 0.8), duration: 0.18 }}>{w}</motion.span>
          {i < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </p>
  );
}
