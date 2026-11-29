import type { BrandTheme } from '../themes/types.ts';
import { computeHemodynamicState } from './hemodynamics.ts';
import { getIvrTree } from './ivrTrees.ts';
import { generateShiftTimeline } from './timeline.ts';
import type {
  ActiveIncident,
  AlarmPriority,
  BayIndex,
  BayState,
  CaptionEntry,
  DeskStamp,
  IncidentCode,
  RhythmType,
  ShiftAction,
  ShiftState,
} from './types.ts';

function formatClock(elapsedSec: number): string {
  const totalSeconds = 2 * 3600 + 17 * 60 + elapsedSec;
  const hh = String(Math.floor(totalSeconds / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function appendCaption(
  captions: CaptionEntry[],
  elapsedSec: number,
  priority: AlarmPriority,
  text: string,
): CaptionEntry[] {
  const entry: CaptionEntry = {
    id: `cap-${elapsedSec}-${captions.length + 1}`,
    timestampLabel: formatClock(elapsedSec),
    priority,
    text,
  };
  return [entry, ...captions].slice(0, 8);
}

function nextStamp(
  prev: DeskStamp | null,
  label: string,
  tone: DeskStamp['tone'],
): DeskStamp {
  return { seq: (prev?.seq ?? 0) + 1, label, tone };
}

function makeBaselineBay(bayIndex: BayIndex, theme: BrandTheme): BayState {
  const baselines: Record<BayIndex, { hr: number; sbp: number; spo2: number }> = {
    0: { hr: 76, sbp: 122, spo2: 98 },
    1: { hr: 82, sbp: 112, spo2: 97 },
    2: { hr: 72, sbp: 126, spo2: 99 },
    3: { hr: 74, sbp: 124, spo2: 98 },
  };
  const b = baselines[bayIndex];
  const hemo = computeHemodynamicState(b.hr, b.sbp, b.spo2, 'NSR', 0);
  return {
    bayIndex,
    label: theme.bays[bayIndex],
    subtitle: theme.baySubtitles[bayIndex],
    heartRate: b.hr,
    systolicBp: b.sbp,
    spo2: b.spo2,
    rhythm: 'NSR',
    acuityScore: hemo.acuityScore,
    alarmPriority: hemo.alarmPriority,
    colorToken: hemo.colorToken,
    spo2BeepHz: hemo.spo2BeepHz,
    myocardialSalvagePct: hemo.myocardialSalvagePct,
    mutedUntilSec: null,
    activeIncident: null,
  };
}

function getIncidentVitals(code: IncidentCode): {
  rhythm: RhythmType;
  hr: number;
  sbp: number;
  spo2: number;
} {
  switch (code) {
    case 'STEMI_EMS':
      return { rhythm: 'STEMI', hr: 118, sbp: 84, spo2: 92 };
    case 'VTACH_CCU':
      return { rhythm: 'VTACH', hr: 184, sbp: 76, spo2: 88 };
    case 'COMPLETE_HB':
      return { rhythm: 'CHB', hr: 34, sbp: 78, spo2: 89 };
    case 'LVAD_LOWFLOW':
      return { rhythm: 'LVAD_SUCTION', hr: 108, sbp: 82, spo2: 93 };
    case 'BLOOD_HOLD':
      return { rhythm: 'NSR', hr: 126, sbp: 80, spo2: 94 };
    case 'WALKIN_CP':
      return { rhythm: 'STEMI', hr: 112, sbp: 92, spo2: 95 };
    case 'LEAD_OFF':
      return { rhythm: 'LEAD_OFF', hr: 0, sbp: 124, spo2: 98 };
    case 'SPO2_SLIP':
      return { rhythm: 'SPO2_SLIP', hr: 76, sbp: 122, spo2: 76 };
    default:
      return { rhythm: 'NSR', hr: 84, sbp: 118, spo2: 97 };
  }
}

function refreshBayHemodynamics(bay: BayState, elapsedSec: number): BayState {
  if (!bay.activeIncident) {
    const hemo = computeHemodynamicState(bay.heartRate, bay.systolicBp, bay.spo2, 'NSR', 0);
    return {
      ...bay,
      rhythm: 'NSR',
      acuityScore: hemo.acuityScore,
      alarmPriority: hemo.alarmPriority,
      colorToken: hemo.colorToken,
      spo2BeepHz: hemo.spo2BeepHz,
      myocardialSalvagePct: hemo.myocardialSalvagePct,
    };
  }

  const delay = Math.max(0, elapsedSec - bay.activeIncident.startedAtSec);
  const vitals = getIncidentVitals(bay.activeIncident.code);
  const hemo = computeHemodynamicState(
    vitals.hr,
    vitals.sbp,
    vitals.spo2,
    vitals.rhythm,
    delay,
  );

  let alarmPriority = hemo.alarmPriority;
  let colorToken = hemo.colorToken;
  if (bay.activeIncident.code === 'PUMP_OCCL') {
    alarmPriority = 'TECHNICAL';
    colorToken = 'cyan';
  } else if (bay.activeIncident.code === 'BLOOD_HOLD' && alarmPriority === 'NONE') {
    alarmPriority = 'MEDIUM';
    colorToken = 'amber';
  }

  return {
    ...bay,
    heartRate: vitals.hr,
    systolicBp: vitals.sbp,
    spo2: vitals.spo2,
    rhythm: vitals.rhythm,
    acuityScore: hemo.acuityScore,
    alarmPriority,
    colorToken,
    spo2BeepHz: hemo.spo2BeepHz,
    myocardialSalvagePct: hemo.myocardialSalvagePct,
  };
}

function resolveBayIncident(
  state: ShiftState,
  bayIndex: BayIndex,
  captionText: string,
  opts: { isFalseAlarm?: boolean; isCritical?: boolean; stampLabel?: string } = {},
): ShiftState {
  const nextBays = [...state.bays] as [BayState, BayState, BayState, BayState];
  const current = nextBays[bayIndex];
  const hadStemi = current.activeIncident?.code === 'STEMI_EMS';
  nextBays[bayIndex] = makeBaselineBay(bayIndex, state.theme);

  let d2bMinutes = state.metrics.d2bMinutesAchieved;
  let stemiActivated = state.metrics.stemiActivated;
  if (hadStemi && !stemiActivated) {
    const waitSec =
      state.metrics.stemiAlertStartedAtSec !== null
        ? Math.max(5, state.elapsedSec - state.metrics.stemiAlertStartedAtSec)
        : 20;
    d2bMinutes = Math.round((42 + waitSec * 0.45) * 10) / 10;
    stemiActivated = true;
  }

  const label =
    opts.stampLabel ??
    (hadStemi ? 'CATH ACTIVATED' : opts.isFalseAlarm ? 'ARTEFACT CLEARED' : 'CRISIS STABILIZED');

  return {
    ...state,
    bays: nextBays,
    captions: appendCaption(state.captions, state.elapsedSec, 'NONE', captionText),
    lastStamp: nextStamp(state.lastStamp, label, 'emerald'),
    metrics: {
      ...state.metrics,
      alarmsHandled: state.metrics.alarmsHandled + 1,
      falseAlarmsFiltered: state.metrics.falseAlarmsFiltered + (opts.isFalseAlarm ? 1 : 0),
      criticalCrisesResolved: state.metrics.criticalCrisesResolved + (opts.isCritical ? 1 : 0),
      d2bMinutesAchieved: d2bMinutes,
      stemiActivated,
    },
  };
}

export function createInitialState(theme: BrandTheme): ShiftState {
  return {
    phase: 'startup',
    theme,
    seed: 217,
    durationSec: 360,
    elapsedSec: 0,
    selectedBayIndex: 0,
    bays: [
      makeBaselineBay(0, theme),
      makeBaselineBay(1, theme),
      makeBaselineBay(2, theme),
      makeBaselineBay(3, theme),
    ],
    timeline: generateShiftTimeline(217, 360, theme),
    nextTimelineIdx: 0,
    ivr: {
      handsetOffHook: false,
      dialBuffer: '',
      activeExtension: null,
      currentNodeId: null,
      codeInputBuffer: '',
      promptText: `${theme.switchboardName} READY — Lift handset or dial 4-digit extension.`,
      penaltyRemainingSec: 0,
      lastOutcomeMessage: null,
    },
    tube: {
      jammed: false,
      jamStartedAtSec: null,
      canisterLabel: 'STAT Troponin I — Station 402',
      purgeCount: 0,
    },
    intercom: {
      ringingCall: null,
      lastResponseText: null,
    },
    binderOpen: false,
    binderTab: 'extensions',
    prefs: {
      muted: true,
      musicEnabled: true,
      captionsEnabled: true,
      seniorMode: false,
      calmMode: false,
    },
    captions: [
      {
        id: 'cap-init',
        timestampLabel: '02:17:00',
        priority: 'NONE',
        text: `${theme.facilityName} telemetry desk online. Waiting-room captions active.`,
      },
    ],
    metrics: {
      alarmsHandled: 0,
      falseAlarmsFiltered: 0,
      criticalCrisesResolved: 0,
      missedCriticalSlas: 0,
      blindMutePenalties: 0,
      familyCallsDeescalated: 0,
      d2bMinutesAchieved: 52.0,
      stemiActivated: false,
      stemiAlertStartedAtSec: null,
    },
    lastAudioCue: null,
    lastStamp: null,
  };
}

export function simulationReducer(state: ShiftState, action: ShiftAction): ShiftState {
  switch (action.type) {
    case 'START_SHIFT': {
      const seed = action.seed ?? state.seed;
      const durationSec = action.durationSec ?? state.durationSec;
      const base = createInitialState(state.theme);
      const nextPrefs = {
        ...base.prefs,
        ...action.prefs,
        captionsEnabled: action.prefs?.captionsEnabled ?? true,
      };
      const timeline = generateShiftTimeline(seed, durationSec, state.theme);
      return {
        ...base,
        phase: 'running',
        seed,
        durationSec,
        timeline,
        prefs: nextPrefs,
        captions: appendCaption(
          base.captions,
          0,
          'NONE',
          `Shift started (${Math.round(durationSec / 60)} min). Audio: ${nextPrefs.muted ? 'MUTED (Captions ON)' : 'SOUND ON'}.`,
        ),
      };
    }

    case 'RESET_TO_STARTUP': {
      return {
        ...createInitialState(state.theme),
        prefs: state.prefs,
      };
    }

    case 'END_SHIFT_NOW': {
      return {
        ...state,
        phase: 'debrief',
      };
    }

    case 'SELECT_BAY': {
      return {
        ...state,
        selectedBayIndex: action.bayIndex,
      };
    }

    case 'TOGGLE_BINDER': {
      return {
        ...state,
        binderOpen: action.open ?? !state.binderOpen,
      };
    }

    case 'SET_BINDER_TAB': {
      return {
        ...state,
        binderOpen: true,
        binderTab: action.tab,
      };
    }

    case 'UPDATE_PREFS': {
      return {
        ...state,
        prefs: { ...state.prefs, ...action.prefs },
      };
    }

    case 'TICK': {
      if (state.phase !== 'running') return state;

      const nextElapsed = state.elapsedSec + 1;
      let nextState: ShiftState = {
        ...state,
        elapsedSec: nextElapsed,
        ivr: {
          ...state.ivr,
          penaltyRemainingSec: Math.max(0, state.ivr.penaltyRemainingSec - 1),
        },
      };

      const nextBays = [...nextState.bays] as [BayState, BayState, BayState, BayState];
      let captions = nextState.captions;
      let missedCriticalSlas = nextState.metrics.missedCriticalSlas;
      let stemiAlertStartedAtSec = nextState.metrics.stemiAlertStartedAtSec;
      let nextCue = nextState.lastAudioCue;
      let idx = nextState.nextTimelineIdx;

      while (idx < nextState.timeline.length && nextState.timeline[idx].triggerSec <= nextElapsed) {
        const evt = nextState.timeline[idx];
        idx += 1;

        if (evt.code === 'TUBE_JAM') {
          nextState = {
            ...nextState,
            tube: {
              ...nextState.tube,
              jammed: true,
              jamStartedAtSec: nextElapsed,
            },
          };
          captions = appendCaption(captions, nextElapsed, 'TECHNICAL', evt.description);
          nextCue = {
            seq: (nextCue?.seq ?? 0) + 1,
            priority: 'TECHNICAL',
            label: evt.description,
          };
          continue;
        }

        if (evt.code === 'FAMILY_CALL' || evt.code === 'QUEUE_QUERY') {
          if (!nextState.intercom.ringingCall) {
            nextState = {
              ...nextState,
              intercom: {
                ...nextState.intercom,
                ringingCall: {
                  eventId: evt.eventId,
                  code: evt.code,
                  callerLabel:
                    evt.code === 'FAMILY_CALL' ? 'Ward Family Intercom' : 'Clinic Reception Line',
                  message: evt.description,
                  startedAtSec: nextElapsed,
                  slaSeconds: evt.slaSeconds,
                },
              },
            };
          }
          captions = appendCaption(captions, nextElapsed, evt.priority, evt.description);
          nextCue = {
            seq: (nextCue?.seq ?? 0) + 1,
            priority: evt.priority,
            label: evt.description,
          };
          continue;
        }

        const targetBay = nextBays[evt.bayIndex];
        if (!targetBay.activeIncident) {
          const vitals = getIncidentVitals(evt.code);
          const activeIncident: ActiveIncident = {
            eventId: evt.eventId,
            code: evt.code,
            startedAtSec: nextElapsed,
            slaSeconds: evt.slaSeconds,
            priority: evt.priority,
            isNonActionableOrFriction: evt.isNonActionableOrFriction,
            description: evt.description,
            waveformVerified: false,
          };
          nextBays[evt.bayIndex] = refreshBayHemodynamics(
            {
              ...targetBay,
              heartRate: vitals.hr,
              systolicBp: vitals.sbp,
              spo2: vitals.spo2,
              rhythm: vitals.rhythm,
              activeIncident,
            },
            nextElapsed,
          );
          if (evt.code === 'STEMI_EMS' && stemiAlertStartedAtSec === null) {
            stemiAlertStartedAtSec = nextElapsed;
          }
          captions = appendCaption(captions, nextElapsed, evt.priority, evt.description);
          nextCue = {
            seq: (nextCue?.seq ?? 0) + 1,
            priority: evt.priority,
            label: evt.description,
          };
        }
      }

      for (let i = 0; i < 4; i += 1) {
        const bay = nextBays[i];
        const mutedUntilSec =
          bay.mutedUntilSec !== null && nextElapsed >= bay.mutedUntilSec ? null : bay.mutedUntilSec;

        if (bay.activeIncident) {
          const age = nextElapsed - bay.activeIncident.startedAtSec;
          if (age >= bay.activeIncident.slaSeconds) {
            if (!bay.activeIncident.isNonActionableOrFriction) {
              missedCriticalSlas += 1;
              captions = appendCaption(
                captions,
                nextElapsed,
                'HIGH',
                `${bay.label}: Escalation window exceeded (${bay.activeIncident.code}) — team diverted.`,
              );
            }
            nextBays[i] = makeBaselineBay(bay.bayIndex, nextState.theme);
            continue;
          }
          nextBays[i] = refreshBayHemodynamics({ ...bay, mutedUntilSec }, nextElapsed);
        } else {
          nextBays[i] = { ...bay, mutedUntilSec };
        }
      }

      if (nextState.intercom.ringingCall) {
        const call = nextState.intercom.ringingCall;
        if (nextElapsed - call.startedAtSec >= call.slaSeconds) {
          nextState = {
            ...nextState,
            intercom: {
              ringingCall: null,
              lastResponseText: 'Caller disconnected while team handled urgent alerts.',
            },
          };
        }
      }

      const d2bLive =
        !nextState.metrics.stemiActivated && stemiAlertStartedAtSec !== null
          ? Math.round((42 + (nextElapsed - stemiAlertStartedAtSec) * 0.45) * 10) / 10
          : nextState.metrics.d2bMinutesAchieved;

      const phase = nextElapsed >= nextState.durationSec ? 'debrief' : 'running';

      return {
        ...nextState,
        phase,
        bays: nextBays,
        nextTimelineIdx: idx,
        captions,
        lastAudioCue: nextCue,
        metrics: {
          ...nextState.metrics,
          missedCriticalSlas,
          stemiAlertStartedAtSec,
          d2bMinutesAchieved: d2bLive,
        },
      };
    }

    case 'INSPECT_AND_CLEAR_ARTEFACT': {
      const bay = state.bays[action.bayIndex];
      if (!bay.activeIncident) {
        return {
          ...state,
          selectedBayIndex: action.bayIndex,
          captions: appendCaption(
            state.captions,
            state.elapsedSec,
            'NONE',
            `${bay.label}: Baseline NSR confirmed.`,
          ),
          lastStamp: nextStamp(state.lastStamp, 'SINUS CONFIRMED', 'emerald'),
        };
      }

      const code = bay.activeIncident.code;
      if (code === 'LEAD_OFF' || code === 'SPO2_SLIP') {
        return resolveBayIncident(
          { ...state, selectedBayIndex: action.bayIndex },
          action.bayIndex,
          `${bay.label}: Waveform verified — ${code === 'LEAD_OFF' ? 'ECG lead reattached' : 'SpO2 probe reseated'} (false alarm cleared).`,
          {
            isFalseAlarm: true,
            stampLabel: code === 'LEAD_OFF' ? 'LEAD V2 RESEATED' : 'SPO2 PROBE FIXED',
          },
        );
      }

      const nextBays = [...state.bays] as [BayState, BayState, BayState, BayState];
      nextBays[action.bayIndex] = {
        ...bay,
        activeIncident: { ...bay.activeIncident, waveformVerified: true },
      };
      return {
        ...state,
        selectedBayIndex: action.bayIndex,
        bays: nextBays,
        captions: appendCaption(
          state.captions,
          state.elapsedSec,
          bay.alarmPriority,
          `${bay.label}: TRUE ${code} confirmed on waveform! Escalate via Switchboard or Bedside Nurse.`,
        ),
        lastStamp: nextStamp(state.lastStamp, 'TRUE CRISIS VERIFIED', 'amber'),
      };
    }

    case 'MUTE_BAY_ALARM': {
      const bay = state.bays[action.bayIndex];
      const nextBays = [...state.bays] as [BayState, BayState, BayState, BayState];
      nextBays[action.bayIndex] = {
        ...bay,
        mutedUntilSec: state.elapsedSec + 20,
      };

      const isBlindCriticalMute =
        bay.activeIncident !== null &&
        !bay.activeIncident.isNonActionableOrFriction &&
        !bay.activeIncident.waveformVerified;

      return {
        ...state,
        bays: nextBays,
        captions: appendCaption(
          state.captions,
          state.elapsedSec,
          isBlindCriticalMute ? 'HIGH' : 'TECHNICAL',
          isBlindCriticalMute
            ? `${bay.label}: WARNING — Silenced unverified critical alarm (${bay.activeIncident?.code})! Always inspect waveform first.`
            : `${bay.label}: Audible alarm silenced for 20s.`,
        ),
        lastStamp: isBlindCriticalMute
          ? nextStamp(state.lastStamp, 'CHECK WAVEFORM FIRST!', 'crimson')
          : state.lastStamp,
        metrics: {
          ...state.metrics,
          blindMutePenalties: state.metrics.blindMutePenalties + (isBlindCriticalMute ? 1 : 0),
        },
      };
    }

    case 'DISPATCH_BEDSIDE_NURSE': {
      const bay = state.bays[action.bayIndex];
      if (!bay.activeIncident) {
        return {
          ...state,
          captions: appendCaption(
            state.captions,
            state.elapsedSec,
            'NONE',
            `${bay.label}: Bedside check complete — patient stable.`,
          ),
        };
      }
      const code = bay.activeIncident.code;
      if (code === 'PUMP_OCCL') {
        return resolveBayIncident(
          state,
          action.bayIndex,
          `${bay.label}: Bedside nurse unbent IV tubing — infusion occlusion cleared.`,
          { isFalseAlarm: true, stampLabel: 'IV LINE CLEARED' },
        );
      }
      if (code === 'WALKIN_CP') {
        return resolveBayIncident(
          state,
          action.bayIndex,
          `${bay.label}: Bedside team completed STAT 12-Lead ECG (<10 min) & initiated chest-pain workup.`,
          { isCritical: true, stampLabel: 'STAT 12-LEAD SENT' },
        );
      }
      if (code === 'LEAD_OFF' || code === 'SPO2_SLIP') {
        return resolveBayIncident(
          state,
          action.bayIndex,
          `${bay.label}: Bedside nurse reseated sensor after waveform check.`,
          { isFalseAlarm: true, stampLabel: 'SENSOR RESEATED' },
        );
      }
      return {
        ...state,
        captions: appendCaption(
          state.captions,
          state.elapsedSec,
          bay.alarmPriority,
          `${bay.label}: Bedside nurse holding line — still requires Switchboard escalation (${code})!`,
        ),
        lastStamp: nextStamp(state.lastStamp, 'DIAL SWITCHBOARD!', 'amber'),
      };
    }

    case 'IVR_PICKUP': {
      return {
        ...state,
        ivr: {
          ...state.ivr,
          handsetOffHook: true,
          dialBuffer: '',
          activeExtension: null,
          currentNodeId: null,
          codeInputBuffer: '',
          promptText: 'Dial 4-digit extension (4911, 4822, 4400, 4100) — check Protocol Binder.',
          lastOutcomeMessage: null,
        },
      };
    }

    case 'IVR_HANGUP': {
      return {
        ...state,
        ivr: {
          ...state.ivr,
          handsetOffHook: false,
          dialBuffer: '',
          activeExtension: null,
          currentNodeId: null,
          codeInputBuffer: '',
          penaltyRemainingSec: 0,
          promptText: `${state.theme.switchboardName} READY — Lift handset or dial 4-digit extension.`,
        },
      };
    }

    case 'IVR_CLEAR': {
      return {
        ...state,
        ivr: {
          ...state.ivr,
          dialBuffer: '',
          codeInputBuffer: '',
          activeExtension: null,
          currentNodeId: null,
          promptText: state.ivr.handsetOffHook
            ? 'Buffer cleared. Dial 4-digit extension.'
            : `${state.theme.switchboardName} READY — Lift handset or dial 4-digit extension.`,
        },
      };
    }

    case 'IVR_DIAL_DIGIT': {
      if (state.ivr.penaltyRemainingSec > 0) {
        return state;
      }

      const ivrBase = state.ivr.handsetOffHook
        ? state.ivr
        : { ...state.ivr, handsetOffHook: true, lastOutcomeMessage: null };

      if (!ivrBase.activeExtension) {
        const nextDial = `${ivrBase.dialBuffer}${action.digit}`.slice(0, 4);
        if (nextDial.length < 4) {
          return {
            ...state,
            ivr: {
              ...ivrBase,
              dialBuffer: nextDial,
              promptText: `Dialing: ${nextDial}_`,
            },
          };
        }

        const tree = getIvrTree(nextDial, state.theme);
        if (!tree) {
          return {
            ...state,
            ivr: {
              ...ivrBase,
              dialBuffer: '',
              promptText: `Extension ${nextDial} not in service. Valid: 4911, 4822, 4400, 4100.`,
            },
          };
        }

        return {
          ...state,
          ivr: {
            ...ivrBase,
            dialBuffer: nextDial,
            activeExtension: nextDial,
            currentNodeId: 'ROOT',
            codeInputBuffer: '',
            promptText: tree.nodes.ROOT.prompt,
          },
        };
      }

      const tree = getIvrTree(ivrBase.activeExtension, state.theme);
      const nodeId = ivrBase.currentNodeId ?? 'ROOT';
      const node = tree?.nodes[nodeId];
      if (!tree || !node) {
        return state;
      }

      if (node.expectedCode) {
        const nextCode = `${ivrBase.codeInputBuffer}${action.digit}`;
        if (nextCode === node.expectedCode) {
          const targetCodes = node.successCode ?? [];
          let nextState: ShiftState = {
            ...state,
            ivr: {
              ...ivrBase,
              handsetOffHook: false,
              dialBuffer: '',
              activeExtension: null,
              currentNodeId: null,
              codeInputBuffer: '',
              promptText: `${state.theme.switchboardName} READY — ${node.successMessage ?? 'Escalation complete.'}`,
              lastOutcomeMessage: node.successMessage ?? 'Escalation complete.',
            },
            lastStamp: nextStamp(state.lastStamp, 'ESCALATION LOCKED', 'emerald'),
          };

          let resolvedAny = false;
          for (let i = 0; i < 4; i += 1) {
            const bay = nextState.bays[i];
            if (bay.activeIncident && targetCodes.includes(bay.activeIncident.code)) {
              nextState = resolveBayIncident(
                nextState,
                bay.bayIndex,
                node.successMessage ?? `${bay.label} crisis resolved via Switchboard.`,
                { isCritical: true },
              );
              resolvedAny = true;
            }
          }
          if (!resolvedAny) {
            nextState = {
              ...nextState,
              captions: appendCaption(
                nextState.captions,
                nextState.elapsedSec,
                'NONE',
                `${tree.title}: ${node.successMessage ?? 'Confirmed.'}`,
              ),
            };
          }
          return nextState;
        }

        if (!node.expectedCode.startsWith(nextCode)) {
          return {
            ...state,
            ivr: {
              ...ivrBase,
              codeInputBuffer: '',
              promptText: `Invalid sequence (${nextCode}). Expected ${node.expectedCode}. Re-enter or hang up.`,
            },
          };
        }

        return {
          ...state,
          ivr: {
            ...ivrBase,
            codeInputBuffer: nextCode,
            promptText: `${node.prompt} [Entered: ${nextCode}]`,
          },
        };
      }

      const nextNodeId = node.options?.[action.digit];
      if (!nextNodeId || !tree.nodes[nextNodeId]) {
        return {
          ...state,
          ivr: {
            ...ivrBase,
            promptText: `Invalid key '${action.digit}'. ${node.prompt}`,
          },
        };
      }

      const nextNode = tree.nodes[nextNodeId];
      if (nextNode.expectedCode === '') {
        const targetCodes = nextNode.successCode ?? [];
        let nextState: ShiftState = {
          ...state,
          ivr: {
            ...ivrBase,
            handsetOffHook: false,
            dialBuffer: '',
            activeExtension: null,
            currentNodeId: null,
            codeInputBuffer: '',
            promptText: `${state.theme.switchboardName} READY — ${nextNode.successMessage ?? 'Completed.'}`,
            lastOutcomeMessage: nextNode.successMessage ?? 'Completed.',
          },
          lastStamp: nextStamp(state.lastStamp, 'ESCALATION LOCKED', 'emerald'),
        };
        for (let i = 0; i < 4; i += 1) {
          const bay = nextState.bays[i];
          if (bay.activeIncident && targetCodes.includes(bay.activeIncident.code)) {
            nextState = resolveBayIncident(
              nextState,
              bay.bayIndex,
              nextNode.successMessage ?? `${bay.label} resolved.`,
              { isCritical: true },
            );
          }
        }
        return nextState;
      }

      const prefill =
        nextNodeId === 'BYPASS_CHECK' && nextNode.expectedCode?.startsWith(action.digit)
          ? action.digit
          : '';

      return {
        ...state,
        ivr: {
          ...ivrBase,
          currentNodeId: nextNodeId,
          codeInputBuffer: prefill,
          penaltyRemainingSec: nextNode.timePenaltySec ?? 0,
          promptText: prefill ? `${nextNode.prompt} [Entered: ${prefill}]` : nextNode.prompt,
        },
      };
    }

    case 'PURGE_PNEUMATIC_TUBE': {
      if (!state.tube.jammed) {
        return {
          ...state,
          captions: appendCaption(
            state.captions,
            state.elapsedSec,
            'NONE',
            'Pneumatic Tube Station 402 line clear.',
          ),
          lastStamp: nextStamp(state.lastStamp, 'LINE PRESSURE OK', 'emerald'),
        };
      }
      return {
        ...state,
        tube: {
          ...state.tube,
          jammed: false,
          jamStartedAtSec: null,
          purgeCount: state.tube.purgeCount + 1,
        },
        captions: appendCaption(
          state.captions,
          state.elapsedSec,
          'NONE',
          'Pneumatic Tube purged — STAT Troponin I canister delivered to lab.',
        ),
        lastStamp: nextStamp(state.lastStamp, 'CANISTER DELIVERED', 'emerald'),
        metrics: {
          ...state.metrics,
          alarmsHandled: state.metrics.alarmsHandled + 1,
          falseAlarmsFiltered: state.metrics.falseAlarmsFiltered + 1,
        },
      };
    }

    case 'RESPOND_INTERCOM': {
      const call = state.intercom.ringingCall;
      if (!call) return state;

      const reply = action.empathetic
        ? 'Thank you for your patience—our team is stabilizing an urgent arrival and will update your family shortly.'
        : 'Please remain seated; the desk cannot discuss delays right now.';

      return {
        ...state,
        intercom: {
          ringingCall: null,
          lastResponseText: reply,
        },
        captions: appendCaption(
          state.captions,
          state.elapsedSec,
          'NONE',
          action.empathetic
            ? `Intercom de-escalated empathetically (${call.callerLabel}).`
            : `Intercom dismissed abruptly (${call.callerLabel}).`,
        ),
        lastStamp: nextStamp(
          state.lastStamp,
          action.empathetic ? 'FAMILY REASSURED' : 'INTERCOM CLOSED',
          action.empathetic ? 'emerald' : 'amber',
        ),
        metrics: {
          ...state.metrics,
          alarmsHandled: state.metrics.alarmsHandled + 1,
          familyCallsDeescalated:
            state.metrics.familyCallsDeescalated + (action.empathetic ? 1 : 0),
        },
      };
    }

    default:
      return state;
  }
}
