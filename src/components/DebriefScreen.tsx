import { computeDebriefSummary } from '../core/debrief';
import type { ShiftMetrics } from '../core/types';
import type { BrandTheme } from '../themes/types';

interface DebriefScreenProps {
  theme: BrandTheme;
  metrics: ShiftMetrics;
  onPlayAgain: () => void;
}

export function DebriefScreen({ theme, metrics, onPlayAgain }: DebriefScreenProps) {
  const summary = computeDebriefSummary(metrics, theme);

  return (
    <section
      aria-labelledby="debrief-title"
      data-testid="debrief-screen"
      className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 flex items-center justify-center"
    >
      <div className="max-w-4xl w-full rounded-2xl border border-emerald-400/50 bg-slate-900 shadow-2xl p-5 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-sm font-mono uppercase tracking-wider px-3 py-1.5 rounded bg-emerald-950 text-emerald-200 border border-emerald-400/50">
            Morning Handover Debrief
          </span>
          <span className="text-sm font-mono text-slate-200">{theme.facilityName}</span>
        </div>

        <div className="space-y-2">
          <h1 id="debrief-title" className="text-2xl sm:text-3xl font-bold text-white">
            Behind the Double Doors — Shift Empathy Summary
          </h1>
          <p className="text-base text-slate-200">{summary.footnote}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-700 bg-slate-950 p-3">
            <span className="block text-xs text-slate-300 uppercase">Cognitive Load</span>
            <span className="text-2xl font-mono font-bold text-cyan-200">
              {summary.cognitiveLoadIndex}/100
            </span>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-950 p-3">
            <span className="block text-xs text-slate-300 uppercase">Artefacts Filtered</span>
            <span className="text-2xl font-mono font-bold text-emerald-200">
              {metrics.falseAlarmsFiltered}
            </span>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-950 p-3">
            <span className="block text-xs text-slate-300 uppercase">D2B Simulated</span>
            <span className="text-2xl font-mono font-bold text-amber-200">
              {metrics.d2bMinutesAchieved.toFixed(1)}m
            </span>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-950 p-3">
            <span className="block text-xs text-slate-300 uppercase">Families Reassured</span>
            <span className="text-2xl font-mono font-bold text-white">
              {metrics.familyCallsDeescalated}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {summary.cards.map((card) => (
            <article
              key={card.title}
              className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-2"
            >
              <h2 className="text-base font-bold text-emerald-200">{card.title}</h2>
              <p className="text-sm text-slate-200 leading-relaxed">{card.insight}</p>
            </article>
          ))}
        </div>

        <div className="rounded-xl border border-amber-400/50 bg-amber-950/50 p-4 text-sm text-amber-100 space-y-1">
          <p className="font-semibold">{theme.disclaimer}</p>
          <p className="text-amber-200">{theme.emergencyGuidance}</p>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            data-testid="play-again-btn"
            onClick={onPlayAgain}
            className="min-h-[52px] min-w-[48px] px-6 py-3 rounded-xl bg-emerald-900 hover:bg-emerald-800 border border-emerald-300 text-white font-bold"
          >
            Return to Shift Setup
          </button>
        </div>
      </div>
    </section>
  );
}
