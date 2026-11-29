import type { AccessibilityPrefs, ShiftMetrics } from '../core/types';
import type { BrandTheme } from '../themes/types';

interface TopHudProps {
  theme: BrandTheme;
  elapsedSec: number;
  durationSec: number;
  metrics: ShiftMetrics;
  prefs: AccessibilityPrefs;
  onTogglePref: (patch: Partial<AccessibilityPrefs>) => void;
  onToggleBinder: () => void;
  onEndShift: () => void;
}

function formatShiftTime(elapsedSec: number): string {
  const totalSec = 2 * 3600 + 17 * 60 + elapsedSec;
  const hh = String(Math.floor(totalSec / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatCountdown(remainingSec: number): string {
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TopHud({
  theme,
  elapsedSec,
  durationSec,
  metrics,
  prefs,
  onTogglePref,
  onToggleBinder,
  onEndShift,
}: TopHudProps) {
  const remainingSec = Math.max(0, durationSec - elapsedSec);

  return (
    <header className="monitor-bezel rounded-xl border border-slate-700 px-4 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
      <div className="flex items-center flex-wrap gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white leading-tight">
            {theme.gameTitle}
          </h1>
          <p className="text-sm text-slate-200">
            <span className="font-mono text-emerald-200">{formatShiftTime(elapsedSec)}</span> •
            Remaining <span className="font-mono">{formatCountdown(remainingSec)}</span>
          </p>
        </div>

        <div className="px-3 py-1.5 rounded-lg border border-emerald-400/60 bg-emerald-950 text-emerald-100 text-sm font-mono">
          D2B &lt;90m: {metrics.d2bMinutesAchieved.toFixed(1)}m{' '}
          {metrics.stemiActivated ? '(LOCKED)' : '(READY)'}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onTogglePref({ muted: !prefs.muted })}
          aria-pressed={!prefs.muted}
          className={`min-h-[48px] min-w-[48px] px-3.5 py-2 rounded-lg border text-sm font-semibold ${
            prefs.muted
              ? 'bg-slate-950 border-slate-500 text-slate-100'
              : 'bg-emerald-900 border-emerald-300 text-white'
          }`}
        >
          {prefs.muted ? 'Sound: MUTED' : 'Sound: ON'}
        </button>

        <button
          type="button"
          data-testid="music-toggle-btn"
          onClick={() => onTogglePref({ musicEnabled: !prefs.musicEnabled })}
          aria-pressed={prefs.musicEnabled && !prefs.muted}
          className={`min-h-[48px] min-w-[48px] px-3.5 py-2 rounded-lg border text-sm font-semibold ${
            prefs.musicEnabled && !prefs.muted
              ? 'bg-emerald-900 border-emerald-300 text-white'
              : 'bg-slate-950 border-slate-500 text-slate-100'
          }`}
        >
          Music: {prefs.musicEnabled ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onClick={() => onTogglePref({ captionsEnabled: !prefs.captionsEnabled })}
          aria-pressed={prefs.captionsEnabled}
          className={`min-h-[48px] min-w-[48px] px-3.5 py-2 rounded-lg border text-sm font-semibold ${
            prefs.captionsEnabled
              ? 'bg-cyan-900 border-cyan-300 text-white'
              : 'bg-slate-950 border-slate-500 text-slate-100'
          }`}
        >
          Captions: {prefs.captionsEnabled ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          data-testid="senior-calm-btn"
          onClick={() => {
            const next = !prefs.seniorMode;
            onTogglePref({ seniorMode: next, calmMode: next ? true : prefs.calmMode });
          }}
          aria-pressed={prefs.seniorMode}
          className={`min-h-[48px] min-w-[48px] px-3.5 py-2 rounded-lg border text-sm font-semibold ${
            prefs.seniorMode
              ? 'bg-cyan-900 border-cyan-300 text-white'
              : 'bg-slate-950 border-slate-500 text-slate-100'
          }`}
        >
          Senior Large/Calm: {prefs.seniorMode ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          data-testid="toggle-binder-btn"
          onClick={onToggleBinder}
          className="min-h-[48px] min-w-[48px] px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-900 hover:bg-amber-800 text-amber-50 text-sm font-semibold"
        >
          Protocol Binder
        </button>

        <button
          type="button"
          data-testid="end-shift-btn"
          onClick={onEndShift}
          className="min-h-[48px] min-w-[48px] px-3.5 py-2 rounded-lg border border-slate-500 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold"
        >
          End &amp; Debrief
        </button>
      </div>
    </header>
  );
}
