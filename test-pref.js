const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

async function testPrefButton() {
  const serverUrl = 'http://localhost:8080';
  const screenshotDir = path.join(__dirname, 'test-screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const errors = [];

  for (const vp of VIEWPORTS) {
    console.log(`\n=== Testing pref button at ${vp.name} (${vp.width}x${vp.height}) ===`);
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      reducedMotion: 'no-preference',
    });
    const page = await context.newPage();

    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(`[${vp.name}] Console error: ${msg.text()}`);
      }
    });
    page.on('pageerror', err => {
      errors.push(`[${vp.name}] Page error: ${err.message}`);
    });

    await page.goto(serverUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000); // Wait for pref.js to initialize

    // Check if pref button exists
    const prefBtn = await page.$('.gpref');
    if (!prefBtn) {
      errors.push(`[${vp.name}] Pref button not found`);
      await context.close();
      continue;
    }

    // Check button position (should be bottom-left)
    const prefBox = await prefBtn.boundingBox();
    console.log(`  Pref button position: left=${prefBox.x}, bottom=${vp.height - prefBox.y - prefBox.height}, width=${prefBox.width}, height=${prefBox.height}`);

    // Verify it's on the left side
    if (prefBox.x > vp.width / 2) {
      errors.push(`[${vp.name}] Pref button not on left side: x=${prefBox.x}`);
    } else {
      console.log(`  ✓ Pref button on left side`);
    }

    // Verify it's near the bottom
    const distanceFromBottom = vp.height - (prefBox.y + prefBox.height);
    if (distanceFromBottom > 50) {
      errors.push(`[${vp.name}] Pref button not near bottom: ${distanceFromBottom}px from bottom`);
    } else {
      console.log(`  ✓ Pref button near bottom (${distanceFromBottom}px)`);
    }

    // Check button text content
    const buttonText = await prefBtn.textContent();
    console.log(`  Button text: "${buttonText.trim()}"`);

    // Check if it has the star
    const star = await prefBtn.$('.star');
    if (star) {
      console.log(`  ✓ Star icon present`);
    } else {
      errors.push(`[${vp.name}] Star icon missing`);
    }

    // Check if it has the note (desktop only)
    const note = await prefBtn.$('.note');
    if (note) {
      const noteText = await note.textContent();
      console.log(`  Note text: "${noteText.trim()}"`);
      if (vp.width >= 760) {
        if (!noteText.includes('stay on this site')) {
          errors.push(`[${vp.name}] Note text incorrect: ${noteText}`);
        } else {
          console.log(`  ✓ Note text correct`);
        }
      }
    }

    // Check chat button position (should be bottom-right)
    const chatBtn = await page.$('.cw-btn');
    if (chatBtn) {
      const chatBox = await chatBtn.boundingBox();
      console.log(`  Chat button position: right=${vp.width - chatBox.x - chatBox.width}, bottom=${vp.height - chatBox.y - chatBox.height}`);

      // Verify they don't overlap
      const prefRight = prefBox.x + prefBox.width;
      const chatLeft = chatBox.x;
      if (prefRight > chatLeft - 20) {
        errors.push(`[${vp.name}] Pref and chat buttons too close: prefRight=${prefRight}, chatLeft=${chatLeft}`);
      } else {
        console.log(`  ✓ Buttons don't overlap (gap: ${chatLeft - prefRight}px)`);
      }
    }

    // Check mobile text (should be shorter on mobile)
    if (vp.width < 760) {
      const smallText = await prefBtn.$('.t small');
      if (smallText) {
        const isHidden = await smallText.evaluate(el => getComputedStyle(el).display === 'none');
        if (isHidden) {
          console.log(`  ✓ Small text hidden on mobile`);
        } else {
          errors.push(`[${vp.name}] Small text should be hidden on mobile`);
        }
      }
    }

    // Screenshot
    await page.screenshot({ path: path.join(screenshotDir, `pref-${vp.name}.png`), fullPage: true });

    await context.close();
  }

  await browser.close();

  // Summary
  console.log('\n=== SUMMARY ===');
  if (errors.length === 0) {
    console.log('✓ All pref button tests passed!');
  } else {
    console.log('✗ Errors found:');
    errors.forEach(e => console.log(`  - ${e}`));
  }

  return errors;
}

testPrefButton().catch(console.error);
