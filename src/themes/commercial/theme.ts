import type { BrandTheme } from '../types';

export const commercialTheme: BrandTheme = {
  mode: 'commercial',
  gameTitle: 'PULSELINE: NIGHT SHIFT',
  facilityName: 'Harbourview Cardiac Command',
  locationLabel: 'Pier 4 Medical Annex — Maritime District',
  dispatchLabel: 'Harbour EMS-99',
  switchboardName: 'HALCYON-PBX',
  vadDeviceName: 'PulseFlow-3',
  bays: ['CCU-Alpha', 'CTICU-Bravo', 'Cath-Bay 3', 'Tele-Wing 4'],
  baySubtitles: [
    'Coronary Care Desk',
    'Cardiothoracic ICU',
    'Cath Lab Intake',
    'Telemetry Step-Down',
  ],
  disclaimer:
    'Fictional medical-desk simulation game for entertainment and empathy. Not a medical device and does not diagnose, treat, cure, or prevent any medical condition.',
  emergencyGuidance:
    'If you or someone nearby experiences real chest pain, sudden collapse, or breathing trouble, stop playing and contact local emergency services immediately.',
  debriefFootnote:
    'Behind every waiting-room delay is a night-shift team balancing real crises against dozens of non-actionable technical alerts.',
};
