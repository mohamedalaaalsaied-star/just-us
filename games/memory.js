/* games/memory.js — "ذكرياتنا": online memory match with the couple's own photos.
   Turn-based: the player whose turn it is flips two cards; both phones see every flip live.
   A match scores a point, keeps the turn, and opens the memory (photo + title + date + message) on both phones.
   Shared state keys (scope g.memory):
     phase: 'intro'|'play'|'end'   n: pairs in play        deck: [pairId x2, shuffled]
     turn: seat                     open: [cardIdx] (0..2)  mt: {cardIdx: seat}  (matched cards, who found them)
     sc: [n0,n1]                    mv: moves resolved      rev: {id, by, k, a, b}  (last match; k counts up)
     cfg_<pairId>: {img, t, d, m}   custom photo (asset id) / title / date / message. Kept across "play again".
   Only the seat whose turn it is flips. A 2-card turn is resolved by that phone after the flip animation
   (the other phone resolves it after 4 s if the first went offline). Every write re-checks the current
   state, so a double resolve is harmless. */
Game.register({
 id:'memory',soloTurn:'turn',order:3,title:'ذكرياتنا',desc:'طابقوا الكروت بصوركم، وكل كارتين يفتحوا ذكرى',
 colors:['#e64980','#862e9c'],content:'memories',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"><rect x="5" y="10" width="20" height="28" rx="4" transform="rotate(-10 15 24)"/><rect x="23" y="10" width="20" height="28" rx="4" transform="rotate(8 33 24)" fill="rgba(255,255,255,.25)"/></svg>',
 css:`
.mm-v{max-width:470px;margin:0 auto}
.mm-hero{position:relative;height:186px;margin:6px auto 4px;perspective:900px}
.mm-hero .hc{position:absolute;left:50%;top:14px;width:104px;height:140px;margin-left:-52px;border-radius:16px;animation:mmfan 1s var(--ease) both}
.mm-hero .hc:nth-child(1){--r:-16deg;--x:-80px;animation-delay:.05s}
.mm-hero .hc:nth-child(2){--r:0deg;--x:0px;--y:-10px;animation-delay:.18s;z-index:2}
.mm-hero .hc:nth-child(3){--r:16deg;--x:80px;animation-delay:.31s}
.mm-hero .hc>div{position:absolute;inset:0;animation:mmbob 4s ease-in-out infinite;animation-delay:calc(var(--k,0)*-1.3s)}
@keyframes mmfan{from{opacity:0;transform:translateY(60px) rotate(0) scale(.6)}to{transform:translateX(var(--x)) translateY(var(--y,0)) rotate(var(--r))}}
@keyframes mmbob{50%{transform:translateY(-8px) rotateY(14deg)}}
.mm-bk{background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.28),transparent 45%),repeating-linear-gradient(135deg,rgba(255,255,255,.07) 0 6px,transparent 6px 12px),linear-gradient(150deg,#f0507f,#8e2bb0);border:2px solid rgba(255,255,255,.35);box-shadow:0 12px 26px -10px rgba(0,0,0,.7),inset 0 0 0 4px rgba(255,255,255,.08);display:grid;place-items:center}
.mm-bk svg{width:42%;filter:drop-shadow(0 3px 6px rgba(0,0,0,.25))}
.mm-bk .bt{font:30px Lalezar,sans-serif;color:#fff}
.mm-in h3{font-size:30px;margin-bottom:6px}
.mm-steps{display:grid;gap:8px;margin:12px 0 18px;text-align:start}
.mm-steps div{display:flex;gap:10px;align-items:center;font-size:14.5px;padding:9px 12px;border-radius:14px;background:rgba(0,0,0,.18)}
.mm-steps b{width:26px;height:26px;flex:none;border-radius:50%;display:grid;place-items:center;background:linear-gradient(150deg,#f0507f,#8e2bb0);font:15px Lalezar,sans-serif}
.mm-note{font-size:13px;color:var(--gold);margin:-6px 0 14px}
.mm-turn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:46px;margin:-4px 0 12px;padding:8px 16px;border-radius:999px;font-weight:800;background:var(--card);border:1.5px solid var(--line);transition:background .4s,border-color .4s,box-shadow .4s}
.mm-turn svg{width:20px}
.mm-turn.me{border-color:var(--pc);background:rgba(255,77,109,.16);box-shadow:0 0 26px -6px var(--pc);animation:mmglow 1.8s ease-in-out infinite}
.mm-turn .dots i{display:inline-block;width:6px;height:6px;margin:0 2px;border-radius:50%;background:currentColor;animation:mmdot 1.2s infinite}
.mm-turn .dots i:nth-child(2){animation-delay:.2s}.mm-turn .dots i:nth-child(3){animation-delay:.4s}
@keyframes mmdot{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-4px)}}
@keyframes mmglow{50%{box-shadow:0 0 34px -2px var(--pc)}}
.mm-g{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;perspective:1100px}
.mm-g.wait .mm-c{cursor:default}
.mm-c{position:relative;aspect-ratio:3/4;cursor:pointer}
.mm-c.dl{animation:mmdeal .6s var(--ease) both;animation-delay:calc(var(--i)*45ms)}
@keyframes mmdeal{from{opacity:0;transform:translateY(-70px) rotate(-14deg) scale(.5)}}
.mm-c .in{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .62s cubic-bezier(.3,1.35,.45,1)}
.mm-c.up .in{transform:rotateY(180deg)}
.mm-c.up{animation:mmlift .62s ease both;z-index:2}
@keyframes mmlift{40%{transform:scale(1.12) translateY(-6px)}}
.mm-c .f{position:absolute;inset:0;border-radius:14px;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}
.mm-c .fc{transform:rotateY(180deg);background-color:hsl(var(--h) 60% 60%);background-image:linear-gradient(160deg,hsl(var(--h) 70% 72%),hsl(calc(var(--h) + 40) 60% 45%));background-size:cover;background-position:center;border:2.5px solid #fff;box-shadow:0 10px 24px -10px rgba(0,0,0,.8);display:grid;place-items:center}
.mm-c .fc .em{font-size:34px;filter:drop-shadow(0 3px 5px rgba(0,0,0,.3))}
.mm-c .fc u{position:absolute;inset:auto 0 0;padding:14px 4px 4px;font-size:10.5px;font-weight:800;text-decoration:none;text-align:center;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.72));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mm-c:not(.up):active .in{transform:scale(.92)}
.mm-c .bkw{transition:box-shadow .25s}
.mm-c.hv .bkw{box-shadow:0 0 0 3px var(--hc),0 0 24px var(--hc)}
.mm-c.no .fc{animation:mmno .5s .62s both}
@keyframes mmno{20%,60%{transform:rotateY(180deg) translateX(-6px);border-color:#ff8fa3}40%,80%{transform:rotateY(180deg) translateX(6px);border-color:#ff8fa3}100%{transform:rotateY(180deg)}}
.mm-c.mt .fc{border-color:var(--mc);box-shadow:0 0 0 2px var(--mc),0 0 22px -2px var(--mc)}
.mm-c.mt.nw{animation:mmwin .9s .55s var(--ease) both}
@keyframes mmwin{30%{transform:scale(1.18) rotate(-4deg)}60%{transform:scale(.96) rotate(2deg)}}
.mm-c .bd{position:absolute;top:-7px;inset-inline-end:-6px;z-index:4;width:24px;height:24px;border-radius:50%;background:var(--mc);display:grid;place-items:center;box-shadow:0 3px 8px rgba(0,0,0,.4);animation:pop .5s var(--ease) both;animation-delay:.9s}
.mm-c .bd svg{width:14px}
.mm-ft{display:flex;justify-content:center;gap:8px;margin-top:14px;flex-wrap:wrap}
.mm-ov{position:fixed;inset:0;z-index:65;display:grid;place-items:center;padding:18px;background:rgba(14,3,9,.8);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:mmfade .35s both;overflow:auto}
.mm-ov.out{animation:mmfadeo .3s both}
@keyframes mmfade{from{opacity:0}}
@keyframes mmfadeo{to{opacity:0}}
.mm-big{width:min(350px,100%);perspective:1200px;position:relative}
.mm-bc{position:relative;border-radius:26px;padding:12px 12px 18px;background:linear-gradient(170deg,#fff7f9,#ffdbe4);color:#3a0d1c;box-shadow:0 30px 80px -20px rgba(255,77,109,.7);border:3px solid var(--mc,var(--gold));animation:mmbig 1s cubic-bezier(.2,1.25,.35,1) both;transform-origin:50% 60%}
@keyframes mmbig{from{transform:rotateY(-180deg) scale(.35) translateY(60px);opacity:0}45%{opacity:1}}
.mm-bc .im{aspect-ratio:4/3;border-radius:18px;background-color:hsl(var(--h) 60% 60%);background-image:linear-gradient(160deg,hsl(var(--h) 70% 72%),hsl(calc(var(--h) + 40) 60% 45%));background-size:cover;background-position:center;display:grid;place-items:center;font-size:76px}
.mm-bc .tg{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:12px 4px 4px}
.mm-bc .tg span{font-size:12px;font-weight:800;padding:2px 10px;border-radius:999px;background:rgba(58,13,28,.08)}
.mm-bc .wb{font-size:12px;font-weight:800;opacity:.7;margin:0 4px 2px}
.mm-bc .tg .by{background:var(--mc);color:#2a0d1a}
.mm-bc h3{font-size:30px;margin:6px 4px 2px;color:#b5174a}
.mm-bc .dt{font-size:13px;font-weight:700;color:#8a4a5e;margin:0 4px}
.mm-bc p{font-size:17px;line-height:1.75;margin:10px 4px 0;font-weight:600}
.mm-bc p span{opacity:0;display:inline-block;animation:mmw .5s ease both;animation-delay:calc(1s + var(--d))}
@keyframes mmw{from{opacity:0;transform:translateY(8px);filter:blur(4px)}to{opacity:1}}
.mm-big>.btn{margin-top:16px;animation:pop .5s var(--ease) both;animation-delay:1.4s}
.mm-hs{position:absolute;inset:0;pointer-events:none;z-index:-1}
.mm-hs i{position:absolute;left:50%;top:45%;width:22px;height:22px;opacity:0;animation:mmhs 1.6s ease-out both;animation-delay:calc(.5s + var(--d))}
@keyframes mmhs{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}20%{opacity:1}100%{opacity:0;transform:translate(calc(-50% + var(--x)),calc(-50% + var(--y))) scale(1.2) rotate(var(--r))}}
.mm-end .trophy{margin:6px 0 4px;animation:pop .7s var(--ease) both}
.mm-end h3{font-size:30px}
.mm-gal{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}
.mm-gal button{position:relative;aspect-ratio:1;border-radius:16px;overflow:hidden;background-color:hsl(var(--h) 60% 60%);background-image:linear-gradient(160deg,hsl(var(--h) 70% 72%),hsl(calc(var(--h) + 40) 60% 45%));background-size:cover;background-position:center;border:2px solid var(--mc);display:grid;place-items:center;font-size:34px}
.mm-gal button u{position:absolute;inset:auto 0 0;padding:12px 4px 3px;font-size:11px;font-weight:800;text-decoration:none;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.7));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mm-ed{position:fixed;inset:0;z-index:66;overflow:auto;padding:calc(var(--top) + 14px) 14px calc(var(--bot) + 24px);background:radial-gradient(120% 60% at 80% 0,#4a1230,#16070d 70%);animation:mmup .45s var(--ease) both}
@keyframes mmup{from{transform:translateY(40px);opacity:0}}
.mm-ed .hd{display:flex;align-items:center;gap:10px;max-width:520px;margin:0 auto 12px}
.mm-ed .hd h3{flex:1;font-size:26px}
.mm-er{max-width:520px;margin:0 auto 12px;display:grid;grid-template-columns:96px 1fr;gap:10px;padding:12px;border-radius:20px;background:var(--card);border:1px solid var(--line)}
.mm-er label.th{position:relative;aspect-ratio:3/4;border-radius:14px;overflow:hidden;cursor:pointer;background-color:hsl(var(--h) 60% 60%);background-image:linear-gradient(160deg,hsl(var(--h) 70% 72%),hsl(calc(var(--h) + 40) 60% 45%));background-size:cover;background-position:center;display:grid;place-items:center;font-size:30px;border:2px dashed rgba(255,255,255,.5)}
.mm-er label.th small{position:absolute;inset:auto 0 0;font-size:11px;font-weight:800;text-align:center;padding:10px 2px 3px;background:linear-gradient(transparent,rgba(0,0,0,.7))}
.mm-er label.th input{display:none}
.mm-er .fs{display:grid;gap:6px}
.mm-er input,.mm-er textarea{padding:8px 10px;border-radius:10px;font-size:15px}
.mm-er textarea{min-height:64px}
.mm-er .ac{grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end}
.mm-er .opt-l{grid-column:1/-1;font-size:12px;color:var(--mute);margin:-4px 0 0}
`,
 mount(ctx){
  const {esc,heart,sfx,confetti,shuffle,toast,scoreBar,shrink}=ctx.ui;
  const me=ctx.me,el=ctx.el;
  const C=ctx.content||{};
  const TS=(C.title_suggestions||[]).map(t=>ctx.g(t,me));
  const RAW=(C.pairs&&C.pairs.length?C.pairs:TS.length>=4?TS.slice(0,6).map((t,i)=>({id:'m'+(i+1),title:t,message:''})):[
   {id:'m1',title:'أول صورة لينا',message:'فاكرة اليوم ده؟'},{id:'m2',title:'أول خروجة',message:'من ساعتها وأنا بستنى كل خروجة.'},
   {id:'m3',title:'ضحكتك',message:'أحلى حاجة في يومي.'},{id:'m4',title:'مكاننا',message:'المكان ده بقى بتاعنا.'},
   {id:'m5',title:'يوم مجنون',message:'لسه بضحك كل ما أفتكره.'},{id:'m6',title:'أحلى يوم',message:'لو ينفع يتعاد كل أسبوع.'}]);
  const ICONS=C.fallback_icons||['💖','🌹','☕','🌙','🎵','✈️','🍫','📸'];
  const isPh=s=>/✏️/.test(String(s||''));
  const clean=s=>String(s||'').replace(/✏️\s*/g,'').replace(/\(اختياري\)/g,'').trim();
  const T=[];const later=(f,ms)=>{const t=setTimeout(f,ms);T.push(t);return t};
  ctx._mmT=T;

  /* ---------- pair data: content + per-room overrides ---------- */
  const cfgOf=(id,s=ctx.state)=>s['cfg_'+id]||null;
  function pair(id,s=ctx.state){
   const i=Math.max(0,RAW.findIndex(p=>p.id===id)),p=RAW[i]||{},c=cfgOf(id,s)||{};
   const t=c.t?c.t:clean(p.title),d=c.d!=null?c.d:clean(p.date),m=c.m?c.m:clean(p.message);
   return {id,i,by:c.by!=null?c.by:p.by,icon:ICONS[i%ICONS.length],h:(i*47+330)%360,t:t||'ذكرى حلوة',d,m:m||'ذكرى من ذكرياتنا ❤️',img:c.img||null,photo:p.photo||null,ph:!c.m&&isPh(p.message)}}
  const pool=(s=ctx.state)=>RAW.filter(p=>!(p.optional&&isPh(p.message)&&!(cfgOf(p.id,s)||{}).m)).map(p=>p.id);
  const keepCfg=s=>Object.fromEntries(Object.entries(s).filter(([k,v])=>k.startsWith('cfg_')&&v));

  /* ---------- images: shared asset > content file > emoji ---------- */
  const imgCache={},imgSrc={},imgWait={};
  function photo(id){
   const p=pair(id),src=p.img?'a:'+p.img:(p.photo?'f:'+p.photo:'');
   if(imgSrc[id]===src)return id in imgCache?Promise.resolve(imgCache[id]):imgWait[id];
   imgSrc[id]=src;delete imgCache[id];
   return imgWait[id]=(async()=>{
    let url=null;
    if(p.img)url=await ctx.assets.get(p.img);
    else if(p.photo)url=await new Promise(r=>{const im=new Image();im.onload=()=>r(p.photo);im.onerror=()=>r(null);im.src=p.photo});
    if(imgSrc[id]===src)imgCache[id]=url;return url})()}
  const bgStyle=id=>imgCache[id]?`background-image:url('${imgCache[id]}')`:'';
  function paint(root=el){root.querySelectorAll('[data-ph]').forEach(n=>{
   photo(n.dataset.ph).then(u=>{if(!n.isConnected)return;const e=n.querySelector('.em');
    n.style.backgroundImage=u?`url('${u}')`:'';if(e)e.style.display=u?'none':''})})}

  /* ---------- layout: view (re-rendered from state) + overlay (this phone only) ---------- */
  el.innerHTML='<div class="mm-v" id="mmv"></div><div id="mmo"></div>';
  const V=el.querySelector('#mmv'),O=el.querySelector('#mmo');
  let boardKey=null,endKey=null,prevOpen=[],prevTurn=null,prevMt={},resolveKey='',rt=null;
  let shownRev=(ctx.state.rev&&ctx.state.rev.k)||0,shownEnd=ctx.state.phase==='end',ovOpen=false;
  const back=()=>C.back_text&&!/^❤️?$/.test(C.back_text)?`<span class="bt">${esc(C.back_text)}</span>`:heart('#fff');

  function start(n){
   const s=ctx.state,ids=shuffle(pool(s)).slice(0,n);
   sfx.pop();shownEnd=false;
   ctx.reset({...keepCfg(s),phase:'play',n:ids.length,deck:shuffle(ids.concat(ids)),turn:Math.random()<.5?0:1,open:[],mt:{},sc:[0,0],mv:0,rev:null});
  }

  /* ---------- intro ---------- */
  function renderIntro(s){
   const P=pool(s),ph=P.some(id=>pair(id,s).ph),noPhoto=P.every(id=>!pair(id,s).img);
   const opts=[6,8].filter(n=>n<=P.length);if(!opts.length)opts.push(P.length);
   V.innerHTML=`<div class="mm-hero">${[0,1,2].map(k=>`<div class="hc" style="--k:${k}"><div class="mm-bk" style="border-radius:16px">${back()}</div></div>`).join('')}</div>
   <div class="card center pop mm-in"><h3>ذكرياتنا</h3>
    <p class="mute" style="margin:0">كروت بصورنا مقلوبة. كل واحد في دوره يقلب كارتين، والتاني شايف كل حاجة لايف.</p>
    <div class="mm-steps"><div><b>١</b>لو الكارتين زي بعض: نقطة ليك وتكمّل دورك</div><div><b>٢</b>كل كارتين يتطابقوا تظهر ذكرى ورسالة</div><div><b>٣</b>لو مختلفين: الدور يروح للتاني</div></div>
    ${ph||noPhoto?`<p class="mm-note">${ph?'لسه فيه رسايل نموذجية':'لسه مفيش صور'}، جهّزوها من «صورنا ورسايلنا»</p>`:''}
    <div class="row" style="justify-content:center">${opts.map((n,i)=>`<button class="btn ${i?'ghost':''}" data-n="${n}">${n*2} كارت</button>`).join('')}</div>
    <button class="btn ghost sm" id="mmed" style="margin-top:12px">صورنا ورسايلنا</button></div>`;
   V.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n));
   V.querySelector('#mmed').onclick=()=>{sfx.tap();openEditor()};
  }

  /* ---------- board ---------- */
  function buildBoard(s){
   boardKey=s.deck.join(',');prevOpen=(s.open||[]).slice();prevMt={...(s.mt||{})};
   V.innerHTML=`<div id="mmsb"></div><div class="mm-turn" id="mmt"></div>
    <div class="mm-g" id="mmg">${s.deck.map((id,i)=>{const p=pair(id,s);return`<div class="mm-c dl" data-i="${i}" style="--i:${i}"><div class="in">
     <div class="f bkw mm-bk">${back()}</div>
     <div class="f fc" data-ph="${id}" style="--h:${p.h};${bgStyle(id)}"><span class="em">${p.icon}</span><u>${esc(p.t)}</u></div></div></div>`}).join('')}</div>
    <div class="mm-ft"><span class="chip" id="mmp"></span><span class="chip" id="mmm"></span></div>`;
   paint(V);
   later(()=>V.querySelectorAll('.mm-c.dl').forEach(c=>c.classList.remove('dl')),s.deck.length*45+700);
   V.querySelectorAll('.mm-c').forEach(c=>{
    c.onclick=()=>flip(+c.dataset.i);
    c.onpointerdown=()=>{const s=ctx.state;if(s.turn===me&&(s.open||[]).length<2&&!c.classList.contains('up'))ctx.emit('hv',{i:+c.dataset.i})};
   });
  }
  function updateBoard(s){
   const open=s.open||[],mt=s.mt||{},sc=s.sc||[0,0],deck=s.deck,myTurn=s.turn===me&&s.phase==='play';
   V.querySelector('#mmsb').innerHTML=scoreBar(sc,s.turn,[ctx.name(0),ctx.name(1)]);
   const t=V.querySelector('#mmt');t.style.setProperty('--pc',ctx.color(s.turn));t.className='mm-turn'+(myTurn?' me':'');
   t.innerHTML=s.phase==='end'?'خلصت! ❤️':myTurn?`${heart(ctx.color(me))} دورك! ${open.length===1?'اقلب الكارت التاني':'اقلب كارتين'}`
    :`<span style="color:${ctx.color(s.turn)}">دور ${esc(ctx.name(s.turn))}</span><span class="dots"><i></i><i></i><i></i></span>${ctx.online(s.turn)?'':'<span class="mute" style="font-size:13px">(مش متصل)</span>'}`;
   V.querySelector('#mmg').classList.toggle('wait',!myTurn);
   V.querySelector('#mmp').textContent=`اتجمع ${Object.keys(mt).length/2} من ${s.n}`;
   V.querySelector('#mmm').textContent=`المحاولات: ${s.mv||0}`;
   const miss=open.length===2&&deck[open[0]]!==deck[open[1]];
   V.querySelectorAll('.mm-c').forEach(c=>{const i=+c.dataset.i,m=mt[i];
    c.classList.toggle('up',open.includes(i)||m!=null);
    c.classList.toggle('no',miss&&open.includes(i));
    c.classList.toggle('mt',m!=null);
    if(m!=null){c.style.setProperty('--mc',ctx.color(m));
     if(prevMt[i]==null){c.classList.add('nw');later(()=>c.classList.remove('nw'),1600)}
     if(!c.querySelector('.bd'))c.insertAdjacentHTML('beforeend',`<span class="bd">${heart('#2a0d1a')}</span>`)}
    else{const b=c.querySelector('.bd');if(b)b.remove()}
   });
   open.filter(i=>!prevOpen.includes(i)).forEach(()=>sfx.flip());
   if(prevTurn!=null&&prevTurn!==s.turn&&s.turn===me){sfx.ping();if(navigator.vibrate)navigator.vibrate(30)}
   prevOpen=open.slice();prevTurn=s.turn;prevMt={...mt};
  }

  function flip(i){
   const s=ctx.state;if(s.phase!=='play')return;
   const open=s.open||[],mt=s.mt||{};
   if(s.turn!==me){const c=V.querySelector(`.mm-c[data-i="${i}"]`);if(c&&!c.classList.contains('up')){c.classList.remove('shake');void c.offsetWidth;c.classList.add('shake')}toast('استنى دورك');return}
   if(open.length>=2||open.includes(i)||mt[i]!=null)return;
   ctx.set({open:open.concat(i)});
  }

  /* resolve a 2-card turn: flipper's phone after the animation; the other phone only as a fallback */
  function maybeResolve(s){
   const open=s.open||[];if(s.phase!=='play'||open.length!==2)return;
   const key=open.join('-')+'|'+(s.mv||0);if(key===resolveKey)return;resolveKey=key;
   const match=s.deck[open[0]]===s.deck[open[1]];
   if(!match)later(()=>{if((ctx.state.open||[]).join('-')===open.join('-'))sfx.bad()},700);
   clearTimeout(rt);
   rt=later(()=>{const c=ctx.state;if(c.phase!=='play'||(c.open||[]).join('-')!==open.join('-')||(c.mv||0)!==(s.mv||0))return;
    const [a,b]=c.open,f=c.turn,mv=(c.mv||0)+1;
    if(c.deck[a]===c.deck[b]){const mt={...(c.mt||{}),[a]:f,[b]:f},sc=(c.sc||[0,0]).slice();sc[f]++;
     ctx.set({open:[],mt,sc,mv,rev:{id:c.deck[a],by:f,k:((c.rev&&c.rev.k)||0)+1,a,b},phase:Object.keys(mt).length>=c.deck.length?'end':'play'})}
    else ctx.set({open:[],turn:1-f,mv})},
   s.turn===me?(match?850:1500):4200);
  }

  /* ---------- reveal overlay ---------- */
  const burst=()=>`<div class="mm-hs">${Array.from({length:14},(_,k)=>{const a=k/14*Math.PI*2,r=130+Math.random()*70;
   return`<i style="--d:${(k%5)*60}ms;--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r}px;--r:${Math.random()*80-40}deg">${heart(k%3?'#ff6b8b':'#ffc857')}</i>`}).join('')}</div>`;
  function showReveal(r,replay){
   const s=ctx.state,p=pair(r.id,s),idx=Object.keys(s.mt||{}).length/2;
   ovOpen=true;
   const words=esc(p.m).split(/\s+/).map((w,k)=>`<span style="--d:${k*70}ms">${w}</span>`).join(' ');
   O.innerHTML=`<div class="mm-ov"><div class="mm-big" style="--mc:${ctx.color(r.by)}">${replay?'':burst()}
    <div class="mm-bc"><div class="im" data-ph="${r.id}" style="--h:${p.h};${bgStyle(r.id)}"><span class="em">${p.icon}</span></div>
     <div class="tg"><span class="by">${replay?'':'لقاها '}${esc(ctx.name(r.by))}</span>${!replay&&s.n?`<span>ذكرى ${idx} من ${s.n}</span>`:''}</div>${p.by!=null?`<div class="wb">${ctx.g('{كتبها|كتبتها}',p.by)} ${esc(ctx.name(p.by))} ✍️</div>`:''}
     <h3>${esc(p.t)}</h3>${p.d?`<div class="dt">${esc(p.d)}</div>`:''}<p>${words}</p></div>
    <button class="btn wide" id="mmok">كمّل ❤</button></div></div>`;
   paint(O);
   O.querySelector('#mmok').onclick=()=>{sfx.tap();closeReveal()};
  }
  function closeReveal(){const ov=O.querySelector('.mm-ov');ovOpen=false;if(!ov)return;ov.classList.add('out');
   later(()=>{if(!ovOpen)O.innerHTML='';if(ctx.state.phase==='end'&&V.querySelector('.mm-end'))celebrate()},300)}

  /* ---------- end ---------- */
  function renderEnd(s){
   boardKey=null;const sc=s.sc||[0,0],w=sc[0]===sc[1]?-1:(sc[0]>sc[1]?0:1);
   ctx.done({id:'memory.'+ctx.hash(s.deck||[]),w,sc,note:`${s.mv||0} محاولات`,delay:3800});
   const ids=[...new Set(s.deck||[])],W=C.win||{},mt=s.mt||{};
   V.innerHTML=`<div class="center mm-end"><div class="trophy">${heart(w<0?'#ff4d6d':ctx.color(w),'width="84" style="margin:auto" class="beat"')}</div>
    <h3 class="pop" style="animation-delay:.15s">${esc(clean(W.title)||'كل الذكريات اتجمعت ❤️')}</h3>
    <p class="mute pop" style="animation-delay:.3s;margin:6px 0 10px">${esc(clean(W.message)||'ولسه ذكريات كتير جاية.')}</p>
    ${scoreBar(sc,w<0?null:w,[ctx.name(0),ctx.name(1)])}
    <p class="pop" style="animation-delay:.45s;font-weight:800;margin:0">${w<0?'تعادل! الذكريات دي بتاعتكم انتو الاتنين':`${esc(ctx.name(w))} جمع ذكريات أكتر`} · ${s.mv||0} محاولات</p>
    <p class="mute" style="font-size:13px;margin:10px 0 0">دوس على أي ذكرى تفتحها تاني</p>
    <div class="mm-gal">${ids.map((id,k)=>{const p=pair(id,s),ci=s.deck.indexOf(id),by=mt[ci]??0;
     return`<button class="rise" style="--i:${k};--h:${p.h};--mc:${ctx.color(by)};${bgStyle(id)}" data-ph="${id}" data-g="${id}" data-by="${by}"><span class="em">${p.icon}</span><u>${esc(p.t)}</u></button>`}).join('')}</div>
    <div class="row" style="justify-content:center"><button class="btn" id="mmag">نلعب تاني</button><button class="btn ghost" id="mmx">القائمة</button></div></div>`;
   paint(V);
   V.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{sfx.pop();showReveal({id:b.dataset.g,by:+b.dataset.by},true)});
   V.querySelector('#mmag').onclick=()=>{sfx.tap();ctx.reset({...keepCfg(ctx.state),phase:'intro'})};
   V.querySelector('#mmx').onclick=()=>ctx.exit();
   if(!ovOpen)celebrate();
  }
  function celebrate(){if(shownEnd)return;shownEnd=true;sfx.win();confetti(180);later(()=>confetti(90,.2,.3),500);later(()=>confetti(90,.8,.3),900)}

  /* ---------- editor: photos + messages (synced to both phones) ---------- */
  function openEditor(){
   const s=ctx.state;
   O.innerHTML=`<div class="mm-ed"><div class="hd"><button class="ib" id="mmeb" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button><h3>صورنا ورسايلنا</h3></div>
    <p class="mute center" style="max-width:520px;margin:-4px auto 14px;font-size:14px">انتو الاتنين تقدروا تختاروا صورة لكل ذكرى وتكتبوا رسالتها، وكل ذكرى بيتكتب عليها مين كتبها. اللي تحفظه بيوصل للموبايل التاني على طول.</p>
    ${RAW.map(r=>{const p=pair(r.id,s),c=cfgOf(r.id,s)||{};
     return`<div class="mm-er" data-id="${r.id}"><label class="th" data-ph="${r.id}" style="--h:${p.h};${bgStyle(r.id)}"><span class="em">${p.icon}</span><small>${c.img?'غيّر الصورة':'+ صورة'}</small><input type="file" accept="image/*"></label>
      <div class="fs"><input data-k="t" maxlength="40" placeholder="العنوان" value="${esc(c.t??clean(r.title))}"><input data-k="d" maxlength="40" placeholder="التاريخ (اختياري)" value="${esc(c.d??clean(r.date))}"><textarea data-k="m" maxlength="400" placeholder="${esc(C.message_placeholder||'الرسالة اللي هتظهر لما الكارتين يتطابقوا')}">${esc(c.m??(isPh(r.message)?'':clean(r.message)))}</textarea></div>
      ${r.optional?'<div class="opt-l">ذكرى إضافية: بتدخل اللعب لما تكتب رسالتها (وبيها يبقى فيه ١٦ كارت)</div>':''}
      <div class="ac">${cfgOf(r.id,s)?'<button class="btn ghost sm" data-x>رجّع الأصلي</button>':''}<button class="btn sm" data-s>احفظ</button></div></div>`}).join('')}
   </div>`;
   paint(O);
   O.querySelector('#mmeb').onclick=()=>{sfx.tap();O.innerHTML=''};
   O.querySelectorAll('.mm-er').forEach(row=>{const id=row.dataset.id;
    const vals=()=>{const o={};row.querySelectorAll('[data-k]').forEach(i=>o[i.dataset.k]=i.value.trim());return o};
    row.querySelector('[data-s]').onclick=()=>{ctx.set({['cfg_'+id]:{...(cfgOf(id)||{}),...vals(),by:me}});sfx.good();toast('اتحفظت ❤')};
    const x=row.querySelector('[data-x]');if(x)x.onclick=()=>{ctx.set({['cfg_'+id]:null});sfx.tap();toast('رجعت للأصلي');later(openEditor,60)};
    row.querySelector('input[type=file]').onchange=async e=>{const f=e.target.files[0];if(!f)return;
     const sm=row.querySelector('small');sm.textContent='بنرفع...';
     try{const d=await shrink(f,560);const aid=ctx.assets.put(d);imgCache[id]=d;imgSrc[id]='a:'+aid;
      ctx.set({['cfg_'+id]:{...(cfgOf(id)||{}),...vals(),img:aid,by:me}});
      const th=row.querySelector('.th');th.style.backgroundImage=`url('${d}')`;th.querySelector('.em').style.display='none';sm.textContent='غيّر الصورة';sfx.pop()}
     catch(err){sm.textContent='+ صورة';toast('الصورة دي مش راضية تفتح')}};
   });
  }

  /* ---------- main render ---------- */
  function render(s,changed){
   const ph=s.phase||'intro';
   if(ph==='intro'){boardKey=null;endKey=null;renderIntro(s);return}
   if(ph==='play'&&boardKey!==(s.deck||[]).join(','))buildBoard(s);
   if(boardKey){if(changed&&changed.some(k=>k.startsWith('cfg_')))paint(V);updateBoard(s);maybeResolve(s)}
   // a fresh match: celebrate on both phones, then open the memory
   if(s.rev&&s.rev.k!==shownRev){shownRev=s.rev.k;const r=s.rev;
    sfx.good();
    const c=V.querySelector(`.mm-c[data-i="${r.a}"]`);let ox=.5,oy=.45;
    if(c){const b=c.getBoundingClientRect();ox=(b.left+b.width/2)/innerWidth;oy=(b.top+b.height/2)/innerHeight}
    later(()=>{confetti(60,ox,oy);[r.a,r.b].forEach(k=>{const e=V.querySelector(`.mm-c[data-i="${k}"]`);if(e)ctx.ui.burst(e,10)})},550);
    later(()=>showReveal(r),1050)}
   if(ph==='end'){const k=(s.deck||[]).join(',')+'|'+(s.mv||0);
    if(endKey!==k){endKey=k;if(boardKey)later(()=>{if(ctx.state.phase==='end')renderEnd(ctx.state)},1100);else renderEnd(s)}}
  }
  ctx.watch((s,changed)=>render(s,changed));
  ctx.on('hv',(d,{mine})=>{if(mine)return;const c=V.querySelector(`.mm-c[data-i="${d.i}"]`);if(!c)return;
   c.style.setProperty('--hc',ctx.color(ctx.other));c.classList.add('hv');later(()=>c.classList.remove('hv'),700)});
  ctx.onPresence(()=>{const s=ctx.state;if(s.phase==='play'&&boardKey)updateBoard(s)});
 },
 unmount(ctx){(ctx._mmT||[]).forEach(clearTimeout)}
});
