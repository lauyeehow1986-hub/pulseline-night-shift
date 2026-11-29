import { useEffect, useReducer, useRef, useState } from 'react';
import { CardiacAudioEngine } from './audio/CardiacAudioEngine';
import { BedsideInspectorModal } from './components/BedsideInspectorModal';
import { CaptionFeed } from './components/CaptionFeed';
import { CorridorWindow } from './components/CorridorWindow';
import { DebriefScreen } from './components/DebriefScreen';
import { DeskStampToast } from './components/DeskStampToast';
import { IntercomPanel } from './components/IntercomPanel';
import { PneumaticTubePanel } from './components/PneumaticTubePanel';
import { ProtocolBinder } from './components/ProtocolBinder';
import { StartupModal } from './components/StartupModal';
import { SwitchboardPanel } from './components/SwitchboardPanel';
import { TelemetryWall } from './components/TelemetryWall';
import { TopHud } from './components/TopHud';
import { createInitialState, simulationReducer } from './core/simulationReducer';
import type { AccessibilityPrefs, AlarmPriority, BayIndex } from './core/types';
import { commercialTheme } from './themes/commercial/theme';
import type { BrandTheme } from './themes/types';
import { triggerHaptic, useWakeLock } from './utils/deviceHooks';

interface AppProps {
  initialTheme?: BrandTheme;
}

export default function App({ initialTheme = commercialTheme }: AppProps) {
  const [state, dispatch] = useReducer(simulationReducer, initialTheme, createInitialState);
  const [inspectedBayIndex, setInspectedBayIndex] = useState<BayIndex | null>(null);
  const audioRef = useRef<CardiacAudioEngine | null>(null);
  const lastCueSeqRef = useRef<number>(0);
  const lastStampSeqRef = useRef<number>(0);

  if (!audioRef.current) {
    audioRef.current = new CardiacAudioEngine();
  }

  useWakeLock(state.phase === 'running');

  useEffect(() => {
    document.documentElement.dataset.seniorMode = state.prefs.seniorMode ? 'true' : 'false';
  }, [state.prefs.seniorMode]);

  useEffect(() => {
    audioRef.current?.setMuted(state.prefs.muted);
    audioRef.current?.setMusicEnabled(state.prefs.musicEnabled);
    if (state.phase === 'running' && !state.prefs.muted) {
      audioRef.current?.startMusic();
    } else {
      audioRef.current?.stopMusic();
    }
  }, [state.phase, state.prefs.muted, state.prefs.musicEnabled]);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  // 1 Hz deterministic simulation clock
  useEffect(() => {
    if (state.phase !== 'running') return;
    const id = window.setInterval(() => {
      dispatch({ type: 'TICK' });
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.phase]);

  // Adaptive vertical tension score (0=calm, 1=surge, 2=code blue)
  const activeCrisisCount =
    state.bays.filter((b) => b.activeIncident !== null).length +
    (state.tube.jammed ? 1 : 0) +
    (state.intercom.ringingCall ? 1 : 0);

  let highestPriority: AlarmPriority = 'NONE';
  if (state.bays.some((b) => b.alarmPriority === 'HIGH')) {
    highestPriority = 'HIGH';
  } else if (
    state.bays.some((b) => b.alarmPriority === 'MEDIUM') ||
    state.intercom.ringingCall !== null
  ) {
    highestPriority = 'MEDIUM';
  } else if (activeCrisisCount > 0) {
    highestPriority = 'TECHNICAL';
  }

  const tensionLevel: 0 | 1 | 2 =
    highestPriority === 'HIGH' ? 2 : highestPriority === 'MEDIUM' || activeCrisisCount >= 2 ? 1 : 0;

  useEffect(() => {
    audioRef.current?.setTension(tensionLevel, state.prefs.calmMode);
  }, [tensionLevel, state.prefs.calmMode]);

  useEffect(() => {
    const holdActive =
      state.phase === 'running' &&
      !state.prefs.muted &&
      state.ivr.handsetOffHook &&
      state.ivr.penaltyRemainingSec > 0;
    audioRef.current?.setHoldMuzak(holdActive);
  }, [
    state.phase,
    state.prefs.muted,
    state.ivr.handsetOffHook,
    state.ivr.penaltyRemainingSec,
  ]);

  // Synchronized IEC 60601-1-8 audio + haptic feedback on new events
  useEffect(() => {
    const cue = state.lastAudioCue;
    if (!cue || cue.seq === lastCueSeqRef.current) return;
    lastCueSeqRef.current = cue.seq;
    if (!state.prefs.muted) {
      audioRef.current?.playAlarmBurst(cue.priority, state.prefs.calmMode);
    }
    if (cue.priority === 'HIGH') {
      triggerHaptic([80, 50, 80], !state.prefs.calmMode);
    }
  }, [state.lastAudioCue, state.prefs.muted, state.prefs.calmMode]);

  // Tactile stamp foley when actions resolve
  useEffect(() => {
    const stamp = state.lastStamp;
    if (!stamp || stamp.seq === lastStampSeqRef.current) return;
    lastStampSeqRef.current = stamp.seq;
    if (!state.prefs.muted) {
      audioRef.current?.playStamp(stamp.tone);
    }
  }, [state.lastStamp, state.prefs.muted]);

  const handleStartShift = (opts: {
    durationSec: number;
    prefs: Partial<AccessibilityPrefs>;
  }) => {
    setInspectedBayIndex(null);
    if (!opts.prefs.muted) {
      audioRef.current?.unlock();
      audioRef.current?.setMuted(false);
    }
    dispatch({ type: 'START_SHIFT', durationSec: opts.durationSec, prefs: opts.prefs });
  };

  const handleUpdatePrefs = (patch: Partial<AccessibilityPrefs>) => {
    if (patch.muted === false) {
      audioRef.current?.unlock();
      audioRef.current?.setMuted(false);
    }
    dispatch({ type: 'UPDATE_PREFS', prefs: patch });
  };

  const handleDialDigit = (digit: string) => {
    if (!state.prefs.muted) {
      audioRef.current?.playDtmfTone(digit);
    }
    dispatch({ type: 'IVR_DIAL_DIGIT', digit });
  };

  const handlePurgeTube = () => {
    if (!state.prefs.muted) {
      audioRef.current?.playTubePurge();
    }
    dispatch({ type: 'PURGE_PNEUMATIC_TUBE' });
  };

  const inspectedBay = inspectedBayIndex !== null ? state.bays[inspectedBayIndex] : null;

  return (
    <main className="min-h-screen desk-surface text-slate-100">
      {state.phase === 'startup' && (
        <StartupModal
          theme={state.theme}
          initialPrefs={state.prefs}
          onStart={handleStartShift}
        />
      )}

      {state.phase === 'running' && (
        <div className="max-w-7xl mx-auto p-3 sm:p-4 lg:p-5 space-y-4">
          <CorridorWindow
            theme={state.theme}
            highestPriority={highestPriority}
            calmMode={state.prefs.calmMode}
            activeCrisisCount={activeCrisisCount}
          />

          <TopHud
            theme={state.theme}
            elapsedSec={state.elapsedSec}
            durationSec={state.durationSec}
            metrics={state.metrics}
            prefs={state.prefs}
            onTogglePref={handleUpdatePrefs}
            onToggleBinder={() => {
              if (!state.prefs.muted) audioRef.current?.playPageFlip();
              dispatch({ type: 'TOGGLE_BINDER' });
            }}
            onEndShift={() => {
              setInspectedBayIndex(null);
              dispatch({ type: 'END_SHIFT_NOW' });
            }}
          />

          <div className="flex flex-col md:flex-row md:items-start gap-3">
            <div className="flex-1 min-w-0">
              <CaptionFeed captions={state.captions} enabled={state.prefs.captionsEnabled} />
            </div>
            <DeskStampToast stamp={state.lastStamp} calmMode={state.prefs.calmMode} />
          </div>

          <ProtocolBinder
            theme={state.theme}
            open={state.binderOpen}
            activeTab={state.binderTab}
            onSelectTab={(tab) => {
              if (!state.prefs.muted) audioRef.current?.playPageFlip();
              dispatch({ type: 'SET_BINDER_TAB', tab });
            }}
            onClose={() => {
              if (!state.prefs.muted) audioRef.current?.playPageFlip();
              dispatch({ type: 'TOGGLE_BINDER', open: false });
            }}
          />

          <div className="desk-ledge rounded-2xl border border-slate-700/80 p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8">
              <TelemetryWall
                bays={state.bays}
                selectedBayIndex={state.selectedBayIndex}
                elapsedSec={state.elapsedSec}
                calmMode={state.prefs.calmMode}
                onSelectBay={(bayIndex: BayIndex) =>
                  dispatch({ type: 'SELECT_BAY', bayIndex })
                }
                onInspectBay={(bayIndex: BayIndex) => {
                  dispatch({ type: 'SELECT_BAY', bayIndex });
                  setInspectedBayIndex(bayIndex);
                }}
                onMuteBay={(bayIndex: BayIndex) =>
                  dispatch({ type: 'MUTE_BAY_ALARM', bayIndex })
                }
              />
            </div>

            <aside
              aria-label="Desk Switchboard and Station Controls"
              className="lg:col-span-4 space-y-4"
            >
              <SwitchboardPanel
                theme={state.theme}
                ivr={state.ivr}
                onPickup={() => {
                  if (!state.prefs.muted) audioRef.current?.playHandsetClunk(true);
                  dispatch({ type: 'IVR_PICKUP' });
                }}
                onHangup={() => {
                  if (!state.prefs.muted) audioRef.current?.playHandsetClunk(false);
                  dispatch({ type: 'IVR_HANGUP' });
                }}
                onDialDigit={handleDialDigit}
                onClear={() => dispatch({ type: 'IVR_CLEAR' })}
              />

              <PneumaticTubePanel tube={state.tube} onPurge={handlePurgeTube} />

              <IntercomPanel
                intercom={state.intercom}
                onRespond={(empathetic) =>
                  dispatch({ type: 'RESPOND_INTERCOM', empathetic })
                }
              />
            </aside>
          </div>
        </div>
      )}

      {state.phase === 'running' && (
        <BedsideInspectorModal
          bay={inspectedBay}
          theme={state.theme}
          onClose={() => setInspectedBayIndex(null)}
          onVerifyOrClear={(bayIndex) =>
            dispatch({ type: 'INSPECT_AND_CLEAR_ARTEFACT', bayIndex })
          }
          onDispatchNurse={(bayIndex) =>
            dispatch({ type: 'DISPATCH_BEDSIDE_NURSE', bayIndex })
          }
        />
      )}

      {state.phase === 'debrief' && (
        <DebriefScreen
          theme={state.theme}
          metrics={state.metrics}
          onPlayAgain={() => dispatch({ type: 'RESET_TO_STARTUP' })}
        />
      )}
    </main>
  );
}
