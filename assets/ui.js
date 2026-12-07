/* Shared site UI: mobile menu + chat assistant. Needs <body data-site="..."> */
(function(){
const d=document,site=d.body.dataset.site,API='https://superagent-bd01ce0e.base44.app/functions/siteChat';
const CFG={blumer:{name:'Blumer Homes',hi:"Hi, I'm Steve's assistant. Ask about building, costs or timelines.",chips:['Do you build duplexes?','How do the 3 ways to build work?','Do you work outside Calgary?'],cta:['Call 403-923-0015','tel:4039230015']},
grandascension:{name:'Grand Ascension',hi:"Hi! Ask me how credit restoration works here.",chips:['When do I pay?','How does it work?','Do you serve Boston?'],cta:['Book a free review','contact.html']},
netclicks:{name:'NetClicks by Ari',hi:"Hi, I'm Ari's assistant. Ask about sites, leads or how we get paid.",chips:['How do result-based ads work?','What is Permit Watch?','Is this a fit for my business?'],cta:['Apply','apply.html']}}[site]||{name:'',hi:'Hi! How can I help?',chips:[],cta:['Contact','contact.html']};

/* ---- mobile menu ---- */
const nav=d.querySelector('header nav'),links=nav&&nav.querySelector('.links,.nl');
if(nav&&links){const b=d.createElement('button');b.className='burger';b.setAttribute('aria-label','Menu');b.setAttribute('aria-expanded','false');b.innerHTML='<i></i><i></i><i></i>';nav.appendChild(b);
  const m=d.createElement('div');m.className='mnav';m.innerHTML='<div class="mnav-in">'+[...links.querySelectorAll('a')].map((a,i)=>`<a href="${a.getAttribute('href')}" style="--i:${i}" class="${a.classList.contains('on')?'on':''}">${a.textContent}</a>`).join('')+`<a class="mnav-cta" style="--i:${links.children.length}" href="${CFG.cta[1]}">${CFG.cta[0]}</a></div>`;d.body.appendChild(m);
  const set=o=>{d.body.classList.toggle('menu-open',o);b.setAttribute('aria-expanded',o)};b.onclick=()=>set(!d.body.classList.contains('menu-open'));m.addEventListener('click',e=>{if(e.target.tagName==='A'||e.target===m)set(false)});d.addEventListener('keydown',e=>{if(e.key==='Escape')set(false)})}

/* ---- chat ---- */
const w=d.createElement('div');w.className='cw';w.innerHTML=`<button class="cw-btn" aria-label="Chat"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg><span>Ask a question</span></button>
<div class="cw-pan" role="dialog" aria-label="Chat"><div class="cw-top"><b>${CFG.name}</b><small><i></i>Usually replies instantly</small><button class="cw-x" aria-label="Close">×</button></div>
<div class="cw-log"></div><div class="cw-chips">${CFG.chips.map(c=>`<button>${c}</button>`).join('')}</div>
<form class="cw-in"><input placeholder="Type a question…" maxlength="500" aria-label="Message"><button aria-label="Send">➤</button></form><div class="cw-note">AI assistant. For anything important, <a href="${CFG.cta[1]}">${CFG.cta[0].toLowerCase()}</a>.</div></div>`;
d.body.appendChild(w);
const log=w.querySelector('.cw-log'),inp=w.querySelector('input'),hist=JSON.parse(sessionStorage.getItem('cw-'+site)||'[]');
const add=(r,t)=>{const p=d.createElement('div');p.className='m '+r;p.textContent=t;log.appendChild(p);log.scrollTop=log.scrollHeight;return p};
if(!hist.length)add('assistant',CFG.hi);else hist.forEach(m=>add(m.role,m.content));
const open=o=>{w.classList.toggle('open',o);if(o)setTimeout(()=>inp.focus(),200)};
w.querySelector('.cw-btn').onclick=()=>open(true);w.querySelector('.cw-x').onclick=()=>open(false);
async function send(t){t=t.trim();if(!t)return;w.querySelector('.cw-chips').style.display='none';add('user',t);hist.push({role:'user',content:t});inp.value='';
  const ty=add('assistant typing','');ty.innerHTML='<i></i><i></i><i></i>';
  try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({site,messages:hist})});const j=await r.json();ty.remove();const msg=j.reply||'Sorry, try the contact page.';add('assistant',msg);hist.push({role:'assistant',content:msg})}
  catch(e){ty.remove();add('assistant',"I can't connect right now. Please use the contact page.")}
  sessionStorage.setItem('cw-'+site,JSON.stringify(hist.slice(-20)))}
w.querySelector('form').onsubmit=e=>{e.preventDefault();send(inp.value)};w.querySelectorAll('.cw-chips button').forEach(c=>c.onclick=()=>send(c.textContent));
})();
/* smooth inertia scroll, same settings Azends uses (Lenis lerp .1) */
(function(){if(matchMedia('(prefers-reduced-motion: reduce)').matches||matchMedia('(pointer:coarse)').matches)return;const s=document.createElement('script');s.src='https://unpkg.com/lenis@1.1.13/dist/lenis.min.js';s.onload=()=>{const l=new Lenis({lerp:.1});const raf=t=>{l.raf(t);requestAnimationFrame(raf)};requestAnimationFrame(raf);window.__lenis=l};document.head.appendChild(s)})();
