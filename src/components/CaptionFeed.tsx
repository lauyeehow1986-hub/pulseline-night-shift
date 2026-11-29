import type { AlarmPriority, CaptionEntry } from '../core/types';

interface CaptionFeedProps {
  captions: CaptionEntry[];
  enabled: boolean;
}

const BADGE_CLASS: Record<AlarmPriority, string> = {
  HIGH: 'bg-rose-900 text-rose-100 border-rose-300',
  MEDIUM: 'bg-amber-900 text-amber-100 border-amber-300',
  TECHNICAL: 'bg-cyan-900 text-cyan-100 border-cyan-300',
  NONE: 'bg-emerald-950 text-emerald-200 border-emerald-400/60',
};

const PRIORITY_LABEL: Record<AlarmPriority, string> = {
  HIGH: 'HIGH 5-PULSE',
  MEDIUM: 'MED 3-PULSE',
  TECHNICAL: 'TECH 2-PULSE',
  NONE: 'LOG',
};

export function CaptionFeed({ captions, enabled }: CaptionFeedProps) {
  if (!enabled) return null;

  return (
    <section
      aria-label="Live audio captions and desk log"
      aria-live="polite"
      data-testid="caption-feed"
      className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-200">
          Live Audio &amp; Alarm Caption Mirror
        </h2>
        <span className="text-xs font-mono text-slate-200">IEC 60601-1-8 Sync</span>
      </div>

      <ul
        tabIndex={0}
        aria-label="Recent audio caption entries"
        className="space-y-1.5 max-h-36 overflow-y-auto pr-1 focus:outline-none focus:ring-2 focus:ring-cyan-300 rounded-lg"
      >
        {captions.slice(0, 4).map((entry) => (
          <li
            key={entry.id}
            className="flex items-start gap-2.5 text-sm bg-slate-950 rounded-lg px-3 py-2 border border-slate-800"
          >
            <span className="font-mono text-slate-200 shrink-0">{entry.timestampLabel}</span>
            <span
              className={`shrink-0 text-xs font-mono font-bold px-2 py-0.5 rounded border ${BADGE_CLASS[entry.priority]}`}
            >
              {PRIORITY_LABEL[entry.priority]}
            </span>
            <span className="text-slate-100">{entry.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
