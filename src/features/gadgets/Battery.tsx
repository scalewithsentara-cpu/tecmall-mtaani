import { batteryLevel, batteryPoints, type BatteryLevel, type GadgetCheck } from '../../../shared/gadgets';
import type { Locale } from '../../../shared/diagnostics';
import { shortDay, type GadgetStrings } from './i18n';

const FILL: Record<BatteryLevel, string> = { strong: 'bg-emerald-500', normal: 'bg-brand-yellow', worn: 'bg-orange-500' };

/** A battery filled to its health. The number and the word next to it carry the meaning. */
export function BatteryMeter({ percent, large = false }: { percent: number | null; large?: boolean }) {
  return (
    <span className="flex items-center" aria-hidden="true">
      <span className={`block border-brand-navy p-[3px] ${large ? 'h-20 w-40 rounded-2xl border-4' : 'h-8 w-16 rounded-lg border-2'}`}>
        {percent != null && (
          <span className={`block h-full ${large ? 'rounded-lg' : 'rounded-[4px]'} ${FILL[batteryLevel(percent)]}`} style={{ width: `${percent}%` }} />
        )}
      </span>
      <span className={`block bg-brand-navy ${large ? 'h-8 w-2 rounded-r-md' : 'h-3 w-1 rounded-r-sm'}`} />
    </span>
  );
}

// Drawn at about phone width, so the labels stay readable there.
const W = 340;
const H = 170;
const PAD = { left: 40, right: 46, top: 12, bottom: 26 };

/** Battery health over time. The list of check-ups under it holds the same numbers as text. */
export function BatteryChart({ checks, locale, t }: { checks: readonly GadgetCheck[]; locale: Locale; t: GadgetStrings }) {
  const points = batteryPoints(checks);
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  // Starts at the ten below the lowest reading (never above 70), so the 80% line is always in view.
  const low = Math.min(70, Math.floor((Math.min(...points.map((p) => p.battery)) - 1) / 10) * 10);
  const x = (at: number) => PAD.left + ((at - first.at) / Math.max(1, last.at - first.at)) * (W - PAD.left - PAD.right);
  const y = (b: number) => PAD.top + ((100 - b) / (100 - low)) * (H - PAD.top - PAD.bottom);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t.chartLabel}: ${first.battery}% ${shortDay(first.at, locale)}, ${last.battery}% ${shortDay(last.at, locale)}`} className="w-full">
      {[100, 80, low].map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="stroke-brand-navy/12" strokeWidth={1} />
          <text x={PAD.left - 8} y={y(v) + 5} textAnchor="end" className="fill-ink-muted text-[13px]">
            {v}%
          </text>
        </g>
      ))}
      <polyline points={points.map((p) => `${x(p.at)},${y(p.battery)}`).join(' ')} fill="none" className="stroke-brand-blue" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p) => (
        <g key={p.at}>
          <circle cx={x(p.at)} cy={y(p.battery)} r={4.5} className="fill-brand-blue stroke-surface-raised" strokeWidth={2} />
          {/* A bigger, invisible target so the reading is easy to point at. */}
          <circle cx={x(p.at)} cy={y(p.battery)} r={16} fill="transparent">
            <title>{`${p.battery}%, ${shortDay(p.at, locale)}`}</title>
          </circle>
        </g>
      ))}
      <text x={x(last.at) + 9} y={y(last.battery) + 5} className="fill-ink text-[15px] font-bold">
        {last.battery}%
      </text>
      <text x={PAD.left} y={H - 6} className="fill-ink-muted text-[13px]">
        {shortDay(first.at, locale)}
      </text>
      <text x={W - PAD.right} y={H - 6} textAnchor="end" className="fill-ink-muted text-[13px]">
        {shortDay(last.at, locale)}
      </text>
    </svg>
  );
}
