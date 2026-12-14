// Person 4: all player-facing teaching text.
const TEXT = {
  intro: 'Six stages and a boss, one life. Read the radar and buy the cheapest shield that can handle the pattern. Each run is different.',
  scan: 'Red = missile, blue = decoy. Study the pattern. Line costs 100, Curve 400, Quantum 400 + 100 per depth layer.',
  shield: {
    linear: 'Line: a linear SVM with one straight boundary.',
    rbf: 'Curve: an RBF-kernel SVM with a fixed width.',
    vqc: 'Quantum: a simulated 2-qubit circuit.'
  },
  defend: 'India under attack! Pads fire from the best-placed site (orange). Click a radar marker to flip F (fire) / H (hold). A yellow ring means the model is least sure.',
  lift: 'Illustration only: adding height x² + y² lets a flat cut split the rings. This is a classical feature map, not a picture of Hilbert space.',
  boss: 'BOSS: glider swarm. Tilted stripes need the circuit. Gliders skip along the atmosphere, and some will jink late.',
  bossDefend: 'Gliders aim low and some JINK after 55% of the flight: a shot aimed at the old path misses. Interceptors only see the jink at 81%, so keep pads near the cities loaded.',
  win: 'All six stages and the boss cleared. Stripe stages are hand-picked to suit the circuit: see the debrief.',
  fail: 'Too many threats were mishandled. The run is over.'
};
