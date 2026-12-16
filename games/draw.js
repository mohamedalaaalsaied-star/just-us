/* games/draw.js — "ارسم وخمّن" online. One draws a word, the other watches the drawing appear live
   on their phone and guesses. Turns alternate.
   Shared state (scope g.draw):
     phase: 'intro'|'pick'|'draw'|'reveal'|'end'   i: round   total: rounds   sc: [n0,n1]
     wh: hash of the word (drawer writes; the guesser checks guesses against it)   wl: letters count
     end: deadline (ms)   n: strokes so far   s<k>: {c, w, p:[x,y,x,y...]} (0..1000)  — drawer writes
     gs: [guesses] (guesser writes)   ok: {t, at} right guess (guesser writes)
     word: revealed after the round (drawer writes)   pts: [p0,p1] points this round
   Live strokes travel as events ('pt') so the guesser sees the line while it is being drawn.
   Drawer of round i = i % 2. */
Game.register({
 id:'draw',solo:false,order:6,title:'ارسم وخمّن',desc:'واحد يرسم والتاني يخمّن، والرسمة بتظهر لحظة بلحظة',isNew:true,
 colors:['#4263eb','#9c36b5'],content:'draw-words',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 38l4-12 20-20 8 8-20 20z"/><path d="M30 10l8 8M14 26l8 8"/><path d="M6 42h14" opacity=".7"/></svg>',
 css:`
.dr-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.dr-tm{font:26px Lalezar,sans-serif;min-width:54px;text-align:center;padding:2px 12px;border-radius:999px;background:var(--card);border:1.5px solid var(--line)}
.dr-tm.low{color:#2a0d1a;background:var(--gold);animation:beat 1s infinite}
.dr-wd{flex:1;text-align:center;font-weight:800}
.dr-wd b{font:24px Lalezar,sans-serif;font-weight:400;color:var(--gold)}
.dr-hint{letter-spacing:6px;font:22px Lalezar,sans-serif;direction:rtl}
.dr-cv{position:relative;width:100%;aspect-ratio:1;border-radius:22px;background:#fffaf5;box-shadow:0 18px 40px -18px rgba(0,0,0,.8);overflow:hidden;touch-action:none}
.dr-cv canvas{position:absolute;inset:0;width:100%;height:100%}
.dr-cv .wm{position:absolute;inset:0;display:grid;place-items:center;color:#c9b8be;font-weight:800;pointer-events:none;text-align:center;padding:20px}
.dr-tools{display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap;justify-content:center}
.dr-tools .cl{width:36px;height:36px;border-radius:50%;border:3px solid rgba(255,255,255,.25)}
.dr-tools .cl.on{border-color:#fff;transform:scale(1.15)}
.dr-tools .ib{width:40px;height:40px}
.dr-sz{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--card);border:1px solid var(--line)}
.dr-sz i{display:block;border-radius:50%;background:#fff}
.dr-sz.on{border-color:#fff}
.dr-g{display:flex;gap:8px;margin-top:10px}
.dr-g input{flex:1}
.dr-gs{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;min-height:30px}
.dr-gs span{font-size:13px;font-weight:700;padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid var(--line);animation:pop .4s var(--ease)}
.dr-pick{display:grid;gap:12px;margin-top:14px}
.dr-pick button{min-height:64px;border-radius:20px;font:26px Lalezar,sans-serif;background:linear-gradient(135deg,#4263eb,#9c36b5);color:#fff;box-shadow:0 12px 26px -12px #4263eb;transition:transform .2s var(--ease)}
.dr-pick button:active{transform:scale(.95)}
.dr-rv{text-align:center;margin-top:12px}
.dr-rv h3{font-size:34px;color:var(--gold)}
.dr-pts{display:flex;justify-content:center;gap:10px;margin:6px 0 12px}
.dr-ok{position:absolute;inset:0;display:grid;place-items:center;background:rgba(18,184,134,.15);font:44px Lalezar,sans-serif;color:#0b7285;animation:pop .5s var(--ease)}`,
 mount(ctx){
  const {esc,heart,sfx,confetti,shuffle,toast,norm}=ctx.ui;
  const W0=[{id:'x1',w:'قلب'},{id:'x2',w:'شمس'},{id:'x3',w:'بيت'},{id:'x4',w:'قطة'}];
  const WORDS=(ctx.content&&ctx.content.words&&ctx.content.words.length)?ctx.content.words:W0;
  const COLS=['#1d1d1f','#e8365c','#f08c00','#2f9e44','#1971c2','#9c36b5','#fffaf5'];
  const me=ctx.me,nm=i=>esc(ctx.name(i)),H=w=>ctx.hash(norm(w).replace(/\s+/g,''));
  const drawer=s=>(s.i||0)%2;
  let view='',cv=null,cx=null,col=COLS[0],wid=8,tick=null,live={},drawnN=-1,celebrated=-1,endShown=false,cur=null,buf=[],flushT=null;

  function start(total){sfx.pop();endShown=false;ctx.reset({phase:'pick',i:0,total,sc:[0,0]})}
  /* ---------- canvas ---------- */
  function setupCanvas(){cv=ctx.el.querySelector('canvas');if(!cv)return;const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);
   cv.width=r.width*d;cv.height=r.height*d;cx=cv.getContext('2d');cx.setTransform(cv.width/1000,0,0,cv.height/1000,0,0);cx.lineCap=cx.lineJoin='round';redraw()}
  function stroke(st,from=0){if(!cx||!st||!st.p||st.p.length<2)return;const p=st.p;cx.strokeStyle=st.c;cx.lineWidth=st.w*(st.c==='#fffaf5'?3:1);cx.beginPath();
   const i0=Math.max(0,from-2);cx.moveTo(p[i0],p[i0+1]);if(p.length===2)cx.lineTo(p[0]+.1,p[1]);for(let i=i0+2;i<p.length;i+=2)cx.lineTo(p[i],p[i+1]);cx.stroke()}
  function redraw(){if(!cx)return;cx.clearRect(0,0,1000,1000);const s=ctx.state,n=s.n||0;for(let k=0;k<n;k++)stroke(s['s'+k]);for(const id in live)stroke(live[id]);drawnN=n}
  function pos(e){const r=cv.getBoundingClientRect();return[Math.round((e.clientX-r.left)/r.width*1000),Math.round((e.clientY-r.top)/r.height*1000)]}
  function wireDraw(){cv.onpointerdown=e=>{if(ctx.state.phase!=='draw'||drawer(ctx.state)!==me)return;cv.setPointerCapture(e.pointerId);const [x,y]=pos(e);
    cur={id:Net.uid(6),c:col,w:wid,p:[x,y]};live[cur.id]=cur;stroke(cur);buf=[x,y];sched()};
   cv.onpointermove=e=>{if(!cur)return;const [x,y]=pos(e),p=cur.p;const dx=x-p[p.length-2],dy=y-p[p.length-1];if(dx*dx+dy*dy<36)return;p.push(x,y);stroke(cur,p.length-2);buf.push(x,y);sched()};
   cv.onpointerup=cv.onpointercancel=()=>{if(!cur)return;flush();const s=ctx.state,n=s.n||0;const done=cur;cur=null;
    ctx.set({['s'+n]:{c:done.c,w:done.w,p:done.p},n:n+1});delete live[done.id]}}
  function sched(){if(!flushT)flushT=setTimeout(flush,60)}
  function flush(){clearTimeout(flushT);flushT=null;if(!cur||!buf.length)return;ctx.emit('pt',{id:cur.id,c:cur.c,w:cur.w,p:buf});buf=[]}
  ctx.on('pt',(d,m)=>{if(m.mine||!d)return;let l=live[d.id];if(!l)l=live[d.id]={c:d.c,w:d.w,p:[]};const from=l.p.length;l.p.push(...d.p);stroke(l,from)});

  /* ---------- render ---------- */
  function render(s){const ph=s.phase||'intro',el=ctx.el;
   if(ph==='intro'){view='intro';el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 16px">كل دور واحد يختار كلمة ويرسمها، والتاني يشوف الرسمة وهي بتترسم ويخمّن. كل ما يخمّن أسرع ياخد نقط أكتر، واللي رسم ياخد نقطة لو اتخمّنت.</p><div class="row" style="justify-content:center"><button class="btn" data-n="4">٤ أدوار</button><button class="btn ghost" data-n="8">٨ أدوار</button></div></div>`;
    el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n));return}
   if(ph==='end')return renderEnd(s);
   const dr=drawer(s),amD=dr===me;
   if(ph==='pick'){if(view==='pick'+s.i)return;view='pick'+s.i;live={};
    if(amD){const opts=shuffle(WORDS).slice(0,3);el.innerHTML=`${ctx.ui.scoreBar(s.sc||[0,0],dr,[ctx.name(0),ctx.name(1)])}<div class="card center pop"><span class="chip">الدور ${s.i+1} من ${s.total}</span><h3 style="font-size:28px;margin-top:10px">اختار كلمة ترسمها</h3><div class="dr-pick">${opts.map(o=>`<button data-w="${esc(o.w)}">${esc(o.w)}</button>`).join('')}</div></div>`;
     el.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const w=b.dataset.w;sfx.pop();ctx.local.set('word.'+s.i,w);
      const p={phase:'draw',wh:H(w),wl:w.replace(/\s/g,'').length,end:Date.now()+90000,n:0,gs:[],ok:null,word:null,pts:null};for(let k=0;k<(s.n||0)+2;k++)p['s'+k]=null;ctx.set(p)})}
    else el.innerHTML=`${ctx.ui.scoreBar(s.sc||[0,0],dr,[ctx.name(0),ctx.name(1)])}<div class="waitp pop"><div class="pulse">${heart('#fff')}</div><h3 style="font-size:24px">${nm(dr)} ${ctx.g('{بيختار|بتختار}',dr)} كلمة...</h3><p class="mute">جهّز نفسك تخمّن بسرعة</p></div>`;
    return}
   if(ph==='draw'||ph==='reveal'){
    if(view!=='board'+s.i){view='board'+s.i;
     el.innerHTML=`${ctx.ui.scoreBar(s.sc||[0,0],dr,[ctx.name(0),ctx.name(1)])}<div class="dr-top"><span class="dr-tm" id="drt">٩٠</span><div class="dr-wd" id="drw"></div></div>
      <div class="dr-cv"><canvas></canvas><div class="wm" id="drm"></div></div><div id="drx"></div>`;
     setupCanvas();if(amD)wireDraw()}
    else if((s.n||0)!==drawnN)redraw();
    updateTop(s,dr,amD);updateBottom(s,dr,amD);
    if(ph==='draw'&&!tick)tick=setInterval(()=>{const c=ctx.state;if(c.phase!=='draw')return;updTimer(c);if(Date.now()>c.end+800&&drawer(c)===me)finish(c,false);
     else if(Date.now()>c.end+8000&&drawer(c)!==me&&!ctx.online(drawer(c)))ctx.set({phase:'reveal',pts:[0,0],word:null})},500)}
  }
  function updTimer(s){const t=$('#drt');if(!t)return;const left=Math.max(0,Math.ceil((s.end-Date.now())/1000));t.textContent=left.toLocaleString('ar-EG');t.classList.toggle('low',left<=10&&s.phase==='draw');if(left<=10&&left>0&&s.phase==='draw')sfx.tick()}
  const $=q=>ctx.el.querySelector(q);
  function updateTop(s,dr,amD){updTimer(s);const w=$('#drw');if(!w)return;
   if(s.phase==='reveal')w.innerHTML=`الكلمة: <b>${esc(s.word||'')}</b>`;
   else if(amD)w.innerHTML=`ارسم: <b>${esc(ctx.local.get('word.'+s.i,'؟'))}</b>`;
   else w.innerHTML=`<span class="dr-hint">${'_ '.repeat(s.wl||0)}</span>`;
   const m=$('#drm');if(m)m.textContent=(s.n||0)||Object.keys(live).length?'':(amD?'ارسم هنا بصباعك':`${ctx.name(dr)} ${ctx.g('{هيبدأ|هتبدأ}',dr)} يرسم...`)}
  function updateBottom(s,dr,amD){const x=$('#drx');if(!x)return;const gs=s.gs||[];
   if(s.phase==='reveal'){const pts=s.pts||[0,0],ok=!!s.ok;
    x.innerHTML=`<div class="dr-rv pop"><h3>${ok?(amD?`${nm(1-dr)} ${ctx.g('{عرفها|عرفتها}',1-dr)}!`:'صح عليك!'):'الوقت خلص'}</h3>
     <div class="dr-pts">${[0,1].map(i=>`<span class="chip" style="border-color:${ctx.color(i)}">${nm(i)} +${pts[i]}</span>`).join('')}</div>
     <button class="btn wide" id="drn">${s.i+1<s.total?'الدور اللي بعده':'النتيجة'}</button></div>`;
    $('#drn').onclick=()=>{const c=ctx.state;if(c.phase!=='reveal'||c.i!==s.i)return;sfx.tap();live={};ctx.set(c.i+1<c.total?{phase:'pick',i:c.i+1}:{phase:'end'})};
    if(celebrated!==s.i){celebrated=s.i;if(ok){sfx.good();confetti(80);ctx.ui.burst(null,14);ctx.ui.say(ctx.ui.line(['رسّام عالمي 🎨','فهمتوا بعض من غير كلام 😍','إيه الشطارة دي!']))}else{sfx.bad();ctx.ui.say(ctx.ui.line(['الرسمة دي محتاجة ترجمة 😂','بيكاسو برضه محدش فهمه 🖼️']),'no')}}return}
   if(amD){if(!$('.dr-tools')){x.innerHTML=`<div class="dr-tools">${COLS.map(c=>`<button class="cl ${c===col?'on':''}" data-c="${c}" style="background:${c}" aria-label="${c==='#fffaf5'?'أستيكة':'لون'}"></button>`).join('')}
      ${[5,10,18].map(w=>`<button class="dr-sz ${w===wid?'on':''}" data-w="${w}" aria-label="سُمك"><i style="width:${w}px;height:${w}px"></i></button>`).join('')}
      <button class="ib" id="dru" aria-label="رجوع خطوة"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"/></svg></button>
      <button class="ib" id="drc" aria-label="امسح"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></svg></button></div><div class="dr-gs" id="drgs"></div>`;
     x.querySelector('.dr-tools').onclick=e=>{const c=e.target.closest('[data-c]'),w=e.target.closest('[data-w]');
      if(c){col=c.dataset.c;sfx.tap();x.querySelectorAll('.cl').forEach(b=>b.classList.toggle('on',b===c))}
      if(w){wid=+w.dataset.w;sfx.tap();x.querySelectorAll('.dr-sz').forEach(b=>b.classList.toggle('on',b===w))}};
     $('#dru').onclick=()=>{const c=ctx.state,n=c.n||0;if(!n)return;sfx.tap();ctx.set({['s'+(n-1)]:null,n:n-1})};
     $('#drc').onclick=()=>{const c=ctx.state,n=c.n||0;if(!n)return;sfx.tap();const p={n:0};for(let k=0;k<n;k++)p['s'+k]=null;ctx.set(p)}}
    $('#drgs').innerHTML=gs.length?gs.slice(-8).map(g=>`<span>${esc(g)}</span>`).join(''):`<span class="mute" style="border:0;background:none">تخمينات ${nm(1-dr)} هتظهر هنا</span>`;
    if(s.ok&&s.phase==='draw')finish(s,true)}
   else{if(!$('#drgi')){x.innerHTML=`<form class="dr-g" id="drgf"><input id="drgi" maxlength="30" placeholder="خمّن الكلمة..." autocomplete="off"><button class="btn sm">خمّن</button></form><div class="dr-gs" id="drgs"></div>`;
     $('#drgf').onsubmit=e=>{e.preventDefault();const i=$('#drgi'),t=i.value.trim();if(!t)return;i.value='';const c=ctx.state;if(c.phase!=='draw'||c.ok)return;
      if(H(t)===c.wh){sfx.good();ctx.set({ok:{t,at:Date.now()},gs:(c.gs||[]).concat(t)})}else{sfx.bad();ctx.set({gs:(c.gs||[]).concat(t).slice(-30)});i.parentNode.classList.add('shake');setTimeout(()=>i.parentNode.classList.remove('shake'),450)}}}
    $('#drgs').innerHTML=gs.slice(-8).map(g=>`<span>${esc(g)}</span>`).join('')}}
  /* the drawer's phone closes the round (it knows the word) */
  function finish(s,ok){if(drawer(s)!==me||s.phase!=='draw')return;const dr=drawer(s),left=Math.max(0,(s.end-(ok?s.ok.at:s.end))/1000);
   const pts=[0,0];if(ok){pts[1-dr]=left>60?3:left>30?2:1;pts[dr]=1}const sc=(s.sc||[0,0]).map((v,i)=>v+pts[i]);
   ctx.set({phase:'reveal',word:ctx.local.get('word.'+s.i,''),pts,sc})}
  function renderEnd(s){view='end';clearInterval(tick);tick=null;const sc=s.sc||[0,0],w=sc[0]===sc[1]?-1:sc[0]>sc[1]?0:1;
   ctx.el.innerHTML=`<div class="card center pop"><div class="crown beat">${heart(w<0?'#ff4d6d':ctx.color(w))}</div><h3 style="font-size:32px;margin-top:8px">${w<0?'تعادل! فنانين الاتنين':`${nm(w)} ${ctx.g('{كسب|كسبت}',w)}`}</h3>${ctx.ui.scoreBar(sc,w<0?null:w,[ctx.name(0),ctx.name(1)])}
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="dra">نلعب تاني</button><button class="btn ghost" id="drx2">القائمة</button></div></div>`;
   ctx.el.querySelector('#dra').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};ctx.el.querySelector('#drx2').onclick=()=>ctx.exit();
   if(!endShown){endShown=true;sfx.win();confetti(160)}
   ctx.done({id:'draw.'+ctx.hash([s.total,s.sc,s.wh]),w,sc})}

  ctx.watch(s=>{if(s.phase!=='draw'&&s.phase!=='reveal'){clearInterval(tick);tick=null}render(s)});
  const rs=()=>{if(cv&&cv.isConnected)setupCanvas()};addEventListener('resize',rs);
  ctx.cleanup(()=>{removeEventListener('resize',rs);clearInterval(tick);tick=null;clearTimeout(flushT)});
 }
});
