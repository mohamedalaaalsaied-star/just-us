/* games/date.js — "خطة خروجة": outing ideas as cards; each swipes ❤ or ✕ on their own phone,
   and every idea you both liked pops up as a match. A match can go straight to «قايمة أحلامنا».
   Shared state (scope g.date):
     phase: 'intro'|'play'   deck: [idea ids]   v0 / v1: {ideaId: 1|0} (each seat writes only its own)
     added: [idea ids sent to the bucket list] */
Game.register({
 id:'date',order:12,title:'خطة خروجة',desc:'اعملوا ❤ للأفكار اللي عاجباكم، والمشترك يطلع خروجتكم',isNew:true,
 colors:['#12b886','#1971c2'],content:'date-ideas',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="10" width="22" height="30" rx="4" transform="rotate(-8 20 25)"/><rect x="18" y="8" width="22" height="30" rx="4" transform="rotate(8 29 23)" fill="rgba(255,255,255,.25)"/><path d="M29 20c-2-2-5 0-3 2l3 3 3-3c2-2-1-4-3-2z" fill="#fff" stroke="none"/></svg>',
 css:`
.dt-stack{position:relative;height:340px;margin:8px auto 14px;max-width:320px}
.dt-c{position:absolute;inset:0;border-radius:28px;display:grid;place-items:center;align-content:center;gap:12px;text-align:center;padding:24px;background:linear-gradient(160deg,#fffaf5,#ffe8ef);color:#3a0d1c;box-shadow:0 24px 50px -20px rgba(0,0,0,.7);touch-action:none;user-select:none;transition:transform .35s var(--ease),opacity .35s}
.dt-c.back{transform:scale(.94) translateY(14px);opacity:.7}
.dt-c .e{font-size:80px;line-height:1}
.dt-c b{font:28px/1.3 Lalezar,sans-serif;font-weight:400}
.dt-c .st{position:absolute;top:22px;font:30px Lalezar,sans-serif;padding:2px 14px;border:4px solid;border-radius:12px;opacity:0}
.dt-c .st.y{inset-inline-start:20px;color:#2f9e44;transform:rotate(-12deg)}
.dt-c .st.n{inset-inline-end:20px;color:#e03131;transform:rotate(12deg)}
.dt-btns{display:flex;justify-content:center;gap:26px}
.dt-btns button{width:70px;height:70px;border-radius:50%;display:grid;place-items:center;font-size:32px;background:var(--card);border:2px solid var(--line);transition:transform .2s var(--ease)}
.dt-btns button:active{transform:scale(.85)}
.dt-btns .y{border-color:#40c057}.dt-btns .n{border-color:#fa5252}
.dt-m{display:grid;gap:8px;margin-top:16px}
.dt-mi{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:18px;background:linear-gradient(135deg,rgba(18,184,134,.22),rgba(25,113,194,.18));border:1.5px solid rgba(64,192,87,.5);animation:pop .5s var(--ease)}
.dt-mi .e{font-size:28px}
.dt-mi b{flex:1}
.dt-big{position:fixed;inset:0;z-index:66;display:grid;place-items:center;align-content:center;gap:10px;text-align:center;background:rgba(10,2,6,.75);animation:pop .4s var(--ease)}
.dt-big .e{font-size:110px}
.dt-big h3{font-size:44px;color:#7dffb0}`,
 mount(ctx){
  const {esc,sfx,confetti,shuffle,toast}=ctx.ui;
  const I0=[{id:'x1',e:'🎬',t:'سينما'},{id:'x2',e:'☕',t:'قهوة'}];
  const I=(ctx.content&&ctx.content.ideas&&ctx.content.ideas.length)?ctx.content.ideas:I0;
  const byId=Object.fromEntries(I.map(x=>[x.id,x]));
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i));
  let seen=null,view='';
  const V=(s,i)=>s['v'+i]||{};
  const matches=s=>(s.deck||[]).filter(id=>V(s,0)[id]===1&&V(s,1)[id]===1);
  function start(){sfx.pop();seen=null;ctx.reset({phase:'play',deck:shuffle(I.map(x=>x.id)).slice(0,20),v0:{},v1:{},added:[]})}
  function vote(id,v){const c=ctx.state;if(V(c,me)[id]!=null)return;ctx.set({['v'+me]:{...V(c,me),[id]:v}});v?sfx.pop():sfx.tap()}
  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){view='intro';el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 16px">هتظهر أفكار خروجات. كل واحد من موبايله يعمل ❤ للي عاجباه و✕ للي لأ (أو يسحب الكارت يمين وشمال). أي فكرة انتو الاتنين حبيتوها تطلع «match» 💚</p><button class="btn" id="dts">يلا نختار</button></div>`;
    el.querySelector('#dts').onclick=start;return}
   const mine=V(s,me),left=(s.deck||[]).filter(id=>mine[id]==null),M=matches(s);
   if(seen===null)seen=new Set(M);
   const fresh=M.filter(id=>!seen.has(id));fresh.forEach(id=>seen.add(id));
   if(fresh.length){const x=byId[fresh[0]]||{e:'💚',t:''};sfx.win();confetti(120);ctx.ui.burst(null,22);ctx.ui.say('عندكم خروجة جديدة 💚');const o=document.createElement('div');o.className='dt-big';o.innerHTML=`<div class="e">${esc(x.e)}</div><h3>اتفقنا! 💚</h3><b style="font-size:22px">${esc(x.t)}</b>`;document.body.appendChild(o);o.onclick=()=>o.remove();setTimeout(()=>o.remove(),2200)}
   const k=left[0]||'done';
   if(view!==k){view=k;
    el.innerHTML=left.length?`<div class="center"><span class="chip">فاضل ${left.length.toLocaleString('ar-EG')} فكرة</span></div><div class="dt-stack">${left.slice(0,2).reverse().map((id,j,a)=>{const x=byId[id]||I[0];return`<div class="dt-c ${j<a.length-1?'back':''}" ${j===a.length-1?'id="dtc"':''}><span class="st y">LIKE</span><span class="st n">NOPE</span><span class="e">${esc(x.e)}</span><b>${esc(x.t)}</b></div>`}).join('')}</div>
      <div class="dt-btns"><button class="n" id="dtn" aria-label="لأ">✕</button><button class="y" id="dty" aria-label="عاجباني">❤</button></div>`
     :`<div class="card center pop"><h3 style="font-size:26px">خلّصت الكروت ✓</h3><p class="mute sm0">${V(s,ot)&&Object.keys(V(s,ot)).length>=(s.deck||[]).length?'':`${nm(ot)} لسه ${ctx.g('{بيختار|بتختار}',ot)}... الـ matches هتظهر هنا أول بأول`}</p><button class="btn ghost sm" id="dtr" style="margin-top:10px">نبدأ بكروت جديدة</button></div>`;
    el.insertAdjacentHTML('beforeend',`<h3 class="sec-t">اتفقنا على 💚 <small id="dtmc"></small></h3><div class="dt-m" id="dtm"></div>`);
    if(left.length){const c=el.querySelector('#dtc'),id=left[0];
     const fly=v=>{c.style.transition='transform .35s ease,opacity .35s';c.style.transform=`translateX(${v?'':'-'}130%) rotate(${v?18:-18}deg)`;c.style.opacity=0;setTimeout(()=>vote(id,v),220)};
     el.querySelector('#dty').onclick=()=>fly(1);el.querySelector('#dtn').onclick=()=>fly(0);
     let x0=null;c.onpointerdown=e=>{x0=e.clientX;c.setPointerCapture(e.pointerId);c.style.transition='none'};
     c.onpointermove=e=>{if(x0==null)return;const dx=e.clientX-x0;c.style.transform=`translateX(${dx}px) rotate(${dx/14}deg)`;c.querySelector('.st.y').style.opacity=Math.max(0,dx/90);c.querySelector('.st.n').style.opacity=Math.max(0,-dx/90)};
     c.onpointerup=c.onpointercancel=e=>{if(x0==null)return;const dx=e.clientX-x0;x0=null;if(Math.abs(dx)>90)fly(dx>0?1:0);else{c.style.transition='';c.style.transform='';c.querySelectorAll('.st').forEach(s=>s.style.opacity=0)}}}
    else el.querySelector('#dtr').onclick=start}
   const added=s.added||[];
   el.querySelector('#dtmc').textContent=M.length?M.length.toLocaleString('ar-EG'):'';
   el.querySelector('#dtm').innerHTML=M.length?M.map(id=>{const x=byId[id]||{};return`<div class="dt-mi"><span class="e">${esc(x.e)}</span><b>${esc(x.t)}</b>${added.includes(id)?'<small class="mute">في قايمة أحلامنا ✓</small>':`<button class="btn sm" data-add="${id}">⭐ ضيفها</button>`}</div>`}).join(''):'<p class="mute center sm0">لسه مفيش اتفاق، كمّلوا</p>';
   el.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const id=b.dataset.add,x=byId[id];const r=Game.room;if(!r)return;
    r.set('p.bucket',{[Net.uid(8)]:{t:`${x.e} ${x.t}`,by:me,at:Date.now(),done:null}});ctx.set({added:(ctx.state.added||[]).concat(id)});sfx.good();toast('اتضافت لقايمة أحلامنا ⭐')});
   if(!left.length&&M.length&&Object.keys(V(s,ot)).length>=(s.deck||[]).length)ctx.done({id:'date.'+ctx.hash(s.deck),title:`اتفقتوا على ${M.length.toLocaleString('ar-EG')} خروجة`,note:M.slice(0,3).map(id=>(byId[id]||{}).t).join(' · '),h:10})}
  ctx.watch(s=>render(s));
 }
});
