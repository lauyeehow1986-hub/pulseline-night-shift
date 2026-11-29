import type { IvrState } from '../core/types';
import type { BrandTheme } from '../themes/types';

interface SwitchboardPanelProps {
  theme: BrandTheme;
  ivr: IvrState;
  onPickup: () => void;
  onHangup: () => void;
  onDialDigit: (digit: string) => void;
  onClear: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'] as const;

export function SwitchboardPanel({
  theme,
  ivr,
  onPickup,
  onHangup,
  onDialDigit,
  onClear,
}: SwitchboardPanelProps) {
  return (
    <section
      aria-label="Corded Hospital Switchboard IVR"
      className="monitor-bezel rounded-xl border-2 border-slate-600 p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          {/* Handset cradle visual indicator */}
          <svg
            viewBox="0 0 44 22"
            aria-hidden="true"
            className={`w-10 h-5 transition-transform ${
              ivr.handsetOffHook ? '-rotate-12 -translate-y-0.5' : ''
            }`}
          >
            <path
              d="M4,15 C4,7 40,7 40,15 L36,19 L30,18 L30,13 C25,11 19,11 14,13 L14,18 L8,19 Z"
              fill={ivr.handsetOffHook ? '#34d399' : '#94a3b8'}
            />
          </svg>
          <h2 className="text-lg font-bold text-white">{theme.switchboardName}</h2>
        </div>

        <span
          className={`text-xs font-mono px-2.5 py-1 rounded border ${
            ivr.handsetOffHook
              ? 'bg-emerald-950 text-emerald-200 border-emerald-400'
              : 'bg-slate-950 text-slate-200 border-slate-600'
          }`}
        >
          {ivr.handsetOffHook
            ? ivr.activeExtension
              ? `EXT ${ivr.activeExtension}`
              : 'OFF HOOK'
            : 'ON HOOK'}
        </span>
      </div>

      {/* Backlit Desk Phone LCD */}
      <div
        data-testid="ivr-lcd"
        className="rounded-lg border-2 border-emerald-500/50 bg-slate-950 p-3 font-mono text-sm text-emerald-200 min-h-[84px] space-y-1 shadow-inner"
      >
        <p>{ivr.promptText}</p>
        {ivr.penaltyRemainingSec > 0 && (
          <p className="text-amber-200 font-bold">
            HOLD MUZAK ({ivr.penaltyRemainingSec}s) — Press 9 after hold to return.
          </p>
        )}
      </div>

      {/* 3D Tactile Rubber DTMF Keypad */}
      <div className="grid grid-cols-3 gap-2">
        {KEYPAD_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            data-testid={`dtmf-${key === '*' ? 'star' : key === '#' ? 'hash' : key}`}
            onClick={() => onDialDigit(key)}
            disabled={ivr.penaltyRemainingSec > 0}
            className="pbx-key min-h-[48px] min-w-[48px] rounded-lg border border-slate-500 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-mono text-lg font-bold"
          >
            {key}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onPickup}
          className="pbx-key min-h-[48px] min-w-[48px] rounded-lg border border-emerald-300 bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-semibold"
        >
          Lift Handset
        </button>
        <button
          type="button"
          onClick={onClear}
          className="pbx-key min-h-[48px] min-w-[48px] rounded-lg border border-slate-500 bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={onHangup}
          className="pbx-key min-h-[48px] min-w-[48px] rounded-lg border border-rose-300 bg-rose-900 hover:bg-rose-800 text-white text-sm font-semibold"
        >
          Hang Up
        </button>
      </div>

      {/* Diegetic Sticky Note stuck to the phone bezel */}
      <div className="rounded-md bg-amber-200 text-slate-950 px-3 py-2 font-mono text-xs font-bold shadow border border-amber-400">
        POST-IT: 4911 Cath (#995*) • 4100 Reg (*10#) • 4822 VAD (*77#) • 4400 Blood (*44#)
      </div>
    </section>
  );
}
