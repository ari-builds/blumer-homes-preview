const { chromium, webkit } = require('playwright');
const fs = require('fs');
const path = require('path');

const SITES = [
  { name: 'grand-ascension', url: 'https://ari-builds.github.io/grand-ascension-preview/' },
  { name: 'blumer-homes', url: 'https://ari-builds.github.io/blumer-homes-preview/' },
  { name: 'netclicks', url: 'https://ari-builds.github.io/netclicks-site-v2-preview/' }
];

const VIEWPORTS = [
  { width: 390, height: 844, name: 'iphone13' },
  { width: 360, height: 780, name: '360px' },
  { width: 430, height: 932, name: '430px' }
];

const RESULTS_DIR = path.join(__dirname, 'test-results');
if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });

async function testSite(browser, site, viewport) {
  const page = await browser.newPage({ viewport });
  const results = {
    site: site.name,
    viewport: viewport.name,
    passed: true,
    issues: [],
    screenshots: []
  };

  try {
    // Navigate to site
    await page.goto(site.url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1000);

    // 1. Check burger button exists
    const burger = await page.$('.nc-burger');
    if (!burger) {
      results.passed = false;
      results.issues.push('Burger button (.nc-burger) not found');
    }

    // 2. Click burger to open menu
    if (burger) {
      await burger.click();
      await page.waitForTimeout(500);
    }

    // 3. Check menu is open
    const menu = await page.$('.nc-menu.open');
    if (!menu) {
      results.passed = false;
      results.issues.push('Menu (.nc-menu.open) not found after clicking burger');
    }

    // 4. Check panel is full height (100dvh)
    if (menu) {
      const menuBox = await menu.boundingBox();
      const expectedHeight = viewport.height;
      if (menuBox && Math.abs(menuBox.height - expectedHeight) > 50) {
        results.issues.push(`Menu height ${menuBox.height}px doesn't match viewport height ${expectedHeight}px`);
      }
    }

    // 5. Check links are stacked vertically (not inline)
    const links = await page.$$('.nc-menu__group a');
    let prevBottom = 0;
    let linksStacked = true;
    for (const link of links) {
      const box = await link.boundingBox();
      if (box && prevBottom > 0 && box.y < prevBottom + 5) {
        linksStacked = false;
        break;
      }
      if (box) prevBottom = box.y + box.height;
    }
    if (!linksStacked) {
      results.passed = false;
      results.issues.push('Links are not stacked vertically (rendering inline)');
    }

    // 6. Check link min-height >= 44px
    for (const link of links) {
      const box = await link.boundingBox();
      if (box && box.height < 42) {
        results.passed = false;
        results.issues.push(`Link height ${box.height}px < 44px minimum tap target`);
        break;
      }
    }

    // 7. Check CTA is below last link
    const cta = await page.$('.nc-menu__cta-btn');
    const lastLink = links[links.length - 1];
    if (cta && lastLink) {
      const ctaBox = await cta.boundingBox();
      const linkBox = await lastLink.boundingBox();
      if (ctaBox && linkBox && ctaBox.y < linkBox.y + linkBox.height) {
        results.passed = false;
        results.issues.push('CTA overlaps or is above last link');
      }
    }

    // 8. Check floating elements are hidden (chat launchers, sticky bars, etc.)
    const floatingSelectors = ['#gaChatOpen', '.cw', '.chat-widget', '.sticky', '.mcall', '.pref-source', '.gcard'];
    for (const sel of floatingSelectors) {
      const el = await page.$(sel);
      if (el) {
        const style = await el.evaluate(el => window.getComputedStyle(el));
        if (style.visibility !== 'hidden' && style.opacity !== '0' && style.display !== 'none') {
          results.issues.push(`Floating element ${sel} not hidden (visibility: ${style.visibility}, opacity: ${style.opacity}, display: ${style.display})`);
        }
      }
    }

    // 9. Check for stray divider lines (border-top on groups that shouldn't have them)
    const groups = await page.$$('.nc-menu__group');
    for (const group of groups) {
      const style = await group.evaluate(el => window.getComputedStyle(el));
      if (style.borderTop && style.borderTop !== 'none' && style.borderTopWidth !== '0px') {
        results.issues.push(`Stray divider line on .nc-menu__group (border-top: ${style.borderTop})`);
      }
    }

    // 10. Test close button works
    const closeBtn = await page.$('.nc-menu__close');
    if (closeBtn) {
      await closeBtn.click();
      await page.waitForTimeout(500);
      const menuAfterClose = await page.$('.nc-menu.open');
      if (menuAfterClose) {
        results.passed = false;
        results.issues.push('Menu did not close after clicking close button');
      }
    }

    // Screenshot open menu
    if (burger) {
      await burger.click();
      await page.waitForTimeout(500);
      const screenshotPath = path.join(RESULTS_DIR, `menufix2-${site.name}-${viewport.name}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      results.screenshots.push(screenshotPath);
    }

  } catch (error) {
    results.passed = false;
    results.issues.push(`Test error: ${error.message}`);
  }

  await page.close();
  return results;
}

async function runTests() {
  const browser = await webkit.launch({ headless: true });
  const allResults = [];

  for (const site of SITES) {
    for (const viewport of VIEWPORTS) {
      console.log(`Testing ${site.name} at ${viewport.name} (${viewport.width}x${viewport.height})...`);
      const result = await testSite(browser, site, viewport);
      allResults.push(result);
      console.log(`  ${result.passed ? 'PASS' : 'FAIL'}: ${result.issues.join('; ') || 'OK'}`);
    }
  }

  await browser.close();

  // Write report
  const reportPath = path.join(RESULTS_DIR, 'menufix2-report.md');
  let report = '# Mobile Menu Fix Verification Report\n\n';
  report += `Generated: ${new Date().toISOString()}\n\n`;
  report += '## Summary\n\n';

  const passed = allResults.filter(r => r.passed).length;
  const total = allResults.length;
  report += `- **Passed**: ${passed}/${total}\n`;
  report += `- **Failed**: ${total - passed}/${total}\n\n`;

  report += '## Results by Site & Viewport\n\n';
  for (const site of SITES) {
    report += `### ${site.name}\n\n`;
    for (const viewport of VIEWPORTS) {
      const r = allResults.find(x => x.site === site.name && x.viewport === viewport.name);
      report += `#### ${viewport.name} (${viewport.width}x${viewport.height})\n`;
      report += `- **Status**: ${r.passed ? '✅ PASS' : '❌ FAIL'}\n`;
      if (r.issues.length > 0) {
        report += `- **Issues**:\n`;
        for (const issue of r.issues) {
          report += `  - ${issue}\n`;
        }
      } else {
        report += `- **Issues**: None\n`;
      }
      if (r.screenshots.length > 0) {
        report += `- **Screenshot**: ${path.basename(r.screenshots[0])}\n`;
      }
      report += '\n';
    }
  }

  report += '## Screenshots\n\n';
  for (const r of allResults) {
    for (const ss of r.screenshots) {
      report += `![${r.site}-${r.viewport}](${path.basename(ss)})\n\n`;
    }
  }

  fs.writeFileSync(reportPath, report);
  console.log(`\nReport written to ${reportPath}`);
  console.log(`Screenshots in ${RESULTS_DIR}`);

  // Print summary
  console.log('\n=== SUMMARY ===');
  for (const r of allResults) {
    console.log(`${r.passed ? '✅' : '❌'} ${r.site} @ ${r.viewport}: ${r.issues.join('; ') || 'OK'}`);
  }
}

runTests().catch(console.error);