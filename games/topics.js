/* games/topics.js — «اختبارات بمواضيع»: pick a topic (التواصل، الفلوس، الأحلام، الأكل، إحنا، هزار),
   10 questions. For each one you answer for yourself, then guess the other one's answer. At the end:
   how alike you are (same answers) and who knows the other better (right guesses), question by question.
   Shared state (scope g.topics):
     phase: 'pick'|'play'   t: topic id   qs: [question ids]   seed
     p0 / p1: {a:[option index], g:[option index]}   each seat writes only its own
   Options "$me" / "$you" mean the one answering / the other one; they show as names and are compared
   as people, so «أنا» from both phones doesn't count as the same answer. */
Game.register({
 id:'topics',order:4,title:'اختبارات بمواضيع',desc:'١٠ أسئلة في موضوع تختاروه، وتشوفوا انتو شبه بعض قد إيه',isNew:true,
 colors:['#e9a7ad','#8f4a5c'],content:'topics',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="6" width="32" height="36" rx="5"/><path d="M16 16h16M16 24h16M16 32h9"/><circle cx="33" cy="33" r="2" fill="#fff"/></svg>',
 css:`
.tp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.tp-t{display:grid;justify-items:start;gap:4px;text-align:start;padding:16px;min-height:112px;border-radius:var(--r,18px);background:var(--card);border:1px solid var(--line)}
.tp-t span{font-size:28px;line-height:1}.tp-t b{font-size:16px;font-weight:700}.tp-t small{font-size:12px;color:var(--mute)}
.tp-t.done small{color:var(--rose)}
.tp-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;font-size:13px;color:var(--mute)}
.tp-bar{height:6px;border-radius:9px;background:var(--line);overflow:hidden;margin-bottom:14px}.tp-bar i{display:block;height:100%;background:var(--rose);transition:width .35s}
.tp-q{padding:22px 16px;text-align:center}
.tp-step{display:inline-block;font-size:12.5px;font-weight:700;color:var(--rose);margin-bottom:8px}
.tp-q h3{font-size:21px;line-height:1.45;font-weight:800;margin-bottom:16px}
.tp-o{display:grid;gap:8px}
.tp-o button{min-height:52px;padding:10px 14px;border-radius:14px;border:1px solid var(--line2);background:var(--bg);text-align:start;font-weight:600;font-size:15.5px}
.tp-o button:active{transform:scale(.98)}
.tp-o button.pick{border-color:var(--rose);background:var(--acc2,rgba(233,167,173,.15));color:var(--rose)}
.tp-wait{padding:28px 16px;text-align:center}
.tp-wait b{display:block;font-size:19px;margin:8px 0 4px}
.tp-res{text-align:center;padding:22px 16px}
.tp-pct{font-size:64px;font-weight:800;line-height:1;color:var(--rose)}
.tp-sc{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:16px 0 4px}
.tp-sc div{padding:12px;border-radius:14px;background:var(--bg);border:1px solid var(--line)}
.tp-sc b{display:block;font-size:26px;font-weight:800}.tp-sc small{color:var(--mute);font-size:12.5px}
.tp-list{display:grid;gap:8px;margin-top:12px}
.tp-r{padding:12px 14px;border-radius:14px;background:var(--card);border:1px solid var(--line)}
.tp-r>b{display:block;font-size:14.5px;margin-bottom:6px}
.tp-r div{display:flex;justify-content:space-between;gap:8px;font-size:13.5px}
.tp-r div span{color:var(--mute)}.tp-r .same{color:#8fd6a8;font-weight:700}
.tp-acts{display:grid;gap:8px;margin-top:14px}`,
 mount(ctx){
  const {esc,sfx,confetti}=ctx.ui;
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i)),AR=n=>Number(n).toLocaleString('ar-EG');
  const FALL={topics:[{id:'x',t:'عننا',e:'💞',qs:[{id:'x1',q:'أحلى وقت في اليوم؟',o:['الصبح','الضهر','بالليل','آخر الليل']},{id:'x2',q:'البحر ولا الجبل؟',o:['البحر','الجبل','الاتنين','ولا حاجة']}]}]};
  const C=(ctx.content&&ctx.content.topics&&ctx.content.topics.length)?ctx.content:FALL;
  const T=id=>C.topics.find(x=>x.id===id);
  const Q=(t,id)=>t&&t.qs.find(x=>x.id===id);
  /* option text, as seen in a question answered by seat `who` */
  const opt=(o,who)=>o==='$me'?ctx.name(who):o==='$you'?ctx.name(1-who):ctx.g(o,who);
  /* the same option as an absolute value, so «$me» from two phones isn't the same answer */
  const abs=(o,who)=>o==='$me'?'@'+who:o==='$you'?'@'+(1-who):o;
  const s=()=>ctx.state;
  let shown='',done='';

  function pick(id){const t=T(id);if(!t)return;sfx.pop();const seed=Math.floor(Math.random()*1e9);
   const qs=ctx.ui.shuffle?ctx.ui.shuffle(t.qs.map(x=>x.id)).slice(0,10):t.qs.map(x=>x.id);
   ctx.reset({phase:'play',t:id,qs,seed})}
  function answer(i){const S=s(),k='p'+me,p=S[k]||{a:[],g:[]},n=S.qs.length;
   const a=p.a.slice(),g=p.g.slice();
   if(a.length===g.length)a.push(i);else g.push(i);
   sfx.tap();ctx.set({[k]:{a,g}})}

  function render(){const S=s();
   if(S.phase!=='play'||!T(S.t)){const hist=ctx.local.get('done',{});
    ctx.el.innerHTML=`<p class="mute" style="margin:0 0 12px">اختاروا موضوع. كل واحد يجاوب عن نفسه، وبعدين يخمّن إجابة ${nm(ot)}.</p>
     <div class="tp-grid">${C.topics.map((t,i)=>`<button type="button" class="tp-t rise ${hist[t.id]!=null?'done':''}" style="--i:${i}" data-t="${esc(t.id)}"><span>${t.e||'💬'}</span><b>${esc(t.t)}</b><small>${hist[t.id]!=null?`توافقكم ${AR(hist[t.id])}٪`:`${AR(t.qs.length)} أسئلة`}</small></button>`).join('')}</div>`;
    ctx.el.querySelector('.tp-grid').onclick=e=>{const b=e.target.closest('[data-t]');if(b)pick(b.dataset.t)};
    ctx.setTitle('اختبارات بمواضيع');return}
   const t=T(S.t),n=S.qs.length,P=[S.p0||{a:[],g:[]},S.p1||{a:[],g:[]}],mine=P[me],their=P[ot];
   ctx.setTitle(t.t);
   const fin=x=>x.a.length>=n&&x.g.length>=n;
   if(fin(mine)&&fin(their))return result(S,t,P);
   if(fin(mine)){ctx.el.innerHTML=`<div class="card tp-wait"><div class="kn-dots"><i></i><i></i><i></i></div><b>خلصت ✓</b><p class="mute" style="margin:0">مستنيين ${nm(ot)} ${ctx.g('{يخلّص|تخلّص}',ot)} ${Math.min(their.a.length,their.g.length)?`(${AR(Math.min(their.a.length,their.g.length))} من ${AR(n)})`:''}</p></div>`;return}
   const i=mine.g.length,self=mine.a.length===mine.g.length,q=Q(t,S.qs[i]);
   const step=self?'عنك انت'+(ctx.isMale(me)?'':'ي'):`خمّن إجابة ${ctx.name(ot)}`;
   const who=self?me:ot;
   const qt=self?ctx.g(q.q,me):`${ctx.name(ot)}: ${ctx.g(q.q,ot)}`;
   const prog=(i*2+(self?0:1))/(n*2)*100;
   ctx.el.innerHTML=`<div class="tp-h"><span>سؤال ${AR(i+1)} من ${AR(n)}</span><span>${(()=>{const k=Math.min(their.a.length,their.g.length);return k?`${nm(ot)}: ${AR(k)} من ${AR(n)}`:`${nm(ot)} لسه ${ctx.g('{مبدأش|مبدأتش}',ot)}`})()}</span></div><div class="tp-bar"><i style="width:${prog}%"></i></div>
    <div class="card tp-q rise"><span class="tp-step">${esc(step)}</span><h3>${esc(qt)}</h3><div class="tp-o">${q.o.map((o,k)=>`<button type="button" data-k="${k}">${esc(opt(o,who))}</button>`).join('')}</div></div>`;
   ctx.el.querySelector('.tp-o').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;b.classList.add('pick');setTimeout(()=>answer(+b.dataset.k),160)}}

  function result(S,t,P){const n=S.qs.length;let same=0,g=[0,0];const rows=[];
   S.qs.forEach((id,i)=>{const q=Q(t,id);if(!q)return;const a0=q.o[P[0].a[i]],a1=q.o[P[1].a[i]];
    const sm=abs(a0,0)===abs(a1,1);if(sm)same++;
    if(P[0].g[i]===P[1].a[i])g[0]++;if(P[1].g[i]===P[0].a[i])g[1]++;
    rows.push(`<div class="tp-r"><b>${esc(ctx.g(q.q,me))}</b><div><span>${nm(0)}</span><b class="${sm?'same':''}">${esc(opt(a0||'—',0))}</b></div><div><span>${nm(1)}</span><b class="${sm?'same':''}">${esc(opt(a1||'—',1))}</b></div></div>`)});
   const pct=Math.round(same/n*100),w=g[0]===g[1]?-1:g[0]>g[1]?0:1;
   const line=pct>=80?'توأم بجد 💞':pct>=60?'شبه بعض أوي':pct>=40?'نص بنص، وده حلو':'مختلفين، وده اللي بيكمّل';
   ctx.el.innerHTML=`<div class="card tp-res rise"><small class="mute">توافقكم في «${esc(t.t)}»</small><div class="tp-pct">${pct?AR(pct)+'٪':'صفر'}</div><b>${line}</b>
    <div class="tp-sc">${[me,ot].map(i=>`<div style="--pc:var(--p${i})"><small>${nm(i)} خمّن${ctx.isMale(i)?'':'ت'} صح</small><b>${g[i]?`${AR(g[i])} من ${AR(n)}`:'ولا واحدة'}</b></div>`).join('')}</div>
    <p class="mute" style="margin:6px 0 0">${w<0?'انتو الاتنين عارفين بعض بنفس القدر':`${nm(w)} ${ctx.g('{يعرف|تعرف}',w)} ${nm(1-w)} أكتر`}</p></div>
    <div class="tp-acts"><button type="button" class="btn wide" id="tpnew">موضوع تاني</button></div>
    <h3 class="sec-t" style="margin-top:18px">الإجابات</h3><div class="tp-list">${rows.join('')}</div>`;
   ctx.el.querySelector('#tpnew').onclick=()=>{sfx.tap();ctx.reset({phase:'pick'})};
   const key='r'+S.seed;if(done!==key){done=key;const h=ctx.local.get('done',{});h[t.id]=pct;ctx.local.set('done',h);
    if(pct>=60){sfx.win();confetti(80,.5,.3)}else sfx.good();
    ctx.done({id:'topics.'+S.seed,w,sc:g,pct,title:'اختبار: '+t.t,note:`توافق ${AR(pct)}٪`})}}

  ctx.watch(()=>render());
 }
});
