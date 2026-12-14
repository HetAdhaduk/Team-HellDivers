// Scripted advisor: rules plus canned text, no backend, cannot go off topic.
// Rules: speaks only when asked (a dot on the button at most), never reveals hidden labels,
// never claims quantum advantage. Swap persona in ADVISOR (name, tone).
const ADVISOR = {
  name: 'Commander Q (placeholder persona)',
  glossary: {
    'VQC': 'A variational quantum circuit: gates with adjustable angles. Training tunes the angles so the measured result matches the labels. Here it is simulated on your computer.',
    'Kernel': 'A kernel is a similarity score between two points. A quantum kernel encodes each point as a quantum state and scores how much two states overlap. Open the Kernel tab in the debrief to see its heatmap next to the RBF kernel.',
    'Glider': 'A glider skips along the top of the atmosphere on a low, bouncing path. In the boss stage some of them jink sideways after 55% of the flight, so an interceptor aimed at the old path misses.',
    'Jink': 'A late sideways manoeuvre. The telemetry residual starts to climb when it happens. Interceptors only retarget once the jink is seen (81% of the flight) or after a miss.',
    'Barren plateau': 'Gradients can become tiny as circuits grow, so training stalls. Try the Plateau tab in the debrief.',
    'Residual': 'Residual = real path minus predicted path. Near zero means the physics model fits. A spike means the object manoeuvred.',
    'QPINN': 'A physics-informed quantum model: a simulated 3-qubit circuit trained so its predicted path obeys y\'\' = -g, plus a few noisy early readings. A classical fit does equally well here.',
    'Depth': 'Depth is the number of layers in the circuit. More layers can fit harder patterns but cost more and train slower.',
    'Angles': 'Each trainable angle rotates a qubit. Training nudges them to lower the cost. The Angles tab in the debrief lets you set them by hand.'
  },
  // state s: phase, wave, unsure, overrides, ammo, cities, alert, depth
  hints: [
    { when: s => s.alert, say: () => 'The tracked threat has left the physics path. Expect a manoeuvre.' },
    { when: s => s.phase === 'defend' && s.unsure >= 3 && s.overrides > 0, say: s => `${s.unsure} threats sit near the model's boundary (yellow rings). Those are the best overrides to spend.` },
    { when: s => s.phase === 'defend' && s.ammo <= 2, say: s => `Only ${s.ammo} interceptors left. Holding on blue-looking markers saves ammo.` },
    { when: s => s.phase === 'defend' && s.boss, say: () => 'Boss stage: some gliders jink late. A shot aimed at the old path misses; wait for the jink to show, and keep the pads near the cities loaded.' },
    { when: s => s.phase === 'scan', say: () => 'Study the red and blue dots before buying a shield. Cheaper is better if it can do the job.' }
  ],
  chips: ['Explain this', 'Which shield?', 'Why did that miss?', 'Is quantum better?', 'Glossary']
};

const Advisor = (() => {
  const $ = id => document.getElementById(id);
  const log = $('advLog');
  let paused = false;
  window.PAUSED = false;
  const say = (text, mine) => {
    const p = document.createElement('p');
    p.className = mine ? 'me' : 'bot';
    p.textContent = text;
    log.appendChild(p); log.scrollTop = log.scrollHeight;
  };
  const state = () => ({
    phase: S.phase, wave: S.wave, overrides: S.overrides, ammo: S.ammo, cities: S.cities,
    unsure: S.live.filter(t => !t.done && t.unsure).length, alert: !!(S.tracked && S.tracked.alerted),
    depth: +$('depth').value, boss: !!S.boss
  });
  const hint = () => (ADVISOR.hints.find(h => h.when(state())) || {}).say;

  function explain() {
    const s = state();
    if (s.phase === 'intro') return 'Press Start. Each stage shows training dots on the scanner. Pick a shield that fits the pattern, then defend.';
    if (s.phase === 'scan') return 'Scanner: red dots are missiles, blue are decoys, from past examples. A shield learns a boundary between them. Can one straight line split them? Then Line is enough.';
    if (s.phase === 'train') return 'Training: the boundary is being fitted. For Quantum the cost curve shows how wrong the circuit still is; lower is better.';
    if (s.phase === 'defend') return 'New threats are shown as F (fire) or H (hold), by the model. Yellow rings mark low confidence. The telemetry board shows one threat: dots are early noisy readings, the dotted line is the prediction (cyan quantum, green classical in Compare mode), the solid line is the real path, and the bar is the residual.';
    return 'Results: true labels are revealed on the scanner. Compare the model boundary with the real pattern.';
  }
  function reply(q) {
    if (q === 'Explain this') return explain();
    if (q === 'Which shield?') return 'Rule of thumb: if one straight line can split red from blue, Line is enough. If the red dots form a blob, ring, band or corners, a curved boundary is needed. If the pattern repeats like stripes, a fixed Curve may blur it and a deeper circuit might do better. These are rules of thumb, not guarantees.';
    if (q === 'Why did that miss?') {
      const h = S.history[S.history.length - 1];
      if (!h || S.phase === 'defend') return S.phase === 'defend' ? 'I will not discuss what was missed while the attack is live. Ask after the round.' : 'Nothing to review yet.';
      return `Last stage: ${NAMES[h.shield]} got ${h.right}/${h.total}. ` + (h.passed ? 'It cleared, so check whether a cheaper shield would have worked.' :
        'The boundary probably did not match the pattern. Open the debrief, Models tab, and compare shields on that pattern.');
    }
    if (q === 'Is quantum better?') return 'No general claim. In this game a classical Curve model matches or beats the quantum circuit on most stages. The stripe stages are hand-picked to suit the circuit, so they do not prove an advantage.';
    if (q === 'Glossary') return Object.entries(ADVISOR.glossary).map(([k, v]) => `${k}: ${v}`).join('\n\n');
    const term = Object.keys(ADVISOR.glossary).find(k => q.toLowerCase().includes(k.toLowerCase()));
    return term ? ADVISOR.glossary[term] : 'I only know the game and its terms. Try a chip below.';
  }
  const ask = q => { say(q, true); say(reply(q)); $('advDot').hidden = true; };

  $('advChips').innerHTML = ADVISOR.chips.map(c => `<button>${c}</button>`).join('');
  $('advChips').onclick = e => e.target.tagName === 'BUTTON' && ask(e.target.textContent);
  $('advForm').onsubmit = e => { e.preventDefault(); const v = $('advText').value.trim(); if (v) ask(v); $('advText').value = ''; };
  const toggle = open => {
    $('advPanel').hidden = open === undefined ? !$('advPanel').hidden : !open;
    $('advBtn').setAttribute('aria-expanded', !$('advPanel').hidden);
    if (!$('advPanel').hidden) { $('advDot').hidden = true; $('advText').focus(); }
  };
  $('advBtn').onclick = () => toggle();
  $('advPause').onchange = e => { window.PAUSED = e.target.checked; };
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' && e.target.type === 'text') { if (e.key === 'Escape') toggle(false); return; }
    if (e.key.toLowerCase() === 'h') toggle();
  });
  let lastHint = '';
  setInterval(() => { // an unread dot, never a pop-up
    const h = hint(), text = h && h(state());
    if (text && text !== lastHint && $('advPanel').hidden) { lastHint = text; $('advDot').hidden = false; $('advBtn').dataset.hint = text; }
  }, 2000);
  say(`${ADVISOR.name}: ask me about the game. Press H to open or close.`);
  $('advBtn').addEventListener('click', () => { const t = $('advBtn').dataset.hint; if (t) { say(t); $('advBtn').dataset.hint = ''; } });
  return { ask };
})();
