import type { AlarmPriority, ColorToken, RhythmType } from './types';

export interface HemodynamicResult {
  rhythm: RhythmType;
  acuityScore: number;
  alarmPriority: AlarmPriority;
  colorToken: ColorToken;
  spo2BeepHz: number;
  myocardialSalvagePct: number;
  alerts: string[];
}

export function computeHemodynamicState(
  heartRate: number,
  systolicBp: number,
  spo2: number,
  rhythm: RhythmType,
  unaddressedDelaySec = 0,
): HemodynamicResult {
  if (rhythm === 'LEAD_OFF') {
    return {
      rhythm,
      acuityScore: 5,
      alarmPriority: 'TECHNICAL',
      colorToken: 'cyan',
      spo2BeepHz: 660,
      myocardialSalvagePct: 100,
      alerts: ['Technical artefact: ECG lead disconnected — verify waveform'],
    };
  }

  if (rhythm === 'SPO2_SLIP') {
    return {
      rhythm,
      acuityScore: 5,
      alarmPriority: 'TECHNICAL',
      colorToken: 'cyan',
      spo2BeepHz: 420,
      myocardialSalvagePct: 100,
      alerts: ['Technical artefact: SpO2 sensor slipped (flat plethysmograph)'],
    };
  }

  let acuity = 0;
  const alerts: string[] = [];

  if (rhythm === 'VFIB' || rhythm === 'VTACH') {
    acuity += 60;
    alerts.push(`Lethal arrhythmia: ${rhythm}`);
  } else if (rhythm === 'STEMI' || rhythm === 'CHB') {
    acuity += 45;
    alerts.push(`Critical cardiac state: ${rhythm}`);
  } else if (rhythm === 'LVAD_SUCTION') {
    acuity += 35;
    alerts.push('LVAD low-flow suction event — verify pump hum');
  }

  if (heartRate < 45 || heartRate > 150) {
    acuity += 25;
    alerts.push(`Extreme HR (${heartRate} bpm)`);
  }
  if (systolicBp < 85) {
    acuity += 30;
    alerts.push(`Hypotension (SBP ${systolicBp} mmHg)`);
  }
  if (spo2 < 90) {
    acuity += 25;
    alerts.push(`Hypoxemia (SpO2 ${spo2}%)`);
  }

  const delayPenalty = Math.min(35, Math.floor(unaddressedDelaySec * 0.45));
  const totalAcuity = Math.min(100, acuity + delayPenalty);

  let alarmPriority: AlarmPriority = 'NONE';
  let colorToken: ColorToken = 'emerald';
  if (totalAcuity >= 65) {
    alarmPriority = 'HIGH';
    colorToken = 'crimson';
  } else if (totalAcuity >= 30) {
    alarmPriority = 'MEDIUM';
    colorToken = 'amber';
  }

  const clampedSpo2 = Math.max(70, Math.min(100, spo2));
  const spo2BeepHz = Math.round(360 + ((clampedSpo2 - 70) / 30) * 520);
  const myocardialSalvagePct = Math.max(
    15,
    Math.round((100 - unaddressedDelaySec * 0.35) * 10) / 10,
  );

  return {
    rhythm,
    acuityScore: totalAcuity,
    alarmPriority,
    colorToken,
    spo2BeepHz,
    myocardialSalvagePct,
    alerts,
  };
}
