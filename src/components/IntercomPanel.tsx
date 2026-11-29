import type { IntercomState } from '../core/types';

interface IntercomPanelProps {
  intercom: IntercomState;
  onRespond: (empathetic: boolean) => void;
}

export function IntercomPanel({ intercom, onRespond }: IntercomPanelProps) {
  const call = intercom.ringingCall;

  return (
    <section
      aria-label="Family and Clinic Intercom"
      className={`monitor-bezel rounded-xl border-2 p-4 space-y-3 ${
        call ? 'border-cyan-300' : 'border-slate-600'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {/* Metallic speaker grille icon */}
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-md border border-slate-500 bg-slate-950 grid grid-cols-3 gap-0.5 p-1"
          >
            {Array.from({ length: 9 }).map((_, idx) => (
              <span key={idx} className="rounded-full bg-slate-500" />
            ))}
          </span>
          <h2 className="text-base font-bold text-white">Wall Intercom</h2>
        </div>

        <span
          className={`text-xs font-mono font-bold px-2.5 py-1 rounded border ${
            call
              ? 'bg-cyan-950 text-cyan-100 border-cyan-300'
              : 'bg-slate-950 text-slate-200 border-slate-600'
          }`}
        >
          {call ? 'BUZZING' : 'STANDBY'}
        </span>
      </div>

      {call ? (
        <div className="space-y-3">
          <div className="text-sm text-slate-100 bg-slate-950 rounded-lg p-3 border border-cyan-400/60">
            <strong className="text-cyan-200">{call.callerLabel}:</strong> &ldquo;{call.message}&rdquo;
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRespond(true)}
              className="pbx-key min-h-[48px] min-w-[48px] px-3 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 border border-emerald-300 text-white text-sm font-semibold"
            >
              Reassure Empathetically
            </button>
            <button
              type="button"
              onClick={() => onRespond(false)}
              className="pbx-key min-h-[48px] min-w-[48px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-500 text-slate-100 text-sm font-semibold"
            >
              Quick Brush-Off
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-200">
          {intercom.lastResponseText ?? 'Speaker quiet — awaiting waiting-room or family buzz.'}
        </p>
      )}
    </section>
  );
}
