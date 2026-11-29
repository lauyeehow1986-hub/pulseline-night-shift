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
      className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-lg font-bold text-white">{theme.switchboardName} Switchboard</h2>
        <span
          className={`text-xs font-mono px-2.5 py-1 rounded border ${
            ivr.handsetOffHook
              ? 'bg-emerald-950 text-emerald-200 border-emerald-400'
              : 'bg-slate-950 text-slate-200 border-slate-600'
          }`}
        >
          {ivr.handsetOffHook
            ? ivr.activeExtension
              ? `CONNECTED EXT ${ivr.activeExtension}`
              : 'OFF HOOK'
            : 'ON HOOK'}
        </span>
      </div>

      <div
        data-testid="ivr-lcd"
        className="rounded-lg border border-emerald-400/50 bg-slate-950 p-3 font-mono text-sm text-emerald-200 min-h-[84px] space-y-1"
      >
        <p>{ivr.promptText}</p>
        {ivr.penaltyRemainingSec > 0 && (
          <p className="text-amber-200 font-bold">
            HOLD PENALTY: {ivr.penaltyRemainingSec}s — Press 9 after wait to return.
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {KEYPAD_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            data-testid={`dtmf-${key === '*' ? 'star' : key === '#' ? 'hash' : key}`}
            onClick={() => onDialDigit(key)}
            disabled={ivr.penaltyRemainingSec > 0}
            className="min-h-[48px] min-w-[48px] rounded-lg border border-slate-500 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-mono text-lg font-bold"
          >
            {key}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onPickup}
          className="min-h-[48px] min-w-[48px] rounded-lg border border-emerald-300 bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-semibold"
        >
          Lift Handset
        </button>
        <button
          type="button"
          onClick={onClear}
          className="min-h-[48px] min-w-[48px] rounded-lg border border-slate-500 bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={onHangup}
          className="min-h-[48px] min-w-[48px] rounded-lg border border-rose-300 bg-rose-900 hover:bg-rose-800 text-white text-sm font-semibold"
        >
          Hang Up
        </button>
      </div>
    </section>
  );
}
