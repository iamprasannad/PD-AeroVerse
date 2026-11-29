# PD AeroVerse – Fighter Jet Simulator

> **Audit status — 29 November 2026:** This is a working procedural 3D prototype. The requested CesiumJS real-Earth/photorealistic upgrade is **not implemented**. The production build and TypeScript check passed, and representative browser interactions were checked. Full acceptance, hardware compatibility, and target-laptop performance remain unverified. See [AUDIT.md](AUDIT.md) for evidence, [BACKLOG.md](BACKLOG.md) for open work, and [ASSET_ATTRIBUTION.md](ASSET_ATTRIBUTION.md) for licensing notes. The feature list below describes existing implementation, not completion of the master prompt.

**Tagline:** *Experience the skies. Command the cockpit. Explore the world.*

PD AeroVerse is an educational, non-combat, interactive 3D browser-based fighter jet flight simulator built with React, TypeScript, Vite, Three.js, React Three Fiber, Zustand, Web Audio API, and the Gamepad API.

> **Educational Disclaimer:** PD AeroVerse is an educational entertainment flight simulator. It uses simplified aerodynamic models, publicly available reference data, and clearly labeled conceptual cockpit/airframe representations rather than certified flight-training software or restricted military avionics.

---

## Features Implemented

- **Skippable 3D Cinematic Intro**: Misty morning mountain range flyover transitioning into an illuminated modern aircraft hangar.
- **Global Fighter Aircraft Library**: 65+ aircraft across 13 countries and collaborations (India, USA, Russia/USSR, France, China, UK/Europe, Sweden, Japan, South Korea, Pakistan/China, Türkiye, Israel, Taiwan) with verified status badges (`Operational`, `Retired`, `Prototype / Demonstrator`, `Under Development`, `Cancelled`), roles, dimensions, pronunciation + speech audio, facts, and public sources.
- **Interactive 3D Hangar**: Country/generation/search filters, livery switching, side-by-side aircraft comparison, animated bay doors, canopy open/close, gear retraction, flaps, engine & control-surface test, and orbit/walk-around controls.
- **Interactive 3D First-Person Cockpit**: Four distinct cockpit layouts (`analog-classic`, `hybrid-4gen`, `glass-45gen`, `panoramic-5gen`), animated stick/sidestick, throttle lever, rudder pedals, live canvas-textured MFDs / analog gauges, collimated 3D HUD glass, clickable switches (Gear, Flaps, Airbrake, Master Engine, Lights, Canopy, HUD, Brightness) with audio clicks and beginner-friendly hover tooltips.
- **6DOF Fixed-Timestep Flight Physics**: Lift/AoA curve with stalls, induced & parasitic drag, thrust + afterburner, altitude air density lapse, runway contact/takeoff/landing rollout, and three difficulty modes (`Beginner`, `Intermediate`, `Advanced`).
- **Living 3D World & 15 Exploration Regions**: Streaming procedural terrain chunks, instanced 3D vegetation, animated water, runways with night lighting, distant skylines, scenic aircraft carrier groups, civilian air traffic, and birds.
- **24-Hour Dynamic Sky & 12 Weather Presets**: Atmospheric scattering shader, sun/moon/stars, day-night cycle slider, clouds, rain/snow particles, lightning flashes, thunder, and visibility fog.
- **Procedural Web Audio Synthesizer**: Real-time turbine whine, exhaust roar, afterburner rumble, wind rush, rain on canopy, cockpit muffling vs. exterior sound, switch clicks, and independent channel volumes.
- **11 Camera Perspectives + Photo Mode + Replay**: Pilot/Wide/Instrument cockpit, Chase, Rear, Wing, Nose, Orbit, Ground, Free, Passenger views; Photo Mode with exposure, FOV, color grading, watermark, and PNG screenshot capture; lightweight timeline Replay scrubber.
- **Flight Academy, Peaceful Challenges & Local Journal**: 12 interactive lessons with diagrams and demo sorties, 11 non-combat challenges, 10 achievements, and JSON export/reset stored locally in `localStorage`.
- **Keyboard, Mouse, Touch & Gamepad/HOTAS Calibration**: Live axis/button calibration page, deadzone/sensitivity/inversion tuning, custom key rebinding, and mobile touchscreen controls.

---

## Local Installation & Development

```bash
npm install
npm run dev
```

Build production bundle:

```bash
npm run build
npm run preview
```

---

## Default Keyboard Controls

| Key | Action |
| --- | --- |
| `W` / `S` | Pitch down / Pitch up |
| `A` / `D` | Roll left / Roll right |
| `Q` / `E` | Yaw left / Yaw right |
| `Shift` / `Ctrl` | Increase / Decrease throttle |
| `G` | Toggle landing gear |
| `F` | Cycle flaps |
| `B` | Toggle airbrake |
| `L` | Toggle exterior lights |
| `C` | Cycle 11 camera modes |
| `V` | Recenter cockpit view |
| `H` | Toggle HUD |
| `M` | Open interactive flight map |
| `P` | Pause / Resume simulation |
| `Esc` | Open Settings drawer |
| Mouse Drag | Look around cockpit / orbit camera |

---

## Personal Branding Assets

To display your custom logo and signature across the loading screen, main menu, hangar, settings, about page, and Photo Mode watermark:

1. Place your logo image at `public/branding/logo.png`.
2. Place your signature image at `public/branding/signature.png`.

The application automatically loads them with relative base-path support (`./branding/...`) for GitHub Pages.

---

## GitHub Pages Deployment

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repository **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The included workflow `.github/workflows/deploy.yml` builds with `VITE_BASE_PATH=./` and deploys `./dist` automatically.

---

## Asset Attribution & Known Limitations

- **3D Aircraft & Cockpits**: Currently rendered using original, procedurally generated parametric Three.js geometry grouped by airframe archetype (`delta-canard`, `delta-tail`, `stealth-twin`, `stealth-single`, `twin-tail-swept`, `swing-wing`, `classic-swept`, `needle-interceptor`, `vtol-shoulder`, `twin-boom-early`) rather than external `.glb` photorealistic CAD meshes. No classified aircraft data is used or claimed.
- **Terrain & Maps**: World exploration regions use deterministic procedural noise approximations inspired by real-world regions rather than licensed satellite DEM datasets.
- **Audio**: Synthesized procedurally in real time via the browser Web Audio API (no external proprietary audio files).
- **Performance Targets**: Graphics presets (`Performance`, `Balanced`, `High`, `Ultra`) scale DPR, shadow maps, chunk view radius, tree instance counts, and cloud density; actual frame rates depend on the user's GPU and browser.
