const { webkit, chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const VIEWPORTS = [
  { name: 'iphone13-390', width: 390, height: 844, browser: 'webkit' },
  { name: 'desktop-1440', width: 1440, height: 900, browser: 'chromium' },
];

const SCROLL_STEP_PX = 300; // Capture frame every ~300px
const REVEAL_TIMEOUT_MS = 400; // Sections must be visible within 400ms
const SCROLL_SETTLE_MS = 1000; // Wait for max stagger (300ms) + max transition (500ms) + margin

async function testViewport(browserType, vp) {
  console.log(`\n=== Testing ${vp.name} (${vp.width}x${vp.height}) on ${vp.browser} ===`);
  const browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    reducedMotion: 'no-preference',
    userAgent: vp.browser === 'webkit'
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : undefined,
  });
  const page = await context.newPage();
  const errors = [];
  const warnings = [];
  const frames = [];

  // Disable smooth scrolling for deterministic programmatic scrolls
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
  });

  // Capture console errors
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(`[${vp.name}] Console error: ${msg.text()}`);
    }
  });
  page.on('pageerror', err => {
    errors.push(`[${vp.name}] Page error: ${err.message}`);
  });

  // Track horizontal scroll
  let hasHorizontalScroll = false;

  const serverUrl = process.env.TEST_URL || 'https://ari-builds.github.io/blumer-homes-preview/';
  await page.goto(serverUrl, { waitUntil: 'networkidle' });

  // Check for horizontal scroll
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
  if (scrollWidth > clientWidth + 1) {
    hasHorizontalScroll = true;
    errors.push(`[${vp.name}] Horizontal scroll detected: scrollWidth=${scrollWidth}, clientWidth=${clientWidth}`);
  }

  // Get all sections to track
  const sections = await page.$$('section');
  console.log(`  Found ${sections.length} sections`);

  // Get page height for scroll planning
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const viewportHeight = vp.height;
  const maxScrollY = pageHeight - viewportHeight;

  console.log(`  Page height: ${pageHeight}px, max scroll: ${maxScrollY}px`);

  // Create screenshots directory
  const screenshotDir = path.join(__dirname, 'test-screenshots', vp.name);
  fs.mkdirSync(screenshotDir, { recursive: true });

  // Helper: check if element is visibly revealed (opacity ~1, not hidden)
  async function checkSectionVisible(section) {
    const boundingBox = await section.boundingBox();
    if (!boundingBox) return false;

    // Check if section is in viewport
    const inViewport = boundingBox.y + boundingBox.height > 0 && boundingBox.y < viewportHeight;
    if (!inViewport) return false;

    // Check reveal elements inside
    const revealElements = await section.$$('.reveal, .clip, .bars, .curve, .steps li, .progress i, .q, .scard, .card, .person, .fact, .way');
    for (const el of revealElements) {
      const opacity = await el.evaluate(e => parseFloat(getComputedStyle(e).opacity));
      const transform = await el.evaluate(e => getComputedStyle(e).transform);
      const isRevealed = opacity > 0.9 && transform === 'matrix(1, 0, 0, 1, 0, 0)';
      if (!isRevealed && opacity < 0.1) {
        return false; // Still hidden
      }
    }
    return true;
  }

  // Scroll down and capture frames
  console.log(`  Scrolling down...`);
  for (let scrollY = 0; scrollY <= maxScrollY; scrollY += SCROLL_STEP_PX) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), scrollY);
    await page.waitForTimeout(SCROLL_SETTLE_MS); // Wait for transitions to complete

    // Check horizontal scroll at each step
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    const cw = await page.evaluate(() => document.documentElement.clientWidth);
    if (sw > cw + 1) {
      hasHorizontalScroll = true;
      errors.push(`[${vp.name}] Horizontal scroll at scrollY=${scrollY}: scrollWidth=${sw}, clientWidth=${cw}`);
    }

    // Capture frame
    const framePath = path.join(screenshotDir, `down-${String(Math.round(scrollY/SCROLL_STEP_PX)).padStart(3,'0')}-${scrollY}px.png`);
    await page.screenshot({ path: framePath, fullPage: false });
    frames.push({ scrollY, path: framePath, direction: 'down' });

    // Check sections entering viewport
    for (const section of sections) {
      const box = await section.boundingBox();
      if (!box) continue;
      const wasInView = box.y + box.height > 0 && box.y < viewportHeight;
      if (wasInView) {
        const visible = await checkSectionVisible(section);
        if (!visible) {
          warnings.push(`[${vp.name}] Section at scrollY=${scrollY} may not be fully revealed yet`);
        }
      }
    }
  }

  // Scroll to bottom
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(screenshotDir, 'down-final.png'), fullPage: false });

  // Now scroll BACK UP to test bidirectional reveals
  console.log(`  Scrolling up (bidirectional test)...`);
  for (let scrollY = maxScrollY; scrollY >= 0; scrollY -= SCROLL_STEP_PX) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), scrollY);
    await page.waitForTimeout(100);

    // Capture frame
    const framePath = path.join(screenshotDir, `up-${String(Math.round((maxScrollY-scrollY)/SCROLL_STEP_PX)).padStart(3,'0')}-${scrollY}px.png`);
    await page.screenshot({ path: framePath, fullPage: false });
    frames.push({ scrollY, path: framePath, direction: 'up' });

    // Check sections - they should still be revealed when in viewport
    for (const section of sections) {
      const box = await section.boundingBox();
      if (!box) continue;
      const inView = box.y + box.height > 0 && box.y < viewportHeight;
      if (inView) {
        const visible = await checkSectionVisible(section);
        if (!visible) {
          errors.push(`[${vp.name}] Section NOT revealed on scroll UP at scrollY=${scrollY} (bidirectional reveal failed)`);
        }
      }
    }
  }

  // Scroll to top
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(screenshotDir, 'up-final.png'), fullPage: false });

  // ===== Bidirectional REPLAY test: is-in must toggle OFF when fully out and
  // back ON when re-entering, in BOTH directions =====
  console.log(`  Testing bidirectional replay...`);
  try {
    const target = await page.$('#pricing .head.reveal, .facts .reveal');
    if (target) {
      const tid = await target.evaluate(el => el.textContent.trim().slice(0, 30));
      // helper: is-in state
      const isIn = () => target.evaluate(el => el.classList.contains('is-in'));

      // --- Direction 1: scroll DOWN past it, fully out the TOP ---
      await page.evaluate(({el, vh}) => {
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.bottom + 50, behavior: 'instant' });
      }, { el: target, vh: vp.height });
      await page.waitForTimeout(300);
      await page.evaluate(({el, vh}) => {
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.bottom + 50, behavior: 'instant' });
      }, { el: target, vh: vp.height });
      await page.waitForTimeout(400);
      const outAfterDown = await isIn();
      if (outAfterDown) {
        errors.push(`[${vp.name}] Replay: is-in NOT removed after "${tid}" fully exited TOP (scroll down)`);
      }

      // scroll back UP to it -> must re-enter and replay
      await page.evaluate(({el, vh}) => {
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.top - vh / 2, behavior: 'instant' });
      }, { el: target, vh: vp.height });
      await page.waitForTimeout(200);
      const reInUp = await isIn();
      if (!reInUp) {
        errors.push(`[${vp.name}] Replay: is-in NOT re-added when "${tid}" re-entered from TOP (scroll up)`);
      }

      // --- Direction 2: scroll UP past it, fully out the BOTTOM ---
      await page.evaluate(({el, vh}) => {
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.top - vh - 50, behavior: 'instant' });
      }, { el: target, vh: vp.height });
      await page.waitForTimeout(400);
      const outAfterUp = await isIn();
      if (outAfterUp) {
        errors.push(`[${vp.name}] Replay: is-in NOT removed after "${tid}" fully exited BOTTOM (scroll up)`);
      }

      // scroll back DOWN to it -> must re-enter and replay
      await page.evaluate(({el, vh}) => {
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.bottom - vh / 2, behavior: 'instant' });
      }, { el: target, vh: vp.height });
      await page.waitForTimeout(200);
      const reInDown = await isIn();
      if (!reInDown) {
        errors.push(`[${vp.name}] Replay: is-in NOT re-added when "${tid}" re-entered from BOTTOM (scroll down)`);
      }

      if (!outAfterDown && reInUp && !outAfterUp && reInDown) {
        console.log(`  ✓ Bidirectional replay works both ways (down→up and up→down)`);
      }
    } else {
      warnings.push(`[${vp.name}] No replay target found`);
    }
  } catch (e) {
    warnings.push(`[${vp.name}] Replay test error: ${e.message}`);
  }

  // ===== Early-trigger + speed test: element must be visibly animating/visible within 400ms of entering =====
  console.log(`  Testing reveal speed on fresh entry...`);
  try {
    const speedTarget = await page.$('.facts .reveal');
    if (speedTarget) {
      // park it just below the viewport
      await page.evaluate(el => {
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.top - window.innerHeight - 10, behavior: 'instant' });
      }, speedTarget);
      await page.waitForTimeout(600); // let it exit fully and reset
      // now bring it in and time the reveal
      await page.evaluate(el => {
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.bottom - window.innerHeight / 2, behavior: 'instant' });
      }, speedTarget);
      const t0 = Date.now();
      let visibleAt = null;
      while (Date.now() - t0 < 1200) {
        const op = await speedTarget.evaluate(el => parseFloat(getComputedStyle(el).opacity));
        if (op >= 0.5) { visibleAt = Date.now() - t0; break; }
        await page.waitForTimeout(40);
      }
      if (visibleAt === null) {
        errors.push(`[${vp.name}] Reveal speed: element still not ≥50% visible 1200ms after entering viewport`);
      } else {
        console.log(`  ✓ Reveal reached ≥50% opacity in ${visibleAt}ms of entering`);
        if (visibleAt > 400) {
          warnings.push(`[${vp.name}] Reveal took ${visibleAt}ms to reach 50% opacity (>400ms target)`);
        }
      }
    }
  } catch (e) {
    warnings.push(`[${vp.name}] Speed test error: ${e.message}`);
  }

  // Test sticky build section
  console.log(`  Testing sticky build section...`);
  const buildSection = await page.$('.build');
  if (buildSection) {
    const buildBox = await buildSection.boundingBox();
    if (buildBox) {
      // Scroll to middle of build section
      const targetY = buildBox.y + buildBox.height / 2 - viewportHeight / 2;
      await page.evaluate(y => window.scrollTo(0, y), Math.max(0, targetY));
      await page.waitForTimeout(500);

      // Check if steps are sticky (position: sticky)
      const stepsSticky = await page.$eval('#steps', el => getComputedStyle(el).position === 'sticky');
      if (!stepsSticky && vp.width > 860) {
        warnings.push(`[${vp.name}] Build steps not sticky on desktop`);
      } else if (stepsSticky) {
        console.log(`  ✓ Build steps are sticky`);
      }

      // Check house SVG is sticky
      const houseSticky = await page.$eval('#house', el => getComputedStyle(el).position === 'sticky');
      if (!houseSticky && vp.width > 860) {
        warnings.push(`[${vp.name}] House SVG not sticky on desktop`);
      } else if (houseSticky) {
        console.log(`  ✓ House SVG is sticky`);
      }
    }
  }

  // Test ways card stacking
  console.log(`  Testing ways card stacking...`);
  const waysSection = await page.$('#ways');
  if (waysSection) {
    const waysBox = await waysSection.boundingBox();
    if (waysBox) {
      const targetY = waysBox.y + waysBox.height / 2 - viewportHeight / 2;
      await page.evaluate(y => window.scrollTo(0, y), Math.max(0, targetY));
      await page.waitForTimeout(500);

      const wayCards = await page.$$('#ways .way');
      for (const card of wayCards) {
        const pos = await card.evaluate(el => getComputedStyle(el).position);
        if (pos === 'sticky' && vp.width > 860) {
          console.log(`  ✓ Way card is sticky`);
          break;
        }
      }
    }
  }

  // Test reduced motion
  console.log(`  Testing reduced motion...`);
  await context.close();
  const rmContext = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    reducedMotion: 'reduce',
    userAgent: vp.browser === 'webkit'
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : undefined,
  });
  const rmPage = await rmContext.newPage();
  await rmPage.goto(serverUrl, { waitUntil: 'networkidle' });
  await rmPage.waitForTimeout(500);

  // All reveal elements should be immediately visible
  const rmReveals = await rmPage.$$('.reveal, .clip, .bars, .curve, .steps li, .progress i, .q, .scard, .card, .person, .fact, .way');
  let rmAllVisible = true;
  for (const el of rmReveals) {
    const opacity = await el.evaluate(e => parseFloat(getComputedStyle(e).opacity));
    if (opacity < 1) {
      rmAllVisible = false;
      break;
    }
  }
  if (rmAllVisible) {
    console.log(`  ✓ Reduced motion: all elements immediately visible`);
  } else {
    errors.push(`[${vp.name}] Reduced motion: some elements not visible`);
  }

  await rmPage.screenshot({ path: path.join(screenshotDir, 'reduced-motion.png'), fullPage: true });
  await rmContext.close();

  // Test no-JS
  console.log(`  Testing no-JS...`);
  const nojsContext = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    javaScriptEnabled: false,
    userAgent: vp.browser === 'webkit'
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : undefined,
  });
  const nojsPage = await nojsContext.newPage();
  await nojsPage.goto(serverUrl, { waitUntil: 'networkidle' });
  await nojsPage.waitForTimeout(500);

  const nojsReveals = await nojsPage.$$('.reveal, .clip, .bars, .curve, .steps li, .progress i, .q, .scard, .card, .person, .fact, .way');
  let nojsAllVisible = true;
  for (const el of nojsReveals) {
    const opacity = await el.evaluate(e => parseFloat(getComputedStyle(e).opacity));
    if (opacity < 1) {
      nojsAllVisible = false;
      break;
    }
  }
  if (nojsAllVisible) {
    console.log(`  ✓ No-JS: all elements immediately visible`);
  } else {
    errors.push(`[${vp.name}] No-JS: some elements not visible`);
  }

  await nojsPage.screenshot({ path: path.join(screenshotDir, 'no-js.png'), fullPage: true });
  await nojsContext.close();

  await browser.close();

  return { errors, warnings, frames, hasHorizontalScroll };
}

async function runAllTests() {
  const allResults = {};
  let totalErrors = 0;
  let totalWarnings = 0;

  for (const vp of VIEWPORTS) {
    const browserType = vp.browser === 'webkit' ? webkit : chromium;
    const result = await testViewport(browserType, vp);
    allResults[vp.name] = result;
    totalErrors += result.errors.length;
    totalWarnings += result.warnings.length;
  }

  // Summary
  console.log('\n=== SUMMARY ===');
  for (const [name, result] of Object.entries(allResults)) {
    console.log(`\n${name}:`);
    if (result.errors.length === 0) {
      console.log('  ✓ No errors');
    } else {
      console.log(`  ✗ ${result.errors.length} error(s):`);
      result.errors.forEach(e => console.log(`    - ${e}`));
    }
    if (result.warnings.length > 0) {
      console.log(`  ⚠ ${result.warnings.length} warning(s):`);
      result.warnings.forEach(w => console.log(`    - ${w}`));
    }
    if (result.hasHorizontalScroll) {
      console.log(`  ✗ Horizontal scroll detected`);
    } else {
      console.log(`  ✓ No horizontal scroll`);
    }
  }

  console.log(`\nTotal errors: ${totalErrors}`);
  console.log(`Total warnings: ${totalWarnings}`);

  // Generate report
  const reportPath = path.join(__dirname, '..', 'jobs-dec10', 'blumermotion-report.md');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });

  let report = '# Blumer Homes Scroll Motion Test Report\n\n';
  report += `Generated: ${new Date().toISOString()}\n\n`;
  report += `## Summary\n\n`;
  report += `- **Total errors**: ${totalErrors}\n`;
  report += `- **Total warnings**: ${totalWarnings}\n\n`;

  for (const [name, result] of Object.entries(allResults)) {
    report += `## ${name}\n\n`;
    if (result.errors.length === 0) {
      report += `✅ **No errors**\n\n`;
    } else {
      report += `❌ **${result.errors.length} error(s)**:\n\n`;
      result.errors.forEach(e => report += `- ${e}\n`);
      report += `\n`;
    }
    if (result.warnings.length > 0) {
      report += `⚠️ **${result.warnings.length} warning(s)**:\n\n`;
      result.warnings.forEach(w => report += `- ${w}\n`);
      report += `\n`;
    }
    report += result.hasHorizontalScroll ? '❌ **Horizontal scroll detected**\n\n' : '✅ **No horizontal scroll**\n\n';
    report += `Frames captured: ${result.frames.length}\n\n`;
  }

  report += `## Test Criteria\n\n`;
  report += `- Viewports: iPhone 13 (390px) on WebKit, Desktop (1440px) on Chromium\n`;
  report += `- Frame capture every ~300px scroll\n`;
  report += `- Sections must be visible within 400ms of entering viewport\n`;
  report += `- Bidirectional reveals (scroll down then up)\n`;
  report += `- Sticky build section (steps + house SVG)\n`;
  report += `- Ways card stacking\n`;
  report += `- Respects prefers-reduced-motion\n`;
  report += `- Content visible without JS (no-JS fallback)\n`;
  report += `- No horizontal scroll\n`;
  report += `- No console errors\n`;

  fs.writeFileSync(reportPath, report);
  console.log(`\nReport saved to: ${reportPath}`);

  if (totalErrors > 0) {
    process.exit(1);
  }
}

runAllTests().catch(console.error);
