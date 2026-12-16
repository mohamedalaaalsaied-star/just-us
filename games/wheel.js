/* games/wheel.js — "عجلة الحظ" online.
   The player whose turn it is spins; the spinner's phone draws the result and writes it to state,
   then both phones play the same animation (same from/to/duration/overshoot) and land on the same segment.
   Shared state keys (scope g.wheel):
     turn: seat allowed to spin (default 0)
     spin: {n, by, seg, cat, id, text|null, author|null, segs:[cat ids], from, rot, dur, ov, at}
           n = spin counter; rot = final rotation in degrees (clockwise); text/author only for custom items
     resolved: n of the last spin that was finished (done or skipped)
     used: [item ids already drawn]   (written by the spinner only)
     done0 / done1: hearts earned (challenges done)
     custom0 / custom1: [{id, text}] custom challenges written by each seat (each seat writes only its own key) */
(function(){
const FB=[
 {id:'bold',name:'سؤال جريء',icon:'🔥',items:[{id:'fb1',text:'إيه أول حاجة لفتت نظرك في {حبيبتك|حبيبك}؟'}]},
 {id:'fun',name:'تحدي مضحك',icon:'😂',items:[{id:'fb2',text:'{غني|غني} أغنية بصوت كرتون لمدة 10 ثواني'}]},
 {id:'romantic',name:'مهمة رومانسية',icon:'💌',items:[{id:'fb3',text:'{قول|قولي} 3 حاجات {بتحبها|بتحبيها} في {حبيبتك|حبيبك}'}]}];
const PAL={bold:'#ae3ec9',fun:'#f59f00',romantic:'#f03e5e',custom:'#4c6ef5'};
const SHORT={bold:'جريء',fun:'تحدي',romantic:'رومانسي',custom:'تحدياتكم'};
const mix=(hex,k)=>{const n=parseInt(hex.slice(1),16),c=[n>>16,n>>8&255,n&255].map(v=>Math.round(k>0?v+(255-v)*k:v*(1+k)));return'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')};
const R=170,P=a=>[Math.sin(a*Math.PI/180),-Math.cos(a*Math.PI/180)];
let stop=null;

Game.register({
 id:'wheel',soloTurn:'turn',order:2,title:'عجلة الحظ',desc:'لفّوا العجلة: جريء، تحدي مضحك، رومانسي، أو تحدياتكم',
 colors:['#f59e0b','#d9480f'],content:'wheel',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><circle cx="24" cy="26" r="17"/><path d="M24 9v34M7 26h34M12 14l24 24M36 14L12 38" stroke-width="2"/><circle cx="24" cy="26" r="4" fill="#fff"/><path d="M20 3h8l-4 6z" fill="#fff"/></svg>',
 css:`
.wh-turn{text-align:center;margin:-4px 0 2px;min-height:30px}
.wh-turn .chip{font-size:15px;padding:5px 16px;transition:.3s}
.wh-w{position:relative;width:min(86vw,340px);aspect-ratio:1;margin:6px auto 10px;touch-action:none}
.wh-w::before{content:'';position:absolute;inset:7%;border-radius:50%;box-shadow:0 0 70px 8px rgba(255,77,109,.35),0 30px 50px -12px rgba(0,0,0,.7);transition:box-shadow .5s}
.wh-spin::before{box-shadow:0 0 90px 18px rgba(255,200,87,.45),0 30px 50px -12px rgba(0,0,0,.7)}
.wh-d,.wh-o{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.wh-d{will-change:transform}
.wh-o{pointer-events:none}
.wh-d text{font-family:Lalezar,Cairo,sans-serif;fill:#fff;paint-order:stroke;stroke:rgba(0,0,0,.25);stroke-width:3px}
.wh-hl{fill:#fff;fill-opacity:0;pointer-events:none}
.wh-hl.on{animation:whhl .45s 6 alternate ease-in-out}
@keyframes whhl{to{fill-opacity:.45}}
.wh-b{fill:#fff3c4;animation:whbl 1.6s infinite ease-in-out;animation-delay:calc(var(--i) * -.8s)}
@keyframes whbl{50%{fill:#7a3b12}}
.wh-spin .wh-b{animation:whch .6s infinite linear;animation-delay:calc(var(--k) * -.025s)}
@keyframes whch{0%,30%{fill:#fff}31%,100%{fill:#8a4a14}}
.wh-won .wh-b{animation:whfl .22s 10 alternate}
@keyframes whfl{from{fill:#fff}to{fill:#ff4d6d}}
.wh-hub{position:absolute;left:50%;top:50%;width:23%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff6d6,#ffc857 45%,#d9480f);box-shadow:0 6px 16px rgba(0,0,0,.45),inset 0 -4px 8px rgba(0,0,0,.25),0 0 0 5px rgba(58,21,5,.35);display:grid;place-items:center;color:#3a1505;font:24px Lalezar,sans-serif;transition:transform .2s var(--ease)}
.wh-hub svg{width:46%}
.wh-hub:active{transform:translate(-50%,-50%) scale(.9)}
.wh-hub.go{animation:whpu 1.5s infinite}
@keyframes whpu{0%,100%{box-shadow:0 6px 16px rgba(0,0,0,.45),0 0 0 5px rgba(58,21,5,.35),0 0 0 0 rgba(255,200,87,.7)}60%{box-shadow:0 6px 16px rgba(0,0,0,.45),0 0 0 5px rgba(58,21,5,.35),0 0 0 22px rgba(255,200,87,0)}}
.wh-a{min-height:150px}
.wh-hint{text-align:center;color:var(--mute);font-size:14px;margin:8px 0 0}
.wh-rc{position:relative;border-radius:26px;padding:18px 18px 16px;text-align:center;background:linear-gradient(160deg,var(--cc),rgba(22,7,13,.6) 95%);border:1.5px solid rgba(255,255,255,.25);box-shadow:0 18px 40px -12px var(--cc);animation:whin .75s var(--ease) both;transform-origin:50% 0}
@keyframes whin{from{opacity:0;transform:perspective(700px) rotateX(-75deg) scale(.7)}}
.wh-rc .ic{font-size:46px;line-height:1;display:inline-block;animation:whbo 1s var(--ease) .25s both}
@keyframes whbo{from{transform:scale(0) rotate(-40deg)}}
.wh-rc .cn{font:22px Lalezar,sans-serif;margin:6px 0 2px}
.wh-rc .tx{font-size:21px;font-weight:800;line-height:1.5;margin:8px 0 6px}
.wh-rc .by{font-size:13px;opacity:.85}
.wh-rc .row{justify-content:center;margin-top:12px}
.wh-cl{display:grid;gap:6px;max-height:34vh;overflow:auto;margin-top:10px;text-align:start}
.wh-cl div{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:var(--card);font-size:14px}
.wh-cl span{flex:1}
.wh-cl small{font-weight:800}
.wh-cl button{width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,.1);flex:none}
.wh-add{display:flex;justify-content:center;margin-top:14px}`,

 mount(ctx){
  const UI=ctx.ui,{esc,sfx,confetti,heart,modal,toast}=UI;
  const CATS=(((ctx.content&&ctx.content.categories)||[]).filter(c=>c&&c.items&&c.items.length));
  if(!CATS.length)CATS.push(...FB);
  const CUS={id:'custom',name:'تحدياتكم',icon:'✍️',items:[]};
  const catBy=id=>id==='custom'?CUS:(CATS.find(c=>c.id===id)||CATS[0]);
  const colOf=id=>PAL[id]||catBy(id).color||'#ff4d6d';
  const itemBy={};CATS.forEach(c=>c.items.forEach(it=>itemBy[it.id]=it));
  const customs=s=>[0,1].flatMap(i=>(s['custom'+i]||[]).map(x=>({...x,by:i})));
  const layoutFor=s=>{const ids=CATS.map(c=>c.id);if(customs(s).length)ids.push('custom');let o=[];while(o.length<8)o=o.concat(ids);return o};
  const turnOf=s=>s.turn??0;
  const pendingOf=s=>!!(s.spin&&s.resolved!==s.spin.n);

  let sig='',raf=0,fl=0,animN=null,seenN,celebrated=null,flap=0,flapV=0,lastTick=0,prevDone=null;

  ctx.el.innerHTML=`<div id="whsb"></div><div class="wh-turn" id="wht"></div>
   <div class="wh-w" id="whw"><svg class="wh-d" id="whd" viewBox="-200 -200 400 400"></svg><svg class="wh-o" id="who" viewBox="-200 -200 400 400"></svg><button class="wh-hub" id="whh" aria-label="لف العجلة"></button></div>
   <div class="wh-a" id="wha"></div>
   <div class="wh-add"><button class="btn ghost sm" id="whc">✍️ تحدياتكم <span id="whcn"></span></button></div>`;
  const $=s=>ctx.el.querySelector(s),W=$('#whw'),D=$('#whd'),O=$('#who');
  const segEls=()=>D.querySelectorAll('.wh-hl');

  /* ---------- drawing ---------- */
  function drawOverlay(){
   const bulbs=Array.from({length:24},(_,k)=>{const[x,y]=P(k*15);return`<circle class="wh-b" style="--i:${k%2};--k:${k}" cx="${(x*183).toFixed(1)}" cy="${(y*183).toFixed(1)}" r="4.6"/>`}).join('');
   O.innerHTML=`<defs><linearGradient id="whgr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#d9480f"/><stop offset="1" stop-color="#ffc857"/></linearGradient>
    <radialGradient id="whgl" cx=".35" cy=".25" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="whpg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d6"/><stop offset="1" stop-color="#f08c00"/></linearGradient></defs>
    <circle r="${R}" fill="url(#whgl)"/>
    <circle r="183" fill="none" stroke="url(#whgr)" stroke-width="22"/>
    <circle r="172" fill="none" stroke="rgba(58,21,5,.55)" stroke-width="3"/>${bulbs}
    <g id="whf" transform="rotate(0 0 -197)"><path d="M-15 -199 Q0 -218 15 -199 L2 -150 Q0 -146 -2 -150 Z" fill="url(#whpg)" stroke="#7a2b00" stroke-width="2.5" stroke-linejoin="round" style="filter:drop-shadow(0 4px 4px rgba(0,0,0,.5))"/><circle cy="-197" r="5" fill="#7a2b00"/></g>`;
  }
  function drawWheel(segs){
   const N=segs.length,S=360/N,f=v=>v.toFixed(2);
   const grads=[...new Set(segs)].map(id=>{const c=colOf(id);return`<radialGradient id="whs-${id}" cx="0" cy="0" r="${R}" gradientUnits="userSpaceOnUse"><stop offset=".15" stop-color="${mix(c,.35)}"/><stop offset=".75" stop-color="${c}"/><stop offset="1" stop-color="${mix(c,-.3)}"/></radialGradient>`}).join('');
   let body='';
   segs.forEach((id,i)=>{const a0=i*S,[x0,y0]=P(a0),[x1,y1]=P(a0+S),d=`M0 0L${f(x0*R)} ${f(y0*R)}A${R} ${R} 0 0 1 ${f(x1*R)} ${f(y1*R)}Z`,c=catBy(id);
    body+=`<path d="${d}" fill="url(#whs-${id})" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><path class="wh-hl" d="${d}"/>
     <g transform="rotate(${f(a0+S/2)})"><text y="${-R*.8}" text-anchor="middle" dominant-baseline="central" font-size="${N>9?24:28}" style="stroke:none">${c.icon||'❤'}</text>
     <g transform="rotate(-90)"><text x="${R*.47}" text-anchor="middle" dominant-baseline="central" font-size="${N>9?17:20}">${esc(SHORT[id]||c.name)}</text></g></g>`});
   const pegs=segs.map((_,i)=>{const[x,y]=P(i*S);return`<circle cx="${f(x*(R-7))}" cy="${f(y*(R-7))}" r="4.5" fill="#ffe08a" stroke="#7a2b00" stroke-width="1.5"/>`}).join('');
   D.innerHTML=`<defs>${grads}</defs><circle r="${R+2}" fill="#3a1505"/>${body}${pegs}<circle r="44" fill="rgba(0,0,0,.25)"/>`;
   sig=segs.join();
  }
  const setRot=r=>{D.style.transform=`rotate(${r.toFixed(2)}deg)`};

  /* ---------- physics: wind-up, friction slow-down, small overshoot, settle ---------- */
  const WU=320,ST=650;
  function angleAt(sp,t){
   const{from,rot:to,dur,ov}=sp;
   if(t<=0)return from;
   if(t<WU)return from-9*Math.sin(t/WU*Math.PI/2);
   const mainEnd=dur-ST;
   if(t<mainEnd){const p=(t-WU)/(mainEnd-WU),e=1-Math.pow(1-p,3.4);return from-9+(to+ov-from+9)*e}
   if(t<dur){const q=(t-mainEnd)/ST;return to+ov-ov*(.5-.5*Math.cos(Math.PI*q))}
   return to;
  }
  function kick(){flap=Math.max(-32,flap-16);flapV=0;const n=performance.now();if(n-lastTick>40){lastTick=n;sfx.tick()}}
  function stepFlap(){flapV+=-flap*.3-flapV*.32;flap+=flapV;if(Math.abs(flap)<.05&&Math.abs(flapV)<.05){flap=0;flapV=0}const e=$('#whf');if(e)e.setAttribute('transform',`rotate(${flap.toFixed(2)} 0 -197)`)}
  function flapLoop(){cancelAnimationFrame(fl);const go=()=>{stepFlap();if(flap||animN!=null)fl=requestAnimationFrame(go)};fl=requestAnimationFrame(go)}

  function animate(sp,offset){
   cancelAnimationFrame(raf);animN=sp.n;W.classList.add('wh-spin');W.classList.remove('wh-won');
   if(sig!==sp.segs.join())drawWheel(sp.segs);
   segEls().forEach(e=>e.classList.remove('on'));
   const S=360/sp.segs.length,t0=performance.now()-offset;let last=Math.floor(angleAt(sp,offset)/S);
   setRot(angleAt(sp,offset));flapLoop();render(ctx.state);
   const loop=now=>{const t=now-t0,a=angleAt(sp,t);setRot(a);const b=Math.floor(a/S);if(b!==last){last=b;kick()}
    if(t<sp.dur)raf=requestAnimationFrame(loop);else land(sp)};
   raf=requestAnimationFrame(loop);
  }
  function land(sp){
   animN=null;setRot(sp.rot);W.classList.remove('wh-spin');
   const s=ctx.state;
   if(s.spin&&s.spin.n===sp.n&&pendingOf(s)){
    /* hit-stop: the wheel rests for a beat, then the winning slice lights up */
    const glow=()=>{W.classList.add('wh-won');const h=segEls()[sp.seg];if(h){h.classList.remove('on');void h.getBoundingClientRect();h.classList.add('on')}
     if(celebrated!==sp.n){celebrated=sp.n;sfx.win();const r=W.getBoundingClientRect();confetti(130,(r.left+r.width/2)/innerWidth,(r.top+r.height*.25)/innerHeight);ctx.ui.burst({x:r.left+r.width/2,y:r.top+r.height*.3},14)}};
    if(celebrated!==sp.n){ctx.ui.tone(220,.08,'sine',.08);setTimeout(()=>{if(ctx.el.isConnected){glow();render(ctx.state)}},420)}else glow();
   }
   render(s);
  }

  /* ---------- actions ---------- */
  function spin(power){
   const s=ctx.state;if(animN!=null||pendingOf(s)||turnOf(s)!==ctx.me)return;
   const segs=layoutFor(s),N=segs.length,S=360/N,r=Math.random;
   const seg=Math.floor(r()*N),f=.2+r()*.6,cat=segs[seg];
   let used=(s.used||[]).slice(),id,text=null,author=null;
   const draw=list=>{let pool=list.filter(x=>!used.includes(x.id));if(!pool.length){used=used.filter(u=>!list.some(x=>x.id===u));pool=list}return pool[Math.floor(r()*pool.length)]};
   if(cat==='custom'){const x=draw(customs(s));id=x.id;text=x.text;author=x.by}
   else id=draw(catBy(cat).items).id;
   used.push(id);if(used.length>300)used=used.slice(-300);
   const from=(((s.spin&&s.spin.rot)||0)%360+360)%360;
   const landA=((360-(seg+f)*S)%360+360)%360;
   const turns=Math.round(4+power*3+r()*1.5);
   const rotTo=from+turns*360+((landA-from)%360+360)%360;
   const dur=UI.RM?1400:Math.round(5200+power*1400+r()*700);
   const ov=Math.min(S*.12,(f-.05)*S,5);
   sfx.pop();
   ctx.set({spin:{n:((s.spin&&s.spin.n)||0)+1,by:ctx.me,seg,cat,id,text,author,segs,from,rot:rotTo,dur,ov,at:Date.now()},used});
  }
  function resolve(ok){
   const s=ctx.state,sp=s.spin;if(!sp||!pendingOf(s)||animN!=null)return;
   const p={resolved:sp.n,turn:1-sp.by};if(ok)p['done'+sp.by]=(s['done'+sp.by]||0)+1;
   if(ok)ctx.done({id:'wheel.'+sp.n+'.'+sp.at,quiet:true,h:3});
   sfx.tap();ctx.set(p);
  }

  /* ---------- custom challenges ---------- */
  function customHtml(){const L=customs(ctx.state);
   return`<h3 class="center" style="font-size:26px">✍️ تحدياتكم</h3><p class="center mute" style="margin:4px 0 10px">اكتب سؤال أو تحدي من عندك، وهيظهر في العجلة عندكم انتو الاتنين.</p>
    <textarea id="whin" maxlength="140" placeholder="مثلاً: ابعت فويس بتغني أغنيتنا"></textarea>
    <div class="wh-cl">${L.length?L.map(x=>`<div><span>${esc(x.text)}</span><small style="color:${ctx.color(x.by)}">${esc(ctx.name(x.by))}</small>${x.by===ctx.me?`<button data-del="${esc(x.id)}" aria-label="امسح">✕</button>`:''}</div>`).join(''):'<p class="center mute">لسه مفيش تحديات منكم</p>'}</div>`}
  function refreshCustom(){const m=document.querySelector('#modal.on .mcn');if(!m||!m.querySelector('#whin'))return;const v=m.querySelector('#whin').value;m.innerHTML=customHtml();m.querySelector('#whin').value=v;
   m.querySelector('.wh-cl').onclick=e=>{const b=e.target.closest('[data-del]');if(!b)return;const k='custom'+ctx.me;ctx.set({[k]:(ctx.state[k]||[]).filter(x=>x.id!==b.dataset.del)});sfx.tap();setTimeout(refreshCustom,30)}}
  function openCustom(){
   modal(customHtml(),[{t:'ضيف',keep:true,f:()=>{const i=document.querySelector('#whin'),t=(i&&i.value||'').trim();if(!t){toast('اكتب التحدي الأول');return}
     const k='custom'+ctx.me,L=ctx.state[k]||[];if(L.length>=30){toast('كفاية ٣٠ تحدي');return}
     ctx.set({[k]:L.concat({id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),text:t.slice(0,140)})});sfx.good();toast('اتضاف للعجلة');i.value='';setTimeout(refreshCustom,30)}},{t:'تمام',c:'ghost'}]);
   refreshCustom();
  }

  /* ---------- render ---------- */
  function render(s){
   const sp=s.spin,pend=pendingOf(s),turn=turnOf(s),mine=turn===ctx.me,spinning=animN!=null;
   if(!spinning){const segs=pend?sp.segs:layoutFor(s);if(segs.join()!==sig){drawWheel(segs);if(pend){const h=segEls()[sp.seg];if(h)h.classList.add('on')}}
    if(!pend){segEls().forEach(e=>e.classList.remove('on'));W.classList.remove('wh-won')}}
   $('#whsb').innerHTML=UI.scoreBar([s.done0||0,s.done1||0],pend?sp.by:turn,[ctx.name(0),ctx.name(1)]);
   const who=pend?sp.by:turn,m=ctx.isMale(who);
   $('#wht').innerHTML=`<span class="chip" style="border-color:${ctx.color(who)};color:${ctx.color(who)}">${spinning?(who===ctx.me?'العجلة بتلف…':esc(ctx.name(who))+(m?' بيلف…':' بتلف…')):pend?'الدور على '+(who===ctx.me?'حضرتك':esc(ctx.name(who))):(mine?'دورك تلف!':'دور '+esc(ctx.name(who)))}</span>`;
   const hub=$('#whh'),canSpin=!pend&&!spinning&&mine;
   hub.innerHTML=canSpin?'لف':heart('#3a1505');hub.classList.toggle('go',canSpin);hub.disabled=!canSpin;
   const nc=customs(s).length;$('#whcn').textContent=nc?`(${nc})`:'';
   const A=$('#wha');
   if(pend&&!spinning){
    if(A.dataset.n===String(sp.n))return;A.dataset.n=sp.n;
    const c=catBy(sp.cat),it=sp.cat==='custom'?{text:sp.text}:(itemBy[sp.id]||{text:''}),byMe=sp.by===ctx.me;
    A.innerHTML=`<div class="wh-rc" style="--cc:${colOf(sp.cat)}"><span class="ic">${c.icon||'❤'}</span><div class="cn">${esc(c.name)}</div>
     <div class="by">${byMe?'ليك انت':'لـ'+esc(ctx.name(sp.by))}${sp.cat==='custom'&&sp.author!=null?' · من تأليف '+(sp.author===ctx.me?'حضرتك':esc(ctx.name(sp.author))):''}</div>
     <div class="tx">${esc(ctx.g(it.text,sp.by))}</div>
     <div class="row"><button class="btn gold sm" id="whok">${heart('#3a1505','width="18"')} ${byMe?'عملتها':(ctx.isMale(sp.by)?'عملها':'عملتها')}</button><button class="btn ghost sm" id="whsk">عدّي</button></div></div>`;
    $('#whok').onclick=()=>resolve(true);$('#whsk').onclick=()=>resolve(false);
   }else{
    A.dataset.n='';
    A.innerHTML=spinning?'':canSpin?`<div class="center pop"><button class="btn gold wide" id="whgo" style="font-size:20px;min-height:58px">لف العجلة</button><p class="wh-hint">أو اسحب العجلة بصباعك بسرعة</p></div>`
     :`<div class="center pop"><p class="mute" style="margin:18px 0 0"><span class="dot ${ctx.online(turn)?'on':''}"></span> مستنيين ${esc(ctx.name(turn))} ${ctx.isMale(turn)?'يلف':'تلف'} العجلة</p></div>`;
    const g=$('#whgo');if(g)g.onclick=()=>spin(.5+Math.random()*.3);
   }
  }

  /* ---------- input: tap hub, or flick the wheel ---------- */
  $('#whh').onclick=e=>{e.stopPropagation();spin(.55)};
  $('#whc').onclick=()=>{sfx.tap();openCustom()};
  let drag=null;
  const ang=e=>{const r=W.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)*180/Math.PI};
  W.addEventListener('pointerdown',e=>{if(e.target.closest('.wh-hub'))return;drag={pts:[{a:ang(e),t:e.timeStamp}]}});
  W.addEventListener('pointermove',e=>{if(!drag)return;const a=ang(e),l=drag.pts[drag.pts.length-1];let d=a-l.a;if(d>180)d-=360;if(d<-180)d+=360;drag.pts.push({a,t:e.timeStamp,d});if(drag.pts.length>10)drag.pts.shift()});
  const up=e=>{if(!drag)return;const pts=drag.pts.filter(p=>p.d!=null&&e.timeStamp-p.t<140);drag=null;if(pts.length<2)return;
   const dt=Math.max(16,pts[pts.length-1].t-pts[0].t+16),v=Math.abs(pts.reduce((a,p)=>a+p.d,0))/dt*1000;
   if(v>150)spin(Math.min(1,v/1400))};
  W.addEventListener('pointerup',up);W.addEventListener('pointercancel',()=>drag=null);

  /* ---------- sync ---------- */
  drawOverlay();
  ctx.watch(s=>{
   const sp=s.spin;
   if(seenN===undefined){ /* first render on this phone (open, reload, late join): catch up */
    seenN=sp?sp.n:null;
    if(sp){const el=Date.now()-(sp.at||0);
     if(pendingOf(s)&&el>=0&&el<sp.dur-200)animate(sp,el);
     else{if(pendingOf(s))celebrated=sp.n;setRot(sp.rot)}}
   }else if(sp&&sp.n!==seenN){seenN=sp.n;animate(sp,0)}
   const d=[s.done0||0,s.done1||0];
   if(prevDone&&(d[0]>prevDone[0]||d[1]>prevDone[1])){sfx.good();if(UI.fly)['❤️','💖','❤️'].forEach((h,i)=>setTimeout(()=>UI.fly(h),i*160))}
   prevDone=d;
   render(s);
  });
  ctx.onPresence(()=>render(ctx.state));
  stop=()=>{cancelAnimationFrame(raf);cancelAnimationFrame(fl);animN=null};
 },
 unmount(){stop&&stop();stop=null}
});
})();
