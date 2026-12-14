/**
 * Blumer Homes — Mobile Menu Configuration
 * Uses the NetClicks Mobile Menu component (mobile-menu.js)
 */

document.addEventListener('DOMContentLoaded', function () {
  var path = window.location.pathname.split('/').pop() || 'index.html';
  var pageMap = {
    'index.html': 'home',
    'about.html': 'about',
    'contact.html': 'contact',
    'how-we-build.html': 'how-we-build',
    'plan-your-build.html': 'plan-your-build',
    'services.html': 'services',
    'work.html': 'work',
    'areas.html': 'areas',
    'coaching.html': 'coaching',
    'service-custom-homes.html': 'custom-homes',
    'service-build-it-yourself.html': 'build-yourself',
    'service-coaching.html': 'service-coaching',
    'service-renovations-additions.html': 'renovations',
    'service-infill-duplexes.html': 'duplexes',
    'service-townhomes-multi-unit.html': 'townhomes',
    'service-commercial-builds.html': 'commercial',
    'service-fort-mcmurray-rebuilds.html': 'fort-mcmurray',
    'calgary-inner-city.html': 'calgary-inner-city',
    'fort-mcmurray.html': 'fort-mcmurray-page',
    'southern-alberta.html': 'southern-alberta',
    'townhomes-multi-family.html': 'townhomes-multi',
    'privacy.html': 'privacy',
    'terms.html': 'terms',
    'commercial.html': 'commercial-page'
  };
  var currentPage = pageMap[path] || 'home';

  window.NCMobileMenu.init({
    brand: {
      initials: 'BH',
      name: 'Blumer Homes',
      tagline: 'Custom Home Builder',
      href: 'index.html',
      ariaLabel: 'Blumer Homes - home'
    },
    currentPage: currentPage,
    groups: [
      {
        label: 'GET STARTED',
        links: [
          { href: 'index.html', text: 'Home' },
          { href: 'about.html', text: 'About Steve' },
          { href: 'contact.html', text: 'Text Steve' }
        ]
      },
      {
        label: 'WAYS TO BUILD',
        links: [
          { href: 'how-we-build.html', text: 'How we build' },
          { href: 'plan-your-build.html', text: 'Plan your build' },
          { href: 'service-custom-homes.html', text: 'Custom homes' },
          { href: 'service-build-it-yourself.html', text: 'Build it yourself' },
          { href: 'service-coaching.html', text: 'Coaching' }
        ]
      },
      {
        label: 'OUR WORK',
        links: [
          { href: 'work.html', text: 'Projects' },
          { href: 'work.html#reviews', text: 'Reviews' },
          { href: 'areas.html', text: 'Areas we serve' }
        ]
      }
    ],
    cta: {
      text: 'Text Steve at 403-923-0015',
      href: 'sms:+14039230015'
    },
    note: 'Calgary, Alberta · Member of RMWB Approved Builders List',
    headerSelector: 'header nav'
  });
});