# PULSELINE: NIGHT SHIFT

A tactile cardiac telemetry and hospital switchboard crisis simulation PWA set at the fictional **Harbourview Cardiac Command** (*Pier 4 Medical Annex*, `Harbour EMS-99`).

**Live Test PWA (GitHub Pages):** https://lauyeehow1986-hub.github.io/pulseline-night-shift/

## Key Features (Phase 0 & Phase 1)
- **4-Bay Live Telemetry Wall (`60 FPS` Canvas 2D):** Real-time high-DPI ECG and SpO2 plethysmograph sweeps across `CCU-Alpha`, `CTICU-Bravo`, `Cath-Bay 3`, and `Tele-Wing 4` with offscreen static grid caching.
- **Alarm Fatigue vs. Critical Triage:** Deterministic shift timeline balancing ~61% non-actionable technical artefacts/friction (detached leads, slipped SpO2 probes, infusion occlusions, jammed pneumatic tubes, family intercom buzzes) against true cardiac emergencies and Door-to-Balloon (`<90 min`) STEMI activations.
- **Corded `HALCYON-PBX` IVR Switchboard:** Procedural ITU-T DTMF keypad (`300–3400 Hz` bandpass + `WaveShaperNode` warmth), branching menu trees, 8-second trap penalties, and Laminated Protocol Binder bypass codes (`#995*`, `*77#`, `*44#`, `*10#`).
- **IEC 60601-1-8 Audio DSP & Waiting-Room Etiquette:** Single shared `AudioContext` with `DynamicsCompressorNode` capped at `<= -6 dBFS`, mandatory Muted/Captions startup choice, live caption mirror (`aria-live="polite"`), and 1-tap Senior Large Print (`18px+`) & Calm Mode (`<= 0.8 Hz`, zero rapid flash).
- **Offline-First Workbox PWA:** `CacheFirst` offline shell, `Screen Wake Lock API`, Android `Vibration API`, and strict CSP-clean externalized scripts.

## Local Development & Verification

```bash
npm install
npm run dev
```

### Build & Tests
```bash
npm run typecheck
npm run test:unit
npm run build
npm run test:e2e
```

## Disclaimer
Fictional medical-desk simulation game for entertainment and empathy. Not a medical device and does not diagnose, treat, cure, or prevent any medical condition. If you or someone nearby experiences real chest pain, sudden collapse, or breathing trouble, stop playing and contact local emergency services immediately.
