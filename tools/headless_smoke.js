// Headless smoke test without internet: replaces Three.js with tools/three_stub.js (real vector maths, no drawing).
// Needs Playwright:  npm i playwright  (or point require() at an existing install).  Run: node tools/headless_smoke.js
// Checks: title screen -> Play, sky view toggle (V), stage 1, then the boss stage with auto-play and jink stats.
// It cannot check how anything LOOKS (globe, glider model, sky arcs); open index.html in a real browser for that.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, 'three_stub.js')) });
    return u.startsWith('file://') ? r.continue() : r.fulfill({ status: 200, body: '' });
  });
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(500);
  await page.click('#tsPlay', { force: true });
  await page.keyboard.press('v');
  console.log('view after V:', await page.evaluate(() => FX.view));
  await page.keyboard.press('v');
  // boss stage: jump to stage 7, buy Quantum, fast-forward with update()/FX.step()
  await page.evaluate(() => { Debrief.close(); reset(); S.wave = 6; $('next').click(); document.querySelector('#shields [data-m=vqc]').click(); });
  await page.waitForFunction(() => S.phase === 'defend', null, { timeout: 30000 });
  const r = await page.evaluate(() => {
    Debrief.close(); let shots = 0, kills = 0, n = 0; const o = FX.launch;
    FX.launch = function (...a) { const k = o.apply(this, a); shots++; kills += k ? 1 : 0; return k; };
    while (S.phase === 'defend' && n++ < 4000) { update(0.05); FX.step(0.05); }
    return { phase: S.phase, correct: S.waveRight, shots, kills, jinkMisses: shots - kills };
  });
  console.log('boss auto-play:', r, 'errors:', errors);
  await browser.close();
})();
