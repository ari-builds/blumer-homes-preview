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
    result += '.nc-menu__inner children:\n';
    for (const child of inner.children) {
      result += `  ${child.tagName}.${child.className}\n`;
    }

    result += '\n.nc-menu__groups children:\n';
    if (groups) {
      for (const child of groups.children) {
        result += `  ${child.tagName}.${child.className}`;
        if (child.tagName === 'DIV' && child.classList.contains('nc-menu__group')) {
          const h4 = child.querySelector('h4');
          const links = child.querySelectorAll('a');
          result += ` (label: "${h4?.textContent}", links: ${links.length})`;
        }
        result += '\n';
      }
    }

    result += `\nCTA: ${cta ? 'found' : 'not found'}`;
    if (cta) {
      const btn = cta.querySelector('.nc-menu__cta-btn');
      result += ` - "${btn?.textContent}"`;
    }

    result += `\nNote: ${note ? 'found' : 'not found'}`;

    // Computed styles
    result += '\n\nComputed styles:';
    if (groups) {
      const gs = window.getComputedStyle(groups);
      result += `\n  .nc-menu__groups: display=${gs.display}, height=${gs.height}, gridTemplateRows=${gs.gridTemplateRows}`;
    }
    if (cta) {
      const cs = window.getComputedStyle(cta);
      result += `\n  .nc-menu__cta: display=${cs.display}, marginTop=${cs.marginTop}`;
    }

    return result;
  });

  console.log(structure);
  await browser.close();
}

checkStructure().catch(console.error);