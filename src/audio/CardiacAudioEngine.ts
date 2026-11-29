import audioSpec from './audioSpec.json';
import type { AlarmPriority } from '../core/types';

function makeWarmthCurve(drive = 2.2): Float32Array<ArrayBuffer> {
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

const PAD_CHORDS: readonly number[][] = [
  [146.83, 220.0, 261.63, 329.63], // Dm9
  [130.81, 196.0, 246.94, 293.66], // Cmaj9
  [116.54, 174.61, 220.0, 293.66], // Bbmaj7
  [110.0, 164.81, 220.0, 261.63],  // Am7
];

const BASS_OSTINATO = [73.42, 73.42, 87.31, 73.42, 65.41, 65.41, 82.41, 55.0];
const ARP_NOTES = [293.66, 349.23, 440.0, 466.16, 440.0, 349.23, 329.63, 261.63];
const MUZAK_CHORDS: readonly number[][] = [
  [523.25, 659.25, 783.99],
  [440.0, 523.25, 659.25],
  [587.33, 698.46, 880.0],
  [493.88, 587.33, 783.99],
];

export class CardiacAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private foleyBus: GainNode | null = null;
  private handsetInput: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = true;
  private musicEnabled = true;
  private calmMode = false;
  private tension: 0 | 1 | 2 = 0;
  private holdMuzakActive = false;

  private musicTimerId: number | null = null;
  private muzakTimerId: number | null = null;
  private stepIdx = 0;
  private muzakIdx = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = audioSpec.compressor.threshold;
      compressor.knee.value = audioSpec.compressor.knee;
      compressor.ratio.value = audioSpec.compressor.ratio;
      compressor.attack.value = audioSpec.compressor.attack;
      compressor.release.value = audioSpec.compressor.release;

      const masterGain = ctx.createGain();
      // Hard safety ceiling <= -6 dBFS (maxLinearGain 0.48 < 0.50118)
      masterGain.gain.value = this.muted ? 0.0001 : audioSpec.maxLinearGain;

      // Adaptive music bed bus with warm low-pass anti-aliasing filter + sidechain ducking
      const musicBus = ctx.createGain();
      musicBus.gain.value = this.musicEnabled ? 0.55 : 0.0001;
      const musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 1800;
      musicBus.connect(musicFilter);
      musicFilter.connect(compressor);

      // Tactile desk foley bus
      const foleyBus = ctx.createGain();
      foleyBus.gain.value = 0.7;
      foleyBus.connect(compressor);

      // Corded handset bandpass (300–3400 Hz) + WaveShaper warmth
      const handsetInput = ctx.createGain();
      handsetInput.gain.value = 0.85;
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = audioSpec.handsetBandpassHz.highpass;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = audioSpec.handsetBandpassHz.lowpass;

      const shaper = ctx.createWaveShaper();
      shaper.curve = makeWarmthCurve(2.2);
      shaper.oversample = '4x';

      handsetInput.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(shaper);
      shaper.connect(compressor);

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Pre-build short noise buffer for pneumatic/paper foley
      const noiseLen = Math.floor(ctx.sampleRate * 0.4);
      const nb = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = nb.getChannelData(0);
      for (let i = 0; i < noiseLen; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      this.ctx = ctx;
      this.compressor = compressor;
      this.masterGain = masterGain;
      this.musicBus = musicBus;
      this.musicFilter = musicFilter;
      this.foleyBus = foleyBus;
      this.handsetInput = handsetInput;
      this.noiseBuffer = nb;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = muted ? 0.0001 : audioSpec.maxLinearGain;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.exponentialRampToValueAtTime(target, now + 0.04);
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const target = enabled ? 0.55 : 0.0001;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(Math.max(0.0001, this.musicBus.gain.value), now);
    this.musicBus.gain.exponentialRampToValueAtTime(target, now + 0.12);
  }

  public setTension(tension: 0 | 1 | 2, calmMode: boolean): void {
    this.tension = tension;
    this.calmMode = calmMode;
    if (this.ctx && this.musicFilter) {
      const targetFreq = calmMode ? 1100 : tension === 2 ? 2600 : tension === 1 ? 2100 : 1550;
      this.musicFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.4);
    }
  }

  public startMusic(): void {
    if (typeof window === 'undefined') return;
    if (this.musicTimerId !== null) return;
    this.musicTimerId = window.setInterval(() => {
      this.tickMusicStep();
    }, 240);
  }

  public stopMusic(): void {
    if (typeof window === 'undefined') return;
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    this.setHoldMuzak(false);
  }

  private tickMusicStep(): void {
    if (this.muted || !this.musicEnabled || !this.ctx || !this.musicBus) return;
    if (this.ctx.state !== 'running') return;

    const step = this.stepIdx % 16;
    this.stepIdx += 1;

    // Layer 0: Warm dark D-minor pad on beat 0 & sub-bass heartbeat thump
    if (step === 0) {
      const chord = PAD_CHORDS[Math.floor(this.stepIdx / 16) % PAD_CHORDS.length];
      chord.forEach((freq) => {
        this.scheduleTone(freq, 0, 3.6, 0.045, 'triangle', this.musicBus!);
      });
    }

    // Gentle lub-dub sub-bass heartbeat (faster at Tension 2 unless Calm Mode)
    const heartbeatModulo = !this.calmMode && this.tension === 2 ? 4 : 8;
    if (step % heartbeatModulo === 0) {
      this.schedulePitchDrop(64, 38, 0.16, 0.13, this.musicBus);
    } else if (step % heartbeatModulo === 1) {
      this.schedulePitchDrop(54, 34, 0.12, 0.08, this.musicBus);
    }

    if (this.calmMode) return;

    // Layer 1 (Tension >= 1): Muted analog bass ostinato + soft clockwork tick
    if (this.tension >= 1 && step % 2 === 0) {
      const bassNote = BASS_OSTINATO[(step / 2) % BASS_OSTINATO.length];
      this.scheduleTone(bassNote, 0, 0.19, this.tension === 2 ? 0.11 : 0.08, 'sawtooth', this.musicBus);
      this.scheduleNoiseBurst(0.018, 3200, 0.025, this.musicBus);
    }

    // Layer 2 (Tension == 2): Urgent thriller synth arpeggio
    if (this.tension === 2) {
      const arpNote = ARP_NOTES[step % ARP_NOTES.length];
      this.scheduleTone(arpNote, 0, 0.14, 0.055, 'triangle', this.musicBus);
    }
  }

  public setHoldMuzak(active: boolean): void {
    if (typeof window === 'undefined') return;
    if (active === this.holdMuzakActive) return;
    this.holdMuzakActive = active;

    if (!active) {
      if (this.muzakTimerId !== null) {
        window.clearInterval(this.muzakTimerId);
        this.muzakTimerId = null;
      }
      return;
    }

    if (this.muzakTimerId === null) {
      this.playMuzakBeat();
      this.muzakTimerId = window.setInterval(() => {
        this.playMuzakBeat();
      }, 480);
    }
  }

  private playMuzakBeat(): void {
    if (this.muted || !this.ctx || !this.handsetInput) return;
    const chord = MUZAK_CHORDS[this.muzakIdx % MUZAK_CHORDS.length];
    const note = chord[this.muzakIdx % chord.length];
    this.muzakIdx += 1;
    this.scheduleTone(note, 0, 0.36, 0.075, 'sine', this.handsetInput);
    this.scheduleTone(chord[0] * 0.5, 0, 0.4, 0.05, 'triangle', this.handsetInput);
  }

  private duckMusicForAlarm(): void {
    if (!this.ctx || !this.musicBus || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(0.14, now, 0.03);
    this.musicBus.gain.setTargetAtTime(0.55, now + 0.75, 0.35);
  }

  private schedulePitchDrop(
    startHz: number,
    endHz: number,
    durationSec: number,
    peakAmp: number,
    destination: AudioNode,
  ): void {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endHz), t0 + durationSec);

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.min(0.4, peakAmp), t0 + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    osc.connect(env);
    env.connect(destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  private scheduleNoiseBurst(
    durationSec: number,
    centerHz: number,
    peakAmp: number,
    destination: AudioNode,
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerHz;
    filter.Q.value = 1.6;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.min(0.35, peakAmp), t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    src.connect(filter);
    filter.connect(env);
    env.connect(destination);
    src.start(t0);
    src.stop(t0 + durationSec + 0.02);
  }

  private scheduleTone(
    freqHz: number,
    startOffsetSec: number,
    durationSec: number,
    peakAmp: number,
    type: OscillatorType,
    destination: AudioNode,
  ): void {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + startOffsetSec;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqHz, t0);

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.min(0.45, Math.max(0.01, peakAmp)), t0 + 0.015);
    env.gain.setValueAtTime(
      Math.min(0.45, Math.max(0.01, peakAmp)),
      t0 + Math.max(0.02, durationSec - 0.025),
    );
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    osc.connect(env);
    env.connect(destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  public playAlarmBurst(priority: Exclude<AlarmPriority, 'NONE'>, calmMode = false): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.compressor) return;

    this.duckMusicForAlarm();
    const spec = audioSpec.bursts[priority];
    const amp = calmMode ? 0.18 : priority === 'HIGH' ? 0.34 : 0.24;
    const wave: OscillatorType = priority === 'HIGH' ? 'triangle' : 'sine';

    spec.frequenciesHz.forEach((freq, idx) => {
      const offset = spec.offsetsSec[idx] ?? idx * 0.16;
      this.scheduleTone(freq, offset, spec.pulseDurationSec, amp, wave, this.compressor!);
    });
  }

  public playDtmfTone(key: string): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.handsetInput) return;

    this.playKeyClick();
    const pair = (audioSpec.dtmf as Record<string, number[] | undefined>)[key];
    if (!pair || pair.length < 2) return;
    this.scheduleTone(pair[0], 0, 0.09, 0.16, 'sine', this.handsetInput);
    this.scheduleTone(pair[1], 0, 0.09, 0.16, 'sine', this.handsetInput);
  }

  public playKeyClick(): void {
    if (this.muted || !this.ctx || !this.foleyBus) return;
    this.scheduleNoiseBurst(0.022, 1900, 0.09, this.foleyBus);
  }

  public playHandsetClunk(offHook: boolean): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.foleyBus) return;
    this.schedulePitchDrop(offHook ? 160 : 120, 58, 0.09, 0.16, this.foleyBus);
    this.scheduleNoiseBurst(0.035, 950, 0.07, this.foleyBus);
    if (offHook) {
      this.scheduleTone(350, 0.08, 0.18, 0.05, 'sine', this.handsetInput!);
      this.scheduleTone(440, 0.08, 0.18, 0.05, 'sine', this.handsetInput!);
    }
  }

  public playPageFlip(): void {
    if (this.muted || !this.ctx || !this.foleyBus) return;
    this.scheduleNoiseBurst(0.085, 2400, 0.075, this.foleyBus);
  }

  public playStamp(tone: 'emerald' | 'amber' | 'crimson'): void {
    if (this.muted || !this.ctx || !this.foleyBus) return;
    this.schedulePitchDrop(140, 48, 0.09, 0.2, this.foleyBus);
    if (tone === 'emerald') {
      this.scheduleTone(523.25, 0.03, 0.08, 0.09, 'triangle', this.foleyBus);
      this.scheduleTone(659.25, 0.09, 0.11, 0.09, 'triangle', this.foleyBus);
    } else if (tone === 'crimson') {
      this.scheduleTone(220.0, 0.03, 0.14, 0.11, 'sawtooth', this.foleyBus);
    }
  }

  public playHandsetFeedback(kind: 'trap' | 'success'): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.handsetInput) return;

    if (kind === 'trap') {
      this.scheduleTone(440, 0, 0.12, 0.14, 'sawtooth', this.handsetInput);
      this.scheduleTone(370, 0.14, 0.16, 0.14, 'sawtooth', this.handsetInput);
    } else {
      this.scheduleTone(523.25, 0, 0.09, 0.18, 'triangle', this.handsetInput);
      this.scheduleTone(659.25, 0.1, 0.12, 0.18, 'triangle', this.handsetInput);
    }
  }

  public playTubePurge(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.foleyBus) return;
    this.scheduleNoiseBurst(0.28, 1600, 0.15, this.foleyBus);
    this.schedulePitchDrop(280, 90, 0.18, 0.16, this.foleyBus);
    this.scheduleTone(330, 0.18, 0.12, 0.1, 'sine', this.foleyBus);
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.compressor = null;
      this.masterGain = null;
      this.musicBus = null;
      this.musicFilter = null;
      this.foleyBus = null;
      this.handsetInput = null;
    }
  }
}
