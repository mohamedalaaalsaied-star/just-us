/* shell.js — the «ليل أنيق» layout (window.Shell): four fixed tabs at the bottom (الرئيسية، الألعاب،
   قصتنا، أنا), a games screen sorted into sections, and the home screen's top: the «مع بعض من»
   counter with the next meeting, and «حاسس بإيه؟» with a «كلّمني» button.

   Shared, durable room state:
     p.mood  <seat>: {e, k, at}      e = emoji, k = feeling id (each seat writes only its own)
     p.meet  next: {d, t, by, at}    the next time you meet, either may set it
   Events: app/callme (someone pressed «كلّمني»), app/callok (the other one answered «هكلمك حالاً»). */
(function(){
const {$,esc,LS,sfx,go,toast,modal,closeModal,heart}=UI;
const AR=n=>Number(n).toLocaleString('ar-EG');
const R=()=>Game.room;
const me=()=>Us.me(),ot=()=>Us.ot(),nm=i=>Us.nm(i),g=(s,i)=>Us.g(s,i),male=i=>Us.male(i);
const st=sc=>{const r=R();return r?r.get(sc):{}};
const DAY=864e5;
const days=n=>n===1?'يوم':n===2?'يومين':n<=10?'أيام':'يوم';
const ICON={
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M3.5 10.5 12 4l8.5 6.5V20h-5.5v-5.5h-6V20H3.5z"/></svg>',
 games:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7" width="19" height="11.5" rx="5"/><path d="M7.5 11v4M5.5 13h4M15.5 12.2h.01M17.8 14.2h.01"/></svg>',
 story:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 5a2 2 0 012-2h13v16h-13a2 2 0 00-2 2z"/><path d="M4.5 19V5M9 8h6"/></svg>',
 me:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-3.8 3.9-5.8 7.5-5.8s6.5 2 7.5 5.8"/></svg>',
 phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg>',
 mail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>',
 cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
 music:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 36V10l22-4v26"/><circle cx="12" cy="36" r="6"/><circle cx="34" cy="32" r="6"/></svg>'
};

/* ---------------- bottom tabs ---------------- */
const TABS=[['home','الرئيسية'],['gamesv','الألعاب'],['story','قصتنا'],['settings','أنا']];
const TABIC={home:ICON.home,gamesv:ICON.games,story:ICON.story,settings:ICON.me};
function nav(){const n=$('#nav');if(!n)return;
 n.innerHTML=TABS.map(([k,t])=>`<button type="button" data-nv="${k}"><span class="ni">${TABIC[k]}</span><span class="nt">${t}</span></button>`).join('');
 if(nav.wired)return mark();nav.wired=1;
 document.addEventListener('click',e=>{const b=e.target.closest('#nav [data-nv]');if(!b)return;e.stopPropagation();e.preventDefault();const v=b.dataset.nv;if(document.body.dataset.scr===v)return;sfx.tap();
  if(v==='story')return Us.openTile('story');if(v==='settings')return $('#setBtn').click();if(v==='gamesv'){renderGames();return go('gamesv')}go('home')},true);
 mark()}
function mark(){const s=document.body.dataset.scr;const n=$('#nav');if(!n)return;
 n.querySelectorAll('[data-nv]').forEach(b=>{const on=b.dataset.nv===s;b.classList.toggle('on',on);b.setAttribute('aria-current',on?'page':'false')});
 document.body.classList.toggle('tabbed',TABS.some(t=>t[0]===s))}

/* ---------------- games screen ---------------- */
const CATS=[['all','الكل'],['ask','أسئلة'],['dare','تحديات'],['mem','ذكريات'],['live','سوا لايف']];
const CAT={talk:'ask',know:'ask',wyr:'ask',topics:'ask',quiz:'ask',wheel:'dare',speed:'dare',emoji:'dare',lie:'dare',sent:'dare',draw:'dare',ladder:'dare',memory:'mem',treasure:'mem',song:'mem',date:'mem',watch:'live',lock:'live'};
const catOf=gm=>CAT[gm.id]||(gm.custom||/^q_/.test(gm.id)?'ask':'dare');
let cat=LS.get('gcat','all');
function tile(gm,i){const nw=Game.isNew(gm),live=R()&&R().get('app').game===gm.id;
 return`<button type="button" class="gs rise" style="--i:${Math.min(i,10)};--c1:${gm.colors?.[0]||'#e9a7ad'};--c2:${gm.colors?.[1]||gm.colors?.[0]||'#8f4a5c'}" data-g="${esc(gm.id)}">${nw?'<i class="gs-new">جديدة</i>':''}${live?'<i class="gs-new live">شغالة</i>':''}<span class="gs-ic">${gm.icon||heart('#fff')}</span><b>${esc(gm.title)}</b><small>${esc(Game.meta(gm))}</small></button>`}
function renderGames(){const el=$('#gamesb');if(!el)return;const L=Game.visible();if(!L.length){el.innerHTML='';return}
 const pool=L.filter(x=>x.id!=='talk'&&!x.custom);const day=Game.dayPick(pool.length?pool:L);
 const shown=(cat==='all'?L:L.filter(x=>catOf(x)===cat));
 const listen=cat==='all'||cat==='live';
 el.innerHTML=`<div class="cats" role="tablist">${CATS.map(([k,t])=>{const n=k==='all'?L.length:L.filter(x=>catOf(x)===k).length;return n||k==='live'?`<button type="button" role="tab" aria-selected="${k===cat}" class="${k===cat?'on':''}" data-cat="${k}">${t}</button>`:''}).join('')}</div>
  ${cat==='all'?`<button type="button" class="gfeat rise" data-g="${esc(day.id)}"><span class="gf-l">لعبة النهارده</span><span class="gs-ic">${day.icon||heart('#fff')}</span><b>${esc(day.title)}</b><small>${esc(day.desc||'')}</small><span class="gf-go">يلا نلعب</span></button>`:''}
  <div class="gsg">${listen?`<button type="button" class="gs rise" data-music="1" style="--c1:#d6336c;--c2:#5f3dc4"><span class="gs-ic">${ICON.music}</span><b>نسمع سوا</b><small>أغنية عندكم انتو الاتنين</small></button>`:''}${shown.map(tile).join('')}</div>
  <button type="button" class="solo-l2" id="gsolo">📱 جنب بعض؟ العبوا من موبايل واحد</button>`}
function wireGames(){const el=$('#gamesb');if(!el)return;
 el.addEventListener('click',e=>{const c=e.target.closest('[data-cat]');if(c){cat=c.dataset.cat;LS.set('gcat',cat);sfx.tap();renderGames();return}
  if(e.target.closest('[data-music]')){window.Music&&Music.open();return}
  if(e.target.closest('#gsolo')){sfx.tap();Game.solo();return}
  const b=e.target.closest('[data-g]');if(!b||!R())return;sfx.pop();R().set('app',{game:b.dataset.g})})}

const STARS=(()=>{let h='',x=7;const r=()=>(x=(x*9301+49297)%233280)/233280;for(let i=0;i<34;i++){const cx=(r()*360).toFixed(1),cy=(r()*120).toFixed(1),rr=(r()*1.3+.4).toFixed(2);h+=`<circle cx="${cx}" cy="${cy}" r="${rr}" style="animation-delay:${(r()*4).toFixed(2)}s"/>`}return h})();
/* fun layer: body classes from LS 'fun' {hero,tiles,font,deco,motion} (css/fun.css) */
const FUN_DEF={hero:'sky',tiles:'tint',font:'base',deco:'blobs',motion:'bouncy'};
function fun(set){const f=Object.assign({},FUN_DEF,LS.get('fun',{}),set||{});if(set)LS.set('fun',f);
 const b=document.body;[...b.classList].filter(c=>c.startsWith('fx-')).forEach(c=>b.classList.remove(c));
 Object.entries(f).forEach(([k,v])=>b.classList.add(`fx-${k}-${v}`));return f}
fun();
/* ---------------- home top: together since + next meeting ---------------- */
function meet(){const n=st('p.meet').next;if(!n||!n.d)return null;const t=new Date(Us.dkey()+'T00:00:00'),d=new Date(n.d+'T00:00:00');
 const k=Math.round((d-t)/DAY);return k<0?null:{...n,days:k}}
function since(){const d=Vault.doc,s=d&&d.couple.since;if(!s)return null;const t=new Date(Us.dkey()+'T00:00:00'),o=new Date(s+'T00:00:00');if(isNaN(o)||o>t)return null;return{n:Math.round((t-o)/DAY),d:o}}
function status(o){const r=R(),p=r&&r.presence(o),on=r&&r.online(o);
 if(!r)return['بنوصل...',''];
 if(on)return[p&&p.at&&p.at!=='home'&&window.Look&&Look.label(p.at)?`في ${Look.label(p.at)} دلوقتي`:'أونلاين دلوقتي','ok'];
 return[p&&p.t?`آخر ظهور ${Us.ago(p.t)}`:(male(o)?'لسه مدخلش':'لسه مدخلتش'),'']}
function top(){const m=me(),o=ot(),r=R(),s=since(),mt=meet(),sk=Us.streak(),on=r&&r.online(o),[stt,cls]=status(o);
 const av=i=>`<span class="tw-av" data-avs="${i}" style="--pc:var(--p${i})">${esc(nm(i).slice(0,1))}${r&&r.online(i)?'<i class="dot on"></i>':''}</span>`;
 const fd=s&&s.d.toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'});
 const md=st('p.mood'),mood=i=>{const x=md[i];return x&&x.at&&Us.dkey(new Date(x.at))===Us.dkey()?x.e:''};
 const big=i=>`<div class="tw-me"><span class="tw-av big" data-avs="${i}" style="--pc:var(--p${i})">${esc(nm(i).slice(0,1))}</span>${i===m?`<button type="button" class="tw-bub mine ${mood(i)?'':'empty'}" data-feelpick="1" aria-label="${g('حاس{س|ة} بإيه؟',m)}">${mood(i)?esc(mood(i)):'＋'}</button>`:mood(i)?`<button type="button" class="tw-bub" data-feelsee="1">${esc(mood(i))}</button>`:''}<small>${esc(nm(i))}</small></div>`;
 const scene=`<div class="tw-sky" aria-hidden="true"><svg class="tw-stars" viewBox="0 0 360 150" preserveAspectRatio="none">${STARS}</svg><span class="tw-moon"></span><div class="tw-duo">${big(o)}<span class="tw-hrt">${heart('currentColor')}</span>${big(m)}</div></div>`;
 return`<section class="card tw rise" style="--i:0">${scene}
  <div class="tw-h"><div class="tw-n"><small>${s?'مع بعض من':'Just Us'}</small><b>${s?`${AR(s.n)} <em>${days(s.n)}</em>`:esc(nm(m))+' و'+esc(nm(o))}</b>${s?`<small class="tw-d">من ${esc(fd)}</small>`:'<button type="button" class="tw-set" id="shSince">＋ حطّوا يوم ما بدأتوا</button>'}</div><div class="tw-avs">${av(o)}${av(m)}</div></div>
  <div class="tw-p"><div><b>${esc(nm(o))}</b><small class="${cls}">${esc(stt)}</small></div>
   <button type="button" class="tw-b main" id="shPing">${on?heart('currentColor'):ICON.phone}<span>${g(on?'{ناديله|نادي عليها}':'{ابعتله|ابعتلها}',o)}</span></button>
   <button type="button" class="tw-b" id="shNote">${ICON.mail}<span>رسالة</span></button></div>
  <div class="tw-pills"><button type="button" class="pillb ${mt&&mt.days<=3?'hot':''}" id="shMeet">${ICON.cal}<span>${mt?(mt.days===0?`النهارده ${esc(mt.t||'هنتقابل')} 🎉`:`فاضل <b>${mt.days===1?'يوم':AR(mt.days)}</b> ${mt.days===1?'':days(mt.days)} ${esc(mt.t?'على '+mt.t:'ونتقابل')}`):'هنتقابل امتى؟'}</span></button>
   <button type="button" class="pillb" data-to="story">🔥 <span>${sk.n?`<b>${AR(sk.n)}</b> ${days(sk.n)} ورا بعض`:'ابدأوا الستريك'}</span></button></div>
 </section>`}
function setSince(){sfx.tap();modal(`<h3 class="mt center">بقالكم مع بعض من امتى؟</h3><p class="mute center" style="margin:-4px 0 12px;font-size:14px">هيظهر عداد الأيام فوق في الرئيسية</p><input type="date" id="shsd" max="${Us.dkey()}">`,
 [{t:'حفظ',keep:true,f:async()=>{const v=$('#shsd').value;if(!v)return toast('اختار اليوم');try{await Vault.save(d=>{d.couple.since=v});closeModal();sfx.good();Us.renderHome&&Us.renderHome()}catch(e){toast('محصلش حفظ، جرّب تاني')}}},{t:'إلغاء',c:'ghost'}])}
function setMeet(){const r=R();if(!r)return;sfx.tap();const cur=meet();
 const IDEAS=['هنتقابل','خروجتنا','عيد ميلاد'+(male(ot())?'ه':'ها'),'سفرية','يوم مهم'];
 modal(`<h3 class="mt center">هنتقابل امتى؟</h3><p class="mute center" style="margin:-4px 0 12px;font-size:14px">العداد هيفضل قدامكم انتو الاتنين في الرئيسية</p>
  <div class="stack"><input type="date" id="shmd" value="${esc(cur?cur.d:'')}" min="${Us.dkey()}"><input id="shmt" maxlength="24" placeholder="هنعمل إيه؟ (اختياري)" value="${esc(cur&&cur.t||'')}">
  <div class="sh-ideas">${IDEAS.map(x=>`<button type="button" class="chip" data-i="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`,
  [{t:'حفظ',keep:true,f:()=>{const d=$('#shmd').value;if(!d)return toast('اختار اليوم');r.set('p.meet',{next:{d,t:$('#shmt').value.trim(),by:me(),at:Date.now()}});closeModal();sfx.good()}},
   ...(cur?[{t:'امسح الميعاد',c:'ghost',f:()=>r.set('p.meet',{next:null})}]:[]),{t:'إلغاء',c:'ghost'}]);
 const box=document.querySelector('#modal .sh-ideas');if(box)box.onclick=e=>{const b=e.target.closest('[data-i]');if(b){$('#shmt').value=b.dataset.i;sfx.tap()}}}

/* ---------------- how do you feel + call me ---------------- */
const FEEL=[['happy','😊','مبسوط','مبسوطة'],['miss','🥺','وحشتني','وحشتني'],['love','🥰','بحبك','بحبك'],['tired','😴','تعبان','تعبانة'],['bored','😑','زهقان','زهقانة'],['sad','😔','مضايق','مضايقة'],['busy','💼','مشغول','مشغولة'],['excited','🤩','متحمس','متحمسة']];
const feelLabel=(k,i)=>{const f=FEEL.find(x=>x[0]===k);return f?(male(i)?f[2]:f[3]):''};
const fresh=x=>x&&x.at&&Us.dkey(new Date(x.at))===Us.dkey();
const wants=(o,m)=>`${esc(nm(o))} ${male(o)?'عايزك':'عايزاك'} ${male(m)?'تكلّم':'تكلّمي'}${male(o)?'ه':'ها'}`;
const callFresh=x=>x&&x.k==='call'&&Date.now()-x.at<3*3600e3;
function feel(){const m=me(),o=ot(),their=st('p.mood')[o];
 if(!callFresh(their))return'';
 return`<section class="card fl rise" style="--i:2"><div class="fl-call" style="margin:0"><span>${ICON.phone}</span><div><b>${wants(o,m)}</b><small>${esc(Us.ago(their.at))}</small></div><button type="button" class="btn sm" id="shCallOk">هكلّمك حالاً</button></div></section>`}
/* the feelings popup, opened from the bubble over your character */
function pickFeel(){const m=me(),mine=st('p.mood')[m];sfx.tap();
 modal(`<h3 class="mt center">${g('حاس{س|ة} بإيه دلوقتي؟',m)}</h3><p class="mute center" style="margin:-4px 0 12px;font-size:14px">بيظهر فوق صورتك عندكم انتو الاتنين</p>
  <div class="fl-l fl-pop">${FEEL.map(f=>`<button type="button" class="${fresh(mine)&&mine.k===f[0]?'on':''}" data-feel="${f[0]}"><span>${f[1]}</span>${male(m)?f[2]:f[3]}</button>`).join('')}
  <button type="button" class="call ${callFresh(mine)?'on':''}" data-feel="call">${ICON.phone}كلّمني</button></div>`,[{t:'قفل',c:'ghost'}])
 $('#modal').querySelectorAll('[data-feel]').forEach(b=>b.onclick=()=>{closeModal();setFeel(b.dataset.feel)})}
function setFeel(k){const r=R();if(!r)return;const m=me(),o=ot();
 if(k==='call'){r.set('p.mood',{[m]:{e:'📞',k:'call',at:Date.now()}});sfx.ping();
  if(r.online(o)){r.emit('app','callme',{});toast(`وصل${male(o)?'ه':'ها'} إنك عايز${male(m)?'':'ة'} ${male(m)?'تكلّم':'تكلّمي'}${male(o)?'ه':'ها'} 📞`)}
  else{toast(g('هيوصل{ه|ها} أول ما {يفتح|تفتح}',o));open('https://wa.me/?text='+encodeURIComponent((male(o)?'كلّمني':'كلّميني')+' 📞❤'),'_blank','noopener')}
  return}
 const f=FEEL.find(x=>x[0]===k);if(!f)return;r.set('p.mood',{[m]:{e:f[1],k,at:Date.now()}});sfx.pop()}
function onCall(d,mm){if(mm.mine)return;const o=mm.from;sfx.ping();try{navigator.vibrate&&navigator.vibrate([200,100,200,100,300])}catch(e){}
 modal(`<div class="sh-callm"><div class="ring">${ICON.phone}</div><h3>${wants(o,me())}<br>دلوقتي</h3></div>`,
  [{t:'هكلّمك حالاً',f:()=>{R()&&R().emit('app','callok',{})}},{t:'بعد شوية',c:'ghost'}])}
function onCallOk(d,mm){if(mm.mine)return;sfx.good();toast(`${nm(mm.from)} ${g('{هيكلمك|هتكلمك}',mm.from)} حالاً 📞`)}

/* ---------------- home games strip ---------------- */
function homeGames(){const L=Game.visible();if(!L.length)return'';const pool=L.filter(x=>x.id!=='talk'&&!x.custom);const day=Game.dayPick(pool.length?pool:L);
 const rest=L.filter(x=>x!==day).slice(0,3);
 return`<div class="sec-row"><h3>نلعب إيه؟</h3><button type="button" class="linkb" id="shAll">كل الألعاب</button></div>
  <div class="gsg home">${[day,...rest].map(tile).join('')}</div>`}

function wireHome(){const el=$('#homex');if(!el)return;
 el.addEventListener('click',e=>{const t=e.target;
  if(t.closest('#shPing')){Us.ping?Us.ping():pingFallback();return}
  if(t.closest('#shNote')){window.Notes&&Notes.compose();return}
  if(t.closest('#shMeet')){setMeet();return}
  if(t.closest('#shSince')){setSince();return}
  {const a=t.closest('.tw-av');if(a&&+a.dataset.avs===me()&&window.Look){Look.pickAvatar();return}}
  if(t.closest('#shAll')){sfx.tap();renderGames();go('gamesv');return}
  if(t.closest('#shCallOk')){const r=R();if(r){r.emit('app','callok',{});r.set('p.mood',{[me()]:{e:'📞',k:'happy',at:Date.now()}})}sfx.good();return}
  if(t.closest('[data-feelpick]')){pickFeel();return}
  if(t.closest('[data-feelsee]')){const o=ot(),x=st('p.mood')[o];if(x)toast(`${nm(o)}: ${x.e} ${x.k?feelLabel(x.k,o):''}`);return}
  const f=t.closest('[data-feel]');if(f){setFeel(f.dataset.feel);if(f.closest('#modal'))closeModal();return}
  const b=t.closest('.gsg [data-g]');if(b&&R()){sfx.pop();R().set('app',{game:b.dataset.g})}})}
function pingFallback(){const r=R();if(!r)return;const o=ot();if(r.online(o)){r.emit('app','ping',{});sfx.ping();toast(g('بعتنا{له|لها} ❤',o))}else open('https://wa.me/?text='+encodeURIComponent(g('{تعالى|تعالي} نلعب سوا ❤ ',o)+location.origin+location.pathname),'_blank','noopener')}

/* ---------------- wiring ---------------- */
function onRoom(r){return[r.watch('p.meet',()=>Us.renderHome&&$('#home').classList.contains('on')&&Us.renderHome()),
 r.on('app','callme',onCall),r.on('app','callok',onCallOk),
 r.watch('app',(s,keys)=>{if(keys.includes('game')&&$('#gamesv').classList.contains('on'))renderGames()}),
 r.onPresence(()=>{if($('#gamesv').classList.contains('on'))renderGames()})]}
function boot(){nav();wireGames();wireHome();
 new MutationObserver(mark).observe(document.body,{attributes:true,attributeFilter:['data-scr']});
 const prev=Us.extraRoom;Us.extraRoom=r=>prev(r).concat(onRoom(r))}

window.Shell={fun,pickFeel,top,feel,homeGames,renderGames,setMeet,meet,FEEL};
boot();
})();
