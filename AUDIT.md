# PD AeroVerse project audit

Review date: 29 November 2026 (Asia/Calcutta). Status: **prototype; master prompt and real-world upgrade incomplete**.

## Scope and preservation

Compared actual source with the master prompt in the referenced “Create PoV Simulator Prompt” conversation and its CesiumJS real-world upgrade. Antigravity was accessible: its PD AeroVerse conversation and running production preview were inspected. The original workspace was `C:/Users/Prasanna das/.gemini/antigravity/scratch/pd-aeroverse`.

The original folder had no `.git`, remote, project task file, or checked-in roadmap. Antigravity's final response contained “Known Limitations / Next Steps” about procedural models and missing references; these are preserved as open work. A running preview task was left alone. `BACKLOG.md` adds project tasks without starting an Antigravity agent or marking features complete. No simulator behavior was intentionally modified during this audit.

## Findings

| Area | Evidence | Status |
| --- | --- | --- |
| Real geography | `package.json` has no Cesium dependency. `terrainGenerator.ts` samples procedural noise; `WorldTerrain.tsx` builds colored plane chunks. `environments.ts` defines 15 approximate regions. | Cesium, satellite imagery, DEM elevations, WGS84 movement, photorealistic tiles, global destinations and coverage validation absent. |
| Cockpit | `Cockpit3D.tsx` generates geometry and live canvas displays with four era layouts; stick, throttle, pedals, switch handlers and brightness exist. | Representative cockpit renders, but licensed textured aircraft-specific models, reference matching and unobstructed pilot views need work. |
| Flight | `FlightScene.tsx` updates local x/y/z, Euler orientation, telemetry, visual surfaces and audio at a fixed step. `flightPhysics.ts` includes simplified lift, drag, thrust, stall, wind and ground contact. | Movement/control smoke checks pass; real navigation and robust landing/collision acceptance remain open. |
| Catalog | 87 unique IDs; names match all 87 entries in the supplied master prompt; 13 country/collaboration groups. | Catalog complete as data; model fidelity and factual verification incomplete. Default `sources` are generic publication labels. |
| Controllers | Keyboard, touch and mouse state, Gamepad API polling, deadzone/sensitivity and inversion exist. | Only `pads[0]` is sampled. No physical controller detected. A centered throttle axis produces no direct throttle; separate pedals are ignored. Calibration/persistence need completion. |
| Day/night | Shader sky, stars, opposite-sun moon, dynamic lights and 24-hour slider exist. | Night switch works. Clock update discards frame increments below 0.0005 hours, freezing 1x/12x at typical frame rates. Sun is not location/date aware. |
| Weather | 12 presets, drifting mesh clouds, rain/snow particles, fog, lightning and thunder exist. | Storm particles observed. No verified canopy droplets, cloud shadow/penetration realism or smooth transitions. Temperature is stored/displayed but not used by physics. |
| Navigation | `FlightMap.tsx` draws procedural elevation/POIs and a local-coordinate trail. | Opens and reflects region selection; no real-world lat/lon map or worldwide search. Click coordinates use CSS dimensions while drawing uses canvas backing size. |
| Photo/replay | Photo controls use CSS backdrop overlays; export calls canvas `toDataURL`. Replay stores partial flight frames. | Export omits CSS grade/blur and DOM watermark; replay omits environmental state and is not interpolated. Advertised true free camera/DoF/motion blur need acceptance. |
| Performance | Four presets scale terrain radius, segments, vegetation, shadow maps, particles and DPR. FPS HUD exists. | Smoke observations varied roughly 30–61 FPS in a small preview; not a sustained HP Envy/integrated-GPU benchmark. FPS uses capped delta and can overstate slow performance. |
| Configuration | No Cesium code, token UI, real token or `.env` existed. An inert `.env.example` was added for future integration. | Missing/invalid token, network, quota and coverage handling cannot be tested until implemented. No paid service was enabled. |
| Deployment | Relative Vite base and GitHub Pages Actions workflow exist. | Initial prototype build/deploy succeeded; published flight smoke checks passed. Workflow runtime maintenance remains open (AV-24), as does full feature acceptance. |

## Checks actually run

- `npm run lint`: exit 0. This command is TypeScript `--noEmit`; there is no dedicated ESLint setup.
- `npm run build`: exit 0 using the copied existing dependencies; Vite 5.4.21 transformed 2,190 modules and completed its bundling phase in 11.64 seconds. Largest output chunk: Three.js 683.29 kB (176.03 kB gzip). The full command also ran `tsc -b`.
- The package defines no `test` script or automated browser test suite. No claim of an existing suite passing is made.
- Temporary audit checks compared the 87 catalog names to the master prompt and checked unique IDs, 13 groups and 15 regions. All 1,305 aircraft/region pairs produced finite, moving state over two simulated seconds each. A separate one-second commanded-input scenario changed pitch, roll, yaw and throttle relative to neutral. These are limited smoke checks, not flight-model validation or takeoff/landing acceptance.
- A mocked two-device Gamepad sample demonstrated that a centered first-device throttle is ignored and the second-device yaw is not read. Actual hardware testing remains open.
- Existing production preview at `http://localhost:4173/`: intro/menu access; free flight; pitch input (about 1° to 17°); changing live speed/altitude/distance; gear UP to DN; aircraft Tejas to Rafale; region Himalayas to Swiss Alps; storm selection; midnight setting; Performance preset; Chase camera; map open/close; return to menu; controller page. No captured console warnings/errors during this session. Night and storm effects were visually inspected. Other controls were inspected in source, not exhaustively clicked.
- No real-world elevation, geographic flight, Cesium coverage, provider errors or deployed Cesium assets could be tested because those features do not exist yet.

## Provider/free-tier review

The current application does not use an external geographic account, so no account quota or token restrictions could be inspected. Do not treat that absence as a configured free-tier setup. On the review date, the [official Cesium pricing page](https://cesium.com/platform/cesium-ion/pricing/) advertised a free individual Community plan for personal/non-commercial use, with metered limits. Confirm the current plan and dataset allowances in the owner's account before integration; free does not mean unlimited or commercial permission.

The [official token guide](https://cesium.com/learn/ion/cesium-ion-access-tokens/) recommends restricting scopes, assets and allowed URLs. `VITE_` values are public in frontend builds. Never use administration/write credentials in the application. The [photorealistic guide](https://cesium.com/learn/cesiumjs-learn/cesiumjs-photorealistic-3d-tiles/) disables the default globe when using Google tiles. The [official AI flight tutorial](https://cesium.com/learn/cesiumjs-learn/build-a-flight-simulator-with-cesiumjs-using-ai/) is a future implementation reference, not evidence this project already follows it.

## Publication evidence

The public repository is [iamprasannad/PD-AeroVerse](https://github.com/iamprasannad/PD-AeroVerse). Source publication commit `442bd69044d5bb4b6a4e59d99a8ceb1301f821a6` was read back from GitHub `main`; its tree `6db7aff8d4999fb5fc25f9c86025eed5d43cf433` matched the staged local snapshot exactly. The original Antigravity workspace was connected to this remote with a clean working tree, preserving simulator files.

[Pages workflow run 46246863478](https://github.com/iamprasannad/PD-AeroVerse/actions/runs/46246863478) succeeded in 47 seconds (build 31 seconds, deploy 9 seconds). The live prototype is [https://iamprasannad.github.io/PD-AeroVerse/](https://iamprasannad.github.io/PD-AeroVerse/). In the deployed browser: skipped intro, opened hangar, searched/selected Rafale, toggled canopy, entered cockpit, increased throttle (8% to 53%), toggled gear, opened/closed map, returned to menu, launched airborne, applied pitch (about 1° to 16°), observed changing altitude/speed/distance, switched Chase camera and paused. Captured console warnings/errors were empty. This verifies representative prototype behavior, not all master-prompt acceptance. One transient deployed HUD reading was 22 FPS; no target-device benchmark or minimum FPS claim is supported.

The workflow reported two Node.js 20 action-runtime deprecation warnings. They did not block deployment; AV-24 tracks updating supported action/runtime versions and re-verification. Follow-up documentation commits do not alter the audited simulator implementation.

The site, all four linked JavaScript bundles, its linked stylesheet and `third-party-notices.txt` returned HTTP 200 from the public repository subpath.

## Release decision

Before publication, 43 source/document/configuration files were scanned for common credential assignments, private key headers, GitHub tokens, cloud keys, Google API keys and JWTs: no pattern matches. The original `src/`, `public/` and workflow bytes matched the review snapshot before adding third-party notices. A dependency notice inventory and the included MIT license for `webgl-constants` resolved the single missing lockfile license declaration. This scoped scan is not a guarantee that every possible secret format or rights issue has been detected.

Publish only as an incomplete educational prototype with its backlog. Do not describe real-world scenery, photorealistic cockpits, every controller, every visible control, all aircraft statuses, 30/60 FPS targets, or all phases as verified/complete. See `BACKLOG.md` for individually scoped acceptance work.
