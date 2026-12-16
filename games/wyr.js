/* games/wyr.js — "لو خيّروك" online. Reference implementation of the game-module API.
   Shared state keys (scope g.wyr):
     phase: 'intro'|'play'|'end'   i: question index   qs: [question ids]
     total: number                  pick0 / pick1: 'a'|'b'|null (each seat writes only its own key)
     hist: [{id, p:[a|b, a|b]}]     */
Game.register({
 id:'wyr',order:5,title:'لو خيّروك',desc:'اختاروا في نفس اللحظة واعرفوا نسبة توافقكم',
 colors:['#12b886','#0b7285'],content:'would-you-rather',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 42V24M24 24L10 10M24 24l14-14M10 10v8M10 10h8M38 10v8M38 10h-8"/></svg>',
 css:`
.wy-q{font:28px Lalezar,sans-serif;text-align:center;margin:8px 0 18px;line-height:1.2}
.wy-o{display:grid;gap:14px}
.wy-b{position:relative;min-height:84px;border-radius:22px;padding:14px 18px;font-weight:800;font-size:20px;background:var(--card);border:2px solid var(--line);transition:transform .25s var(--ease),opacity .3s,background .3s,border-color .3s}
.wy-b:active{transform:scale(.96)}
.wy-b.me{border-color:var(--rose);background:rgba(255,77,109,.22)}
.wy-lock .wy-b:not(.me){opacity:.35}
.wy-b .tg{position:absolute;top:-10px;inset-inline-start:14px;display:flex;gap:4px}
.wy-b .tg span{font-size:12px;padding:1px 10px;border-radius:999px;color:#2a0d1a;font-weight:800}
.wy-or{text-align:center;font:20px Lalezar,sans-serif;color:var(--mute);margin:-4px 0}
.wy-st{display:flex;justify-content:center;gap:10px;margin:16px 0 0}
.wy-st .chip{display:flex;align-items:center;gap:6px}
.wy-v{font-size:34px;text-align:center;margin:16px 0 6px}
.ring{position:relative;width:210px;height:210px;margin:14px auto}
.ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ring .pct{position:absolute;inset:0;display:grid;place-items:center;font:56px Lalezar,sans-serif}
.wy-h{display:grid;gap:8px;margin-top:12px}
.wy-h div{display:flex;align-items:center;gap:10px;font-size:14px;padding:8px 12px;border-radius:12px;background:var(--card)}
.wy-h svg{width:18px;flex:none}`,
 mount(ctx){
  const {esc,heart,sfx,confetti,shuffle}=ctx.ui;
  const Q=(ctx.content&&ctx.content.questions)||[{id:'x1',a:'بحر',b:'جبل'},{id:'x2',a:'قهوة',b:'شاي'}];
  const byId=Object.fromEntries(Q.map(q=>[q.id,q]));
  let shownReveal=-1,shownEnd=false;const gate=ctx.ui.revealGate();
  const me=ctx.me,ot=ctx.other,pk=s=>[s.pick0??null,s.pick1??null];

  function start(total){sfx.pop();shownEnd=false;ctx.reset({phase:'play',i:0,total,qs:shuffle(Q.map(q=>q.id)).slice(0,total),pick0:null,pick1:null,hist:[]})}

  function render(s){
   const el=ctx.el;
   if(!s.phase||s.phase==='intro'){el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 16px">كل واحد يختار من موبايله، ومحدش يشوف اختيار التاني غير لما الاتنين يختاروا. في الآخر تعرفوا نسبة توافقكم.</p><div class="row" style="justify-content:center"><button class="btn" data-n="10">١٠ أسئلة</button><button class="btn ghost" data-n="20">٢٠ سؤال</button></div></div>`;
    el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n));return}
   if(s.phase==='end')return renderEnd(s);
   const q=byId[s.qs[s.i]]||Q[0],p=pk(s),mine=p[me],both=!!(p[0]&&p[1])&&gate('w'+s.i,()=>render(ctx.state)),fresh=both&&shownReveal!==s.i;
   const tag=k=>both?[0,1].filter(i=>p[i]===k).map(i=>`<span style="background:${ctx.color(i)}">${esc(ctx.name(i))}</span>`).join(''):'';
   el.innerHTML=`<div class="center"><span class="chip">${s.i+1} من ${s.total}</span></div>
    <h3 class="wy-q">${esc(ctx.g((ctx.content&&ctx.content.prompt)||'لو خيّروك…',me))}</h3>
    <div class="wy-o ${mine?'wy-lock':''}"><button class="wy-b ${mine==='a'?'me':''} ${fresh?'flipin':''}" data-k="a"><div class="tg">${tag('a')}</div>${esc(q.a)}</button><div class="wy-or">ولا</div><button class="wy-b ${mine==='b'?'me':''} ${fresh?'flipin':''}" data-k="b" style="${fresh?'animation-delay:.12s':''}"><div class="tg">${tag('b')}</div>${esc(q.b)}</button></div>
    <div class="wy-st">${[me,ot].map(i=>`<span class="chip" style="border-color:${ctx.color(i)}">${p[i]?'<svg width="14" viewBox="0 0 24 24" fill="none" stroke="#7dffb0" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>':'<span class="dot '+(ctx.online(i)?'on':'')+'"></span>'}${esc(ctx.name(i))} ${ctx.g(p[i]?'{اختار|اختارت}':'{بيفكر|بتفكر}...',i)}</span>`).join('')}</div>
    <div id="wyv"></div>`;
   if(!mine)el.querySelectorAll('[data-k]').forEach(b=>{const pick=()=>{if(ctx.state['pick'+me])return;sfx.tap();ctx.set({['pick'+me]:b.dataset.k})};b.onclick=pick;
    /* or fling the card sideways */
    let x0=null,dx=0;b.onpointerdown=e=>{x0=e.clientX;dx=0};b.onpointermove=e=>{if(x0==null)return;dx=e.clientX-x0;if(Math.abs(dx)>8){b.style.transform=`translateX(${dx}px) rotate(${dx/25}deg)`;b.style.transition='none'}};
    b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{if(x0==null)return;x0=null;b.style.transition='';if(Math.abs(dx)>70){b.style.transform=`translateX(${dx>0?40:-40}px)`;pick();setTimeout(()=>{b.style.transform=''},250)}else b.style.transform=''}});
   if(!both&&p[0]&&p[1])ctx.ui.say('الاتنين اختاروا... نشوف؟ 👀');
   if(both){const same=p[0]===p[1];$v(`<div class="wy-v disp ${same?'ok':'no'} pop">${same?'نفس الاختيار!':'مختلفين'}</div><button class="btn wide pop" style="animation-delay:.4s" id="wyn">${s.i+1<s.total?'السؤال اللي بعده':'النتيجة'}</button>`);
    if(shownReveal!==s.i){shownReveal=s.i;const N=[ctx.name(0),ctx.name(1)];
     if(same){sfx.good();confetti(70);ctx.ui.burst(el.querySelector(`.wy-b[data-k="${p[0]}"]`));ctx.ui.say(ctx.ui.line(['نفس الدماغ! 🧠','قلبين على قلب واحد 💞',`${N[0]} و${N[1]}: توافق رسمي ✨`,'ولا كأنكم متفقين 😄']))}
     else{sfx.bad();ctx.ui.say(ctx.ui.line(['الاختلاف بيحلّي 😅','كل واحد في حتة!','مفيش اتفاق المرة دي 🙈','ناقشوا بقى مين صح 😄']),'no')}}
    ctx.el.querySelector('#wyn').onclick=()=>{sfx.tap();const cur=ctx.state;if(cur.i!==s.i)return;const hist=(cur.hist||[]).concat({id:q.id,p:pk(cur)});
     ctx.set(s.i+1<s.total?{i:s.i+1,pick0:null,pick1:null,hist}:{phase:'end',hist})}}
  }
  const $v=h=>{ctx.el.querySelector('#wyv').innerHTML=h};

  function renderEnd(s){const H=s.hist||[],m=H.filter(h=>h.p[0]===h.p[1]).length,pct=Math.round(m/Math.max(1,H.length)*100),C=2*Math.PI*88;
   ctx.done({id:'wyr.'+ctx.hash(s.qs||H),pct,note:`${m} من ${H.length} نفس الاختيار`});
   const msg=pct>=80?'توأم روح رسمي':pct>=60?'متوافقين جداً وفيه شوية اختلاف يحلّي':pct>=40?'نص بنص، والاختلاف بيحلّي الحياة':'الأضداد بتتجاذب، وانتو الدليل';
   ctx.el.innerHTML=`<div class="ring"><svg viewBox="0 0 200 200"><defs><linearGradient id="wyg"><stop offset="0" stop-color="#ffc857"/><stop offset="1" stop-color="#ff4d6d"/></linearGradient></defs><circle cx="100" cy="100" r="88" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="16"/><circle id="wyrc" cx="100" cy="100" r="88" fill="none" stroke="url(#wyg)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" style="transition:stroke-dashoffset 2s cubic-bezier(.2,.8,.2,1)"/></svg><div class="pct" id="wyp">0%</div></div>
    <h3 class="center pop" style="font-size:26px;animation-delay:1.2s">${msg}</h3>
    <div class="wy-h">${H.map((h,i)=>{const q=byId[h.id]||{a:'',b:''};return`<div class="rise" style="--i:${i%10}">${h.p[0]===h.p[1]?heart('#ff4d6d'):'<svg viewBox="0 0 24 24" fill="none" stroke="#e0aab8" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'}<span style="flex:1">${esc(q.a)} ولا ${esc(q.b)}</span><b style="color:var(--p0)">${esc(q[h.p[0]])}</b>·<b style="color:var(--p1)">${esc(q[h.p[1]])}</b></div>`}).join('')}</div>
    <div class="row" style="justify-content:center;margin-top:18px"><button class="btn" id="wyag">نلعب تاني</button><button class="btn ghost" id="wyx">القائمة</button></div>`;
   ctx.el.querySelector('#wyag').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};
   ctx.el.querySelector('#wyx').onclick=()=>ctx.exit();
   requestAnimationFrame(()=>requestAnimationFrame(()=>{const c=ctx.el.querySelector('#wyrc');if(c)c.style.strokeDashoffset=C*(1-pct/100)}));
   const t0=performance.now(),cnt=t=>{const p=ctx.el.querySelector('#wyp');if(!p)return;const k=Math.min(1,(t-t0)/2000);p.textContent=Math.round(pct*(1-Math.pow(1-k,3)))+'%';if(k<1)requestAnimationFrame(cnt);else if(!shownEnd){shownEnd=true;sfx.win();if(pct>=50)confetti(160)}};requestAnimationFrame(cnt)}

  ctx.watch(s=>render(s));
  ctx.onPresence(()=>{const s=ctx.state;if(s.phase==='play')render(s)});
 }
});
