import { useEffect, useReducer, useRef } from 'react';
import { CardiacAudioEngine } from './audio/CardiacAudioEngine';
import { CaptionFeed } from './components/CaptionFeed';
import { DebriefScreen } from './components/DebriefScreen';
import { IntercomPanel } from './components/IntercomPanel';
import { PneumaticTubePanel } from './components/PneumaticTubePanel';
import { ProtocolBinder } from './components/ProtocolBinder';
import { StartupModal } from './components/StartupModal';
import { SwitchboardPanel } from './components/SwitchboardPanel';
import { TelemetryWall } from './components/TelemetryWall';
import { TopHud } from './components/TopHud';
import { createInitialState, simulationReducer } from './core/simulationReducer';
import type { AccessibilityPrefs, BayIndex } from './core/types';
import { commercialTheme } from './themes/commercial/theme';
import type { BrandTheme } from './themes/types';
import { triggerHaptic, useWakeLock } from './utils/deviceHooks';

interface AppProps {
  initialTheme?: BrandTheme;
}

export default function App({ initialTheme = commercialTheme }: AppProps) {
  const [state, dispatch] = useReducer(simulationReducer, initialTheme, createInitialState);
  const audioRef = useRef<CardiacAudioEngine | null>(null);
  const lastCueSeqRef = useRef<number>(0);

  if (!audioRef.current) {
    audioRef.current = new CardiacAudioEngine();
  }

  useWakeLock(state.phase === 'running');

  useEffect(() => {
    document.documentElement.dataset.seniorMode = state.prefs.seniorMode ? 'true' : 'false';
  }, [state.prefs.seniorMode]);

  useEffect(() => {
    audioRef.current?.setMuted(state.prefs.muted);
  }, [state.prefs.muted]);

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

  const handleStartShift = (opts: {
    durationSec: number;
    prefs: Partial<AccessibilityPrefs>;
  }) => {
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

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      {state.phase === 'startup' && (
        <StartupModal
          theme={state.theme}
          initialPrefs={state.prefs}
          onStart={handleStartShift}
        />
      )}

      {state.phase === 'running' && (
        <div className="max-w-7xl mx-auto p-3 sm:p-4 lg:p-5 space-y-4">
          <TopHud
            theme={state.theme}
            elapsedSec={state.elapsedSec}
            durationSec={state.durationSec}
            metrics={state.metrics}
            prefs={state.prefs}
            onTogglePref={handleUpdatePrefs}
            onToggleBinder={() => dispatch({ type: 'TOGGLE_BINDER' })}
            onEndShift={() => dispatch({ type: 'END_SHIFT_NOW' })}
          />

          <CaptionFeed captions={state.captions} enabled={state.prefs.captionsEnabled} />

          <ProtocolBinder
            theme={state.theme}
            open={state.binderOpen}
            activeTab={state.binderTab}
            onSelectTab={(tab) => dispatch({ type: 'SET_BINDER_TAB', tab })}
            onClose={() => dispatch({ type: 'TOGGLE_BINDER', open: false })}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8">
              <TelemetryWall
                bays={state.bays}
                selectedBayIndex={state.selectedBayIndex}
                elapsedSec={state.elapsedSec}
                calmMode={state.prefs.calmMode}
                onSelectBay={(bayIndex: BayIndex) =>
                  dispatch({ type: 'SELECT_BAY', bayIndex })
                }
                onVerifyWaveform={(bayIndex: BayIndex) =>
                  dispatch({ type: 'INSPECT_AND_CLEAR_ARTEFACT', bayIndex })
                }
                onMuteBay={(bayIndex: BayIndex) =>
                  dispatch({ type: 'MUTE_BAY_ALARM', bayIndex })
                }
                onDispatchNurse={(bayIndex: BayIndex) =>
                  dispatch({ type: 'DISPATCH_BEDSIDE_NURSE', bayIndex })
                }
              />
            </div>

            <aside aria-label="Desk Switchboard and Station Controls" className="lg:col-span-4 space-y-4">
              <SwitchboardPanel
                theme={state.theme}
                ivr={state.ivr}
                onPickup={() => dispatch({ type: 'IVR_PICKUP' })}
                onHangup={() => dispatch({ type: 'IVR_HANGUP' })}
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
