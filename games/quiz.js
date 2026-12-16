/* games/quiz.js — template for the quizzes made in the dashboard (لوحة التحكم > الألعاب).
   admin.js calls Game.make('quiz', {id,title,desc,color,who,qs:[{q,o:[...],a}]}) for each one.
   who: 'both' (race: both answer, each correct answer = 1 point) | '0' | '1' (only that seat answers).
   Shared state (scope g.q_<id>): phase 'intro'|'play'|'end', i, pick0, pick1, hist:[{p:[a,b],a}] */
(function(){
const COL=[['#7048e8','#d6336c'],['#f76707','#c2255c'],['#1098ad','#5f3dc4'],['#2f9e44','#1864ab'],['#e8590c','#862e9c'],['#c2255c','#5c940d']];
const st=document.createElement('style');st.textContent=`
.qz-h{display:flex;justify-content:center;gap:8px;margin-bottom:6px}
.qz-q{font-size:28px;text-align:center;margin:10px 0 18px;line-height:1.25}
.qz .opt{position:relative}
.qz .opt[disabled]{cursor:default}
.qz .opt.ok{background:rgba(125,255,176,.18);border-color:#7dffb0;animation:qzok .6s var(--ease)}
.qz .opt.bad{background:rgba(255,77,109,.18);border-color:var(--rose);animation:shake .45s}
.qz .opt.dim{opacity:.45}
@keyframes qzok{40%{transform:scale(1.04)}}
.qz .who{margin-inline-start:auto;display:flex;gap:4px}
.qz .who span{font-size:12px;padding:1px 9px;border-radius:999px;color:#2a0d1a;font-weight:800}
.qz-w{text-align:center;margin-top:14px;color:var(--mute);font-weight:700}
.qz-v{font-size:38px;text-align:center;margin:14px 0 6px}
.qz-big{font:64px Lalezar,sans-serif;text-align:center;line-height:1;margin:10px 0}
.qz-intro .gi{width:86px;height:86px;border-radius:26px;margin:0 auto 12px;display:grid;place-items:center;background:linear-gradient(135deg,var(--c1),var(--c2));box-shadow:0 16px 40px -14px var(--c1)}
.qz-intro .gi svg{width:50px}`;
document.head.appendChild(st);
const ICON='<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 17a7 7 0 1114 1c0 5-7 6-7 11"/><circle cx="24" cy="37" r="1.6" fill="#fff"/><path d="M8 24a16 16 0 1032 0 16 16 0 10-32 0" opacity=".45"/></svg>';
const L=['أ','ب','ج','د'];

Game.template('quiz',q=>({
 id:'q_'+q.id,custom:true,qid:q.id,qn:q.qs.length,order:q.order??20,
 title:q.title,desc:q.desc||`${q.qs.length} سؤال من عندنا`,colors:COL[q.color||0]||COL[0],icon:ICON,
 mount(ctx){
  const {esc,sfx,confetti,heart,scoreBar}=ctx.ui;
  const Q=q.qs,A=q.who==='both'||q.who==null?[0,1]:[+q.who],me=ctx.me,race=A.length===2;
  let shownRev=-1,shownEnd=false;
  const pk=s=>[s.pick0??null,s.pick1??null];
  const score=s=>[0,1].map(i=>(s.hist||[]).filter(h=>h.p[i]===h.a).length);
  const names=()=>[ctx.name(0),ctx.name(1)];
  const start=()=>{sfx.pop();shownEnd=false;shownRev=-1;ctx.reset({phase:'play',i:0,pick0:null,pick1:null,hist:[]})};

  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){
    el.innerHTML=`<div class="card center pop qz-intro" style="--c1:${this_c(0)};--c2:${this_c(1)}"><div class="gi">${ICON}</div><h3 style="font-size:30px">${esc(q.title)}</h3>
     <p class="mute" style="margin:6px 0 4px">${esc(q.desc||'')}</p>
     <p style="margin:0 0 16px">${Q.length} سؤال · ${race?'انتو الاتنين بتجاوبوا، واللي يجاوب صح أكتر يكسب':`${esc(ctx.name(A[0]))} ${ctx.isMale(A[0])?'هيجاوب':'هتجاوب'}، و${esc(ctx.name(1-A[0]))} ${ctx.isMale(1-A[0])?'يتفرج':'تتفرج'}`}</p>
     <button class="btn gold" id="qzs">يلا نبدأ</button></div>`;
    el.querySelector('#qzs').onclick=start;return}
   if(s.phase==='end')return renderEnd(s);
   const it=Q[s.i];if(!it){ctx.set({phase:'end'});return}
   const p=pk(s),done=A.every(i=>p[i]!=null),iAns=A.includes(me),mine=p[me];
   const tags=j=>done?A.filter(i=>p[i]===j).map(i=>`<span style="background:${ctx.color(i)}">${esc(ctx.name(i))}</span>`).join(''):'';
   const cls=j=>done?(j===it.a?'ok':A.some(i=>p[i]===j)?'bad':'dim'):(mine===j?'sel':'');
   el.innerHTML=`<div class="qz">${race?scoreBar(score(s),null,names()):''}
    <div class="qz-h"><span class="chip">${s.i+1} من ${Q.length}</span></div>
    <h3 class="qz-q">${esc(it.q)}</h3>
    <div class="opts">${it.o.map((o,j)=>`<button class="opt ${cls(j)} rise" style="--i:${j}" data-j="${j}" ${done||!iAns||mine!=null?'disabled':''}><span class="n">${L[j]}</span><span>${esc(o)}</span><span class="who">${tags(j)}</span></button>`).join('')}</div>
    <div id="qzv"></div></div>`;
   if(iAns&&mine==null&&!done)el.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>{sfx.tap();ctx.set({['pick'+me]:+b.dataset.j})});
   const v=el.querySelector('#qzv');
   if(!done){const wait=A.filter(i=>p[i]==null);
    v.innerHTML=`<p class="qz-w">${!iAns?`${esc(ctx.name(A[0]))} بيفكّر...`:mine==null?'اختار إجابتك':`مستنيين ${esc(ctx.name(wait[0]))}...`}</p>`;return}
   const right=A.filter(i=>p[i]===it.a);
   const msg=race?(right.length===2?'انتو الاتنين صح!':right.length?`${esc(ctx.name(right[0]))} صح`:'محدش جاب الصح'):(right.length?'إجابة صح!':'لا، غلط');
   v.innerHTML=`<div class="qz-v disp pop ${right.length?'ok':'no'}">${msg}</div><button class="btn wide pop" style="animation-delay:.35s" id="qzn">${s.i+1<Q.length?'السؤال اللي بعده':'النتيجة'}</button>`;
   if(shownRev!==s.i){shownRev=s.i;if(right.includes(me)||(!iAns&&right.length)){sfx.good();confetti(60)}else sfx.bad()}
   v.querySelector('#qzn').onclick=()=>{const cur=ctx.state;if(cur.i!==s.i)return;sfx.tap();const hist=(cur.hist||[]).concat({p:pk(cur),a:it.a});
    ctx.set(s.i+1<Q.length?{i:s.i+1,pick0:null,pick1:null,hist}:{phase:'end',hist})}}
  const this_c=i=>(COL[q.color||0]||COL[0])[i];

  function renderEnd(s){const sc=score(s),n=(s.hist||[]).length||Q.length;let head,sub;
   if(race){const w=sc[0]===sc[1]?-1:sc[0]>sc[1]?0:1;head=w<0?'تعادل!':`${esc(ctx.name(w))} ${ctx.isMale(w)?'كسب':'كسبت'}`;sub=`${sc[0]} - ${sc[1]}`}
   ctx.done(race?{id:'q.'+ctx.hash([q.id,s.hist]),w:sc[0]===sc[1]?-1:sc[0]>sc[1]?0:1,sc}:{id:'q.'+ctx.hash([q.id,s.hist]),pct:Math.round(sc[A[0]]/n*100),note:`${sc[A[0]]} من ${n} صح`});
   if(race){}else{const k=sc[A[0]],pct=k/n;head=pct===1?'كله صح!':pct>=.7?'شاطر جداً':pct>=.4?'مش بطال':'محتاجين نراجع ذكرياتنا';sub=`${k} من ${n}`}
   ctx.el.innerHTML=`<div class="card center pop">${race?scoreBar(sc,null,names()):''}<div class="crown beat">${heart('#ffc857')}</div><h3 style="font-size:34px;margin-top:8px">${head}</h3><div class="qz-big">${sub}</div>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="qza">نلعب تاني</button><button class="btn ghost" id="qzx">القائمة</button></div></div>`;
   ctx.el.querySelector('#qza').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};
   ctx.el.querySelector('#qzx').onclick=()=>ctx.exit();
   if(!shownEnd){shownEnd=true;sfx.win();confetti(160)}}

  ctx.watch(s=>render(s));
 }
}));
})();
