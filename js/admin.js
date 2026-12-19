/* admin.js — login, "who's on this phone", home extras (days together, next date, note of
   the day, memories, album), and the dashboard (لوحة التحكم) that edits the couple's
   encrypted data in vault.js. Exposes window.Admin. */
(function(){
const {$,esc,LS,sfx,go,toast,modal,closeModal,heart,confetti,shrink}=UI;
const AR=n=>Number(n).toLocaleString('ar-EG');
const DAY=864e5;
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const pdate=s=>{if(!s)return null;const d=new Date(s+'T00:00:00');return isNaN(d)?null:d};
const fdate=(s,o={day:'numeric',month:'long',year:'numeric'})=>{const d=pdate(s);return d?d.toLocaleDateString('ar-EG',o):''};
const D=()=>Vault.doc;
const meSeat=()=>LS.get('vseat',null);
const nm=i=>(D()&&D().couple.names[i])||(i?'التانية':'الأول');
const g=(str,i)=>String(str).replace(/\{([^|{}]*)\|([^{}]*)\}/g,(_,a,b)=>((D()&&D().couple.sex[i])||'m')==='m'?a:b);
const nid=()=>Net.uid(8);
const download=(name,text)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
const pickFile=(accept,multiple)=>new Promise(r=>{const i=document.createElement('input');i.type='file';i.accept=accept;i.multiple=!!multiple;i.onchange=()=>r([...i.files]);i.click()});
const busy=(btn,t)=>{if(!btn)return()=>{};const o=btn.innerHTML;btn.disabled=true;btn.innerHTML=`<span class="spin"></span>${t||''}`;return()=>{btn.disabled=false;btn.innerHTML=o}};
const ICON={
 lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5V7.5a4 4 0 018 0v3"/></svg>',
 edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
 del:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
 book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5M9 8h6"/></svg>'
};

/* ================= login ================= */
let lockVid=null;
async function boot(){
 wireAuth();wireHome();wireViewer();
 Game.hooks.content=mergeContent;
 Game.hooks.hidden=id=>!!(D()&&(D().hidden||[]).includes(id));
 Game.hooks.sort=L=>{const o=(D()&&D().order)||[];if(!o.length)return L;const ix=g=>{const i=o.indexOf(g.id);return i<0?999+L.indexOf(g):i};return L.slice().sort((a,b)=>ix(a)-ix(b))};
 Game.hooks.home=()=>Us.renderHome();
 Game.hooks.room=r=>Us.onRoom(r);
 Game.hooks.opened=id=>Us.onGameOpen(id);
 Vault.onChange(onDoc);
 try{const r=await fetch('lock.json',{cache:'no-cache'});if(r.ok){const j=await r.json();lockVid=j&&j.vid||null}}catch(e){}
 $('#anew').hidden=!!lockVid;
 if(Vault.hasSession()){
  try{await Vault.restore();return afterLogin()}catch(e){console.warn(e)}
 }
 go('auth');
}
function eyes(root){root.querySelectorAll('.pw .eye').forEach(b=>{b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';b.onclick=()=>{const i=b.previousElementSibling;i.type=i.type==='password'?'text':'password';b.classList.toggle('on',i.type==='text')}})}
function wireAuth(){
 eyes(document);seatsBeforeLogin();
 $('#authf').onsubmit=async e=>{e.preventDefault();const pw=$('#apw').value;const msg=$('#amsg');
  if(!pw){msg.textContent='اكتب الباسورد';$('#authf').classList.add('shake');setTimeout(()=>$('#authf').classList.remove('shake'),500);return}
  const done=busy($('#alogin'),' بنفتح...');msg.textContent='';
  try{await Vault.login(pw,lockVid);done();$('#apw').value='';sfx.good();if(chosen!=null&&LS.get('vseat',null)==null)LS.set('vseat',chosen);afterLogin()}
  catch(err){done();sfx.bad();$('#authf').classList.add('shake');setTimeout(()=>$('#authf').classList.remove('shake'),500);
   msg.textContent=err.message==='bad'?'الباسورد غلط':err.message==='nodoc'?'الباسورد صح بس البيانات مش لاقيينها. استرجعها من نسخة احتياطية.':'مش قادرين نوصل للنت، جرّب تاني'}};
 $('#anew').onclick=()=>{sfx.tap();go('newv')};
 $('#newv').querySelectorAll('.sx').forEach(sg=>sg.onclick=e=>{const b=e.target.closest('button');if(!b)return;sfx.tap();sg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))});
 $('#newf').onsubmit=async e=>{e.preventDefault();const v=id=>$(id).value.trim(),msg=$('#nmsg');
  const names=[v('#n0'),v('#n1')],sex=[0,1].map(i=>$(`#newv .sx[data-i="${i}"] .on`).dataset.s),pw=$('#npw').value,pw2=$('#npw2').value,apw=$('#napw').value;
  const bad=t=>{msg.textContent=t;sfx.bad()};
  if(!names[0]||!names[1])return bad('اكتب الاسمين');
  if(pw.length<6)return bad('الباسورد لازم ٦ حروف على الأقل');
  if(pw!==pw2)return bad('الباسوردين مش زي بعض');
  if(apw&&apw===pw)return bad('خلّي باسورد لوحة التحكم مختلف عن باسورد الدخول');
  const done=busy($('#ncreate'),' بنجهّز...');msg.textContent='';
  try{await Vault.create({names,sex,since:$('#nsince').value,pw,adminPw:apw});done();LS.set('vseat',0);sfx.win();confetti(140);
   if(apw)adminOk=true;
   enter(0);setTimeout(()=>modal(`<h3 class="center" style="font-size:28px">مساحتكم جاهزة ❤</h3><p class="center mute">ابعت للي بتحبها لينك الموقع والباسورد، وهي تدخل وتختار اسمها. من «لوحة التحكم» تضيف صوركم وذكرياتكم وأسئلة وألعاب.</p>`,[{t:'يلا'}]),900)}
  catch(err){done();bad(err.message==='taken'?'الباسورد ده مستخدم قبل كده، اختار غيره':'مش قادرين نوصل للنت، جرّب تاني')}};
 $('#arestore').onclick=async()=>{const [f]=await pickFile('.json,application/json');if(!f)return;const text=await f.text();
  askPw('اكتب باسورد الدخول بتاع النسخة دي',async pw=>{try{await Vault.restoreBackup(text,pw);toast('رجعت كل حاجة');sfx.good();afterLogin();return true}catch(e){toast(e.message==='bad'?'الباسورد غلط':'الملف ده مش نسخة من Just Us');sfx.bad();return false}})};
}
function askPw(title,fn){modal(`<h3 class="center" style="font-size:24px;margin-bottom:12px">${esc(title)}</h3><div class="pw"><input id="mpw" type="password" autocomplete="current-password"><button type="button" class="eye"></button></div>`,
 [{t:'تمام',keep:true,f:async()=>{const b=$('#modal .mb .btn'),done=busy(b);const ok=await fn($('#mpw').value);done();if(ok)closeModal()}},{t:'إلغاء',c:'ghost'}]);
 eyes($('#modal'));setTimeout(()=>$('#mpw')&&$('#mpw').focus(),300)}

function afterLogin(){const s=meSeat();registerQuizzes();if(s==null)return showWho();enter(s)}
/* «مين معانا؟» happens on the login screen itself: the password card makes room for the two names */
function seatBtn(d,i){return`<button class="whob rise" style="--i:${i+1};--pc:var(--p${i})" data-s="${i}"><span class="av" data-avs="${i}">${esc((d.couple.names[i]||'?').slice(0,1))}</span><b>${esc(d.couple.names[i])}</b></button>`}
function showWho(){const d=D();
 $('#apickl').innerHTML=[0,1].map(i=>seatBtn(d,i)).join(heart('#ff4d6d','class="beat"'));
 $('#apickl').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;sfx.pop();enter(+b.dataset.s)};
 $('#apick').hidden=false;$('#auth').classList.add('picking');go('auth')}
/* names this phone already knows: pick yourself before the password, then it goes straight in */
let chosen=null;
function seatsBeforeLogin(){const c=LS.get('cpl',null),el=$('#aseats');if(!c||!c.n||!c.n[0]){el.hidden=true;chosen=null;return}
 chosen=LS.get('lastseat',null);
 const paint=()=>{el.innerHTML=[0,1].map(i=>`<button type="button" class="aseat ${chosen===i?'on':''}" style="--pc:var(--p${i})" data-s="${i}"><span class="av">${esc((c.n[i]||'?').slice(0,1))}</span><b>${esc(c.n[i]||'')}</b></button>`).join('');
  const sx=chosen!=null?(c.s&&c.s[chosen])||(chosen?'f':'m'):'m';$('#alogin').textContent=sx==='f'?'ادخلي':'ادخل'};
 el.onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;chosen=+b.dataset.s;sfx.tap();paint();$('#apw').focus()};
 el.hidden=false;paint()}
async function enter(seat){const d=D();LS.set('vseat',seat);LS.set('cpl',{n:d.couple.names,s:d.couple.sex});LS.set('lastseat',seat);
 $('#auth').classList.remove('picking');$('#apick').hidden=true;
 const name=d.couple.names[seat]||'',sex=d.couple.sex[seat]||(seat?'f':'m');LS.set('name',name);LS.set('sex',sex);
 registerQuizzes();go('home');Game.renderHome();
 try{await Game.start({code:d.room,seat,name,sex,key:Vault.key})}catch(e){console.error(e)}}

/* ================= data from the dashboard into the games ================= */
let qsig=null;
function registerQuizzes(){const qs=(D()&&D().quizzes)||[],sig=JSON.stringify(qs);if(sig===qsig)return;qsig=sig;
 const ids=new Set(qs.map(q=>'q_'+q.id));
 Game.list.filter(x=>x.custom&&!ids.has(x.id)&&Game.active!==x.id).forEach(x=>Game.unregister(x.id));
 qs.forEach((q,i)=>{const def=Game.make('quiz',{...q,order:30+i});if(def)Game.register(def)})}
async function mergeContent(name,c){const d=D();if(!d)return c;const x=d.extra||{};
 if(name==='who-knows'&&x.know&&x.know.length){c=c||{questions:[],forfeits:[]};c.questions=x.know.map(q=>({id:'v_'+q.id,topic:q.topic,category:'us',type:q.type,options:q.options})).concat(c.questions||[])}
 if(name==='wheel'&&x.wheel&&x.wheel.length){c=c||{categories:[]};c.categories=c.categories||[];
  for(const it of x.wheel){let k=c.categories.find(z=>z.id===it.cat);if(!k){k={id:it.cat,name:WCAT[it.cat]||'تحديات',items:[]};c.categories.push(k)}k.items.unshift({id:'v_'+it.id,text:it.text})}}
 if(name==='draw-words'&&x.draw&&x.draw.length){c=c||{words:[]};c.words=x.draw.map(q=>({id:'v_'+q.id,w:q.w})).concat(c.words||[])}
 if(name==='talk'&&x.talk&&x.talk.length){c=c||{cats:[],questions:[]};c.questions=x.talk.map(q=>({id:'v_'+q.id,c:q.c,q:q.q})).concat(c.questions||[])}
 if(name==='sentences'&&x.sent&&x.sent.length){c=c||{sentences:[]};c.sentences=x.sent.map(q=>({id:'v_'+q.id,s:q.s})).concat(c.sentences||[])}
 if(name==='ladder'&&x.ladder&&x.ladder.length){c=c||{cards:[]};c.cards=x.ladder.map(q=>({id:'v_'+q.id,k:q.k,t:q.t})).concat(c.cards||[])}
 if(name==='emoji'&&x.emoji&&x.emoji.length){c=c||{puzzles:[]};c.puzzles=x.emoji.map(q=>({id:'v_'+q.id,e:q.e,a:q.a,k:q.k||'بتاعنا'})).concat(c.puzzles||[])}
 if(name==='speed'&&x.speed&&x.speed.length){c=c||{questions:[]};c.questions=x.speed.map(q=>({id:'v_'+q.id,q:q.q,o:q.o})).concat(c.questions||[])}
 if(name==='date-ideas'&&x.date&&x.date.length){c=c||{ideas:[]};c.ideas=x.date.map(q=>({id:'v_'+q.id,e:q.e,t:q.t})).concat(c.ideas||[])}
 if(name==='daily'&&x.daily&&x.daily.length){c=c||{questions:[]};c.questions=x.daily.map(q=>({id:'v_'+q.id,q:q.q})).concat(c.questions||[])}
 if(name==='would-you-rather'&&x.wyr&&x.wyr.length){c=c||{questions:[]};c.questions=x.wyr.map(q=>({id:'v_'+q.id,tag:q.tag||'fun',a:q.a,b:q.b})).concat(c.questions||[])}
 if(name==='memories'){const per=(c&&c.editor&&c.editor.per_player_max)||6,cnt={};
  const ms=(d.memories||[]).filter(m=>m.game!==false&&m.ph&&m.ph.length).filter(m=>{const k=m.by??'x';cnt[k]=(cnt[k]||0)+1;return k==='x'||cnt[k]<=per}).slice(0,12);
  if(ms.length){c=c||{};const mine=(await Promise.all(ms.map(async m=>({id:'v_'+m.id,photo:await Vault.photo(m.ph[0]),title:m.t,date:fdate(m.d),message:m.m||'❤',by:m.by})))).filter(p=>p.photo);
   const rest=(c.pairs||[]).filter(p=>!/✏️/.test(p.message||'')&&!p.optional);
   c.pairs=mine.length>=4?mine:mine.concat(rest).slice(0,Math.max(6,mine.length))}}
 return c}

/* ================= home extras ================= */
/* the home dashboard itself lives in us.js; this keeps the dashboard button's lock icon right */
function adminLabel(){$('#admBtn').innerHTML=(Vault.hasAdmin()&&!adminOk?ICON.lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>')+'<span>التحكم</span>'}
function wireHome(){
 $('#setBtn').onclick=()=>{sfx.tap();const m=meSeat()??0;$('#sme').textContent=nm(m);const a=$('#sav');a.textContent=nm(m).slice(0,1);a.dataset.avs=m;delete a.dataset.avd;a.style.setProperty('--pc',`var(--p${m})`);go('settings')};
 $('#sswap').onclick=()=>{Game.leave(true);LS.del('vseat');showWho()};
 $('#sshare').onclick=()=>{const u=location.origin+location.pathname;open('https://wa.me/?text='+encodeURIComponent('تعالي نلعب سوا ❤ '+u),'_blank','noopener')};
 $('#slogout').onclick=()=>modal('<h3 class="center" style="font-size:26px">تسجيل خروج؟</h3><p class="center mute">هتحتاج الباسورد عشان تدخل تاني من الموبايل ده.</p>',[{t:'اخرج',f:()=>{Game.leave(true);Vault.logout();adminOk=false;qsig=null;$('#auth').classList.remove('picking');$('#apick').hidden=true;seatsBeforeLogin();go('auth')}},{t:'لا',c:'ghost'}]);
 $('#admBtn').onclick=()=>{sfx.tap();openAdmin()};
}
let dsig='';
function onDoc(d){
 registerQuizzes();
 const ds=JSON.stringify((d.extra||{}).daily||[]);if(ds!==dsig){dsig=ds;Us.loadDaily().then(()=>Us.renderHome())}
 const me=meSeat();
 if(me!=null&&Game.room){const n=d.couple.names[me];if(n&&n!==LS.get('name','')){LS.set('name',n);Game.room.setPresence({name:n})}}
 const on=id=>$('#'+id).classList.contains('on');
 if(on('home'))Game.renderHome();
 if(on('memo'))openMemo(true);
 if(on('album'))openAlbum(true);
 if(on('admin')&&!editing)renderTab();
}

/* ================= memories + album + viewer ================= */
function fillPhotos(root){root.querySelectorAll('[data-pid]').forEach(n=>{if(n.dataset.done)return;n.dataset.done=1;Vault.photo(n.dataset.pid).then(u=>{if(u&&n.isConnected){n.style.backgroundImage=`url('${u}')`;n.classList.add('ld')}})})}
function openMemo(stay){const d=D(),L=(d.memories||[]).slice().sort((a,b)=>(a.d||'9').localeCompare(b.d||'9'));
 $('#memol').innerHTML=L.length?`<div class="tl">${L.map((m,i)=>`<article class="tl-i rise" style="--i:${Math.min(i,8)}"><span class="tl-dot"></span>${m.d?`<div class="tl-d">${esc(fdate(m.d))}</div>`:''}<div class="card tl-c"><h3>${esc(m.t)}</h3>${m.by!=null?`<small class="tl-by" style="color:var(--p${m.by})">من ${esc(nm(m.by))}</small>`:''}${(m.ph||[]).length?`<div class="tl-ph n${Math.min(3,m.ph.length)}">${m.ph.slice(0,3).map((p,j)=>`<button class="ph" data-pid="${p}" data-m="${m.id}" data-j="${j}">${j===2&&m.ph.length>3?`<span class="more">+${AR(m.ph.length-3)}</span>`:''}</button>`).join('')}</div>`:''}${m.m?`<p>${esc(m.m).replace(/\n/g,'<br>')}</p>`:''}</div></article>`).join('')}</div>`
  :empty('لسه مفيش ذكريات','كل واحد فيكم يقدر يضيف ذكرى: صورة وتاريخ وكلمتين.');
 $('#memol').insertAdjacentHTML('afterbegin',`<button class="btn wide gold rise" id="memadd" style="margin-bottom:14px">${ICON.plus} ضيف ذكرى</button>`);
 if(d.couple.story)$('#memol').insertAdjacentHTML('afterbegin',`<div class="card story pop"><div class="hx-nl">${heart('#ff4d6d')} حكايتنا</div><p>${esc(d.couple.story).replace(/\n/g,'<br>')}</p></div>`);
 $('#memol').onclick=e=>{const b=e.target.closest('[data-m]');if(b){const m=D().memories.find(x=>x.id===b.dataset.m);if(m)view(m.ph.map(id=>({id,cap:m.t})),+b.dataset.j)}
  if(e.target.closest('#memadd'))memForm();
  if(e.target.closest('[data-adm]'))openAdmin('mem')};
 fillPhotos($('#memol'));if(!stay)go('memo')}
function openAlbum(stay){const P=((D().photos)||[]).slice().reverse();
 $('#albl').innerHTML=P.length?`<div class="alb">${P.map((p,i)=>`<button class="ph rise" style="--i:${Math.min(i,12)}" data-pid="${p.id}" data-i="${i}" aria-label="${esc(p.cap||'صورة')}"></button>`).join('')}</div>`
  :empty('لسه مفيش صور','ضيف صوركم من لوحة التحكم، وهتتشفّر قبل ما تترفع.');
 $('#albl').onclick=e=>{const b=e.target.closest('[data-i]');if(b)view(P,+b.dataset.i);if(e.target.closest('[data-adm]'))openAdmin('pho')};
 fillPhotos($('#albl'));if(!stay)go('album')}
const empty=(t,s)=>`<div class="empty pop"><div class="pulse">${heart('#fff')}</div><h3>${t}</h3><p class="mute">${s}</p><button class="btn ghost sm" data-adm>افتح لوحة التحكم</button></div>`;

let VL=[],VI=0;
function view(list,i){VL=list;VI=i;const v=$('#viewer');v.classList.add('on');v.setAttribute('aria-hidden','false');showV(0)}
function showV(dir){const p=VL[VI];if(!p)return;const v=$('#viewer'),s=v.querySelector('.vs');
 const im=document.createElement('div');im.className='vimg '+(dir>0?'fromr':dir<0?'froml':'');s.innerHTML='';s.appendChild(im);
 v.querySelector('.vc').innerHTML=`${p.cap?`<b>${esc(p.cap)}</b>`:''}<small>${AR(VI+1)} / ${AR(VL.length)}</small>`;
 Vault.photo(p.id).then(u=>{if(u)im.style.backgroundImage=`url('${u}')`});
 v.querySelector('.vp').hidden=VI<=0;v.querySelector('.vn').hidden=VI>=VL.length-1}
function wireViewer(){const v=$('#viewer');const close=()=>{v.classList.remove('on');v.setAttribute('aria-hidden','true')};
 const step=k=>{const n=VI+k;if(n<0||n>=VL.length)return;VI=n;sfx.flip();showV(k)};
 v.querySelector('.vx').onclick=close;v.querySelector('.vp').onclick=()=>step(-1);v.querySelector('.vn').onclick=()=>step(1);
 /* swipe (RTL: swipe left = next) */
 let x0=null;v.addEventListener('pointerdown',e=>{x0=e.clientX});v.addEventListener('pointerup',e=>{if(x0==null)return;const dx=e.clientX-x0;x0=null;if(Math.abs(dx)>50)step(dx<0?1:-1)});
 addEventListener('keydown',e=>{if(!v.classList.contains('on'))return;if(e.key==='Escape')close();if(e.key==='ArrowLeft')step(1);if(e.key==='ArrowRight')step(-1)})}

/* ================= dashboard ================= */
let adminOk=false,tab='info',editing=null,qsub='daily';
const TABS=[['info','معلوماتنا'],['mem','الذكريات'],['pho','الصور'],['note','رسايل'],['q','أسئلة'],['rw','الجوايز'],['games','الألعاب'],['sec','الأمان']];
const WCAT={bold:'سؤال جريء',fun:'تحدي مضحك',romantic:'مهمة رومانسية'};
function openAdmin(t){
 const go2=()=>{if(t)tab=t;editing=null;renderTabs();renderTab();go('admin')};
 if(!Vault.hasAdmin()||adminOk)return go2();
 askPw('باسورد لوحة التحكم',async pw=>{if(await Vault.checkAdmin(pw)){adminOk=true;sfx.good();go2();Game.renderHome();return true}toast('الباسورد غلط');sfx.bad();return false})}
function renderTabs(){$('#atabs').innerHTML=TABS.map(([k,t])=>`<button class="${k===tab?'on':''}" data-t="${k}">${t}</button>`).join('');
 $('#atabs').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;sfx.tap();tab=b.dataset.t;editing=null;renderTabs();renderTab();b.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'})}}
const save=async(mut,msg='اتحفظ ❤')=>{try{await Vault.save(mut);sfx.good();toast(msg);return true}catch(e){console.error(e);sfx.bad();toast('محصلش حفظ، جرّب تاني');return false}};
const item=(body,id,extra='')=>`<div class="ai rise">${body}<div class="aa">${extra}<button class="ib sm" data-ed="${id}" aria-label="تعديل">${ICON.edit}</button><button class="ib sm" data-dl="${id}" aria-label="مسح">${ICON.del}</button></div></div>`;
const confirmDel=(f)=>modal('<h3 class="center" style="font-size:24px">تمسحها؟</h3><p class="center mute">مش هينفع ترجعها تاني.</p>',[{t:'امسح',f},{t:'لا',c:'ghost'}]);
const seg=(name,opts,val)=>`<div class="seg s${opts.length}" data-seg="${name}">${opts.map(([v,t])=>`<button type="button" data-v="${v}" class="${String(v)===String(val)?'on':''}">${t}</button>`).join('')}</div>`;
function wireSegs(root){root.querySelectorAll('[data-seg]').forEach(s=>s.onclick=e=>{const b=e.target.closest('button');if(!b)return;sfx.tap();s.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))})}
const segv=(root,name)=>{const b=root.querySelector(`[data-seg="${name}"] .on`);return b?b.dataset.v:null};

function renderTab(){const el=$('#abody'),d=D();if(!d)return;
 ({info:tInfo,mem:tMem,pho:tPho,note:tNote,q:tQ,rw:tRw,games:tGames,sec:tSec})[tab](el,d);wireSegs(el);eyes(el)}

/* --- معلوماتنا --- */
function tInfo(el,d){const c=d.couple;
 el.innerHTML=`<div class="card stack rise"><h3 class="at">احنا</h3>
  ${[0,1].map(i=>`<div class="row nw"><input id="in${i}" maxlength="14" value="${esc(c.names[i])}" placeholder="الاسم">${seg('sx'+i,[['m','ولد'],['f','بنت']],c.sex[i])}</div>`).join('')}
  <div class="lbl">بقالنا مع بعض من</div><input id="isince" type="date" value="${esc(c.since||'')}">
  <div class="lbl">حكايتنا <small class="mute">(بتظهر في أول صفحة الذكريات)</small></div><textarea id="istory" maxlength="600" placeholder="اتقابلنا أول مرة...">${esc(c.story||'')}</textarea>
  <button class="btn" id="isave">احفظ</button></div>
  <div class="card stack rise" style="--i:1;margin-top:14px"><h3 class="at">تواريخ مهمة <small class="mute">أعياد ميلاد، أول خروجة...</small></h3>
  <div class="al">${(d.dates||[]).map(x=>item(`<span class="em">${esc(x.e||'🎉')}</span><div><b>${esc(x.t)}</b><small>${esc(fdate(x.d))}${x.y!==false?' · كل سنة':''}</small></div>`,x.id)).join('')||'<p class="mute center">مفيش تواريخ لسه</p>'}</div>
  <button class="btn ghost" id="iadd">${ICON.plus} ضيف تاريخ</button></div>`;
 $('#isave').onclick=()=>save(x=>{x.couple.names=[0,1].map(i=>$('#in'+i).value.trim()||x.couple.names[i]);x.couple.sex=[0,1].map(i=>segv(el,'sx'+i));x.couple.since=$('#isince').value;x.couple.story=$('#istory').value.trim()});
 const form=(x={})=>{modal(`<h3 class="mt">${x.id?'تعديل تاريخ':'تاريخ جديد'}</h3><div class="stack"><div class="row nw"><input id="de" maxlength="4" value="${esc(x.e||'🎂')}" style="width:64px;text-align:center;font-size:22px"><input id="dt" maxlength="30" placeholder="عيد ميلادها" value="${esc(x.t||'')}"></div><input id="dd" type="date" value="${esc(x.d||'')}"><label class="ck"><input type="checkbox" id="dy" ${x.y!==false?'checked':''}> بيتكرر كل سنة</label></div>`,
  [{t:'احفظ',keep:true,f:async()=>{const t=$('#dt').value.trim(),dd=$('#dd').value;if(!t||!dd)return toast('اكتب الاسم والتاريخ');closeModal();
   await save(z=>{const o={id:x.id||nid(),t,d:dd,e:$('#de').value.trim()||'🎉',y:$('#dy').checked};const i=z.dates.findIndex(q=>q.id===o.id);i<0?z.dates.push(o):z.dates[i]=Object.assign({},z.dates[i],o)})}},{t:'إلغاء',c:'ghost'}])};
 $('#iadd').onclick=()=>form();
 el.querySelector('.al').onclick=e=>{const a=e.target.closest('[data-ed]'),b=e.target.closest('[data-dl]');
  if(a)form(d.dates.find(x=>x.id===a.dataset.ed));if(b)confirmDel(()=>save(z=>{z.dates=z.dates.filter(x=>x.id!==b.dataset.dl)},'اتمسح'))}}

/* --- photos upload helper --- */
async function uploadFiles(files,onEach){const ids=[];let i=0;
 for(const f of files){i++;try{const u=await shrink(f,1280,.8);ids.push(await Vault.putPhoto(u));onEach&&onEach(i,files.length)}catch(e){console.error(e);toast('صورة منهم مرفعتش')}}
 return ids}

/* --- الذكريات --- */
function tMem(el,d){const L=(d.memories||[]).slice().sort((a,b)=>(b.d||'').localeCompare(a.d||''));
 el.innerHTML=`<button class="btn wide gold rise" id="madd">${ICON.plus} ذكرى جديدة</button>
  <div class="al" style="margin-top:14px">${L.map(m=>item(`<span class="th" ${m.ph&&m.ph[0]?`data-pid="${m.ph[0]}"`:''}>${m.ph&&m.ph.length?'':ICON.book}</span><div><b>${esc(m.t)}</b><small>${esc(fdate(m.d))}${m.ph&&m.ph.length?` · ${AR(m.ph.length)} صورة`:''}${m.game!==false&&m.ph&&m.ph.length?' · في لعبة الذاكرة':''}</small></div>`,m.id)).join('')||'<p class="mute center">مفيش ذكريات لسه</p>'}</div>`;
 fillPhotos(el);
 $('#madd').onclick=()=>memForm();
 el.querySelector('.al').onclick=e=>{const a=e.target.closest('[data-ed]'),b=e.target.closest('[data-dl]');
  if(a)memForm(d.memories.find(x=>x.id===a.dataset.ed));
  if(b)confirmDel(async()=>{const m=d.memories.find(x=>x.id===b.dataset.dl);await save(z=>{z.memories=z.memories.filter(x=>x.id!==b.dataset.dl)},'اتمسحت');
   const used=new Set(Vault.allPhotoIds());(m&&m.ph||[]).forEach(p=>{if(!used.has(p))Vault.delPhoto(p)})})}}
function memForm(x={}){let ph=(x.ph||[]).slice();const added=[];editing='mem';
 const thumbs=()=>{$('#mph').innerHTML=ph.map((p,i)=>`<span class="th" data-pid="${p}"><button type="button" data-rm="${i}" aria-label="شيل">×</button></span>`).join('')+`<button type="button" class="th add" id="mphadd" aria-label="ضيف صور">${ICON.cam}</button>`;fillPhotos($('#mph'));
  $('#mphadd').onclick=async()=>{const fs=await pickFile('image/*',true);if(!fs.length)return;const b=$('#mphadd');b.innerHTML='<span class="spin"></span>';
   const ids=await uploadFiles(fs,(i,n)=>{b.innerHTML=`<span class="spin"></span><small>${AR(i)}/${AR(n)}</small>`});ph.push(...ids);added.push(...ids);thumbs()}};
 modal(`<h3 class="mt">${x.id?'تعديل ذكرى':'ذكرى جديدة'}</h3><div class="stack">
  <input id="mt" maxlength="40" placeholder="أول خروجة لينا" value="${esc(x.t||'')}">
  <input id="md" type="date" value="${esc(x.d||'')}">
  <textarea id="mm" maxlength="800" placeholder="اكتب اللي فاكره عن اليوم ده...">${esc(x.m||'')}</textarea>
  <div class="lbl">الصور</div><div class="phs" id="mph"></div>
  <label class="ck"><input type="checkbox" id="mg" ${x.game!==false?'checked':''}> تظهر في لعبة الذاكرة (أول صورة)</label></div>`,
  [{t:'احفظ',keep:true,f:async()=>{const t=$('#mt').value.trim();if(!t)return toast('اكتب عنوان للذكرى');closeModal();editing=null;
   const o={id:x.id||nid(),t,d:$('#md').value,m:$('#mm').value.trim(),ph,game:$('#mg').checked,by:x.by??(Game.room?Game.room.seat:(meSeat()??0))};
   await save(z=>{const i=z.memories.findIndex(q=>q.id===o.id);i<0?z.memories.push(o):z.memories[i]=o});
   (x.ph||[]).filter(p=>!ph.includes(p)&&!Vault.allPhotoIds().includes(p)).forEach(p=>Vault.delPhoto(p))}},
   {t:'إلغاء',c:'ghost',f:()=>{editing=null;added.forEach(p=>Vault.delPhoto(p))}}]);
 thumbs();
 $('#mph').onclick=e=>{const r=e.target.closest('[data-rm]');if(!r)return;ph.splice(+r.dataset.rm,1);thumbs()}}

/* --- الصور --- */
function tPho(el,d){const P=(d.photos||[]).slice().reverse();
 el.innerHTML=`<button class="btn wide gold rise" id="padd">${ICON.cam} ارفع صور</button>
  <p class="mute center" style="font-size:13px;margin:8px 0 12px">الصور بتتصغّر وتتشفّر على موبايلك قبل ما تترفع. محدش يقدر يشوفها من غير الباسورد.</p>
  <div class="alb adm">${P.map(p=>`<div class="ph" data-pid="${p.id}"><button class="pe" data-ed="${p.id}" aria-label="تعليق">${ICON.edit}</button><button class="pd" data-dl="${p.id}" aria-label="مسح">${ICON.del}</button>${p.cap?`<span class="cap">${esc(p.cap)}</span>`:''}</div>`).join('')}</div>`;
 fillPhotos(el);
 $('#padd').onclick=async()=>{const fs=await pickFile('image/*',true);if(!fs.length)return;const b=$('#padd'),done=busy(b);
  const ids=await uploadFiles(fs,(i,n)=>{b.innerHTML=`<span class="spin"></span> بنرفع ${AR(i)} من ${AR(n)}`});done();
  if(ids.length)save(z=>{ids.forEach(id=>z.photos.push({id,cap:'',at:Date.now()}))},`اترفعت ${AR(ids.length)} صورة`)};
 el.querySelector('.alb').onclick=e=>{const a=e.target.closest('[data-ed]'),b=e.target.closest('[data-dl]');
  if(a){const p=d.photos.find(x=>x.id===a.dataset.ed);modal(`<h3 class="mt">تعليق على الصورة</h3><input id="pc" maxlength="60" value="${esc(p.cap||'')}" placeholder="في الساحل ٢٠٢٤">`,[{t:'احفظ',f:()=>save(z=>{const q=z.photos.find(x=>x.id===p.id);if(q)q.cap=$('#pc').value.trim()})},{t:'إلغاء',c:'ghost'}])}
  else if(b)confirmDel(async()=>{const id=b.dataset.dl;await save(z=>{z.photos=z.photos.filter(x=>x.id!==id)},'اتمسحت');if(!Vault.allPhotoIds().includes(id))Vault.delPhoto(id)});
  else{const p=e.target.closest('[data-pid]');if(p){const i=P.findIndex(x=>x.id===p.dataset.pid);view(P,i)}}}}

/* --- رسايل --- */
function tNote(el,d){const TO=[[1,'ليها'],[0,'ليه'],[2,'للاتنين']].map(([v,t])=>[v,t.replace('ليها','لـ'+nm(1)).replace('ليه','لـ'+nm(0))]);
 el.innerHTML=`<div class="card stack rise"><h3 class="at">رسالة النهارده <small class="mute">كل يوم بتظهر رسالة واحدة منهم في أول صفحة</small></h3>
  <textarea id="nt" maxlength="300" placeholder="صباح الخير يا أحلى حاجة في يومي"></textarea>${seg('to',TO,1)}<button class="btn" id="nadd">${ICON.plus} ضيف الرسالة</button></div>
  <button class="btn ghost wide rise" style="margin-top:12px" id="nlet">💌 رسالة تتفتح في وقت معين (عيد ميلاد، ١٢ بالليل...)</button>
  <div class="al" style="margin-top:14px">${(d.notes||[]).slice().reverse().map(n=>item(`<span class="em">💌</span><div><b class="clamp">${esc(n.t)}</b><small>${esc((TO.find(x=>x[0]===(n.to??2))||TO[2])[1])}</small></div>`,n.id)).join('')}</div>`;
 $('#nlet').onclick=()=>{sfx.tap();Story.openLetters()};
 $('#nadd').onclick=()=>{const t=$('#nt').value.trim();if(!t)return toast('اكتب الرسالة');save(z=>{z.notes.push({id:nid(),t,to:+segv(el,'to')})},'اتضافت')};
 el.querySelector('.al').onclick=e=>{const a=e.target.closest('[data-ed]'),b=e.target.closest('[data-dl]');
  if(a){const n=d.notes.find(x=>x.id===a.dataset.ed);modal(`<h3 class="mt">تعديل الرسالة</h3><textarea id="ne" maxlength="300">${esc(n.t)}</textarea>`,[{t:'احفظ',f:()=>save(z=>{const q=z.notes.find(x=>x.id===n.id);if(q)q.t=$('#ne').value.trim()||q.t})},{t:'إلغاء',c:'ghost'}])}
  if(b)confirmDel(()=>save(z=>{z.notes=z.notes.filter(x=>x.id!==b.dataset.dl)},'اتمسحت'))}}

/* --- الجوايز: coupons and surprises bought with hearts (story.js) --- */
function tRw(el,d){const L=(d.rewards||[]).slice().reverse(),TO=[[2,'الاتنين'],[1,nm(1)],[0,nm(0)]];
 el.innerHTML=`<div class="card stack rise"><h3 class="at">جايزة جديدة <small class="mute">كوبون أو مفاجأة تتفتح بالقلوب اللي بتكسبوها من الألعاب</small></h3>
  <div class="row nw"><input id="rwe" maxlength="4" value="🎁" style="width:64px;text-align:center;font-size:22px"><input id="rwt" maxlength="40" placeholder="عشا في المكان اللي بتحبه"></div>
  <div class="row nw"><span class="lbl" style="margin:0">التمن</span><input id="rwc" type="number" min="5" max="5000" value="100" style="width:110px"><span class="mute">قلب</span></div>
  <div class="lbl">مين يقدر يشتريها</div>${seg('rwto',TO,2)}
  <div class="lbl">مفاجأة مخبّية <small class="mute">(اختياري: تظهر بعد ما تتشترى)</small></div><textarea id="rwm" maxlength="400" placeholder="رسالة، أو مكان وتاريخ الخروجة..."></textarea>
  <div class="phs" id="rwph"><button type="button" class="th add" id="rwpa" aria-label="صورة مخبّية">${ICON.cam}</button></div>
  <button class="btn" id="rwadd">${ICON.plus} ضيف الجايزة</button></div>
  <p class="mute center sm0" style="margin:10px 0">فيه كمان ${AR(Story.BASE_REWARDS.length)} كوبونات جاهزة (فيلم، أكلة، خروجة...) بتظهر لوحدها.</p>
  <div class="al">${L.map(r=>item(`<span class="em">${esc(r.e||'🎁')}</span><div><b>${esc(r.t)}</b><small>${AR(r.cost)} قلب · ${esc((TO.find(x=>x[0]===(r.to??2))||TO[0])[1])}${r.m||r.ph?' · فيها مفاجأة':''}</small></div>`,r.id).replace(/<button class="ib sm" data-ed[^>]*>.*?<\/button>/,'')).join('')||'<p class="mute center">لسه مضفتش جوايز</p>'}</div>`;
 let ph=null;
 $('#rwpa').onclick=async()=>{const [f]=await pickFile('image/*');if(!f)return;const b=$('#rwpa');b.innerHTML='<span class="spin"></span>';const [id]=await uploadFiles([f]);ph=id||null;
  b.outerHTML=`<span class="th" data-pid="${ph}"></span>`;fillPhotos(el)};
 $('#rwadd').onclick=()=>{const t=$('#rwt').value.trim(),cost=Math.max(5,Math.round(+$('#rwc').value||0));if(!t)return toast('اكتب اسم الجايزة');
  save(z=>{(z.rewards=z.rewards||[]).push({id:nid(),e:$('#rwe').value.trim()||'🎁',t,cost,to:+segv(el,'rwto'),m:$('#rwm').value.trim(),ph})},'اتضافت في الكوبونات')};
 el.querySelector('.al').onclick=e=>{const b=e.target.closest('[data-dl]');if(b)confirmDel(async()=>{const r=d.rewards.find(x=>x.id===b.dataset.dl);await save(z=>{z.rewards=z.rewards.filter(x=>x.id!==b.dataset.dl)},'اتمسحت');if(r&&r.ph&&!Vault.allPhotoIds().includes(r.ph))Vault.delPhoto(r.ph)})}}

/* --- أسئلة الألعاب --- */
function tQ(el,d){const x=d.extra;
 const SUBS=[['daily','سؤال اليوم'],['talk','أسئلة نتكلم فيها'],['know','مين يعرف التاني'],['wheel','عجلة الحظ'],['wyr','لو خيّروك'],['draw','ارسم وخمّن'],['sent','كمّل الجملة'],['ladder','سلم الحب'],['emoji','إيموجي فيلم'],['speed','تحدي السرعة'],['date','خطة خروجة'],['song','أغنيتنا']];
 const LK={q:'سؤال',c:'تحدي',r:'رومانسي',h:'حكم'};
 const list=(x[qsub]||[]).slice().reverse();
 const TKC={light:'😄 خفيفة',us:'💞 احنا الاتنين',mem:'📸 ذكرياتنا',deep:'💭 عميقة',future:'🔮 المستقبل',if:'🤔 لو...'};
 const row=q=>qsub==='talk'?`<div><b class="clamp">${esc(q.q)}</b><small>${esc(TKC[q.c]||'')}</small></div>`:qsub==='emoji'?`<div><b>${esc(q.e)}</b><small>${esc(q.a.join(' · '))}</small></div>`:qsub==='speed'?`<div><b class="clamp">${esc(q.q)}</b><small>✓ ${esc(q.o[0])}</small></div>`:qsub==='date'?`<div><b>${esc(q.e)} ${esc(q.t)}</b><small>فكرة خروجة</small></div>`:qsub==='song'?`<div><b>🎵 ${esc(q.t)}</b><small>${q.m?esc(q.m):'من ثانية '+AR(q.s||0)}</small></div>`:qsub==='draw'?`<div><b>${esc(q.w)}</b><small>كلمة للرسم</small></div>`:qsub==='sent'?`<div><b class="clamp">${esc(q.s)}</b><small>جملة</small></div>`:qsub==='ladder'?`<div><b class="clamp">${esc(q.t)}</b><small>${LK[q.k]||''}</small></div>`:qsub==='daily'?`<div><b class="clamp">${esc(q.q)}</b><small>سؤال يوم</small></div>`:qsub==='know'?`<div><b>${esc(q.topic)}</b><small>${q.type==='choice'?esc(q.options.join(' · ')):'إجابة مكتوبة'}</small></div>`
  :qsub==='wheel'?`<div><b class="clamp">${esc(q.text)}</b><small>${esc(WCAT[q.cat]||'')}</small></div>`
  :`<div><b>${esc(q.a)} <span class="mute">ولا</span> ${esc(q.b)}</b></div>`;
 const form=qsub==='talk'?`${seg('qk',Object.entries(TKC),'us')}<textarea id="qt" maxlength="160" placeholder="إيه أكتر حاجة فاكرها من أول خروجة لينا؟"></textarea><small class="mute">ممكن تكتب {كلمة للولد|كلمة للبنت} والكلمة الصح تظهر حسب اللي بيجاوب.</small>`
  :qsub==='emoji'?`<input id="qe" maxlength="24" placeholder="🍕🌙🚗" style="font-size:26px;text-align:center"><input id="qt" maxlength="80" placeholder="الإجابة (لو أكتر من اسم افصل بـ |)">`
  :qsub==='speed'?`<input id="qt" maxlength="90" placeholder="السؤال"><div class="opts4">${[0,1,2,3].map(i=>`<input data-o="${i}" maxlength="30" placeholder="${i?'اختيار غلط':'الإجابة الصح'}">`).join('')}</div>`
  :qsub==='date'?`<div class="row nw"><input id="qe" maxlength="4" value="💡"><input id="qt" maxlength="60" placeholder="نروح المكان اللي اتقابلنا فيه أول مرة"></div>`
  :qsub==='song'?`<input id="qu" placeholder="لينك يوتيوب" inputmode="url"><input id="qt" maxlength="60" placeholder="اسم الأغنية"><input id="qa" maxlength="80" placeholder="أسماء تانية تتقبل (اختياري، افصل بـ ,)"><div class="row nw"><span class="lbl" style="margin:0">تبدأ من ثانية</span><input id="qs" type="number" min="0" value="30" style="width:100px"></div><textarea id="qm" maxlength="300" placeholder="الأغنية دي بتفكرني بـ..."></textarea>`
  :qsub==='draw'?`<input id="qt" maxlength="24" placeholder="كلمة سهلة ترسموها: مثلاً اسم مكان بتحبوه">`
  :qsub==='sent'?`<input id="qt" maxlength="120" placeholder="أكتر حاجة بتفكرني بيك هي ..."><small class="mute">حط «...» مكان الجزء اللي هيتكمّل.</small>`
  :qsub==='ladder'?`${seg('qk',[['q','سؤال'],['c','تحدي'],['r','رومانسي'],['h','حكم']],'r')}<textarea id="qt" maxlength="160" placeholder="ابعت فويس تقول فيه..."></textarea>`
  :qsub==='daily'?`<textarea id="qt" maxlength="160" placeholder="إيه أكتر حاجة نفسك نعملها سوا السنة دي؟"></textarea><small class="mute">ممكن تكتب {كلمة للولد|كلمة للبنت} والكلمة الصح تظهر لكل واحد.</small>`:qsub==='know'?`<div class="lbl">السؤال عن اللي هيجاوب</div><input id="qt" maxlength="80" placeholder="أكتر مكان نفسه يسافره">${seg('qty',[['choice','اختيارات'],['open','إجابة مكتوبة']],'choice')}<div class="opts4" id="qo">${[0,1,2,3].map(i=>`<input data-o="${i}" maxlength="30" placeholder="اختيار ${AR(i+1)}">`).join('')}</div>`
  :qsub==='wheel'?`${seg('qc',[['bold','جريء'],['fun','مضحك'],['romantic','رومانسي']],'romantic')}<textarea id="qt" maxlength="200" placeholder="قول ٣ حاجات بتحبها فيّا"></textarea>`
  :`<input id="qa" maxlength="50" placeholder="الاختيار الأول"><div class="wy-or2">ولا</div><input id="qb" maxlength="50" placeholder="الاختيار التاني">${seg('qtg',[['fun','هزار'],['romantic','رومانسي'],['deep','عميق']],'romantic')}`;
 el.innerHTML=`<div class="tabs sub">${SUBS.map(([k,t])=>`<button class="${k===qsub?'on':''}" data-s="${k}">${t}</button>`).join('')}</div>
  <div class="card stack rise"><h3 class="at">سؤال جديد <small class="mute">بيتخلط مع أسئلة اللعبة الأصلية، وأسئلتكم بتطلع الأول</small></h3>${form}<button class="btn" id="qadd">${ICON.plus} ضيف</button></div>
  <div class="al" style="margin-top:14px">${list.map(q=>item(row(q),q.id).replace(/<button class="ib sm" data-ed[^>]*>.*?<\/button>/,'')).join('')||`<p class="mute center">لسه مضفتش أسئلة هنا</p>`}</div>`;
 el.querySelector('.tabs.sub').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;sfx.tap();qsub=b.dataset.s;renderTab()};
 const ty=el.querySelector('[data-seg="qty"]');if(ty)ty.addEventListener('click',()=>setTimeout(()=>{$('#qo').hidden=segv(el,'qty')!=='choice'}));
 $('#qadd').onclick=()=>{let o;
  if(qsub==='daily'){const q=$('#qt').value.trim();if(!q)return toast('اكتب السؤال');o={id:nid(),q}}
  else if(qsub==='talk'){const q=$('#qt').value.trim();if(!q)return toast('اكتب السؤال');o={id:nid(),c:segv(el,'qk'),q}}
  else if(qsub==='emoji'){const e=$('#qe').value.trim(),a=$('#qt').value.split('|').map(x=>x.trim()).filter(Boolean);if(!e||!a.length)return toast('اكتب الإيموجي والإجابة');o={id:nid(),e,a}}
  else if(qsub==='speed'){const q=$('#qt').value.trim(),op=[...el.querySelectorAll('[data-o]')].map(i=>i.value.trim());if(!q||!op[0]||op.filter(Boolean).length<2)return toast('اكتب السؤال والإجابة الصح واختيار غلط على الأقل');o={id:nid(),q,o:op.filter(Boolean)}}
  else if(qsub==='date'){const t=$('#qt').value.trim();if(!t)return toast('اكتب الفكرة');o={id:nid(),e:$('#qe').value.trim()||'💡',t}}
  else if(qsub==='song'){const url=$('#qu').value.trim(),t=$('#qt').value.trim();if(!/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)[\w-]{11}/.test(url))return toast('حط لينك يوتيوب صح');if(!t)return toast('اكتب اسم الأغنية');o={id:nid(),url,t,alt:$('#qa').value.trim(),s:Math.max(0,+$('#qs').value||0),m:$('#qm').value.trim(),by:meSeat()??0}}
  else if(qsub==='draw'){const w=$('#qt').value.trim();if(!w)return toast('اكتب الكلمة');o={id:nid(),w}}
  else if(qsub==='sent'){let s=$('#qt').value.trim();if(!s)return toast('اكتب الجملة');if(!/\.\.\.|…/.test(s))s+=' ...';o={id:nid(),s}}
  else if(qsub==='ladder'){const t=$('#qt').value.trim();if(!t)return toast('اكتب الكارت');o={id:nid(),k:segv(el,'qk'),t}}
  else if(qsub==='know'){const topic=$('#qt').value.trim(),type=segv(el,'qty'),options=[...el.querySelectorAll('[data-o]')].map(i=>i.value.trim()).filter(Boolean);
   if(!topic)return toast('اكتب السؤال');if(type==='choice'&&options.length<2)return toast('اكتب اختيارين على الأقل');o={id:nid(),topic,type,options:type==='choice'?options:undefined}}
  else if(qsub==='wheel'){const text=$('#qt').value.trim();if(!text)return toast('اكتب التحدي');o={id:nid(),cat:segv(el,'qc'),text}}
  else{const a=$('#qa').value.trim(),b=$('#qb').value.trim();if(!a||!b)return toast('اكتب الاختيارين');o={id:nid(),a,b,tag:segv(el,'qtg')}}
  save(z=>{(z.extra[qsub]=z.extra[qsub]||[]).push(o)},'اتضاف')};
 el.querySelector('.al').onclick=e=>{const b=e.target.closest('[data-dl]');if(b)confirmDel(()=>save(z=>{z.extra[qsub]=z.extra[qsub].filter(q=>q.id!==b.dataset.dl)},'اتمسح'))}}

/* --- الألعاب: show/hide + custom quizzes --- */
function tGames(el,d){
 if(editing&&editing.quiz)return quizEditor(el,editing.quiz);
 const hid=new Set(d.hidden||[]);
 el.innerHTML=`<button class="btn wide gold rise" id="gnew">${ICON.plus} اعمل لعبة جديدة</button>
  <p class="mute center" style="font-size:13px;margin:8px 0 14px">مسابقة بأسئلتك انت: تختار الأسئلة والإجابة الصح، وتلعبوها أونلاين زي باقي الألعاب.</p>
  <div class="lbl" style="margin-bottom:8px">ترتيب الألعاب في الرئيسية <small class="mute">(بالأسهم)</small></div><div class="al">${Game.hooks.sort(Game.list).map((gm,i,A)=>`<div class="ai rise"><span class="ord"><button class="ib sm" data-up="${gm.id}" aria-label="لفوق" ${i?'':'disabled'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg></button><button class="ib sm" data-dn="${gm.id}" aria-label="لتحت" ${i<A.length-1?'':'disabled'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button></span><span class="gi2" style="--c1:${gm.colors?.[0]||'#ff4d6d'};--c2:${gm.colors?.[1]||'#b5174a'}">${gm.icon||''}</span><div><b>${esc(gm.title)}</b><small>${gm.custom?`لعبتك · ${AR(gm.qn)} سؤال`:'لعبة أساسية'}</small></div><div class="aa">${gm.custom?`<button class="ib sm" data-qe="${gm.qid}" aria-label="تعديل">${ICON.edit}</button><button class="ib sm" data-qd="${gm.qid}" aria-label="مسح">${ICON.del}</button>`:''}<label class="sw" aria-label="تظهر في القائمة"><input type="checkbox" data-hd="${gm.id}" ${hid.has(gm.id)?'':'checked'}><i></i></label></div></div>`).join('')}</div>`;
 $('#gnew').onclick=()=>{editing={quiz:{id:nid(),title:'',desc:'',color:0,who:'both',qs:[{q:'',o:['','','',''],a:0}]}};renderTab()};
 el.querySelector('.al').onclick=e=>{const a=e.target.closest('[data-qe]'),b=e.target.closest('[data-qd]'),u=e.target.closest('[data-up]'),w=e.target.closest('[data-dn]');
  if(u||w){const ids=Game.hooks.sort(Game.list).map(g=>g.id),id=(u||w).dataset.up||(u||w).dataset.dn,i=ids.indexOf(id),j=i+(u?-1:1);if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];
   sfx.tap();save(z=>{z.order=ids},'الترتيب اتحفظ').then(()=>{renderTab();Game.renderHome()});return}
  if(a){editing={quiz:JSON.parse(JSON.stringify(d.quizzes.find(q=>q.id===a.dataset.qe)))};renderTab()}
  if(b)confirmDel(()=>save(z=>{z.quizzes=z.quizzes.filter(q=>q.id!==b.dataset.qd)},'اتمسحت'))};
 el.querySelectorAll('[data-hd]').forEach(c=>c.onchange=()=>{sfx.tap();save(z=>{const s=new Set(z.hidden||[]);c.checked?s.delete(c.dataset.hd):s.add(c.dataset.hd);z.hidden=[...s]},c.checked?'هتظهر في القائمة':'اتخفت من القائمة')})}
const QCOL=[['#7048e8','#d6336c'],['#f76707','#c2255c'],['#1098ad','#5f3dc4'],['#2f9e44','#1864ab'],['#e8590c','#862e9c'],['#c2255c','#5c940d']];
function quizEditor(el,q){
 const sync=()=>{q.title=$('#qzt').value;q.desc=$('#qzd').value;q.who=segv(el,'who')||q.who;
  el.querySelectorAll('.qz-q').forEach((b,i)=>{const it=q.qs[i];it.q=b.querySelector('[data-q]').value;it.o=[...b.querySelectorAll('[data-o]')].map(x=>x.value)})};
 el.innerHTML=`<div class="card stack rise"><div class="row nw"><button class="ib" id="qzx" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button><h3 class="at" style="flex:1;margin:0">${D().quizzes.some(z=>z.id===q.id)?'تعديل اللعبة':'لعبة جديدة'}</h3></div>
  <input id="qzt" maxlength="24" placeholder="اسم اللعبة: فاكرة يوم..." value="${esc(q.title)}">
  <input id="qzd" maxlength="60" placeholder="وصف صغير يظهر في القائمة" value="${esc(q.desc||'')}">
  <div class="lbl">اللون</div><div class="sws">${QCOL.map((c,i)=>`<button type="button" data-c="${i}" class="${i===q.color?'on':''}" style="background:linear-gradient(135deg,${c[0]},${c[1]})" aria-label="لون ${i+1}"></button>`).join('')}</div>
  <div class="lbl">مين يجاوب؟</div>${seg('who',[['both','الاتنين يتسابقوا'],['1',nm(1)+' بس'],['0',nm(0)+' بس']],q.who)}</div>
  ${q.qs.map((it,i)=>`<div class="card stack qz-q rise" style="--i:${Math.min(i,6)};margin-top:12px"><div class="row nw"><b class="qz-n">${AR(i+1)}</b><input data-q maxlength="90" placeholder="السؤال" value="${esc(it.q)}"><button class="ib sm" data-rq="${i}" aria-label="شيل السؤال">${ICON.del}</button></div>
   ${[0,1,2,3].map(j=>`<div class="qz-o ${it.a===j?'ok':''}"><button type="button" class="rad" data-a="${i}:${j}" aria-label="دي الإجابة الصح"></button><input data-o maxlength="40" placeholder="${j<2?'اختيار '+AR(j+1):'اختيار '+AR(j+1)+' (اختياري)'}" value="${esc(it.o[j]||'')}"></div>`).join('')}
   <small class="mute">دوس على الدايرة جنب الإجابة الصح</small></div>`).join('')}
  <div class="row" style="margin-top:14px;justify-content:center"><button class="btn ghost" id="qzadd">${ICON.plus} سؤال</button><button class="btn gold" id="qzsave">احفظ اللعبة</button></div>`;
 el.querySelector('.sws').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;sfx.tap();q.color=+b.dataset.c;el.querySelectorAll('.sws button').forEach(x=>x.classList.toggle('on',x===b))};
 el.onclick=e=>{const r=e.target.closest('[data-a]'),rq=e.target.closest('[data-rq]');
  if(r){sync();const [i,j]=r.dataset.a.split(':').map(Number);q.qs[i].a=j;sfx.tap();quizEditor(el,q);wireSegs(el)}
  if(rq){sync();if(q.qs.length<2)return toast('لازم سؤال واحد على الأقل');q.qs.splice(+rq.dataset.rq,1);quizEditor(el,q);wireSegs(el)}};
 $('#qzx').onclick=()=>{editing=null;el.onclick=null;renderTab()};
 $('#qzadd').onclick=()=>{sync();q.qs.push({q:'',o:['','','',''],a:0});quizEditor(el,q);wireSegs(el);setTimeout(()=>{const l=el.querySelectorAll('[data-q]');l[l.length-1].focus()},50)};
 $('#qzsave').onclick=async()=>{sync();
  if(!q.title.trim())return toast('اكتب اسم اللعبة');
  const qs=q.qs.map(it=>{const o=it.o.map(s=>s.trim());const keep=o.map((s,j)=>[s,j]).filter(x=>x[0]);return{q:it.q.trim(),o:keep.map(x=>x[0]),a:keep.findIndex(x=>x[1]===it.a)}}).filter(it=>it.q||it.o.length);
  const bad=qs.findIndex(it=>!it.q||it.o.length<2||it.a<0);
  if(!qs.length)return toast('ضيف سؤال واحد على الأقل');
  if(bad>=0)return toast(`السؤال ${AR(bad+1)}: محتاج سؤال واختيارين والإجابة الصح`);
  const o={id:q.id,title:q.title.trim(),desc:q.desc.trim(),color:q.color,who:q.who,qs};
  el.onclick=null;editing=null;
  await save(z=>{const i=z.quizzes.findIndex(x=>x.id===o.id);i<0?z.quizzes.push(o):z.quizzes[i]=o},'اللعبة جاهزة في القائمة');renderTab()}}

/* --- الأمان --- */
function tSec(el,d){
 el.innerHTML=`<div class="card stack rise"><h3 class="at">باسورد الدخول</h3><p class="mute sm0">لو غيرته، الموبايلات اللي داخلة دلوقتي هتفضل داخلة، بس أي دخول جديد هيحتاج الباسورد الجديد.</p>
  <div class="pw"><input id="sp1" type="password" autocomplete="new-password" placeholder="الباسورد الجديد"><button type="button" class="eye"></button></div><div class="pw"><input id="sp2" type="password" autocomplete="new-password" placeholder="اكتبه تاني"><button type="button" class="eye"></button></div><button class="btn" id="spch">غيّر باسورد الدخول</button></div>
 <div class="card stack rise" style="--i:1;margin-top:14px"><h3 class="at">باسورد لوحة التحكم</h3><p class="mute sm0">${Vault.hasAdmin()?'موجود. اللي معاه باسورد الدخول بس مش هيقدر يفتح لوحة التحكم.':'مش موجود: أي حد داخل يقدر يفتح لوحة التحكم.'}</p>
  <div class="pw"><input id="sa1" type="password" autocomplete="new-password" placeholder="${Vault.hasAdmin()?'باسورد جديد للوحة التحكم':'باسورد للوحة التحكم'}"><button type="button" class="eye"></button></div><div class="row"><button class="btn" id="sach">احفظ</button>${Vault.hasAdmin()?'<button class="btn ghost sm" id="sarm">شيل الباسورد</button>':''}</div></div>
 <div class="card stack rise" style="--i:2;margin-top:14px"><h3 class="at">نسخة احتياطية</h3><p class="mute sm0">ملف فيه كل بياناتكم وصوركم متشفّرة. احفظه في Drive أو على الموبايل. لو حصل أي حاجة، ترجعه من صفحة الدخول بنفس الباسورد.</p>
  <button class="btn" id="sbk">نزّل نسخة احتياطية</button><button class="btn ghost sm" id="srp">الصور أو البيانات اختفت؟ ارفع اللي على الموبايل ده تاني</button></div>
 <div class="card stack rise" style="--i:3;margin-top:14px"><h3 class="at">اقفل الموقع على الباسورد ده</h3><p class="mute sm0">من غير القفل، أي حد يفتح اللينك يقدر يعمل مساحة تانية خاصة بيه (من غير ما يشوف حاجة عندكم). بالقفل، صفحة الدخول تقبل باسوردكم انت وبس. نزّل الملف ده وارفعه جنب index.html على GitHub.</p>
  <button class="btn ghost" id="slock">نزّل lock.json</button>${lockVid?`<p class="ok center sm0">${lockVid===LS.get('vs',{}).vid?'الموقع مقفول على باسوردكم ✓':'الموقع مقفول على باسورد قديم: نزّل الملف تاني وارفعه'}</p>`:''}</div>
 <div class="center" style="margin-top:16px"><button class="btn ghost sm" id="slo">تسجيل خروج</button></div>`;
 $('#spch').onclick=async()=>{const a=$('#sp1').value,b=$('#sp2').value;if(a.length<6)return toast('٦ حروف على الأقل');if(a!==b)return toast('الباسوردين مش زي بعض');
  const done=busy($('#spch'));try{await Vault.changePassword(a);done();sfx.good();modal(`<h3 class="center" style="font-size:24px">اتغيّر ✓</h3><p class="center mute">قول الباسورد الجديد للي بتحبها.${lockVid?' ونزّل lock.json تاني وارفعه، عشان القفل على الباسورد القديم.':''}</p>`)}catch(e){done();toast(e.message==='taken'?'الباسورد ده مستخدم، اختار غيره':'محصلش، جرّب تاني')}};
 $('#sach').onclick=async()=>{const a=$('#sa1').value;if(a.length<4)return toast('٤ حروف على الأقل');const done=busy($('#sach'));await Vault.setAdmin(a);done();adminOk=true;sfx.good();toast('اتحفظ')};
 const rm=$('#sarm');if(rm)rm.onclick=async()=>{await Vault.setAdmin(null);toast('اتشال')};
 $('#sbk').onclick=async()=>{const b=$('#sbk'),done=busy(b);try{const t=await Vault.backup((i,n)=>{b.innerHTML=`<span class="spin"></span> ${AR(i)}/${AR(n)}`});download(`justus-backup-${new Date().toISOString().slice(0,10)}.json`,t);sfx.good()}catch(e){toast('محصلش، جرّب تاني')}done()};
 $('#srp').onclick=async()=>{const n=await Vault.republish();toast(`اترفعت البيانات و${AR(n)} صورة`)};
 $('#slock').onclick=()=>{download('lock.json',Vault.lockFile());modal(`<h3 class="mt">ارفعه على GitHub</h3><ol class="steps"><li>افتح الريبو just-us على GitHub</li><li>Add file ثم Upload files</li><li>اختار lock.json اللي نزل دلوقتي وادوس Commit</li></ol><p class="mute">بعد دقيقة تقريباً الموقع يتقفل على باسوردكم.</p>`)};
 $('#slo').onclick=()=>$('#slogout').click()}

window.Admin={boot,openAdmin,openMemo,openAlbum,adminLabel,ICON,fillPhotos,view,save,item,confirmDel,seg,segv,wireSegs,busy,pickFile,uploadFiles,empty,nid,get tab(){return tab},get adminOk(){return adminOk}};
})();
