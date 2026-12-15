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
    const cta = inner.querySelector('.nc-menu__cta');
    const note = inner.querySelector('.nc-menu__note');

    let result = '';
    result += '.nc-menu__inner computed styles:\n';
    const is = window.getComputedStyle(inner);
    result += `  display=${is.display}, flexDirection=${is.flexDirection}, height=${is.height}, overflowY=${is.overflowY}\n`;

    result += '\n.nc-menu__groups computed styles:\n';
    const gs = window.getComputedStyle(groups);
    result += `  display=${gs.display}, height=${gs.height}, minHeight=${gs.minHeight}, flex=${gs.flex}, flexGrow=${gs.flexGrow}, flexShrink=${gs.flexShrink}, flexBasis=${gs.flexBasis}\n`;
    result += `  gridTemplateRows=${gs.gridTemplateRows}\n`;

    result += '\n.nc-menu__cta computed styles:\n';
    const cs = window.getComputedStyle(cta);
    result += `  display=${cs.display}, marginTop=${cs.marginTop}, flexShrink=${cs.flexShrink}\n`;

    result += '\n.nc-menu__note computed styles:\n';
    const ns = window.getComputedStyle(note);
    result += `  display=${ns.display}, flexShrink=${ns.flexShrink}\n`;

    // Check actual positions
    const innerRect = inner.getBoundingClientRect();
    const groupsRect = groups.getBoundingClientRect();
    const ctaRect = cta.getBoundingClientRect();
    result += `\nPositions (viewport):\n`;
    result += `  inner: top=${innerRect.top}, height=${innerRect.height}\n`;
    result += `  groups: top=${groupsRect.top}, height=${groupsRect.height}, bottom=${groupsRect.bottom}\n`;
    result += `  cta: top=${ctaRect.top}, height=${ctaRect.height}\n`;

    return result;
  });

  console.log(structure);
  await browser.close();
}

checkStructure().catch(console.error);