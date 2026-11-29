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
      className={`rounded-xl border p-4 space-y-3 bg-slate-900 ${
        call ? 'border-cyan-300' : 'border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">Family &amp; Reception Intercom</h2>
        <span
          className={`text-xs font-mono font-bold px-2.5 py-1 rounded border ${
            call
              ? 'bg-cyan-950 text-cyan-100 border-cyan-300'
              : 'bg-slate-950 text-slate-200 border-slate-600'
          }`}
        >
          {call ? 'INCOMING BUZZ' : 'IDLE'}
        </span>
      </div>

      {call ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-100 bg-slate-950 rounded-lg p-3 border border-slate-700">
            <strong className="text-cyan-200">{call.callerLabel}:</strong> {call.message}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRespond(true)}
              className="min-h-[48px] min-w-[48px] px-3 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 border border-emerald-300 text-white text-sm font-semibold"
            >
              Reassure Empathetically
            </button>
            <button
              type="button"
              onClick={() => onRespond(false)}
              className="min-h-[48px] min-w-[48px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-500 text-slate-100 text-sm font-semibold"
            >
              Quick Brush-Off
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-200">
          {intercom.lastResponseText ?? 'No active waiting-room or family intercom buzz.'}
        </p>
      )}
    </section>
  );
}
