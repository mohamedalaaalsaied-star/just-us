/* games/emoji.js — "إيموجي فيلم": a film, place or thing written in emoji; both race to guess it.
   Shared state (scope g.emoji):
     phase: 'intro'|'play'|'end'   i   total   qs: [puzzle ids]   sc: [n0,n1]
     ok0 / ok1: time of a right answer (each seat writes only its own)   pass0 / pass1: gave up
     tries0 / tries1: wrong guesses (own key)
   A round ends when someone is right (earliest time wins) or both gave up. */
Game.register({
 id:'emoji',solo:false,order:10,title:'إيموجي فيلم',desc:'فيلم أو حاجة مكتوبة بإيموجي، أسرع واحد يعرفها',isNew:true,
 colors:['#fab005','#e8590c'],content:'emoji',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="17"/><path d="M16 28c2 4 5 6 8 6s6-2 8-6"/><circle cx="18" cy="20" r="1.8" fill="#fff"/><circle cx="30" cy="20" r="1.8" fill="#fff"/></svg>',
 css:`
.em-q{font-size:64px;text-align:center;letter-spacing:6px;margin:10px 0 2px;line-height:1.25;animation:pop .6s var(--ease)}
.em-k{text-align:center;margin-bottom:12px}
.em-g{display:flex;gap:8px}
.em-g input{flex:1}
.em-st{display:flex;justify-content:center;gap:8px;margin-top:12px;flex-wrap:wrap}
.em-rv{text-align:center;margin-top:14px}
.em-rv h3{font-size:30px;color:var(--gold)}`,
 mount(ctx){
  const {esc,heart,sfx,confetti,shuffle,norm,toast}=ctx.ui;
  const P0=[{id:'x1',e:'🦁👑',a:['الأسد الملك'],k:'فيلم'},{id:'x2',e:'🧊🚢💔',a:['تايتانيك'],k:'فيلم'}];
  const P=(ctx.content&&ctx.content.puzzles&&ctx.content.puzzles.length)?ctx.content.puzzles:P0;
  const byId=Object.fromEntries(P.map(x=>[x.id,x]));
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i));
  const n2=s=>norm(s).replace(/\s+/g,'');
  let view='',shown=-1,endShown=false;
  function start(total){sfx.pop();endShown=false;ctx.reset({phase:'play',i:0,total,qs:shuffle(P.map(x=>x.id)).slice(0,total),sc:[0,0],ok0:null,ok1:null,pass0:null,pass1:null,tries0:0,tries1:0})}
  const winner=s=>{const a=s.ok0,b=s.ok1;if(a&&b)return a<=b?0:1;if(a)return 0;if(b)return 1;return-1};
  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){view='intro';el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 16px">هتظهر إيموجيز عندكم انتو الاتنين في نفس اللحظة. أول واحد يكتب الإجابة الصح ياخد النقطة.</p><div class="row" style="justify-content:center"><button class="btn" data-n="8">٨ أسئلة</button><button class="btn ghost" data-n="15">١٥ سؤال</button></div></div>`;
    el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(Math.min(+b.dataset.n,P.length)));return}
   if(s.phase==='end')return renderEnd(s);
   const q=byId[(s.qs||[])[s.i]]||P[0],w=winner(s),done=w>=0||(s.pass0&&s.pass1);
   const sb=ctx.ui.scoreBar(s.sc||[0,0],null,[ctx.name(0),ctx.name(1)]);
   if(!done){if(view!=='q'+s.i){view='q'+s.i;
     el.innerHTML=`${sb}<div class="center"><span class="chip">${s.i+1} من ${s.total}</span></div><div class="em-q">${esc(q.e)}</div><div class="em-k"><span class="chip">${esc(q.k||'')}</span></div>
      <form class="em-g" id="emf"><input id="emi" maxlength="40" placeholder="الإجابة..." autocomplete="off"><button class="btn sm">جرّب</button></form>
      <div class="center" style="margin-top:8px"><button class="linkb" id="emp">مش عارف، اكشفها</button></div><div class="em-st" id="emst"></div>`;
     el.querySelector('#emf').onsubmit=e=>{e.preventDefault();const i=el.querySelector('#emi'),t=i.value.trim();if(!t)return;i.value='';const c=ctx.state;if(c.i!==s.i||c['ok'+me])return;
      if(q.a.some(a=>n2(a)===n2(t)||(n2(t).length>3&&n2(a).includes(n2(t))))){sfx.good();ctx.set({['ok'+me]:Date.now()})}else{sfx.bad();ctx.set({['tries'+me]:(c['tries'+me]||0)+1});i.parentNode.classList.add('shake');setTimeout(()=>i.parentNode.classList.remove('shake'),450)}};
     el.querySelector('#emp').onclick=()=>{sfx.tap();ctx.set({['pass'+me]:true})}}
    el.querySelector('#emst').innerHTML=[me,ot].map(i=>`<span class="chip" style="border-color:${ctx.color(i)}">${nm(i)}: ${s['pass'+i]?'استسلم 🏳️':`${(s['tries'+i]||0).toLocaleString('ar-EG')} محاولة`}</span>`).join('');
    return}
   if(view==='r'+s.i)return;view='r'+s.i;
   el.innerHTML=`${sb}<div class="em-q">${esc(q.e)}</div><div class="em-rv pop"><h3>${esc(q.a[0])}</h3><p style="font-weight:800">${w>=0?`${nm(w)} ${ctx.g('{عرفها|عرفتها}',w)} الأول ⚡`:'محدش عرفها'}</p><button class="btn wide" id="emn">${s.i+1<s.total?'اللي بعده':'النتيجة'}</button></div>`;
   if(shown!==s.i){shown=s.i;w===me?(sfx.good(),confetti(70),ctx.ui.burst(el.querySelector('.em-rv h3'))):sfx.flip();
    const ms=w>=0&&s['ok'+w]?s['ok'+w]-(s['ok'+(1-w)]||s['ok'+w]):0;ctx.ui.say(w<0?ctx.ui.line(['صعبة دي 😅','محدش جابها... عادي','دي كانت محتاجة عبقري 🤯']):ctx.ui.line([`${ctx.name(w)} أسرع من البرق ⚡`,`${ctx.name(w)} ${ctx.g('{جابها|جابتها}',w)} في ثانية 😎`,'سرعة رهيبة! 🏎️']),w<0||w!==me?'no':'')}
   el.querySelector('#emn').onclick=()=>{const c=ctx.state;if(c.i!==s.i)return;sfx.tap();const sc=(c.sc||[0,0]).slice(),ww=winner(c);if(ww>=0)sc[ww]++;
    const base={sc,ok0:null,ok1:null,pass0:null,pass1:null,tries0:0,tries1:0};ctx.set(c.i+1<c.total?{...base,i:c.i+1}:{...base,phase:'end'})}}
  function renderEnd(s){view='end';const sc=s.sc||[0,0],w=sc[0]===sc[1]?-1:sc[0]>sc[1]?0:1;
   ctx.el.innerHTML=`<div class="card center pop"><div class="crown beat">${heart(w<0?'#ff4d6d':ctx.color(w))}</div><h3 style="font-size:30px;margin-top:6px">${w<0?'تعادل!':`${nm(w)} ${ctx.g('{أسرع|أسرع}',w)} واحد 😎`}</h3>${ctx.ui.scoreBar(sc,w<0?null:w,[ctx.name(0),ctx.name(1)])}
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="ema">نلعب تاني</button><button class="btn ghost" id="emx">القائمة</button></div></div>`;
   ctx.el.querySelector('#ema').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};ctx.el.querySelector('#emx').onclick=()=>ctx.exit();
   if(!endShown){endShown=true;sfx.win();confetti(150)}
   ctx.done({id:'emoji.'+ctx.hash([s.qs,s.sc]),w,sc})}
  ctx.watch(s=>render(s));
 }
});
