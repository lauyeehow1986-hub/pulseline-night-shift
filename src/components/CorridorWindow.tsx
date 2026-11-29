import type { AlarmPriority } from '../core/types';
import type { BrandTheme } from '../themes/types';

interface CorridorWindowProps {
  theme: BrandTheme;
  highestPriority: AlarmPriority;
  calmMode: boolean;
  activeCrisisCount: number;
}

export function CorridorWindow({
  theme,
  highestPriority,
  calmMode,
  activeCrisisCount,
}: CorridorWindowProps) {
  const glowTint =
    highestPriority === 'HIGH'
      ? 'from-rose-950/70 via-slate-950/90 to-rose-950/50 border-rose-400/60'
      : highestPriority === 'MEDIUM'
        ? 'from-amber-950/60 via-slate-950/90 to-amber-950/40 border-amber-400/50'
        : 'from-emerald-950/40 via-slate-950/95 to-slate-950 border-slate-700';

  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden rounded-xl border bg-gradient-to-r px-4 py-2.5 flex items-center justify-between gap-4 ${glowTint}`}
    >
      {/* Subtle architectural corridor perspective SVG */}
      <svg
        viewBox="0 0 320 48"
        className="w-40 sm:w-56 h-10 shrink-0 rounded border border-slate-700/80 bg-slate-950"
      >
        <rect x="0" y="0" width="320" height="48" fill="#070d18" />
        <polygon points="0,0 110,12 110,36 0,48" fill="#0d172a" />
        <polygon points="320,0 210,12 210,36 320,48" fill="#0d172a" />
        <rect x="110" y="12" width="100" height="24" fill="#09111f" stroke="#1e293b" strokeWidth="1" />
        <line x1="160" y1="12" x2="160" y2="36" stroke="#1e293b" strokeWidth="1.5" />
        <rect x="128" y="4" width="64" height="6" rx="1" fill="#1e293b" />
        <rect
          x="140"
          y="5.5"
          width="40"
          height="3"
          rx="1"
          fill={
            highestPriority === 'HIGH' && !calmMode
              ? '#fb7185'
              : highestPriority === 'MEDIUM'
                ? '#fbbf24'
                : '#34d399'
          }
        />
      </svg>

      <div className="min-w-0 flex-1 text-right">
        <p className="text-xs font-mono uppercase tracking-widest text-slate-200 truncate">
          {theme.facilityName} • Observation Glass
        </p>
        <p className="text-sm font-semibold text-white truncate">
          {activeCrisisCount === 0
            ? 'Night-Shift Corridor Quiet — Routine Telemetry Sweep'
            : `${activeCrisisCount} Active Desk Alert${activeCrisisCount > 1 ? 's' : ''} Behind the Doors`}
        </p>
      </div>
    </div>
  );
}
