/**
 * Steve's Review Mode — click-to-comment overlay
 * Loads on every page, activates ONLY when URL has ?review=<key>
 * Key = existing blumer-homes insight dashboard key (never printed in reports)
 */
(function() {
  'use strict';

  // ============ CONFIG ============
  const REVIEW_PARAM = 'review';
  const ME_PARAM = 'me';
  const DASHBOARD_KEY = '27bce2efb07b622bcf8c25d98b8869c7'; // blumer-homes dashboard key
  const API_BASE = 'https://superagent-bd01ce0e.base44.app/functions/insight';
  const SITE = 'blumer-homes';

  // ============ HELPERS ============
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => [...ctx.querySelectorAll(s)];
  const log = (...args) => console.log('[review]', ...args);

  function getReviewKey() {
    const params = new URLSearchParams(window.location.search);
    return params.get(REVIEW_PARAM);
  }

  function getMe() {
    const params = new URLSearchParams(window.location.search);
    return params.get(ME_PARAM); // 'ariana' or null
  }

  function isAriana() {
    return getMe() === 'ariana';
  }

  function getPagePath() {
    return window.location.pathname.split('/').pop() || 'index.html';
  }

  function getUniqueSelector(el) {
    // Build a CSS selector: prefer ID, then data-test, then class+index, then tag+index
    if (el.id) return `#${el.id}`;
    const path = [];
    let current = el;
    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();
      if (current.dataset?.test) {
        selector += `[data-test="${current.dataset.test}"]`;
      } else if (current.className && typeof current.className === 'string') {
        const classes = current.className.trim().split(/\s+/).filter(c => c && !c.startsWith('review-'));
        if (classes.length) selector += '.' + classes.join('.');
      }
      // Add nth-child if needed
      const parent = current.parentElement;
      if (parent) {
        const siblings = [...parent.children].filter(c => c.tagName === current.tagName);
        if (siblings.length > 1) {
          const idx = siblings.indexOf(current) + 1;
          selector += `:nth-of-type(${idx})`;
        }
      }
      path.unshift(selector);
      current = parent;
    }
    return path.join(' > ');
  }

  function getOffset(el, clickX, clickY) {
    const rect = el.getBoundingClientRect();
    const w = rect.width || 1;
    const h = rect.height || 1;
    return {
      x: Math.max(0, Math.min(1, (clickX - rect.left) / w)),
      y: Math.max(0, Math.min(1, (clickY - rect.top) / h))
    };
  }

  function resolveSelector(selector, container = document) {
    try {
      return container.querySelector(selector);
    } catch {
      return null;
    }
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ============ STATE ============
  let reviewKey = getReviewKey();
  if (!reviewKey) {
    // Not in review mode — do nothing, zero overhead
    return;
  }

  const me = getMe();
  const isArianaMode = isAriana();
  let commentMode = false;
  let showComments = true;
  let comments = [];
  let selectedAuthor = localStorage.getItem('review-author') || 'Steve';
  let pendingElement = null; // element being commented on
  let pendingOffset = { x: 0.5, y: 0.5 };
  let pinCounter = 0;

  // ============ UI: FLOATING BAR ============
  function createBar() {
    const bar = document.createElement('div');
    bar.id = 'review-bar';
    bar.style.cssText = `
      position: fixed;
      bottom: env(safe-area-inset-bottom, 16px);
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 8px;
      padding: 10px 14px;
      background: #1a1a1a;
      color: #fff;
      border-radius: 100px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.25);
      z-index: 2147483640;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 13px;
      flex-wrap: wrap;
      justify-content: center;
      max-width: calc(100vw - 32px);
    `;

    const status = document.createElement('span');
    status.id = 'review-status';
    status.textContent = 'Review mode: tap anything to comment';
    status.style.cssText = 'white-space: nowrap;';

    const btnComment = document.createElement('button');
    btnComment.id = 'review-btn-comment';
    btnComment.type = 'button';
    btnComment.textContent = 'Comment: OFF';
    btnComment.style.cssText = buttonStyle(false);
    btnComment.addEventListener('click', () => toggleCommentMode());

    const btnShow = document.createElement('button');
    btnShow.id = 'review-btn-show';
    btnShow.type = 'button';
    btnShow.textContent = 'Hide pins';
    btnShow.style.cssText = buttonStyle(true);
    btnShow.addEventListener('click', () => toggleShowComments());

    const counter = document.createElement('span');
    counter.id = 'review-counter';
    counter.textContent = '0 comments';
    counter.style.cssText = 'align-self: center; padding: 0 8px; font-size: 12px; color: #bbb;';

    bar.append(status, btnComment, btnShow, counter);
    document.body.appendChild(bar);
    return bar;
  }

  function buttonStyle(active) {
    return `
      padding: 6px 12px;
      border: none;
      border-radius: 20px;
      background: ${active ? '#3b82f6' : '#333'};
      color: ${active ? '#fff' : '#ccc'};
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.15s;
    `;
  }

  function updateBar() {
    const btnComment = $('#review-btn-comment');
    const btnShow = $('#review-btn-show');
    const counter = $('#review-counter');
    if (btnComment) {
      btnComment.textContent = `Comment: ${commentMode ? 'ON' : 'OFF'}`;
      btnComment.style.background = commentMode ? '#3b82f6' : '#333';
      btnComment.style.color = commentMode ? '#fff' : '#ccc';
    }
    if (btnShow) {
      btnShow.textContent = showComments ? 'Hide pins' : 'Show pins';
      btnShow.style.background = showComments ? '#333' : '#3b82f6';
      btnShow.style.color = showComments ? '#ccc' : '#fff';
    }
    if (counter) {
      counter.textContent = `${comments.length} comment${comments.length !== 1 ? 's' : ''}`;
    }
  }

  function toggleCommentMode() {
    commentMode = !commentMode;
    updateBar();
    if (commentMode) {
      document.body.classList.add('review-comment-mode');
      hideGooglePill();
    } else {
      document.body.classList.remove('review-comment-mode');
      closeCommentBox();
    }
  }

  function toggleShowComments() {
    showComments = !showComments;
    updateBar();
    $$('.review-pin').forEach(p => p.style.display = showComments ? '' : 'none');
    $$('.review-thread').forEach(t => t.style.display = 'none');
  }

  // ============ GOOGLE PILL / CHAT HIDING ============
  function hideGooglePill() {
    // Hide common Google translate, chat widgets, etc.
    const selectors = [
      '.goog-te-banner-frame',
      '#goog-gt-tt',
      '.goog-te-gadget',
      '[id*="google_translate_element"]',
      'iframe[src*="translate.google"]',
      '.gc-bubble',
      '[data-testid*="chat"]',
      '.intercom-lightweight-app',
      '#drift-frame',
    ];
    selectors.forEach(sel => {
      $$(sel).forEach(el => {
        if (!el.dataset.reviewHidden) {
          el.dataset.reviewHidden = 'true';
          el.style.display = 'none';
        }
      });
    });
  }

  function restoreGooglePill() {
    $$('[data-review-hidden="true"]').forEach(el => {
      el.style.display = '';
      delete el.dataset.reviewHidden;
    });
  }

  // ============ BLOCK NAVIGATION IN COMMENT MODE ============
  function blockNavigation(e) {
    if (!commentMode) return;
    const target = e.target.closest('a, button, [onclick], [role="button"], input[type="submit"], input[type="button"]');
    if (target) {
      // Allow our own review UI buttons
      if (target.closest('#review-bar, .review-comment-box, .review-thread')) return;
      e.preventDefault();
      e.stopPropagation();
      log('Blocked navigation to', target.tagName, target.href || target.textContent);
    }
  }

  // ============ COMMENT BOX ============
  function createCommentBox(el, offsetX, offsetY) {
    closeCommentBox();

    const box = document.createElement('div');
    box.className = 'review-comment-box';
    box.style.cssText = `
      position: fixed;
      z-index: 2147483641;
      background: #fff;
      border: 1px solid #ddd;
      border-radius: 12px;
      padding: 14px;
      width: calc(100vw - 32px);
      max-width: 360px;
      box-shadow: 0 12px 40px rgba(0,0,0,0.18);
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 14px;
      line-height: 1.4;
    `;

    const pagePath = getPagePath();
    const selector = getUniqueSelector(el);

    box.innerHTML = `
      <div style="font-weight: 600; margin-bottom: 10px; font-size: 13px; color: #333;">
        Comment on: <code style="background:#f5f5f5;padding:2px 6px;border-radius:4px;font-size:11px;">${escapeHtml(selector)}</code>
      </div>
      <div style="margin-bottom: 10px;">
        <label style="display:block;font-size:12px;color:#666;margin-bottom:4px;">Your comment</label>
        <textarea id="review-comment-text" placeholder="What needs to change?" style="width:100%;min-height:70px;padding:10px;border:1px solid #ccc;border-radius:8px;font-family:inherit;font-size:13px;resize:vertical;box-sizing:border-box;"></textarea>
      </div>
      <div style="margin-bottom: 12px;">
        <label style="display:block;font-size:12px;color:#666;margin-bottom:4px;">Suggested new text (optional)</label>
        <input type="text" id="review-suggested-text" placeholder="Exact replacement text" style="width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;font-family:inherit;font-size:13px;box-sizing:border-box;">
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" id="review-cancel" style="padding:10px 16px;border:1px solid #ddd;background:#fff;border-radius:8px;font-size:13px;cursor:pointer;">Cancel</button>
        <button type="button" id="review-save" style="padding:10px 16px;border:none;background:#1a1a1a;color:#fff;border-radius:8px;font-size:13px;font-weight:500;cursor:pointer;">Save</button>
      </div>
    `;

    document.body.appendChild(box);

    // Position near the element (below it, centered horizontally)
    positionCommentBox(box, el);

    $('#review-cancel').addEventListener('click', closeCommentBox);
    $('#review-save').addEventListener('click', () => saveComment(el, selector, offsetX, offsetY));

    // Focus textarea
    setTimeout(() => $('#review-comment-text')?.focus(), 50);
  }

  function positionCommentBox(box, el) {
    const rect = el.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = rect.left + rect.width / 2 - boxRect.width / 2;
    let top = rect.bottom + 12;

    // Keep on screen
    left = Math.max(16, Math.min(left, vw - boxRect.width - 16));
    if (top + boxRect.height > vh - 16) {
      top = rect.top - boxRect.height - 12;
    }
    top = Math.max(16, Math.min(top, vh - boxRect.height - 16));

    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }

  function closeCommentBox() {
    const box = $('.review-comment-box');
    if (box) box.remove();
    pendingElement = null;
  }

  function saveComment(el, selector, offsetX, offsetY) {
    const text = $('#review-comment-text')?.value?.trim();
    const suggested = $('#review-suggested-text')?.value?.trim();
    if (!text) {
      alert('Please enter a comment');
      return;
    }

    const payload = {
      type: 'comment',
      site: SITE,
      sessionId: `review-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      timestamp: Date.now(),
      url: window.location.href,
      pathname: window.location.pathname,
      title: document.title,
      extra: {
        page: getPagePath(),
        selector,
        offsetX,
        offsetY,
        text,
        suggested_text: suggested,
        author: selectedAuthor,
        reply_to: null,
        resolved: false
      }
    };

    // POST to collector
    fetch(`${API_BASE}?action=events`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ events: [payload] }),
      keepalive: true
    }).then(r => r.json())
      .then(res => {
        log('Comment saved', res);
        closeCommentBox();
        loadComments(); // Refresh pins
      })
      .catch(err => {
        log('Save failed', err);
        alert('Failed to save comment. Check console.');
      });
  }

  // ============ PINS & THREADS ============
  function createPin(comment, index) {
    const pin = document.createElement('div');
    pin.className = 'review-pin';
    pin.dataset.commentId = comment.id;
    pin.style.cssText = `
      position: absolute;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: ${comment.resolved ? '#22c55e' : '#3b82f6'};
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      z-index: 2147483639;
      border: 2px solid #fff;
      transition: transform 0.15s;
    `;
    pin.textContent = index + 1;
    pin.addEventListener('mouseenter', () => pin.style.transform = 'scale(1.2)');
    pin.addEventListener('mouseleave', () => pin.style.transform = 'scale(1)');
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      showThread(pin, comment);
    });
    return pin;
  }

  function positionPin(pin, comment) {
    const el = resolveSelector(comment.selector);
    if (!el) {
      pin.style.display = 'none';
      return;
    }
    const rect = el.getBoundingClientRect();
    const scrollX = window.scrollX || window.pageXOffset;
    const scrollY = window.scrollY || window.pageYOffset;
    const left = rect.left + scrollX + rect.width * comment.offsetX - 14;
    const top = rect.top + scrollY + rect.height * comment.offsetY - 14;
    pin.style.left = `${left}px`;
    pin.style.top = `${top}px`;
    pin.style.display = showComments ? '' : 'none';
  }

  function repositionAllPins() {
    $$('.review-pin').forEach(pin => {
      const comment = comments.find(c => c.id === pin.dataset.commentId);
      if (comment) positionPin(pin, comment);
    });
    $$('.review-thread').forEach(thread => {
      const comment = comments.find(c => c.id === thread.dataset.commentId);
      if (comment) positionThread(thread, comment);
    });
  }

  function showThread(pin, comment) {
    // Close other threads
    $$('.review-thread').forEach(t => t.remove());

    const thread = document.createElement('div');
    thread.className = 'review-thread';
    thread.dataset.commentId = comment.id;
    thread.style.cssText = `
      position: absolute;
      background: #fff;
      border: 1px solid #ddd;
      border-radius: 12px;
      padding: 12px;
      width: calc(100vw - 32px);
      max-width: 340px;
      box-shadow: 0 12px 40px rgba(0,0,0,0.18);
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 13px;
      line-height: 1.5;
      z-index: 2147483640;
    `;

    const replies = comments.filter(c => c.reply_to === comment.id);
    const isResolved = comment.resolved;

    thread.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="font-weight:600;font-size:11px;color:#666;">#${comments.findIndex(c => c.id === comment.id) + 1} • ${comment.page}</span>
        <button type="button" class="review-close-thread" style="background:none;border:none;font-size:18px;cursor:pointer;color:#999;padding:0;line-height:1;">×</button>
      </div>
      <div style="margin-bottom:8px;padding:8px;background:#fafafa;border-radius:8px;font-size:12px;">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px;">
          <span style="font-weight:600;color:#333;">${escapeHtml(comment.author)}</span>
          <span style="color:#999;font-size:11px;">${new Date(comment.ts).toLocaleString()}</span>
          ${isResolved ? '<span style="background:#22c55e;color:#fff;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:600;">Resolved</span>' : ''}
        </div>
        <div style="color:#333;white-space:pre-wrap;">${escapeHtml(comment.text)}</div>
        ${comment.suggested_text ? `<div style="margin-top:6px;padding:6px;background:#fffbe6;border:1px solid #f0e0a0;border-radius:6px;font-size:11px;color:#666;"><b>Suggested:</b> ${escapeHtml(comment.suggested_text)}</div>` : ''}
      </div>
      ${replies.length ? `
        <div style="border-top:1px solid #eee;padding-top:8px;margin-top:4px;">
          ${replies.map(r => `
            <div style="margin-bottom:8px;padding:8px;background:#fafafa;border-radius:8px;">
              <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px;">
                <span style="font-weight:600;color:#333;">${escapeHtml(r.author)}</span>
                <span style="color:#999;font-size:11px;">${new Date(r.ts).toLocaleString()}</span>
              </div>
              <div style="color:#333;white-space:pre-wrap;">${escapeHtml(r.text)}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}
      <div style="border-top:1px solid #eee;padding-top:8px;margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="review-reply" style="flex:1;padding:8px;border:1px solid #ddd;background:#fff;border-radius:8px;font-size:12px;cursor:pointer;">Reply</button>
        ${isArianaMode && !isResolved ? `<button type="button" class="review-resolve" style="flex:1;padding:8px;border:none;background:#22c55e;color:#fff;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;">Mark Resolved</button>` : ''}
        ${isArianaMode && isResolved ? `<button type="button" class="review-unresolve" style="flex:1;padding:8px;border:1px solid #ddd;background:#fff;border-radius:8px;font-size:12px;cursor:pointer;">Mark Open</button>` : ''}
      </div>
      <div class="review-reply-form" style="display:none;margin-top:8px;">
        <textarea placeholder="Write a reply..." style="width:100%;min-height:50px;padding:8px;border:1px solid #ccc;border-radius:8px;font-family:inherit;font-size:12px;resize:vertical;box-sizing:border-box;margin-bottom:8px;"></textarea>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" class="review-reply-cancel" style="padding:8px 12px;border:1px solid #ddd;background:#fff;border-radius:8px;font-size:12px;cursor:pointer;">Cancel</button>
          <button type="button" class="review-reply-save" style="padding:8px 12px;border:none;background:#1a1a1a;color:#fff;border-radius:8px;font-size:12px;font-weight:500;cursor:pointer;">Save Reply</button>
        </div>
      </div>
    `;

    document.body.appendChild(thread);
    positionThread(thread, comment);

    thread.querySelector('.review-close-thread').addEventListener('click', () => thread.remove());
    thread.querySelector('.review-reply').addEventListener('click', () => {
      thread.querySelector('.review-reply').style.display = 'none';
      thread.querySelector('.review-reply-form').style.display = 'block';
      thread.querySelector('.review-reply-form textarea').focus();
    });
    thread.querySelector('.review-reply-cancel').addEventListener('click', () => {
      thread.querySelector('.review-reply-form').style.display = 'none';
      thread.querySelector('.review-reply').style.display = '';
    });
    thread.querySelector('.review-reply-save').addEventListener('click', () => saveReply(thread, comment));
    if (isArianaMode) {
      const resolveBtn = thread.querySelector('.review-resolve') || thread.querySelector('.review-unresolve');
      if (resolveBtn) resolveBtn.addEventListener('click', () => toggleResolved(thread, comment));
    }
  }

  function positionThread(thread, comment) {
    const pin = $(`.review-pin[data-comment-id="${comment.id}"]`);
    if (!pin) return;
    const pinRect = pin.getBoundingClientRect();
    const threadRect = thread.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Position to the right of pin, or left if no space
    let left = pinRect.right + 8;
    if (left + threadRect.width > vw - 16) {
      left = pinRect.left - threadRect.width - 8;
    }
    left = Math.max(16, Math.min(left, vw - threadRect.width - 16));

    let top = pinRect.top - threadRect.height / 2 + pinRect.height / 2;
    if (top < 16) top = 16;
    if (top + threadRect.height > vh - 16) top = vh - threadRect.height - 16;

    thread.style.left = `${left}px`;
    thread.style.top = `${top}px`;
  }

  function saveReply(thread, parentComment) {
    const textarea = thread.querySelector('.review-reply-form textarea');
    const text = textarea?.value?.trim();
    if (!text) return;

    const payload = {
      type: 'comment',
      site: SITE,
      sessionId: `review-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      timestamp: Date.now(),
      url: window.location.href,
      pathname: window.location.pathname,
      title: document.title,
      extra: {
        page: getPagePath(),
        selector: parentComment.selector,
        offsetX: parentComment.offsetX,
        offsetY: parentComment.offsetY,
        text,
        suggested_text: '',
        author: selectedAuthor,
        reply_to: parentComment.id,
        resolved: false
      }
    };

    fetch(`${API_BASE}?action=events`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ events: [payload] }),
      keepalive: true
    }).then(r => r.json())
      .then(() => {
        loadComments();
        thread.remove();
      })
      .catch(err => {
        log('Reply save failed', err);
        alert('Failed to save reply');
      });
  }

  function toggleResolved(thread, comment) {
    const newResolved = !comment.resolved;
    fetch(`${API_BASE}?action=comment-update&site=${SITE}&key=${DASHBOARD_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ id: comment.id, resolved: newResolved }),
      keepalive: true
    }).then(r => r.json())
      .then(() => {
        loadComments();
        thread.remove();
      })
      .catch(err => {
        log('Resolve toggle failed', err);
        alert('Failed to update');
      });
  }

  // ============ LOAD COMMENTS FROM API ============
  async function loadComments() {
    // Primary: dedicated keyed comments endpoint (same Base44 function, action=comments)
    // Fallback: dashboard aggregation which also includes a comments array
    try {
      const url = `${API_BASE}?action=comments&site=${SITE}&key=${DASHBOARD_KEY}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      comments = data.comments || [];
      log(`Loaded ${comments.length} comments`);
      renderPins();
      updateBar();
    } catch (err) {
      log('comments endpoint failed, trying dashboard fallback', err);
      try {
        const url2 = `${API_BASE}?action=dashboard&site=${SITE}&key=${DASHBOARD_KEY}&days=365&device=all`;
        const res2 = await fetch(url2);
        if (!res2.ok) throw new Error(`HTTP ${res2.status}`);
        const data2 = await res2.json();
        comments = data2.comments || [];
        log(`Loaded ${comments.length} comments via dashboard`);
      } catch (err2) {
        log('Load comments failed', err2);
        comments = [];
      }
      renderPins();
      updateBar();
    }
  }

  function renderPins() {
    // Remove old pins
    $$('.review-pin').forEach(p => p.remove());
    $$('.review-thread').forEach(t => t.remove());

    // Group by page
    const pageComments = comments.filter(c => c.page === getPagePath() && !c.reply_to);
    pageComments.forEach((comment, index) => {
      const pin = createPin(comment, index);
      document.body.appendChild(pin);
      positionPin(pin, comment);
    });
  }

  // ============ CLICK HANDLER FOR COMMENT MODE ============
  function onPageClick(e) {
    if (!commentMode) return;
    // Ignore clicks on review UI
    if (e.target.closest('#review-bar, .review-comment-box, .review-thread, .review-pin')) return;

    // Get the clicked element (but not interactive elements we want to allow clicking through)
    const target = e.target;
    pendingElement = target;
    pendingOffset = getOffset(target, e.clientX, e.clientY);

    createCommentBox(target, pendingOffset.x, pendingOffset.y);
  }

  // ============ RESIZE/SCROLL REPOSITION ============
  let repositionTimer = null;
  function scheduleReposition() {
    clearTimeout(repositionTimer);
    repositionTimer = setTimeout(repositionAllPins, 50);
  }

  // ============ AUTHOR PICKER ============
  function createAuthorPicker() {
    const bar = $('#review-bar');
    if (!bar) return;

    const picker = document.createElement('div');
    picker.id = 'review-author-picker';
    picker.style.cssText = `
      display: flex;
      gap: 6px;
      margin-left: 12px;
      padding-left: 12px;
      border-left: 1px solid #444;
      align-items: center;
    `;
    picker.innerHTML = `
      <span style="font-size:11px;color:#999;">Author:</span>
      <button type="button" data-author="Steve" class="review-author-btn" style="padding:4px 10px;border-radius:16px;font-size:11px;border:none;background:${selectedAuthor === 'Steve' ? '#3b82f6' : '#333'};color:${selectedAuthor === 'Steve' ? '#fff' : '#ccc'};cursor:pointer;">Steve</button>
      <button type="button" data-author="Ariana" class="review-author-btn" style="padding:4px 10px;border-radius:16px;font-size:11px;border:none;background:${selectedAuthor === 'Ariana' ? '#3b82f6' : '#333'};color:${selectedAuthor === 'Ariana' ? '#fff' : '#ccc'};cursor:pointer;">Ariana</button>
    `;
    bar.appendChild(picker);

    $$('.review-author-btn', picker).forEach(btn => {
      btn.addEventListener('click', () => {
        selectedAuthor = btn.dataset.author;
        localStorage.setItem('review-author', selectedAuthor);
        $$('.review-author-btn', picker).forEach(b => {
          b.style.background = b.dataset.author === selectedAuthor ? '#3b82f6' : '#333';
          b.style.color = b.dataset.author === selectedAuthor ? '#fff' : '#ccc';
        });
      });
    });
  }

  // ============ INIT ============
  function init() {
    log('Review mode activated', { key: reviewKey.slice(0, 8) + '...', me, isArianaMode });

    createBar();
    createAuthorPicker();
    loadComments();

    // Event listeners
    document.addEventListener('click', onPageClick, true); // capture phase
    document.addEventListener('click', blockNavigation, true);
    window.addEventListener('resize', scheduleReposition);
    window.addEventListener('scroll', scheduleReposition, { passive: true });

    // Cleanup on review mode exit (if user removes ?review= from URL)
    window.addEventListener('beforeunload', () => {
      document.removeEventListener('click', onPageClick, true);
      document.removeEventListener('click', blockNavigation, true);
      window.removeEventListener('resize', scheduleReposition);
      window.removeEventListener('scroll', scheduleReposition);
      restoreGooglePill();
    });
  }

  // Start when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();