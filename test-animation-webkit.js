const { webkit } = require('playwright');
const fs = require('fs');
const path = require('path');

const VIEWPORTS = [
  { name: 'iphone13-390', width: 390, height: 844 }, // iPhone 13/14/15/16
  { name: 'desktop-1440', width: 1440, height: 900 },
];

const SCROLL_STEPS = 15; // More steps for smoother testing

async function testViewport(browser, vp) {
  console.log(`\n=== Testing ${vp.name} (${vp.width}x${vp.height}) ===`);
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    reducedMotion: 'no-preference',
    userAgent: vp.name.startsWith('iphone')
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : undefined,
  });
  const page = await context.newPage();
  const errors = [];

  // Capture console errors
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(`[${vp.name}] Console error: ${msg.text()}`);
    }
  });
  page.on('pageerror', err => {
    errors.push(`[${vp.name}] Page error: ${err.message}`);
  });

  const serverUrl = 'http://localhost:8080';
  await page.goto(serverUrl, { waitUntil: 'networkidle' });

  // Find the build section
  const buildSection = await page.$('.build');
  if (!buildSection) {
    errors.push(`[${vp.name}] Build section not found`);
    await context.close();
    return errors;
  }

  // Get initial state
  const initialSteps = await page.$$('#steps li');
  const initialBar = await page.$('#bar');
  const initialPaths = await page.$$('#house .ln');

  console.log(`  Initial steps: ${initialSteps.length}`);
  console.log(`  Initial bar width: ${await initialBar.evaluate(el => el.style.width)}`);

  // Check initial stroke-dashoffset for paths
  for (let i = 0; i < initialPaths.length; i++) {
    const offset = await initialPaths[i].evaluate(el => el.style.strokeDashoffset);
    console.log(`  Path ${i} initial dashoffset: ${offset}`);
  }

  // Get section position for scroll calculation
  const sectionBox = await buildSection.boundingBox();
  const scrollInfo = await page.evaluate(({ sectionBox, vpHeight }) => {
    const startY = sectionBox.y - vpHeight;
    const endY = sectionBox.y + sectionBox.height;
    const totalScroll = endY - startY;
    return { startY, endY, totalScroll };
  }, { sectionBox, vpHeight: vp.height });

  console.log(`  Scroll range: ${scrollInfo.startY} to ${scrollInfo.endY} (${scrollInfo.totalScroll}px)`);

  // Create before screenshots directory
  const beforeDir = path.join(__dirname, 'work/steve5/before');
  fs.mkdirSync(beforeDir, { recursive: true });

  // Take screenshot at start (scrolled to top)
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(beforeDir, `${vp.name}-01-start.png`), fullPage: true });

  // Scroll step by step through the section
  for (let step = 1; step <= SCROLL_STEPS; step++) {
    const scrollY = scrollInfo.startY + (scrollInfo.totalScroll * step / SCROLL_STEPS);
    await page.evaluate(y => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(400); // Wait for scroll events to process

    // Check progress
    const barWidth = await initialBar.evaluate(el => el.style.width);
    const stepStates = await page.$$('#steps li');
    const onSteps = [];
    for (let i = 0; i < stepStates.length; i++) {
      const classes = await stepStates[i].evaluate(el => el.className);
      if (classes.includes('on')) onSteps.push(i + 1);
    }

    console.log(`  Step ${step}: bar=${barWidth}, steps on=[${onSteps.join(', ')}]`);

    // Screenshot at each step
    await page.screenshot({ path: path.join(beforeDir, `${vp.name}-${String(step+1).padStart(2,'0')}-scroll.png`), fullPage: true });
  }

  // Final state check
  const finalBarWidth = await initialBar.evaluate(el => el.style.width);
  const finalStepsOn = [];
  for (let i = 0; i < initialSteps.length; i++) {
    const classes = await initialSteps[i].evaluate(el => el.className);
    if (classes.includes('on')) finalStepsOn.push(i + 1);
  }
  const finalPathOffsets = [];
  for (let i = 0; i < initialPaths.length; i++) {
    const offset = await initialPaths[i].evaluate(el => el.style.strokeDashoffset);
    finalPathOffsets.push(offset);
  }

  console.log(`  Final: bar=${finalBarWidth}, steps on=[${finalStepsOn.join(', ')}]`);
  console.log(`  Final path offsets: ${finalPathOffsets.join(', ')}`);

  // Check if animation completed properly
  if (finalBarWidth === '100%' || finalBarWidth === '100') {
    console.log(`  ✓ Progress bar filled completely`);
  } else {
    errors.push(`[${vp.name}] Progress bar not filled: ${finalBarWidth}`);
  }

  if (finalStepsOn.length === 5) {
    console.log(`  ✓ All 5 steps lit up`);
  } else {
    errors.push(`[${vp.name}] Not all steps lit: only ${finalStepsOn.length}/5`);
  }

  const allPathsDrawn = finalPathOffsets.every(o => o === '0' || o === '0px' || parseFloat(o) < 1);
  if (allPathsDrawn) {
    console.log(`  ✓ All house paths drawn`);
  } else {
    errors.push(`[${vp.name}] House not fully drawn: ${finalPathOffsets.join(', ')}`);
  }

  // Final screenshot
  await page.screenshot({ path: path.join(beforeDir, `${vp.name}-final.png`), fullPage: true });

  await context.close();
  return errors;
}

async function testReducedMotion(browser) {
  console.log(`\n=== Testing reduced motion ===`);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();
  const errors = [];

  const serverUrl = 'http://localhost:8080';
  await page.goto(serverUrl, { waitUntil: 'networkidle' });

  const beforeDir = path.join(__dirname, 'work/steve5/before');
  fs.mkdirSync(beforeDir, { recursive: true });
  await page.screenshot({ path: path.join(beforeDir, 'reduced-motion.png'), fullPage: true });

  const rmSteps = await page.$$('#steps li');
  let rmAllVisible = true;
  for (const step of rmSteps) {
    const opacity = await step.evaluate(el => getComputedStyle(el).opacity);
    if (parseFloat(opacity) < 1) rmAllVisible = false;
  }
  if (rmAllVisible) console.log('  ✓ Reduced motion: all steps visible');
  else errors.push('Reduced motion: steps not fully visible');

  const rmBar = await page.$('#bar');
  const rmBarWidth = await rmBar.evaluate(el => el.style.width);
  const rmBarComputed = await rmBar.evaluate(el => getComputedStyle(el).width);
  if (rmBarWidth === '100%' || rmBarWidth === '100' || rmBarComputed !== '0px') console.log('  ✓ Reduced motion: bar filled');
  else errors.push(`Reduced motion: bar not filled: ${rmBarWidth} (computed: ${rmBarComputed})`);

  await context.close();
  return errors;
}

async function testNoJS(browser) {
  console.log(`\n=== Testing JS disabled ===`);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    javaScriptEnabled: false,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();
  const errors = [];

  const serverUrl = 'http://localhost:8080';
  await page.goto(serverUrl, { waitUntil: 'networkidle' });

  const beforeDir = path.join(__dirname, 'work/steve5/before');
  fs.mkdirSync(beforeDir, { recursive: true });
  await page.screenshot({ path: path.join(beforeDir, 'no-js.png'), fullPage: true });

  const nojsSteps = await page.$$('#steps li');
  let nojsAllVisible = true;
  for (const step of nojsSteps) {
    const opacity = await step.evaluate(el => getComputedStyle(el).opacity);
    if (parseFloat(opacity) < 1) nojsAllVisible = false;
  }
  if (nojsAllVisible) console.log('  ✓ No-JS: all steps visible');
  else errors.push('No-JS: steps not fully visible');

  const nojsBar = await page.$('#bar');
  const nojsBarWidth = await nojsBar.evaluate(el => el.style.width);
  const nojsBarComputed = await nojsBar.evaluate(el => getComputedStyle(el).width);
  if (nojsBarWidth === '100%' || nojsBarWidth === '100' || nojsBarComputed !== '0px') console.log('  ✓ No-JS: bar filled');
  else errors.push(`No-JS: bar not filled: ${nojsBarWidth} (computed: ${nojsBarComputed})`);

  await context.close();
  return errors;
}

async function testAnimation() {
  const beforeDir = path.join(__dirname, 'work/steve5/before');
  fs.mkdirSync(beforeDir, { recursive: true });

  const browser = await webkit.launch({ headless: true });
  let allErrors = [];

  for (const vp of VIEWPORTS) {
    const errors = await testViewport(browser, vp);
    allErrors = allErrors.concat(errors);
  }

  const rmErrors = await testReducedMotion(browser);
  allErrors = allErrors.concat(rmErrors);

  const nojsErrors = await testNoJS(browser);
  allErrors = allErrors.concat(nojsErrors);

  await browser.close();

  // Summary
  console.log('\n=== SUMMARY ===');
  if (allErrors.length === 0) {
    console.log('✓ All tests passed!');
  } else {
    console.log('✗ Errors found:');
    allErrors.forEach(e => console.log(`  - ${e}`));
  }

  return allErrors;
}

testAnimation().catch(console.error);
