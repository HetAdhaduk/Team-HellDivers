// Person 3: radar, boundary, lift illustration, sound.
const UI = (() => {
  const $ = id => document.getElementById(id);
  const ctx = $('radar').getContext('2d');
  const px = d => (d.x + 1) * 150, py = d => (1 - d.y) * 150;
  function dot(x, y, color, r = 4) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  function boundary(f) {
    ctx.clearRect(0, 0, 300, 300);
    if (!f) return;
    for (let i = 0; i < 30; i++) for (let j = 0; j < 30; j++) {
      ctx.fillStyle = f({ x: (i + 0.5) / 15 - 1, y: 1 - (j + 0.5) / 15 }) > 0 ? '#611' : '#135';
      ctx.fillRect(i * 10, j * 10, 10, 10);
    }
  }
  let audio, muted = false;
  function beep(freq, dur = 0.15, type = 'square') {
    if (muted) return;
    audio = audio || new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.06, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  }
  $('mute').onclick = () => { muted = !muted; $('mute').textContent = 'Sound: ' + (muted ? 'off' : 'on'); };

  function play(name, volume = 0.5) {
    if (muted) return;
    const a = new Audio(SOUNDS[name]);
    a.volume = volume;
    a.play().catch(() => {});
  }

  function banner(text) {
    const b = $('banner');
    b.textContent = text;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  function pop(text, color) {
    const e = document.createElement('div');
    e.className = 'pop'; e.textContent = text; e.style.color = color;
    e.style.left = innerWidth * (0.38 + Math.random() * 0.2) + 'px';
    e.style.top = innerHeight * (0.35 + Math.random() * 0.25) + 'px';
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 1100);
  }

  return {
    banner, pop,
    $, beep, play,
    training(f, data) { boundary(f); data.forEach(d => dot(px(d), py(d), d.label > 0 ? '#f55' : '#5cf')); },
    // Live view: true labels of incoming threats stay hidden.
    defence(f, train, live) {
      boundary(f);
      ctx.globalAlpha = 0.35;
      train.forEach(d => dot(px(d), py(d), d.label > 0 ? '#f55' : '#5cf', 3));
      ctx.globalAlpha = 1;
      ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const t of live) {
        if (t.done) continue;
        const m = t.marker; // may be nudged from the true position to avoid overlap
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(px(t.d), py(t.d)); ctx.lineTo(m.x, m.y); ctx.stroke();
        dot(px(t.d), py(t.d), '#fff', 2);
        dot(m.x, m.y, t.fire ? '#fa3' : '#fff', 9);
        if (t.unsure) { ctx.strokeStyle = '#ff0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(m.x, m.y, 11, 0, 7); ctx.stroke(); }
        ctx.fillStyle = '#000'; ctx.fillText(t.fire ? 'F' : 'H', m.x, m.y + 1);
      }
      ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
    },
    // Push markers apart until none overlap.
    layout(live) {
      live.forEach((t, i) => t.marker = { x: px(t.d) + 0.01 * i, y: py(t.d) + 0.01 * i });
      const clamp = v => Math.min(288, Math.max(12, v));
      for (let n = 0; n < 200; n++)
        for (const a of live) for (const b of live) {
          if (a === b) continue;
          const dx = b.marker.x - a.marker.x, dy = b.marker.y - a.marker.y, d = Math.hypot(dx, dy) || 0.01;
          if (d >= 24) continue;
          const push = (24 - d) / 2 / d;
          a.marker.x = clamp(a.marker.x - dx * push); a.marker.y = clamp(a.marker.y - dy * push);
          b.marker.x = clamp(b.marker.x + dx * push); b.marker.y = clamp(b.marker.y + dy * push);
        }
    },
    lift(data, k) { // k from 0 (flat) to 1 (lifted)
      ctx.clearRect(0, 0, 300, 300);
      for (const d of data) {
        const flatY = py(d), liftY = 270 - 240 * (d.x * d.x + d.y * d.y);
        dot(px(d), flatY + (liftY - flatY) * k, d.label > 0 ? '#f55' : '#5cf');
      }
      if (k === 1) { ctx.strokeStyle = '#6f9'; ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(300, 210); ctx.stroke(); }
    },
    pick(e) { // click position in data coordinates
      const r = $('radar').getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 };
    }
  };
})();
