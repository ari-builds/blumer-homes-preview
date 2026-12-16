/**
 * Reveal system for Blumer Homes
 * IntersectionObserver-based scroll reveals that work on iOS Safari
 * - threshold: 0, rootMargin: '0px' (no margin - use actual viewport)
 * - Adds .is-in class on enter, removes when fully out of viewport (up or down)
 * - Respects prefers-reduced-motion
 * - Failsafe: reveals all after 2.5s
 * - Elements in view on load animate immediately
 * - Progressive enhancement: CSS animation-timeline: view() for supporting browsers
 */
(function () {
  'use strict';

  // Selectors for all revealable elements
  // Note: #house .ln is animated by custom scroll-based JS in index.html, not by reveal system
  const REVEAL_SELECTORS = [
    '.reveal',
    '.clip',
    '.bars',
    '.curve',
    '.steps li',
    '.progress i',
    '.q',
    '.scard',
    '.card',
    '.person',
    '.fact',
    '.way'
  ].join(',');

  // Reveal a single element
  function reveal(el) {
    el.classList.add('is-in');
    // Clear will-change after animation
    setTimeout(() => {
      el.style.willChange = 'auto';
    }, 900); // slightly longer than max transition
  }

  // Hide a single element (when it fully leaves the viewport, top or bottom)
  function hide(el) {
    el.classList.remove('is-in');
    el.style.willChange = 'opacity, transform';
  }

  // Reveal all remaining elements (failsafe for broken environments)
  function revealAll() {
    elements.forEach(el => {
      if (!el.classList.contains('is-in')) {
        reveal(el);
      }
    });
  }

  // Check for reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Get all reveal elements
  const elements = Array.from(document.querySelectorAll(REVEAL_SELECTORS));

  // If reduced motion, no reveal elements, or IntersectionObserver unsupported:
  // enable plain rendering (no js-reveal gating) so content is always visible
  if (prefersReducedMotion ||
      !elements.length ||
      typeof IntersectionObserver === 'undefined') {
    return; // CSS never hides content without html.js-reveal
  }

  // Enable JS reveal system by adding class to html
  // (added only after we know the reveal system can run — content is never
  //  hidden if JS or the observer fails)
  document.documentElement.classList.add('js-reveal');

  // Whether any IntersectionObserver callback has fired.
  // Observers fire once per observed element immediately after observe(),
  // so this becomes true right away in any working browser.
  let observerFired = false;

  // ENTER observer: triggers slightly EARLY (at the 90%-viewport line, per spec
  // rootMargin "0px 0px -10% 0px") so content is already animating as it enters.
  const enterObserver = new IntersectionObserver((entries) => {
    observerFired = true;
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        reveal(entry.target);
      }
    });
  }, {
    threshold: 0,
    rootMargin: '0px 0px -10% 0px'
  });

  // EXIT observer: plain viewport. Fires only when an element FULLY leaves the
  // viewport — top or bottom — so we can toggle is-in off and let the reveal
  // replay when it re-enters, in BOTH scroll directions. Content is never
  // hidden while any part of it is on screen.
  const exitObserver = new IntersectionObserver((entries) => {
    observerFired = true;
    entries.forEach(entry => {
      if (!entry.isIntersecting) {
        hide(entry.target);
      }
    });
  }, {
    threshold: 0
  });

  // Check if element is in the real viewport (for initial load check)
  function isInViewport(el) {
    const rect = el.getBoundingClientRect();
    return (
      rect.top < window.innerHeight &&
      rect.bottom > 0 &&
      rect.left < window.innerWidth &&
      rect.right > 0
    );
  }

  // Observe all elements with both observers
  elements.forEach(el => {
    // Elements already in view on load: reveal immediately with a tiny delay
    // to allow the browser to paint the initial state first
    if (isInViewport(el)) {
      setTimeout(() => reveal(el), 0);
    }
    enterObserver.observe(el);
    exitObserver.observe(el);
  });

  // Failsafe: if the observers never fired at all (broken observer), reveal
  // everything so content is never left invisible. A working observer fires
  // immediately on observe(), so this never triggers on healthy browsers and
  // never pre-reveals content on pages where the user simply hasn't scrolled.
  setTimeout(() => {
    if (!observerFired) {
      revealAll();
      enterObserver.disconnect();
      exitObserver.disconnect();
    }
  }, 2500);

  // Export for manual triggering if needed
  window.RevealSystem = { reveal, revealAll, enterObserver, exitObserver, hide };
})();