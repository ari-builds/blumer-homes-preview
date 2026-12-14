const { webkit } = require('playwright');

async function testDebug() {
  const browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();

  page.on('console', msg => console.log(`[CONSOLE ${msg.type()}] ${msg.text()}`));
  page.on('pageerror', err => console.log(`[PAGE ERROR] ${err.message}\n${err.stack}`));

  await page.goto('http://localhost:8080', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Check if paths exist and getTotalLength works
  const result = await page.evaluate(() => {
    const paths = [...document.querySelectorAll('#house .ln')];
    console.log(`Found ${paths.length} paths`);
    const results = [];
    paths.forEach((p, i) => {
      try {
        const L = p.getTotalLength();
        console.log(`Path ${i}: length=${L}`);
        p.style.strokeDasharray = L;
        p.style.strokeDashoffset = L;
        p.dataset.l = L;
        results.push({ index: i, length: L, dashoffset: p.style.strokeDashoffset });
      } catch (e) {
        console.log(`Path ${i} error: ${e.message}`);
        results.push({ index: i, error: e.message });
      }
    });
    return results;
  });

  console.log('Results:', JSON.stringify(result, null, 2));

  // Check animation state after scroll
  await page.evaluate(() => window.scrollTo(0, 2000));
  await page.waitForTimeout(500);

  const animState = await page.evaluate(() => {
    const paths = [...document.querySelectorAll('#house .ln')];
    const steps = [...document.querySelectorAll('#steps li')];
    const bar = document.getElementById('bar');
    return {
      paths: paths.map(p => p.style.strokeDashoffset),
      steps: steps.map(s => s.className),
      bar: bar.style.width,
      sectionClass: document.querySelector('.build')?.className
    };
  });

  console.log('Animation state:', JSON.stringify(animState, null, 2));

  await browser.close();
}

testDebug().catch(console.error);
