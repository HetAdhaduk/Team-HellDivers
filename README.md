# 🛡️ Quantum Shield

### *Defend a 3D Earth with quantum machine learning.*

**Team HellDivers · Quantum Learn-a-thon**

[▶ **Play the game**](https://qaishield.netlify.app/) · [Source code](https://github.com/HetAdhaduk/Team-HellDivers)

`game` `interactive` `qai` `qml` `quantum-computing`

---

## What is it?

Quantum Shield is a browser arcade game that teaches machine learning and quantum machine learning by making you use them. Missiles and decoys are heading for a fictional India. Read the radar, pick the right classifier, and shoot down the real threats without wasting interceptors on decoys.

Your three shields are three real classifiers, all running live in your browser:

| Shield | Model | Cost |
|---|---|---|
| **LINE** | Linear SVM | 100 |
| **CURVE** | RBF-kernel SVM | 400 |
| **QUANTUM** | 2-qubit Variational Quantum Classifier (VQC) | 800 |

Buy the cheapest shield that can handle the pattern in front of you. A linear model is cheap but fails on rings and stripes, and the quantum shield is powerful but expensive.

No install and no build step. Open the link and play.

## How to play

1. **Scan.** Red dots are missiles and blue dots are decoys. Study the pattern on the **Threat Scanner** radar.
2. **Train.** Choose a shield (and a circuit depth for Quantum). Watch it learn live.
3. **Defend.** Incoming threats are classified by your model. Interceptors launch from defence pads. You can **override** a few calls by clicking a dot on the radar.
4. **Survive 7 stages** on one life. Pass each stage by stopping enough threats (14/16, boss 13/16).

Controls: **Enter** start · **V** Sky view · **H** advisor · **Debrief** button for the full analysis.

## Stages and missile classes

Each class has its own colour, size, trail and flight time, so every level looks and feels different. Missile and decoy of the same class look identical, so appearance never reveals the true label.

| Stage | Pattern | Missile class | Look | Mach |
|---|---|---|---|---|
| 1 | Straight split | **Subsonic** | small, green | 0.6–0.95 |
| 2–6 | Rings, corners, band, stripes, diagonal (shuffled) | **Supersonic** → **Hypersonic** → **ICBM** → mixed | amber / violet / red | 1.4–4.5 / 5.2–12 / 15–24 |
| 7 | **Boss: glider swarm** | Mixed, delta-wing hypersonic gliders that *jink* | tinted by class | all |

Stages 1–4 run subsonic, supersonic, hypersonic and ICBM in that order, getting steadily faster. Stages 5–7 mix all four types.

### Live Threat ID
A panel above the scanner follows the missile closest to impact. It shows the class, a fast-flickering Mach number, speed in km/s and km/h, an impact countdown, and whether the shield is *tracking* or *intercepting* it. (The readout is simulated for effect.)

## Features

- 🌍 **3D Earth** (Three.js) with curved missile paths, trails, travelling interceptors and explosions
- 🛰️ **Sky view** (Commander's Eye): orbit the whole globe and see planned paths
- 🧠 **Three live classifiers**: SVMs and a statevector-simulated 2-qubit VQC written from scratch
- 📡 **Telemetry board**: simulated 3-qubit trajectory-physics model (QPINN) vs a classical fit
- 🧑‍🏫 **Scripted advisor** with glossary (press **H**)
- 🪐 **Boss glider wave**: gliders can jink off their planned path, so interceptors can miss
- 📊 **Debrief** with tabs: Report, Models, Kernel, Angles, Lift, Qubits, Plateau, Quiz
  - **Kernel**: interactive quantum-kernel vs RBF-kernel heatmap
  - **Angles**: drag the trainable VQC angles and watch the decision boundary change
- 🔊 Procedural sound, title screen and best-score tracking

## Honest science note

We do **not** claim quantum advantage. The stripe stages are hand-picked to suit the VQC against one fixed-width RBF SVM. The quantum-kernel tab uses a fixed, untrained feature map and does *not* beat the classical kernel on the tested patterns; it shows those numbers live. The SVMs are simplified (bias folded into the kernel), and the in-game "quantum physics" telemetry is a toy simulation.

## Run locally

```bash
git clone https://github.com/HetAdhaduk/Team-HellDivers
cd Team-HellDivers
# just open index.html in a browser (classic scripts, no server needed)
```

Optional tools (Node):

```bash
node tools/find_variants.js    # regenerate verified stage variants (after changing core/stages)
node tools/headless_smoke.js   # offline smoke test of the game loop
```

## Project structure

| File | Purpose |
|---|---|
| `index.html`, `style.css` | Layout, title screen, arcade theme |
| `game.js` | State machine: scan → train → defend → result; missile classes and Live Threat ID |
| `scene.js` | Three.js globe, missile/glider models, trails, interceptors |
| `core.js` | Datasets, SVMs, statevector simulator, VQC, quantum kernel |
| `stages.js`, `variants.js` | Stage patterns and verified variants |
| `physics.js`, `telemetry.js` | Trajectory fit and QPINN, telemetry board |
| `ui.js`, `advisor.js`, `content.js` | Radar, sound, advisor, in-game text |
| `debrief.js` | Tabbed post-game analysis |
| `land.js`, `earth_image.js`, `make_earth.py` | Coastline and Earth texture data |
| `HANDOFF.md`, `PITCH.md` | Technical handoff and demo script |

## Tech

Vanilla JavaScript · Three.js r128 · Canvas 2D · hand-written quantum statevector simulator · Netlify hosting

## Team HellDivers

| Name |
|---|
| **Adhaduk Het** |
| **Vibhor Srivastava** |
| **Jatin Yadav** |
| **Soham Kulkarni** |

*Built for the Quantum Learn-a-thon. All locations, missiles and defence pads are fictional.*
