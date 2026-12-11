/* Shared custom animation engine. No libraries. Each block activates only if its markup exists. */
(function(){
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,easeO=t=>1-Math.pow(1-t,3);
const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};

/* 1. reveal (observes the parent for clipped images, which IntersectionObserver cannot see) */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){(e.target._t||e.target).classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
$$('.reveal,.rv,.bars,.curve,.map,.gauge').forEach(el=>io.observe(el));
$$('.clip').forEach(el=>{const p=el.parentElement;p._t=el;io.observe(p)});
$$('[data-count]').forEach(el=>{const o=new IntersectionObserver(es=>{if(!es[0].isIntersecting)return;o.disconnect();const end=+el.dataset.count;let t0=null;const step=ts=>{t0??=ts;const p=Math.min(1,(ts-t0)/1500);el.textContent=Math.round(end*easeO(p)).toLocaleString()+(el.dataset.suf||'');if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)});o.observe(el)});

/* 2. scroll timeline */
$$('.tl').forEach(tl=>{const fill=$('.fill',tl),its=$$('.it',tl);const f=()=>{const r=tl.getBoundingClientRect(),mid=innerHeight*.6;fill.style.height=cl((mid-r.top)/r.height)*100+'%';its.forEach(it=>it.classList.toggle('on',it.getBoundingClientRect().top<mid))};addEventListener('scroll',f,{passive:true});f()});
/* 3. range before/after with idle wiggle */
$$('.ba2').forEach(b=>{const r=$('input',b);let idle=true,t0=performance.now();r.oninput=()=>{idle=false;b.style.setProperty('--p',r.value+'%')};const lp=t=>{if(idle){const v=50+30*Math.sin((t-t0)/1300);b.style.setProperty('--p',v+'%');r.value=v}requestAnimationFrame(lp)};requestAnimationFrame(lp)});
/* 4. count-up bars etc handled by CSS; lightbox helper */
})();
