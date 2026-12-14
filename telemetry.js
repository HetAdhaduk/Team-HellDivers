// Telemetry board for the tracked threat. Uses PHYS (simplified, classical).
const TEL = (() => {
  const cv = document.getElementById('telCanvas'), c = cv.getContext('2d');
  const X = t => 8 + t * 244, Y = y => 110 - y * 120; // y 0..0.9
  function line(f, from, to, color, dash) {
    c.strokeStyle = color; c.lineWidth = 2; c.setLineDash(dash || []);
    c.beginPath();
    for (let t = from, first = true; t <= to + 1e-9; t += 0.01, first = false) c[first ? 'moveTo' : 'lineTo'](X(t), Y(Math.max(-0.05, Math.min(1, f(t)))));
    c.stroke(); c.setLineDash([]);
  }
  const QSTEPS = 100;
  // mode: 'Quantum' (cyan), 'Compare' (cyan + classical green) or 'Data only' (pink, free cubic)
  function draw(t, mode) {
    c.clearRect(0, 0, 260, 150);
    c.fillStyle = '#021'; c.fillRect(0, 0, 260, 120);
    if (!t) { c.fillStyle = '#9ab'; c.font = '12px Nunito,system-ui'; c.fillText('No threat tracked', 80, 62); return ''; }
    const k = Math.max(0, Math.min(1, t.k));
    const seen = t.track.early.filter(p => p.t <= k);
    if (!t.fits) t.fits = { physics: PHYS.fitPhysics(t.track.early), data: PHYS.fitData(t.track.early) };
    // The quantum model trains live, a few steps per frame, once all early readings are in.
    if (!t.q && seen.length >= 5) t.q = PHYS.makeQPINN(t.track.early, 5);
    if (t.q && t.q.steps < QSTEPS) t.q.step(4);
    const trained = t.q && t.q.steps >= QSTEPS;
    if (trained && !t.qf) t.qf = t.q.predict();
    const qf = t.qf || (t.q ? t.q.predict() : null);
    if (mode === 'Data only' && seen.length >= 4) line(t.fits.data, 0, 1, '#ff4f8b', [5, 5]);
    if (mode !== 'Data only' && qf) line(qf, 0, 1, '#38e1ff', [5, 5]);
    if (mode === 'Compare' && seen.length >= 4) line(t.fits.physics, 0, 1, '#7dff8a', [2, 4]);
    line(t.track.actual, 0, k, '#fff');
    c.fillStyle = '#ffe14a'; seen.forEach(p => { c.beginPath(); c.arc(X(p.t), Y(p.y), 3.5, 0, 7); c.fill(); });
    const ref = trained ? t.qf : t.fits.physics; // residual is measured against the physics-informed model
    const res = seen.length >= 4 ? Math.abs(t.track.actual(k) - ref(k)) : 0;
    const alert = res > PHYS.ALERT;
    c.fillStyle = '#123'; c.fillRect(8, 128, 244, 10);
    c.fillStyle = alert ? '#ff4f8b' : '#7dff8a'; c.fillRect(8, 128, Math.min(244, res / 0.3 * 244), 10);
    c.fillStyle = '#fff'; c.font = '10px Nunito,system-ui'; c.fillText('residual', 8, 148);
    if (alert && !t.alerted) { t.alerted = true; UI.pop('MANOEUVRE!', '#ff4f8b'); }
    if (alert) return 'MANOEUVRE DETECTED';
    return t.q && !trained ? `Quantum model training ${t.q.steps}/${QSTEPS}` : '';
  }
  return { draw };
})();
