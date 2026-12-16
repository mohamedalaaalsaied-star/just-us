/* games/know.js — "مين يعرف التاني أكتر؟" online, each player on their own phone.
   Every round one player (the subject) answers about themselves in secret while the
   other guesses at the same moment. Then both cards flip, the guesser scores, and at
   the end the loser gets a forfeit.

   Shared state keys (scope g.know):
     phase: 'intro'|'play'|'end'     i: round index        total: rounds
     qs: [question ids]              seed: option-order seed
     ans: subject's answer  (choice: original option index, open: text)  — written ONLY by the subject
     gs:  guesser's guess   (same shape)                                   — written ONLY by the guesser
     ok:  open questions only, subject's judgement true|false              — written ONLY by the subject
     hist: [{id, s: subject seat, a, g, ok}]
     fz: [forfeitId|null, forfeitId|null] per seat (end)   fo: forfeit card flipped (end)
   Subject of round i = i % 2 (seat 0 answers first). */
Game.register({
 id:'know',order:1,title:'مين يعرف التاني أكتر؟',desc:'جاوب عن نفسك والتاني يخمّن، واللي يخسر عليه حُكم',
 colors:['#ff4d6d','#b5174a'],content:'who-knows',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="17" cy="18" r="7"/><circle cx="33" cy="18" r="7"/><path d="M5 40c1-7 6-11 12-11s10 3 12 8M23 37c2-5 6-8 10-8 6 0 11 4 12 11"/></svg>',
 css:`
.kn-pg{display:flex;height:6px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden;margin:-4px 0 14px}
.kn-pg i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,var(--gold),var(--rose));transition:width .8s var(--ease)}
.kn-qc{position:relative;overflow:hidden;text-align:center;padding:22px 18px 20px}
.kn-qc:before{content:"";position:absolute;inset:-40% -20% auto;height:120%;background:radial-gradient(closest-side,rgba(255,77,109,.28),transparent);pointer-events:none;animation:kn-glow 6s ease-in-out infinite alternate}
@keyframes kn-glow{to{transform:translateX(30%) scale(1.15)}}
.kn-meta{display:flex;justify-content:center;gap:8px;margin-bottom:10px;position:relative}
.kn-role{position:relative;display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:14px;padding:5px 14px;border-radius:999px;margin-bottom:10px;color:#2a0d1a}
.kn-role svg{width:16px}
.kn-ring{position:absolute;top:10px;inset-inline-end:10px;width:34px;height:34px;transform:rotate(-90deg)}.kn-ring circle{fill:none;stroke:rgba(255,255,255,.12);stroke-width:4}.kn-ring .f{stroke:var(--gold);stroke-linecap:round;transition:stroke-dashoffset .25s linear,stroke .3s}.kn-ring.late .f{stroke:var(--rose)}
.kn-q{position:relative;font:26px/1.3 Lalezar,sans-serif;margin:0}
.kn-q b{font-weight:400}
.kn-body{margin-top:16px;min-height:150px}
.kn-body .opt{width:100%}
.kn-body .opt.sel{animation:kn-press .45s var(--ease)}
@keyframes kn-press{40%{transform:scale(.94)}}
.kn-lock .opt:not(.sel){opacity:.3;transform:scale(.97)}
.kn-in{display:grid;gap:10px}
.kn-in textarea{min-height:90px;font-size:18px;text-align:center}
.kn-wait{display:flex;flex-direction:column;align-items:center;gap:10px;margin-top:18px;color:var(--mute);font-weight:700}
.kn-wait .hb{width:46px;animation:beat 1.4s infinite}
.kn-dots{display:inline-flex;gap:5px}
.kn-dots i{width:7px;height:7px;border-radius:50%;background:var(--rose2);animation:kn-dot 1.2s infinite}
.kn-dots i:nth-child(2){animation-delay:.15s}.kn-dots i:nth-child(3){animation-delay:.3s}
@keyframes kn-dot{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-7px);opacity:1}}
.kn-st{display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:16px}
.kn-st .chip{display:flex;align-items:center;gap:6px;transition:.3s}
.kn-st .chip.dn{background:rgba(125,255,176,.12)}
.kn-rv{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.kn-fc{perspective:900px;height:178px}
.kn-fc .in{position:relative;width:100%;height:100%;transform-style:preserve-3d;transition:transform .85s var(--ease)}
.kn-fc.open .in{transform:rotateY(180deg)}
.kn-fc .f{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:22px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:14px;text-align:center}
.kn-fc .fr{background:repeating-linear-gradient(45deg,#e8365c 0 12px,#d42a50 12px 24px);border:3px solid rgba(255,255,255,.35);box-shadow:0 16px 40px -12px rgba(255,77,109,.7);font:60px Lalezar,sans-serif;color:rgba(255,255,255,.9)}
.kn-fc .bk{transform:rotateY(180deg);background:linear-gradient(160deg,#fff4f6,#ffd6de);color:#3a0d1c;border:3px solid var(--pc)}
.kn-fc .bk small{font-size:12px;font-weight:800;padding:2px 10px;border-radius:999px;background:var(--pc);color:#2a0d1a}
.kn-fc .bk b{font:22px/1.25 Lalezar,sans-serif;font-weight:400;word-break:break-word}
.kn-fc.good .bk{box-shadow:0 0 0 3px #7dffb0,0 0 34px -4px #7dffb0}
.kn-fc.bad.open .bk{animation:shake .5s 1.5s}
.kn-vd{position:relative;text-align:center;margin:18px 0 4px}
.kn-rv{position:relative;padding:6px 4px 18px}
.kn-fc{transition:transform .6s var(--spring,var(--ease)) .9s}
.kn-fc.open:first-child{transform:rotate(6deg)}.kn-fc.open:last-child{transform:rotate(-6deg) translateY(10px)}
.kn-ck{position:absolute;left:50%;bottom:-6px;width:60px;height:60px;margin-left:-30px;border-radius:50%;background:var(--bg);border:3px solid var(--gold);display:grid;place-items:center;z-index:2;animation:pop .5s var(--ease) both;animation-delay:var(--d,1.4s)}
.kn-ck svg{width:28px}
.kn-ck.no{border-color:var(--rose2)}
.kn-stamp.ok{border:0;font-size:50px;transform:none;color:#fff;padding:0}
.kn-pt.ok{display:table;margin:10px auto 0;padding:7px 16px;border-radius:999px;background:var(--gold);color:#1b0a14}
.kn-stamp{display:inline-block;font:34px Lalezar,sans-serif;padding:6px 22px;border-radius:16px;border:3px solid currentColor;transform:rotate(-5deg)}
.kn-stamp.an{animation:kn-stamp .6s var(--ease) both;animation-delay:var(--d,0s)}
@keyframes kn-stamp{0%{opacity:0;transform:scale(2.6) rotate(-14deg)}65%{opacity:1;transform:scale(.92) rotate(-4deg)}100%{transform:scale(1) rotate(-5deg)}}
.kn-pt{display:block;margin-top:8px;font-weight:800;color:var(--mute)}
.kn-jd{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}
.kn-jd .btn{padding:0 12px}
.kn-late{animation:pop .55s var(--ease) both;animation-delay:var(--d,0s)}
.sb .sp b.kn-bump{animation:kn-bump .8s var(--ease)}
@keyframes kn-bump{30%{transform:scale(1.8);text-shadow:0 0 18px currentColor}}
.kn-how{display:grid;gap:10px;margin:6px 0 18px;text-align:start}
.kn-how div{display:flex;gap:12px;align-items:center;padding:10px 14px;border-radius:16px;background:rgba(255,255,255,.05)}
.kn-how span{width:32px;height:32px;flex:none;border-radius:50%;display:grid;place-items:center;font:18px Lalezar,sans-serif;background:linear-gradient(180deg,#ff6b88,#e8365c)}
.kn-hero{width:84px;margin:0 auto 6px;animation:beat 2.4s infinite}
.kn-end{text-align:center}
.kn-cr{width:70px;margin:0 auto}
.kn-cr svg{animation:kn-float 3s ease-in-out infinite}
@keyframes kn-float{50%{transform:translateY(-8px) rotate(4deg)}}
.kn-big{display:flex;justify-content:center;align-items:center;gap:18px;margin:12px 0 6px}
.kn-big div{display:flex;flex-direction:column;align-items:center;min-width:96px}
.kn-big b{font:54px/1 Lalezar,sans-serif;font-weight:400}
.kn-big span{font-weight:800;font-size:15px}
.kn-big .w b{text-shadow:0 0 24px currentColor}
.kn-fz .flipc{height:290px}
.kn-fz .fr{flex-direction:column;gap:6px;color:#fff;font:26px Lalezar,sans-serif;display:flex;justify-content:center;align-items:center}
.kn-fz .fr svg{width:56px}
.kn-fz .bk p{font-size:19px;font-weight:800;line-height:1.5;margin:10px 0 0}
.kn-h{display:grid;gap:8px;margin-top:18px;text-align:start}
.kn-h div{display:flex;align-items:center;gap:10px;font-size:14px;padding:8px 12px;border-radius:12px;background:var(--card)}
.kn-h svg{width:18px;flex:none}
.kn-h em{font-style:normal;font-weight:800}`,
 mount(ctx){
  const {esc,sfx,confetti,heart}=ctx.ui;
  const C=ctx.content||{};
  const Q=(C.questions&&C.questions.length)?C.questions:[
   {id:'x1',topic:'{أكلته|أكلتها} المفضلة',category:'food',type:'choice',options:['كشري','محشي','بيتزا','مكرونة']},
   {id:'x2',topic:'أكتر حاجة {بتضايقه|بتضايقها}',category:'personality',type:'choice',options:['التأخير','الكذب','الدوشة','التجاهل']},
   {id:'x3',topic:'{هو|هي} صباحي ولا ليلي',category:'habits',type:'choice',options:['صباحي','ليلي','حسب اليوم','نوّام']},
   {id:'x4',topic:'حلم {نفسه يحققه|نفسها تحققه}',category:'dreams',type:'open'}];
  const F=(C.forfeits&&C.forfeits.length)?C.forfeits:[{id:'f1',text:'{ابعت|ابعتي} فويس {بتقول|بتقولي} فيه 3 حاجات {بتحبها|بتحبيها} في التاني'},{id:'f2',text:'{ابعت|ابعتي} سيلفي بأوحش وش'}];
  const QB=Object.fromEntries(Q.map(q=>[q.id,q])),FB=Object.fromEntries(F.map(f=>[f.id,f]));
  const CAT={food:'أكل',personality:'شخصية',dreams:'أحلام',fun:'هزار',habits:'عادات',us:'إحنا',people:'ناس'};
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i)),col=i=>ctx.color(i);
  const subj=i=>i%2;
  const has=v=>v!==null&&v!==undefined;
  let view='',flipped=-1,cheered=-1,endShown=false,bumpSeat=-1;const gate=ctx.ui.revealGate();let tmr=null;ctx.cleanup(()=>clearInterval(tmr));

  const ICO={
   check:'<svg width="14" viewBox="0 0 24 24" fill="none" stroke="#7dffb0" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5 9-10"/></svg>',
   x:'<svg viewBox="0 0 24 24" fill="none" stroke="#e0aab8" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
   eye:'<svg viewBox="0 0 24 24" fill="none" stroke="#2a0d1a" stroke-width="2.4" stroke-linecap="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
   lock:'<svg viewBox="0 0 24 24" fill="none" stroke="#2a0d1a" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>',
   crown:'<svg viewBox="0 0 64 48" fill="#ffc857"><path d="M4 14l14 12L32 4l14 22 14-12-6 30H10z"/><circle cx="32" cy="4" r="4"/><circle cx="4" cy="14" r="4"/><circle cx="60" cy="14" r="4"/></svg>',
   gavel:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4l6 6M11 7l6 6M12.5 5.5l-5 5 6 6 5-5M10 13l-7 7"/></svg>'
  };

  /* ---------- derived ---------- */
  const isOk=(q,s)=>q.type==='open'?(has(s.ok)?!!s.ok:null):(has(s.ans)&&has(s.gs)?s.ans===s.gs:null);
  function scores(s,withCurrent){const sc=[0,0];(s.hist||[]).forEach(h=>{if(h.ok)sc[1-h.s]++});
   if(withCurrent&&s.phase==='play'){const q=QB[s.qs[s.i]];if(q&&isOk(q,s)===true)sc[1-subj(s.i)]++}return sc}
  function order(s,q){const n=(q.options||[]).length,r=ctx.rand((s.seed||1)+s.i*7919),a=[...Array(n).keys()];
   for(let k=n-1;k>0;k--){const j=Math.floor(r()*(k+1));[a[k],a[j]]=[a[j],a[k]]}return a}
  const optText=(q,idx,sub)=>esc(ctx.g((q.options||[])[idx]??'',sub));
  const valText=(q,v,sub)=>q.type==='open'?esc(String(v??'')):optText(q,v,sub);

  /* ---------- actions ---------- */
  function start(total){sfx.pop();endShown=false;cheered=-1;flipped=-1;
   const opens=Q.filter(q=>q.type==='open'),choice=ctx.ui.shuffle(Q.filter(q=>q.type!=='open'));
   const nOpen=Math.min(opens.length,Math.round(total/5));
   const qs=ctx.ui.shuffle(ctx.ui.shuffle(opens).slice(0,nOpen).concat(choice.slice(0,total-nOpen))).map(q=>q.id);
   ctx.reset({phase:'play',i:0,total:qs.length,qs,seed:Math.floor(Math.random()*1e9),ans:null,gs:null,ok:null,hist:[]})}
  function next(i){const cur=ctx.state;if(cur.phase!=='play'||cur.i!==i)return;
   const q=QB[cur.qs[i]]||Q[0],ok=isOk(q,cur);if(ok===null)return;sfx.tap();
   const hist=(cur.hist||[]).concat({id:q.id,s:subj(i),a:cur.ans,g:cur.gs,ok});
   if(i+1<cur.total)return ctx.set({i:i+1,ans:null,gs:null,ok:null,hist});
   const sc=[0,0];hist.forEach(h=>{if(h.ok)sc[1-h.s]++});
   const pick=()=>F[Math.floor(Math.random()*F.length)].id;
   let fz=[null,null];
   if(sc[0]===sc[1]){fz=[pick(),pick()];if(F.length>1)while(fz[1]===fz[0])fz[1]=pick()}
   else fz[sc[0]<sc[1]?0:1]=pick();
   ctx.set({phase:'end',hist,fz,fo:false})}

  /* ---------- render ---------- */
  function render(s){
   const ph=s.phase||'intro';
   if(ph==='intro'){if(view!=='intro'){view='intro';renderIntro()}return}
   if(ph==='end'){const k='end|'+(s.fz||[]).join(',')+'|'+!!s.fo;if(view!==k){const first=!view.startsWith('end|');view=k;renderEnd(s,first)}return}
   const q=QB[(s.qs||[])[s.i]]||Q[0],sub=subj(s.i),gu=1-sub,mine=has(me===sub?s.ans:s.gs),both=has(s.ans)&&has(s.gs)&&gate('k'+s.i,()=>{view='';render(ctx.state)}),ok=isOk(q,s);
   const k=['play',s.i,mine,both,ok].join('|');
   if(k!==view){const fresh=!view.startsWith('play|'+s.i+'|');view=k;renderPlay(s,q,sub,gu,mine,both,ok,fresh)}
   else{paintStatus(s,sub);paintScore(s)}
  }

  function renderIntro(){
   ctx.el.innerHTML=`<div class="card center pop"><div class="kn-hero">${heart('#ff4d6d')}</div>
    <h3 style="font-size:28px;margin-bottom:10px">إزاي نلعب؟</h3>
    <div class="kn-how">
     <div class="rise" style="--i:1"><span>١</span><p style="margin:0">كل جولة واحد فيكم يجاوب عن نفسه في السر.</p></div>
     <div class="rise" style="--i:2"><span>٢</span><p style="margin:0">التاني في نفس اللحظة يخمّن إجابته من موبايله.</p></div>
     <div class="rise" style="--i:3"><span>٣</span><p style="margin:0">الكروت تتقلب، والتخمين الصح بنقطة، واللي يخسر في الآخر عليه حُكم.</p></div>
    </div>
    <div class="mute" style="font-weight:700;margin-bottom:8px">عدد الجولات</div>
    <div class="row" style="justify-content:center">${[6,10,14].map((n,i)=>`<button class="btn ${n===10?'':'ghost'} rise" style="--i:${i+4}" data-n="${n}">${n}</button>`).join('')}</div></div>`;
   ctx.el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n));
  }

  function head(s,q,sub,fresh){const iSub=me===sub;
   const role=iSub?`<span class="kn-role" style="background:${col(me)}">${ICO.lock}${ctx.g('{جاوب|جاوبي} عن نفسك بصراحة',me)}</span>`
                  :`<span class="kn-role" style="background:${col(me)}">${ICO.eye}${ctx.g('{خمّن|خمّني}',me)} ${nm(sub)} ${ctx.g('{هيقول|هتقول}',sub)} إيه</span>`;
   return `<div id="kn-sb"></div><div class="kn-pg"><i style="width:${(s.i/s.total)*100}%"></i></div>
    <div class="card kn-qc ${fresh?'pop':''}"><svg class="kn-ring" viewBox="0 0 40 40" id="kn-ring" hidden><circle cx="20" cy="20" r="17"/><circle class="f" cx="20" cy="20" r="17"/></svg>
     <div class="kn-meta"><span class="chip">جولة ${s.i+1} من ${s.total}</span>${CAT[q.category]?`<span class="chip">${CAT[q.category]}</span>`:''}</div>
     ${role}
     <h3 class="kn-q"><b style="color:${col(sub)}">${iSub?ctx.g('{إنت|إنتي}',me):nm(sub)}</b>: ${esc(ctx.g(q.topic,sub))}؟</h3>
    </div>`}

  function renderPlay(s,q,sub,gu,mine,both,ok,fresh){
   const el=ctx.el,iSub=me===sub,key=iSub?'ans':'gs';let body='';
   if(!both){
    if(q.type==='open'){
     body=mine?`<div class="card center pop" style="padding:16px"><div class="mute" style="font-size:13px;font-weight:700">${iSub?'إجابتك':'تخمينك'}</div><div class="disp" style="font-size:24px;margin-top:4px">${esc(String(s[key]))}</div></div>`
      :`<div class="kn-in pop"><textarea id="kn-t" maxlength="80" placeholder="${ctx.g(iSub?'{اكتب|اكتبي} إجابتك هنا':'{اكتب|اكتبي} تخمينك هنا',me)}"></textarea><button class="btn wide" id="kn-send">${iSub?'ثبّت الإجابة':'ثبّت التخمين'}</button></div>`;
    }else{
     const cur=s[key];
     body=`<div class="opts ${mine?'kn-lock':''}">${order(s,q).map((o,k)=>`<button class="opt ${fresh?'rise':''} ${cur===o?'sel':''}" style="--i:${k}" data-o="${o}"><span class="n">${'أبجد'[k]||k+1}</span>${optText(q,o,sub)}</button>`).join('')}</div>`;
    }
    if(mine)body+=`<div class="kn-wait pop"><div class="hb">${heart(col(ot))}</div><span>${nm(ot)} ${ctx.g('{لسه بيفكر|لسه بتفكر}',ot)}</span><span class="kn-dots"><i></i><i></i><i></i></span></div>`;
   }else body=reveal(s,q,sub,gu,ok);
   el.innerHTML=head(s,q,sub,fresh)+`<div class="kn-body">${body}</div><div class="kn-st" id="kn-st"></div>`;
   paintStatus(s,sub);paintScore(s);
   if(!both&&!mine){
    if(q.type==='open'){const t=el.querySelector('#kn-t'),b=el.querySelector('#kn-send');t.value=ctx.local.get('draft'+s.i,'');
     t.oninput=()=>ctx.local.set('draft'+s.i,t.value);
     b.onclick=()=>{const v=t.value.trim();if(!v){t.focus();sfx.bad();return}if(has(ctx.state[key]))return;sfx.pop();ctx.local.set('draft'+s.i,'');ctx.set({[key]:v.slice(0,80)})}}
    else el.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{const box=el.querySelector('.opts');if(box.classList.contains('kn-lock')||has(ctx.state[key]))return;sfx.tap();b.classList.add('sel');
     box.classList.add('kn-lock');setTimeout(()=>ctx.set({[key]:+b.dataset.o}),280)});
   }
   if(both)wireReveal(s,q,sub,gu,ok);
   ring(!both&&!mine,s.i);
  }
  /* a gentle 30 s ring while it's your move: no penalty, the host just nudges you at the end */
  function ring(on,i){clearInterval(tmr);const r=ctx.el.querySelector('#kn-ring');if(!r)return;r.hidden=!on;if(!on)return;
   const f=r.querySelector('.f'),C=2*Math.PI*17,T=30000,t0=Date.now();f.style.strokeDasharray=C;
   tmr=setInterval(()=>{const k=Math.min(1,(Date.now()-t0)/T);f.style.strokeDashoffset=C*k;r.classList.toggle('late',k>.75);
    if(k>=1){clearInterval(tmr);r.hidden=true;ctx.ui.say(ctx.g('يلا يا {بطل|بطلة}، التاني مستني 😄',me))}},250)}

  function reveal(s,q,sub,gu,ok){
   const anim=flipped!==s.i,dl=anim?1.55:0.1;
   const card=(seat,label,v,cls)=>`<div class="kn-fc ${anim?'':'open'} ${cls}" style="--pc:${col(seat)}"><div class="in"><div class="f fr">؟</div><div class="f bk"><small>${label}</small><b>${valText(q,v,sub)}</b></div></div></div>`;
   const gc=ok===true?'good':ok===false?'bad':'';
   let h=`<div class="kn-rv">${card(sub,'إجابة '+nm(sub),s.ans,'')}${card(gu,'تخمين '+nm(gu),s.gs,gc)}${ok===null?'':`<span class="kn-ck ${ok?'':'no'}" style="--d:${anim?1.4:0}s">${ok?'<svg viewBox="0 0 24 24" fill="none" stroke="#ffc857" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17l9-10"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="#ff8fa3" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'}</span>`}</div>`;
   if(ok===null){
    h+=me===sub?`<div class="kn-late" style="--d:${dl}s"><p class="center" style="font-weight:800;margin:16px 0 0">${ctx.g('{إنت|إنتي} الحَكَم',me)}: ${nm(gu)} ${ctx.g('{عرف|عرفت}',gu)}؟</p><div class="kn-jd"><button class="btn" data-j="1">صح، ${ctx.g('{عرفني|عرفتني}',gu)}</button><button class="btn ghost" data-j="0">لأ، غلط</button></div></div>`
                :`<div class="kn-wait kn-late" style="--d:${dl}s"><span>${nm(sub)} ${ctx.g('{بيحكم|بتحكم}',sub)} على تخمينك</span><span class="kn-dots"><i></i><i></i><i></i></span></div>`;
   }else{
    const done=cheered===s.i,vd=done?0:(anim?1.55:0.15);
    h+=`<div class="kn-vd"><span class="kn-stamp ${done?'':'an'} ${ok?'ok':'no'}" style="--d:${vd}s">${ok?'صح!':'غلط!'}</span><span class="kn-pt ${ok?'ok':''} ${done?'':'kn-late'}" style="--d:${vd+.3}s">${ok?`+١ لـ ${nm(gu)}`:ctx.g(`${nm(gu)} {محتاج يركّز|محتاجة تركّز} أكتر`,gu)}</span></div>
     <button class="btn wide ${done?'':'kn-late'}" style="--d:${vd+.6}s;margin-top:14px" id="kn-next">${s.i+1<s.total?'الجولة اللي بعدها':'النتيجة'}</button>`;
   }
   return h}

  function wireReveal(s,q,sub,gu,ok){const el=ctx.el;
   if(flipped!==s.i){flipped=s.i;const cs=el.querySelectorAll('.kn-fc');
    setTimeout(()=>{cs.forEach(c=>c.classList.add('open'));sfx.flip()},250);}
   el.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>{const cur=ctx.state;if(cur.i!==s.i||has(cur.ok))return;sfx.tap();ctx.set({ok:b.dataset.j==='1'})});
   const nb=el.querySelector('#kn-next');if(nb)nb.onclick=()=>next(s.i);
   if(ok!==null&&cheered!==s.i){cheered=s.i;const st=el.querySelector('.kn-stamp.an'),d=st?parseFloat(st.style.getPropertyValue('--d'))*1000+250:0,i=s.i;
    setTimeout(()=>{if(ctx.state.i!==i||ctx.state.phase!=='play')return;if(ok){sfx.good();confetti(me===gu?110:60);bumpSeat=gu;paintScore(ctx.state);ctx.ui.burst(ctx.el.querySelector('.kn-fc.good'));ctx.ui.say(ctx.ui.line([`${ctx.name(gu)} ${ctx.g('{حافظك|حافظاك}',gu)} صم 😍`,'إيه الفهم ده! 🧠',ctx.g('{عرف|عرفت}',gu)+' من أول مرة 👏']))}else{sfx.bad();ctx.ui.say(ctx.ui.line(['قربت... بس لأ 😅','محتاجين قعدة تعارف تانية 😂','ولا قريب حتى 🙈']),'no')}},d)}
  }

  function paintScore(s){const box=ctx.el.querySelector('#kn-sb');if(!box)return;const sub=subj(s.i);
   const sc=scores(s,cheered===s.i);box.innerHTML=ctx.ui.scoreBar(sc,1-sub,[ctx.name(0),ctx.name(1)]);
   if(bumpSeat>=0){const b=box.querySelectorAll('.sp b')[bumpSeat];if(b)b.classList.add('kn-bump');bumpSeat=-1}}

  function paintStatus(s,sub){const box=ctx.el.querySelector('#kn-st');if(!box)return;
   const done=i=>has(i===sub?s.ans:s.gs);
   box.innerHTML=[me,ot].map(i=>`<span class="chip ${done(i)?'dn':''}" style="border-color:${col(i)}">${done(i)?ICO.check:`<span class="dot ${ctx.online(i)?'on':''}"></span>`}${nm(i)} ${done(i)?ctx.g('{خلّص|خلّصت}',i):(ctx.online(i)?ctx.g('{بيفكر|بتفكر}...',i):'مش متصل')}</span>`).join('')}

  function renderEnd(s,first){
   const H=s.hist||[],sc=[0,0];H.forEach(h=>{if(h.ok)sc[1-h.s]++});
   const tie=sc[0]===sc[1],w=sc[0]>sc[1]?0:1,l=1-w,fz=s.fz||[null,null];
   const title=tie?'تعادل! الاتنين عارفين بعض قد بعض':`${nm(w)} ${ctx.g('{بيعرف|بتعرف}',w)} ${nm(l)} أكتر`;
   ctx.done({id:'know.'+ctx.hash([s.qs,s.seed,s.total]),w:tie?-1:w,sc,title:title.replace(/<[^>]+>/g,'')});
   const fcard=i=>{const f=FB[fz[i]]||F[0];return`<div class="kn-fz ${first?'pop':''}" style="animation-delay:1.6s"><div class="flipc ${s.fo?'open':''}" data-fl="1"><div class="in">
     <div class="f fr">${ICO.gavel}<span>حُكم ${nm(i)}</span><small style="font:600 14px Cairo,sans-serif;opacity:.85">اضغط عشان يتكشف</small></div>
     <div class="f bk" style="border-color:${col(i)}"><div><span class="chip" style="background:${col(i)};color:#2a0d1a;border:0">حُكم ${nm(i)}</span><p>${esc(ctx.g(f.text,i))}</p></div></div></div></div></div>`};
   ctx.el.innerHTML=`<div class="kn-end">
    <div class="kn-cr ${first?'pop':''}">${tie?heart('#ff4d6d'):ICO.crown}</div>
    <h3 class="${first?'pop':''}" style="font-size:27px;margin:8px 0 0;animation-delay:.2s">${title}</h3>
    <div class="kn-big">${[0,1].map(i=>`<div class="${!tie&&i===w?'w':''}" style="color:${col(i)}"><b data-sc="${sc[i]}">${first?0:sc[i]}</b><span>${nm(i)}</span></div>`).join('<span class="disp mute" style="font-size:22px">ضد</span>')}</div>
    ${[0,1].filter(i=>fz[i]).map(fcard).join('')}
    ${s.fo?`<div class="row pop" style="justify-content:center;margin-top:4px"><button class="btn ghost sm" id="kn-rr">حُكم تاني</button></div>`:''}
    <div class="kn-h">${H.map((h,k)=>{const q=QB[h.id]||Q[0];return`<div class="${first?'rise':''}" style="--i:${k%10}">${h.ok?heart('#ff4d6d'):ICO.x}<span style="flex:1"><em style="color:${col(h.s)}">${nm(h.s)}</em>: ${esc(ctx.g(q.topic,h.s))}</span><b>${valText(q,h.a,h.s)}</b></div>`}).join('')}</div>
    <div class="row" style="justify-content:center;margin-top:18px"><button class="btn" id="kn-ag">نلعب تاني</button><button class="btn ghost" id="kn-x">القائمة</button></div></div>`;
   ctx.el.querySelectorAll('[data-fl]').forEach(c=>c.onclick=()=>{if(ctx.state.fo)return;ctx.set({fo:true})});
   const rr=ctx.el.querySelector('#kn-rr');
   if(rr)rr.onclick=()=>{sfx.tap();const cur=ctx.state;if(!cur.fo)return;
    const nz=(cur.fz||[]).map(id=>{if(!id||F.length<2)return id;let n;do n=F[Math.floor(Math.random()*F.length)].id;while(n===id);return n});
    ctx.set({fz:nz,fo:false});setTimeout(()=>{if(ctx.state.phase==='end'&&!ctx.state.fo)ctx.set({fo:true})},600)};
   ctx.el.querySelector('#kn-ag').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};
   ctx.el.querySelector('#kn-x').onclick=()=>ctx.exit();
   if(!first&&s.fo){sfx.flip();const cs=ctx.el.querySelectorAll('.flipc');cs.forEach(c=>c.classList.remove('open'));requestAnimationFrame(()=>requestAnimationFrame(()=>cs.forEach(c=>c.classList.add('open'))))}
   if(first){const t0=performance.now(),bs=ctx.el.querySelectorAll('[data-sc]');
    const tick=t=>{const k=Math.min(1,(t-t0)/1400);bs.forEach(b=>{b.textContent=Math.round(+b.dataset.sc*(1-Math.pow(1-k,3)))});
     if(k<1)requestAnimationFrame(tick);else if(!endShown){endShown=true;sfx.win();confetti(tie?120:180)}};requestAnimationFrame(tick)}
  }

  ctx.watch(s=>render(s));
  ctx.onPresence(()=>{const s=ctx.state;if(s.phase==='play')paintStatus(s,subj(s.i))});
 }
});
