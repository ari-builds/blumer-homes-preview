
// carousel
const car=document.querySelector('.car');if(car){const qs=[...car.querySelectorAll('.q')],dots=document.querySelector('.dots');let i=0;
qs.forEach((_,k)=>{const b=document.createElement('b');b.onclick=()=>go(k);dots.appendChild(b)});
function go(k){i=k;qs.forEach((q,j)=>q.classList.toggle('on',j===i));[...dots.children].forEach((d,j)=>d.classList.toggle('on',j===i))}go(0);setInterval(()=>go((i+1)%qs.length),5200)}

// scroll-drawn house - IntersectionObserver based with fallbacks
(function(){
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paths = [...document.querySelectorAll('#house .ln')];
  const svg = document.getElementById('house');
  const steps = [...document.querySelectorAll('#steps li')];
  const bar = document.getElementById('bar');
  const section = document.querySelector('.build');

  // Fallback: if reduced motion, JS fails, or observer never fires -> show everything
  function showAll() {
    paths.forEach(p => { p.style.strokeDashoffset = '0'; });
    steps.forEach(li => { li.classList.add('on'); li.classList.remove('dim'); });
    if (bar) bar.style.width = '100%';
    section?.classList.remove('build-active');
    section?.classList.add('build-complete');
  }

  // Initialize paths for animation
  paths.forEach(p => {
    const L = p.getTotalLength();
    p.style.strokeDasharray = L;
    p.style.strokeDashoffset = L;
    p.dataset.l = L;
  });

  if (prefersReduced) { showAll(); return; }

  // Activate animation mode (JS is working)
  section?.classList.add('build-active');
  steps.forEach(li => li.classList.add('dim'));

  // Use IntersectionObserver to track scroll progress through the section
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        // Section is visible, track scroll progress within it
        const handleScroll = () => {
          const r = section.getBoundingClientRect();
          const vh = window.innerHeight;
          // Progress from when top of section hits bottom of viewport to when bottom hits top
          const start = vh; // section top at viewport bottom
          const end = -r.height; // section bottom at viewport top
          const progress = Math.max(0, Math.min(1, (start - r.top) / (start - end)));

          // Draw house paths sequentially
          paths.forEach((p, i) => {
            const s = i / paths.length;
            const e = (i + 1) / paths.length;
            const k = Math.max(0, Math.min(1, (progress - s) / (e - s)));
            p.style.strokeDashoffset = p.dataset.l * (1 - k);
          });

          // Light up steps
          steps.forEach((li, i) => {
            const shouldBeOn = progress >= (i + 0.15) / steps.length;
            li.classList.toggle('on', shouldBeOn);
            li.classList.toggle('dim', !shouldBeOn);
          });

          // Progress bar
          if (bar) bar.style.width = (progress * 100) + '%';

          if (progress >= 1) {
            showAll();
            window.removeEventListener('scroll', handleScroll, {passive: true});
            observer.disconnect();
          }
        };
        window.addEventListener('scroll', handleScroll, {passive: true});
        handleScroll(); // Initial draw
        observer.unobserve(entry.target);
      }
    });
  }, {
    rootMargin: '0px',
    threshold: 0
  });

  if (section) observer.observe(section);

  // Safety timeout: if observer never fires within 3s, show all
  setTimeout(() => {
    if (!section?.classList.contains('build-complete')) showAll();
  }, 3000);
})();
// lightbox
const lb=document.getElementById('lb');document.querySelectorAll('.gal figure').forEach(f=>f.onclick=()=>{lb.querySelector('img').src=f.querySelector('img').src;lb.classList.add('on')});lb.onclick=()=>lb.classList.remove('on');
// form -> email app, no backend
document.getElementById('f').onsubmit=function(e){e.preventDefault();const d=new FormData(e.target);
var body='Name: '+d.get('name')+'\nPhone: '+d.get('phone')+'\nProject: '+d.get('type')+'\nLot: '+(d.get('lot')||'not provided')+'\n\n'+d.get('msg');
location.href='mailto:steve.blumer@gmail.com?subject='+encodeURIComponent('New project: '+d.get('type'))+'&body='+encodeURIComponent(body)};