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

  // Check for reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Enable JS reveal system by adding class to html
  document.documentElement.classList.add('js-reveal');

  // If reduced motion, reveal everything immediately and exit
  if (prefersReducedMotion) {
    revealAll();
    return;
  }

  // Get all reveal elements
  const elements = Array.from(document.querySelectorAll(REVEAL_SELECTORS));
  if (!elements.length) return;

  // Check if browser supports CSS scroll-driven animations (animation-timeline: view())
  const supportsScrollTimeline = CSS.supports('animation-timeline', 'view()') ||
                                 CSS.supports('animation-timeline', 'view(axis=block)');

  // For elements that will use CSS scroll-driven animations, we can skip JS observation
  // But we still need JS for: clip-path reveals, staggered delays, and iOS Safari fallback
  // So we'll use JS for all, but could optimize later

  // Reveal a single element
  function reveal(el) {
    el.classList.add('is-in');
    // Clear will-change after animation
    setTimeout(() => {
      el.style.willChange = 'auto';
    }, 900); // slightly longer than max transition
  }

  // Hide a single element (when it leaves viewport)
  function hide(el) {
    el.classList.remove('is-in');
    el.style.willChange = 'opacity, transform';
  }

  // Reveal all remaining elements (failsafe)
  function revealAll() {
    elements.forEach(el => {
      if (!el.classList.contains('is-in')) {
        reveal(el);
      }
    });
  }

  // Check if element is in viewport (for initial load check)
  function isInViewport(el) {
    const rect = el.getBoundingClientRect();
    return (
      rect.top < window.innerHeight &&
      rect.bottom > 0 &&
      rect.left < window.innerWidth &&
      rect.right > 0
    );
  }

  // Check if element is fully out of viewport (above or below)
  function isFullyOutOfViewport(el) {
    const rect = el.getBoundingClientRect();
    return rect.bottom <= 0 || rect.top >= window.innerHeight;
  }

  // IntersectionObserver with rootMargin for earlier triggers (10% before element enters)
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        reveal(entry.target);
      } else if (isFullyOutOfViewport(entry.target)) {
        hide(entry.target);
      }
    });
  }, {
    threshold: 0,
    rootMargin: '0px 0px -10% 0px'
  });

  // Observe all elements
  elements.forEach(el => {
    // Elements already in view on load: reveal immediately with a tiny delay
    // to allow the browser to paint the initial state first
    if (isInViewport(el)) {
      setTimeout(() => reveal(el), 0);
    }
    observer.observe(el);
  });

  // Failsafe: reveal everything after 2.5s
  setTimeout(revealAll, 2500);

  // Also handle dynamic content (if any added later)
  // Export for manual triggering if needed
  window.RevealSystem = { reveal, revealAll, observer, hide };
})();