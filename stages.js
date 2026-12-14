// Six patterns plus one boss pattern (swarm). Each run picks a variant (new dots, mirrored or swapped) and shuffles the stage order.
(function (root) {
  const QS = typeof module !== 'undefined' ? require('./core.js') : root.QS;
  function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  // Stripe patterns: missile where the wave is positive.
  const WAVEFN = {
    stripes: (x, y) => Math.cos(2.5 * Math.PI * x),
    diagonal: (x, y) => Math.cos(1.6 * Math.PI * (x + y)),
    swarm: (x, y) => Math.cos(2.5 * Math.PI * (0.8 * x + 0.6 * y)) // boss stage: stripes tilted about 37 degrees
  };
  function stripeData(f, n, seed) {
    const r = rng(seed), out = [];
    while (out.length < n) {
      const x = r() * 1.9 - 0.95, y = r() * 1.9 - 0.95, v = f(x, y), label = out.length % 2 ? 1 : -1;
      if (Math.sign(v) === label && Math.abs(v) >= 0.15) out.push({ x, y, label });
    }
    return out;
  }
  const PATTERNS = {
    straight: { name: 'Straight split', wave: 1, train: 40, best: 'linear' },
    rings:    { name: 'Rings', wave: 2, train: 40, best: 'rbf' },
    corners:  { name: 'Opposite corners', wave: 3, train: 60, best: 'rbf' },
    band:     { name: 'Missile band', wave: 4, train: 70, best: 'rbf' },
    stripes:  { name: 'Fine stripes', train: 40, best: 'vqc' },
    diagonal: { name: 'Diagonal stripes', train: 40, best: 'vqc' },
    swarm:    { name: 'Glider swarm (boss)', train: 40, best: 'vqc', boss: true }
  };
  const N = 16;
  function make(id, seed, count) {
    const p = PATTERNS[id];
    return p.wave ? QS.makeData(p.wave, count, seed) : stripeData(WAVEFN[id], count, seed);
  }
  // variant = [seed, flip]; flip bits: 1 mirror x, 2 mirror y, 4 swap axes
  function stage(id, [seed, flip]) {
    const move = d => {
      let x = flip & 1 ? -d.x : d.x, y = flip & 2 ? -d.y : d.y;
      if (flip & 4) [x, y] = [y, x];
      return { x, y, label: d.label };
    };
    return {
      train: make(id, seed, PATTERNS[id].train).map(move),
      test: make(id, seed + 5000, N).map(move),
      unseen: make(id, 5, 400).map(move)
    };
  }
  const api = { PATTERNS, N, stage };
  if (typeof module !== 'undefined') module.exports = api; else root.STAGES = api;
})(this);
