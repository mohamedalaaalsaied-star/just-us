/* care.js — «نهتم ببعض» (window.Care): five tools to know each other better and avoid or settle problems.
   Screen #care with five tabs:
     wish   «أمنياتنا»        p.wish  <id>: {by, t, l, at, res, got}   res = seat that will buy it (hidden from the owner)
     facts  «متتنسيش»         p.facts "<seat>.<key>": text           each fills their own, the other reads
     fri    «جلسة الجمعة»     p.fri   "<week>.<seat>": {a:[3], at}    week = date of the last Friday; shown once both answered
     peace  «نتصالح»          p.peace <id>: {by, f, w, n, at, rd:{t,at}|null, ok:at|null}
     love   «لغات الحب»       p.love  <seat>: {s:{w,t,g,a,p}, at}
   The home card links here and shows what waits for you (a make-up note, the Friday questions). */
(function(){
const {$,esc,LS,sfx,toast,go,heart,confetti,shuffle}=UI;
const AR=n=>Number(n).toLocaleString('ar-EG');
const R=()=>Game.room;
const me=()=>Us.me(),ot=()=>Us.ot(),nm=i=>Us.nm(i),g=(s,i)=>Us.g(s,i),male=i=>Us.male(i);
const st=sc=>{const r=R();return r?r.get(sc)||{}:{}};
const nid=()=>Net.uid(8);
const TABS=[['wish',ic('gift'),'أمنياتنا'],['facts',ic('notebook'),'متتنسيش'],['fri',ic('coffee'),'جلسة الجمعة'],['peace',ic('handshake'),'نتصالح'],['love',ic('hand-heart'),'لغات الحب']];
let tab=LS.get('care.tab','wish'),sub={};

/* ---------- helpers ---------- */
function weekKey(){const d=new Date();d.setHours(12,0,0,0);while(d.getDay()!==5)d.setDate(d.getDate()-1);return Us.dkey(d)}
function friDue(){const s=st('p.fri'),w=weekKey(),day=new Date().getDay();return !s[w+'.'+me()]&&(day===5||day===6||!!s[w+'.'+ot()])}
function peaceWaiting(){const s=st('p.peace');return Object.entries(s).filter(([,x])=>x&&!x.ok&&x.by===ot()&&!x.rd).map(([id,x])=>Object.assign({id},x))}
function open(t){if(t)tab=t;LS.set('care.tab',tab);sfx.tap();render();go('care')}

/* ---------- home card ---------- */
function card(){if(!R())return'';const pw=peaceWaiting(),fd=friDue(),o=ot();
 const alerts=(pw.length?`<button type="button" class="cr-al peace" data-cr="peace">${ic('handshake')} <span>${esc(nm(o))} ${g('{كاتب|كاتبة}',o)} حاجة ${g('{مضايقاه|مضايقاها}',o)}. ${g('{اقراها|اقريها}',me())} بهدوء</span></button>`:'')
  +(fd?`<button type="button" class="cr-al" data-cr="fri">${ic('coffee')} <span>جلسة الجمعة: ٣ أسئلة عن الأسبوع ده${st('p.fri')[weekKey()+'.'+o]?` و${esc(nm(o))} ${g('{جاوب|جاوبت}',o)}`:''}</span></button>`:'');
 return`<section class="card cr-home rise" style="--i:4"><div class="dts-h"><b>نهتم ببعض</b></div>${alerts}
  <div class="cr-row">${TABS.map(([k,e,l])=>`<button type="button" class="cr-t" data-cr="${k}"><span>${e}</span><small>${l}</small></button>`).join('')}</div></section>`}

/* ---------- screen ---------- */
function render(){const el=$('#careb');if(!el||!R())return;
 el.innerHTML=`<div class="cr-tabs">${TABS.map(([k,e,l])=>`<button type="button" class="chip ${k===tab?'on':''}" data-ct="${k}">${e} ${l}</button>`).join('')}</div><div id="crb" class="rise"></div>`;
 ({wish,facts,fri,peace,love})[tab]($('#crb'))}

/* 1. wish list */
function wish(el){const s=st('p.wish'),m=me(),o=ot(),who=sub.wish==null?m:sub.wish;
 const L=Object.entries(s).filter(([,x])=>x&&x.by===who).map(([id,x])=>Object.assign({id},x)).sort((a,b)=>(!!a.got-!!b.got)||b.at-a.at);
 const mine=who===m;
 el.innerHTML=`<p class="cr-intro">${mine?`${g('اكتب{|ي}',m)} الحاجات اللي نفسك فيها، كبيرة أو صغيرة. ${esc(nm(o))} ${g('{هيشوفها|هتشوفها}',o)} ${g('{ويفتكرها|وتفتكرها}',o)} في المناسبات.`:`الحاجات اللي نفس ${esc(nm(o))} فيها. دوس «هجيبها» وهي مش هتعرف، علشان المفاجأة 🤫`}</p>
  ${seg('wish',[[m,'أمنياتي'],[o,'أمنيات '+nm(o)]],who)}
  ${mine?`<div class="cr-add"><input id="wt" maxlength="60" placeholder="نفسي في..."><input id="wl" maxlength="300" placeholder="لينك (اختياري)" dir="ltr"><button type="button" class="btn" id="wadd">ضيف</button></div>`:''}
  <div class="cr-list">${L.map(x=>`<div class="cr-i ${x.got?'got':''}"><span class="cr-e">${x.got?'✅':'🎁'}</span><div><b>${esc(x.t)}</b>${x.l&&/^https:\/\//.test(x.l)?`<a href="${esc(x.l)}" target="_blank" rel="noopener">اللينك ↗</a>`:''}
   ${!mine&&x.res!=null&&!x.got?`<small class="ok">${x.res===m?g('انت{|ي} قلت{|ي} هتجيبها 🤫',m):''}</small>`:''}</div>
   ${mine?(x.got?'':`<button type="button" class="btn ghost sm" data-wg="${esc(x.id)}">وصلتني ❤</button>`)+`<button type="button" class="ic" data-wd="${esc(x.id)}" aria-label="امسح">${ic('x')}</button>`
     :x.got?'':`<button type="button" class="btn ${x.res===m?'ghost':''} sm" data-wr="${esc(x.id)}">${x.res===m?'لغيت':'هجيبها'}</button>`}</div>`).join('')||`<p class="mute center">${mine?'لسه مفيش، ابدأ بأول حاجة':g('لسه {مكتبش|مكتبتش} حاجة',o)}</p>`}</div>`;
 const add=()=>{const t=$('#wt').value.trim(),l=$('#wl').value.trim();if(!t)return toast('اكتب الحاجة');if(l&&!/^https:\/\//.test(l))return toast('اللينك لازم يبدأ بـ https://');R().set('p.wish',{[nid()]:{by:m,t,l,at:Date.now(),res:null,got:null}});sfx.pop();render()};
 if(mine){$('#wadd').onclick=add;$('#wt').onkeydown=e=>{if(e.key==='Enter')add()}}
 el.onclick=e=>{const b=e.target.closest('[data-wg],[data-wd],[data-wr]');if(!b)return;const r=R();
  if(b.dataset.wd){r.set('p.wish',{[b.dataset.wd]:null});sfx.tap()}
  else if(b.dataset.wg){const x=s[b.dataset.wg];r.set('p.wish',{[b.dataset.wg]:Object.assign({},x,{got:Date.now()})});sfx.good();UI.fly&&UI.fly('🎁')}
  else{const x=s[b.dataset.wr];r.set('p.wish',{[b.dataset.wr]:Object.assign({},x,{res:x.res===m?null:m})});sfx.pop()}
  setTimeout(render,60)}}

/* 2. things not to forget */
const FACTS=[['food','🍝','الأكلة المفضلة'],['drink','☕','المشروب المفضل'],['sweet','🍫','الحلويات'],['flower','🌷','الورد المفضل'],['color','🎨','اللون'],['perfume','🌸','البرفان'],['size','👕','مقاس اللبس'],['shoe','👟','مقاس الجزمة'],['ring','💍','مقاس الخاتم'],['allergy','⚠️','حساسية من'],['hate','🙅','ممنوع (حاجة بتضايق)'],['comfort','🫶','يفرّح وقت الزعل']];
function facts(el){const s=st('p.facts'),m=me(),o=ot(),who=sub.facts==null?o:sub.facts,mine=who===m;
 const filled=FACTS.filter(([k])=>s[who+'.'+k]).length;
 el.innerHTML=`<p class="cr-intro">${mine?`${g('املا{|ي}',m)} الحاجات دي عن نفسك علشان ${esc(nm(o))} ${g('{ميتلخبطش|متتلخبطش}',o)} أبداً.`:`كل اللي ${esc(nm(o))} ${g('{كتبه|كتبته}',o)} عن نفسه، ارجعله قبل أي هدية أو خروجة.`}</p>
  ${seg('facts',[[o,'عن '+nm(o)],[m,'عني أنا']],who)}
  <div class="cr-facts">${FACTS.map(([k,e,l])=>{const v=s[who+'.'+k]||'';return mine?`<label class="cr-f"><span>${e} ${l}</span><input data-fk="${k}" maxlength="50" value="${esc(v)}" placeholder="..."></label>`
   :`<div class="cr-f ${v?'':'empty'}"><span>${e} ${l}</span><b>${v?esc(v):'لسه'}</b></div>`}).join('')}</div>
  ${!mine&&!filled?`<p class="mute center">${esc(nm(o))} لسه ${g('{مملاش|مملتش}',o)} حاجة. ${g('{فكّره|فكّرها}',me())} 😄</p>`:''}`;
 if(mine)el.querySelectorAll('[data-fk]').forEach(i=>i.onchange=()=>{R().set('p.facts',{[m+'.'+i.dataset.fk]:i.value.trim()||null});sfx.pop();toast('اتحفظت')})}

/* 3. Friday session */
const FQ=['إيه أحلى حاجة حصلت بينا الأسبوع ده؟','في حاجة ضايقتك ومقولتهاش؟ (قولها بهدوء)','{محتاج|محتاجة} مني إيه الأسبوع الجاي؟'];
function fri(el){const s=st('p.fri'),w=weekKey(),m=me(),o=ot(),a=s[w+'.'+m],b=s[w+'.'+o];
 const past=[...new Set(Object.keys(s).map(k=>k.split('.')[0]))].filter(k=>k!==w&&s[k+'.0']&&s[k+'.1']).sort().reverse().slice(0,6);
 const both=(x,y)=>FQ.map((q,i)=>`<div class="cr-qa"><b>${esc(g(q,m))}</b><div><small>${esc(nm(m))}</small><p>${esc(x.a[i]||'—')}</p></div><div><small>${esc(nm(o))}</small><p>${esc(y.a[i]||'—')}</p></div></div>`).join('');
 el.innerHTML=`<p class="cr-intro">كل أسبوع ٣ أسئلة بس. كل واحد يجاوب لوحده، والإجابات بتظهر لما انتو الاتنين تخلصوا. أحسن وقت: الجمعة بالليل.</p>
  ${a?(b?`<div class="card cr-done">${both(a,b)}<p class="mute center" style="margin:8px 0 0">اتكلموا في إجابة السؤال التاني سوا 🤍</p></div>`
   :`<div class="card center"><p style="margin:0">${g('جاوبت{|ي}',m)} ✓ مستنيين ${esc(nm(o))}</p></div>`)
  :`<div class="card stack">${FQ.map((q,i)=>`<label class="cr-f2"><b>${esc(g(q,m))}</b><textarea data-fq="${i}" maxlength="300" rows="2"></textarea></label>`).join('')}<button type="button" class="btn" id="fsend">ابعت</button></div>`}
  ${past.length?`<h4 class="cr-h">الأسابيع اللي فاتت</h4>${past.map(k=>`<details class="card cr-past"><summary>أسبوع ${esc(new Date(k+'T12:00:00').toLocaleDateString('ar-EG',{day:'numeric',month:'long'}))}</summary>${both(s[k+'.'+m],s[k+'.'+o])}</details>`).join('')}`:''}`;
 const sb=$('#fsend');if(sb)sb.onclick=()=>{const A=[...el.querySelectorAll('[data-fq]')].map(t=>t.value.trim());if(!A[0]&&!A[2])return toast('جاوب على سؤال واحد على الأقل');
  R().set('p.fri',{[w+'.'+m]:{a:A,at:Date.now()}});sfx.good();if(b)confetti(60);setTimeout(render,60)}}

/* 4. make up */
function peace(el){const s=st('p.peace'),m=me(),o=ot();
 const L=Object.entries(s).filter(([,x])=>x).map(([id,x])=>Object.assign({id},x)).sort((a,b)=>b.at-a.at);
 const open=L.filter(x=>!x.ok),done=L.filter(x=>x.ok).slice(0,5);
 const item=x=>{const mine=x.by===m;return`<div class="card cr-p ${mine?'mine':''}">
   <small class="mute">${mine?g('انت{|ي} كتبت{|ي}',m):esc(nm(x.by))+' '+g('{كتب|كتبت}',x.by)} · ${esc(Us.ago(x.at))}</small>
   <p>${g('{حسيت|حسيت}',x.by)} <b>${esc(x.f)}</b>${x.w?` لما <b>${esc(x.w)}</b>`:''}${x.n?`، و${g('{محتاج|محتاجة}',x.by)} <b>${esc(x.n)}</b>`:''}.</p>
   ${x.rd?`<div class="cr-rd"><small>${esc(nm(1-x.by))}:</small> ${esc(x.rd.t)}</div>`:''}
   ${x.ok?`<p class="ok" style="margin:6px 0 0">اتصالحتوا 🤍</p>`:!mine&&!x.rd?`<textarea id="rd_${esc(x.id)}" maxlength="300" rows="2" placeholder="${g('أنا فاهم{|ة} إنك... وهعمل...',m)}"></textarea><button type="button" class="btn sm" data-pr="${esc(x.id)}">${g('رد{|ي} بهدوء',m)}</button>`
    :`<button type="button" class="btn sm" data-pk="${esc(x.id)}">اتصالحنا 🤍</button>`}</div>`};
 el.innerHTML=`<p class="cr-intro">لما حاجة تضايقك، اكتبها هنا بدل ما تتقال وقت الزعل. الكلام بيوصل للتاني بهدوء، ويرد لما يكون جاهز.</p>
  <div class="card cr-tips"><b>قبل ما تكتب{|ي}:</b><ul><li>اتكلم{|ي} عن إحساسك، مش عن غلطه</li><li>بلاش «انت دايماً» و«انت عمرك ما»</li><li>لو متعصب{|ة} خد{|ي} ٢٠ دقيقة الأول</li></ul></div>
  <div class="card stack"><label class="cr-f2"><b>أنا حسيت...</b><input id="pf" maxlength="60" placeholder="زعلان{|ة}، مش مهم{|ة}، متضايق{|ة}..."></label>
   <label class="cr-f2"><b>لما...</b><input id="pw" maxlength="120" placeholder="ما ردتش عليا طول اليوم"></label>
   <label class="cr-f2"><b>ومحتاج{|ة}...</b><input id="pn" maxlength="120" placeholder="تطمني لو هتتأخر"></label>
   <button type="button" class="btn" id="psend">${g('ابعته{|ا}',o)} بهدوء</button></div>
  ${open.length?`<h4 class="cr-h">مفتوحة</h4>${open.map(item).join('')}`:''}
  ${done.length?`<h4 class="cr-h">اتحلّت</h4>${done.map(item).join('')}`:''}`.replace(/\{\|([^}]*)\}/g,male(m)?'':'$1');
 $('#psend').onclick=()=>{const f=$('#pf').value.trim();if(!f)return toast('اكتب حسيت بإيه');
  R().set('p.peace',{[nid()]:{by:m,f,w:$('#pw').value.trim(),n:$('#pn').value.trim(),at:Date.now(),rd:null,ok:null}});sfx.good();toast(g('وصل{له|لها} بهدوء 🤍',o));setTimeout(render,60)};
 el.onclick=e=>{const b=e.target.closest('[data-pr],[data-pk]');if(!b)return;const r=R();
  if(b.dataset.pr){const id=b.dataset.pr,t=$('#rd_'+id).value.trim();if(!t)return toast('اكتب ردك');r.set('p.peace',{[id]:Object.assign({},s[id],{rd:{t,at:Date.now()}})});sfx.good()}
  else{const id=b.dataset.pk;r.set('p.peace',{[id]:Object.assign({},s[id],{ok:Date.now()})});sfx.win();confetti(80)}
  setTimeout(render,60)}}

/* 5. love languages (our own wording; 15 picks, each language shows up 6 times) */
const LL={w:['💬','الكلام الحلو','كلمة حلوة، مدح، ورسايل تقول فيها بتحب{ها|ه} ليه'],t:['⏳','الوقت سوا','مكالمة من غير موبايل تاني، خروجة، واهتمام كامل وانت{|ي} بتسمع{|ي}'],g:['🎁','الهدايا','حاجة صغيرة جبتها علشان فكّرتك ب{يها|يه}، مش لازم تكون غالية'],a:['🤲','الأفعال','ساعد{|ي}{ها|ه} في حاجة متقلة علي{ها|ه}، أو خلّص{|ي} مشوار بدال{ها|ه}'],p:['🫂','القرب','حضن، إيد في إيد، قعدة جنب بعض، ولما تكونوا بعيد: فويس وفيديو كتير']};
const LI={w:['كلمة حلوة منك من غير مناسبة','رسالة طويلة تقول فيها بتحبني ليه','إنك تمدحني قدام الناس','تقولّي إنك فخور{ة|} بيا','فويس منك بيقول «وحشتني»','إنك تمدح حاجة عملتها'],
 t:['مكالمة طويلة ومفيش حاجة تانية شاغلاك','يوم كامل لينا احنا الاتنين بس','نتفرج على حاجة سوا ونتكلم فيها','تسمعني للآخر من غير ما تقاطعني','مشوار بسيط سوا','تسيب اللي في إيدك لما أحتاجك'],
 g:['هدية صغيرة من غير مناسبة','حاجة جبتها لأنها فكرتك بيا','ورد','تفتكر حاجة كنت نفسي فيها وتجيبها','تذكار من مكان روحته','حاجة معمولة بإيدك'],
 a:['تساعدني في حاجة متقلة عليا','تخلّص مشوار بدالي','تطلبلي أكل لما أكون تعبان{|ة}','تتابع معايا حاجة مهمة عندي','ترتب معايا خطة لما أكون متلخبط{|ة}','تعمل حاجة قبل ما أطلبها'],
 p:['حضن طويل','إيدك في إيدي واحنا ماشيين','تقعد جنبي قريب','بوسة على راسي','تطبطب عليا لما أكون زعلان{|ة}','تبقى جنبي من غير كلام']};
const PAIRS=[['w','t'],['g','a'],['p','w'],['t','g'],['a','p'],['w','g'],['t','a'],['g','p'],['a','w'],['p','t'],['w','a'],['t','p'],['g','w'],['a','t'],['p','g']];
function qs(){const c={w:0,t:0,g:0,a:0,p:0};return PAIRS.map(([x,y])=>[[x,LI[x][c[x]++]],[y,LI[y][c[y]++]]])}
let quiz=null;
function love(el){const s=st('p.love'),m=me(),o=ot(),mr=s[m],or=s[o];
 if(quiz){const Q=qs(),i=quiz.a.length;if(i>=Q.length){const sc={w:0,t:0,g:0,a:0,p:0};quiz.a.forEach(k=>sc[k]++);R().set('p.love',{[m]:{s:sc,at:Date.now()}});quiz=null;sfx.win();confetti(70);return render()}
  const [A,B]=Q[i];el.innerHTML=`<p class="cr-intro center">${AR(i+1)} من ${AR(Q.length)} · أنهي واحدة تفرّحك أكتر؟</p><div class="cr-bar"><i style="width:${i/Q.length*100}%"></i></div>
   <div class="cr-pick">${[A,B].map(([k,t])=>`<button type="button" data-lk="${k}">${esc(g(t,m))}</button>`).join('<span>ولا</span>')}</div>`;
  el.querySelectorAll('[data-lk]').forEach(b=>b.onclick=()=>{quiz.a.push(b.dataset.lk);sfx.pop();love(el)});return}
 const top=r=>Object.entries(r.s).sort((a,b)=>b[1]-a[1]);
 const res=(r,i)=>{const T=top(r),mx=T[0][1];return`<div class="card cr-ll"><b>${i===m?'لغتك':esc(nm(i))}</b>${T.map(([k,v])=>`<div class="cr-lr ${v===mx?'top':''}"><span>${LL[k][0]} ${LL[k][1]}</span><i><em style="width:${v/6*100}%"></em></i></div>`).join('')}
   ${i===o?`<p class="cr-tip">علشان ${esc(nm(o))} ${g('{يحس|تحس}',o)} بحبك: ${esc(g(LL[T[0][0]][2],m))}</p>`:''}</div>`};
 el.innerHTML=`<p class="cr-intro">كل واحد بيحس بالحب بطريقة. ١٥ اختيار سريع يعرّفكم إزاي كل واحد فيكم يحب يتدلع، فمتتعبوش في حاجة التاني مش واخد باله منها.</p>
  ${or?res(or,o):`<div class="card center"><p style="margin:0">${esc(nm(o))} لسه ${g('{معملوش|معملتوش}',o)}</p></div>`}
  ${mr?res(mr,m):''}
  <button type="button" class="btn ${mr?'ghost':''}" id="lgo" style="width:100%;margin-top:10px">${mr?'اعمله تاني':'ابدأ (دقيقة واحدة)'}</button>`;
 $('#lgo').onclick=()=>{quiz={a:[]};sfx.tap();love(el)}}

function seg(k,opts,cur){return`<div class="cr-seg">${opts.map(([v,l])=>`<button type="button" class="${+v===+cur?'on':''}" data-sg="${k}" data-v="${v}">${esc(l)}</button>`).join('')}</div>`}

/* ---------- wiring ---------- */
document.addEventListener('click',e=>{const c=e.target.closest('[data-cr]');if(c){open(c.dataset.cr);return}
 const t=e.target.closest('#careb [data-ct]');if(t){tab=t.dataset.ct;LS.set('care.tab',tab);quiz=null;sfx.tap();render();return}
 const s=e.target.closest('#careb [data-sg]');if(s){sub[s.dataset.sg]=+s.dataset.v;sfx.tap();render()}});
function onRoom(r){const on=()=>$('#care')&&$('#care').classList.contains('on'),busy=()=>{const a=document.activeElement;return a&&$('#care').contains(a)&&/INPUT|TEXTAREA/.test(a.tagName)};
 const editing=()=>tab==='facts'&&sub.facts===me()||tab==='peace'&&['pf','pw','pn'].some(i=>$('#'+i)&&$('#'+i).value)||tab==='fri'&&$('[data-fq]');
 const re=sc=>()=>{if(on()&&!busy()&&!quiz&&!editing())render();if((sc==='p.peace'||sc==='p.fri')&&$('#home').classList.contains('on'))Us.renderHome()};
 return ['p.wish','p.facts','p.fri','p.peace','p.love'].map(sc=>r.watch(sc,re(sc)))}
if(window.Us){const prev=Us.extraRoom;Us.extraRoom=r=>prev(r).concat(onRoom(r))}
window.Care={card,open,render,friDue,peaceWaiting};
})();
