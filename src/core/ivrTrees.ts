import type { BrandTheme } from '../themes/types';
import type { IncidentCode } from './types';

export interface IvrNode {
  prompt: string;
  options?: Record<string, string>;
  expectedCode?: string;
  successCode?: IncidentCode[];
  successMessage?: string;
  timePenaltySec?: number;
}

export interface IvrTree {
  extension: string;
  title: string;
  binderBypassCode: string;
  nodes: Record<string, IvrNode>;
}

export interface DirectoryEntry {
  extension: string;
  department: string;
  purpose: string;
  menuPath: string;
  bypassCode: string;
}

export function getIvrDirectory(theme: BrandTheme): DirectoryEntry[] {
  return [
    {
      extension: '4911',
      department: `${theme.bays[2]} Activation`,
      purpose: 'Activate emergency Cath team for incoming STEMI',
      menuPath: '3 → 3 → 24#',
      bypassCode: '#995*',
    },
    {
      extension: '4822',
      department: `${theme.vadDeviceName} Assist Desk`,
      purpose: 'Clear LVAD low-flow suction / pump alarm',
      menuPath: '2 → 1',
      bypassCode: '*77#',
    },
    {
      extension: '4400',
      department: 'Blood Bank & Cross-Match',
      purpose: 'Release STAT 2u PRBC via Pneumatic Tube',
      menuPath: '2 → 1',
      bypassCode: '*44#',
    },
    {
      extension: '4100',
      department: 'Cardiac Registrar Paging',
      purpose: 'Escalate VTach / Complete Heart Block',
      menuPath: '1 → #',
      bypassCode: '*10#',
    },
  ];
}

export function getIvrTree(extension: string, theme: BrandTheme): IvrTree | null {
  const trees: Record<string, IvrTree> = {
    '4911': {
      extension: '4911',
      title: `${theme.switchboardName} — ${theme.bays[2]} Activation`,
      binderBypassCode: '#995*',
      nodes: {
        ROOT: {
          prompt: `${theme.switchboardName}: Appointments press 1. Billing press 2. Clinical Escalation press 3. Compliance Notice press 4.`,
          options: {
            '1': 'TRAP_APPT',
            '2': 'TRAP_BILLING',
            '3': 'CLINICAL_MENU',
            '4': 'TRAP_NOTICE',
            '#': 'BYPASS_CHECK',
            '*': 'BYPASS_CHECK',
          },
        },
        TRAP_APPT: {
          prompt: 'Outpatient scheduling opens at 08:00. Wait time 34 min. Press 9 to return.',
          timePenaltySec: 8,
          options: { '9': 'ROOT' },
        },
        TRAP_BILLING: {
          prompt: 'For invoice statements visit our billing portal. Press 9 to return.',
          timePenaltySec: 8,
          options: { '9': 'ROOT' },
        },
        TRAP_NOTICE: {
          prompt: 'Staff never request wire transfers by phone. Press 9 to return.',
          timePenaltySec: 8,
          options: { '9': 'ROOT' },
        },
        CLINICAL_MENU: {
          prompt: `Clinical Paging. Press 1 Pharmacy, Press 2 Blood Bank, Press 3 ${theme.bays[2]} STEMI Activation.`,
          options: { '1': 'TRAP_APPT', '2': 'TRAP_BILLING', '3': 'CATH_CONFIRM' },
        },
        CATH_CONFIRM: {
          prompt: 'Enter 2-digit STEMI Lead Zone (24 for V2-V4) followed by #.',
          expectedCode: '24#',
          successCode: ['STEMI_EMS'],
          successMessage: `${theme.bays[2]} Cath Team paged & room prepped — D2B clock locked!`,
        },
        BYPASS_CHECK: {
          prompt: 'Binder Override active. Enter full bypass sequence (#995*).',
          expectedCode: '#995*',
          successCode: ['STEMI_EMS'],
          successMessage: `Override accepted! ${theme.bays[2]} Cath Team activated immediately.`,
        },
      },
    },
    '4822': {
      extension: '4822',
      title: `${theme.switchboardName} — ${theme.vadDeviceName} Assist Desk`,
      binderBypassCode: '*77#',
      nodes: {
        ROOT: {
          prompt: 'Mechanical Assist Desk. Press 1 Battery Charger Logistics. Press 2 Urgent Pump Alarm. Or * for Override.',
          options: { '1': 'TRAP_CHARGER', '2': 'VAD_TRIAGE', '*': 'BYPASS_CHECK', '#': 'BYPASS_CHECK' },
        },
        TRAP_CHARGER: {
          prompt: 'Equipment logistics opens Monday 08:30. Press 9 to return.',
          timePenaltySec: 8,
          options: { '9': 'ROOT' },
        },
        VAD_TRIAGE: {
          prompt: 'Confirm continuous pump hum audible: Press 1 YES (Suction hydration protocol), Press 2 NO (Pump-Stop Escalation).',
          options: { '1': 'VAD_DONE', '2': 'VAD_DONE' },
        },
        VAD_DONE: {
          prompt: `${theme.vadDeviceName} Coordinator dispatched to ${theme.bays[1]}!`,
          expectedCode: '',
          successCode: ['LVAD_LOWFLOW'],
          successMessage: `VAD Coordinator engaged — ${theme.bays[1]} suction alarm stabilized.`,
        },
        BYPASS_CHECK: {
          prompt: 'Binder Override active. Enter VAD bypass (*77#).',
          expectedCode: '*77#',
          successCode: ['LVAD_LOWFLOW'],
          successMessage: `VAD Override accepted — Coordinator en route to ${theme.bays[1]}.`,
        },
      },
    },
    '4400': {
      extension: '4400',
      title: `${theme.switchboardName} — Blood Bank`,
      binderBypassCode: '*44#',
      nodes: {
        ROOT: {
          prompt: 'Blood Transfusion Lab. Press 1 Routine Stock. Press 2 STAT Cross-Match. Or * for Override.',
          options: { '1': 'TRAP_STOCK', '2': 'BLOOD_STAT', '*': 'BYPASS_CHECK', '#': 'BYPASS_CHECK' },
        },
        TRAP_STOCK: {
          prompt: 'Routine inventory checks run at 07:00. Press 9 to return.',
          timePenaltySec: 8,
          options: { '9': 'ROOT' },
        },
        BLOOD_STAT: {
          prompt: 'Confirm 2u O-Neg / Cross-Match release to Pneumatic Tube: Press 1 Confirm.',
          options: { '1': 'BLOOD_DONE' },
        },
        BLOOD_DONE: {
          prompt: 'STAT 2u PRBC released to Station 402!',
          expectedCode: '',
          successCode: ['BLOOD_HOLD'],
          successMessage: `Blood Bank cleared hold — 2u PRBC dispatched to ${theme.bays[1]}.`,
        },
        BYPASS_CHECK: {
          prompt: 'Binder Override active. Enter Blood Bank bypass (*44#).',
          expectedCode: '*44#',
          successCode: ['BLOOD_HOLD'],
          successMessage: `STAT Blood override accepted — 2u PRBC en route to ${theme.bays[1]}.`,
        },
      },
    },
    '4100': {
      extension: '4100',
      title: `${theme.switchboardName} — Cardiac Registrar Paging`,
      binderBypassCode: '*10#',
      nodes: {
        ROOT: {
          prompt: 'On-Call Registrar Switch. Press 1 STAT Arrhythmia / Heart Block. Press 2 Roster Queries.',
          options: { '1': 'REG_CONFIRM', '2': 'TRAP_ROSTER', '*': 'BYPASS_CHECK', '#': 'BYPASS_CHECK' },
        },
        TRAP_ROSTER: {
          prompt: 'Roster administration is closed until 08:30. Press 9 to return.',
          timePenaltySec: 8,
          options: { '9': 'ROOT' },
        },
        REG_CONFIRM: {
          prompt: `Confirm ${theme.bays[0]} bedside pacing/anti-arrhythmic response: Press # to confirm.`,
          expectedCode: '#',
          successCode: ['VTACH_CCU', 'COMPLETE_HB'],
          successMessage: `On-Call Registrar acknowledging ${theme.bays[0]} crisis immediately!`,
        },
        BYPASS_CHECK: {
          prompt: 'Binder Override active. Enter Registrar bypass (*10#).',
          expectedCode: '*10#',
          successCode: ['VTACH_CCU', 'COMPLETE_HB'],
          successMessage: `Registrar priority override accepted for ${theme.bays[0]}!`,
        },
      },
    },
  };

  return trees[extension] ?? null;
}
