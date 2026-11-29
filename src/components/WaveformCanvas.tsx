import { useEffect, useRef } from 'react';
import type { ColorToken, RhythmType } from '../core/types';

interface WaveformCanvasProps {
  rhythm: RhythmType;
  heartRate: number;
  colorToken: ColorToken;
  calmMode: boolean;
  label: string;
}

const TRACE_COLORS: Record<ColorToken, string> = {
  emerald: '#34d399',
  cyan: '#22d3ee',
  amber: '#fbbf24',
  crimson: '#fb7185',
};

function sampleEcg(phase: number, rhythm: RhythmType, tSec: number): number {
  const p = ((phase % 1) + 1) % 1;

  if (rhythm === 'LEAD_OFF') {
    // High-frequency interference / disconnected electrode baseline wander
    return Math.sin(tSec * 42) * 0.24 + Math.cos(tSec * 19) * 0.14;
  }

  if (rhythm === 'VFIB') {
    return (
      Math.sin(tSec * 23) * 0.34 +
      Math.sin(tSec * 37 + 1.1) * 0.25 +
      Math.cos(tSec * 13) * 0.18
    );
  }

  if (rhythm === 'VTACH') {
    // Wide monomorphic rapid complexes
    return Math.sin(p * Math.PI * 2) * 0.62 + Math.sin(p * Math.PI * 4) * 0.22;
  }

  if (rhythm === 'CHB') {
    // Dissociated slow ventricular escape + wandering P wave
    const pWave = Math.exp(-Math.pow((((tSec * 1.1) % 1) - 0.2) / 0.04, 2)) * 0.16;
    const qrs = Math.exp(-Math.pow((p - 0.5) / 0.03, 2)) * 0.78 - Math.exp(-Math.pow((p - 0.54) / 0.02, 2)) * 0.25;
    return pWave + qrs;
  }

  // Standard P-QRS-T complex (NSR, STEMI, LVAD_SUCTION, SPO2_SLIP)
  const pWave = Math.exp(-Math.pow((p - 0.18) / 0.035, 2)) * 0.14;
  const qDip = -Math.exp(-Math.pow((p - 0.31) / 0.012, 2)) * 0.16;
  const rPeak = Math.exp(-Math.pow((p - 0.34) / 0.014, 2)) * 0.88;
  const sDip = -Math.exp(-Math.pow((p - 0.37) / 0.013, 2)) * 0.22;

  let stSegment = 0;
  if (rhythm === 'STEMI') {
    // Tombstone ST-elevation merging into T wave
    stSegment = Math.exp(-Math.pow((p - 0.48) / 0.09, 2)) * 0.46;
  }
  const tWave = Math.exp(-Math.pow((p - 0.58) / 0.06, 2)) * (rhythm === 'STEMI' ? 0.32 : 0.24);

  return pWave + qDip + rPeak + sDip + stSegment + tWave;
}

function samplePleth(phase: number, rhythm: RhythmType): number {
  if (rhythm === 'SPO2_SLIP' || rhythm === 'VFIB') {
    // Flat sensor line when probe slipped off finger or no perfusing pulse
    return 0;
  }
  if (rhythm === 'LVAD_SUCTION') {
    // Continuous-flow VAD has markedly dampened pulsatility
    return Math.sin(phase * Math.PI * 2) * 0.08;
  }
  const p = ((phase % 1) + 1) % 1;
  const systolic = Math.exp(-Math.pow((p - 0.42) / 0.09, 2)) * 0.72;
  const dicrotic = Math.exp(-Math.pow((p - 0.62) / 0.07, 2)) * 0.28;
  return systolic + dicrotic;
}

function buildStaticGrid(width: number, height: number, dpr: number): HTMLCanvasElement {
  const grid = document.createElement('canvas');
  grid.width = Math.max(1, Math.floor(width * dpr));
  grid.height = Math.max(1, Math.floor(height * dpr));
  const gctx = grid.getContext('2d');
  if (!gctx) return grid;

  gctx.scale(dpr, dpr);
  gctx.fillStyle = '#060a11';
  gctx.fillRect(0, 0, width, height);

  // Minor 12px clinical grid
  gctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
  gctx.lineWidth = 1;
  gctx.beginPath();
  for (let x = 0; x <= width; x += 12) {
    gctx.moveTo(x + 0.5, 0);
    gctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += 12) {
    gctx.moveTo(0, y + 0.5);
    gctx.lineTo(width, y + 0.5);
  }
  gctx.stroke();

  // Major 60px clinical grid
  gctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
  gctx.beginPath();
  for (let x = 0; x <= width; x += 60) {
    gctx.moveTo(x + 0.5, 0);
    gctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += 60) {
    gctx.moveTo(0, y + 0.5);
    gctx.lineTo(width, y + 0.5);
  }
  gctx.stroke();

  return grid;
}

export function WaveformCanvas({
  rhythm,
  heartRate,
  colorToken,
  calmMode,
  label,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 300, height: 92, dpr: 1 });
  const propsRef = useRef({ rhythm, heartRate, colorToken, calmMode });
  propsRef.current = { rhythm, heartRate, colorToken, calmMode };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(180, Math.floor(rect.width));
      const height = Math.max(76, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      sizeRef.current = { width, height, dpr };
      gridRef.current = buildStaticGrid(width, height, dpr);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(canvas);

    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (nowMs: number) => {
      const ctx = canvas.getContext('2d');
      const grid = gridRef.current;
      const { width, height, dpr } = sizeRef.current;
      const { rhythm: r, heartRate: hr, colorToken: ct, calmMode: calm } = propsRef.current;

      if (ctx && grid) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(grid, 0, 0);
        ctx.scale(dpr, dpr);

        const elapsedSec = (nowMs - startMs) / 1000;
        const sweepDurationSec = 3.2;
        const sweepX = ((elapsedSec % sweepDurationSec) / sweepDurationSec) * width;
        const effectiveHr = r === 'LEAD_OFF' ? 76 : Math.max(30, Math.min(200, hr || 75));
        const beatsPerSec = effectiveHr / 60;

        const ecgBaseY = height * 0.39;
        const ecgAmp = height * 0.28;
        const plethBaseY = height * 0.84;
        const plethAmp = height * 0.22;

        // Draw ECG trace
        ctx.strokeStyle = TRACE_COLORS[ct];
        ctx.lineWidth = 2;
        ctx.shadowColor = calm ? 'transparent' : TRACE_COLORS[ct];
        ctx.shadowBlur = calm ? 0 : 4;
        ctx.beginPath();
        let started = false;
        for (let x = 0; x < width; x += 2) {
          const distAhead = (x - sweepX + width) % width;
          if (distAhead < 14) {
            started = false;
            continue;
          }
          const tAtX = (x / width) * sweepDurationSec + Math.floor(elapsedSec / sweepDurationSec) * sweepDurationSec;
          const phase = tAtX * beatsPerSec;
          const y = ecgBaseY - sampleEcg(phase, r, tAtX) * ecgAmp;
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();

        // Draw SpO2 plethysmograph trace
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.75;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        started = false;
        for (let x = 0; x < width; x += 2) {
          const distAhead = (x - sweepX + width) % width;
          if (distAhead < 14) {
            started = false;
            continue;
          }
          const tAtX = (x / width) * sweepDurationSec + Math.floor(elapsedSec / sweepDurationSec) * sweepDurationSec;
          const phase = tAtX * beatsPerSec;
          const y = plethBaseY - samplePleth(phase, r) * plethAmp;
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();

        // Subtle sweep cursor line
        ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
        ctx.fillRect(sweepX, 0, 1.5, height);
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`${label} live ECG and SpO2 waveform showing ${rhythm}`}
      className="w-full h-24 rounded-lg border border-slate-700 bg-slate-950 block"
    />
  );
}
