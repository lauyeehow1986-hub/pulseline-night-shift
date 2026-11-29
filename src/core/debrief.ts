import type { BrandTheme } from '../themes/types';
import type { ShiftMetrics } from './types';

export interface DebriefCard {
  title: string;
  insight: string;
}

export interface DebriefSummary {
  cognitiveLoadIndex: number;
  d2bTargetMet: boolean;
  metrics: ShiftMetrics;
  cards: [DebriefCard, DebriefCard, DebriefCard];
  footnote: string;
}

export function computeDebriefSummary(
  metrics: ShiftMetrics,
  theme: BrandTheme,
): DebriefSummary {
  const cli = Math.min(
    100,
    Math.round(
      45 +
        metrics.alarmsHandled * 2.5 +
        metrics.missedCriticalSlas * 12 +
        metrics.blindMutePenalties * 6,
    ),
  );

  const d2bTargetMet = metrics.d2bMinutesAchieved < 90;

  return {
    cognitiveLoadIndex: cli,
    d2bTargetMet,
    metrics,
    cards: [
      {
        title: 'Why Clinic Queues Suddenly Slow Down',
        insight: `You juggled ${metrics.alarmsHandled} competing alerts across 4 bays while answering switchboard menus and intercom calls. Behind closed doors, care teams pause routine queues whenever a high-acuity arrival demands immediate diversion.`,
      },
      {
        title: 'The Reality of Hospital Alarm Fatigue',
        insight: `You verified and filtered ${metrics.falseAlarmsFiltered} technical or friction alerts—reflecting real ICUs where over 60% of monitor alarms are non-actionable lead slips or tubing occlusions that still demand visual verification.`,
      },
      {
        title: 'Time Is Heart Muscle',
        insight: `Simulated Door-to-Balloon time: ${metrics.d2bMinutesAchieved.toFixed(1)} min (clinical target <90 min). Pre-hospital ECG alerts and clear switchboard escalation protect critical myocardium every minute.`,
      },
    ],
    footnote: theme.debriefFootnote,
  };
}
