import { useState } from 'react';
import type { AccessibilityPrefs } from '../core/types';
import type { BrandTheme } from '../themes/types';

interface StartupModalProps {
  theme: BrandTheme;
  initialPrefs: AccessibilityPrefs;
  onStart: (opts: { durationSec: number; prefs: Partial<AccessibilityPrefs> }) => void;
}

export function StartupModal({ theme, initialPrefs, onStart }: StartupModalProps) {
  const [durationSec, setDurationSec] = useState<number>(360);
  const [seniorMode, setSeniorMode] = useState<boolean>(initialPrefs.seniorMode);
  const [calmMode, setCalmMode] = useState<boolean>(initialPrefs.calmMode);

  return (
    <section
      aria-labelledby="startup-title"
      className="min-h-screen desk-surface text-slate-100 p-4 sm:p-6 flex items-center justify-center"
    >
      <div className="max-w-3xl w-full rounded-2xl border border-emerald-400/50 bg-slate-900 shadow-2xl p-5 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-sm font-mono uppercase tracking-wider px-3 py-1.5 rounded-md bg-emerald-950 text-emerald-200 border border-emerald-400/50">
            {theme.facilityName}
          </span>
          <span className="text-sm font-mono text-slate-200">
            02:17 AM NIGHT SHIFT • {theme.dispatchLabel}
          </span>
        </div>

        <div className="space-y-2">
          <h1 id="startup-title" className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
            {theme.gameTitle}
          </h1>
          <p className="text-base text-slate-200 leading-relaxed">
            Take the overnight cardiac telemetry desk. Inspect patient chest leads &amp; finger
            sensors on the 4-bay monitor rack, dial the corded {theme.switchboardName} phone through
            hold Muzak, purge jammed pneumatic canisters, and stay calm under the adaptive
            thriller soundtrack.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="group" aria-label="Shift duration">
          <button
            type="button"
            onClick={() => setDurationSec(360)}
            aria-pressed={durationSec === 360}
            className={`min-h-[52px] min-w-[48px] px-4 py-3 rounded-xl border text-left transition-colors ${
              durationSec === 360
                ? 'bg-emerald-900 border-emerald-300 text-white'
                : 'bg-slate-950 border-slate-600 text-slate-200 hover:border-slate-400'
            }`}
          >
            <span className="block font-bold">Express Shift (6 min)</span>
            <span className="block text-sm text-slate-200">Ideal for waiting rooms &amp; quick runs</span>
          </button>
          <button
            type="button"
            onClick={() => setDurationSec(600)}
            aria-pressed={durationSec === 600}
            className={`min-h-[52px] min-w-[48px] px-4 py-3 rounded-xl border text-left transition-colors ${
              durationSec === 600
                ? 'bg-emerald-900 border-emerald-300 text-white'
                : 'bg-slate-950 border-slate-600 text-slate-200 hover:border-slate-400'
            }`}
          >
            <span className="block font-bold">Full Night Shift (10 min)</span>
            <span className="block text-sm text-slate-200">Complete 23-event escalation arc</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="group" aria-label="Accessibility options">
          <button
            type="button"
            onClick={() => {
              const next = !seniorMode;
              setSeniorMode(next);
              if (next) setCalmMode(true);
            }}
            aria-pressed={seniorMode}
            className={`min-h-[52px] min-w-[48px] px-4 py-3 rounded-xl border text-left transition-colors ${
              seniorMode
                ? 'bg-cyan-900 border-cyan-300 text-white'
                : 'bg-slate-950 border-slate-600 text-slate-200 hover:border-slate-400'
            }`}
          >
            <span className="block font-bold">
              Senior Large Print &amp; Calm Mode: {seniorMode ? 'ON' : 'OFF'}
            </span>
            <span className="block text-sm text-slate-200">18px+ text, zero pulsing, full captions</span>
          </button>

          <button
            type="button"
            onClick={() => setCalmMode(!calmMode)}
            aria-pressed={calmMode}
            className={`min-h-[52px] min-w-[48px] px-4 py-3 rounded-xl border text-left transition-colors ${
              calmMode
                ? 'bg-cyan-900 border-cyan-300 text-white'
                : 'bg-slate-950 border-slate-600 text-slate-200 hover:border-slate-400'
            }`}
          >
            <span className="block font-bold">
              Calm Visuals (No Flash): {calmMode ? 'ON' : 'OFF'}
            </span>
            <span className="block text-sm text-slate-200">Static alert borders &amp; softer audio</span>
          </button>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-3">
          <p className="text-sm font-semibold text-cyan-200">
            Waiting-Room Audio Etiquette — Choose How to Begin
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="start-muted-btn"
              onClick={() =>
                onStart({
                  durationSec,
                  prefs: {
                    muted: true,
                    musicEnabled: true,
                    captionsEnabled: true,
                    seniorMode,
                    calmMode,
                  },
                })
              }
              className="min-h-[56px] min-w-[48px] px-4 py-3 rounded-xl bg-cyan-900 hover:bg-cyan-800 border border-cyan-300 text-white font-bold text-left"
            >
              <span className="block">Start Shift — Muted + Live Captions</span>
              <span className="block text-sm font-normal text-cyan-100">
                Quiet clinic / library friendly (captions ON)
              </span>
            </button>

            <button
              type="button"
              data-testid="start-sound-btn"
              onClick={() =>
                onStart({
                  durationSec,
                  prefs: {
                    muted: false,
                    musicEnabled: true,
                    captionsEnabled: true,
                    seniorMode,
                    calmMode,
                  },
                })
              }
              className="min-h-[56px] min-w-[48px] px-4 py-3 rounded-xl bg-emerald-900 hover:bg-emerald-800 border border-emerald-300 text-white font-bold text-left"
            >
              <span className="block">Start Shift — Sound &amp; Music ON</span>
              <span className="block text-sm font-normal text-emerald-100">
                Adaptive thriller score + IEC alarms (&le;-6 dBFS)
              </span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-amber-400/50 bg-amber-950/50 p-4 space-y-1.5 text-sm text-amber-100">
          <p className="font-semibold">{theme.disclaimer}</p>
          <p className="text-amber-200">{theme.emergencyGuidance}</p>
        </div>
      </div>
    </section>
  );
}
