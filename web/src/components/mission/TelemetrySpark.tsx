"use client";

/**
 * The video workspace's sparkline, lifted into one component so the hosted
 * workspace draws its boresight history in the same visual language instead of
 * introducing a second chart system: same frame, same label/value header, same
 * unit-and-range line, same 240x78 viewBox and non-scaling stroke.
 *
 * Points carry their own `t`, so samples are placed on a real time axis rather
 * than spaced by index. A null `v` is a gap the tracker could not measure, and
 * it breaks the path rather than interpolating across it.
 */

export type SparkPoint = { t: number; v: number | null };

const fmt = (v: number | null | undefined, digits = 2) =>
  v == null || !Number.isFinite(v) ? '—' : v.toFixed(digits);

export default function TelemetrySpark({
  label,
  unit,
  points,
  colour = '#38bdf8',
  empty = 'no samples yet',
}: {
  label: string;
  unit: string;
  points: SparkPoint[];
  colour?: string;
  empty?: string;
}) {
  const numbers = points.map(p => p.v).filter((v): v is number => v != null && Number.isFinite(v));
  // Keep zero on the axis so a signed offset reads as signed, not as a floating wiggle.
  const low = Math.min(0, ...numbers), high = Math.max(0, ...numbers);
  const span = (points.at(-1)?.t ?? 0) - (points[0]?.t ?? 0);
  const range = high - low || 1;
  const last = points.at(-1)?.v;
  const path = points.map((p, i) => {
    if (p.v == null || !Number.isFinite(p.v)) return '';
    const previous = points[i - 1]?.v;
    const cmd = i > 0 && previous != null && Number.isFinite(previous) ? 'L' : 'M';
    const x = 4 + (span > 0 ? (p.t - points[0].t) / span : 0) * 232;
    return `${cmd}${x},${70 - (p.v - low) / range * 60}`;
  }).join(' ');
  const zero = 70 - (0 - low) / range * 60;

  return (
    <div className="rounded border border-white/10 bg-white/[0.02] p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-star-white/45">{label}</span>
        <span className="font-mono text-sm" style={{ color: colour }}>{fmt(last)}</span>
      </div>
      <div className="font-mono text-[9px] text-star-white/25">{unit} · range {fmt(low, 1)} – {fmt(high, 1)}</div>
      <svg viewBox="0 0 240 78" className="mt-1 h-20 w-full" aria-label={`${label} (${unit})`} preserveAspectRatio="none">
        <line x1="4" x2="236" y1={zero} y2={zero} stroke="#ffffff22" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke={colour} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      {!numbers.length && <p className="font-mono text-[9px] text-star-white/30">{empty}</p>}
    </div>
  );
}
