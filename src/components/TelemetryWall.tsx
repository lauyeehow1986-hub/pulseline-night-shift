import type { BayIndex, BayState, ColorToken, IncidentCode } from '../core/types';
import { WaveformCanvas } from './WaveformCanvas';

interface TelemetryWallProps {
  bays: [BayState, BayState, BayState, BayState];
  selectedBayIndex: BayIndex;
  elapsedSec: number;
  calmMode: boolean;
  onSelectBay: (bayIndex: BayIndex) => void;
  onInspectBay: (bayIndex: BayIndex) => void;
  onMuteBay: (bayIndex: BayIndex) => void;
}

const BORDER_CLASS: Record<ColorToken, string> = {
  emerald: 'border-emerald-500/60',
  cyan: 'border-cyan-400',
  amber: 'border-amber-400',
  crimson: 'border-rose-400',
};

const LED_BAR_CLASS: Record<ColorToken, string> = {
  emerald: 'bg-emerald-400/70',
  cyan: 'bg-cyan-300',
  amber: 'bg-amber-300',
  crimson: 'bg-rose-400',
};

const BADGE_CLASS: Record<ColorToken, string> = {
  emerald: 'bg-emerald-950 text-emerald-100 border-emerald-400',
  cyan: 'bg-cyan-950 text-cyan-100 border-cyan-300',
  amber: 'bg-amber-950 text-amber-100 border-amber-300',
  crimson: 'bg-rose-950 text-rose-100 border-rose-300',
};

const SHORT_CODE_LABEL: Record<IncidentCode, string> = {
  LEAD_OFF: 'V2 LEAD OFF',
  SPO2_SLIP: 'PROBE SLIP',
  PUMP_OCCL: 'IV LINE KINK',
  STEMI_EMS: 'ANT. STEMI (4911)',
  VTACH_CCU: 'VTACH CRIT (4100)',
  COMPLETE_HB: 'HEART BLOCK (4100)',
  LVAD_LOWFLOW: 'VAD SUCTION (4822)',
  BLOOD_HOLD: 'STAT BLOOD (4400)',
  WALKIN_CP: 'CHEST PAIN WALK-IN',
  TUBE_JAM: 'TUBE JAM',
  FAMILY_CALL: 'FAMILY BUZZ',
  QUEUE_QUERY: 'CLINIC BUZZ',
};

export function TelemetryWall({
  bays,
  selectedBayIndex,
  elapsedSec,
  calmMode,
  onSelectBay,
  onInspectBay,
  onMuteBay,
}: TelemetryWallProps) {
  return (
    <section aria-label="4-Bay Cardiac Monitor Rack" className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold text-white">Telemetry Monitor Rack</h2>
        <span className="text-sm text-slate-200">
          Tap <strong className="text-cyan-200">Inspect Sensors</strong> before silencing
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {bays.map((bay) => {
          const isSelected = bay.bayIndex === selectedBayIndex;
          const isMuted = bay.mutedUntilSec !== null && elapsedSec < bay.mutedUntilSec;
          const shouldPulse = !calmMode && bay.alarmPriority === 'HIGH' && !isMuted;
          const shortTag = bay.activeIncident
            ? SHORT_CODE_LABEL[bay.activeIncident.code]
            : 'SINUS STEADY';

          return (
            <article
              key={bay.bayIndex}
              data-testid={`bay-card-${bay.bayIndex}`}
              className={`monitor-bezel rounded-xl border-2 p-3.5 space-y-2.5 transition-colors ${
                BORDER_CLASS[bay.colorToken]
              } ${isSelected ? 'ring-2 ring-cyan-300' : ''} ${
                shouldPulse ? 'pulse-gentle' : ''
              }`}
            >
              {/* Monitor top-edge LED alarm light bar */}
              <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden">
                <div className={`h-full w-full ${LED_BAR_CLASS[bay.colorToken]}`} />
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectBay(bay.bayIndex)}
                    className="min-h-[48px] min-w-[48px] text-left font-bold text-lg text-white hover:underline px-1"
                  >
                    {bay.label}
                  </button>
                  <p className="text-xs font-mono uppercase tracking-wider text-slate-200 px-1">
                    {bay.subtitle}
                  </p>
                </div>

                <span
                  className={`text-xs font-mono font-bold px-2.5 py-1 rounded-md border ${
                    BADGE_CLASS[bay.colorToken]
                  }`}
                >
                  {shortTag}
                </span>
              </div>

              <div className="crt-scanlines rounded-lg">
                <WaveformCanvas
                  rhythm={bay.rhythm}
                  heartRate={bay.heartRate}
                  colorToken={bay.colorToken}
                  calmMode={calmMode}
                  label={bay.label}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center font-mono bg-slate-950 rounded-lg p-2 border border-slate-800">
                <div>
                  <span className="block text-xs text-slate-300">HR</span>
                  <span className="text-lg font-bold text-white">
                    {bay.rhythm === 'LEAD_OFF' ? '---' : `${bay.heartRate}`}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-300">SBP</span>
                  <span className="text-lg font-bold text-white">{bay.systolicBp}</span>
                </div>
                <div>
                  <span className="block text-xs text-slate-300">SpO2</span>
                  <span className="text-lg font-bold text-cyan-200">{bay.spo2}%</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid={`inspect-bay-${bay.bayIndex}`}
                  onClick={() => onInspectBay(bay.bayIndex)}
                  className="min-h-[48px] min-w-[48px] px-3 py-2 rounded-lg bg-cyan-900 hover:bg-cyan-800 border border-cyan-300 text-white text-sm font-semibold"
                >
                  Inspect Sensors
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
