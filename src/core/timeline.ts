import type { BrandTheme } from '../themes/types.ts';
import { createRng, pickOne } from './rng.ts';
import type { BayIndex, IncidentCode, TimelineEvent } from './types.ts';

interface EventTemplate {
  code: IncidentCode;
  bayIndex: BayIndex;
  priority: 'TECHNICAL' | 'MEDIUM' | 'HIGH';
  isNonActionableOrFriction: boolean;
  description: string;
  slaSeconds: number;
}

export function generateShiftTimeline(
  seed: number,
  durationSec: number,
  theme: BrandTheme,
): TimelineEvent[] {
  const rng = createRng(seed);
  const [ccu, cticu, cath, ward] = theme.bays;

  const criticalPool: readonly EventTemplate[] = [
    {
      code: 'STEMI_EMS',
      bayIndex: 2,
      priority: 'HIGH',
      isNonActionableOrFriction: false,
      description: `${theme.dispatchLabel} Pre-Alert: 58yo Anterior STEMI ETA 6 min — Activate ${cath} via Switchboard (4911)`,
      slaSeconds: 65,
    },
    {
      code: 'VTACH_CCU',
      bayIndex: 0,
      priority: 'HIGH',
      isNonActionableOrFriction: false,
      description: `${ccu} Sustained Ventricular Tachycardia (HR 184) — Verify pulse & page Registrar (4100)`,
      slaSeconds: 50,
    },
    {
      code: 'LVAD_LOWFLOW',
      bayIndex: 1,
      priority: 'MEDIUM',
      isNonActionableOrFriction: false,
      description: `${cticu} ${theme.vadDeviceName} Low-Flow Suction Alarm — Check pump hum & call VAD Desk (4822)`,
      slaSeconds: 60,
    },
    {
      code: 'BLOOD_HOLD',
      bayIndex: 1,
      priority: 'MEDIUM',
      isNonActionableOrFriction: false,
      description: `${cticu} Post-Op Hemoglobin Drop — Cross-match 2u PRBC via Blood Bank (4400)`,
      slaSeconds: 60,
    },
    {
      code: 'COMPLETE_HB',
      bayIndex: 0,
      priority: 'HIGH',
      isNonActionableOrFriction: false,
      description: `${ccu} Complete Heart Block (HR 34) — Prepare pacing & page Registrar (4100)`,
      slaSeconds: 50,
    },
    {
      code: 'WALKIN_CP',
      bayIndex: 2,
      priority: 'HIGH',
      isNonActionableOrFriction: false,
      description: `${cath} Walk-In Diaphoretic Chest Tightness — Dispatch Bedside Nurse for STAT 12-Lead ECG (<10 min)`,
      slaSeconds: 55,
    },
  ];

  const fatiguePool: readonly EventTemplate[] = [
    {
      code: 'LEAD_OFF',
      bayIndex: 3,
      priority: 'TECHNICAL',
      isNonActionableOrFriction: true,
      description: `${ward} ECG Lead V2 Detached (Patient turned in sleep) — Verify SpO2 waveform & clear artefact`,
      slaSeconds: 45,
    },
    {
      code: 'SPO2_SLIP',
      bayIndex: 3,
      priority: 'TECHNICAL',
      isNonActionableOrFriction: true,
      description: `${ward} SpO2 Probe Slipped Off Finger — Reads 76% with flat plethysmograph; verify ECG & clear`,
      slaSeconds: 45,
    },
    {
      code: 'PUMP_OCCL',
      bayIndex: 1,
      priority: 'TECHNICAL',
      isNonActionableOrFriction: true,
      description: `${cticu} IV Infusion Pump Upstream Occlusion (Bent tubing) — Dispatch Bedside Nurse`,
      slaSeconds: 45,
    },
    {
      code: 'TUBE_JAM',
      bayIndex: 2,
      priority: 'TECHNICAL',
      isNonActionableOrFriction: true,
      description: `Pneumatic Tube Station 402 Jammed with STAT Troponin I canister — Run pressure purge`,
      slaSeconds: 50,
    },
    {
      code: 'FAMILY_CALL',
      bayIndex: 0,
      priority: 'MEDIUM',
      isNonActionableOrFriction: true,
      description: `${ccu} Intercom: Worried daughter asking why 20-minute update is delayed — De-escalate empathetically`,
      slaSeconds: 55,
    },
    {
      code: 'QUEUE_QUERY',
      bayIndex: 3,
      priority: 'TECHNICAL',
      isNonActionableOrFriction: true,
      description: `Clinic Reception Buzz: Waiting patient frustrated after 35 min — Explain sudden emergency diversion`,
      slaSeconds: 55,
    },
  ];

  // ~61% non-actionable/friction vs ~39% true physiological crises
  const totalCount = durationSec <= 400 ? 18 : 23;
  const fatigueTarget = Math.round(totalCount * 0.61); // 11/18 = 61.1%, 14/23 = 60.9%
  const criticalTarget = totalCount - fatigueTarget;

  const slots: boolean[] = [
    true, // Event 1: routine technical artefact (~8s)
    false, // Event 2: early STEMI pre-alert (~26s)
  ];

  const remainingFatigue = fatigueTarget - 1;
  const remainingCritical = criticalTarget - 1;
  const restPool: boolean[] = [
    ...Array<boolean>(remainingFatigue).fill(true),
    ...Array<boolean>(remainingCritical).fill(false),
  ];

  for (let i = restPool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [restPool[i], restPool[j]] = [restPool[j], restPool[i]];
  }
  slots.push(...restPool);

  const events: TimelineEvent[] = [];
  for (let i = 0; i < totalCount; i += 1) {
    let triggerSec: number;
    if (i === 0) {
      triggerSec = 8;
    } else if (i === 1) {
      triggerSec = 26;
    } else {
      const progress = (i - 1) / Math.max(1, totalCount - 2);
      const curved = Math.round(36 + (durationSec - 66) * Math.pow(progress, 1.1));
      const jitter = Math.floor(rng() * 11) - 5;
      triggerSec = Math.max(32, Math.min(durationSec - 28, curved + jitter));
    }

    let tpl: EventTemplate;
    if (i === 0) {
      tpl = fatiguePool[0]; // LEAD_OFF starter orientation
    } else if (i === 1) {
      tpl = criticalPool[0]; // STEMI_EMS D2B pre-alert
    } else {
      tpl = slots[i] ? pickOne(rng, fatiguePool) : pickOne(rng, criticalPool);
    }

    events.push({
      eventId: `EVT-${String(i + 1).padStart(2, '0')}`,
      triggerSec,
      code: tpl.code,
      bayIndex: tpl.bayIndex,
      priority: tpl.priority,
      isNonActionableOrFriction: tpl.isNonActionableOrFriction,
      description: tpl.description,
      slaSeconds: tpl.slaSeconds,
    });
  }

  events.sort((a, b) => a.triggerSec - b.triggerSec);
  return events;
}
