/* games/touch.js — «صوابعنا»: put a finger on the screen and see where the other one's finger is,
   as a circle of light, live. When the two fingers meet, both phones pulse like a heartbeat;
   hold them together for 3 seconds and it counts as a touch («لمسة»).
   Second tab «نفس اللحظة»: tap the heart at the same moment (a shared 3-2-1 helps).
   Shared state (scope g.touch): n = touches, s = same-moment hits, mode: 'touch'|'same' (written by
   seat 0, or by whoever switches the tab). Finger positions and taps are events only (never stored). */
Game.register({
 id:'touch',solo:false,order:2,title:'صوابعنا',desc:'تلمسوا الشاشة سوا، ولما الصوابع تتقابل الموبايل ينبض',isNew:true,
 colors:['#ff6b88','#9775fa'],
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M16 30V12a3 3 0 016 0v14"/><path d="M22 22v-3a3 3 0 016 0v4"/><path d="M28 23a3 3 0 016 0v7c0 7-5 12-11 12h-1c-5 0-8-3-10-7l-4-7a3 3 0 015-3l2 3"/><path d="M36 6c-2-2-5-1-5 1.5 0 2.5 5 5 5 5s5-2.5 5-5C41 5 38 4 36 6z" fill="#fff"/></svg>',
 css:`
.tc-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:5px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid var(--line);margin-bottom:10px}
.tc-tabs button{min-height:42px;border-radius:999px;font-weight:800;font-size:15px}
.tc-tabs button.on{background:linear-gradient(180deg,var(--b1),var(--b2));color:#fff}
.tc-pad{position:relative;height:min(58vh,480px);border-radius:28px;overflow:hidden;touch-action:none;
 background:radial-gradient(120% 80% at 50% 0%,#2a0f3a,#12061c 70%);border:1px solid var(--line);box-shadow:inset 0 0 60px rgba(0,0,0,.5)}
.tc-pad::before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.5) 1px,transparent 1.4px);background-size:34px 34px;opacity:.12}
.tc-hint{position:absolute;inset:auto 0 18px;text-align:center;font-weight:700;color:rgba(255,243,246,.7);pointer-events:none;padding:0 20px;transition:opacity .3s}
.tc-f{position:absolute;left:0;top:0;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;pointer-events:none;opacity:0;
 background:radial-gradient(circle,var(--pc) 0%,color-mix(in srgb,var(--pc) 40%,transparent) 35%,transparent 70%);transition:opacity .35s;will-change:transform}
.tc-f.on{opacity:1}
.tc-f.them{transition:opacity .35s,transform .09s linear}
.tc-f.ghost{opacity:.25}
.tc-f b{position:absolute;inset:auto 0 -20px;text-align:center;font-size:12px;font-weight:800;color:var(--pc);white-space:nowrap}
.tc-f i{position:absolute;inset:30%;border-radius:50%;border:2px solid #fff;opacity:.85}
.tc-pad.meet .tc-f i{animation:tcRing 1s ease-out infinite}
.tc-pad.meet .tc-f b{opacity:0}
@keyframes tcRing{to{transform:scale(2.6);opacity:0}}
.tc-glow{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(circle at var(--x) var(--y),rgba(255,107,136,.55),transparent 45%);transition:opacity .4s}
.tc-pad.meet .tc-glow{opacity:1;animation:tcBeat 1s ease-in-out infinite}
@keyframes tcBeat{0%,100%{filter:brightness(1)}15%{filter:brightness(1.6)}30%{filter:brightness(1)}45%{filter:brightness(1.4)}}
.tc-hold{position:absolute;left:50%;top:16px;transform:translateX(-50%);font:22px Lalezar,sans-serif;padding:4px 16px;border-radius:999px;background:rgba(0,0,0,.4);opacity:0;transition:opacity .3s}
.tc-pad.meet .tc-hold{opacity:1}
.tc-cnt{display:flex;justify-content:center;gap:10px;margin-top:12px;flex-wrap:wrap}
.tc-cnt span{padding:6px 14px;border-radius:999px;background:var(--card);border:1px solid var(--line);font-weight:800;font-size:14px}
.tc-cnt b{color:var(--gold)}
.tc-same{display:grid;place-items:center;gap:16px;padding:18px 0 6px}
.tc-big{width:210px;height:210px;border-radius:50%;display:grid;place-items:center;position:relative;
 background:radial-gradient(circle at 35% 30%,#ff8fa3,#e0264f 60%,#8f1737);box-shadow:0 24px 60px -20px rgba(224,38,79,.9),inset 0 -8px 24px rgba(0,0,0,.25);transition:transform .15s}
.tc-big:active{transform:scale(.9)}
.tc-big svg{width:96px;height:96px}
.tc-big.hit{animation:tcHit .8s var(--ease)}
@keyframes tcHit{30%{transform:scale(1.25)}}
.tc-big .tc-o{position:absolute;inset:-10px;border-radius:50%;border:4px solid var(--p);opacity:0}
.tc-big .tc-o.go{animation:tcO .7s ease-out}
@keyframes tcO{from{opacity:.9;transform:scale(.9)}to{opacity:0;transform:scale(1.4)}}
.tc-cd{font:64px Lalezar,sans-serif;min-height:72px;line-height:1}
.tc-cd.now{color:var(--gold);animation:pop .4s var(--ease)}
.tc-msg{min-height:28px;font-weight:800;text-align:center}`,
 mount(ctx){
  const {esc,sfx,heart,burst,toast,confetti}=ctx.ui;
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i));
  const vib=p=>{try{navigator.vibrate&&UI.LS.get('haptic',true)&&navigator.vibrate(p)}catch(e){}};
  let mode=null,pad,myF,thF,mine=null,theirs=null,lastSend=0,meetT=0,holdTimer=null,beat=null,lastN=null,lastS=null,theirLast=0,myTap=0,cdT=null;

  function shell(){const m=ctx.state.mode||'touch';mode=m;
   ctx.el.innerHTML=`<div class="tc-tabs"><button data-m="touch" class="${m==='touch'?'on':''}">✋ صوابعنا</button><button data-m="same" class="${m==='same'?'on':''}">💓 نفس اللحظة</button></div><div id="tcb"></div>
    <div class="tc-cnt"><span id="tcn"></span><span id="tcs"></span></div>`;
   ctx.el.querySelector('.tc-tabs').onclick=e=>{const b=e.target.closest('[data-m]');if(!b||b.dataset.m===mode)return;sfx.tap();ctx.set({mode:b.dataset.m})};
   m==='touch'?touchView():sameView()}

  /* ---------- fingers ---------- */
  function touchView(){const b=ctx.el.querySelector('#tcb');
   b.innerHTML=`<div class="tc-pad" id="tcpad"><div class="tc-glow"></div><div class="tc-hold" id="tchold"></div>
    <div class="tc-f them" id="tcth" style="--pc:${ctx.color(ot)}"><i></i><b>${nm(ot)}</b></div><div class="tc-f" id="tcme" style="--pc:${ctx.color(me)}"><i></i><b>انت${ctx.isMale(me)?'':'ي'}</b></div>
    <p class="tc-hint" id="tchint"></p></div>`;
   pad=b.querySelector('#tcpad');myF=b.querySelector('#tcme');thF=b.querySelector('#tcth');
   const pos=e=>{const r=pad.getBoundingClientRect();return{x:Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),y:Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))}};
   pad.addEventListener('pointerdown',e=>{e.preventDefault();try{pad.setPointerCapture(e.pointerId)}catch(_){}mine=pos(e);draw();send(true);sfx.tap()});
   pad.addEventListener('pointermove',e=>{if(!mine)return;mine=pos(e);draw();send()});
   const up=()=>{if(!mine)return;mine=null;draw();ctx.emit('f',{by:me,p:null})};
   pad.addEventListener('pointerup',up);pad.addEventListener('pointercancel',up);pad.addEventListener('lostpointercapture',up);
   hint();draw()}
  function send(force){const t=performance.now();if(!force&&t-lastSend<45){clearTimeout(send.t);send.t=setTimeout(()=>send(true),50);return}lastSend=t;
   ctx.emit('f',{by:me,p:mine&&{x:+mine.x.toFixed(4),y:+mine.y.toFixed(4)}})}
  function place(el,p){const r=pad.getBoundingClientRect();el.style.transform=`translate(${p.x*r.width}px,${p.y*r.height}px)`}
  function draw(){if(!pad||!pad.isConnected)return;
   if(mine){place(myF,mine);myF.classList.add('on')}else myF.classList.remove('on');
   if(theirs){place(thF,theirs);thF.classList.add('on');thF.classList.remove('ghost')}else{thF.classList.remove('on');if(theirLast)thF.classList.add('ghost')}
   check();hint()}
  function hint(){const h=ctx.el.querySelector('#tchint');if(!h)return;
   h.textContent=!ctx.online(ot)?`${ctx.name(ot)} مش فاتح${ctx.isMale(ot)?'':'ة'} دلوقتي، ${ctx.g('{ابعتله|ابعتلها}',ot)} من البيت`
    :mine&&theirs?'قرّب صباعك من صباع'+(ctx.isMale(ot)?'ه':'ها')+' 💞':mine?ctx.g('مستنيين {صباعه|صباعها}...',ot):theirs?`${ctx.name(ot)} ${ctx.g('{حاطط|حاططة}',ot)} صباع${ctx.isMale(ot)?'ه':'ها'}، حط صباعك`:'حط صباعك على الشاشة';
   h.style.opacity=pad&&pad.classList.contains('meet')?0:1}
  function check(){if(!pad)return;const near=mine&&theirs&&Math.hypot(mine.x-theirs.x,(mine.y-theirs.y)*1.3)<0.085;
   if(near&&!meetT){meetT=Date.now();pad.classList.add('meet');vib([40,80,40]);sfx.pop();
    beat=setInterval(()=>{vib([35,90,35]);const s=Math.floor((Date.now()-meetT)/1000);const ho=ctx.el.querySelector('#tchold');if(ho)ho.textContent=s>=3?'💞':['٣','٢','١'][s]||''},1000);
    const ho=ctx.el.querySelector('#tchold');if(ho)ho.textContent='٣';
    holdTimer=setTimeout(()=>{if(!meetT)return;sfx.win();burst(myF,22);if(ctx.isHost)ctx.set({n:(ctx.state.n||0)+1})},3000)}
   if(!near&&meetT){meetT=0;pad.classList.remove('meet');clearInterval(beat);clearTimeout(holdTimer)}
   if(near){const g=pad.querySelector('.tc-glow');g.style.setProperty('--x',(mine.x*100)+'%');g.style.setProperty('--y',(mine.y*100)+'%')}}

  /* ---------- same moment ---------- */
  function sameView(){const b=ctx.el.querySelector('#tcb');
   b.innerHTML=`<div class="tc-same"><div class="tc-cd" id="tccd"></div><button class="tc-big" id="tcbig" aria-label="دوس في نفس اللحظة">${heart('#fff')}<span class="tc-o" style="--p:${ctx.color(ot)}"></span></button>
    <div class="tc-msg" id="tcmsg">دوسوا على القلب في نفس الثانية بالظبط</div><button class="btn ghost sm" id="tc321">عدّوا سوا ٣ ٢ ١</button></div>`;
   b.querySelector('#tcbig').onclick=()=>{myTap=Date.now();sfx.tap();vib(25);ctx.emit('tap',{by:me});
    const big=b.querySelector('#tcbig');big.classList.remove('hit');void big.offsetWidth;big.classList.add('hit');
    if(myTap-theirLast<700)hit()};
   b.querySelector('#tc321').onclick=()=>{sfx.tap();ctx.emit('cd',{})}}
  function hit(){if(hit.at&&Date.now()-hit.at<1500)return;hit.at=Date.now();
   const m=ctx.el.querySelector('#tcmsg');if(m)m.textContent='في نفس اللحظة! 💓';sfx.win();vib([60,60,120]);burst(ctx.el.querySelector('#tcbig'),26);confetti(60,.5,.45);
   if(ctx.isHost)ctx.set({s:(ctx.state.s||0)+1})}
  ctx.on('tap',(d,m)=>{if(m.mine)return;theirLast=Date.now();const o=ctx.el.querySelector('.tc-o');if(o){o.classList.remove('go');void o.offsetWidth;o.classList.add('go')}
   if(theirLast-myTap<700)hit();else{const t=ctx.el.querySelector('#tcmsg');if(t&&Date.now()-(hit.at||0)>1500)t.textContent=`${ctx.name(ot)} ${ctx.g('داس',ot)}${ctx.isMale(ot)?'':'ت'}... كان ناقصك ثانية`}});
  ctx.on('cd',()=>{clearTimeout(cdT);let i=3;const el=()=>ctx.el.querySelector('#tccd');
   const tick=()=>{const c=el();if(!c)return;if(i>0){c.className='tc-cd';c.textContent=i.toLocaleString('ar-EG');sfx.tick();i--;cdT=setTimeout(tick,800)}else{c.className='tc-cd now';c.textContent='دلوقتي!';vib(50);cdT=setTimeout(()=>{const c2=el();if(c2)c2.textContent=''},1400)}};tick()});
  ctx.cleanup(()=>{clearTimeout(cdT);clearInterval(beat);clearTimeout(holdTimer)});

  ctx.on('f',(d,m)=>{if(m.mine)return;theirs=d.p;if(d.p)theirLast=Date.now();if(mode==='touch')draw()});
  ctx.onPresence(()=>{if(!ctx.online(ot)){theirs=null;if(mode==='touch')draw()}else hint()});
  ctx.watch((s,keys)=>{
   if(!ctx.el.querySelector('.tc-tabs')||(s.mode||'touch')!==mode){mine=null;meetT=0;clearInterval(beat);clearTimeout(holdTimer);shell()}
   const n=s.n||0,ss=s.s||0;
   const a=ctx.el.querySelector('#tcn'),b=ctx.el.querySelector('#tcs');
   if(a)a.innerHTML=n?`✋ <b>${n.toLocaleString('ar-EG')}</b> ${n>2&&n<=10?'لمسات':'لمسة'}`:'✋ لسه مفيش لمسات';
   if(b)b.innerHTML=ss?`💓 <b>${ss.toLocaleString('ar-EG')}</b> مرة في نفس اللحظة`:'💓 لسه ولا مرة سوا';
   if(lastN!=null&&n>lastN){toast(`لمسة رقم ${n.toLocaleString('ar-EG')} 💞`);ctx.done({id:'touch.n'+n,quiet:true,w:-1,title:'صوابعنا'})}
   if(lastS!=null&&ss>lastS)ctx.done({id:'touch.s'+ss,quiet:true,w:-1,title:'نفس اللحظة'});
   lastN=n;lastS=ss});
 }
});
