/* Shared custom animation engine. No libraries. Each block activates only if its markup exists. */
(function(){
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,easeO=t=>1-Math.pow(1-t,3);
const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};

/* Reveal system: IntersectionObserver-based scroll reveals that replay in both directions.
 * - Adds .is-in class on enter, removes when fully out of viewport (above or below)
 * - Scroll fallback ensures elements in viewport always have .is-in
 * - Respects prefers-reduced-motion
 * - Elements in view on load animate immediately
 * - Failsafe: reveals all after 2.5s */
(function(){
  'use strict';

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

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.documentElement.classList.add('js-reveal');

  if (prefersReducedMotion) {
    $$(REVEAL_SELECTORS).forEach(el => el.classList.add('is-in'));
    return;
  }

  const elements = $$(REVEAL_SELECTORS);
  if (!elements.length) return;

  function reveal(el) {
    el.classList.add('is-in');
    setTimeout(() => { el.style.willChange = 'auto'; }, 900);
  }

  function hide(el) {
    el.classList.remove('is-in');
    el.style.willChange = 'opacity, transform';
  }

  function isInViewport(el) {
    const rect = el.getBoundingClientRect();
    return rect.top < window.innerHeight && rect.bottom > 0 && rect.left < window.innerWidth && rect.right > 0;
  }

  function isFullyOutOfViewport(el) {
    const rect = el.getBoundingClientRect();
    return rect.bottom <= 0 || rect.top >= window.innerHeight;
  }

  // Scroll fallback: ensure all elements in viewport have .is-in
  let scrollFallbackTimer = null;
  function scrollFallback() {
    elements.forEach(el => {
      if (isInViewport(el) && !el.classList.contains('is-in')) {
        reveal(el);
      }
    });
  }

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

  elements.forEach(el => {
    if (isInViewport(el)) {
      setTimeout(() => reveal(el), 0);
    }
    observer.observe(el);
  });

  // Scroll fallback - throttled
  window.addEventListener('scroll', () => {
    if (scrollFallbackTimer) return;
    scrollFallbackTimer = requestAnimationFrame(() => {
      scrollFallback();
      scrollFallbackTimer = null;
    });
  }, { passive: true });

  setTimeout(() => {
    elements.forEach(el => {
      if (!el.classList.contains('is-in')) reveal(el);
    });
  }, 2500);

  window.RevealSystem = { reveal, hide, observer };
})();

/* Count-up numbers */
$$('[data-count]').forEach(el=>{const o=new IntersectionObserver(es=>{if(!es[0].isIntersecting)return;o.disconnect();const end=+el.dataset.count;let t0=null;const step=ts=>{t0??=ts;const p=Math.min(1,(ts-t0)/1500);el.textContent=Math.round(end*easeO(p)).toLocaleString()+(el.dataset.suf||'');if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)});o.observe(el)});

/* Scroll timeline */
$$('.tl').forEach(tl=>{const fill=$('.fill',tl),its=$$('.it',tl);const f=()=>{const r=tl.getBoundingClientRect(),mid=innerHeight*.6;fill.style.height=cl((mid-r.top)/r.height)*100+'%';its.forEach(it=>it.classList.toggle('on',it.getBoundingClientRect().top<mid))};addEventListener('scroll',f,{passive:true});f()});
/* 3. range before/after with idle wiggle */
$$('.ba2').forEach(b=>{const r=$('input',b);let idle=true,t0=performance.now();r.oninput=()=>{idle=false;b.style.setProperty('--p',r.value+'%')};const lp=t=>{if(idle){const v=50+30*Math.sin((t-t0)/1300);b.style.setProperty('--p',v+'%');r.value=v}requestAnimationFrame(lp)};requestAnimationFrame(lp)});
/* 4. count-up bars etc handled by CSS; lightbox helper */
})();