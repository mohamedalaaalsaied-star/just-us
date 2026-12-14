/* core.js — shared helpers, design-system behaviour and effects.
   Exposes window.UI. No game logic here. */
(function(){
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd=(a,r=Math.random)=>a[Math.floor(r()*a.length)];
const shuffle=(a,r=Math.random)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
/* seeded RNG (mulberry32): same seed => same sequence on both phones */
const seeded=seed=>{let t=(typeof seed==='string'?[...seed].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261):seed)>>>0;return()=>{t+=0x6D2B79F5;let r=Math.imul(t^t>>>15,1|t);r^=r+Math.imul(r^r>>>7,61|r);return((r^r>>>14)>>>0)/4294967296}};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* local (this phone only) storage */
const LSP='cg.'+(new URLSearchParams(location.search).get('p')||'');
const LS={get(k,d){try{const v=localStorage.getItem(LSP+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(LSP+k,JSON.stringify(v));return true}catch(e){return false}},del(k){try{localStorage.removeItem(LSP+k)}catch(e){}}};

/* sound (WebAudio synth, no files) */
let ac;
function tone(f,d=.12,type='sine',v=.15,t0=0,f2){if(!LS.get('sound',true))return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();const t=ac.currentTime+t0,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.03)}catch(e){}}
const sfx={
 tap:()=>tone(700,.06,'triangle',.07),
 tick:()=>tone(1500,.025,'square',.03),
 good:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.2,'triangle',.11,i*.08)),
 bad:()=>tone(260,.3,'sawtooth',.05,0,130),
 win:()=>[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,.25,'triangle',.11,i*.12)),
 flip:()=>tone(420,.1,'sine',.08,0,900),
 pop:()=>tone(320,.14,'sine',.12,0,1100),
 ping:()=>[880,1320].forEach((f,i)=>tone(f,.15,'sine',.09,i*.09))
};

/* screens */
function go(id){document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id===id));const el=$('#'+id);if(el)el.scrollTop=0}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2400)}
/* modal(html, [{t:'label', c:'gold|ghost', f:fn, keep:true}]) */
function modal(html,btns=[{t:'تمام'}]){const m=$('#modal');m.querySelector('.mcn').innerHTML=html;const b=m.querySelector('.mb');b.innerHTML='';btns.forEach(x=>{const e=document.createElement('button');e.className='btn '+(x.c||'');e.textContent=x.t;e.onclick=()=>{sfx.tap();if(x.keep){x.f&&x.f();return}closeModal();x.f&&x.f()};b.appendChild(e)});m.classList.add('on')}
function closeModal(){$('#modal').classList.remove('on')}

const HEART='<path d="M12 21C6 16.6 2 13.2 2 8.6 2 5.5 4.4 3 7.4 3c1.9 0 3.6 1 4.6 2.6C13 4 14.7 3 16.6 3 19.6 3 22 5.5 22 8.6c0 4.6-4 8-10 12.4z"/>';
const heart=(c='currentColor',attr='')=>`<svg viewBox="0 0 24 24" fill="${c}" ${attr}>${HEART}</svg>`;
const color=i=>i?'var(--p1)':'var(--p0)';

/* image -> small JPEG dataURL (keeps sync messages small) */
function shrink(file,max=520,q=.72){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',q))};im.onerror=rej;im.src=r.result};r.onerror=rej;r.readAsDataURL(file)})}

/* background floating hearts */
function startBg(){const c=$('#bg'),x=c.getContext('2d');let W,H,P=[];
 function rs(){const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0)}
 rs();addEventListener('resize',rs);
 for(let i=0;i<22;i++)P.push({x:Math.random()*W,y:Math.random()*H,s:6+Math.random()*16,v:8+Math.random()*22,a:.05+Math.random()*.14,w:Math.random()*6,h:Math.random()<.25});
 function hp(px,py,s){x.beginPath();x.moveTo(px,py+s*.3);x.bezierCurveTo(px,py,px-s*.5,py,px-s*.5,py+s*.3);x.bezierCurveTo(px-s*.5,py+s*.6,px,py+s*.8,px,py+s);x.bezierCurveTo(px,py+s*.8,px+s*.5,py+s*.6,px+s*.5,py+s*.3);x.bezierCurveTo(px+s*.5,py,px,py,px,py+s*.3);x.fill()}
 let last=performance.now();
 function f(t){const dt=Math.min(.05,(t-last)/1000);last=t;x.clearRect(0,0,W,H);for(const p of P){if(!RM){p.y-=p.v*dt;p.w+=dt}if(p.y<-30){p.y=H+20;p.x=Math.random()*W}x.globalAlpha=p.a;x.fillStyle=p.h?'#ffc857':'#ff6b88';hp(p.x+Math.sin(p.w)*12,p.y,p.s)}x.globalAlpha=1;if(!RM)requestAnimationFrame(f)}
 requestAnimationFrame(f)}

/* confetti(n, originX 0..1, originY 0..1) */
const confetti=(()=>{let c,x,P=[],run=false,W,H;
 function init(){c=$('#fx');x=c.getContext('2d');const rs=()=>{const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0)};rs();addEventListener('resize',rs)}
 const cols=['#ff4d6d','#ffc857','#fff','#ff8fa3','#7dffb0','#ffd6de'];
 function loop(){x.clearRect(0,0,W,H);P=P.filter(p=>p.l>0&&p.y<H+40);for(const p of P){p.vy+=.25;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;p.l--;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.globalAlpha=Math.min(1,p.l/40);if(p.h){x.scale(p.s/12,p.s/12);x.beginPath();x.moveTo(0,-3);x.bezierCurveTo(-6,-9,-12,-2,0,8);x.bezierCurveTo(12,-2,6,-9,0,-3);x.fill()}else x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);x.restore()}if(P.length)requestAnimationFrame(loop);else{run=false;x.clearRect(0,0,W,H)}}
 return(n=120,ox=.5,oy=.4)=>{if(RM)return;if(!c)init();for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=4+Math.random()*9;P.push({x:W*ox,y:H*oy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-6,r:Math.random()*6,vr:(Math.random()-.5)*.3,s:8+Math.random()*9,c:rnd(cols),h:Math.random()<.4,l:110+Math.random()*80})}if(!run){run=true;requestAnimationFrame(loop)}}})();

/* floating reaction (emoji or svg string) from bottom */
function fly(sym){if(RM){toast(sym);return}const e=document.createElement('div');e.className='fly';e.textContent=sym;e.style.left=(20+Math.random()*60)+'vw';e.style.bottom='90px';e.style.setProperty('--dx',(Math.random()*80-40)+'px');document.body.appendChild(e);setTimeout(()=>e.remove(),2700)}

/* score bar for two seats: scoreBar([a,b], activeSeat, names) */
function scoreBar(sc,act,names){return `<div class="sb">${[0,1].map(i=>`<div class="sp ${act===i?'act':''}" style="--pc:${color(i)}"><i></i><span>${esc(names[i])}</span><b>${sc[i]}</b></div>`).join('<span class="vs">ضد</span>')}</div>`}

/* normalize Arabic answers for comparison */
const norm=s=>String(s).trim().toLowerCase().replace(/[ً-ْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/^ال/,'').replace(/\s+/g,' ');

async function copy(text){try{await navigator.clipboard.writeText(text);toast('اتنسخ');return true}catch(e){toast('انسخه يدوي');return false}}

window.UI={$,esc,rnd,shuffle,seeded,RM,LS,sfx,tone,go,toast,modal,closeModal,HEART,heart,color,shrink,startBg,confetti,fly,scoreBar,norm,copy};
})();
