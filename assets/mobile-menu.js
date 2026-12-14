/**
 * NetClicks Mobile Menu Component
 *
 * A slide-in-from-left mobile navigation panel with grouped links,
 * brand header, current-page highlighting, and full accessibility.
 *
 * Usage:
 *   import { initMobileMenu } from './mobile-menu.js';
 *   initMobileMenu({ ...config });
 *
 * Or include via <script> and call window.NCMobileMenu.init(config).
 */

(function () {
  'use strict';

  /**
   * Default configuration
   */
  const DEFAULTS = {
    // Brand
    brand: {
      initials: 'NC',
      name: 'NetClicks',
      tagline: 'by Ari',
      href: 'index.html',
      ariaLabel: 'NetClicks by Ari - home'
    },
    // Current page identifier (matches link href to highlight)
    currentPage: '',
    // Menu groups: [{ label: 'GET STARTED', links: [{href, text, current?}, ...] }, ...]
    groups: [],
    // Optional CTA button at bottom
    cta: null, // { text: 'Call us', href: 'tel:+1...' }
    // Optional footer note
    note: '',
    // Selector for header element to inject burger into (or null to append to body)
    headerSelector: 'header nav, header .wrap, header',
    // CSS custom property prefix (for theming)
    cssPrefix: 'nc-'
  };

  /**
   * Escape HTML
   */
  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Build brand mark HTML
   */
  function buildBrandMark(cfg) {
    return '<span class="nc-menu__brand-mark" aria-hidden="true">' + esc(cfg.brand.initials) + '</span>';
  }

  /**
   * Build brand name HTML
   */
  function buildBrandName(cfg) {
    var tagline = cfg.brand.tagline ? '<span>' + esc(cfg.brand.tagline) + '</span>' : '';
    return '<span class="nc-menu__brand-name">' + esc(cfg.brand.name) + tagline + '</span>';
  }

  /**
   * Build a single link HTML
   */
  function buildLink(link, currentPage) {
    var cls = 'nc-menu__group-link';
    if (link.current || (currentPage && link.href === currentPage)) {
      cls += ' nc-current';
    }
    return '<a class="' + cls + '" href="' + esc(link.href) + '">' + esc(link.text) + '</a>';
  }

  /**
   * Build a group HTML
   */
  function buildGroup(group, currentPage) {
    var linksHtml = group.links.map(function (link) {
      return buildLink(link, currentPage);
    }).join('');
    return (
      '<div class="nc-menu__group">' +
      '<h4>' + esc(group.label) + '</h4>' +
      linksHtml +
      '</div>'
    );
  }

  /**
   * Build CTA button HTML
   */
  function buildCta(cta) {
    if (!cta) return '';
    return (
      '<div class="nc-menu__cta">' +
      '<a class="nc-menu__cta-btn" href="' + esc(cta.href) + '">' + esc(cta.text) + '</a>' +
      '</div>'
    );
  }

  /**
   * Build note HTML
   */
  function buildNote(note) {
    if (!note) return '';
    return '<p class="nc-menu__note">' + esc(note) + '</p>';
  }

  /**
   * Initialize the mobile menu
   * @param {Object} userCfg - User configuration
   */
  function init(userCfg) {
    var cfg = Object.assign({}, DEFAULTS, userCfg);

    // Merge nested objects
    cfg.brand = Object.assign({}, DEFAULTS.brand, userCfg.brand || {});

    var d = document;
    var body = d.body;

    // Determine current page from config or body data attribute
    var currentPage = cfg.currentPage || body.getAttribute('data-page') || '';

    // ---- Create burger button ----
    var burger = d.createElement('button');
    burger.className = 'nc-burger';
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-controls', 'nc-menu');
    burger.setAttribute('aria-label', 'Open menu');
    burger.innerHTML = '<span></span><span></span><span></span>';

    // ---- Create menu panel ----
    var menu = d.createElement('div');
    menu.className = 'nc-menu';
    menu.id = 'nc-menu';
    menu.setAttribute('aria-hidden', 'true');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-modal', 'true');
    menu.setAttribute('aria-label', 'Navigation menu');

    var groupsHtml = cfg.groups.map(function (group) {
      return buildGroup(group, currentPage);
    }).join('');

    menu.innerHTML =
      '<div class="nc-menu__inner">' +
      '<div class="nc-menu__top">' +
      '<a class="nc-menu__brand" href="' + esc(cfg.brand.href) + '" aria-label="' + esc(cfg.brand.ariaLabel) + '">' +
      buildBrandMark(cfg) +
      buildBrandName(cfg) +
      '</a>' +
      '<button class="nc-menu__close" aria-label="Close menu">&times;</button>' +
      '</div>' +
      '<nav class="nc-menu__groups">' +
      groupsHtml +
      '</nav>' +
      buildCta(cfg.cta) +
      buildNote(cfg.note) +
      '</div>';

    // ---- Inject into DOM ----
    // Find header to inject burger
    var header = d.querySelector(cfg.headerSelector);
    if (header) {
      // Insert burger at end of header (before any existing burger)
      var existingBurger = header.querySelector('.nc-burger, .burger');
      if (existingBurger) {
        existingBurger.remove();
      }
      header.appendChild(burger);
    } else {
      // Fallback: prepend to body
      body.insertBefore(burger, body.firstChild);
    }

    // Append menu to body
    body.appendChild(menu);

    // ---- Event handlers ----
    var menuInner = menu.querySelector('.nc-menu__inner');
    var closeBtn = menu.querySelector('.nc-menu__close');

    function openMenu() {
      menu.classList.add('open');
      menu.setAttribute('aria-hidden', 'false');
      burger.setAttribute('aria-expanded', 'true');
      body.classList.add('nc-menu-open', 'menu-open');
      body.style.overflow = 'hidden';
      // Focus trap: focus first focusable element
      setTimeout(function () {
        var firstFocusable = menuInner.querySelector('a, button');
        if (firstFocusable) firstFocusable.focus();
      }, 50);
    }

    function closeMenu() {
      menu.classList.remove('open');
      menu.setAttribute('aria-hidden', 'true');
      burger.setAttribute('aria-expanded', 'false');
      body.classList.remove('nc-menu-open', 'menu-open');
      body.style.overflow = '';
      burger.focus();
    }

    burger.addEventListener('click', function () {
      if (menu.classList.contains('open')) {
        closeMenu();
      } else {
        openMenu();
      }
    });

    closeBtn.addEventListener('click', closeMenu);

    // Close on backdrop click
    menu.addEventListener('click', function (e) {
      if (e.target === menu) closeMenu();
    });

    // Close on link click
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', closeMenu);
    });

    // Close on Escape
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) {
        closeMenu();
      }
    });

    // Focus trap: cycle focus within menu
    menuInner.addEventListener('keydown', function (e) {
      if (!menu.classList.contains('open')) return;
      if (e.key !== 'Tab') return;

      var focusable = menuInner.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;

      var first = focusable[0];
      var last = focusable[focusable.length - 1];

      if (e.shiftKey && d.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && d.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    // Expose API
    return {
      open: openMenu,
      close: closeMenu,
      toggle: function () {
        if (menu.classList.contains('open')) closeMenu(); else openMenu();
      },
      isOpen: function () {
        return menu.classList.contains('open');
      },
      updateCurrentPage: function (page) {
        currentPage = page;
        // Re-render links to update current state
        var groups = menu.querySelectorAll('.nc-menu__group');
        cfg.groups.forEach(function (group, gi) {
          var links = groups[gi].querySelectorAll('a');
          group.links.forEach(function (link, li) {
            if (links[li]) {
              links[li].classList.toggle('nc-current', link.current || link.href === currentPage);
            }
          });
        });
      }
    };
  }

  // Export for module or global
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { init: init };
  } else {
    window.NCMobileMenu = { init: init };
  }
})();