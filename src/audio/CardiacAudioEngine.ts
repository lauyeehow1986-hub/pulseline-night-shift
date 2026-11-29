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

export class CardiacAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private handsetInput: GainNode | null = null;
  private muted = true;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

      this.ctx = ctx;
      this.compressor = compressor;
      this.masterGain = masterGain;
      this.handsetInput = handsetInput;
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
    env.gain.setValueAtTime(Math.min(0.45, Math.max(0.01, peakAmp)), t0 + Math.max(0.02, durationSec - 0.025));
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

    const pair = (audioSpec.dtmf as Record<string, number[] | undefined>)[key];
    if (!pair || pair.length < 2) return;
    this.scheduleTone(pair[0], 0, 0.09, 0.16, 'sine', this.handsetInput);
    this.scheduleTone(pair[1], 0, 0.09, 0.16, 'sine', this.handsetInput);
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
      this.scheduleTone(659.25, 0.10, 0.12, 0.18, 'triangle', this.handsetInput);
    }
  }

  public playTubePurge(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.compressor) return;
    this.scheduleTone(220, 0, 0.12, 0.16, 'triangle', this.compressor);
    this.scheduleTone(330, 0.11, 0.14, 0.14, 'sine', this.compressor);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.compressor = null;
      this.masterGain = null;
      this.handsetInput = null;
    }
  }
}
