import { useEffect } from 'react';
import type { BayState, IncidentCode } from '../core/types';
import type { BrandTheme } from '../themes/types';

interface BedsideInspectorModalProps {
  bay: BayState | null;
  theme: BrandTheme;
  onClose: () => void;
  onVerifyOrClear: (bayIndex: BayState['bayIndex']) => void;
  onDispatchNurse: (bayIndex: BayState['bayIndex']) => void;
}

const ESCALATION_EXT: Partial<Record<IncidentCode, string>> = {
  STEMI_EMS: '4911 (Cath-Bay Activation — #995*)',
  VTACH_CCU: '4100 (Cardiac Registrar — *10#)',
  COMPLETE_HB: '4100 (Cardiac Registrar — *10#)',
  LVAD_LOWFLOW: '4822 (VAD Assist Desk — *77#)',
  BLOOD_HOLD: '4400 (Blood Bank STAT — *44#)',
};

export function BedsideInspectorModal({
  bay,
  theme,
  onClose,
  onVerifyOrClear,
  onDispatchNurse,
}: BedsideInspectorModalProps) {
  useEffect(() => {
    if (!bay) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bay, onClose]);

  if (!bay) return null;

  const code = bay.activeIncident?.code ?? null;
  const isLeadOff = code === 'LEAD_OFF';
  const isSpo2Slip = code === 'SPO2_SLIP';
  const isPumpOccl = code === 'PUMP_OCCL';
  const isWalkInCp = code === 'WALKIN_CP';
  const extHint = code ? ESCALATION_EXT[code] : undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="inspector-title"
        data-testid="bedside-inspector-modal"
        className="max-w-xl w-full max-h-[88vh] overflow-y-auto rounded-2xl border-2 border-cyan-400 bg-slate-900 p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-200">
              Bedside Sensor Check • {theme.facilityName}
            </p>
            <h2 id="inspector-title" className="text-xl font-bold text-white">
              {bay.label} — {bay.subtitle}
            </h2>
          </div>
          <button
            type="button"
            data-testid="close-inspector-btn"
            onClick={onClose}
            className="min-h-[48px] min-w-[48px] px-4 py-2 rounded-lg border border-slate-500 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold"
          >
            Close
          </button>
        </div>

        {/* Visual Bedside Patient & Harness SVG */}
        <div className="rounded-xl border border-slate-700 bg-slate-950 p-3">
          <svg
            viewBox="0 0 360 150"
            role="img"
            aria-label={`Bedside sensor diagram for ${bay.label}`}
            className="w-full h-36"
          >
            {/* Torso silhouette */}
            <rect x="30" y="28" width="110" height="96" rx="18" fill="#0f172a" stroke="#334155" strokeWidth="2" />
            <circle cx="85" cy="18" r="12" fill="#0f172a" stroke="#334155" strokeWidth="2" />
            {/* RA / LA / LL leads */}
            <circle cx="52" cy="48" r="7" fill="#34d399" />
            <text x="45" y="40" fill="#cbd5e1" fontSize="9" fontFamily="monospace">RA</text>
            <circle cx="118" cy="48" r="7" fill="#34d399" />
            <text x="112" y="40" fill="#cbd5e1" fontSize="9" fontFamily="monospace">LA</text>
            <circle cx="60" cy="104" r="7" fill="#34d399" />
            <text x="53" y="120" fill="#cbd5e1" fontSize="9" fontFamily="monospace">LL</text>

            {/* V2 Electrode (dangling when LEAD_OFF) */}
            <circle
              cx={isLeadOff ? 105 : 88}
              cy={isLeadOff ? 92 : 70}
              r="9"
              fill={isLeadOff ? '#fbbf24' : '#34d399'}
              stroke="#020617"
              strokeWidth="2"
            />
            {isLeadOff && (
              <circle cx="88" cy="70" r="9" fill="none" stroke="#22d3ee" strokeDasharray="3 2" strokeWidth="2" />
            )}
            <text x="80" y="60" fill={isLeadOff ? '#fde68a' : '#a7f3d0'} fontSize="10" fontFamily="monospace" fontWeight="bold">
              {isLeadOff ? 'V2 OFF!' : 'V2 OK'}
            </text>

            {/* Hand & Finger SpO2 Clip */}
            <rect x="172" y="40" width="74" height="58" rx="12" fill="#0f172a" stroke="#334155" strokeWidth="2" />
            <rect
              x={isSpo2Slip ? 226 : 196}
              y={isSpo2Slip ? 98 : 44}
              width="28"
              height="18"
              rx="5"
              fill={isSpo2Slip ? '#fbbf24' : '#22d3ee'}
            />
            <text x="176" y="30" fill={isSpo2Slip ? '#fde68a' : '#a5f3fc'} fontSize="10" fontFamily="monospace" fontWeight="bold">
              {isSpo2Slip ? 'SpO2 SLIPPED!' : 'SpO2 CLIP OK'}
            </text>

            {/* IV Line & Infusion Pump */}
            <path
              d={isPumpOccl ? 'M275,25 Q305,65 270,82 T290,126' : 'M285,25 L285,126'}
              fill="none"
              stroke={isPumpOccl ? '#fbbf24' : '#34d399'}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <text x="262" y="18" fill={isPumpOccl ? '#fde68a' : '#a7f3d0'} fontSize="10" fontFamily="monospace" fontWeight="bold">
              {isPumpOccl ? 'IV KINK!' : 'IV FLOW OK'}
            </text>
          </svg>
        </div>

        <p className="text-sm text-slate-100 bg-slate-950 border border-slate-700 rounded-lg p-3">
          {bay.activeIncident
            ? bay.activeIncident.description
            : 'All electrodes, SpO2 sensor, and infusion lines are seated cleanly. Patient in stable sinus rhythm.'}
        </p>

        {isLeadOff && (
          <button
            type="button"
            data-testid="fix-artefact-btn"
            onClick={() => {
              onVerifyOrClear(bay.bayIndex);
              onClose();
            }}
            className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-cyan-900 hover:bg-cyan-800 border border-cyan-300 text-white font-bold"
          >
            Snap V2 Electrode Back On (Clear False Alarm)
          </button>
        )}

        {isSpo2Slip && (
          <button
            type="button"
            data-testid="fix-artefact-btn"
            onClick={() => {
              onVerifyOrClear(bay.bayIndex);
              onClose();
            }}
            className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-cyan-900 hover:bg-cyan-800 border border-cyan-300 text-white font-bold"
          >
            Reseat Finger SpO2 Probe (Clear False Alarm)
          </button>
        )}

        {isPumpOccl && (
          <button
            type="button"
            data-testid="fix-nurse-btn"
            onClick={() => {
              onDispatchNurse(bay.bayIndex);
              onClose();
            }}
            className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-emerald-900 hover:bg-emerald-800 border border-emerald-300 text-white font-bold"
          >
            Straighten IV Tubing (Bedside Nurse)
          </button>
        )}

        {isWalkInCp && (
          <button
            type="button"
            data-testid="fix-nurse-btn"
            onClick={() => {
              onDispatchNurse(bay.bayIndex);
              onClose();
            }}
            className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-emerald-900 hover:bg-emerald-800 border border-emerald-300 text-white font-bold"
          >
            Dispatch Bedside Nurse — STAT 12-Lead ECG (&lt;10m)
          </button>
        )}

        {extHint && (
          <div className="space-y-3 rounded-xl border border-rose-400 bg-rose-950/60 p-4">
            <p className="text-sm font-bold text-rose-100">
              TRUE CLINICAL CRISIS CONFIRMED — All sensors intact. Dial {theme.switchboardName} EXT{' '}
              <span className="font-mono underline">{extHint}</span>!
            </p>
            <button
              type="button"
              data-testid="verify-crisis-btn"
              onClick={() => {
                onVerifyOrClear(bay.bayIndex);
                onClose();
              }}
              className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-rose-900 hover:bg-rose-800 border border-rose-300 text-white font-bold"
            >
              Confirm True Crisis &amp; Jump to Switchboard
            </button>
          </div>
        )}

        {!bay.activeIncident && (
          <button
            type="button"
            onClick={() => {
              onVerifyOrClear(bay.bayIndex);
              onClose();
            }}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 border border-emerald-300 text-white font-semibold"
          >
            Confirm Sinus Rhythm &amp; Return to Desk
          </button>
        )}
      </div>
    </div>
  );
}
