// Physics-informed trajectory prediction (SIMPLIFIED, classical least squares).
// Altitude follows y'' = -G. Physics fit: only y0 and v0 are unknown. Data-only fit: a free cubic.
// Not a quantum circuit. See the plan's QPINN section for the unbuilt quantum version.
(function (root) {
  const G = 6; // normalised gravity; flight time is 1
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  function solve(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let m = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
      [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const x = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i];
      for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
      x[i] = s / A[i][i];
    }
    return x;
  }
  function polyfit(pts, deg) {
    const A = [], b = [];
    for (let i = 0; i <= deg; i++) {
      A.push([]); b.push(pts.reduce((s, p) => s + p.y * p.t ** i, 0));
      for (let j = 0; j <= deg; j++) A[i].push(pts.reduce((s, p) => s + p.t ** (i + j), 0) + (i === j ? 1e-9 : 0));
    }
    return solve(A, b);
  }
  const evalPoly = (c, t) => c.reduce((s, a, i) => s + a * t ** i, 0);
  const fitData = pts => { const c = polyfit(pts, 3); return t => evalPoly(c, t); };
  function fitPhysics(pts) { // y + G t^2/2 = y0 + v0 t is linear in (y0, v0)
    const c = polyfit(pts.map(p => ({ t: p.t, y: p.y + G * p.t * p.t / 2 })), 1);
    return t => c[0] + c[1] * t - G * t * t / 2;
  }
  // A track is independent of the threat's label, so manoeuvres give nothing away.
  function makeTrack(seed, pManoeuvre = 0.3) { // boss gliders jink more often
    const r = rng(seed * 7919 + 13);
    const y0 = 0.03 + r() * 0.09, v0 = G / 2 - y0, manoeuvre = r() < pManoeuvre;
    const ballistic = t => y0 + v0 * t - G * t * t / 2;
    const actual = t => ballistic(t) + (manoeuvre && t > 0.55 ? 0.35 * ((t - 0.55) / 0.45) ** 2 : 0);
    const noise = []; for (let i = 0; i < 5; i++) noise.push((r() + r() + r() - 1.5) * 0.024);
    const early = noise.map((e, i) => { const t = 0.06 + 0.06 * i; return { t, y: actual(t) + e }; });
    return { actual, early, manoeuvre };
  }

  // ---- Quantum physics-informed model (QPINN) ----
  // 3 simulated qubits, time re-uploaded as RX(w_j t) in 3 layers with trainable RY rotations and CNOTs.
  // u(t) = a + b t + t^2 N(t), with N(t) = 4 <Z0>. Physics loss: u'' + G = 0 at collocation points
  // (second difference, h = 0.01). Data loss: early noisy readings, with a and b solved by least squares.
  // Gradients by finite differences (the loss depends on time through second differences).
  const NQ = 3, LAY = 3, SCALE = 4, H = 0.01;
  function rot(s, q, axis, th) {
    const c = Math.cos(th / 2), n = Math.sin(th / 2), bit = 1 << q;
    for (let i = 0; i < 8; i++) {
      if (i & bit) continue;
      const a = 2 * i, b = 2 * (i | bit), ar = s[a], ai = s[a + 1], br = s[b], bi = s[b + 1];
      if (axis === 'y') { s[a] = c * ar - n * br; s[a + 1] = c * ai - n * bi; s[b] = n * ar + c * br; s[b + 1] = n * ai + c * bi; }
      else { s[a] = c * ar + n * bi; s[a + 1] = c * ai - n * br; s[b] = n * ai + c * br; s[b + 1] = -n * ar + c * bi; }
    }
  }
  function cx(s, c, t) {
    for (let i = 0; i < 8; i++) if ((i >> c & 1) && !(i >> t & 1)) {
      const j = i | 1 << t;
      [s[2 * i], s[2 * j]] = [s[2 * j], s[2 * i]]; [s[2 * i + 1], s[2 * j + 1]] = [s[2 * j + 1], s[2 * i + 1]];
    }
  }
  function nOut(p, t) { // p = [w0..w2, theta (LAY+1) x 3]
    const s = new Float64Array(16); s[0] = 1;
    for (let l = 0; l < LAY; l++) {
      for (let j = 0; j < NQ; j++) rot(s, j, 'x', p[j] * t);
      for (let j = 0; j < NQ; j++) rot(s, j, 'y', p[3 + l * 3 + j]);
      cx(s, 0, 1); cx(s, 1, 2);
    }
    for (let j = 0; j < NQ; j++) rot(s, j, 'y', p[3 + LAY * 3 + j]);
    let z = 0;
    for (let i = 0; i < 8; i++) z += (i & 1 ? -1 : 1) * (s[2 * i] ** 2 + s[2 * i + 1] ** 2);
    return SCALE * z;
  }
  function makeQPINN(early, seed = 5, lambda = 1) {
    const r = rng(seed), p = Array.from({ length: 3 + (LAY + 1) * 3 }, (_, i) => i < 3 ? 0.3 * r() : (r() - 0.5) * 1.2);
    const m = p.map(() => 0), v = p.map(() => 0), colloc = Array.from({ length: 15 }, (_, i) => 0.05 + 0.06 * i);
    let step = 0;
    const vfun = (q, t) => t * t * nOut(q, t);
    function ab(q) { // a, b from the data given the current N
      const c = polyfit(early.map(e => ({ t: e.t, y: e.y - e.t * e.t * nOut(q, e.t) })), 1);
      return c;
    }
    function loss(q) {
      let phys = 0;
      for (const t of colloc) { const res = (vfun(q, t + H) - 2 * vfun(q, t) + vfun(q, t - H)) / (H * H) + G; phys += res * res; }
      const [a, b] = ab(q);
      let data = 0;
      for (const e of early) data += (a + b * e.t + e.t * e.t * nOut(q, e.t) - e.y) ** 2;
      return phys / colloc.length + lambda * data / early.length;
    }
    return {
      params: p,
      step(n = 1) {
        let l = 0;
        for (let k = 0; k < n; k++) {
          step++; l = loss(p);
          const g = p.map((val, i) => { p[i] = val + 1e-4; const up = loss(p); p[i] = val; return (up - l) / 1e-4; });
          g.forEach((gi, i) => {
            m[i] = 0.9 * m[i] + 0.1 * gi; v[i] = 0.999 * v[i] + 0.001 * gi * gi;
            p[i] -= 0.08 * (m[i] / (1 - 0.9 ** step)) / (Math.sqrt(v[i] / (1 - 0.999 ** step)) + 1e-8);
          });
        }
        return l;
      },
      predict() { const [a, b] = ab(p); return t => a + b * t + t * t * nOut(p, t); },
      get steps() { return step; }
    };
  }
  const api = { G, makeTrack, fitData, fitPhysics, makeQPINN, ALERT: 0.12 };
  if (typeof module !== 'undefined') module.exports = api; else root.PHYS = api;
})(this);
