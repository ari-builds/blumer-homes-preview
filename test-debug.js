const { webkit } = require('playwright');

const SITES = [
  { name: 'grand-ascension', url: 'https://ari-builds.github.io/grand-ascension-preview/' },
  { name: 'blumer-homes', url: 'https://ari-builds.github.io/blumer-homes-preview/' },
  { name: 'netclicks', url: 'https://ari-builds.github.io/netclicks-site-v2-preview/' }
];

async function debugSite(browser, site) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

  page.on('console', msg => console.log(`  [CONSOLE] ${msg.type()}: ${msg.text()}`));
  page.on('pageerror', err => console.log(`  [ERROR] ${err.message}`));

  try {
    console.log(`\n=== ${site.name} ===`);
    await page.goto(site.url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    // Check if burger exists
    const burger = await page.$('.nc-burger');
    console.log(`  Burger exists: ${!!burger}`);
    if (burger) {
      const burgerBox = await burger.boundingBox();
      console.log(`  Burger position:`, burgerBox);
      const burgerStyles = await burger.evaluate(el => window.getComputedStyle(el));
      console.log(`  Burger display: ${burgerStyles.display}, visibility: ${burgerStyles.visibility}, opacity: ${burgerStyles.opacity}`);
    }

    // Check if menu exists (even if closed)
    const menu = await page.$('.nc-menu');
    console.log(`  Menu (.nc-menu) exists: ${!!menu}`);
    if (menu) {
      const menuStyles = await menu.evaluate(el => window.getComputedStyle(el));
      console.log(`  Menu display: ${menuStyles.display}, visibility: ${menuStyles.visibility}, opacity: ${menuStyles.opacity}`);
    }

    // Check if menu is open
    const openMenu = await page.$('.nc-menu.open');
    console.log(`  Menu open (.nc-menu.open) exists: ${!!openMenu}`);

    // Check body class
    const bodyClass = await page.$eval('body', el => el.className);
    console.log(`  Body class: ${bodyClass}`);

    // Click burger
    if (burger) {
      console.log('  Clicking burger...');
      await burger.click();
      await page.waitForTimeout(1000);

      // Check body class after click
      const bodyClassAfter = await page.$eval('body', el => el.className);
      console.log(`  Body class after click: ${bodyClassAfter}`);

      // Check menu after click
      const openMenuAfter = await page.$('.nc-menu.open');
      console.log(`  Menu open after click: ${!!openMenuAfter}`);

      if (openMenuAfter) {
        const menuBox = await openMenuAfter.boundingBox();
        console.log(`  Menu box:`, menuBox);

        // Check links
        const links = await page.$$('.nc-menu__group a');
        console.log(`  Number of links: ${links.length}`);
        for (let i = 0; i < Math.min(3, links.length); i++) {
          const box = await links[i].boundingBox();
          const styles = await links[i].evaluate(el => window.getComputedStyle(el));
          console.log(`    Link ${i}: box=${JSON.stringify(box)}, display=${styles.display}, minHeight=${styles.minHeight}`);
        }

        // Check CTA
        const cta = await page.$('.nc-menu__cta-btn');
        if (cta) {
          const ctaBox = await cta.boundingBox();
          const ctaStyles = await cta.evaluate(el => window.getComputedStyle(el));
          console.log(`  CTA box:`, ctaBox);
        }

        // Check floating elements
        const floatingSelectors = ['#gaChatOpen', '.cw', '.chat-widget', '.sticky', '.mcall', '.pref-source', '.gcard'];
        for (const sel of floatingSelectors) {
          const el = await page.$(sel);
          if (el) {
            const styles = await el.evaluate(el => window.getComputedStyle(el));
            console.log(`  Floating ${sel}: display=${styles.display}, visibility=${styles.visibility}, opacity=${styles.opacity}`);
          }
        }
      }
    }

    // Check CSS is loaded
    const mobileMenuCSS = await page.$('link[href*="mobile-menu.css"]');
    console.log(`  Mobile menu CSS link: ${!!mobileMenuCSS}`);

    // Check JS loaded
    const mobileMenuJS = await page.$('script[src*="mobile-menu.js"]');
    console.log(`  Mobile menu JS script: ${!!mobileMenuJS}`);
    const menuInitJS = await page.$('script[src*="menu-init.js"]');
    console.log(`  Menu init JS script: ${!!menuInitJS}`);

    // Check if NCMobileMenu is defined
    const ncMobileMenu = await page.evaluate(() => typeof window.NCMobileMenu);
    console.log(`  window.NCMobileMenu: ${ncMobileMenu}`);

  } catch (error) {
    console.log(`  ERROR: ${error.message}`);
  }

  await page.close();
}

async function runDebug() {
  const browser = await webkit.launch({ headless: true });

  for (const site of SITES) {
    await debugSite(browser, site);
  }

  await browser.close();
}

runDebug().catch(console.error);