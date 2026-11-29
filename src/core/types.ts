import type { BrandTheme } from '../themes/types';

export type BayIndex = 0 | 1 | 2 | 3;

export type RhythmType =
  | 'NSR'
  | 'STEMI'
  | 'VTACH'
  | 'VFIB'
  | 'CHB'
  | 'LVAD_SUCTION'
  | 'LEAD_OFF'
  | 'SPO2_SLIP';

export type AlarmPriority = 'NONE' | 'TECHNICAL' | 'MEDIUM' | 'HIGH';

export type ColorToken = 'emerald' | 'cyan' | 'amber' | 'crimson';

export type IncidentCode =
  | 'STEMI_EMS'
  | 'VTACH_CCU'
  | 'LVAD_LOWFLOW'
  | 'BLOOD_HOLD'
  | 'COMPLETE_HB'
  | 'WALKIN_CP'
  | 'LEAD_OFF'
  | 'SPO2_SLIP'
  | 'PUMP_OCCL'
  | 'TUBE_JAM'
  | 'FAMILY_CALL'
  | 'QUEUE_QUERY';

export interface TimelineEvent {
  eventId: string;
  triggerSec: number;
  code: IncidentCode;
  bayIndex: BayIndex;
  priority: Exclude<AlarmPriority, 'NONE'>;
  isNonActionableOrFriction: boolean;
  description: string;
  slaSeconds: number;
}

export interface ActiveIncident {
  eventId: string;
  code: IncidentCode;
  startedAtSec: number;
  slaSeconds: number;
  priority: Exclude<AlarmPriority, 'NONE'>;
  isNonActionableOrFriction: boolean;
  description: string;
  waveformVerified: boolean;
}

export interface BayState {
  bayIndex: BayIndex;
  label: string;
  subtitle: string;
  heartRate: number;
  systolicBp: number;
  spo2: number;
  rhythm: RhythmType;
  acuityScore: number;
  alarmPriority: AlarmPriority;
  colorToken: ColorToken;
  spo2BeepHz: number;
  myocardialSalvagePct: number;
  mutedUntilSec: number | null;
  activeIncident: ActiveIncident | null;
}

export interface IvrState {
  handsetOffHook: boolean;
  dialBuffer: string;
  activeExtension: string | null;
  currentNodeId: string | null;
  codeInputBuffer: string;
  promptText: string;
  penaltyRemainingSec: number;
  lastOutcomeMessage: string | null;
}

export interface TubeState {
  jammed: boolean;
  jamStartedAtSec: number | null;
  canisterLabel: string;
  purgeCount: number;
}

export interface IntercomCall {
  eventId: string;
  code: 'FAMILY_CALL' | 'QUEUE_QUERY';
  callerLabel: string;
  message: string;
  startedAtSec: number;
  slaSeconds: number;
}

export interface IntercomState {
  ringingCall: IntercomCall | null;
  lastResponseText: string | null;
}

export interface AccessibilityPrefs {
  muted: boolean;
  musicEnabled: boolean;
  captionsEnabled: boolean;
  seniorMode: boolean;
  calmMode: boolean;
}

export interface DeskStamp {
  seq: number;
  label: string;
  tone: 'emerald' | 'amber' | 'crimson';
}

export interface CaptionEntry {
  id: string;
  timestampLabel: string;
  priority: AlarmPriority;
  text: string;
}

export interface ShiftMetrics {
  alarmsHandled: number;
  falseAlarmsFiltered: number;
  criticalCrisesResolved: number;
  missedCriticalSlas: number;
  blindMutePenalties: number;
  familyCallsDeescalated: number;
  d2bMinutesAchieved: number;
  stemiActivated: boolean;
  stemiAlertStartedAtSec: number | null;
}

export type BinderTab = 'extensions' | 'triage' | 'protocols';

export type ShiftPhase = 'startup' | 'running' | 'debrief';

export interface ShiftState {
  phase: ShiftPhase;
  theme: BrandTheme;
  seed: number;
  durationSec: number;
  elapsedSec: number;
  selectedBayIndex: BayIndex;
  bays: [BayState, BayState, BayState, BayState];
  timeline: TimelineEvent[];
  nextTimelineIdx: number;
  ivr: IvrState;
  tube: TubeState;
  intercom: IntercomState;
  binderOpen: boolean;
  binderTab: BinderTab;
  prefs: AccessibilityPrefs;
  captions: CaptionEntry[];
  metrics: ShiftMetrics;
  lastAudioCue: { seq: number; priority: Exclude<AlarmPriority, 'NONE'>; label: string } | null;
  lastStamp: DeskStamp | null;
}

export type ShiftAction =
  | {
      type: 'START_SHIFT';
      durationSec?: number;
      seed?: number;
      prefs?: Partial<AccessibilityPrefs>;
    }
  | { type: 'TICK' }
  | { type: 'SELECT_BAY'; bayIndex: BayIndex }
  | { type: 'INSPECT_AND_CLEAR_ARTEFACT'; bayIndex: BayIndex }
  | { type: 'MUTE_BAY_ALARM'; bayIndex: BayIndex }
  | { type: 'DISPATCH_BEDSIDE_NURSE'; bayIndex: BayIndex }
  | { type: 'IVR_PICKUP' }
  | { type: 'IVR_HANGUP' }
  | { type: 'IVR_DIAL_DIGIT'; digit: string }
  | { type: 'IVR_CLEAR' }
  | { type: 'PURGE_PNEUMATIC_TUBE' }
  | { type: 'RESPOND_INTERCOM'; empathetic: boolean }
  | { type: 'TOGGLE_BINDER'; open?: boolean }
  | { type: 'SET_BINDER_TAB'; tab: BinderTab }
  | { type: 'UPDATE_PREFS'; prefs: Partial<AccessibilityPrefs> }
  | { type: 'END_SHIFT_NOW' }
  | { type: 'RESET_TO_STARTUP' };
