import type { BayIndex, BayState, ColorToken } from '../core/types';
import { WaveformCanvas } from './WaveformCanvas';

interface TelemetryWallProps {
  bays: [BayState, BayState, BayState, BayState];
  selectedBayIndex: BayIndex;
  elapsedSec: number;
  calmMode: boolean;
  onSelectBay: (bayIndex: BayIndex) => void;
  onVerifyWaveform: (bayIndex: BayIndex) => void;
  onMuteBay: (bayIndex: BayIndex) => void;
  onDispatchNurse: (bayIndex: BayIndex) => void;
}

const BORDER_CLASS: Record<ColorToken, string> = {
  emerald: 'border-emerald-500/60',
  cyan: 'border-cyan-400',
  amber: 'border-amber-400',
  crimson: 'border-rose-400',
};

const BADGE_CLASS: Record<ColorToken, string> = {
  emerald: 'bg-emerald-950 text-emerald-100 border-emerald-400',
  cyan: 'bg-cyan-950 text-cyan-100 border-cyan-300',
  amber: 'bg-amber-950 text-amber-100 border-amber-300',
  crimson: 'bg-rose-950 text-rose-100 border-rose-300',
};

export function TelemetryWall({
  bays,
  selectedBayIndex,
  elapsedSec,
  calmMode,
  onSelectBay,
  onVerifyWaveform,
  onMuteBay,
  onDispatchNurse,
}: TelemetryWallProps) {
  return (
    <section aria-label="4-Bay Cardiac Telemetry Wall" className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold text-white">Cardiac Telemetry Wall (4 Bays)</h2>
        <span className="text-sm text-slate-200">
          Inspect waveform before silencing — never mute blindly
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {bays.map((bay) => {
          const isSelected = bay.bayIndex === selectedBayIndex;
          const isMuted = bay.mutedUntilSec !== null && elapsedSec < bay.mutedUntilSec;
          const shouldPulse = !calmMode && bay.alarmPriority === 'HIGH' && !isMuted;

          return (
            <article
              key={bay.bayIndex}
              data-testid={`bay-card-${bay.bayIndex}`}
              className={`rounded-xl border-2 bg-slate-900 p-4 space-y-3 transition-colors ${
                BORDER_CLASS[bay.colorToken]
              } ${isSelected ? 'ring-2 ring-cyan-300' : ''} ${
                shouldPulse ? 'pulse-gentle' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectBay(bay.bayIndex)}
                    className="min-h-[48px] min-w-[48px] text-left font-bold text-lg text-white hover:underline px-1"
                  >
                    {bay.label}
                  </button>
                  <p className="text-sm text-slate-200 px-1">{bay.subtitle}</p>
                </div>

                <span
                  className={`text-xs font-mono font-bold px-2.5 py-1 rounded-md border ${
                    BADGE_CLASS[bay.colorToken]
                  }`}
                >
                  {bay.alarmPriority === 'NONE' ? 'STABLE' : bay.alarmPriority}
                </span>
              </div>

              <WaveformCanvas
                rhythm={bay.rhythm}
                heartRate={bay.heartRate}
                colorToken={bay.colorToken}
                calmMode={calmMode}
                label={bay.label}
              />

              <div className="grid grid-cols-3 gap-2 text-center font-mono bg-slate-950 rounded-lg p-2 border border-slate-800">
                <div>
                  <span className="block text-xs text-slate-300">HR</span>
                  <span className="text-base font-bold text-white">
                    {bay.rhythm === 'LEAD_OFF' ? '---' : `${bay.heartRate}`}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-300">SBP</span>
                  <span className="text-base font-bold text-white">{bay.systolicBp}</span>
                </div>
                <div>
                  <span className="block text-xs text-slate-300">SpO2</span>
                  <span className="text-base font-bold text-cyan-200">{bay.spo2}%</span>
                </div>
              </div>

              {bay.activeIncident ? (
                <p className="text-sm rounded-lg bg-slate-950 border border-slate-700 p-2.5 text-slate-100">
                  {bay.activeIncident.description}
                </p>
              ) : (
                <p className="text-sm text-emerald-200 px-1">
                  Sinus rhythm steady • Salvage index: {bay.myocardialSalvagePct.toFixed(0)}%
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onVerifyWaveform(bay.bayIndex)}
                  className="min-h-[48px] min-w-[48px] px-3 py-2 rounded-lg bg-cyan-900 hover:bg-cyan-800 border border-cyan-300 text-white text-sm font-semibold"
                >
                  Verify / Clear Artefact
                </button>
                <button
                  type="button"
                  onClick={() => onDispatchNurse(bay.bayIndex)}
                  className="min-h-[48px] min-w-[48px] px-3 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 border border-emerald-300 text-white text-sm font-semibold"
                >
                  Bedside Nurse
                </button>
                <button
                  type="button"
                  onClick={() => onMuteBay(bay.bayIndex)}
                  className="min-h-[48px] min-w-[48px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-500 text-slate-100 text-sm font-semibold"
                >
                  {isMuted ? 'Silenced (20s)' : 'Silence 20s'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
