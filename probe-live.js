// Live site fingerprint
const { webkit, chromium } = require('playwright');

(async () => {
  const url = 'https://ari-builds.github.io/blumer-homes-preview/';
  for (const bt of [webkit, chromium]) {
    const name = bt === webkit ? 'webkit' : 'chromium';
    const browser = await bt.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: name === 'webkit' ? 390 : 1440, height: name === 'webkit' ? 844 : 900 },
      reducedMotion: 'no-preference',
    });
    const page = await context.newPage();
    page.on('console', m => console.log(`[${name} console]`, m.type(), m.text()));
    await page.goto(url, { waitUntil: 'networkidle' });

    const fp = await page.evaluate(() => {
      const rs = window.RevealSystem || {};
      return {
        hasEnterExit: 'enterObserver' in rs && 'exitObserver' in rs,
        hasOldObserver: 'observer' in rs,
        hasRevealSystem: 'reveal' in rs,
        jsReveal: document.documentElement.classList.contains('js-reveal'),
        scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
        // Check what reveal.js exports
        revealKeys: Object.keys(window.RevealSystem || {}),
      };
    });
    console.log(`\n${name} fingerprint:`, JSON.stringify(fp));
    await browser.close();
  }
})().catch(e => { console.error('FAILED:', e); process.exit(1); });
