import { getIvrDirectory } from '../core/ivrTrees';
import type { BinderTab } from '../core/types';
import type { BrandTheme } from '../themes/types';

interface ProtocolBinderProps {
  theme: BrandTheme;
  open: boolean;
  activeTab: BinderTab;
  onSelectTab: (tab: BinderTab) => void;
  onClose: () => void;
}

export function ProtocolBinder({
  theme,
  open,
  activeTab,
  onSelectTab,
  onClose,
}: ProtocolBinderProps) {
  if (!open) return null;

  const directory = getIvrDirectory(theme);

  return (
    <section
      aria-label="Laminated Protocol Binder"
      data-testid="protocol-binder"
      className="relative overflow-hidden rounded-xl border-2 border-amber-400 bg-slate-900 p-4 pl-6 space-y-4 shadow-2xl"
    >
      {/* Metallic Ring-Binder Spine */}
      <div
        aria-hidden="true"
        className="absolute left-0 top-0 bottom-0 w-3 bg-slate-800 border-r border-slate-600 flex flex-col justify-evenly items-center py-2"
      >
        {[0, 1, 2, 3, 4].map((ring) => (
          <span key={ring} className="w-2.5 h-2 rounded-full bg-slate-300 border border-slate-950" />
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-lg font-bold text-amber-200">
          Laminated Desk Protocol Binder (REV-A)
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[48px] min-w-[48px] px-4 py-2 rounded-lg border border-slate-500 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold"
        >
          Close Binder
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Binder sections">
        {(
          [
            ['extensions', 'Extensions & Bypass'],
            ['triage', 'Waveform Triage'],
            ['protocols', 'D2B & LVAD Rules'],
          ] as const
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={activeTab === tabId}
            onClick={() => onSelectTab(tabId)}
            className={`min-h-[48px] min-w-[48px] px-4 py-2 rounded-t-lg border-t-2 border-x-2 border-b text-sm font-semibold ${
              activeTab === tabId
                ? 'bg-amber-900 border-amber-300 text-amber-50'
                : 'bg-slate-950 border-slate-600 text-slate-200 hover:border-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'extensions' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {directory.map((entry) => (
            <div
              key={entry.extension}
              className="rounded-lg border border-slate-700 bg-slate-950 p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white">{entry.department}</span>
                <span className="font-mono font-bold text-emerald-200">
                  EXT {entry.extension}
                </span>
              </div>
              <p className="text-sm text-slate-200">{entry.purpose}</p>
              <p className="text-sm font-mono text-amber-200">
                Menu: {entry.menuPath} | Bypass: {entry.bypassCode}
              </p>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'triage' && (
        <ul className="space-y-2 text-sm text-slate-100">
          <li className="rounded-lg border border-slate-700 bg-slate-950 p-3">
            <strong className="text-cyan-200">ECG Lead Off:</strong> High-frequency baseline noise on ECG while the SpO2 plethysmograph stays steady. Open Inspect Sensors and snap V2 back on.
          </li>
          <li className="rounded-lg border border-slate-700 bg-slate-950 p-3">
            <strong className="text-cyan-200">SpO2 Sensor Slip:</strong> Flat plethysmograph line reading ~76% while ECG remains regular sinus rhythm. Reseat finger probe.
          </li>
          <li className="rounded-lg border border-slate-700 bg-slate-950 p-3">
            <strong className="text-rose-200">True VTach / STEMI / CHB:</strong> Never blindly silence! Page Registrar (4100) or activate {theme.bays[2]} (4911).
          </li>
        </ul>
      )}

      {activeTab === 'protocols' && (
        <ul className="space-y-2 text-sm text-slate-100">
          <li className="rounded-lg border border-slate-700 bg-slate-950 p-3">
            <strong className="text-emerald-200">STEMI Door-to-Balloon (&lt;90 min):</strong> Pre-hospital ambulance alerts save ~24 minutes when {theme.bays[2]} is paged early via Ext 4911 (#995*).
          </li>
          <li className="rounded-lg border border-slate-700 bg-slate-950 p-3">
            <strong className="text-amber-200">{theme.vadDeviceName} Paradox:</strong> Continuous-flow VAD patients have minimal pulse on SpO2 pleth and can stay conscious during VTach. Dial 4822 (*77#).
          </li>
        </ul>
      )}
    </section>
  );
}
