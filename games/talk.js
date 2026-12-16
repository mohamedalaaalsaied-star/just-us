/* games/talk.js — "أسئلة نتكلم فيها": ready-made conversation cards, nothing to type.
   Pick a kind (light, us, memories, deep, future, "what if"), then flip through the cards together.
   Each card is for one of you in turn (or for both), and you answer out loud / on a call.
   Shared state (scope g.talk):
     phase: 'intro'|'play'   cat: kind id | 'all' | 'fav'   deck: [question ids]   i: card index
     who: 'turns'|'both'     turn: seat answering the current card (turns mode)
   Favourites live in the durable scope p.talk ({'f.<id>': 1}) so they stay after the game. */
Game.register({
 id:'talk',order:0,title:'أسئلة نتكلم فيها',desc:'كروت أسئلة جاهزة تفتح كلام حلو، من غير كتابة',isNew:true,
 colors:['#7950f2','#c2255c'],content:'talk',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12h22a4 4 0 014 4v10a4 4 0 01-4 4H18l-7 6v-6H8a4 4 0 01-4-4V16a4 4 0 014-4z"/><path d="M38 20h2a4 4 0 014 4v8a4 4 0 01-4 4h-2v5l-6-5h-6"/></svg>',
 css:`
.tk-cats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:4px 0 14px}
.tk-cat{display:grid;justify-items:center;gap:2px;padding:14px 8px;border-radius:18px;background:var(--card);border:1.5px solid var(--line);color:var(--ink);transition:transform .2s var(--ease)}
.tk-cat:active{transform:scale(.96)}
.tk-cat .e{font-size:34px;line-height:1.15}.tk-cat b{font-size:16px}.tk-cat small{color:var(--mute);font-size:12px}
.tk-cat.all{grid-column:1/-1;background:linear-gradient(135deg,rgba(121,80,242,.35),rgba(194,37,92,.35))}
.tk-who{display:flex;justify-content:center;gap:8px;margin-bottom:12px}
.tk-who button{padding:8px 14px;border-radius:999px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);font-weight:800;font-size:14px}
.tk-who button.on{background:linear-gradient(180deg,var(--b1),var(--b2));border-color:transparent}
.tk-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
.tk-stage{position:relative;height:min(58vh,430px);perspective:1200px;touch-action:pan-y}
.tk-card{position:absolute;inset:0;border-radius:28px;padding:26px 22px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:14px;
 background:linear-gradient(160deg,#7950f2,#c2255c);color:#fff;box-shadow:0 24px 50px -18px rgba(0,0,0,.7);transform-origin:50% 120%;user-select:none;-webkit-user-select:none}
.tk-card.back{transform:translateY(14px) scale(.94);opacity:.5;filter:brightness(.7)}
.tk-card .who{display:flex;align-items:center;gap:8px;padding:6px 14px 6px 6px;border-radius:999px;background:rgba(0,0,0,.22);font-weight:800}
.tk-card .who i{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-style:normal;color:#2a0d1a;background:var(--pc);font-family:Lalezar,sans-serif}
.tk-card .q{font:30px/1.45 Lalezar,sans-serif;text-shadow:0 2px 10px rgba(0,0,0,.25)}
.tk-card .k{position:absolute;top:16px;inset-inline-start:18px;font-size:13px;opacity:.85}
.tk-card .n{position:absolute;bottom:14px;font-size:13px;opacity:.75}
.tk-card.in{animation:tkin .55s var(--ease)}
@keyframes tkin{from{transform:rotateY(-80deg) translateX(-30px);opacity:0}to{transform:none;opacity:1}}
.tk-btns{display:flex;justify-content:center;align-items:center;gap:12px;margin-top:16px}
.tk-btns .rb{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:var(--card);border:1.5px solid var(--line);color:var(--ink);font-size:22px}
.tk-btns .rb.fav.on{background:#ff4d6d;border-color:#ff4d6d}
.tk-btns .btn{min-width:140px}
.tk-tip{text-align:center;font-size:13px;margin-top:10px}`,
 mount(ctx){
  const {esc,sfx,shuffle,confetti,toast}=ctx.ui;
  const C=(ctx.content&&ctx.content.cats)||[{id:'us',t:'احنا الاتنين',e:'💞'}];
  const Q=(ctx.content&&ctx.content.questions&&ctx.content.questions.length)?ctx.content.questions:[{id:'x1',c:'us',q:'إيه أول حاجة لفتت نظر{ك|ِك} فيّا؟'}];
  const byId=Object.fromEntries(Q.map(x=>[x.id,x])),catOf=Object.fromEntries(C.map(c=>[c.id,c]));
  const me=ctx.me,nm=i=>ctx.name(i);
  const favs=()=>{const r=Game.room;return r?r.get('p.talk'):{}};
  let view='',who=ctx.local.get('who','turns'),shown=-1;
  function start(cat){const f=favs();
   const ids=Q.filter(x=>cat==='all'||(cat==='fav'?f['f.'+x.id]:x.c===cat)).map(x=>x.id);
   if(!ids.length)return toast('مفيش كروت هنا لسه');
   sfx.pop();ctx.reset({phase:'play',cat,deck:shuffle(ids),i:0,who,turn:Math.random()<.5?0:1})}
  function go(d){const s=ctx.state;if(s.phase!=='play')return;const i=s.i+d;if(i<0)return;
   sfx.flip();const p={i};if(s.who!=='both')p.turn=1-s.turn;ctx.set(p);
   if(d>0&&i%10===0&&i>0)ctx.done({id:'talk.'+ctx.hash([s.deck.slice(0,3),i]),title:`اتكلمنا في ${i.toLocaleString('ar-EG')} سؤال`,quiet:true,h:5})}
  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){if(view==='intro')return;view='intro';const f=favs(),nf=Q.filter(x=>f['f.'+x.id]).length;
    el.innerHTML=`<div class="card center pop" style="margin-bottom:14px"><h3 style="font-size:24px;margin-bottom:4px">نتكلم في إيه النهارده؟</h3>
     <p class="mute sm0" style="margin:0 0 12px">اختاروا نوع، وكل كارت يتقري ويتجاوب بالكلام. مفيش كتابة ومفيش غلط وصح.</p>
     <div class="tk-who">${[['turns','بالدور'],['both','الاتنين يجاوبوا']].map(([k,t])=>`<button data-w="${k}" class="${who===k?'on':''}">${t}</button>`).join('')}</div></div>
     <div class="tk-cats"><button class="tk-cat all" data-c="all"><span class="e">🎴</span><b>من كل حاجة</b><small>${Q.length.toLocaleString('ar-EG')} كارت</small></button>
      ${C.map(c=>`<button class="tk-cat" data-c="${esc(c.id)}"><span class="e">${esc(c.e)}</span><b>${esc(c.t)}</b><small>${Q.filter(x=>x.c===c.id).length.toLocaleString('ar-EG')} كارت</small></button>`).join('')}
      ${nf?`<button class="tk-cat" data-c="fav"><span class="e">❤️</span><b>المفضلة</b><small>${nf.toLocaleString('ar-EG')} كارت</small></button>`:''}</div>`;
    el.querySelector('.tk-who').onclick=e=>{const b=e.target.closest('[data-w]');if(!b)return;sfx.tap();who=b.dataset.w;ctx.local.set('who',who);el.querySelectorAll('[data-w]').forEach(x=>x.classList.toggle('on',x===b))};
    el.querySelector('.tk-cats').onclick=e=>{const b=e.target.closest('[data-c]');if(b)start(b.dataset.c)};return}
   const deck=s.deck||[],end=s.i>=deck.length;
   const k='p'+s.i+'.'+(end?'e':'');if(view===k){favBtn(s);return}view=k;
   if(end){el.innerHTML=`<div class="card center pop"><div style="font-size:56px">🎉</div><h3 style="font-size:26px">خلّصتوا الكروت كلها!</h3><p class="mute">${deck.length.toLocaleString('ar-EG')} سؤال اتكلمتوا فيهم</p>
     <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="tka">نوع تاني</button><button class="btn ghost" id="tkx">القائمة</button></div></div>`;
    confetti(120);sfx.win();ctx.done({id:'talk.'+ctx.hash(deck),title:'خلّصنا كروت الكلام',quiet:true,h:10});
    el.querySelector('#tka').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};el.querySelector('#tkx').onclick=()=>ctx.exit();return}
   const q=byId[deck[s.i]]||Q[0],cat=catOf[q.c]||{t:'',e:'💬'},both=s.who==='both',t=both?me:s.turn;
   const nx=byId[deck[s.i+1]];
   el.innerHTML=`<div class="tk-top"><button class="linkb" id="tkc">← غيّر النوع</button><span class="chip">${(s.i+1).toLocaleString('ar-EG')} من ${deck.length.toLocaleString('ar-EG')}</span></div>
    <div class="tk-stage" id="tks">${nx?'<div class="tk-card back"></div>':''}
     <div class="tk-card ${shown!==s.i?'in':''}" id="tkcard"><span class="k">${esc(cat.e)} ${esc(cat.t)}</span>
      <div class="who" style="--pc:${both?'#fff':ctx.color(t)}"><i>${both?'💞':esc(nm(t).slice(0,1))}</i>${both?'سؤال ليكم انتو الاتنين':`سؤال لـ${esc(nm(t))}`}</div>
      <div class="q">${esc(ctx.g(q.q,t))}</div>
      <span class="n">اسحب الكارت أو دوس «اللي بعده»</span></div></div>
    <div class="tk-btns"><button class="rb" id="tkp" aria-label="اللي قبله">→</button><button class="btn" id="tkn">اللي بعده</button><button class="rb fav" id="tkf" aria-label="حفظ في المفضلة">♡</button></div>
    <p class="tk-tip mute">${both?'كل واحد يجاوب بدوره، وبعدين اللي بعده':t===me?'جاوب بصراحة 😊'.replace('جاوب',ctx.g('{جاوب|جاوبي}',me)):`اسمع${ctx.isMale(me)?'':'ي'} ${esc(nm(t))} ${ctx.g('{بيقول|بتقول}',t)} إيه 👂`}</p>`;
   shown=s.i;favBtn(s);
   el.querySelector('#tkn').onclick=()=>go(1);el.querySelector('#tkp').onclick=()=>go(-1);
   el.querySelector('#tkc').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};
   el.querySelector('#tkf').onclick=()=>{const r=Game.room;if(!r)return;const id=deck[ctx.state.i],on=!!favs()['f.'+id];sfx.pop();r.set('p.talk',{['f.'+id]:on?null:1});if(!on)toast('اتحفظ في المفضلة ❤');setTimeout(()=>favBtn(ctx.state),60)};
   /* swipe */
   const c=el.querySelector('#tkcard');let x0=null,dx=0;
   c.onpointerdown=e=>{x0=e.clientX;dx=0;c.setPointerCapture(e.pointerId);c.style.transition='none'};
   c.onpointermove=e=>{if(x0==null)return;dx=e.clientX-x0;c.style.transform=`translateX(${dx}px) rotate(${dx/18}deg)`};
   c.onpointerup=c.onpointercancel=()=>{if(x0==null)return;x0=null;c.style.transition='transform .3s var(--ease)';
    if(Math.abs(dx)>90){c.style.transform=`translateX(${dx>0?600:-600}px) rotate(${dx>0?30:-30}deg)`;setTimeout(()=>go(1),180)}else c.style.transform=''}}
  function favBtn(s){const b=ctx.el.querySelector('#tkf');if(!b)return;const on=!!favs()['f.'+(s.deck||[])[s.i]];b.classList.toggle('on',on);b.textContent=on?'♥':'♡'}
  const r=Game.room;if(r){const u=r.watch('p.talk',()=>favBtn(ctx.state));ctx.cleanup(u)}
  ctx.watch(s=>render(s));
 }
});
