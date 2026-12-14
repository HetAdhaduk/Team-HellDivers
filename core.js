// Quantum Shield core: data, SVMs, 2-qubit VQC. No DOM, so it can be tested in Node.
(function (root) {
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

  // Points in [-1,1]^2. Label +1 = missile, -1 = decoy.
  // Waves 3 and 4: labels come from a rule, with a small gap around each boundary.
  const RULES = {
    3: (x, y) => x * y > 0 ? 1 : -1,                                   // opposite quadrants
    4: (x, y) => { const d = Math.hypot(x, y); return d > 0.4 && d < 0.8 ? 1 : -1; } // missile band
  };
  function makeData(wave, n, seed) {
    const r = rng(seed), out = [];
    if (RULES[wave]) {
      const rule = RULES[wave];
      while (out.length < n) {
        const x = r() * 1.9 - 0.95, y = r() * 1.9 - 0.95, label = out.length % 2 ? 1 : -1;
        if ([[0, 0], [0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]].every(([a, b]) => rule(x + a, y + b) === label))
          out.push({ x, y, label });
      }
      return out;
    }
    for (let i = 0; i < n; i++) {
      const label = i % 2 ? 1 : -1;
      let x, y;
      if (wave === 1) {
        do { x = r() * 1.8 - 0.9; y = r() * 1.8 - 0.9; } while (label * (x + y) < 0.2);
      } else {
        const a = r() * 2 * Math.PI, d = label === 1 ? r() * 0.38 : 0.65 + r() * 0.3;
        x = d * Math.cos(a); y = d * Math.sin(a);
      }
      out.push({ x, y, label });
    }
    return out;
  }

  // SVM by dual coordinate ascent. The "+1" in each kernel acts as the bias.
  function fitDual(data, K, epochs, C) {
    const alpha = data.map(() => 0);
    const f = p => data.reduce((s, d, i) => s + alpha[i] * d.label * K(d, p), 0);
    for (let e = 0; e < epochs; e++)
      data.forEach((d, i) => {
        alpha[i] = Math.min(C, Math.max(0, alpha[i] + (1 - d.label * f(d)) / K(d, d)));
      });
    return f;
  }
  function trainSVM(data, type, epochs, C = 10) {
    const K = type === 'linear'
      ? (a, b) => a.x * b.x + a.y * b.y + 1
      : (a, b) => Math.exp(-4 * ((a.x - b.x) ** 2 + (a.y - b.y) ** 2)) + 1;
    return fitDual(data, K, epochs, C);
  }

  // Statevector: 4 complex amplitudes stored as [re0,im0,re1,im1,...]
  function gate(s, q, axis, t) {
    const c = Math.cos(t / 2), n = Math.sin(t / 2), bit = 1 << q;
    for (let i = 0; i < 4; i++) {
      if (i & bit) continue;
      const a = 2 * i, b = 2 * (i | bit);
      const ar = s[a], ai = s[a + 1], br = s[b], bi = s[b + 1];
      if (axis === 'y') {
        s[a] = c * ar - n * br; s[a + 1] = c * ai - n * bi;
        s[b] = n * ar + c * br; s[b + 1] = n * ai + c * bi;
      } else { // x
        s[a] = c * ar + n * bi; s[a + 1] = c * ai - n * br;
        s[b] = n * ai + c * br; s[b + 1] = -n * ar + c * bi;
      }
    }
  }
  function cnot(s) { // control qubit 0, target qubit 1: swap |01> and |11>
    [s[2], s[6]] = [s[6], s[2]];
    [s[3], s[7]] = [s[7], s[3]];
  }

  const LAYERS = 4;
  const FEAT = [0, 1, 1, 0]; // which input (x=0, y=1) feeds gate 0..3 of each layer
  // Data re-uploading: the inputs are encoded again in every layer.
  // Optional shift adds `by` to the angle of one gate (gate index = layer * 4 + position).
  function circuit(p, d, shiftGate = -1, by = 0) {
    const s = [1, 0, 0, 0, 0, 0, 0, 0], layers = (p.length - 1) / 8, v = [d.x, d.y];
    const ang = (gi, k, f) => p[k] + p[k + 1] * f + (gi === shiftGate ? by : 0);
    for (let l = 0; l < layers; l++) {
      const k = l * 8, g = l * 4;
      gate(s, 0, 'x', ang(g, k, v[FEAT[0]]));
      gate(s, 1, 'x', ang(g + 1, k + 2, v[FEAT[1]]));
      gate(s, 0, 'y', ang(g + 2, k + 4, v[FEAT[2]]));
      gate(s, 1, 'y', ang(g + 3, k + 6, v[FEAT[3]]));
      cnot(s);
    }
    return s;
  }
  function expZ1(s) { // <Z> on qubit 1
    let z = 0;
    for (let i = 0; i < 4; i++) z += (i & 2 ? -1 : 1) * (s[2 * i] ** 2 + s[2 * i + 1] ** 2);
    return z;
  }
  const score = (p, d) => expZ1(circuit(p, d)) + p[p.length - 1];

  // Exact gradient of the mean squared error by the parameter-shift rule:
  // d<Z>/d(angle) = [<Z>(angle + pi/2) - <Z>(angle - pi/2)] / 2, and the chain rule gives the
  // weight (1) and the input multiplier. Returns the loss before the update, too.
  function gradient(p, data) {
    const g = p.map(() => 0), N = data.length, gates = (p.length - 1) / 2;
    let loss = 0;
    for (const d of data) {
      const v = [d.x, d.y], err = score(p, d) - d.label, coef = 2 * err / N;
      loss += err * err / N;
      for (let j = 0; j < gates; j++) {
        const D = (expZ1(circuit(p, d, j, Math.PI / 2)) - expZ1(circuit(p, d, j, -Math.PI / 2))) / 2;
        const k = (j >> 2) * 8 + (j & 3) * 2;
        g[k] += coef * D; g[k + 1] += coef * D * v[FEAT[j & 3]];
      }
      g[p.length - 1] += coef;
    }
    return { g, loss };
  }

  // Returns a stepper so the UI can animate training. Adam with parameter-shift gradients.
  function makeVQC(data, seed = 7, layers = LAYERS, init = null) {
    const r = rng(seed);
    const p = init ? init.slice() : Array.from({ length: layers * 8 + 1 }, () => r() * 2 - 1); // init: start from given angles
    const m = p.map(() => 0), v = p.map(() => 0), costHistory = [];
    let t = 0;
    return {
      costHistory, params: p,
      predict: d => score(p, d),
      step() {
        t++;
        const { g, loss } = gradient(p, data);
        costHistory.push(loss);
        g.forEach((gi, i) => {
          m[i] = 0.9 * m[i] + 0.1 * gi;
          v[i] = 0.999 * v[i] + 0.001 * gi * gi;
          p[i] -= 0.1 * (m[i] / (1 - 0.9 ** t)) / (Math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8);
        });
        return loss;
      }
    };
  }


  // ---- Quantum kernel (fidelity kernel) ----
  // A FIXED, untrained feature map: the point is encoded as rotations, k(a,b) = |<phi(a)|phi(b)>|^2.
  // It is a different thing from the trained VQC above (which is a variational classifier, not a kernel method).
  // scale = how fast the angles turn with the input (the kernel's "width"); layers = repetitions of the encoding.
  function featureState(d, scale = 2, layers = 2) {
    const s = [1, 0, 0, 0, 0, 0, 0, 0];
    for (let l = 0; l < layers; l++) {
      gate(s, 0, 'x', scale * d.x); gate(s, 1, 'x', scale * d.y); cnot(s);
      gate(s, 0, 'y', scale * d.x); gate(s, 1, 'y', scale * d.y); cnot(s);
    }
    return s;
  }
  function fidelity(a, b) { // |<a|b>|^2 for two stored statevectors
    let re = 0, im = 0;
    for (let i = 0; i < 4; i++) {
      re += a[2 * i] * b[2 * i] + a[2 * i + 1] * b[2 * i + 1];
      im += a[2 * i] * b[2 * i + 1] - a[2 * i + 1] * b[2 * i];
    }
    return re * re + im * im;
  }
  // SVM using the quantum kernel (+1 bias, as for the other SVMs). States are cached per point.
  function trainQuantumKernelSVM(data, scale, layers, epochs = 128, C = 10) {
    const cache = new Map(), st = d => { let v = cache.get(d); if (!v) cache.set(d, v = featureState(d, scale, layers)); return v; };
    const K = (a, b) => fidelity(st(a), st(b)) + 1;
    return fitDual(data, K, epochs, C);
  }

  const accuracy = (f, data) => data.filter(d => (f(d) > 0 ? 1 : -1) === d.label).length / data.length;
  const api = { makeData, trainSVM, makeVQC, accuracy, gate, cnot, circuit, gradient, score, featureState, fidelity, trainQuantumKernelSVM };
  if (typeof module !== 'undefined') module.exports = api; else root.QS = api;
})(this);
