import type { TubeState } from '../core/types';

interface PneumaticTubePanelProps {
  tube: TubeState;
  onPurge: () => void;
}

export function PneumaticTubePanel({ tube, onPurge }: PneumaticTubePanelProps) {
  return (
    <section
      aria-label="Pneumatic Tube Station 402"
      className={`monitor-bezel rounded-xl border-2 p-4 space-y-3 ${
        tube.jammed ? 'border-amber-400' : 'border-slate-600'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">Station 402 — Tube Chute</h2>
        <span
          className={`text-xs font-mono font-bold px-2.5 py-1 rounded border ${
            tube.jammed
              ? 'bg-amber-950 text-amber-100 border-amber-300'
              : 'bg-emerald-950 text-emerald-100 border-emerald-400'
          }`}
        >
          {tube.jammed ? 'CANISTER JAMMED' : 'LINE CLEAR'}
        </span>
      </div>

      {/* Glass Pneumatic Chute SVG */}
      <div className="rounded-lg border border-slate-700 bg-slate-950 p-2.5 flex items-center gap-3">
        <svg viewBox="0 0 180 48" aria-hidden="true" className="w-40 h-12 shrink-0">
          <rect x="4" y="8" width="172" height="32" rx="8" fill="#0b1322" stroke="#475569" strokeWidth="2" />
          <line x1="12" y1="14" x2="168" y2="14" stroke="#1e293b" strokeWidth="2" />
          {tube.jammed ? (
            <g>
              <rect x="64" y="13" width="52" height="22" rx="6" fill="#cbd5e1" />
              <rect x="64" y="13" width="12" height="22" rx="4" fill="#e11d48" />
              <rect x="104" y="13" width="12" height="22" rx="4" fill="#e11d48" />
              <text x="79" y="27" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="bold">STAT</text>
            </g>
          ) : (
            <path d="M24,24 L156,24" stroke="#34d399" strokeWidth="2" strokeDasharray="6 6" />
          )}
        </svg>
        <p className="text-xs font-mono text-slate-200">
          {tube.jammed ? 'STAT Troponin I stuck!' : `Purges: ${tube.purgeCount}`}
        </p>
      </div>

      <button
        type="button"
        data-testid="purge-tube-btn"
        onClick={onPurge}
        className={`pbx-key w-full min-h-[48px] min-w-[48px] px-4 py-2 rounded-lg border text-sm font-semibold ${
          tube.jammed
            ? 'bg-amber-900 hover:bg-amber-800 border-amber-300 text-amber-50'
            : 'bg-slate-800 hover:bg-slate-700 border-slate-500 text-slate-100'
        }`}
      >
        {tube.jammed ? 'Pull Purge Lever (Clear Jam)' : 'Test Chute Pressure'}
      </button>
    </section>
  );
}
