/* games/sent.js — "كمّل الجملة": an unfinished sentence, both write the ending at the same time
   on their own phones, then both endings flip open together. Each can send a heart to the other's ending.
   Shared state (scope g.sent):
     phase: 'intro'|'play'|'end'   i: index   total   qs: [sentence ids]
     a0 / a1: ending text (each seat writes only its own)   lk0 / lk1: true = I loved the other's ending
     hist: [{id, a:[t0,t1], lk:[b0,b1]}] */
Game.register({
 id:'sent',order:7,title:'كمّل الجملة',desc:'جملة ناقصة، الاتنين يكمّلوها وبعدين تتكشف',isNew:true,
 colors:['#f76707','#d6336c'],content:'sentences',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12h32M8 22h24M8 32h10"/><circle cx="26" cy="33" r="1.6" fill="#fff"/><circle cx="33" cy="33" r="1.6" fill="#fff"/><circle cx="40" cy="33" r="1.6" fill="#fff"/></svg>',
 css:`
.sn-s{font:27px/1.35 Lalezar,sans-serif;text-align:center;margin:10px 0 16px}
.sn-s em{font-style:normal;color:var(--gold);border-bottom:3px dotted var(--gold);padding:0 10px}
.sn-in{display:grid;gap:10px}
.sn-in textarea{min-height:100px;font-size:18px;text-align:center}
.sn-st{display:flex;justify-content:center;gap:10px;margin-top:12px;flex-wrap:wrap}
.sn-cards{display:grid;gap:12px}
.sn-c{perspective:900px}
.sn-c .in{position:relative;min-height:110px;transform-style:preserve-3d;transition:transform .9s var(--ease)}
.sn-c.open .in{transform:rotateY(180deg)}
.sn-c .f{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:22px;padding:14px;display:grid;place-items:center;text-align:center}
.sn-c .fr{background:repeating-linear-gradient(-45deg,rgba(255,255,255,.08) 0 10px,transparent 10px 20px),linear-gradient(135deg,#f76707,#d6336c);font:20px Lalezar,sans-serif;color:#fff}
.sn-c .bk{position:relative;transform:rotateY(180deg);background:linear-gradient(160deg,#fff8f0,#ffe3d6);color:#3a0d1c;border:3px solid var(--pc);align-content:start;gap:4px}
.sn-c .bk small{font-weight:800;color:#a23a4f}
.sn-c .bk p{margin:0;font-size:18px;font-weight:700;line-height:1.6}
.sn-c:nth-child(2) .in{transition-delay:.3s}
.sn-lk{justify-self:center;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;background:rgba(232,54,92,.12);color:#c2255c;font-weight:800;font-size:14px;margin-top:6px}
.sn-lk svg{width:18px}
.sn-lk.on{background:#e8365c;color:#fff;animation:beat .8s}
.sn-got{font-size:13px;font-weight:800;color:#c2255c}
.sn-h{display:grid;gap:10px;margin-top:12px;text-align:start}
.sn-h>div{padding:12px 14px;border-radius:18px;background:var(--card);border:1px solid var(--line)}
.sn-h b{display:block;margin-bottom:4px}
.sn-h p{margin:2px 0;font-size:14px}`,
 mount(ctx){
  const {esc,heart,sfx,confetti,shuffle}=ctx.ui;
  const S0=[{id:'x1',s:'أكتر حاجة بحبها فيك هي ...'},{id:'x2',s:'أحلى يوم قضيناه سوا كان ...'}];
  const S=(ctx.content&&ctx.content.sentences&&ctx.content.sentences.length)?ctx.content.sentences:S0;
  const byId=Object.fromEntries(S.map(x=>[x.id,x]));
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i));
  let shown=-1,endShown=false,lastLk=[null,null];const gate=ctx.ui.revealGate();
  const sen=t=>esc(ctx.g(t,me)).replace(/\.\.\.|…/,'<em>...</em>');

  function start(total){sfx.pop();endShown=false;ctx.reset({phase:'play',i:0,total,qs:shuffle(S.map(x=>x.id)).slice(0,total),a0:null,a1:null,lk0:null,lk1:null,hist:[]})}
  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 16px">هتظهر جملة ناقصة. كل واحد يكمّلها من موبايله من غير ما يشوف التاني، وبعدين التكملتين يتكشفوا مع بعض. لو تكملة التاني عجبتك ابعتله قلب.</p><div class="row" style="justify-content:center"><button class="btn" data-n="5">٥ جمل</button><button class="btn ghost" data-n="10">١٠ جمل</button></div></div>`;
    el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n));return}
   if(s.phase==='end')return renderEnd(s);
   const q=byId[(s.qs||[])[s.i]]||S[0],a=[s.a0,s.a1],both=!!(a[0]&&a[1])&&gate('s'+s.i,()=>{ctx.el.dataset.v='';render(ctx.state)}),mine=a[me];
   if(!both){
    if(el.dataset.v!=='w'+s.i+(mine?'d':'')){el.dataset.v='w'+s.i+(mine?'d':'');
     el.innerHTML=`<div class="center"><span class="chip">${s.i+1} من ${s.total}</span></div><h3 class="sn-s">${sen(q.s)}</h3>
      ${mine?`<div class="card center pop"><p style="margin:0;font-size:18px;font-weight:700">${esc(mine)}</p><small class="mute">تكملتك مستخبية لحد ما ${nm(ot)} ${ctx.g('{يكمّل|تكمّل}',ot)}</small></div>`
      :`<div class="sn-in"><textarea id="sni" maxlength="200" placeholder="كمّل{|ي} الجملة..."></textarea><button class="btn wide" id="sns">ابعت</button></div>`.replace('كمّل{|ي}',ctx.g('كمّل{|ي}',me))}
      <div class="sn-st" id="snst"></div>`;
     const b=el.querySelector('#sns');if(b)b.onclick=()=>{const t=el.querySelector('#sni').value.trim();if(!t)return ctx.ui.toast('اكتب التكملة');sfx.pop();ctx.set({['a'+me]:t})}}
    el.querySelector('#snst').innerHTML=[me,ot].map(i=>`<span class="chip" style="border-color:${ctx.color(i)}">${a[i]?'✓':`<span class="dot ${ctx.online(i)?'on':''}"></span>`} ${nm(i)} ${a[i]?ctx.g('{كمّل|كمّلت}',i):ctx.g('{بيكتب|بتكتب}...',i)}</span>`).join('');
    return}
   const lk=[s.lk0,s.lk1];
   if(el.dataset.v!=='r'+s.i){el.dataset.v='r'+s.i;
    el.innerHTML=`<div class="center"><span class="chip">${s.i+1} من ${s.total}</span></div><h3 class="sn-s">${sen(q.s)}</h3>
     <div class="sn-cards">${[me,ot].map(i=>`<div class="sn-c" style="--pc:${ctx.color(i)}" data-s="${i}"><div class="in"><div class="f fr">${nm(i)}</div><div class="f bk"><small>${nm(i)}</small><p>${esc(a[i])}</p><span class="sn-got" data-got="${i}"></span>${i===ot?`<button class="sn-lk" id="snlk">${heart('currentColor')} <span>عجبتني</span></button>`:''}</div></div></div>`).join('')}</div>
     <button class="btn wide" style="margin-top:16px" id="snn">${s.i+1<s.total?'الجملة اللي بعدها':'النهاية'}</button>`;
    requestAnimationFrame(()=>requestAnimationFrame(()=>el.querySelectorAll('.sn-c').forEach(c=>c.classList.add('open'))));
    if(shown!==s.i){shown=s.i;setTimeout(()=>{sfx.flip();setTimeout(sfx.good,500)},200);ctx.ui.say(ctx.ui.line(['اقروا بصوت عالي 😄','مين كمّلها أحلى؟','ده كلام يتحفظ ❤']))}
    el.querySelector('#snlk').onclick=()=>{const c=ctx.state;if(c.i!==s.i)return;const v=!c['lk'+me];ctx.set({['lk'+me]:v});if(v){sfx.pop();ctx.ui.fly('❤️');ctx.ui.burst(el.querySelector('#snlk'),10)}};
    el.querySelector('#snn').onclick=()=>{const c=ctx.state;if(c.i!==s.i)return;sfx.tap();const hist=(c.hist||[]).concat({id:q.id,a:[c.a0,c.a1],lk:[!!c.lk0,!!c.lk1]});
     ctx.set(c.i+1<c.total?{i:c.i+1,a0:null,a1:null,lk0:null,lk1:null,hist}:{phase:'end',hist})}}
   const b=el.querySelector('#snlk');if(b)b.classList.toggle('on',!!lk[me]);
   el.querySelectorAll('[data-got]').forEach(g=>{const i=+g.dataset.got;g.textContent=lk[1-i]?`${ctx.name(1-i)} ${ctx.g('{حبها|حبتها}',1-i)} ❤`:''});
   if(lk[ot]&&lastLk[ot]!==s.i+'y'){lastLk[ot]=s.i+'y';ctx.ui.fly('❤️');sfx.ping()}
  }
  function renderEnd(s){const H=s.hist||[],likes=[0,1].map(i=>H.filter(h=>h.lk[1-i]).length);
   ctx.el.innerHTML=`<div class="card center pop"><div class="crown beat">${heart('#ff4d6d')}</div><h3 style="font-size:30px;margin-top:6px">كمّلتوا ${H.length.toLocaleString('ar-EG')} جملة سوا</h3>
    <p class="mute" style="margin:4px 0 0">${nm(0)} ${ctx.g('{خد|خدت}',0)} ${likes[0].toLocaleString('ar-EG')} ❤ · ${nm(1)} ${ctx.g('{خد|خدت}',1)} ${likes[1].toLocaleString('ar-EG')} ❤</p>
    <div class="sn-h">${H.map((h,k)=>{const q=byId[h.id]||{s:''};return`<div class="rise" style="--i:${k%10}"><b>${esc(ctx.g(q.s,me))}</b>${[0,1].map(i=>`<p><span style="color:${ctx.color(i)};font-weight:800">${nm(i)}:</span> ${esc(h.a[i]||'')} ${h.lk[1-i]?'❤':''}</p>`).join('')}</div>`}).join('')}</div>
    <div class="row" style="justify-content:center;margin-top:16px"><button class="btn" id="sna">نلعب تاني</button><button class="btn ghost" id="snx">القائمة</button></div></div>`;
   ctx.el.querySelector('#sna').onclick=()=>{sfx.tap();ctx.el.dataset.v='';ctx.reset({phase:'intro'})};ctx.el.querySelector('#snx').onclick=()=>ctx.exit();
   if(!endShown){endShown=true;sfx.win();confetti(140)}
   ctx.done({id:'sent.'+ctx.hash(s.qs||H),title:`كمّلتوا ${H.length.toLocaleString('ar-EG')} جملة`,note:`${ctx.name(0)} ${likes[0]} ❤ · ${ctx.name(1)} ${likes[1]} ❤`})}

  ctx.el.dataset.v='';
  ctx.watch(s=>{if(s.phase!=='play')ctx.el.dataset.v='';render(s)});
  ctx.onPresence(()=>{const s=ctx.state;if(s.phase==='play'&&!(s.a0&&s.a1))render(s)});
 }
});
