/* dates.js — «مناسباتنا» (window.Dates): each player enters their own birthday and the dates that matter,
   and the home screen reminds you before each one.

   Stored in the couple's encrypted doc (Vault), in the same list the dashboard edits:
     d.dates[]: {id, t, d, e, y, by, kind, who, rem}
       t title, d 'YYYY-MM-DD', e emoji, y repeats every year (default true)
       by   seat that added it
       kind 'bd' (birthday of seat `who`) | 'us' (ours) | 'fam' (family/friends) | 'day' (exam, interview...)
       rem  days before to remind, e.g. [7,1,0] (default [7,1,0])
   d.couple.since («عيد حبنا») is included too.
   A birthday's early reminders show only on the OTHER phone, so the surprise stays a surprise.
   «ضيفها لتقويم الموبايل» downloads an .ics file: the phone's calendar then alerts even with the app closed. */
(function(){
const {$,esc,LS,sfx,toast,modal,closeModal}=UI;
const AR=n=>Number(n).toLocaleString('ar-EG');
const DAY=864e5;
const D=()=>window.Vault&&Vault.doc;
const me=()=>Us.me(),ot=()=>Us.ot(),nm=i=>Us.nm(i),g=(s,i)=>Us.g(s,i),male=i=>Us.male(i);
const nid=()=>Net.uid(8);
const days=n=>n===1?'يوم':n===2?'يومين':n<=10?'أيام':'يوم';
const KINDS=[['bd',ic('cake'),'عيد ميلاد'],['us',ic('heart'),'مناسبة لينا'],['fam',ic('users'),'حد من أهلنا وصحابنا'],['day',ic('push-pin'),'يوم مهم (امتحان، مقابلة...)']];
const REMS=[[7,'قبلها بأسبوع'],[3,'قبلها بـ٣ أيام'],[1,'قبلها بيوم'],[0,'يومها']];
const IDEAS={
 bd:['جواب بخط إيدك أو رسالة مستخبية تتفتح بالليل الساعة ١٢','حاجة كان نفس{ه|ها} فيها وقالها من غير ما ياخد باله','تورتة صغيرة باسم{ه|ها} ولو من بعيد: اطلبهاله أونلاين','فيديو فيه رسايل من صحابه وأهله','أول مكالمة الساعة ١٢ بالظبط'],
 us:['اكتبوا سوا أحلى ٣ لحظات من السنة دي','رجّعوا أول مكان اتقابلتوا فيه، أو اتفرجوا على صوركم القديمة','هدية صغيرة فيها ذكرى بينكم','العبوا «مين يعرف التاني أكتر؟» على حكايتكم'],
 fam:['كلّم{ه|ها} الصبح بدري قبل الكل','ابعت هدية صغيرة أو ورد','افكر{ه|ها} يتصل يبارك'],
 day:['ابعت{له|لها} رسالة تشجيع الصبح','اسأل{ه|ها} عملت إيه بعدها','حضّر{له|لها} مفاجأة صغيرة تفرحه بعد ما يخلص']};

function since(){const d=D();return d&&d.couple.since}
/* every date with its next occurrence */
function all(){const d=D();if(!d)return[];const t=new Date(Us.dkey()+'T00:00:00'),out=[];
 const push=(x,src)=>{const o=x.d&&new Date(x.d+'T00:00:00');if(!o||isNaN(o))return;const yearly=x.y!==false;let n=new Date(o);
  if(yearly){n.setFullYear(t.getFullYear());if(n<t)n.setFullYear(t.getFullYear()+1)}if(n<t)return;
  out.push(Object.assign({},x,{src,next:n,days:Math.round((n-t)/DAY),years:yearly?n.getFullYear()-o.getFullYear():0,rem:x.rem||[7,1,0]}))};
 if(since())push({id:'since',t:'عيد حبنا',d:since(),e:'💞',kind:'us',rem:[7,1,0]},'since');
 (d.dates||[]).forEach(x=>push(x,'list'));
 return out.sort((a,b)=>a.days-b.days)}
function title(x){return x.kind==='bd'&&x.who!=null?'عيد ميلاد '+nm(x.who):x.t}
function myBday(){const d=D();return d&&(d.dates||[]).find(x=>x.kind==='bd'&&x.who===me())}

/* which reminder is due today for this phone (the closest one) */
function due(){const m=me();
 for(const x of all()){if(x.days>7)break;
  const R=x.rem.concat(0).filter(r=>r>=x.days);if(!R.length)continue;x.stage=Math.min(...R);
  if(x.days>0&&x.kind==='bd'&&x.who===m)continue; /* surprise: the birthday person sees it only on the day */
  if(LS.get(skey(x)))continue;
  return x}
 return null}

const skey=x=>'dt.x.'+x.id+'.'+x.next.getFullYear()+'.'+x.stage;
function remCard(){const x=due();if(!x)return'';const o=ot(),T=esc(title(x)),hasW=(x.kind==='bd'||x.kind==='day')&&x.who!=null,bdOther=x.kind==='bd'&&x.who===o,bdMe=hasW&&x.who===me(),dayMe=x.kind==='day'&&bdMe;
 let h,s;
 if(x.days===0){h=dayMe?`بالتوفيق النهارده في ${T} 🤍`:bdMe?`كل سنة وانت{|ي} طيب{|ة} يا ${esc(nm(me()))} 🎂`:`النهارده ${T}`;
  s=dayMe?g('{حبيبتك|حبيبك} عارف{ة|} و{بتدعيلك|بيدعيلك}',me()):bdMe?g('{حبيبتك|حبيبك} فاكر{ة|} أكيد ❤',me()):bdOther?g('{ابعتله|ابعتلها} أول رسالة النهارده',o):x.kind==='day'?g('{ابعتله|ابعتلها} كلمة حلوة {تشجعه|تشجعها}',o):(x.years>0&&x.src==='since'?`${AR(x.years)} ${x.years===1?'سنة':x.years===2?'سنتين':x.years<=10?'سنين':'سنة'} مع بعض`:'متنسوش تحتفلوا')}
 else{h=`فاضل ${x.days===1?'يوم':x.days===2?'يومين':AR(x.days)+' '+days(x.days)} على ${T}`;
  s=bdOther?g('ده بيظهرلك انت{|ي} بس، علشان المفاجأة 🤫',me()):x.kind==='day'?'ادعوا لبعض وافتكروا تسألوا':'جهزتوا حاجة؟'}
 return`<section class="card dtr rise ${x.days===0?'today':''}" style="--i:2" data-dt="${esc(x.id)}">
  <div class="dtr-h"><span class="dtr-e">${esc(x.e||'🎉')}</span><div><b>${g(h,me())}</b><small>${s}</small></div></div>
  <div class="dtr-b">${x.days===0&&!bdMe&&window.Notes?`<button type="button" class="btn sm" data-dta="note">${ic('envelope-simple')} رسالة</button>`:''}
   ${!bdMe?`<button type="button" class="btn ${x.days===0?'ghost':''} sm" data-dta="ideas">أفكار</button>`:''}
   <button type="button" class="btn ghost sm" data-dta="ok">${x.days===0?'تمام':'افتكرت ✓'}</button></div></section>`}

/* small strip of the next ones, always on home */
function card(){const d=D();if(!d)return'';const L=all().slice(0,3),mine=myBday();
 const ask=!mine?`<button type="button" class="dts-ask" data-dta="mybd">${ic('cake')} ${g('عيد ميلادك امتى؟ {ضيفه|ضيفيه} علشان {حبيبتك|حبيبك} يفتكر{ه|ه}',me())}</button>`:'';
 return`<section class="card dts rise" style="--i:3"><div class="dts-h"><b>مناسباتنا</b><button type="button" class="lnk" data-dta="all">${L.length?'الكل':'＋ ضيف'}</button></div>
  ${L.length?`<div class="dts-l">${L.map(x=>`<div class="dts-i ${x.days<=7?'near':''}"><span>${esc(x.e||'🎉')}</span><div><b>${esc(title(x))}</b><small>${x.days===0?'النهارده':x.days===1?'بكرة':'بعد '+(x.days===2?'يومين':AR(x.days)+' '+days(x.days))}</small></div></div>`).join('')}</div>`:'<p class="mute" style="margin:4px 0 0;font-size:14px">ضيفوا أعياد الميلاد والأيام المهمة، وهنفكركم قبلها.</p>'}
  ${ask}</section>`}

function fdate(s){return new Date(s+'T12:00:00').toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'})}
function list(){const d=D();if(!d)return;const L=all(),ids=new Set(L.map(x=>x.id)),past=(d.dates||[]).filter(x=>!ids.has(x.id));
 const row=x=>`<div class="dtl-i"><span>${esc(x.e||'🎉')}</span><div><b>${esc(title(x))}</b><small>${esc(fdate(x.d))}${x.y!==false?' · كل سنة':''}${x.next!=null?' · '+(x.days===0?'النهارده':'بعد '+AR(x.days)+' '+days(x.days)):''}</small></div>${x.id!=='since'?`<button type="button" class="ic" data-ed="${esc(x.id)}" aria-label="تعديل">${ic('pencil-simple')}</button>`:''}</div>`;
 modal(`<h3 class="mt center">مناسباتنا</h3><div class="dtl">${L.map(row).join('')+past.map(row).join('')||'<p class="mute center">مفيش لسه</p>'}</div>
  <button type="button" class="btn ghost" id="dtics" style="margin-top:10px;width:100%">${ic('calendar-plus')} ضيفها لتقويم الموبايل</button>
  <p class="mute center" style="font-size:12.5px;margin:6px 0 0">علشان الموبايل نفسه يفكرك حتى لو اللعبة مقفولة</p>`,
  [{t:'＋ مناسبة جديدة',keep:true,f:()=>form({})},{t:'قفل',c:'ghost'}]);
 const m=$('#modal');m.querySelector('.dtl').onclick=e=>{const b=e.target.closest('[data-ed]');if(b)form((D().dates||[]).find(x=>x.id===b.dataset.ed)||{})};
 $('#dtics').onclick=ics}

function form(x){const isBd=x.kind==='bd'||x.mybd;sfx.tap();
 const k=x.kind||(x.mybd?'bd':'us'),rem=x.rem||[7,1,0];
 modal(`<h3 class="mt center">${x.id?'تعديل':'مناسبة جديدة'}</h3><div class="stack">
  <div class="dtf-k">${KINDS.map(([v,e,l])=>`<button type="button" class="chip ${v===k?'on':''}" data-k="${v}">${e} ${l}</button>`).join('')}</div>
  <div class="dtf-who" ${k==='bd'||k==='day'?'':'hidden'}>${[me(),ot()].map(i=>`<button type="button" class="chip ${(x.who!=null?x.who:me())===i?'on':''}" data-w="${i}">${i===me()?'ليا أنا':'ل'+esc(nm(i))}</button>`).join('')}</div>
  <input id="dtt" maxlength="30" placeholder="اسم المناسبة" value="${esc(x.t||'')}" ${k==='bd'?'hidden':''}>
  <div class="row nw"><input id="dte" maxlength="4" value="${esc(x.e||'🎂')}" style="width:64px;text-align:center;font-size:22px"><input id="dtd" type="date" value="${esc(x.d||'')}"></div>
  <label class="ck"><input type="checkbox" id="dty" ${x.y!==false?'checked':''}> بتتكرر كل سنة</label>
  <div class="lbl">فكّرنا</div><div class="dtf-r">${REMS.map(([v,l])=>`<button type="button" class="chip ${rem.includes(v)?'on':''}" data-r="${v}">${l}</button>`).join('')}</div></div>`,
  [{t:'حفظ',keep:true,f:save},...(x.id?[{t:'امسح',c:'ghost',keep:true,f:async()=>{try{await Vault.save(z=>{z.dates=(z.dates||[]).filter(q=>q.id!==x.id)});closeModal();toast('اتمسحت')}catch(e){toast('محصلش، جرّب تاني')}}}]:[]),{t:'إلغاء',c:'ghost'}]);
 const m=$('#modal');let kind=k,who=x.who!=null?x.who:me();
 const E={bd:'🎂',us:'💞',fam:'🎁',day:'📌'};
 m.onclick=e=>{const b=e.target.closest('[data-k],[data-w],[data-r]');if(!b)return;sfx.tap();
  if(b.dataset.k){kind=b.dataset.k;m.querySelectorAll('[data-k]').forEach(c=>c.classList.toggle('on',c===b));m.querySelector('.dtf-who').hidden=kind!=='bd'&&kind!=='day';$('#dtt').hidden=kind==='bd';
   if(!x.id){$('#dte').value=E[kind];$('#dty').checked=kind!=='day'}}
  else if(b.dataset.w){who=+b.dataset.w;m.querySelectorAll('[data-w]').forEach(c=>c.classList.toggle('on',c===b))}
  else b.classList.toggle('on')};
 async function save(){const d=$('#dtd').value,t=kind==='bd'?'عيد ميلاد '+nm(who):$('#dtt').value.trim();
  if(!d)return toast('اختار التاريخ');if(!t)return toast('اكتب اسم المناسبة');
  const o={id:x.id||nid(),t,d,e:$('#dte').value.trim()||E[kind],y:$('#dty').checked,by:x.by!=null?x.by:me(),kind,rem:[...m.querySelectorAll('[data-r].on')].map(c=>+c.dataset.r)};
  if(kind==='bd'||kind==='day')o.who=who;
  try{await Vault.save(z=>{z.dates=z.dates||[];const i=z.dates.findIndex(q=>q.id===o.id);i<0?z.dates.push(o):z.dates[i]=o});closeModal();sfx.good();toast('اتحفظت ❤')}catch(e){toast('محصلش حفظ، جرّب تاني')}}}

function ideas(x){const k=x.kind||'us',o=ot();sfx.tap();
 modal(`<h3 class="mt center">${esc(x.e||'🎉')} أفكار ل${esc(title(x))}</h3><div class="dti">${(IDEAS[k]||IDEAS.us).map(t=>`<div>${esc(g(t,o))}</div>`).join('')}</div>`,[{t:'تمام',c:'ghost'}])}

/* calendar file: yearly all-day events with alarms the phone handles itself */
function ics(){const L=all();if(!L.length)return toast('ضيفوا مناسبة الأول');
 const p=n=>String(n).padStart(2,'0'),dd=s=>s.replace(/-/g,''),now=new Date(),st=`${now.getUTCFullYear()}${p(now.getUTCMonth()+1)}${p(now.getUTCDate())}T000000Z`;
 const esc2=s=>String(s).replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,' ');
 const ev=L.map(x=>{const first=x.y!==false?x.d:Us.dkey(x.next),n2=new Date(first+'T12:00:00');n2.setDate(n2.getDate()+1);
  const end=`${n2.getFullYear()}${p(n2.getMonth()+1)}${p(n2.getDate())}`;
  const al=(x.rem||[7,1,0]).map(r=>`BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${esc2(title(x))}\r\nTRIGGER:${r===0?'PT9H':`-P${r-1>0?r-1+'D':''}T15H`}\r\nEND:VALARM`).join('\r\n');
  return`BEGIN:VEVENT\r\nUID:${x.id}@justus\r\nDTSTAMP:${st}\r\nDTSTART;VALUE=DATE:${dd(first)}\r\nDTEND;VALUE=DATE:${end}\r\nSUMMARY:${esc2((x.e||'')+' '+title(x))}\r\n${x.y!==false?'RRULE:FREQ=YEARLY\r\n':''}${al}\r\nEND:VEVENT`}).join('\r\n');
 const txt=`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Just Us//AR\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:Just Us\r\n${ev}\r\nEND:VCALENDAR\r\n`;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/calendar'}));a.download='just-us.ics';document.body.appendChild(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);sfx.good();toast('افتح الملف وضيفه للتقويم')}

document.addEventListener('click',e=>{const b=e.target.closest('[data-dta]');if(!b)return;const a=b.dataset.dta,c=b.closest('[data-dt]'),x=c&&(()=>{const d=due();return d&&d.id===c.dataset.dt?d:all().find(q=>q.id===c.dataset.dt)})();
 if(a==='all')return list();
 if(a==='mybd')return form({mybd:1,kind:'bd',who:me()});
 if(!x)return;
 if(a==='ideas')return ideas(x);
 if(a==='note')return Notes.compose();
 if(a==='ok'){LS.set(skey(x),1);sfx.tap();if(x.days===0&&!(x.kind==='bd'&&x.who===me()))UI.fly&&UI.fly(x.e||'🎉');Us.renderHome()}});

window.Dates={all,card,remCard,list,form,ics,due};
})();
