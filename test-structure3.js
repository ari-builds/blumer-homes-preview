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
    result += '.nc-menu__groups children:\n';
    if (groups) {
      for (let i = 0; i < groups.children.length; i++) {
        const child = groups.children[i];
        const rect = child.getBoundingClientRect();
        const style = window.getComputedStyle(child);
        result += `  [${i}] ${child.tagName}.${child.className}: top=${rect.top}, height=${rect.height}, display=${style.display}, position=${style.position}, float=${style.float}\n`;
        if (child.classList.contains('nc-menu__group')) {
          const h4 = child.querySelector('h4');
          const links = child.querySelectorAll('a');
          result += `      label: "${h4?.textContent}", links: ${links.length}\n`;
          for (let j = 0; j < Math.min(3, links.length); j++) {
            const link = links[j];
            const lrect = link.getBoundingClientRect();
            const lstyle = window.getComputedStyle(link);
            result += `      link ${j}: top=${lrect.top}, height=${lrect.height}, display=${lstyle.display}\n`;
          }
        }
      }
    }

    result += `\n.nc-menu__groups rect: top=${groups.getBoundingClientRect().top}, height=${groups.getBoundingClientRect().height}\n`;
    result += `.nc-menu__inner rect: top=${inner.getBoundingClientRect().top}, height=${inner.getBoundingClientRect().height}\n`;

    return result;
  });

  console.log(structure);
  await browser.close();
}

checkStructure().catch(console.error);