/* games/lie.js — "صح ولا غلط عنّي": each writes 3 things about themselves, one of them a lie,
   then both try to catch the other's lie at the same time.
   Shared state (scope g.lie):
     phase: 'intro'|'play'|'end'   i: round   total   sc: [n0,n1]
     w0 / w1: {s:[3 statements], l: index of the lie}   (each seat writes only its own)
     g0 / g1: index guessed as the other's lie            (each seat writes only its own)
     hist: [{w:[w0,w1], g:[g0,g1]}] */
Game.register({
 id:'lie',order:9,title:'صح ولا غلط عنّي',desc:'٣ حاجات عنك واحدة منهم كدبة، والتاني يكشفها',isNew:true,
 colors:['#e8590c','#862e9c'],
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12l3 3 6-6M8 24l3 3 6-6"/><path d="M8 34l8 8M16 34l-8 8"/><path d="M24 12h16M24 24h16M24 38h16"/></svg>',
 css:`
.li-w{display:grid;gap:10px}
.li-row{display:flex;align-items:center;gap:8px}
.li-row input{flex:1}
.li-lie{flex:none;min-height:44px;padding:0 12px;border-radius:14px;font-size:13px;font-weight:800;background:var(--card);border:1.5px solid var(--line);color:var(--mute)}
.li-lie.on{background:#e8590c;border-color:#e8590c;color:#fff}
.li-o{display:grid;gap:10px}
.li-o .opt.lie{border-color:#e8590c;background:rgba(232,89,12,.18)}
.li-o .opt.tru{border-color:#2f9e44}
.li-o .opt .tag{margin-inline-start:auto;font-size:12px;font-weight:800;padding:2px 10px;border-radius:999px;background:#e8590c;color:#fff}
.li-o .opt .gs{font-size:12px;font-weight:800;color:var(--gold)}
.li-v{font-size:30px;text-align:center;margin:10px 0 4px}`,
 mount(ctx){
  const {esc,heart,sfx,confetti,toast}=ctx.ui;
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i));
  let view='',shownRev=-1,endShown=false,lie=null;const gate=ctx.ui.revealGate();
  const st=()=>ctx.state;
  function start(total){sfx.pop();endShown=false;ctx.reset({phase:'play',i:0,total,sc:[0,0],w0:null,w1:null,g0:null,g1:null,hist:[]})}
  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){view='intro';el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 16px">كل واحد يكتب ٣ حاجات عن نفسه: اتنين حقيقيين وواحدة كدبة. بعدين كل واحد يحاول يكشف كدبة التاني. اللي يكشف ياخد نقطة، واللي كدبته متكشفتش ياخد نقطة.</p><div class="row" style="justify-content:center"><button class="btn" data-n="2">جولتين</button><button class="btn ghost" data-n="4">٤ جولات</button></div></div>`;
    el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n));return}
   if(s.phase==='end')return renderEnd(s);
   const w=[s.w0,s.w1],g=[s.g0,s.g1],sb=ctx.ui.scoreBar(s.sc||[0,0],null,[ctx.name(0),ctx.name(1)]);
   if(!w[me]){if(view==='write'+s.i)return;view='write'+s.i;lie=null;
    el.innerHTML=`${sb}<div class="card stack pop"><span class="chip" style="justify-self:center">الجولة ${s.i+1} من ${s.total}</span><h3 class="center" style="font-size:24px">اكتب ٣ حاجات عن نفسك</h3><p class="mute center sm0">واحدة منهم كدبة، علّم عليها</p>
     <div class="li-w">${[0,1,2].map(k=>`<div class="li-row"><input data-k="${k}" maxlength="80" placeholder="${['اتولدت في...','بحب...','عمري ما...'][k]}"><button type="button" class="li-lie" data-l="${k}">كدبة</button></div>`).join('')}</div>
     <button class="btn wide" id="lis">جاهز</button></div><div class="center mute" style="margin-top:10px" id="list"></div>`;
    el.querySelector('.li-w').onclick=e=>{const b=e.target.closest('[data-l]');if(!b)return;sfx.tap();lie=+b.dataset.l;el.querySelectorAll('.li-lie').forEach(x=>x.classList.toggle('on',x===b))};
    el.querySelector('#lis').onclick=()=>{const v=[...el.querySelectorAll('[data-k]')].map(i=>i.value.trim());if(v.some(x=>!x))return toast('اكتب التلات حاجات');if(lie==null)return toast('علّم على الكدبة');sfx.pop();ctx.set({['w'+me]:{s:v,l:lie}})}}
   else if(!w[ot]){view='wait'+s.i;el.innerHTML=`${sb}<div class="waitp pop"><div class="pulse">${heart('#fff')}</div><h3 style="font-size:24px">${nm(ot)} ${ctx.g('{بيكتب|بتكتب}',ot)} حاجاته...</h3><p class="mute">جهّز نفسك تكشف الكدبة</p></div>`}
   else{const both=g[0]!=null&&g[1]!=null&&gate('l'+s.i,()=>{view='';render(ctx.state)}),key=(both?'rev':'guess')+s.i+(g[me]!=null?'d':'');if(view===key)return;view=key;
    const ws=w[ot];
    el.innerHTML=`${sb}<h3 class="center" style="font-size:24px;margin:6px 0 12px">${both?'النتيجة':`أنهي واحدة كدبة ${nm(ot)}؟`}</h3>
     ${both?[ot,me].map((i,n)=>`<div class="card flipin" style="margin-bottom:12px;animation-delay:${n*.15}s"><b style="color:${ctx.color(i)}">حاجات ${nm(i)}</b><div class="li-o" style="margin-top:8px">${w[i].s.map((t,k)=>`<div class="opt ${k===w[i].l?'lie':'tru'}">${esc(t)}${g[1-i]===k?`<span class="gs">${nm(1-i)} ${ctx.g('{اختارها|اختارتها}',1-i)}</span>`:''}${k===w[i].l?'<span class="tag">كدبة</span>':''}</div>`).join('')}</div></div>`).join('')
      +`<div class="li-v disp" id="liv"></div><button class="btn wide" id="lin">${s.i+1<s.total?'الجولة اللي بعدها':'النتيجة'}</button>`
     :`<div class="li-o">${ws.s.map((t,k)=>`<button class="opt ${g[me]===k?'sel':''}" data-g="${k}" ${g[me]!=null?'disabled':''}><span class="n">${k+1}</span>${esc(t)}</button>`).join('')}</div>${g[me]!=null?`<p class="center mute">مستنيين ${nm(ot)} ${ctx.g('{يختار|تختار}',ot)}...</p>`:''}`}`;
    if(!both)el.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{if(ctx.state['g'+me]!=null)return;sfx.pop();ctx.set({['g'+me]:+b.dataset.g})});
    else{const caught=i=>g[i]===w[1-i].l;el.querySelector('#liv').innerHTML=caught(me)?'كشفت الكدبة! 🕵️':'الكدبة عدّت عليك 😅';el.querySelector('#liv').className='li-v disp '+(caught(me)?'ok':'no');
     if(shownRev!==s.i){shownRev=s.i;if(caught(me)){sfx.good();confetti(70);ctx.ui.burst(el.querySelector('#liv'))}else sfx.bad();
      const c0=caught(0),c1=caught(1);ctx.ui.say(c0&&c1?'انتو الاتنين مكشوفين لبعض 😂':!c0&&!c1?'كدابين محترفين الاتنين 😏':`${ctx.name(c0?0:1)} ${ctx.g('{عرف|عرفت}',c0?0:1)} يضحك على التاني 😎`,c0&&c1?'':'no')}
     el.querySelector('#lin').onclick=()=>{const c=st();if(c.i!==s.i||c.w0==null)return;sfx.tap();const sc=(c.sc||[0,0]).slice();
      [0,1].forEach(i=>{if(c['g'+i]===c['w'+(1-i)].l)sc[i]++;else sc[1-i]++});
      const hist=(c.hist||[]).concat({w:[c.w0,c.w1],g:[c.g0,c.g1]});
      ctx.set(c.i+1<c.total?{i:c.i+1,sc,w0:null,w1:null,g0:null,g1:null,hist}:{phase:'end',sc,hist})}}}}
  function renderEnd(s){view='end';const sc=s.sc||[0,0],w=sc[0]===sc[1]?-1:sc[0]>sc[1]?0:1;
   ctx.el.innerHTML=`<div class="card center pop"><div class="crown beat">${heart(w<0?'#ff4d6d':ctx.color(w))}</div><h3 style="font-size:30px;margin-top:6px">${w<0?'تعادل! محدش بيعرف يكدب على التاني':`${nm(w)} ${ctx.g('{كسب|كسبت}',w)}`}</h3>${ctx.ui.scoreBar(sc,w<0?null:w,[ctx.name(0),ctx.name(1)])}
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="lia">نلعب تاني</button><button class="btn ghost" id="lix">القائمة</button></div></div>`;
   ctx.el.querySelector('#lia').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};ctx.el.querySelector('#lix').onclick=()=>ctx.exit();
   if(!endShown){endShown=true;sfx.win();confetti(150)}
   ctx.done({id:'lie.'+ctx.hash(s.hist||[]),w,sc})}
  ctx.watch(s=>render(s));
 }
});
