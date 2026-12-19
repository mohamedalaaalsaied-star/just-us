/* games/lock.js — «القفل»: a two-person escape lock. Each phone sees only half of the answer:
   one of you holds the lock (the symbols on it and the keypad), the other holds the key book (which
   symbol is which number, and the level's rule). Tap a symbol or a number to send it to the other
   phone, or talk on a call, and open the lock before the time runs out. Three locks a round; you
   swap roles every lock.
   Shared state (scope g.lock):
     phase: 'intro'|'play'|'open'|'fail'|'end'   lvl: 0..2   seed   t0 (ms)   ok: locks opened
     guide: seat holding the key book this lock   tries: wrong codes this lock   last: last wrong code
   Taps sent to the other phone are events ('say'), never stored. */
Game.register({
 id:'lock',solo:false,order:3,title:'القفل',desc:'كل واحد شايف نص الحل، افتحوا القفل قبل الوقت',isNew:true,
 colors:['#20c997','#0b7285'],
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="21" width="30" height="21" rx="5"/><path d="M16 21v-6a8 8 0 0116 0v6"/><path d="M24 29v5"/><circle cx="24" cy="29" r="1.5" fill="#fff"/></svg>',
 css:`
.lk-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.lk-lv{display:flex;gap:6px}.lk-lv i{width:28px;height:8px;border-radius:9px;background:rgba(255,255,255,.12)}.lk-lv i.ok{background:#20c997}.lk-lv i.cur{background:var(--gold)}
.lk-tm{font:34px Lalezar,sans-serif;min-width:70px;text-align:center}.lk-tm.low{color:#ff6b6b;animation:beat 1s infinite}
.lk-role{display:flex;align-items:center;gap:8px;font-weight:800;margin-bottom:10px}
.lk-role span{padding:3px 12px;border-radius:999px;background:rgba(32,201,151,.18);border:1px solid rgba(32,201,151,.5);font-size:13px}
.lk-box{border-radius:26px;padding:18px 14px;background:linear-gradient(180deg,#1f3b3a,#0f2124);border:1px solid rgba(32,201,151,.35);box-shadow:inset 0 0 40px rgba(0,0,0,.4)}
.lk-syms{display:flex;justify-content:center;gap:8px;direction:ltr;margin-bottom:14px}
.lk-sym{width:58px;height:66px;border-radius:14px;display:grid;place-items:center;font-size:30px;background:#0b1718;border:2px solid #2b5c57;position:relative;transition:transform .15s}
.lk-sym:active{transform:scale(.9)}
.lk-sym.b{border-color:#4dabf7;box-shadow:0 0 0 3px rgba(77,171,247,.25) inset;background:#0b1a2a}
.lk-sym.r{border-color:#ff6b88;box-shadow:0 0 0 3px rgba(255,107,136,.25) inset;background:#2a0b16}
.lk-sym small{position:absolute;bottom:2px;font-size:10px;font-weight:800;color:#8ce99a}
.lk-in{display:flex;justify-content:center;gap:8px;direction:ltr;margin-bottom:12px}
.lk-in b{width:46px;height:54px;border-radius:12px;display:grid;place-items:center;font:30px Lalezar,sans-serif;background:rgba(0,0,0,.35);border:1.5px solid rgba(255,255,255,.18)}
.lk-in b.cur{border-color:var(--gold)}
.lk-in.bad{animation:shake .45s}
.lk-pad{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;direction:ltr}
.lk-pad button{min-height:50px;border-radius:14px;font:24px Lalezar,sans-serif;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14)}
.lk-pad button:active{transform:scale(.92);background:rgba(255,255,255,.18)}
.lk-acts{display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-top:10px}
.lk-book{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;direction:ltr}
.lk-k{border-radius:14px;padding:6px 0 4px;text-align:center;background:#0b1718;border:1.5px solid #2b5c57;display:grid;gap:0;transition:transform .15s}
.lk-k:active{transform:scale(.9)}
.lk-k span{font-size:26px;line-height:1.2}.lk-k b{font:24px Lalezar,sans-serif;color:#8ce99a}
.lk-rules{margin-top:12px;display:grid;gap:6px}
.lk-rule{padding:9px 12px;border-radius:14px;background:rgba(255,200,87,.1);border:1px solid rgba(255,200,87,.35);font-weight:700;font-size:14.5px}
.lk-feed{min-height:58px;margin-top:12px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-content:flex-start}
.lk-say{padding:5px 12px;border-radius:999px;font-weight:800;background:var(--pc);color:#2a0b16;animation:pop .35s var(--ease)}
.lk-say.mine{opacity:.55}
.lk-big{text-align:center;padding:24px 8px}
.lk-big .em{font-size:76px;line-height:1;animation:pop .5s var(--ease)}
.lk-big h3{font-size:30px;margin:10px 0 6px}
.lk-steps{text-align:start;margin:12px 0 16px;padding-inline-start:20px;line-height:1.9}`,
 mount(ctx){
  const {esc,sfx,toast,confetti,burst}=ctx.ui;
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i)),AR=n=>Number(n).toLocaleString('ar-EG');
  const SY=['🌙','⭐','❤️','🌸','☀️','🍀','💎','🔥','🎈','🦋'];
  const DUR=[90,100,120],LEN=[4,4,5];
  let typed='',timer=null,shownPhase='',feed=[];

  /* everything about one lock comes from (seed, lvl), so both phones work it out the same way */
  function puzzle(seed,lvl){const R=ctx.rand(seed*7+lvl*131+17);const sh=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
   const digits=sh([0,1,2,3,4,5,6,7,8,9]),map={};SY.forEach((s,i)=>map[s]=digits[i]);
   const n=LEN[lvl],syms=[];for(let i=0;i<n;i++)syms.push(SY[Math.floor(R()*SY.length)]);
   const cols=syms.map(()=>lvl>=1?(R()<.5?'b':'r'):'');
   if(lvl===2&&!syms.includes('🔥')&&R()<.5)syms[Math.floor(R()*n)]='🔥';
   let code=syms.map((s,i)=>{let d=map[s];if(cols[i]==='b')d=(d+1)%10;return d});
   const rev=lvl===2&&syms.includes('🔥');if(rev)code=code.reverse();
   const rules=[];if(lvl>=1)rules.push('🔵 لو الرمز أزرق: زوّد ١ على رقمه (٩ تبقى ٠). الأحمر زي ما هو.');
   if(lvl===2)rules.push('🔥 لو فيه نار في القفل: اقروا الأرقام بالعكس، من الآخر للأول.');
   return{map,syms,cols,code:code.join(''),rules}}

  const s=()=>ctx.state;
  function start(){sfx.tap();ctx.reset({phase:'play',lvl:0,seed:Math.floor(Math.random()*1e9),t0:Date.now()+3500,ok:0,guide:Math.random()<.5?0:1,tries:0})}
  function left(){const S=s();return Math.max(0,Math.ceil((S.t0+DUR[S.lvl]*1000-Date.now())/1000))}
  function say(t){ctx.emit('say',{t,by:me});sfx.tap()}

  function render(){const S=s();clearInterval(timer);
   if(!S.phase||S.phase==='intro'){ctx.el.innerHTML=`<div class="card lk-big"><div class="em">🔐</div><h3>افتحوا القفل سوا</h3>
     <ol class="lk-steps"><li>واحد معاه <b>القفل</b>: شايف رموز وعنده الأرقام.</li><li>والتاني معاه <b>كتاب المفاتيح</b>: كل رمز بيساوي كام، وقواعد المرحلة.</li><li>دوسوا على أي رمز أو رقم يتبعت للتاني، أو اتكلموا في التليفون.</li><li>٣ أقفال، كل واحد أصعب، وبتبدلوا الأدوار.</li></ol>
     <button class="btn wide" id="lkgo">يلا نبدأ</button>${ctx.online(ot)?'':`<p class="mute center" style="margin:10px 0 0">${ctx.g('محتاجين {يفتح|تفتح}',ot)} ${nm(ot)} اللعبة معاك</p>`}</div>`;
    ctx.el.querySelector('#lkgo').onclick=start;return}
   if(S.phase==='end'){const n=S.ok||0;ctx.el.innerHTML=`<div class="card lk-big"><div class="em">${n===3?'🏆':n?'🗝️':'🔒'}</div><h3>${n===3?'فتحتوا كل الأقفال!':n?`فتحتوا ${AR(n)} من ٣`:'الأقفال كسبت المرة دي'}</h3><p class="mute">${n===3?'فريق واحد بجد ❤':'جربوا تاني، المرة الجاية أسرع'}</p><button class="btn wide" id="lkgo">نلعب تاني</button></div>`;
    ctx.el.querySelector('#lkgo').onclick=start;
    if(shownPhase!=='end'+S.seed){shownPhase='end'+S.seed;if(n===3){sfx.win();confetti(140)}ctx.done({id:'lock.'+S.seed,w:-1,pct:Math.round(n/3*100),title:'القفل',note:n===3?'فتحتوا التلات أقفال':`فتحتوا ${AR(n)} من ٣`})}
    return}
   if(S.phase==='open'||S.phase==='fail'){const okk=S.phase==='open',P=puzzle(S.seed,S.lvl);
    ctx.el.innerHTML=`<div class="card lk-big"><div class="em">${okk?'🔓':'⏰'}</div><h3>${okk?'القفل اتفتح!':S.tries>=3?'خلصت المحاولات':'الوقت خلص'}</h3><p class="mute">الكود كان <b style="font-size:22px;letter-spacing:4px;direction:ltr;display:inline-block">${P.code}</b></p>
     <button class="btn wide" id="lknext">${S.lvl<2?'القفل اللي بعده':'النتيجة'}</button></div>`;
    if(shownPhase!==S.phase+S.lvl+S.seed){shownPhase=S.phase+S.lvl+S.seed;okk?(sfx.win(),confetti(80,.5,.35)):sfx.bad()}
    ctx.el.querySelector('#lknext').onclick=()=>{if(s().lvl!==S.lvl||s().phase!==S.phase)return;sfx.tap();
     S.lvl<2?ctx.set({phase:'play',lvl:S.lvl+1,t0:Date.now()+2500,guide:1-S.guide,tries:0,last:null}):ctx.set({phase:'end'})};return}
   /* play */
   const P=puzzle(S.seed,S.lvl),guide=S.guide===me;
   const wait=S.t0-Date.now();
   if(wait>0){ctx.el.innerHTML=`<div class="card lk-big"><div class="em">${guide?'📖':'🔐'}</div><h3>القفل ${['الأول','التاني','التالت'][S.lvl]}</h3><p class="mute">${guide?'انت معاك كتاب المفاتيح':'انت معاك القفل'}</p></div>`;timer=setTimeout(render,wait+30);return}
   const head=`<div class="lk-top"><div class="lk-lv">${[0,1,2].map(i=>`<i class="${i<S.lvl?'ok':i===S.lvl?'cur':''}"></i>`).join('')}</div><div class="lk-tm" id="lktm"></div></div>
    <div class="lk-role"><span>${guide?'📖 كتاب المفاتيح':'🔐 القفل'}</span><small class="mute">${guide?`${nm(ot)} معا${ctx.isMale(ot)?'ه':'ها'} القفل`:`${nm(ot)} معا${ctx.isMale(ot)?'ه':'ها'} المفاتيح`}</small></div>`;
   if(guide){ctx.el.innerHTML=head+`<div class="lk-box"><div class="lk-book">${SY.map(x=>`<button class="lk-k" data-k="${x}"><span>${x}</span><b>${P.map[x]}</b></button>`).join('')}</div>
     <div class="lk-rules">${P.rules.length?P.rules.map(r=>`<div class="lk-rule">${r}</div>`).join(''):'<div class="lk-rule">المرحلة دي سهلة: كل رمز رقمه زي ما هو 👆</div>'}</div></div>
     <div class="lk-feed" id="lkfeed"></div><p class="mute center" style="font-size:13px;margin:4px 0 0">دوس على أي رمز يتبعت لـ${nm(ot)} برقمه</p>`;
    ctx.el.querySelector('.lk-book').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;say(`${b.dataset.k} = ${P.map[b.dataset.k]}`)}}
   else{const n=P.syms.length;ctx.el.innerHTML=head+`<div class="lk-box"><div class="lk-syms">${P.syms.map((x,i)=>`<button class="lk-sym ${P.cols[i]}" data-i="${i}">${x}</button>`).join('')}</div>
     <div class="lk-in" id="lkin">${Array.from({length:n},(_,i)=>`<b class="${i===typed.length?'cur':''}">${typed[i]??''}</b>`).join('')}</div>
     <div class="lk-pad">${[1,2,3,4,5,6,7,8,9,0].map(d=>`<button data-d="${d}">${d}</button>`).join('')}</div>
     <div class="lk-acts"><button class="btn ghost sm" id="lkdel">امسح</button><button class="btn sm" id="lkok">افتح 🔓</button></div></div>
     <div class="lk-feed" id="lkfeed"></div><p class="mute center" style="font-size:13px;margin:4px 0 0">دوس على أي رمز في القفل يتبعت لـ${nm(ot)} بلونه${S.tries?` · غلطتوا ${AR(S.tries)} من ٣`:''}</p>`;
    const paint=()=>{ctx.el.querySelector('#lkin').innerHTML=Array.from({length:n},(_,i)=>`<b class="${i===typed.length?'cur':''}">${typed[i]??''}</b>`).join('')};
    ctx.el.querySelector('.lk-syms').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;const i=+b.dataset.i;say(`${P.syms[i]}${P.cols[i]==='b'?' أزرق':P.cols[i]==='r'?' أحمر':''} (رقم ${AR(i+1)})`)};
    ctx.el.querySelector('.lk-pad').onclick=e=>{const b=e.target.closest('[data-d]');if(!b||typed.length>=n)return;typed+=b.dataset.d;sfx.tick();paint()};
    ctx.el.querySelector('#lkdel').onclick=()=>{typed=typed.slice(0,-1);sfx.tap();paint()};
    ctx.el.querySelector('#lkok').onclick=()=>{if(typed.length<n)return toast('كمّل الأرقام');const S2=s();if(S2.phase!=='play'||S2.lvl!==S.lvl)return;
     if(typed===P.code){ctx.set({phase:'open',ok:(S2.ok||0)+1});typed=''}
     else{const t=(S2.tries||0)+1;sfx.bad();const el=ctx.el.querySelector('#lkin');el.classList.remove('bad');void el.offsetWidth;el.classList.add('bad');
      ctx.set(t>=3?{phase:'fail',tries:t,last:typed}:{tries:t,last:typed});typed='';setTimeout(paint,450)}}}
   drawFeed();
   const tick=()=>{const l=left(),el=ctx.el.querySelector('#lktm');if(el){el.textContent=`${Math.floor(l/60)}:${String(l%60).padStart(2,'0')}`;el.classList.toggle('low',l<=15)}
    if(l<=0){clearInterval(timer);const S2=s();if(S2.phase==='play'&&S2.lvl===S.lvl&&S2.guide===me)ctx.set({phase:'fail'})}};
   tick();timer=setInterval(tick,500)}
  function drawFeed(){const f=ctx.el.querySelector('#lkfeed');if(!f)return;f.innerHTML=feed.slice(-8).map(x=>`<span class="lk-say ${x.by===me?'mine':''}" style="--pc:${x.by===me?'#c9a7b4':ctx.color(x.by)}">${esc(x.t)}</span>`).join('')}
  ctx.on('say',(d,m)=>{feed.push({t:d.t,by:d.by});if(!m.mine){sfx.pop();try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}}drawFeed()});
  let lastKey='';
  ctx.watch(S=>{const k=[S.phase,S.lvl,S.seed,S.t0].join('|');if(k!==lastKey){lastKey=k;typed='';feed=[]}
   render();
   if(S.phase==='play'&&S.tries&&S.guide===me&&S.last){const f=ctx.el.querySelector('#lkfeed');if(f&&!f.querySelector('.bad')){f.insertAdjacentHTML('afterbegin',`<span class="lk-say bad" style="--pc:#ff8787">✗ ${esc(S.last)} غلط</span>`)}}});
  ctx.cleanup(()=>{clearInterval(timer);clearTimeout(timer)});
 }
});
