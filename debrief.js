// Debrief: short tabs, so players can go as deep as they like.
// Small real-valued simulator (RY + CZ) for the barren plateau lab. No DOM, testable in Node.
function gradientVariance(n, global, samples = 300) {
  let seed = 1234 + n;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function cost(angles) {
    const s = new Float64Array(1 << n); s[0] = 1;
    for (let l = 0; l < 2; l++) {
      for (let q = 0; q < n; q++) {
        const t = angles[l * n + q] / 2, c = Math.cos(t), k = Math.sin(t), bit = 1 << q;
        for (let i = 0; i < s.length; i++) {
          if (i & bit) continue;
          const a = s[i], b = s[i | bit];
          s[i] = c * a - k * b; s[i | bit] = k * a + c * b;
        }
      }
      for (let q = 0; q < n - 1; q++)
        for (let i = 0; i < s.length; i++) if ((i >> q & 1) && (i >> (q + 1) & 1)) s[i] = -s[i];
    }
    let z = 0;
    for (let i = 0; i < s.length; i++) {
      let odd = 0;
      for (let q = 0; q < (global ? n : 1); q++) odd ^= i >> q & 1;
      z += (odd ? -1 : 1) * s[i] * s[i];
    }
    return z;
  }
  const grads = [];
  for (let k = 0; k < samples; k++) {
    const a = Array.from({ length: 2 * n }, () => rand() * 2 * Math.PI), first = a[0];
    a[0] = first + Math.PI / 2; const up = cost(a);
    a[0] = first - Math.PI / 2; const down = cost(a); // parameter-shift rule
    grads.push((up - down) / 2);
  }
  const mean = grads.reduce((x, y) => x + y) / samples;
  return grads.reduce((x, g) => x + (g - mean) ** 2, 0) / samples;
}
if (typeof module !== 'undefined') module.exports = { gradientVariance };

const Debrief = typeof document === 'undefined' ? null : (() => {
  const el = document.createElement('div');
  el.id = 'debrief'; el.hidden = true;
  document.body.appendChild(el);
  const NAMES = { linear: 'Line', rbf: 'Curve', vqc: 'Quantum' };
  const IDS = Object.keys(STAGES.PATTERNS), title = id => STAGES.PATTERNS[id].name;
  const q = s => el.querySelector(s), all = s => [...el.querySelectorAll(s)];
  const close = () => { el.hidden = true; };

  function dots(ctx, data, y) {
    for (const d of data) {
      ctx.fillStyle = d.label > 0 ? '#f55' : '#5cf';
      ctx.beginPath(); ctx.arc((d.x + 1) * 150, y(d), 4, 0, 7); ctx.fill();
    }
  }
  const QUIZ = [
    ['Why did Line fail on the rings?', ['It can only draw a straight boundary', 'It was not quantum', 'Too few missiles'], 0],
    ['What does training a VQC change?', ['The data labels', 'The rotation angles', 'The number of cities'], 1],
    ['Do the stripe stages prove quantum advantage?', ['Yes', 'No, they were built to suit the circuit'], 1],
    ['What is a barren plateau?', ['Gradients become tiny, so training stalls', 'The simulator crashes', 'A flat radar'], 0]
  ];


  // ---- Kernel heatmap tab ----
  const KS = { scale: 2, layers: 2, kind: 'quantum', ref: { x: 0.2, y: -0.3 }, pattern: 'stripes' };
  const RAMP = [[13, 8, 38], [70, 50, 150], [255, 79, 139], [255, 225, 74]]; // dark violet, indigo, pink, yellow
  function ramp(v) {
    const t = Math.min(0.999, Math.max(0, v)) * (RAMP.length - 1), i = Math.floor(t), f = t - i;
    return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * f)).join(',')})`;
  }
  let angles, initKernel, initAngles;
  const kernelValue = (a, b) => KS.kind === 'quantum'
    ? QS.fidelity(QS.featureState(a, KS.scale, KS.layers), QS.featureState(b, KS.scale, KS.layers))
    : Math.exp(-4 * ((a.x - b.x) ** 2 + (a.y - b.y) ** 2));
  function drawKernel() {
    const ctx = q('#kView').getContext('2d'), n = 60, cell = 300 / n;
    const sr = QS.featureState(KS.ref, KS.scale, KS.layers);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = { x: (i + 0.5) / (n / 2) - 1, y: 1 - (j + 0.5) / (n / 2) };
      const v = KS.kind === 'quantum' ? QS.fidelity(sr, QS.featureState(p, KS.scale, KS.layers)) : Math.exp(-4 * ((p.x - KS.ref.x) ** 2 + (p.y - KS.ref.y) ** 2));
      ctx.fillStyle = ramp(v); ctx.fillRect(i * cell, j * cell, cell + 0.5, cell + 0.5);
    }
    const train = STAGES.stage(KS.pattern, VARIANTS[KS.pattern][0]).train;
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff';
    for (const d of train) { ctx.fillStyle = d.label > 0 ? '#f55' : '#5cf'; ctx.beginPath(); ctx.arc((d.x + 1) * 150, (1 - d.y) * 150, 3.5, 0, 7); ctx.fill(); ctx.stroke(); }
    const rx = (KS.ref.x + 1) * 150, ry = (1 - KS.ref.y) * 150;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rx, ry, 9, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(rx, ry, 11, 0, 7); ctx.stroke();
  }
  const rbfCache = {};
  function kernelScores() {
    const data = STAGES.stage(KS.pattern, VARIANTS[KS.pattern][0]);
    const fq = QS.trainQuantumKernelSVM(data.train, KS.scale, KS.layers, 64);
    const fr = rbfCache[KS.pattern] || (rbfCache[KS.pattern] = QS.trainSVM(data.train, 'rbf', 256));
    const pc = f => (100 * QS.accuracy(f, data.unseen)).toFixed(1);
    q('#kOut').textContent = `${title(KS.pattern)}, one hand-picked variant, 400 unseen points: SVM with this quantum kernel ${pc(fq)}%, SVM with the RBF kernel (Curve) ${pc(fr)}%. ` +
      `For reference, the trained Quantum shield averages ${STATS[KS.pattern].vqc}% over all variants tried.`;
  }
  initKernel = () => {
    const pickRef = e => {
      const r = q('#kView').getBoundingClientRect();
      KS.ref = { x: Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)), y: Math.max(-1, Math.min(1, 1 - (e.clientY - r.top) / r.height * 2)) };
      drawKernel(); q('#kAt').textContent = '';
    };
    let down = false;
    const cv = q('#kView');
    cv.onpointerdown = e => { down = true; cv.setPointerCapture(e.pointerId); pickRef(e); };
    cv.onpointermove = e => {
      if (down) return pickRef(e);
      const r = cv.getBoundingClientRect(), p = { x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 };
      q('#kAt').textContent = `similarity here: ${kernelValue(KS.ref, p).toFixed(2)}`;
    };
    cv.onpointerup = cv.onpointercancel = () => { down = false; };
    cv.onpointerleave = () => { q('#kAt').textContent = ''; };
    const lg = q('#kLegend').getContext('2d');
    for (let i = 0; i < 300; i++) { lg.fillStyle = ramp(i / 299); lg.fillRect(i, 0, 1, 14); }
    all('[data-k]').forEach(b => b.onclick = () => { KS.kind = b.dataset.k; all('[data-k]').forEach(x => x.classList.toggle('on', x === b)); drawKernel(); });
    all('[data-kp]').forEach(b => b.onclick = () => { KS.pattern = b.dataset.kp; all('[data-kp]').forEach(x => x.classList.toggle('on', x === b)); drawKernel(); kernelScores(); });
    q('[data-kp="stripes"]').classList.add('on');
    q('#kScale').oninput = e => { KS.scale = +e.target.value; q('#kScaleV').textContent = KS.scale.toFixed(1); drawKernel(); };
    q('#kLayers').oninput = e => { KS.layers = +e.target.value; q('#kLayersV').textContent = KS.layers; drawKernel(); };
    q('#kScale').onchange = q('#kLayers').onchange = kernelScores;
    drawKernel(); kernelScores();
  };

  // ---- Angle sliders tab ----
  // Gate order inside a layer (same as core.js circuit): RX q0 (input x), RX q1 (input y), RY q0 (input y), RY q1 (input x).
  const GATES = [['RX', 'qubit 0', 'x'], ['RX', 'qubit 1', 'y'], ['RY', 'qubit 0', 'y'], ['RY', 'qubit 1', 'x']];
  initAngles = () => {
    const AS = { pattern: 'rings', layers: 2, trained: null, p: null, data: null };
    angles = { ready: false };
    const cost = () => AS.data.train.reduce((s, d) => s + (QS.score(AS.p, d) - d.label) ** 2, 0) / AS.data.train.length;
    const f = d => QS.score(AS.p, d);
    function draw() {
      const ctx = q('#aView').getContext('2d');
      for (let i = 0; i < 30; i++) for (let j = 0; j < 30; j++) {
        ctx.fillStyle = f({ x: (i + 0.5) / 15 - 1, y: 1 - (j + 0.5) / 15 }) > 0 ? '#611' : '#135';
        ctx.fillRect(i * 10, j * 10, 10, 10);
      }
      dots(ctx, AS.data.train, d => (1 - d.y) * 150);
      const a = QS.accuracy(f, AS.data.train), u = QS.accuracy(f, AS.data.unseen);
      q('#aOut').textContent = `${title(AS.pattern)}, ${AS.layers} layer${AS.layers > 1 ? 's' : ''}. Cost ${cost().toFixed(3)} (lower is better). Correct on training dots ${(100 * a).toFixed(0)}%, on 400 unseen points ${(100 * u).toFixed(1)}%. Trained start: ${(100 * AS.trainedAcc).toFixed(1)}%.`;
    }
    function sliders() {
      const row = (label, i, min, max, step) => `<label style="font-size:11px;display:block">${label} <b id="av${i}"></b><input type="range" data-ai="${i}" min="${min}" max="${max}" step="${step}" value="${AS.p[i]}" aria-label="${label}"></label>`;
      let html = '';
      for (let l = 0; l < AS.layers; l++) {
        html += `<div class="card" style="padding:8px 10px;margin:8px 0"><b>Layer ${l + 1}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px">`;
        GATES.forEach(([g, qb, inp], gi) => {
          const k = l * 8 + gi * 2;
          html += row(`${g} ${qb} angle`, k, -6.5, 6.5, 0.01) + row(`× input ${inp}`, k + 1, -6.5, 6.5, 0.01);
        });
        html += '</div></div>';
      }
      html += row('score offset', AS.p.length - 1, -1, 1, 0.01);
      q('#aSliders').innerHTML = html;
      all('[data-ai]').forEach(el => {
        const show = () => q('#av' + el.dataset.ai).textContent = (+el.value).toFixed(2);
        show();
        el.oninput = () => { AS.p[+el.dataset.ai] = +el.value; show(); draw(); };
      });
    }
    function sync() { all('[data-ai]').forEach(el => { el.value = AS.p[+el.dataset.ai]; q('#av' + el.dataset.ai).textContent = (+el.value).toFixed(2); }); draw(); }
    function load() {
      AS.data = STAGES.stage(AS.pattern, VARIANTS[AS.pattern][0]);
      const m = QS.makeVQC(AS.data.train, 7, AS.layers);
      for (let i = 0; i < 80; i++) m.step();
      AS.trained = m.params.slice(); AS.p = m.params.slice();
      AS.trainedAcc = QS.accuracy(f, AS.data.unseen);
      all('[data-ap]').forEach(b => b.classList.toggle('on', b.dataset.ap === AS.pattern));
      all('[data-ad]').forEach(b => b.classList.toggle('on', +b.dataset.ad === AS.layers));
      sliders(); draw();
    }
    all('[data-ap]').forEach(b => b.onclick = () => { AS.pattern = b.dataset.ap; load(); });
    all('[data-ad]').forEach(b => b.onclick = () => { AS.layers = +b.dataset.ad; load(); });
    q('#aReset').onclick = () => { AS.p = AS.trained.slice(); sync(); };
    q('#aRand').onclick = () => { AS.p = AS.p.map((_, i) => i === AS.p.length - 1 ? 0 : (Math.random() * 2 - 1) * Math.PI); sync(); };
    q('#aTrain').onclick = () => { const m = QS.makeVQC(AS.data.train, 7, AS.layers, AS.p); for (let i = 0; i < 20; i++) m.step(); AS.p = m.params.slice(); sync(); };
    angles.start = () => { angles.ready = true; load(); };
  };

  function open(history, score = 0) {
    const stars = history.filter(h => h.passed).length;
    const section = (id, title, body) => `<section class="card" data-tab="${id}"><h3>${title}</h3>${body}</section>`;
    el.innerHTML = `<div>
      <h2>Mission debrief</h2>
      <nav></nav>
      ${section('Report', 'Your mission', `<p style="font-size:34px;color:#ffe14a;margin:0">${'★'.repeat(stars)}${'☆'.repeat(7 - stars)}</p>
        <p>Score: ${score}</p>
        ${history.length ? `<table><tr><th>Stage</th><th>Pattern</th><th>Shield</th><th>Correct</th></tr>${history.map(h =>
          `<tr><td>${h.wave} ${h.passed ? '✓' : '✗'}</td><td>${title(h.pattern)}</td><td>${NAMES[h.shield]}</td><td>${h.right}/${h.total}</td></tr>`).join('')}</table>` : '<p>No stages finished yet.</p>'}
        <p><b>The fine print on the stripe stages.</b> They were built to suit this circuit, and only variants where it passes and Curve fails are used.
        Averages over every variant tried: ${['stripes', 'diagonal'].map(id => `${title(id)}: Quantum ${STATS[id].vqc}%, Curve ${STATS[id].rbf}% (${STATS[id].kept} of ${STATS[id].tried} variants used)`).join('; ')}.
        The boss stage (${title('swarm')}) uses the same idea: Quantum ${STATS.swarm.vqc}%, Curve ${STATS.swarm.rbf}% on average. A tuned or periodic-feature classical model could also solve them. This is not proof of quantum advantage.</p>`)}
      ${section('Models', 'Which shield fits which pattern?', `<p>Pick a pattern, then a shield. Red area means fire.</p>
        <div>${IDS.map(id => `<button data-p="${id}">${title(id)}</button>`).join('')}</div>
        <canvas id="modelView" width="300" height="300"></canvas>
        <div>${Object.keys(NAMES).map(m => `<button data-m="${m}">${NAMES[m]}</button>`).join('')}</div>
        <p id="modelOut"></p>`)}
      ${section('Kernel', 'Quantum kernel heatmap', `<p>A kernel scores how similar two points are. Click the map to pick a reference point: brighter means more similar to it.</p>
        <div><button data-k="quantum" class="on">Quantum kernel</button><button data-k="rbf">RBF kernel (Curve)</button></div>
        <canvas id="kView" width="300" height="300" style="cursor:crosshair"></canvas>
        <canvas id="kLegend" width="300" height="14" style="height:14px;margin-bottom:2px"></canvas>
        <p style="display:flex;justify-content:space-between;max-width:320px;margin:0 0 8px"><small>0 = unrelated</small><small id="kAt"></small><small>1 = identical</small></p>
        <label>Angle speed <b id="kScaleV">2.0</b><input id="kScale" type="range" min="0.5" max="6" step="0.1" value="2" aria-label="Kernel angle speed"></label>
        <label>Layers <b id="kLayersV">2</b><input id="kLayers" type="range" min="1" max="3" step="1" value="2" aria-label="Kernel layers"></label>
        <p>Show training dots for:</p>
        <div id="kPat">${IDS.map(id => `<button data-kp="${id}">${title(id)}</button>`).join('')}</div>
        <p id="kOut"></p>
        <p><small>The quantum kernel here is a fixed, untrained 2-qubit feature map: each point becomes rotations, and the kernel is the squared overlap of the two states (simulated). It is not the trained circuit used as your Quantum shield. A narrow RBF kernel is a single bump; the quantum kernel has several bright and dark bands, and how they line up with a pattern is luck of the design, not proof of advantage.</small></p>`)}
      ${section('Angles', 'Set the circuit angles by hand', `<p>A circuit has trainable angles. Training slowly finds good ones. Set them yourself and watch the red area (fire zone) change.</p>
        <div><span>Pattern:</span> ${IDS.map(id => `<button data-ap="${id}">${title(id)}</button>`).join('')}</div>
        <div><span>Layers:</span> <button data-ad="1">1</button><button data-ad="2">2</button><button data-ad="3">3</button></div>
        <canvas id="aView" width="300" height="300"></canvas>
        <p id="aOut"></p>
        <div><button id="aReset">Reset to trained</button><button id="aRand">Randomise</button><button id="aTrain">Train 20 steps from here</button></div>
        <div id="aSliders"></div>
        <p><small>Each gate turns a qubit by (angle + weight × input). Layer boxes list the gates in order. The last slider is a score offset added after measuring. Real training updates all of these at once using exact gradients.</small></p>`)}
      ${section('Lift', 'Lift the rings', `<p>Raise each point by its squared distance from the centre, then move the cut.</p>
        <canvas id="cutView" width="300" height="200"></canvas>
        <input id="cut" type="range" min="0" max="1" step="0.01" value="0.9" aria-label="Cut height"><p id="cutOut"></p>
        <p><small>A classical feature map, shown as an analogy. Quantum circuits map data into a state space we cannot draw like this.</small></p>`)}
      ${section('Qubits', 'Rotate and entangle', `<p>RY turns the first qubit. CNOT flips the second when the first is 1.</p>
        <input id="angle" type="range" min="0" max="180" value="90" aria-label="RY angle">
        <p><label><input id="entangle" type="checkbox" style="width:auto"> Apply CNOT</label></p>
        <p id="angleOut"></p><canvas id="bars" width="300" height="140"></canvas>
        <p><small>Pipeline in the game: encode the two features as rotations, apply trainable angles and CNOT (4 layers), measure, compare with the labels, update the angles.</small></p>`)}
      ${section('Plateau', 'Barren plateau lab', `<p>Training follows the gradient. Run 300 random circuits per size and see how much that gradient varies.</p>
        <button id="run">Run experiment</button><canvas id="plot" width="300" height="200"></canvas><p id="plotOut"></p>
        <p><small>2-layer RY + CZ circuits, 2 to 8 qubits, log scale. Pink: global cost (all qubits). Green: local cost (one qubit). Results depend on circuit design.</small></p>`)}
      ${section('Quiz', 'Check yourself', QUIZ.map(([text, opts], i) =>
        `<p>${i + 1}. ${text}</p><div>${opts.map((o, j) => `<button data-q="${i}" data-j="${j}">${o}</button>`).join('')}</div>`).join('') + '<p id="quizOut"></p>')}
      <button id="close">Back to game</button>
    </div>`;
    el.hidden = false;

    const tabs = all('section');
    function tab(id) {
      if (id === 'Angles' && angles.ready === false) angles.start();
      tabs.forEach(s => s.hidden = s.dataset.tab !== id);
      all('nav button').forEach(b => b.classList.toggle('on', b.textContent === id));
    }
    for (const s of tabs) {
      const b = document.createElement('button');
      b.textContent = s.dataset.tab;
      b.onclick = () => tab(s.dataset.tab);
      q('nav').appendChild(b);
    }

    let pattern = 'rings', model = 'linear';
    const cache = {};
    function show() {
      const data = STAGES.stage(pattern, VARIANTS[pattern][0]), train = data.train, key = model + pattern;
      if (!cache[key]) {
        if (model === 'vqc') {
          const m = QS.makeVQC(train);
          for (let i = 0; i < 200; i++) m.step();
          cache[key] = m.predict;
        } else cache[key] = QS.trainSVM(train, model, 256);
      }
      const f = cache[key], ctx = q('#modelView').getContext('2d');
      for (let i = 0; i < 30; i++) for (let j = 0; j < 30; j++) {
        ctx.fillStyle = f({ x: (i + 0.5) / 15 - 1, y: 1 - (j + 0.5) / 15 }) > 0 ? '#611' : '#135';
        ctx.fillRect(i * 10, j * 10, 10, 10);
      }
      dots(ctx, train, d => (1 - d.y) * 150);
      q('#modelOut').textContent = `${NAMES[model]} on ${title(pattern)}: ${(100 * QS.accuracy(f, data.unseen)).toFixed(1)}% on 400 unseen points (one hand-picked variant).`;
    }
    all('[data-p]').forEach(b => b.onclick = () => { pattern = b.dataset.p; show(); });
    all('[data-m]').forEach(b => b.onclick = () => { model = b.dataset.m; show(); });
    show();

    const rings = QS.makeData(2, 40, 22), height = d => d.x * d.x + d.y * d.y;
    function cut() {
      const c = +q('#cut').value, ctx = q('#cutView').getContext('2d');
      ctx.clearRect(0, 0, 300, 200);
      dots(ctx, rings, d => 190 - 180 * height(d));
      ctx.fillStyle = '#6f9'; ctx.fillRect(0, 190 - 180 * c, 300, 2);
      const right = rings.filter(d => (height(d) < c) === (d.label > 0)).length;
      q('#cutOut').textContent = `${right}/${rings.length} on the correct side` + (right === rings.length ? '. Separated!' : '');
    }
    function angle() {
      const s = [1, 0, 0, 0, 0, 0, 0, 0];
      QS.gate(s, 0, 'y', q('#angle').value * Math.PI / 180);
      if (q('#entangle').checked) QS.cnot(s);
      const p = [0, 1, 2, 3].map(i => s[2 * i] ** 2 + s[2 * i + 1] ** 2), ctx = q('#bars').getContext('2d');
      ctx.clearRect(0, 0, 300, 140); ctx.font = '12px system-ui';
      // index bit 0 is the first qubit; labels read first qubit then second
      ['00', '10', '01', '11'].forEach((name, i) => {
        ctx.fillStyle = '#38e1ff'; ctx.fillRect(20 + i * 70, 115 - 100 * p[i], 45, 100 * p[i]);
        ctx.fillStyle = '#fff'; ctx.fillText(`${name}: ${Math.round(100 * p[i])}%`, 20 + i * 70, 132);
      });
      q('#angleOut').textContent = `RY angle ${q('#angle').value}°. Chance of each two-qubit result:`;
    }
    q('#cut').oninput = cut; q('#angle').oninput = angle; q('#entangle').onchange = angle;
    cut(); angle();

    q('#run').onclick = () => {
      const ctx = q('#plot').getContext('2d'), sizes = [2, 3, 4, 5, 6, 7, 8];
      const y = v => 15 + 170 * Math.min(1, -Math.log10(v) / 3);
      ctx.clearRect(0, 0, 300, 200); ctx.font = '10px system-ui';
      const result = [true, false].map(global => {
        const values = sizes.map(n => gradientVariance(n, global));
        ctx.strokeStyle = ctx.fillStyle = global ? '#ff4f8b' : '#7dff8a';
        ctx.beginPath();
        values.forEach((v, i) => ctx[i ? 'lineTo' : 'moveTo'](25 + i * 42, y(v)));
        ctx.stroke();
        values.forEach((v, i) => ctx.fillRect(22 + i * 42, y(v) - 3, 6, 6));
        return values;
      });
      ctx.fillStyle = '#fff';
      sizes.forEach((n, i) => ctx.fillText(n + 'q', 20 + i * 42, 197));
      q('#plotOut').textContent = `Variance from 2 to 8 qubits. Global: ${result[0][0].toFixed(3)} → ${result[0][6].toFixed(4)}. Local: ${result[1][0].toFixed(3)} → ${result[1][6].toFixed(3)}.`;
    };

    const answers = {};
    all('[data-q]').forEach(b => b.onclick = () => {
      const i = +b.dataset.q;
      if (i in answers) return;
      answers[i] = +b.dataset.j === QUIZ[i][2];
      b.textContent += answers[i] ? ' ✓' : ' ✗';
      const done = Object.values(answers);
      q('#quizOut').textContent = `${done.filter(Boolean).length}/${done.length} correct so far.`;
    });
    q('#close').onclick = close;
    initKernel(); initAngles();
    tab('Report');
  }
  return { open, close };
})();
