const { webkit } = require('playwright');

async function checkStructure() {
  const browser = await webkit.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

  await page.goto('https://ari-builds.github.io/grand-ascension-preview/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1000);

  // Click burger
  const burger = await page.$('.nc-burger');
  await burger.click();
  await page.waitForTimeout(500);

  // Dump menu structure
  const structure = await page.evaluate(() => {
    const menu = document.querySelector('.nc-menu.open');
    if (!menu) return 'Menu not open';

    const inner = menu.querySelector('.nc-menu__inner');
    const groups = inner.querySelector('.nc-menu__groups');

    const gs = window.getComputedStyle(groups);
    let result = '.nc-menu__groups computed styles:\n';
    for (const prop of gs) {
      result += `  ${prop}: ${gs[prop]}\n`;
    }

    // Check parent
    const is = window.getComputedStyle(inner);
    result += '\n.nc-menu__inner computed styles:\n';
    for (const prop of is) {
      if (prop.includes('overflow') || prop.includes('height') || prop.includes('display') || prop.includes('position')) {
        result += `  ${prop}: ${is[prop]}\n`;
      }
    }

    return result;
  });

  console.log(structure);
  await browser.close();
}

checkStructure().catch(console.error);