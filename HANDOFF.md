# Quantum Shield: handoff for a person or another AI model

Give the model this file **and all the code files**. This file alone does not contain the code.

## Project
Hackathon, 4 people, 4 days (started 2026-12-08). Visuals and game feel matter more than concept depth.
Browser game: defend a 3D Earth by choosing a classifier (linear SVM, RBF SVM, 2-qubit VQC). No install, no build step.

## Files
| File | Owner | Contents |
|---|---|---|
| physics.js | new | Trajectory fit and QPINN (global `PHYS`); `makeTrack(seed, pManoeuvre)` also drives the boss gliders' jink |
| telemetry.js | new | Telemetry board canvas (global `TEL`) |
| advisor.js | new | Scripted advisor, press H (globals `ADVISOR`, `Advisor`) |
| style.css | Person 3 | Arcade theme |
| index.html | shared | Layout (top stats, bottom shield bar, floating radar), title screen markup, CSS, script order |
| core.js | shared | Data, SVMs, statevector simulator, VQC, quantum kernel (global `QS`) |
| scene.js | Person 1 | Three.js r128 visuals (global `FX`): camera modes (`setView`), glider path and model, jink-aware `launch` |
| game.js | Person 2 | State machine: intro, scan, train, defend, result (global `S`); "lift" is a temporary phase |
| ui.js | Person 3 | Radar, lift illustration, sound (global `UI`) |
| debrief.js | Person 4 | Tabbed debrief: Report, Models, **Kernel**, **Angles**, Lift, Qubits, Plateau, Quiz (button always visible; auto-opens after game over) (global `Debrief`) |
| land.js | shared | Coastline data (global `LAND`) |
| content.js | Person 4 | In-game text (global `TEXT`) |
| PITCH.md | Person 4 | Demo script, judge questions, playtest list |
| tools/ | shared | `find_variants.js` (rewrites variants.js), `headless_smoke.js` + `three_stub.js` (offline smoke test, see Testing) |

## Rules now
7 stages, one life: stage 1 = straight split, stages 2 to 6 = the other five patterns shuffled, stage 7 = BOSS glider wave (pattern `swarm`, tilted stripes, best shield = Quantum). Each stage uses a random verified variant (variants.js).
16 threats, pass at 14 (boss: 13). Costs: Line 100, Curve 400, Quantum 800, deducted from score; +100 per correct outcome. Ammo 10.
Flight time and overrides tighten by stage (LEVELS in game.js). Best score kept in localStorage.
After changing core.js, stages.js or training steps, run: node tools/find_variants.js

## Constraints
- Do not claim quantum advantage. The quantum kernel tab and the boss stage must not be presented as evidence of it either. Stripe stages are hand-picked to suit the VQC against one fixed-width RBF SVM; keep the disclosure in the debrief.
- Incoming threats' true labels stay hidden until the round ends.
- Keep classic scripts (no ES modules) so opening index.html from disk works.
- SVMs are simplified (bias folded into the kernel).

## Measured model accuracy (400 fresh points, Node)
Straight: linear 100%, RBF 99.5%, VQC 99%. Rings: linear 66%, RBF 100%, VQC 99.5%.
Boss `swarm` (average over the 44 variants tried, 8 kept): linear 49.9%, RBF 79.5%, VQC 87.3%.
Quantum-kernel SVM (fixed 2-qubit feature map, scale 2, 2 layers, 64 epochs), one hand-picked variant: Fine stripes 79.3% vs RBF 86.8%; Rings 87.5% vs RBF 100%. So the kernel does NOT beat the classical one here; the Kernel tab shows these numbers live.
Re-measure if core.js changes.

## Visuals added
Curved paths, missile models, trails, travelling interceptors, textured globe. Test order is shuffled.
This session: title screen, sky view, glider model and skip-glide path (see below).

## Added 2026-12-14 (this session)
- **Title screen** (index.html `#titleScreen`, style.css, game.js `startFromTitle`). Globe orbits slowly behind it (`FX.setView('title')`, pushed right via `camera.setViewOffset`). PLAY or Enter starts stage 1; HOW TO PLAY toggles a 4-step card. Shows best score and the Earth-map credit. Not shown again after "Play again".
- **Sky view / Commander's Eye**: button "Sky view" or key V. `FX.setView('sky')` eases to a wide camera (whole globe); drag to orbit, wheel to zoom. Every threat also draws a faint yellow line of its planned path (`t.arc`, sky view only). Paths never depend on the true label, so no hidden information leaks. `setView('play')` returns to the India close-up.
- **Quantum kernel heatmap**: debrief tab "Kernel". core.js: `featureState(d, scale, layers)`, `fidelity(a, b)`, `trainQuantumKernelSVM`. Click the map to pick a reference point; toggle Quantum kernel vs RBF kernel; sliders for angle speed (0.5 to 6) and layers (1 to 3); the readout trains a kernel SVM on the chosen pattern and compares with Curve. This is a FIXED, untrained feature map and is NOT the trained VQC used as the Quantum shield (that is a variational classifier). The tab says so; keep that.
- **VQC angle sliders**: debrief tab "Angles". Trains a VQC (1 to 3 layers, 80 steps, any pattern, lazily on first visit), then one slider per trainable angle and input weight (gate order as in core.js `circuit`), live boundary, cost and accuracy. Buttons: Reset to trained, Randomise, Train 20 steps from here (`QS.makeVQC(data, seed, layers, init)`, new optional 4th argument = starting angles).
- **Boss glider wave** (stage 7). New pattern `swarm` in stages.js (8 verified variants in variants.js). Rules:
  - Gliders fly a low bouncing great-circle path (`gliderPath` in scene.js) with a delta-wing model, identical for missiles and decoys.
  - A glider "jinks" with probability 0.5 (its telemetry track's `manoeuvre` flag): from 55% of the flight its real path bends sideways and returns to the target. The interceptors aim at the PLANNED path until the jink is seen (81% of the flight, `FX.JINK_SEEN`, pop-up "JINK DETECTED") or until a shot misses (`t.aware`).
  - A shot is a kill if the real glider is within 0.1 of the aim point at arrival; otherwise the shot is wasted ("MISSED: IT JINKED"), the glider keeps flying and the next shot uses the real path. `FX.launch` now returns kill (true/false); `t.engagedUntil` blocks a second shot while one is in flight.
  - Flight time 12 s, 1 override, pass mark 13/16. Auto-play with Quantum and no overrides passes about 6 of 8 runs; expect a human to fail more often. Tune `LEVELS[6]`, `BOSS_PASS` in game.js and the 0.5 jink rate in `defend()`.
  - Boss texts: TEXT.boss, TEXT.bossDefend. Advisor has a boss hint and Glider/Jink/Angles glossary entries.
- The debrief Report now shows 7 stars and quotes the swarm averages.

## Testing
Headless Chromium tests were run with Three.js replaced by `tools/three_stub.js` (the sandbox could not reach the CDN). Run `node tools/headless_smoke.js` (needs Playwright). It checks title -> Play, V toggle, and an auto-played boss stage with no page errors. Passed in this session, plus: stages 1 to 3 auto-played (all 16/16 with the intended shield), Kernel and Angles tabs (heatmap, sliders, train, randomise, reset, layer and pattern switches), camera positions for title, play and sky (with drag), sky arcs shown only in sky view.
**NOT tested:** how the 3D scene looks (sky view framing and zoom, glider model, skip-glide path over the globe, title-screen globe offset, sky arcs), frame rate, sound, phones, Google Fonts (Bungee/Nunito fall back in the sandbox). The camera numbers (sky dist 10, zoom 1.2; title dist 10.5, zoom 1.05, shift 0.17) are untuned guesses: check them first in a real browser.

## Open work, in priority order
1. Open index.html in a real browser and look at: title screen, sky view framing, glider model/path, boss stage feel. Tune the numbers above.
2. Playtest with a newcomer, including the debrief and the boss.
3. Check frame rate, sound and clicking on the demo laptop.
4. Phone layout (title screen has a narrow-screen rule; the rest is untested). Offline copy of Three.js. Backup demo video.

## Prompt to start a new model
"Read HANDOFF.md and the attached code. I am Person N. Do item X. Change only my files unless needed, keep the constraints, and tell me what you did not test."

## Plan status (QuantumShield_Plan.md), updated 2026-12-14
Done earlier:
- VQC depth slider (1 to 5 layers, price 400 + 100 per layer) with live cost curve. Training now uses the PARAMETER-SHIFT rule (core.js `gradient`), checked against finite differences (max difference about 1e-11). Variants re-verified (tools/find_variants.js): the VQC passes every served variant.
- India theatre: camera close-up on India (zoom 2.0 in scene.js `resize`), saffron highlight overlay (india.js), 8 fictional interceptor pads at cities; the first 5 are the cities under attack.
- Site selection (a game rule): each pad has 1 to 2 interceptors (10 in total). The pad with the most time to spare fires (FX.evalSites / FX.launch, FX.V = interceptor speed). The DEFENCE PADS panel shows live margins for the tracked threat; the best pad glows orange. Out-of-range cases are rare in tests (0 in 8 missiles per stage); range mostly matters when nearby pads are empty.
- Telemetry: quantum physics-informed model (PHYS.makeQPINN, simulated 3 qubits, 3 re-uploading layers, finite-difference training, 100 steps) trained live for the tracked threat. Modes: Quantum, Compare (adds classical fit), Data only. Tested: mean error 0.021 vs classical 0.020, so NO accuracy advantage. Manoeuvre alert uses its residual.
- Scripted advisor (H key), pause toggle, glossary.
Done 2026-12-14: sky view / Commander's Eye, quantum kernel heatmap, VQC angle sliders, title screen, boss glider wave (details above).
Not done: plateau depth control, draggable radar, site-failure event, day/night.
Boundary caveat: india.js is Natural Earth's de facto boundary and may differ from the official Survey of India map. Replace INDIA with the official outline before any public showing.
Conflict to resolve: the plan says an RBF SVM matches or beats the VQC. The stripe stages are hand-picked so only the VQC passes; keep the debrief disclosure.
Testing helpers: FX.step(dt) advances animation without drawing, so tests can fast-forward (see game.js `update`); `FX.view` reads the camera mode.
