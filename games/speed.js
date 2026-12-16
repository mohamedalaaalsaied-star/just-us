/* games/speed.js — "تحدي السرعة": 10 quick questions, both at the same time, one minute.
   Each phone answers at its own pace and both progress bars move live on both phones.
   Shared state (scope g.speed):
     phase: 'intro'|'play'   qs: [question ids]   seed: option order   t0: start time (ms)   dur: ms
     p0 / p1: {i: answered, c: correct, t: ms used}   (each seat writes only its own)
   The race is over when both answered everything or the time is up; every phone works that out itself. */
Game.register({
 id:'speed',solo:false,order:11,title:'تحدي السرعة',desc:'١٠ أسئلة في دقيقة، وشريط كل واحد قدام التاني',isNew:true,
 colors:['#f03e3e','#c2255c'],content:'speed',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="27" r="15"/><path d="M24 27l7-7M20 6h8M24 6v6"/></svg>',
 css:`
.sp-bars{display:grid;gap:8px;margin-bottom:14px}
.sp-bar{display:grid;grid-template-columns:70px 1fr 40px;align-items:center;gap:8px;font-weight:800;font-size:14px}
.sp-bar span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sp-bar div{height:14px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden}
.sp-bar i{display:block;height:100%;border-radius:9px;background:var(--pc);transition:width .4s var(--ease)}
.sp-bar b{text-align:center;color:var(--pc)}
.sp-tm{font:54px Lalezar,sans-serif;text-align:center;line-height:1}
.sp-tm.low{color:var(--gold);animation:beat 1s infinite}
.sp-q{font:26px/1.3 Lalezar,sans-serif;text-align:center;margin:12px 0 14px;min-height:68px}
.sp-o{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sp-o .opt{justify-content:center;text-align:center;min-height:64px}
.sp-o .opt.ok{background:rgba(47,158,68,.3);border-color:#40c057}
.sp-o .opt.no{background:rgba(240,62,62,.3);border-color:#f03e3e;animation:shake .4s}
.sp-cd{font:120px Lalezar,sans-serif;text-align:center;margin-top:60px;animation:pop .5s var(--ease)}`,
 mount(ctx){
  const {esc,heart,sfx,confetti,shuffle,seeded}=ctx.ui;
  const Q0=[{id:'x1',q:'كام لون في قوس قزح؟',o:['٧','٥','٦','٩']},{id:'x2',q:'عاصمة فرنسا؟',o:['باريس','روما','لندن','مدريد']}];
  const Q=(ctx.content&&ctx.content.questions&&ctx.content.questions.length)?ctx.content.questions:Q0;
  const byId=Object.fromEntries(Q.map(x=>[x.id,x]));
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i));
  let view='',tick=null,lock=false,endShown=false,cdShown=-1;
  const pr=(s,i)=>s['p'+i]||{i:0,c:0,t:0};
  const N=s=>(s.qs||[]).length;
  const over=s=>{const now=Date.now();return now>s.t0+s.dur||(pr(s,0).i>=N(s)&&pr(s,1).i>=N(s))};
  const opts=(s,k)=>{const q=byId[s.qs[k]]||Q[0];const r=seeded(s.seed+':'+k);return shuffle(q.o.map((t,j)=>({t,ok:j===0})),r)};
  function start(){sfx.pop();endShown=false;ctx.reset({phase:'play',qs:shuffle(Q.map(x=>x.id)).slice(0,10),seed:Net.uid(6),t0:Date.now()+3500,dur:60000,p0:null,p1:null})}
  function bars(s){return`<div class="sp-bars">${[me,ot].map(i=>{const p=pr(s,i);return`<div class="sp-bar" style="--pc:${ctx.color(i)}"><span>${nm(i)}</span><div><i style="width:${p.i/Math.max(1,N(s))*100}%"></i></div><b>${p.c.toLocaleString('ar-EG')}</b></div>`}).join('')}</div>`}
  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){view='intro';stop();el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 16px">١٠ أسئلة سريعة ودقيقة واحدة. انتو الاتنين بتجاوبوا في نفس الوقت، وكل واحد شايف شريط التاني بيتحرك. الأكتر إجابات صح يكسب، ولو تعادل الأسرع.</p><button class="btn" id="sps">يلا!</button></div>`;
    el.querySelector('#sps').onclick=start;return}
   if(over(s))return renderEnd(s);
   if(!tick)tick=setInterval(()=>render(ctx.state),250);
   const now=Date.now();
   if(now<s.t0){const n=Math.ceil((s.t0-now)/1000);if(cdShown!==n){cdShown=n;sfx.tick();el.innerHTML=`${bars(s)}<div class="sp-cd">${n.toLocaleString('ar-EG')}</div>`}return}
   const p=pr(s,me),left=Math.max(0,Math.ceil((s.t0+s.dur-now)/1000));
   if(p.i>=N(s)){const k='wait';if(view!==k){view=k;el.innerHTML=`<div id="spb"></div><div class="waitp pop"><div class="pulse">${heart('#fff')}</div><h3 style="font-size:24px">خلّصت! مستنيين ${nm(ot)}</h3></div><div class="sp-tm" id="sptm"></div>`}
    el.querySelector('#spb').innerHTML=bars(s);el.querySelector('#sptm').textContent=left.toLocaleString('ar-EG');return}
   const k='q'+p.i;
   if(view!==k&&!lock){view=k;const q=byId[s.qs[p.i]]||Q[0];
    el.innerHTML=`<div id="spb"></div><div class="sp-tm" id="sptm"></div><h3 class="sp-q">${esc(q.q)}</h3><div class="sp-o">${opts(s,p.i).map((o,j)=>`<button class="opt" data-j="${j}" data-ok="${o.ok?1:0}">${esc(o.t)}</button>`).join('')}</div>`;
    el.querySelector('.sp-o').onclick=e=>{const b=e.target.closest('[data-j]');if(!b||lock)return;lock=true;const ok=b.dataset.ok==='1';b.classList.add(ok?'ok':'no');
     if(!ok)el.querySelector('[data-ok="1"]').classList.add('ok');ok?sfx.good():sfx.bad();
     const c=ctx.state,cur=pr(c,me);setTimeout(()=>{lock=false;ctx.set({['p'+me]:{i:cur.i+1,c:cur.c+(ok?1:0),t:Date.now()-c.t0}})},ok?350:700)}}
   el.querySelector('#spb').innerHTML=bars(s);const tm=el.querySelector('#sptm');if(tm){tm.textContent=left.toLocaleString('ar-EG');tm.classList.toggle('low',left<=10)}}
  function stop(){clearInterval(tick);tick=null}
  function renderEnd(s){stop();if(view==='end')return;view='end';const a=pr(s,0),b=pr(s,1);
   let w=a.c===b.c?(a.i===b.i&&a.t!==b.t?(a.t<b.t?0:1):(a.i!==b.i?(a.i>b.i?0:1):-1)):(a.c>b.c?0:1);
   ctx.el.innerHTML=`<div class="card center pop"><div class="crown beat">${heart(w<0?'#ff4d6d':ctx.color(w))}</div><h3 style="font-size:30px;margin-top:6px">${w<0?'تعادل!':`${nm(w)} ${ctx.g('{كسب|كسبت}',w)} ⚡`}</h3>${bars(s)}
    <p class="mute">${[0,1].map(i=>`${nm(i)}: ${pr(s,i).c.toLocaleString('ar-EG')} صح في ${(Math.round(pr(s,i).t/100)/10).toLocaleString('ar-EG')} ثانية`).join('<br>')}</p>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="spa">نلعب تاني</button><button class="btn ghost" id="spx">القائمة</button></div></div>`;
   ctx.el.querySelector('#spa').onclick=()=>{sfx.tap();start()};ctx.el.querySelector('#spx').onclick=()=>ctx.exit();
   if(!endShown){endShown=true;sfx.win();confetti(150);ctx.ui.burst(ctx.el.querySelector('.crown, h3'),18);ctx.ui.say('خلصت الدقيقة! ⏱️')}
   ctx.done({id:'speed.'+ctx.hash([s.qs,s.seed]),w,sc:[a.c,b.c]})}
  ctx.watch(s=>{if(s.phase==='play'&&!over(s))view=view==='end'?'':view;render(s)});
  ctx.cleanup(stop);
 }
});
