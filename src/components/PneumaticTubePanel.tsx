import type { TubeState } from '../core/types';

interface PneumaticTubePanelProps {
  tube: TubeState;
  onPurge: () => void;
}

export function PneumaticTubePanel({ tube, onPurge }: PneumaticTubePanelProps) {
  return (
    <section
      aria-label="Pneumatic Tube Station 402"
      className={`rounded-xl border p-4 space-y-3 bg-slate-900 ${
        tube.jammed ? 'border-amber-400' : 'border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">Pneumatic Tube Station 402</h2>
        <span
          className={`text-xs font-mono font-bold px-2.5 py-1 rounded border ${
            tube.jammed
              ? 'bg-amber-950 text-amber-100 border-amber-300'
              : 'bg-emerald-950 text-emerald-100 border-emerald-400'
          }`}
        >
          {tube.jammed ? 'JAMMED' : 'CLEAR'}
        </span>
      </div>

      <p className="text-sm text-slate-200">
        {tube.jammed
          ? `Pressure fault: ${tube.canisterLabel} stuck in transit line.`
          : `Line ready (${tube.purgeCount} purge${tube.purgeCount === 1 ? '' : 's'} completed).`}
      </p>

      <button
        type="button"
        data-testid="purge-tube-btn"
        onClick={onPurge}
        className={`w-full min-h-[48px] min-w-[48px] px-4 py-2 rounded-lg border text-sm font-semibold ${
          tube.jammed
            ? 'bg-amber-900 hover:bg-amber-800 border-amber-300 text-amber-50'
            : 'bg-slate-800 hover:bg-slate-700 border-slate-500 text-slate-100'
        }`}
      >
        {tube.jammed ? 'Run Pressure Purge' : 'Test Line Pressure'}
      </button>
    </section>
  );
}
