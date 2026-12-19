/* us.js — the everyday side of Just Us (window.Us): the home dashboard, question of the day,
   streak, moods, "come play" nudges, first-time tour and installing the app (PWA).

   Shared, durable room state (net.js keeps a copy on each phone and heals broker wipes):
     p.daily   q.<day>: {id, q}            the day's question once it is fixed (first answer or "change")
               a.<day>.<seat>: {t, at}     each seat writes only its own answer
     p.mood    <seat>: {e, at}             each seat writes only its own mood
     p.act     <day>: 1                    you played a game together that day (counts for the streak)
   <day> is the phone's local date, YYYY-MM-DD. */
(function(){
const {$,esc,LS,sfx,go,toast,modal,closeModal,heart,confetti}=UI;
const AR=n=>Number(n).toLocaleString('ar-EG');
const DAY=864e5;
const pad=n=>String(n).padStart(2,'0');
const dkey=(d=new Date())=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const dshift=(k,n)=>{const d=new Date(k+'T12:00:00');d.setDate(d.getDate()+n);return dkey(d)};
const dnum=k=>Math.round(new Date(k+'T12:00:00').getTime()/DAY);
const fday=k=>new Date(k+'T12:00:00').toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'});
const D=()=>Vault.doc;
const R=()=>Game.room;
const me=()=>{const r=R();return r?r.seat:LS.get('vseat',0)};
const ot=()=>1-me();
const nm=i=>(D()&&D().couple.names[i])||(i?'التانية':'الأول');
const male=i=>((D()&&D().couple.sex[i])||(i?'f':'m'))==='m';
const g=(s,i)=>String(s).replace(/\{([^|{}]*)\|([^{}]*)\}/g,(_,a,b)=>male(i)?a:b);
const st=sc=>{const r=R();return r?r.get(sc):{}};
const MOODS=['😍','🥰','😊','😴','🤒','😤','😢','🤯','🥱','🤩','😌','🫶'];

/* ---------------- relative time ---------------- */
function ago(t){if(!t)return'';const s=(Date.now()-t)/1000;
 if(s<90)return'من شوية';if(s<3600)return`من ${AR(Math.round(s/60))} دقيقة`;
 if(s<86400){const h=Math.round(s/3600);return h===1?'من ساعة':h===2?'من ساعتين':`من ${AR(h)} ساعات`}
 const d=Math.floor(s/86400);return d===1?'امبارح':d===2?'من يومين':`من ${AR(d)} أيام`}

/* ---------------- question of the day ---------------- */
let DQ=null;
async function loadDaily(){try{const c=await Game.content('daily');DQ=(c&&c.questions&&c.questions.length)?c.questions:null}catch(e){}
 if(!DQ)DQ=[{id:'d0',q:'إيه أحلى حاجة حصلت{لك|لِك} النهارده؟'},{id:'d1',q:'لو نقدر نسافر بكرة، نروح فين؟'}];return DQ}
function todayQ(day=dkey()){const s=st('p.daily');const fixed=s['q.'+day];if(fixed)return fixed;
 const L=DQ||[];if(!L.length)return{id:'',q:''};const q=L[((dnum(day)%L.length)+L.length)%L.length];return{id:q.id,q:q.q}}
const ans=(day,i)=>st('p.daily')[`a.${day}.${i}`]||null;
function answer(text,extra){const day=dkey(),q=todayQ(day);const p={[`a.${day}.${me()}`]:{t:text,at:Date.now(),...(extra||{})}};
 if(!st('p.daily')['q.'+day])p['q.'+day]=q;R().set('p.daily',p)}
function changeQ(){const day=dkey();if(ans(day,0)||ans(day,1))return toast('حد جاوب خلاص، مينفعش يتغير');
 const L=DQ||[];if(L.length<2)return;const cur=todayQ(day);let i=L.findIndex(q=>q.id===cur.id);i=(i+1+Math.floor(Math.random()*(L.length-1)))%L.length;
 R().set('p.daily',{['q.'+day]:{id:L[i].id,q:L[i].q}});sfx.flip()}

/* ---------------- streak ---------------- */
function dayDone(k){const a=st('p.act');return!!(a[k]||(ans(k,0)&&ans(k,1)))}
function streak(){let k=dkey();const today=dayDone(k);if(!today)k=dshift(k,-1);let n=0;while(dayDone(k)&&n<3650){n++;k=dshift(k,-1)}return{n,today}}
function markPlayed(){const r=R();if(!r||!r.online(r.other))return;const k=dkey();if(!st('p.act')[k])r.set('p.act',{[k]:1})}

/* the last 7 days as flames; an empty one is a dashed circle (no lonely "٠" that reads as a dot) */
function weekCard(){const s=streak(),t=dkey(),D7=[];for(let i=6;i>=0;i--)D7.push(dshift(t,-i));
 const wd=k=>new Date(k+'T12:00:00').toLocaleDateString('ar-EG',{weekday:'short'}).replace('ال','');
 return`<div class="us-wk card rise"><div class="us-wh"><span class="us-wi">${s.n?'🔥':'🌱'}</span><b>${s.n?`${AR(s.n)} ${s.n<=10&&s.n>2?'أيام':'يوم'} ورا بعض`:'ابدأوا الستريك النهارده'}</b></div>
  <div class="us-wd">${D7.map(k=>{const on=dayDone(k),td=k===t;return`<div class="${on?'on':''} ${td?'td':''}"><i>${on?'🔥':''}</i><small>${td?'النهارده':esc(wd(k))}</small></div>`}).join('')}</div>
  <small class="mute">${s.n?(s.today?'النهارده اتحسب، كملوا بكرة':'جاوبوا سؤال النهارده انتو الاتنين عشان الستريك ميقعش'):'جاوبوا سؤال النهارده انتو الاتنين، أو العبوا لعبة سوا، وأول شعلة تنور'}</small></div>`}

/* ---------------- dates ---------------- */
function nextDates(){const d=D(),t=new Date(dkey()+'T00:00:00'),out=[];if(!d)return out;
 const add=(title,s,yearly,emoji)=>{const o=s&&new Date(s+'T00:00:00');if(!o||isNaN(o))return;let n=new Date(o);if(yearly){n.setFullYear(t.getFullYear());if(n<t)n.setFullYear(t.getFullYear()+1)}if(n<t)return;out.push({title,emoji,days:Math.round((n-t)/DAY),years:yearly?n.getFullYear()-o.getFullYear():0})};
 if(d.couple.since)add('عيد حبنا',d.couple.since,true,'💞');
 (d.dates||[]).forEach(x=>add(x.t,x.d,x.y!==false,x.e||'🎉'));
 return out.sort((a,b)=>a.days-b.days)}

/* ---------------- home ---------------- */
let counted=false,celebrated='',lastDaily='';
function partnerCard(){const r=R(),o=ot(),p=r&&r.presence(o),on=r&&r.online(o);
 const mood=st('p.mood')[o],myMood=st('p.mood')[me()];
 const moodToday=m=>m&&m.at&&dkey(new Date(m.at))===dkey();
 const status=!r?'بنوصل...':on?(p&&p.at&&p.at!=='home'?((window.Look&&Look.label(p.at))?`في ${Look.label(p.at)} دلوقتي`:(male(o)?'بيلعب دلوقتي':'بتلعب دلوقتي')):'أونلاين دلوقتي'):(p&&p.t?`آخر ظهور ${ago(p.t)}`:(male(o)?'لسه مدخلش':'لسه مدخلتش'));
 return`<div class="us-pc card rise" style="--i:0">
  <div class="us-av" data-avs="${o}" style="--pc:var(--p${o})">${esc(nm(o).slice(0,1))}<span class="dot ${on?'on':''}"></span>${moodToday(mood)?`<span class="us-md pop">${esc(mood.e)}</span>`:''}</div>
  <div class="us-pi"><b>${esc(nm(o))}</b><small class="${on?'ok':''}">${esc(status)}</small>
   <button class="us-mymood" id="usmood">${moodToday(myMood)?`مودك: <span>${esc(myMood.e)}</span>`:'مودك النهارده إيه؟'}</button></div>
  <div class="us-act"><button class="btn sm us-ping" id="usping">${on?heart('#fff'):'<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2z"/></svg>'}${g(on?'{ناديله|نادي عليها}':'{ابعتله|ابعتلها}',o)}</button>
  <button class="btn ghost sm us-note" id="usnote"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>رسالة</button></div></div>`}
function hello(){const h=new Date().getHours(),m=me(),n=nm(m);
 const t=h<5?'لسه صاحي{|ة}':h<12?'صباح الخير':h<17?'يومك حلو':h<21?'مساء الخير':'سهران{|ة}';
 return`<p class="hello rise" style="--i:0">${esc(g(t,m))} يا ${esc(n)} ${h<12&&h>=5?'☀️':h<17?'🌤️':'🌙'}</p>`}
function statsRow(){const d=D(),since=d&&d.couple.since&&new Date(d.couple.since+'T00:00:00'),t=new Date(dkey()+'T00:00:00');
 const s=streak();let h='<div class="us-line rise" style="--i:1">';
 if(since&&since<=t){const n=Math.round((t-since)/DAY);h+=`<span class="us-lc"><b class="hx-n" data-n="${n}">${AR(counted?n:0)}</b> يوم مع بعض</span>`}
 h+=`<button class="us-lc ${s.n?'hot':''}" data-to="story">${s.n?`🔥 <b>${AR(s.n)}</b> ${s.n<=10&&s.n>2?'أيام':'يوم'} ورا بعض`:'🌱 ابدأوا الستريك النهارده'}</button>`;
 if(s.n&&!s.today)h+='<i class="us-warn">جاوبوا النهارده عشان ميقعش</i>';
 return h+'</div>'}
function dailyCard(){const day=dkey(),q=todayQ(day),a=[ans(day,0),ans(day,1)],m=me(),o=ot();
 const both=a[0]&&a[1];
 const dot=i=>`<i class="${a[i]?'ok':''}" style="--pc:var(--p${i})" title="${esc(nm(i))}"></i>`;
 return`<button class="us-dq1 rise" style="--i:2" id="usdq"><span class="us-dl1">سؤال النهارده</span><b>${esc(g(q.q,m))}</b><span class="us-dd">${dot(m)}${dot(o)}</span><span class="us-go1">${both?'الإجابات':a[m]?'مستني':'جاوب'}</span></button>`}
function datesStrip(){const L=nextDates().slice(0,4);if(!L.length)return'';
 return`<div class="us-dates rise" style="--i:4">${L.map(x=>{const yrs=x.years>0&&x.title==='عيد حبنا'?` (${AR(x.years)})`:'';
  return`<div class="us-dc ${x.days===0?'today':''}"><span class="em">${esc(x.emoji)}</span><b>${x.days===0?'النهارده':x.days===1?'بكرة':AR(x.days)}</b><small>${x.days>1?'يوم · ':''}${esc(x.title)}${yrs}</small></div>`}).join('')}</div>`}
function noteCard(){const d=D(),m=me();const notes=(d.notes||[]).filter(n=>n.to==null||n.to===2||n.to===m);if(!notes.length)return'';
 const n=notes[Math.floor(Date.now()/DAY)%notes.length];
 return`<div class="hx-note card rise" style="--i:5"><div class="hx-nl">${heart('#ff4d6d')} رسالة النهارده</div><p>${esc(g(n.t,m))}</p></div>`}
function tiles(){const d=D(),mc=(d.memories||[]).length,pc=(d.photos||[]).length,I=Admin.ICON;
 const T=[['memo',I.book,'ذكرياتنا',mc?AR(mc)+' ذكرى':'لسه فاضية'],['album',I.cam,'صورنا',pc?AR(pc)+' صورة':'لسه فاضية','tph']].concat(Us.extraTiles());
 return`<h3 class="sec-h1">قصتنا</h3><div class="hx-tiles sm">${T.map((t,i)=>`<button class="tile rise" style="--i:${14+i}" data-to="${t[0]}"><span class="ti ${t[4]||''}" ${t[4]?`id="${t[4]}"`:''}>${t[1]}</span><b>${t[2]}</b><small>${t[3]}</small></button>`).join('')}</div>`}

function renderHome(){const el=$('#homex'),d=D();if(!el||!d)return;
 const S=window.Shell;
 el.innerHTML=S?(R()?S.top()+(window.Dates?Dates.remCard():'')+dailyCard()+S.feel()+(window.Dates?Dates.card():'')+(window.Care?Care.card():'')+S.homeGames():'')+noteCard()+installBanner():hello()+(R()?partnerCard():'')+statsRow()+(R()?dailyCard():'')+datesStrip()+noteCard()+installBanner();
 const ht=$('#homet');if(ht)ht.innerHTML=tiles();
 const nx=nextDates()[0];if(nx&&nx.days===0&&celebrated!==nx.title){celebrated=nx.title;setTimeout(()=>confetti(160),600);toast(`النهارده ${nx.title} ${nx.emoji}`)}
 const cn=el.querySelector('.hx-n');if(cn&&!counted){counted=true;const N=+cn.dataset.n,t0=performance.now();const f=t=>{const k=Math.min(1,(t-t0)/1600);cn.textContent=AR(Math.round(N*(1-Math.pow(1-k,3))));if(k<1&&cn.isConnected)requestAnimationFrame(f)};requestAnimationFrame(f)}
 const last=(d.photos||[]).slice(-1)[0];if(last)Vault.photo(last.id).then(u=>{const t=$('#tph');if(u&&t){t.style.backgroundImage=`url('${u}')`;t.classList.add('has')}});
 Admin.adminLabel()}
function partial(){/* cheap refresh of the live parts while the home screen is open */
 if(!$('#home').classList.contains('on'))return;renderHome()}

function wireHome(){
 const onHome=e=>{
  const t=e.target.closest('[data-to]');if(t){sfx.tap();const k=t.dataset.to;if(k==='memo')Admin.openMemo();else if(k==='album')Admin.openAlbum();else Us.openTile(k);return}
  if(e.target.closest('#usdq')){sfx.tap();openDaily();return}
  if(e.target.closest('#usping')){ping();return}
  if(e.target.closest('#usnote')){window.Notes&&Notes.compose();return}
  if(e.target.closest('#usmood')){pickMood();return}
  if(e.target.closest('#usinst')){sfx.tap();install();return}
  if(e.target.closest('#usinstx')){LS.set('instx',1);partial();return}
 };$('#homex').addEventListener('click',onHome);$('#homet')&&$('#homet').addEventListener('click',onHome)}

/* ---------------- moods ---------------- */
function pickMood(){sfx.tap();modal(`<h3 class="mt center">${g('مود{ك|ِك} النهارده',me())}</h3><div class="us-moods">${MOODS.map(e=>`<button data-e="${e}">${e}</button>`).join('')}</div>`,[{t:'إلغاء',c:'ghost'}]);
 $('#modal .us-moods').onclick=e=>{const b=e.target.closest('[data-e]');if(!b||!R())return;R().set('p.mood',{[me()]:{e:b.dataset.e,at:Date.now()}});sfx.pop();UI.fly(b.dataset.e);closeModal()}}

/* ---------------- come play ---------------- */
let lastPing=0;
function siteUrl(){return location.origin+location.pathname}
function ping(){const r=R();if(!r)return;const o=ot();
 if(!r.online(o)){sfx.tap();open('https://wa.me/?text='+encodeURIComponent(g('{تعالى|تعالي} نلعب سوا ❤ ',o)+siteUrl()),'_blank','noopener');return}
 if(Date.now()-lastPing<15000)return toast('استنى شوية وابعت تاني');
 lastPing=Date.now();r.emit('app','ping',{});sfx.ping();toast(g('بعتنا{له|لها} ❤',o))}
function onPing(d,m){if(m.mine)return;const o=m.from;
 navigator.vibrate&&navigator.vibrate([180,90,180,90,320]);sfx.ping();setTimeout(sfx.ping,500);
 modal(`<div class="us-pingm"><div class="pulse">${heart('#fff')}</div><h3>${esc(nm(o))} ${g('{مستنيك|مستنياكي}',me())}</h3><p class="mute">${g('{عايز|عايزة}',o)} ${g('{يلعب|تلعب}',o)} معاك دلوقتي</p></div>`,
  [{t:g('{جاي|جاية}',me()),f:()=>R()&&R().emit('app','pong',{})},{t:'بعدين',c:'ghost'}])}
function onPong(d,m){if(m.mine)return;sfx.good();UI.fly('❤️');toast(`${nm(m.from)} ${g('{جاي|جاية}',m.from)} ❤`)}

/* ---------------- daily screen ---------------- */
let revealed='';
function openDaily(stay){renderDaily();if(!stay)go('daily')}
function renderDaily(){const el=$('#dailyb');if(!el)return;const day=dkey(),q=todayQ(day),m=me(),o=ot(),a=[ans(day,0),ans(day,1)],both=a[0]&&a[1];
 const card=i=>`<div class="us-ac ${both?'open':''}" style="--pc:var(--p${i})"><div class="in"><div class="f fr">${a[i]?'✓':'؟'}<small>${esc(nm(i))}</small></div><div class="f bk"><small>${esc(nm(i))}</small>${a[i]&&a[i].v?voiceBtn(a[i]):`<p>${a[i]?esc(a[i].t).replace(/\n/g,'<br>'):''}</p>`}</div></div></div>`;
 let h=`<div class="card us-today pop"><div class="us-dl">${heart('#ffc857')} ${esc(fday(day))}</div><h3 class="us-q">${esc(g(q.q,m))}</h3>`;
 if(!a[m])h+=`<textarea id="usa" maxlength="400" placeholder="${g('اكتب إجابت{ك|ك} بصراحة...',m)}">${esc(LS.get('dq.'+day,''))}</textarea>
  <div class="us-send"><button class="btn wide" id="usasend">ابعت</button><button class="btn ghost" id="usvoice" aria-label="رد بصوتك">🎤 رد بصوتك</button></div><p class="mute center sm0">${a[o]?`${esc(nm(o))} ${g('جاوب',o)}${male(o)?'':'ت'} ✓ ${g('جاوب{|ي}',m)} عشان تشوف إجابت${male(o)?'ه':'ها'}`:`إجابتك هتفضل مستخبية لحد ما ${esc(nm(o))} ${male(o)?'يجاوب':'تجاوب'}`}</p>
  ${!a[0]&&!a[1]?'<button class="linkb" id="uschg">غيّر السؤال</button>':''}`;
 else if(!both)h+=`${card(m)}<div class="us-wait"><div class="kn-dots"><i></i><i></i><i></i></div>${g('مستنيين {رد|رد}',o)} ${esc(nm(o))}</div>
  <button class="btn ghost wide" id="usnudge">${g('فكّر{ه|ها}',o)}</button>`;
 else h+=`<div class="us-pair">${card(m)}${card(o)}</div>`;
 h+=`</div>`;
 /* archive */
 const s=st('p.daily'),days=new Set();for(const k in s){const mm=/^a\.(\d{4}-\d\d-\d\d)\./.exec(k);if(mm&&mm[1]!==day)days.add(mm[1])}
 const L=[...days].sort().reverse();
 h+=`<h3 class="sec-t">اللي فات <small>${L.length?AR(L.length)+' يوم':''}</small></h3>`;
 h+=L.length?`<div class="us-arch">${L.map((k,i)=>{const x=[ans(k,0),ans(k,1)],qq=s['q.'+k]||todayQ(k),see=!!x[m];
  return`<div class="card us-ai rise" style="--i:${Math.min(i,8)}"><small class="mute">${esc(fday(k))}</small><b>${esc(g(qq.q,m))}</b>${[m,o].map(i=>`<div class="us-ar" style="--pc:var(--p${i})"><i></i><span>${esc(nm(i))}</span><p>${x[i]?(i===m||see?(x[i].v?voiceBtn(x[i]):esc(x[i].t)):'🔒 جاوب يومها عشان تشوف'):'<span class="mute">مجاوبش</span>'}</p></div>`).join('')}</div>`}).join('')}</div>`
  :'<p class="mute center">الإجابات القديمة هتتجمع هنا يوم بعد يوم.</p>';
 el.innerHTML=h;
 const ta=$('#usa');if(ta)ta.oninput=()=>LS.set('dq.'+day,ta.value);
 const sb=$('#usasend');if(sb)sb.onclick=()=>{const t=ta.value.trim();if(!t)return toast('اكتب إجابتك');answer(t);LS.del('dq.'+day);sfx.pop();markPlayed()};
 const cg=$('#uschg');if(cg)cg.onclick=changeQ;
 const vb=$('#usvoice');if(vb)vb.onclick=recordVoice;
 el.onclick=e=>{const b=e.target.closest('[data-voice]');if(b){e.stopPropagation();playVoice(b)}};
 const nd=$('#usnudge');if(nd)nd.onclick=()=>{const r=R();if(r&&r.online(o)){r.emit('app','nudge',{});toast(g('بعتنا{له|لها} ❤',o))}else open('https://wa.me/?text='+encodeURIComponent(g('{جاوب|جاوبي}',o)+' سؤال النهارده في Just Us ❤ '+siteUrl()),'_blank','noopener')};
 if(both&&revealed!==day){revealed=day;setTimeout(()=>{sfx.good();confetti(90,.5,.3)},500)}
 else if(both)el.querySelectorAll('.us-ac').forEach(c=>c.classList.add('open'))}
/* ---------------- answer with your voice ---------------- */
const VMAX=20;
function voiceBtn(a){return`<button type="button" class="us-vb" data-voice="${esc(a.v)}"><span class="pl">▶</span><span class="wv"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><small>${AR(Math.max(1,Math.round(a.d||0)))} ث</small></button>`}
let playing=null;
async function playVoice(b){const id=b.dataset.voice;if(playing){playing.a.pause();playing.b.classList.remove('on');if(playing.b===b){playing=null;return}}
 b.classList.add('load');const u=await R().getAsset(id,15000);b.classList.remove('load');
 if(!u)return toast('الصوت لسه بيوصل، جرّب كمان شوية');
 const a=new Audio(u);playing={a,b};b.classList.add('on');a.onended=()=>{b.classList.remove('on');playing=null};
 a.play().catch(()=>{b.classList.remove('on');playing=null;toast('مش قادرين نشغّل الصوت')})}
function recordVoice(){if(!navigator.mediaDevices||!window.MediaRecorder)return toast('الموبايل ده مش بيسجل صوت من المتصفح');sfx.tap();
 let rec=null,chunks=[],t0=0,tick=null,blob=null,stream=null,secs=0;
 const box=()=>document.querySelector('#modal .us-rec');
 const stop=()=>{try{rec&&rec.state!=='inactive'&&rec.stop()}catch(e){}clearInterval(tick);if(stream)stream.getTracks().forEach(t=>t.stop())};
 const paint=st=>{const b=box();if(!b)return;b.dataset.st=st;b.querySelector('.us-rt').textContent=st==='rec'?`${AR(secs)} / ${AR(VMAX)} ث`:st==='done'?`${AR(Math.max(1,Math.round(secs)))} ث`:'دوس وسجّل (لحد ٢٠ ثانية)'};
 modal(`<h3 class="mt center">رد بصوتك 🎤</h3><p class="mute center" style="margin:-4px 0 10px;font-size:14px">${esc(g(todayQ().q,me()))}</p>
  <div class="us-rec" data-st="idle"><button type="button" class="us-mic" aria-label="سجّل"><span></span></button><div class="us-rt"></div><button type="button" class="linkb us-play" hidden>▶ اسمع قبل ما تبعت</button></div>`,
  [{t:'ابعت',keep:true,f:async()=>{if(!blob)return toast('سجّل الأول');const u=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(blob)});
     if(u.length>400000)return toast('التسجيل طويل، سجّل أقصر');const id=R().putAsset(u);answer('🎤 رسالة صوتية',{v:id,d:secs});LS.del('dq.'+dkey());closeModal();sfx.pop();markPlayed()}},
   {t:'إلغاء',c:'ghost',f:stop}]);
 paint('idle');
 const b=box();
 b.querySelector('.us-mic').onclick=async()=>{
  if(rec&&rec.state==='recording'){stop();return}
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){toast('محتاجين إذن المايك');return}
  const type=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
  try{rec=new MediaRecorder(stream,type?{mimeType:type,audioBitsPerSecond:16000}:{audioBitsPerSecond:16000})}catch(e){rec=new MediaRecorder(stream)}
  chunks=[];blob=null;rec.ondataavailable=e=>e.data&&e.data.size&&chunks.push(e.data);
  rec.onstop=()=>{blob=new Blob(chunks,{type:rec.mimeType||type||'audio/webm'});secs=(performance.now()-t0)/1000;paint('done');const p=box()&&box().querySelector('.us-play');if(p)p.hidden=false};
  rec.start();t0=performance.now();secs=0;paint('rec');sfx.tick();
  tick=setInterval(()=>{secs=Math.floor((performance.now()-t0)/1000);if(secs>=VMAX)stop();else paint('rec')},250)};
 b.querySelector('.us-play').onclick=()=>{if(blob){const a=new Audio(URL.createObjectURL(blob));a.play().catch(()=>{})}}}

function onNudge(d,m){if(m.mine)return;sfx.ping();navigator.vibrate&&navigator.vibrate([120,60,120]);
 modal(`<div class="us-pingm"><div class="pulse">${heart('#fff')}</div><h3>${esc(nm(m.from))} ${g('جاوب',m.from)}${male(m.from)?'':'ت'} سؤال النهارده</h3><p class="mute">${g('جاوب{|ي}',me())} عشان تشوفوا إجابات بعض</p></div>`,[{t:'يلا',f:()=>openDaily()},{t:'بعدين',c:'ghost'}])}

/* ---------------- first-time tour ---------------- */
function tour(force){if(!force&&LS.get('tour1',0))return;if(!force&&$('#modal').classList.contains('on'))return setTimeout(()=>tour(),1500);LS.set('tour1',1);const o=ot();
 const S=[['💞',`أهلاً ${esc(nm(me()))}`,`دي مساحتكم انتو الاتنين بس. كل واحد بيلعب من موبايله، وأي حاجة بتعملوها بتظهر عند التاني في نفس اللحظة.`],
  ['☀️','كل يوم سؤال',`جاوب على سؤال النهارده، وإجابتك تفضل مستخبية لحد ما ${esc(nm(o))} ${male(o)?'يجاوب':'تجاوب'}. جاوبوا كل يوم عشان الـ🔥 يكبر.`],
  ['🎮','يلا نلعب',`اختار لعبة وهتتفتح عندكم انتو الاتنين. لو ${esc(nm(o))} مش فاتح${male(o)?'':'ة'}، دوس «${g('{ابعتله|ابعتلها}',o)}» ويوصله لينك على واتساب.`]];
 let i=0;const show=()=>{const s=S[i];modal(`<div class="us-tour pop" key="${i}"><div class="em">${s[0]}</div><h3>${s[1]}</h3><p class="mute">${s[2]}</p><div class="us-dots">${S.map((_,j)=>`<i class="${j===i?'on':''}"></i>`).join('')}</div></div>`,
  i<S.length-1?[{t:'التالي',keep:true,f:()=>{i++;sfx.flip();show()}},{t:'تخطّي',c:'ghost'}]:[{t:'يلا بينا',f:()=>{sfx.win();confetti(100)}}])};show()}

/* ---------------- install (PWA) ---------------- */
let deferred=null;const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const ios=()=>/iphone|ipad|ipod/i.test(navigator.userAgent);
function installBanner(){if(standalone()||LS.get('instx',0)||!(deferred||ios()))return'';
 return`<div class="us-inst card rise" style="--i:5"><span class="em">📲</span><div><b>نزّلها على الموبايل</b><small class="mute">أيقونة على الشاشة وتفتح كأنها أبلكيشن</small></div><button class="btn sm" id="usinst">ثبّت</button><button class="ib sm" id="usinstx" aria-label="مش دلوقتي">×</button></div>`}
async function install(){
 if(standalone())return toast('اللعبة متثبتة خلاص ✓');
 if(deferred){deferred.prompt();const r=await deferred.userChoice;deferred=null;if(r&&r.outcome==='accepted'){sfx.win();toast('اتثبتت ❤')}partial();return}
 modal(`<h3 class="mt center">ثبّتها على الموبايل</h3><ol class="steps">${ios()?'<li>افتح الموقع من Safari</li><li>دوس زرار المشاركة <b>⬆︎</b> اللي تحت</li><li>اختار <b>Add to Home Screen</b> (إضافة إلى الشاشة الرئيسية)</li>':'<li>افتح الموقع من Chrome</li><li>دوس على التلات نقط ⋮ فوق</li><li>اختار <b>Install app</b> أو <b>Add to Home screen</b></li>'}</ol>`)}
function wirePWA(){
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;partial()});
 addEventListener('appinstalled',()=>{deferred=null;LS.set('instx',1);partial()});
 if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost')&&!/net=local/.test(location.search))
  navigator.serviceWorker.register('sw.js').catch(()=>{});
}

/* ---------------- look & sound (settings) ---------------- */
const TH={rose:['#e9a7ad','#3a2830'],sky:['#4dabf7','#1971c2'],gold:['#ffa94d','#e8590c'],night:['#9775fa','#6741d9'],day:['#fff0f3','#ffc9d6']};
function wireLook(){const th=$('#sthemes');if(!th)return;
 const paint=()=>{const cur=LS.get('theme','rose');th.innerHTML=Object.keys(TH).map(k=>`<button type="button" data-t="${k}" class="${k===cur?'on':''}" style="--a:${TH[k][0]};--b:${TH[k][1]}"><i></i>${UI.THEMES[k]}</button>`).join('');
  const z=String(LS.get('zoom',1));$('#szoom').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.z===z));
  $('#svol').value=LS.get('sound',true)?LS.get('vol',.8):0;$('#smus').value=LS.get('mvol',0);$('#shap').checked=LS.get('haptic',true)};
 paint();
 th.onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;UI.setTheme(b.dataset.t);if(R())R().set('p.prefs',{theme:b.dataset.t});sfx.pop();paint()};
 $('#szoom').onclick=e=>{const b=e.target.closest('[data-z]');if(!b)return;UI.setZoom(+b.dataset.z);sfx.tap();paint()};
 $('#svol').oninput=e=>{const v=+e.target.value;LS.set('vol',v);LS.set('sound',v>0);Game.renderHome&&Game.renderHome()};
 $('#svol').onchange=()=>sfx.good();
 $('#smus').oninput=e=>UI.music.set(+e.target.value);
 $('#shap').onchange=e=>{LS.set('haptic',e.target.checked);sfx.tap()};
 $('#setBtn').addEventListener('click',paint)}

/* ---------------- room hookup ---------------- */
let unsubs=[];
function onRoom(r){unsubs.forEach(u=>u());unsubs=[
 r.watch('p.daily',()=>{partial();if($('#daily').classList.contains('on'))renderDaily()}),
 r.watch('p.mood',(s,keys,mine)=>{partial();if(!mine&&keys.includes(String(ot()))){const m=s[ot()];if(m){UI.fly(m.e);toast(`${nm(ot())}: ${m.e}`)}}}),
 r.watch('p.act',partial),
 r.onPresence(partial),
 r.on('app','ping',onPing),r.on('app','pong',onPong),r.on('app','nudge',onNudge)
 ];Us.extraRoom(r).forEach(u=>unsubs.push(u));
 setTimeout(()=>tour(),700)}
function onGameOpen(){markPlayed()}

async function boot(){wireHome();wirePWA();await loadDaily();
 $('#sinstall')&&($('#sinstall').onclick=()=>{sfx.tap();install()});
 $('#stour')&&($('#stour').onclick=()=>{sfx.tap();tour(true)});
 wireLook();
 /* a new day while the app is open */
 setInterval(()=>{const k=dkey();if(k!==lastDaily){lastDaily=k;partial()}},60000);lastDaily=dkey()}

window.Us={ping,boot,renderHome,onRoom,onGameOpen,openDaily,dayDone,weekCard,dkey,dshift,fday,ago,nm,male,g,me,ot,st,streak,nextDates,loadDaily,
 /* filled in by later features (story, rewards...) */
 extraTiles:()=>[],extraRoom:()=>[],openTile:()=>{}};
})();
