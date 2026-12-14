const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const PAGES = ['terms.html', 'privacy.html'];
const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

async function testPages() {
  const serverUrl = 'http://localhost:8080';
  const screenshotDir = path.join(__dirname, 'test-screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const errors = [];

  for (const pageName of PAGES) {
    for (const vp of VIEWPORTS) {
      console.log(`\n=== Testing ${pageName} at ${vp.name} (${vp.width}x${vp.height}) ===`);
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        reducedMotion: 'no-preference',
      });
      const page = await context.newPage();

      page.on('console', msg => {
        if (msg.type() === 'error') {
          errors.push(`[${pageName}@${vp.name}] Console error: ${msg.text()}`);
        }
      });
      page.on('pageerror', err => {
        errors.push(`[${pageName}@${vp.name}] Page error: ${err.message}`);
      });

      await page.goto(`${serverUrl}/${pageName}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);

      // Check for horizontal overflow
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      if (scrollWidth > clientWidth + 1) {
        errors.push(`[${pageName}@${vp.name}] Horizontal overflow: scrollWidth=${scrollWidth}, clientWidth=${clientWidth}`);
      } else {
        console.log(`  ✓ No horizontal overflow`);
      }

      // Check that main content is visible
      const mainContent = await page.$('section, main, .wrap');
      if (mainContent) {
        const visible = await mainContent.isVisible();
        if (visible) console.log(`  ✓ Main content visible`);
        else errors.push(`[${pageName}@${vp.name}] Main content not visible`);
      }

      // Check footer links
      const termsLink = await page.$('a[href="terms.html"]');
      const privacyLink = await page.$('a[href="privacy.html"]');
      if (termsLink && privacyLink) {
        console.log(`  ✓ Footer has terms/privacy links`);
      } else {
        errors.push(`[${pageName}@${vp.name}] Missing footer links`);
      }

      // Check pref button
      const prefBtn = await page.$('.gpref');
      if (prefBtn) {
        console.log(`  ✓ Pref button present`);
      } else {
        errors.push(`[${pageName}@${vp.name}] Pref button missing`);
      }

      // Check chat button
      const chatBtn = await page.$('.cw-btn');
      if (chatBtn) {
        console.log(`  ✓ Chat button present`);
      } else {
        errors.push(`[${pageName}@${vp.name}] Chat button missing`);
      }

      // Screenshot
      await page.screenshot({ path: path.join(screenshotDir, `${pageName.replace('.html','')}-${vp.name}.png`), fullPage: true });

      await context.close();
    }
  }

  await browser.close();

  // Summary
  console.log('\n=== SUMMARY ===');
  if (errors.length === 0) {
    console.log('✓ All new page tests passed!');
  } else {
    console.log('✗ Errors found:');
    errors.forEach(e => console.log(`  - ${e}`));
  }

  return errors;
}

testPages().catch(console.error);
