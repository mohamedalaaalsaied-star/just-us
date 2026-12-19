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
function tone(f,d=.12,type='sine',v=.15,t0=0,f2){if(!LS.get('sound',true))return;v*=LS.get('vol',.8);if(v<=0)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();const t=ac.currentTime+t0,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.03)}catch(e){}}
/* haptics: a light tick on taps, stronger on wins (Android; iPhone ignores vibrate) */
function buzz(p){if(!LS.get('haptic',true))return;try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}}
/* iPhone has no web vibration: there, good/bad/win also pulse the screen and sound a bit louder */
const HAS_BUZZ='vibrate' in navigator;
function pulse(kind){if(RM)return;let e=document.getElementById('pulse');if(!e){e=document.createElement('div');e.id='pulse';document.body.appendChild(e)}
 e.className='';void e.offsetWidth;e.className='on '+kind;
 if(kind==='bad'){const sc=document.querySelector('.screen.on .wrap');if(sc){sc.classList.remove('jolt');void sc.offsetWidth;sc.classList.add('jolt')}}}
const feel=(kind,pat)=>{if(HAS_BUZZ&&LS.get('haptic',true))buzz(pat);else pulse(kind)};
const LOUD=HAS_BUZZ?1:1.35;
const sfx={
 tap:()=>{buzz(8);tone(700,.06,'triangle',.07)},
 tick:()=>tone(1500,.025,'square',.03),
 good:()=>{feel('good',[12,40,18]);[523,659,784,1047].forEach((f,i)=>tone(f,.2,'triangle',.11*LOUD,i*.08))},
 bad:()=>{feel('bad',[40,30,40]);tone(260,.3,'sawtooth',.05*LOUD,0,130)},
 win:()=>{feel('win',[30,50,30,50,70]);[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,.25,'triangle',.11*LOUD,i*.12))},
 flip:()=>{buzz(6);tone(420,.1,'sine',.08,0,900)},
 pop:()=>{buzz(12);tone(320,.14,'sine',.12,0,1100)},
 whoosh:()=>{buzz(10);tone(200,.35,'sine',.07,0,1400)},
 ping:()=>[880,1320].forEach((f,i)=>tone(f,.15,'sine',.09,i*.09))
};

/* soft background music, made on the phone (no files): slow warm chords + a little bell.
   music.set(volume 0..1) — 0 stops it. Starts after the first tap (browsers require that). music.hold(bool) pauses it while a song plays. */
const music=(()=>{let ctx,out,timer=null,step=0,held=false;
 const CH=[[220,277.2,329.6,440],[174.6,220,261.6,349.2],[196,246.9,293.7,392],[164.8,207.7,246.9,329.6]];
 function chord(t){const c=CH[Math.floor(step/2)%CH.length];step++;
  c.forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=i?'sine':'triangle';o.frequency.value=f/(i?1:2);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.05/(i+1),t+1.2);g.gain.exponentialRampToValueAtTime(.0001,t+4.4);o.connect(g).connect(out);o.start(t);o.stop(t+4.5)});
  if(Math.random()<.6){const b=ctx.createOscillator(),g=ctx.createGain();b.type='sine';b.frequency.value=c[Math.floor(Math.random()*4)]*2;g.gain.setValueAtTime(.0001,t+1);g.gain.exponentialRampToValueAtTime(.03,t+1.05);g.gain.exponentialRampToValueAtTime(.0001,t+2.6);b.connect(g).connect(out);b.start(t+1);b.stop(t+2.7)}}
 function start(){if(timer||held)return;try{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(!out){out=ctx.createGain();const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1400;out.connect(lp).connect(ctx.destination)}
  if(ctx.state==='suspended')ctx.resume();out.gain.value=LS.get('mvol',0);chord(ctx.currentTime+.05);timer=setInterval(()=>chord(ctx.currentTime+.05),4000)}catch(e){}}
 function stop(){clearInterval(timer);timer=null}
 function set(v){LS.set('mvol',v);if(out)out.gain.value=v;if(v>0)start();else stop()}
 addEventListener('pointerdown',()=>{if(LS.get('mvol',0)>0&&!timer)start()},{once:false,passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(LS.get('mvol',0)>0&&ctx)start()});
 /* hold(true): a real song is playing (نسمع سوا / نتفرج سوا), keep quiet until hold(false) */
 function hold(h){h=!!h;if(h===held)return;held=h;if(h)stop();else if(LS.get('mvol',0)>0&&ctx)start()}
 return{set,start,stop,hold}})();

/* look: colour theme (shared by the two of you) and text size (this phone) */
let bgCol='#ff6b88';
const THEMES={rose:'ليل أنيق',sky:'سماوي',gold:'ذهبي',night:'ليلي',day:'نهاري'};
function setTheme(t){if(!THEMES[t])t='rose';document.documentElement.dataset.theme=t;LS.set('theme',t);
 bgCol={rose:'#ff6b88',sky:'#4dabf7',gold:'#ffa94d',night:'#9775fa',day:'#f06595'}[t];const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()||'#16070d'}
function setZoom(z){LS.set('zoom',z);document.documentElement.style.setProperty('--z',z)}
setTheme(LS.get('theme','rose'));setZoom(LS.get('zoom',1));

/* screens */
function go(id){document.body.dataset.scr=id;const sh=document.getElementById('sheet');if(sh&&id!=='play')sh.classList.remove('on');document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id===id));const el=$('#'+id);if(el)el.scrollTop=0}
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
/* the floating hearts behind every screen are off in the calm «ليل أنيق» look */
function startBg(){return;const c=$('#bg'),x=c.getContext('2d');let W,H,P=[];
 function rs(){const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0)}
 rs();addEventListener('resize',rs);
 for(let i=0;i<22;i++)P.push({x:Math.random()*W,y:Math.random()*H,s:6+Math.random()*16,v:8+Math.random()*22,a:.05+Math.random()*.14,w:Math.random()*6,h:Math.random()<.25});
 function hp(px,py,s){x.beginPath();x.moveTo(px,py+s*.3);x.bezierCurveTo(px,py,px-s*.5,py,px-s*.5,py+s*.3);x.bezierCurveTo(px-s*.5,py+s*.6,px,py+s*.8,px,py+s);x.bezierCurveTo(px,py+s*.8,px+s*.5,py+s*.6,px+s*.5,py+s*.3);x.bezierCurveTo(px+s*.5,py,px,py,px,py+s*.3);x.fill()}
 let last=performance.now();
 function f(t){const dt=Math.min(.05,(t-last)/1000);last=t;x.clearRect(0,0,W,H);for(const p of P){if(!RM){p.y-=p.v*dt;p.w+=dt}if(p.y<-30){p.y=H+20;p.x=Math.random()*W}x.globalAlpha=p.a;x.fillStyle=p.h?'#ffc857':bgCol;hp(p.x+Math.sin(p.w)*12,p.y,p.s)}x.globalAlpha=1;if(!RM)requestAnimationFrame(f)}
 requestAnimationFrame(f)}

/* confetti(n, originX 0..1, originY 0..1) */
const confetti=(()=>{let c,x,P=[],run=false,W,H;
 function init(){c=$('#fx');x=c.getContext('2d');const rs=()=>{const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0)};rs();addEventListener('resize',rs)}
 const cols=['#ff4d6d','#ffc857','#fff','#ff8fa3','#7dffb0','#ffd6de'];
 function loop(){x.clearRect(0,0,W,H);P=P.filter(p=>p.l>0&&p.y<H+40);for(const p of P){p.vy+=.25;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;p.l--;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.globalAlpha=Math.min(1,p.l/40);if(p.h){x.scale(p.s/12,p.s/12);x.beginPath();x.moveTo(0,-3);x.bezierCurveTo(-6,-9,-12,-2,0,8);x.bezierCurveTo(12,-2,6,-9,0,-3);x.fill()}else x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);x.restore()}if(P.length)requestAnimationFrame(loop);else{run=false;x.clearRect(0,0,W,H)}}
 return(n=120,ox=.5,oy=.4)=>{if(RM)return;n=Math.round(n*.35);if(!c)init();for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=4+Math.random()*9;P.push({x:W*ox,y:H*oy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-6,r:Math.random()*6,vr:(Math.random()-.5)*.3,s:8+Math.random()*9,c:rnd(cols),h:Math.random()<.4,l:110+Math.random()*80})}if(!run){run=true;requestAnimationFrame(loop)}}})();

/* floating reaction (emoji or svg string) from bottom */
function fly(sym){if(RM){toast(sym);return}const e=document.createElement('div');e.className='fly';e.textContent=sym;e.style.left=(20+Math.random()*60)+'vw';e.style.bottom='90px';e.style.setProperty('--dx',(Math.random()*80-40)+'px');document.body.appendChild(e);setTimeout(()=>e.remove(),2700)}

/* score bar for two seats: scoreBar([a,b], activeSeat, names). A score that went up counts up and bumps. */
const sbLast={};
function scoreBar(sc,act,names){const k=names.join('|'),was=sbLast[k]||[0,0];sbLast[k]=sc.slice();
 const h=`<div class="sb">${[0,1].map(i=>`<div class="sp ${act===i?'act':''}" style="--pc:${color(i)}"><i></i><span>${esc(names[i])}</span><b ${sc[i]>was[i]?`data-from="${was[i]}" data-to="${sc[i]}"`:''}>${sc[i]>was[i]?was[i]:sc[i]}</b></div>`).join('<span class="vs">ضد</span>')}</div>`;
 if(sc[0]>was[0]||sc[1]>was[1])setTimeout(countUp,350);return h}
function countUp(){document.querySelectorAll('.sp b[data-to]').forEach(b=>{const a=+b.dataset.from,z=+b.dataset.to;b.removeAttribute('data-to');
 if(RM){b.textContent=z;return}const t0=performance.now(),D=Math.min(900,250+(z-a)*120);b.classList.add('bump');
 const f=t=>{const k=Math.min(1,(t-t0)/D);b.textContent=Math.round(a+(z-a)*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f);else sfx.tick()};requestAnimationFrame(f);setTimeout(()=>b.classList.remove('bump'),700)})}

/* ---------- the "show" moments (shared by all games) ---------- */
/* countdown(n): big 3-2-1 over the screen, resolves when done (~0.8s a number) */
function countdown(n=3){return new Promise(res=>{if(RM){res();return}const o=document.createElement('div');o.className='cdown';document.body.appendChild(o);
 let k=n;const step=()=>{if(k===0){o.innerHTML='<b class="go">❤</b>';sfx.whoosh();setTimeout(()=>{o.classList.add('out');setTimeout(()=>o.remove(),300);res()},380);return}
  o.innerHTML=`<b>${k.toLocaleString('ar-EG')}</b>`;tone(k===1?880:660,.09,'triangle',.1);buzz(10);k--;setTimeout(step,640)};step()})}
/* revealGate(): one per game. gate(key, rerender) is false the first time a key is seen (it plays the
   countdown, then calls rerender) and true afterwards. A key seen while the game opens late is shown at once. */
function revealGate(){const done=new Set();let run=null,born=Date.now();
 return(key,rerender,n=3)=>{if(done.has(key))return true;if(Date.now()-born<600){done.add(key);return true}
  if(run===key)return false;run=key;countdown(n).then(()=>{done.add(key);run=null;rerender()});return false}}
/* burst(el|{x,y}, n): hearts fly out of a point */
function burst(at,n=16,sym){if(RM)return;let x=innerWidth/2,y=innerHeight/2;if(at&&at.getBoundingClientRect){const r=at.getBoundingClientRect();x=r.left+r.width/2;y=r.top+r.height/2}else if(at&&at.x!=null){x=at.x;y=at.y}
 for(let i=0;i<n;i++){const e=document.createElement('i');e.className='hb';const a=Math.PI*2*i/n+Math.random()*.4,d=70+Math.random()*90;
  e.style.cssText=`left:${x}px;top:${y}px;--dx:${Math.cos(a)*d}px;--dy:${Math.sin(a)*d-40}px;--r:${Math.random()*90-45}deg;--s:${.6+Math.random()*.7};animation-delay:${Math.random()*80}ms`;
  e.innerHTML=sym?`<span>${sym}</span>`:heart(['#ff4d6d','#ffc857','#ff8fa3','#fff'][i%4]);document.body.appendChild(e);setTimeout(()=>e.remove(),1300)}}
/* say(text): the game's "host" line under the title (one line, changes with what happens) */
let sayT;function say(t,mood){const m=document.getElementById('mc');if(!m)return;clearTimeout(sayT);if(!t){m.classList.remove('on');return}
 m.className='mc';void m.offsetWidth;m.textContent=t;m.className='mc on '+(mood||'');sayT=setTimeout(()=>m.classList.remove('on'),4200)}
/* pick(lines): a random line, {names} filled by the caller */
const line=a=>a[Math.floor(Math.random()*a.length)];

/* normalize Arabic answers for comparison */
const norm=s=>String(s).trim().toLowerCase().replace(/[ً-ْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/^ال/,'').replace(/\s+/g,' ');

async function copy(text){try{await navigator.clipboard.writeText(text);toast('اتنسخ');return true}catch(e){toast('انسخه يدوي');return false}}

window.UI={$,esc,rnd,shuffle,seeded,RM,LS,sfx,tone,buzz,music,THEMES,setTheme,setZoom,go,toast,modal,closeModal,HEART,heart,color,shrink,startBg,confetti,fly,scoreBar,norm,copy,countdown,revealGate,burst,say,line,pulse};
})();
