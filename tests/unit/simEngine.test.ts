import assert from 'node:assert/strict';
import test from 'node:test';
import { commercialTheme } from '../../src/themes/commercial/theme.ts';
import { computeHemodynamicState } from '../../src/core/hemodynamics.ts';
import { generateShiftTimeline } from '../../src/core/timeline.ts';
import { computeDebriefSummary } from '../../src/core/debrief.ts';
import { createInitialState, simulationReducer } from '../../src/core/simulationReducer.ts';

test('generateShiftTimeline is deterministic and maintains ~61% non-actionable ratio', () => {
  const t1 = generateShiftTimeline(217, 600, commercialTheme);
  const t2 = generateShiftTimeline(217, 600, commercialTheme);
  assert.deepEqual(t1, t2);
  assert.equal(t1.length, 23);

  const nonActionable = t1.filter((e) => e.isNonActionableOrFriction).length;
  const pct = (nonActionable / t1.length) * 100;
  assert.ok(pct >= 58 && pct <= 65, `Expected ~61% non-actionable, got ${pct.toFixed(1)}%`);
  assert.equal(t1[0].code, 'LEAD_OFF');
  assert.equal(t1[1].code, 'STEMI_EMS');
});

test('computeHemodynamicState calculates IEC priority, SpO2 pitch, and myocardial salvage decay', () => {
  const tech = computeHemodynamicState(0, 120, 98, 'LEAD_OFF', 10);
  assert.equal(tech.alarmPriority, 'TECHNICAL');
  assert.equal(tech.colorToken, 'cyan');

  const highEarly = computeHemodynamicState(184, 76, 88, 'VTACH', 0);
  assert.equal(highEarly.alarmPriority, 'HIGH');
  assert.equal(highEarly.colorToken, 'crimson');
  assert.equal(highEarly.myocardialSalvagePct, 100);

  const highDelayed = computeHemodynamicState(184, 76, 88, 'VTACH', 40);
  assert.ok(highDelayed.myocardialSalvagePct < highEarly.myocardialSalvagePct);
  assert.ok(highDelayed.spo2BeepHz >= 360 && highDelayed.spo2BeepHz <= 880);
});

test('simulationReducer clears technical artefact vs penalizes blind mute on unverified crisis', () => {
  let state = createInitialState(commercialTheme);
  state = simulationReducer(state, {
    type: 'START_SHIFT',
    durationSec: 360,
    seed: 217,
    prefs: { muted: true, captionsEnabled: true },
  });
  assert.equal(state.phase, 'running');
  assert.equal(state.prefs.captionsEnabled, true);

  // Advance to t=8s -> LEAD_OFF on Bay 3
  for (let i = 0; i < 8; i += 1) {
    state = simulationReducer(state, { type: 'TICK' });
  }
  assert.equal(state.bays[3].activeIncident?.code, 'LEAD_OFF');

  // Inspect & clear technical artefact
  state = simulationReducer(state, { type: 'INSPECT_AND_CLEAR_ARTEFACT', bayIndex: 3 });
  assert.equal(state.bays[3].activeIncident, null);
  assert.equal(state.metrics.falseAlarmsFiltered, 1);

  // Advance to t=26s -> STEMI_EMS on Bay 2
  for (let i = 8; i < 26; i += 1) {
    state = simulationReducer(state, { type: 'TICK' });
  }
  assert.equal(state.bays[2].activeIncident?.code, 'STEMI_EMS');

  // Blind mute on unverified critical alarm increments blindMutePenalties
  state = simulationReducer(state, { type: 'MUTE_BAY_ALARM', bayIndex: 2 });
  assert.equal(state.metrics.blindMutePenalties, 1);

  // Resolve STEMI via IVR binder bypass: 4911 -> #995*
  for (const ch of ['4', '9', '1', '1', '#', '9', '9', '5', '*']) {
    state = simulationReducer(state, { type: 'IVR_DIAL_DIGIT', digit: ch });
  }
  assert.equal(state.bays[2].activeIncident, null);
  assert.equal(state.metrics.stemiActivated, true);
  assert.ok(state.metrics.d2bMinutesAchieved < 90);
});

test('computeDebriefSummary generates NASA-TLX index and 3 empathy cards', () => {
  let state = createInitialState(commercialTheme);
  state = simulationReducer(state, { type: 'START_SHIFT', durationSec: 360, seed: 217 });
  const summary = computeDebriefSummary(state.metrics, commercialTheme);
  assert.equal(summary.cards.length, 3);
  assert.equal(summary.d2bTargetMet, true);
  assert.ok(summary.cognitiveLoadIndex >= 45 && summary.cognitiveLoadIndex <= 100);
});
