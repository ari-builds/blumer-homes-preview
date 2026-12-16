// Debug probe: check which reveal.js version the page runs and trace park/enter behavior
const { webkit } = require('playwright');

(async () => {
  const url = process.env.TEST_URL || 'http://localhost:8080/index.html';
  const browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  page.on('console', m => console.log('[console]', m.type(), m.text()));
  page.on('pageerror', e => console.log('[pageerror]', e.message));

  await page.goto(url, { waitUntil: 'networkidle' });

  // Version fingerprint: new code exposes enterObserver/exitObserver; old exposes observer
  const version = await page.evaluate(() => {
    const rs = window.RevealSystem || {};
    return {
      hasEnterExit: 'enterObserver' in rs && 'exitObserver' in rs,
      hasOldObserver: 'observer' in rs,
      jsReveal: document.documentElement.classList.contains('js-reveal'),
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    };
  });
  console.log('version fingerprint:', JSON.stringify(version));

  // Disable smooth scroll NOW (after goto) for deterministic jumps
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });

  const speedTarget = await page.$('.facts .reveal');
  if (!speedTarget) { console.log('no .facts .reveal found'); await browser.close(); return; }

  // Park below viewport
  await page.evaluate(el => {
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top - window.innerHeight - 10, behavior: 'instant' });
  }, speedTarget);
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(200);
    const st = await page.evaluate(el => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), isIn: el.classList.contains('is-in'), op: getComputedStyle(el).opacity, scrollY: Math.round(window.scrollY) };
    }, speedTarget);
    console.log(`parked t=${(i+1)*200}ms:`, JSON.stringify(st));
  }

  // Bring into viewport
  await page.evaluate(el => {
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.bottom - window.innerHeight / 2, behavior: 'instant' });
  }, speedTarget);
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(150);
    const st = await page.evaluate(el => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), isIn: el.classList.contains('is-in'), op: getComputedStyle(el).opacity, scrollY: Math.round(window.scrollY) };
    }, speedTarget);
    console.log(`enter t=${(i+1)*150}ms:`, JSON.stringify(st));
  }

  await browser.close();
})().catch(e => { console.error('PROBE FAILED:', e); process.exit(1); });
