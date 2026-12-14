// Person 2: rules, run generation, costs, ammo, overrides.
const $ = UI.$;
const shields = [...document.querySelectorAll('#shields button')];
const NAMES = { linear: 'Line', rbf: 'Curve', vqc: 'Quantum' };
const depth = () => +$('depth').value;
const costOf = t => t === 'vqc' ? 400 + 100 * depth() : { linear: 100, rbf: 400 }[t]; // game rule, not a real compute cost
const PASS = 14, BOSS_PASS = 13, FIRE_AT = 0.65, TOTAL = 7; // stage 7 is the boss glider wave
const need = () => S.boss ? BOSS_PASS : PASS;
// Difficulty by stage position: flight seconds and overrides
// Missile classes: colour, size, Mach range (shown on the live identifier) and flight seconds. Never depends on the true label.
const CLASSES = {
  subsonic:   { name: 'SUBSONIC',   hex: '#5dff8a', color: 0x5dff8a, nose: 0xffffff, scale: 0.42, len: 1.0, wid: 0.7, rgb: [0.3, 1, 0.45],  mach: [0.6, 0.95], T: 15 },
  supersonic: { name: 'SUPERSONIC', hex: '#ffb020', color: 0xffb020, nose: 0xff4400, scale: 0.6,  len: 1.2, wid: 0.9, rgb: [1, 0.7, 0.1],   mach: [1.4, 4.5],  T: 13 },
  hypersonic: { name: 'HYPERSONIC', hex: '#d94dff', color: 0xd94dff, nose: 0x00eaff, scale: 0.75, len: 1.5, wid: 0.8, rgb: [0.85, 0.3, 1],  mach: [5.2, 12],   T: 11, flame: 0x66eeff, fin: 0xff77ff },
  icbm:       { name: 'ICBM',       hex: '#ff3344', color: 0xff3344, nose: 0xffee55, scale: 1.1,  len: 1.8, wid: 1.6, rgb: [1, 0.15, 0.2],  mach: [15, 24],    T: 9,  flame: 0xffffff, fin: 0x992233 }
};
const ORDER = ['subsonic', 'supersonic', 'hypersonic', 'icbm'];
// Stages 1-4 = one class each, slower to faster; stages 5-7 = a mix of all four (stage 7 is the glider boss).
function classFor(wave, i) { return wave <= 4 ? ORDER[wave - 1] : ORDER[(i + wave * 3 + (i * 7 % 5)) % 4]; }
const LEVELS = [[15, 2], [14, 2], [13, 2], [12, 2], [11, 1], [10, 1], [12, 1]];
let S; // game state

const pick = list => list[Math.floor(Math.random() * list.length)];
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
// Stage 1 is always the straight split; the other five arrive in random order; the boss glider wave is always last.
const newRun = () => ['straight', ...shuffle(['rings', 'corners', 'band', 'stripes', 'diagonal']), 'swarm']
  .map(id => ({ id, variant: pick(VARIANTS[id]) }));

function reset() {
  $('depth').disabled = true; $('depth').value = 4; $('dv').textContent = 4;
  shields.forEach(b => b.classList.remove('on'));
  S = { boss: false, score: 0, wave: 0, cities: 5, ammo: 10, overrides: 2, phase: 'intro', live: [], waveRight: 0, history: [], run: newRun() };
  FX.clear(); FX.theatre(); FX.cities(5); S.ammo = FX.resetSites(); Debrief.close();
  UI.training(null, []);
  $('title').innerHTML = chip('Quantum Shield') + chip(`Best ${best()}`, 'aqua');
  $('msg').textContent = TEXT.intro;
  shields.forEach(b => b.disabled = true);
  $('lift').disabled = true;
  $('next').disabled = false; $('next').textContent = 'Start';
}
function best(score) {
  try {
    const old = +localStorage.getItem('qs-best') || 0;
    if (score > old) localStorage.setItem('qs-best', score);
    return Math.max(old, score || 0);
  } catch (e) { return score || 0; }
}
const chip = (text, cls = '') => `<span class="chip ${cls}">${text}</span> `;
const header = () => $('title').innerHTML =
  chip(S.boss ? 'BOSS' : `Stage ${S.wave}/${TOTAL}`, S.boss ? 'pink' : '') + chip(`Cities ${S.cities}`, 'pink') + chip(`Ammo ${S.ammo}`, 'aqua') +
  chip(`Overrides ${S.overrides}`, 'lime') + chip(`Score ${S.score}`);

function startWave() {
  $('depth').disabled = false; spark([]); $('sparkLbl').textContent = 'cost';
  shields.forEach(b => b.classList.remove('on'));
  S.wave++; S.boss = S.wave === TOTAL; S.phase = 'scan'; S.live = []; S.waveRight = 0;
  TEL.draw(null, MODES[telMode]);
  S.cities = 5; S.ammo = FX.resetSites(); S.overrides = LEVELS[S.wave - 1][1];
  const { id, variant } = S.run[S.wave - 1];
  const data = STAGES.stage(id, variant);
  S.pattern = id; S.train = data.train; S.test = shuffle(data.test);
  UI.banner(S.boss ? 'BOSS: GLIDER WAVE' : `STAGE ${S.wave}`);
  FX.theatre(); FX.cities(5); FX.clear(); header();
  UI.training(null, S.train);
  $('msg').textContent = S.boss ? TEXT.boss : TEXT.scan;
  shields.forEach(b => b.disabled = false);
  $('lift').disabled = true;
  $('next').disabled = true;
}

// Animate training, then hand the finished model to defend().
function trainShield(type) {
  S.phase = 'train'; S.shield = type;
  S.score -= costOf(type); header();
  UI.pop(`-${costOf(type)}`, '#ffe14a');
  $('depth').disabled = true;
  shields.forEach(b => { b.classList.toggle('on', b.dataset.m === type); b.disabled = true; });
  const vqc = type === 'vqc' && QS.makeVQC(S.train, 7, depth());
  const total = vqc ? 200 : 8;
  let step = 0;
  (function tick() {
    step++;
    let f, info;
    if (vqc) { info = 'loss ' + vqc.step().toFixed(3); f = vqc.predict; }
    else { f = QS.trainSVM(S.train, type, 2 ** step); info = 2 ** step + ' passes'; }
    $('msg').textContent = `${TEXT.shield[type]} Training: ${info}`;
    if (vqc) spark(vqc.costHistory);
    if (!vqc || step % 5 === 0) { UI.training(f, S.train); UI.beep(200 + step * (vqc ? 3 : 60), 0.05, 'sine'); }
    if (step < total) setTimeout(tick, vqc ? 12 : 220); else defend(f);
  })();
}

function defend(f) {
  S.phase = 'defend'; S.f = f;
  UI.play('alarm', 0.4);
  UI.banner('INCOMING!');
  const scores = S.test.map(d => Math.abs(f(d)));
  const cutoff = [...scores].sort((a, b) => a - b)[2];
  S.live = S.test.map((d, i) => {
    // The track (and so the glider's manoeuvre) is independent of the label, so it gives nothing away.
    const cls = CLASSES[classFor(S.wave, i)];
    const track = PHYS.makeTrack(S.wave * 100 + i + Math.floor(Math.random() * 1e6), S.boss ? 0.5 : 0.3);
    return {
      d, missile: d.label > 0, fire: f(d) > 0, unsure: scores[i] <= cutoff,
      k: -i * 0.035, done: false, track, // negative k staggers launches
      cls, T: cls.T, mach: cls.mach[0] + (cls.mach[1] - cls.mach[0]) * (S.wave <= 4 ? i / (STAGES.N - 1) : Math.random()),
      obj: FX.spawn({ glider: S.boss, jink: S.boss && track.manoeuvre, cls })
    };
  });
  S.tracked = null;
  $('msg').textContent = `${S.boss ? TEXT.bossDefend : TEXT.defend} Need ${need()}/${STAGES.N}.`;
  UI.layout(S.live);
  UI.defence(f, S.train, S.live);
}

$('radar').onclick = e => {
  if (S.phase !== 'defend') return;
  const p = UI.pick(e);
  const dist = t => Math.hypot(t.marker.x / 150 - 1 - p.x, 1 - t.marker.y / 150 - p.y);
  const t = S.live.filter(t => !t.done && t.k < FIRE_AT && dist(t) < 0.12).sort((a, b) => dist(a) - dist(b))[0];
  if (!t || (!t.flipped && S.overrides === 0)) return;
  t.fire = !t.fire; t.flipped = !t.flipped;
  S.overrides += t.flipped ? -1 : 1; // undoing an override refunds it
  UI.play('click', 0.3);
  header(); UI.defence(S.f, S.train, S.live);
};

function tally(ok, text) {
  if (ok) S.score += 100;
  UI.pop(text, ok ? '#7dff8a' : '#ff4f8b');
}

function update(dt) {
  if (S.phase !== 'defend' || !$('debrief').hidden || window.PAUSED) return; // pause while the debrief is open
  let changed = false;
  for (const t of S.live) {
    if (t.done) continue;
    t.k += dt / t.T;
    FX.move(t.obj, Math.max(0, t.k));
    const T = t.T;
    if (t.obj.jinks && t.k >= FX.JINK_SEEN && !t.seen) { t.seen = true; UI.pop('JINK DETECTED', '#ff4f8b'); }
    const ready = t.fire && t.k >= FIRE_AT && t.k >= t.obj.engagedUntil && !t.late && FX.totalAmmo() > 0
      ? FX.evalSites(t.obj, t.k, T).filter(e => e.ammo > 0).sort((a, b) => b.margin - a.margin)[0] : null;
    if (ready && ready.margin < 0 && !t.warned) { t.warned = true; UI.pop('OUT OF RANGE', '#ffe14a'); }
    if (ready && ready.margin >= 0) {
      const kill = FX.launch(t.obj, ready, t.k, T); S.ammo = FX.totalAmmo(); changed = true;
      siteNote = `${ready.name} fires, ${ready.margin.toFixed(1)} s to spare`;
      UI.play('intercept', 0.35);
      if (kill) {
        t.done = true;
        if (t.missile) S.waveRight++;
        tally(t.missile, t.missile ? 'BOOM!' : 'WASTED SHOT');
        setTimeout(() => UI.play('boom', 0.35), ready.travel * 1000);
      } else { // a glider jinked after the aim was set: the shot is wasted and the next one uses the real path
        siteNote += ' (aimed at the old path)';
        setTimeout(() => UI.pop('MISSED: IT JINKED', '#ffe14a'), ready.travel * 1000);
      }
    } else if (t.k >= 1) {
      t.done = changed = true;
      if (t.missile) { S.cities = Math.max(0, S.cities - 1); UI.play('city', 0.9); }
      else S.waveRight++;
      tally(!t.missile, t.missile ? 'CITY HIT!' : 'GOOD HOLD');
      FX.impact(t.obj, t.missile);
      FX.cities(S.cities);
    }
  }
  trackTelemetry(); identify();
  if (!changed) return;
  header(); UI.defence(S.f, S.train, S.live);
  if (S.cities === 0 || (S.live.every(t => t.done) && !FX.busy())) endRound();
}

// Live threat identifier: the launched threat closest to impact, with a fast-changing Mach readout (simulated).
let idAt = 0, idLast = null;
function identify() {
  const now = performance.now();
  if (now - idAt < 70) return; idAt = now;
  const box = $('ident');
  if (!box) return;
  const t = S.phase === 'defend' ? S.live.filter(t => !t.done && t.k > 0).sort((a, b) => b.k - a.k)[0] : null;
  if (!t) { if (idLast !== null) { idLast = null; box.className = ''; box.innerHTML = '<div class="idh">LIVE THREAT ID</div><div class="idn">NO CONTACT</div>'; } return; }
  const c = t.cls, m = Math.max(0.1, t.mach * (0.9 + 0.2 * Math.min(1, t.k)) * (1 + (Math.random() - 0.5) * 0.09));
  const ms = m * 343, eta = Math.max(0, (1 - t.k) * t.T), eng = t.obj.engagedUntil > t.k;
  box.style.setProperty('--c', c.hex);
  box.className = 'on';
  box.innerHTML = `<div class="idh">LIVE THREAT ID <i>${eng ? 'INTERCEPTING' : 'TRACKING'}</i></div>` +
    `<div class="idn">${c.name}</div><div class="idm">MACH ${m.toFixed(1)}</div>` +
    `<div class="idr"><span>${(ms / 1000).toFixed(2)} km/s</span><span>${Math.round(ms * 3.6).toLocaleString()} km/h</span><span>T-${eta.toFixed(1)}s</span></div>`;
  idLast = t;
}

// Telemetry follows one launched threat; the player can cycle through the others.
const MODES = ['Quantum', 'Compare', 'Data only'];
let telMode = 0;
let siteNote = '', siteHtml = '';
function siteBoard() { // live margins for the tracked threat, as if launched at the firing point
  const t = S.tracked, T = t ? t.T : 12;
  const ev = t ? FX.evalSites(t.obj, Math.max(t.k, FIRE_AT), T) : FX.sites.map((s, i) => ({ i, name: s.name, ammo: s.ammo, margin: null }));
  const best = t ? ev.filter(e => e.ammo > 0).sort((a, b) => b.margin - a.margin)[0] : null;
  FX.setBest(best && best.margin >= 0 ? best.i : -1);
  const html = ev.map(e => `<tr class="${best && e.i === best.i ? 'best' : ''}"><td>${e.name}</td><td>${'●'.repeat(e.ammo) || '–'}</td><td>${e.margin === null ? '' : e.ammo === 0 ? 'empty' : e.margin < 0 ? 'out of range' : '+' + e.margin.toFixed(1) + ' s'}</td></tr>`).join('');
  if (html !== siteHtml) { siteHtml = html; $('siteRows').innerHTML = html; }
  $('siteNote').textContent = siteNote;
}
function trackTelemetry() {
  siteBoard();
  const active = S.live.filter(t => !t.done && t.k > 0.02);
  if (!S.tracked || S.tracked.done || S.tracked.k < 0) S.tracked = active[0] || null;
  $('telNote').textContent = TEL.draw(S.tracked, MODES[telMode]);
}
$('telPhys').onclick = () => { telMode = (telMode + 1) % 3; $('telPhys').textContent = 'Model: ' + MODES[telMode]; };
$('telNext').onclick = () => {
  const active = S.live.filter(t => !t.done && t.k > 0.02);
  if (active.length) S.tracked = active[(active.indexOf(S.tracked) + 1) % active.length];
};
function spark(h) {
  const c = $('spark').getContext('2d');
  c.clearRect(0, 0, 110, 32);
  if (!h.length) return;
  const max = Math.max(...h);
  c.strokeStyle = '#7dff8a'; c.lineWidth = 2; c.beginPath();
  h.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](i / Math.max(1, h.length - 1) * 108 + 1, 30 - 28 * v / max));
  c.stroke();
  $('sparkLbl').textContent = `cost ${h[h.length - 1].toFixed(2)}`;
}
$('depth').oninput = () => { $('dv').textContent = depth(); shields[2].querySelector('small').textContent = costOf('vqc'); };

// High stakes: one failed stage ends the run.
function endRound() {
  const passed = S.cities > 0 && S.waveRight >= need();
  const over = !passed || S.wave === TOTAL;
  S.phase = 'result';
  FX.clear();
  UI.training(S.f, S.test); // reveal the truth
  S.history.push({ wave: S.wave, pattern: S.pattern, shield: S.shield, right: S.waveRight, total: STAGES.N, passed, depth: depth() });
  TEL.draw(null, MODES[telMode]); $('telNote').textContent = ''; S.tracked = null; siteBoard();
  UI.banner(passed ? (over ? 'EARTH SAVED!' : S.wave === TOTAL - 1 ? 'STAGE CLEAR! BOSS NEXT' : 'STAGE CLEAR!') : 'RUN OVER');
  header();
  const intended = STAGES.PATTERNS[S.pattern].best;
  const advice = !passed ? '' : S.shield === intended ? ' Smart buy.' : ` A cheaper shield (${NAMES[intended]}) was enough.`;
  $('msg').textContent = `${STAGES.PATTERNS[S.pattern].name}: ${S.waveRight}/${STAGES.N}. ` +
    (!passed ? TEXT.fail : over ? TEXT.win : 'Cleared.' + advice) + (over ? ` Final score ${S.score}. Best ${best(S.score)}.` : '');
  $('next').disabled = false;
  $('next').textContent = over ? 'Play again' : 'Next stage';
  $('lift').disabled = S.pattern !== 'rings';
  if (over) { // hold the buttons until the debrief opens, so it cannot be skipped by accident
    const wasLift = $('lift').disabled;
    $('next').disabled = $('lift').disabled = true;
    setTimeout(() => {
      Debrief.open(S.history, S.score);
      $('next').disabled = false;
      $('lift').disabled = wasLift;
    }, 2500);
  }
}

$('debriefBtn').onclick = () => Debrief.open(S.history, S.score);
shields.forEach(b => b.onclick = () => trainShield(b.dataset.m));
$('next').onclick = () => {
  if ($('next').textContent === 'Play again') return reset();
  startWave();
};
$('lift').onclick = () => {
  const back = S.phase, msg = $('msg').textContent;
  S.phase = 'lift';
  const buttons = [...document.querySelectorAll('#shields button, #next, #lift')];
  const was = buttons.map(b => b.disabled);
  buttons.forEach(b => b.disabled = true);
  $('msg').textContent = TEXT.lift;
  let n = 0;
  (function tick() {
    UI.lift(S.train, Math.min(1, ++n / 50));
    if (n < 50) return setTimeout(tick, 30);
    setTimeout(() => {
      S.phase = back; $('msg').textContent = msg;
      UI.training(S.f, S.test);
      buttons.forEach((b, i) => b.disabled = was[i]);
    }, 3500);
  })();
};

// Sky view (Commander's Eye): whole globe, drag to orbit, wheel to zoom. Press V.
function toggleSky() {
  if (document.body.classList.contains('on-title')) return;
  const on = FX.view !== 'sky';
  FX.setView(on ? 'sky' : 'play');
  $('skyBtn').textContent = on ? 'Back to India' : 'Sky view';
  $('skyBtn').setAttribute('aria-pressed', on);
  if (on) UI.pop('DRAG TO ORBIT', '#38e1ff');
}
$('skyBtn').onclick = toggleSky;
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
  if (e.key.toLowerCase() === 'v') toggleSky();
});

// Title screen: the globe turns behind it; Play starts stage 1.
function startFromTitle() {
  if (!document.body.classList.contains('on-title')) return;
  document.body.classList.remove('on-title');
  FX.setView('play');
  UI.play('click', 0.3);
  if (!$('next').disabled && $('next').textContent === 'Start') $('next').click();
}
$('tsPlay').onclick = startFromTitle;
$('tsHow').onclick = () => { const box = $('tsHowBox'); box.hidden = !box.hidden; $('tsHow').setAttribute('aria-expanded', !box.hidden); };
addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') startFromTitle(); });
$('tsBest').textContent = best() ? `Best score ${best()}` : '';
document.body.classList.add('on-title');
FX.setView('title', true);

reset();
let last = performance.now();
(function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000 || 0));
  last = now || last;
  update(dt);
  FX.render(dt);
  requestAnimationFrame(loop);
})(last);
