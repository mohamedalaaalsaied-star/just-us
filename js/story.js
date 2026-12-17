/* story.js — "قصتنا" and what grows with you (window.Story):
   the shared timeline, letters that open later, our bucket list, hearts + coupons + surprises,
   badges, stats, and the unified result sheet (with a shareable picture) that games open via ctx.done().

   Durable room state (see GAME_API.md):
     p.log      <resultId>: {g, t, at, w, sc, pct, note, h, q}   one per finished game (q = quiet: no sheet, not on the timeline)
     p.letters  <id>: {by, to, t, open, at}    o.<id>: openedAt (written only by the receiver)
     p.bucket   <id>: {t, by, at, done, doneBy}   (null = deleted)
     p.coupons  b.<id>: {r, by, at, cost, t, e, used}   (only the buyer writes it)
   Rewards on sale come from the dashboard (Vault doc .rewards) plus a few built-in ones.
   Hearts are never stored as a number: they are counted from the log, answered days and dreams done,
   minus what coupons cost, so two phones can never overwrite each other's hearts. */
(function(){
const {$,esc,LS,sfx,go,toast,modal,closeModal,heart,confetti}=UI;
const AR=n=>Number(n).toLocaleString('ar-EG');
const DAY=864e5;
const R=()=>Game.room;
const D=()=>Vault.doc;
const st=sc=>{const r=R();return r?r.get(sc):{}};
const {nm,male,g,me,ot,dkey}=Us;
const nid=()=>Net.uid(8);
const fdt=t=>new Date(t).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'});
const fdtm=t=>new Date(t).toLocaleString('ar-EG',{weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit'});
const ICON={
 story:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M12 7h6M6 12h6M12 17h5"/><circle cx="12" cy="3.5" r="1.2" fill="currentColor"/></svg>',
 letter:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>',
 dream:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>',
 gift:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="8.5" width="17" height="12" rx="2"/><path d="M2.5 8.5h19v4h-19zM12 8.5v12M12 8.5C10 4 6 4.5 7 7s5 1.5 5 1.5S17 9.5 17 7s-3-3-5 1.5"/></svg>'
};

/* ================= built-in rewards ================= */
const BASE_REWARDS=[
 {id:'b_movie',e:'🎬',t:'فيلم من اختيارك',cost:40},
 {id:'b_food',e:'🍕',t:'أكلة على حسابي',cost:80},
 {id:'b_out',e:'🌙',t:'خروجة على حسابي',cost:150},
 {id:'b_win',e:'🏳️',t:'تكسب أي خناقة صغيرة',cost:60},
 {id:'b_song',e:'🎤',t:'أغنية بصوتي ليك',cost:50},
 {id:'b_call',e:'📞',t:'مكالمة طويلة من غير موبايل تاني',cost:30},
 {id:'b_yes',e:'✅',t:'«حاضر» لأي طلب (معقول)',cost:120}
];
const rewards=()=>((D()&&D().rewards)||[]).map(r=>({...r,custom:true})).concat(BASE_REWARDS);

/* ================= counting ================= */
function logs(){const L=st('p.log'),o=[];for(const k in L)if(L[k])o.push({id:k,...L[k]});return o.sort((a,b)=>a.at-b.at)}
function bothDays(){const s=st('p.daily'),d=new Set();for(const k in s){const m=/^a\.(\d{4}-\d\d-\d\d)\.([01])$/.exec(k);if(m&&s[`a.${m[1]}.${1-m[2]}`])d.add(m[1])}return d.size}
function dreams(){const s=st('p.bucket'),o=[];for(const k in s)if(s[k])o.push({id:k,...s[k]});return o.sort((a,b)=>(a.done?1:0)-(b.done?1:0)||b.at-a.at)}
function letters(){const s=st('p.letters'),o=[];for(const k in s)if(s[k]&&!k.startsWith('o.'))o.push({id:k,...s[k],opened:s['o.'+k]||null});return o.sort((a,b)=>b.open-a.open)}
function buys(){const s=st('p.coupons'),o=[];for(const k in s)if(s[k]&&k.startsWith('b.'))o.push({id:k,...s[k]});return o.sort((a,b)=>b.at-a.at)}
function hearts(){const L=logs();const earned=L.reduce((n,x)=>n+(x.h||0),0)+bothDays()*5+dreams().filter(x=>x.done).length*10;
 const spent=buys().reduce((n,x)=>n+(x.cost||0),0);return{earned,spent,left:Math.max(0,earned-spent)}}
function maxStreak(){const a=st('p.act'),s=st('p.daily'),days=new Set(Object.keys(a).filter(k=>a[k]));
 for(const k in s){const m=/^a\.(\d{4}-\d\d-\d\d)\.([01])$/.exec(k);if(m&&s[`a.${m[1]}.${1-m[2]}`])days.add(m[1])}
 const L=[...days].sort();let best=0,run=0,prev=null;for(const k of L){run=prev&&Us.dshift(prev,1)===k?run+1:1;best=Math.max(best,run);prev=k}return Math.max(best,Us.streak().n)}
function stats(){const L=logs(),by={};L.forEach(x=>{by[x.g]=(by[x.g]||0)+1});
 const wins=[0,0];L.forEach(x=>{if(x.w===0||x.w===1)wins[x.w]++});
 return{games:L.filter(x=>!x.q).length,all:L.length,by,wins,days:bothDays(),streak:maxStreak(),dreams:dreams().filter(x=>x.done).length,
  letters:letters().length,treasure:L.some(x=>x.g==='treasure'),wyr:L.filter(x=>x.g==='wyr'&&x.pct!=null),hearts:hearts().earned,
  coupons:buys().length}}

/* ================= badges ================= */
const BADGES=[
 ['first','🎮','أول لعبة','لعبتوا أول لعبة سوا',s=>s.games>=1],
 ['g10','🕹️','١٠ ألعاب','خلّصتوا ١٠ ألعاب',s=>s.games>=10],
 ['g50','🏆','٥٠ لعبة','خلّصتوا ٥٠ لعبة',s=>s.games>=50],
 ['d1','☀️','أول سؤال','جاوبتوا أول سؤال يوم',s=>s.days>=1],
 ['d30','📖','٣٠ سؤال','٣٠ يوم جاوبتوا فيهم الاتنين',s=>s.days>=30],
 ['d100','💯','١٠٠ سؤال','١٠٠ يوم جاوبتوا فيهم الاتنين',s=>s.days>=100],
 ['s7','🔥','أسبوع ورا بعض','٧ أيام ورا بعض',s=>s.streak>=7],
 ['s30','🌋','شهر ورا بعض','٣٠ يوم ورا بعض',s=>s.streak>=30],
 ['tr','🗝️','صيادين كنوز','خلّصتوا رحلة الكنز',s=>s.treasure],
 ['twin','💞','توأم روح','٨٠٪ أو أكتر في لو خيّروك',s=>s.wyr.some(x=>x.pct>=80)],
 ['dr1','⭐','أول حلم','حققتوا أول حاجة من قايمة أحلامنا',s=>s.dreams>=1],
 ['dr5','🌠','٥ أحلام','حققتوا ٥ أحلام',s=>s.dreams>=5],
 ['lt','💌','ساعي البريد','بعتوا أول رسالة متأجلة',s=>s.letters>=1],
 ['h500','💖','٥٠٠ قلب','جمعتوا ٥٠٠ قلب',s=>s.hearts>=500],
 ['cp','🎟️','أول كوبون','اشتريتوا أول كوبون',s=>s.coupons>=1]
];
function earnedBadges(){const s=stats();return BADGES.filter(b=>b[4](s)).map(b=>b[0])}
let badgeT=null,hold=0;
function checkBadges(){clearTimeout(badgeT);badgeT=setTimeout(()=>{if(Date.now()<hold||$('#sheet').classList.contains('on')||$('#modal').classList.contains('on'))return checkBadges();const seen=new Set(LS.get('badges',null)||[]),now=earnedBadges();
 if(LS.get('badges',null)==null){LS.set('badges',now);return}  /* first run on this phone: don't celebrate old ones */
 const fresh=now.filter(id=>!seen.has(id));if(!fresh.length)return;LS.set('badges',now);
 const b=BADGES.find(x=>x[0]===fresh[0]);sfx.win();confetti(140);
 modal(`<div class="st-bm"><div class="st-bdg big">${b[1]}</div><small class="mute">وسام جديد</small><h3>${b[2]}</h3><p class="mute">${b[3]}</p></div>`,[{t:'❤',f:()=>{}},{t:'كل الأوسمة',c:'ghost',f:()=>openStory('badges')}])},2500)}

/* ================= results (ctx.done) ================= */
const GH={talk:5,know:15,wyr:12,memory:15,treasure:40,quiz:10,draw:12,sent:10,ladder:20,lie:12,emoji:10,speed:10,date:10,song:12};
function record(def,r){const room=R();if(!room||!r)return;const id=(r.id||def.id+'.'+Date.now()).replace(/[\/\s]/g,'_').slice(0,60);
 const g0=def.custom?'quiz':def.id;
 if(!st('p.log')[id]){const h=r.h!=null?r.h:(GH[g0]||10)+(r.pct>=80?5:0);
  room.set('p.log',{[id]:{g:g0,t:r.title||def.title,at:Date.now(),w:r.w??null,sc:r.sc||null,pct:r.pct??null,note:r.note||'',h,q:r.quiet?1:0,gt:def.title}})}
 if(!r.quiet&&!LS.get('sheet.'+id,0)){LS.set('sheet.'+id,1);hold=Date.now()+(r.delay??2600)+800;setTimeout(()=>{if(Game.active===def.id)sheet(def,r,id)},r.delay??2600)}}
function sheet(def,r,id){const x=st('p.log')[id]||{h:0};const w=r.w,sc=r.sc;
 const head=r.title||(w===0||w===1?`${nm(w)} ${male(w)?'كسب':'كسبت'}`:r.pct!=null?`توافقكم ${AR(r.pct)}٪`:'خلّصتوا!');
 const el=$('#sheet');el.innerHTML=`<div class="st-sh"><i class="grab"></i><div class="st-shg" style="--c1:${def.colors?.[0]||'#ff4d6d'};--c2:${def.colors?.[1]||'#b5174a'}">${def.icon||heart('#fff')}</div>
  <small class="mute">${esc(def.title)}</small><h3>${esc(head)}</h3>
  ${sc?`<div class="st-shs"><b style="color:var(--p0)">${AR(sc[0])}</b><span>${esc(nm(0))}</span><i>ضد</i><span>${esc(nm(1))}</span><b style="color:var(--p1)">${AR(sc[1])}</b></div>`:''}
  ${r.note?`<p class="mute">${esc(r.note)}</p>`:''}
  <div class="st-earn pop">+${AR(x.h||0)} ${heart('#ff4d6d')}</div>
  <div class="row" style="justify-content:center"><button class="btn sm" id="stshare">📸 شير صورة</button><button class="btn ghost sm" id="ststory">قصتنا</button><button class="btn ghost sm" id="stclose">تمام</button></div></div>`;
 el.classList.add('on');sfx.pop();
 const close=()=>el.classList.remove('on');
 el.onclick=e=>{if(e.target===el)close()};
 $('#stclose').onclick=close;$('#ststory').onclick=()=>{close();Game.room&&Game.room.set('app',{game:null});setTimeout(()=>openStory(),400)};
 $('#stshare').onclick=()=>shareImg({game:def.title,head,sc,note:r.note,pct:r.pct,c1:def.colors?.[0],c2:def.colors?.[1]})}

/* share card: a 1080x1350 picture of the result */
async function shareImg(o){try{await document.fonts.ready}catch(e){}
 const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 const bg=x.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#3b0f22');bg.addColorStop(1,'#16070d');x.fillStyle=bg;x.fillRect(0,0,W,H);
 const gl=x.createRadialGradient(W*.8,H*.1,10,W*.8,H*.1,W);gl.addColorStop(0,(o.c1||'#ff4d6d')+'99');gl.addColorStop(1,'transparent');x.fillStyle=gl;x.fillRect(0,0,W,H);
 const hp=(px,py,s,col,a)=>{x.save();x.globalAlpha=a;x.fillStyle=col;x.translate(px,py);x.scale(s/24,s/24);x.fill(new Path2D('M12 21C6 16.6 2 13.2 2 8.6 2 5.5 4.4 3 7.4 3c1.9 0 3.6 1 4.6 2.6C13 4 14.7 3 16.6 3 19.6 3 22 5.5 22 8.6c0 4.6-4 8-10 12.4z'));x.restore()};
 const rr=UI.seeded(o.head||'x');for(let i=0;i<26;i++)hp(rr()*W,rr()*H,30+rr()*70,rr()<.3?'#ffc857':'#ff6b88',.08+rr()*.12);
 x.textAlign='center';x.direction='rtl';
 hp(W/2-90,120,180,'#ff4d6d',1);
 x.fillStyle='#fff';x.font='110px Lalezar, Cairo, sans-serif';x.fillText('Just Us',W/2,420);
 x.fillStyle='#e0aab8';x.font='700 44px Cairo, sans-serif';x.fillText(o.game||'',W/2,500);
 x.fillStyle='#ffc857';x.font='96px Lalezar, Cairo, sans-serif';
 const words=String(o.head||'').split(' ');let line='',y=660;for(const w of words){const t=line?line+' '+w:w;if(x.measureText(t).width>W-140&&line){x.fillText(line,W/2,y);y+=110;line=w}else line=t}x.fillText(line,W/2,y);
 y+=130;
 if(o.sc){x.font='150px Lalezar, Cairo, sans-serif';x.fillStyle='#ffc857';x.fillText(AR(o.sc[0]),W*.72,y+40);x.fillStyle='#ff6b8b';x.fillText(AR(o.sc[1]),W*.28,y+40);
  x.fillStyle='#fff';x.font='800 46px Cairo, sans-serif';x.fillText(nm(0),W*.72,y+120);x.fillText(nm(1),W*.28,y+120);x.fillStyle='#e0aab8';x.font='60px Lalezar, sans-serif';x.fillText('ضد',W/2,y+20);y+=200}
 x.fillStyle='#fff4f6';x.font='800 50px Cairo, sans-serif';x.fillText(`${nm(0)} ❤ ${nm(1)}`,W/2,H-170);
 x.fillStyle='#e0aab8';x.font='600 36px Cairo, sans-serif';x.fillText(fdt(Date.now()),W/2,H-110);
 const blob=await new Promise(r=>c.toBlob(r,'image/png'));const file=new File([blob],'justus.png',{type:'image/png'});
 if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Just Us'});return}catch(e){if(e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='justus.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},800);toast('الصورة نزلت')}

/* ================= story page ================= */
let sTab='tl';
function openStory(t,stay){if(t)sTab=t;renderStory();if(!stay)go('story')}
function renderStory(){const el=$('#storyb');if(!el||!D())return;const s=stats(),h=hearts();
 const N=n=>n?`<b>${AR(n)}</b>`:'<b class="z">لسه</b>';
 el.innerHTML=`<div class="st-top rise"><div>${N(h.left)}<small>${heart('#ff4d6d')} قلب</small></div><div>${N(s.games)}<small>لعبة</small></div><div>${N(s.days)}<small>سؤال يوم</small></div><div>${N(s.streak)}<small>🔥 أطول ستريك</small></div></div>${Us.weekCard()}
  <div class="tabs sub">${[['tl','التايم لاين'],['badges','الأوسمة'],['stats','إحصائيات']].map(([k,t])=>`<button class="${k===sTab?'on':''}" data-st="${k}">${t}</button>`).join('')}</div><div id="stbody"></div>`;
 el.querySelector('.tabs').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;sfx.tap();sTab=b.dataset.st;renderStory()};
 ({tl:tTimeline,badges:tBadges,stats:tStats})[sTab]($('#stbody'),s)}
function tTimeline(el){const d=D(),T=[],today=dkey();
 if(d.couple.since)T.push({k:d.couple.since,ic:'💞',t:'بداية الحكاية',s:d.couple.story?d.couple.story.slice(0,120):'',big:1});
 (d.memories||[]).forEach(m=>{if(m.d)T.push({k:m.d,ic:'📸',t:m.t,s:m.m?m.m.slice(0,110):'',ph:(m.ph||[])[0],mem:m.id})});
 (d.dates||[]).forEach(x=>{if(x.d&&x.d<=today&&x.y===false)T.push({k:x.d,ic:x.e||'🎉',t:x.t})});
 logs().filter(x=>!x.q).forEach(x=>{const w=x.w===0||x.w===1?` · ${nm(x.w)} ${male(x.w)?'كسب':'كسبت'}`:'';T.push({k:dkey(new Date(x.at)),ic:'🎮',t:x.t||x.gt,s:(x.sc?`${AR(x.sc[0])} - ${AR(x.sc[1])}`:x.pct!=null?`توافق ${AR(x.pct)}٪`:'')+w,small:1})});
 dreams().filter(x=>x.done).forEach(x=>T.push({k:dkey(new Date(x.done)),ic:'⭐',t:'حققنا حلم: '+x.t}));
 letters().filter(x=>x.opened).forEach(x=>T.push({k:dkey(new Date(x.opened)),ic:'💌',t:`رسالة من ${nm(x.by)} لـ${nm(x.to)}`,small:1}));
 T.sort((a,b)=>b.k.localeCompare(a.k));
 if(!T.length){el.innerHTML=Admin.empty('قصتكم لسه بتبدأ','العبوا، جاوبوا سؤال اليوم، وضيفوا ذكريات، وكل حاجة هتتجمع هنا بتاريخها.');return}
 let mon='',h='<div class="tl st-tl">';
 T.forEach((x,i)=>{const mk=x.k.slice(0,7);if(mk!==mon){mon=mk;h+=`<div class="st-mon">${new Date(x.k+'T12:00:00').toLocaleDateString('ar-EG',{month:'long',year:'numeric'})}</div>`}
  h+=`<article class="tl-i rise ${x.small?'st-sm':''}" style="--i:${Math.min(i,8)}"><span class="tl-dot"></span><div class="card tl-c ${x.big?'st-big':''}" ${x.mem?`data-mem="${x.mem}"`:''}>
   <div class="st-ti"><span class="st-ic">${x.ic}</span><div><small class="mute">${esc(new Date(x.k+'T12:00:00').toLocaleDateString('ar-EG',{day:'numeric',month:'long'}))}</small><h3>${esc(x.t)}</h3></div>${x.ph?`<span class="ph st-ph" data-pid="${x.ph}"></span>`:''}</div>${x.s?`<p>${esc(x.s)}</p>`:''}</div></article>`});
 el.innerHTML=h+'</div>';Admin.fillPhotos(el);
 el.onclick=e=>{const m=e.target.closest('[data-mem]');if(m){sfx.tap();Admin.openMemo()}}}
function tBadges(el){const got=new Set(earnedBadges());
 el.innerHTML=`<p class="mute center sm0" style="margin-bottom:12px">${AR(got.size)} من ${AR(BADGES.length)} وسام</p><div class="st-bg">${BADGES.map((b,i)=>`<div class="st-b rise ${got.has(b[0])?'on':''}" style="--i:${Math.min(i,10)}"><div class="st-bdg">${got.has(b[0])?b[1]:'🔒'}</div><b>${b[2]}</b><small>${b[3]}</small></div>`).join('')}</div>`}
function tStats(el,s){const GN={talk:'أسئلة نتكلم فيها',know:'مين يعرف التاني',wyr:'لو خيّروك',memory:'ذكرياتنا',treasure:'رحلة الكنز',quiz:'ألعابك',wheel:'تحديات العجلة',draw:'ارسم وخمّن',sent:'كمّل الجملة',ladder:'سلم الحب',lie:'صح ولا غلط',emoji:'إيموجي فيلم',speed:'تحدي السرعة',date:'خطة خروجة',song:'أغنيتنا'};
 const by=Object.entries(s.by).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...by.map(x=>x[1]));
 const wy=s.wyr.slice(-12);
 el.innerHTML=`<div class="card stack rise"><h3 class="at">مين بيكسب أكتر</h3><div class="st-vs"><div style="--pc:var(--p0)"><b>${AR(s.wins[0])}</b><span>${esc(nm(0))}</span></div><div style="--pc:var(--p1)"><b>${AR(s.wins[1])}</b><span>${esc(nm(1))}</span></div></div>
  <div class="st-wbar"><i style="flex:${s.wins[0]||.01};background:var(--p0)"></i><i style="flex:${s.wins[1]||.01};background:var(--p1)"></i></div></div>
  <div class="card stack rise" style="--i:1;margin-top:12px"><h3 class="at">توافقكم في «لو خيّروك» <small class="mute">آخر ${AR(wy.length)} مرات</small></h3>
  ${wy.length?`<div class="st-chart">${wy.map(x=>`<div><i style="height:${Math.max(4,x.pct)}%"></i><small>${AR(x.pct)}</small></div>`).join('')}</div>`:'<p class="mute center sm0">العبوا «لو خيّروك» وهنرسملكم نسبة التوافق مع الوقت.</p>'}</div>
  <div class="card stack rise" style="--i:2;margin-top:12px"><h3 class="at">لعبنا إيه أكتر</h3>${by.length?by.map(([k,n])=>`<div class="st-row"><span>${esc(GN[k]||k)}</span><div><i style="width:${n/mx*100}%"></i></div><b>${AR(n)}</b></div>`).join(''):'<p class="mute center sm0">لسه</p>'}</div>
  <div class="card stack rise" style="--i:3;margin-top:12px"><h3 class="at">القلوب</h3><div class="st-row"><span>جمعتوا</span><b>${AR(hearts().earned)}</b></div><div class="st-row"><span>صرفتوا على كوبونات</span><b>${AR(hearts().spent)}</b></div></div>`}

/* ================= letters ================= */
function openLetters(stay){renderLetters();if(!stay)go('letters')}
function renderLetters(){const el=$('#lettersb');if(!el)return;const m=me(),now=Date.now(),L=letters();
 const inbox=L.filter(x=>x.to===m),sent=L.filter(x=>x.by===m);
 const row=x=>{const ready=x.open<=now,mine=x.by===m;
  return`<button class="st-lt rise ${ready&&!mine&&!x.opened?'new':''} ${!ready&&!mine?'lock':''}" data-l="${x.id}"><span class="st-env">${!mine&&!ready?'🔒':x.opened||mine?'💌':'✉️'}</span><div><b>${mine?`لـ${esc(nm(x.to))}`:`من ${esc(nm(x.by))}`}</b><small>${ready?(mine?(x.opened?'اتفتحت '+Us.ago(x.opened):'وصلت، لسه متفتحتش'):(x.opened?'اتفتحت':'وصلت دلوقتي! افتحها')):`تتفتح ${fdtm(x.open)}`}</small></div>${!ready?`<span class="st-cd">${cd(x.open-now)}</span>`:''}</button>`};
 el.innerHTML=`<button class="btn wide gold rise" id="ltnew">${ICON.letter} اكتب رسالة تتفتح بعدين</button>
  <p class="mute center sm0" style="margin:8px 0 14px">اكتب دلوقتي، واختار إمتى توصل: بالليل الساعة ١٢، يوم عيد ميلاد، أو بعد أسبوع.</p>
  <h3 class="sec-t">جت{لك|لِك} <small>${AR(inbox.length)}</small></h3><div class="al">${inbox.map(row).join('')||'<p class="mute center">مفيش رسايل لسه</p>'}</div>
  <h3 class="sec-t">بعتها <small>${AR(sent.length)}</small></h3><div class="al">${sent.map(row).join('')||'<p class="mute center">لسه مبعتش</p>'}</div>`.replace('جت{لك|لِك}',g('جت{لك|لِك}',m));
 $('#ltnew').onclick=compose;
 el.onclick=e=>{const b=e.target.closest('[data-l]');if(!b)return;const x=L.find(z=>z.id===b.dataset.l);if(!x)return;readLetter(x)}}
const cd=ms=>{const d=Math.floor(ms/DAY);if(d>=1)return AR(d)+' يوم';const h=Math.floor(ms/36e5);if(h>=1)return AR(h)+' ساعة';return AR(Math.max(1,Math.ceil(ms/6e4)))+' دقيقة'};
function compose(){sfx.tap();const o=ot(),t9=new Date();t9.setDate(t9.getDate()+1);t9.setHours(9,0,0,0);const mid=new Date();mid.setHours(24,0,0,0);
 const wk=new Date(Date.now()+7*DAY);wk.setHours(20,0,0,0);
 const dates=Us.nextDates().filter(x=>x.days>0).slice(0,3);
 const OPTS=[['now','دلوقتي',Date.now()],['mid','الساعة ١٢ بالليل',+mid],['t9','بكرة الصبح',+t9],['wk','بعد أسبوع',+wk]].concat(dates.map((x,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+x.days);return['d'+i,`${x.emoji} ${x.title}`,+d]}));
 modal(`<h3 class="mt">رسالة لـ${esc(nm(o))}</h3><div class="stack"><textarea id="ltt" maxlength="1500" placeholder="${g('اكتب{|ي} اللي نفس{ك|ك} {تقوله|تقوليه}...',me())}" style="min-height:140px"></textarea>
  <div class="lbl">تتفتح إمتى؟</div><div class="st-when">${OPTS.map((x,i)=>`<button type="button" data-w="${x[2]}" class="${i===1?'on':''}">${esc(x[1])}</button>`).join('')}<button type="button" data-w="custom">تاريخ تاني</button></div>
  <input type="datetime-local" id="ltd" hidden></div>`,
  [{t:'ابعت 💌',keep:true,f:()=>{const t=$('#ltt').value.trim();if(!t)return toast('اكتب الرسالة');const on=$('#modal .st-when .on');let at=on&&on.dataset.w;
   if(at==='custom'){const v=$('#ltd').value;if(!v)return toast('اختار التاريخ');at=+new Date(v)}else at=+at;
   const id=nid();R().set('p.letters',{[id]:{by:me(),to:o,t,open:at,at:Date.now()}});closeModal();sfx.good();UI.fly('💌');
   toast(at<=Date.now()+6e4?'وصلت ❤':`هتتفتح ${fdtm(at)}`)}},{t:'إلغاء',c:'ghost'}]);
 $('#modal .st-when').onclick=e=>{const b=e.target.closest('[data-w]');if(!b)return;sfx.tap();$('#modal .st-when').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));$('#ltd').hidden=b.dataset.w!=='custom'}}
function readLetter(x){const m=me(),now=Date.now();
 if(x.to===m&&x.open>now){sfx.bad();modal(`<div class="st-bm"><div class="st-bdg big">🔒</div><h3>لسه بدري</h3><p class="mute">الرسالة دي هتتفتح ${esc(fdtm(x.open))}<br>(فاضل ${cd(x.open-now)})</p></div>`);return}
 if(x.to===m&&!x.opened)R().set('p.letters',{['o.'+x.id]:Date.now()});
 sfx.flip();modal(`<div class="st-letter"><div class="st-flap"></div><div class="st-paper"><small>${esc(fdtm(x.at))}</small><p>${esc(x.t).replace(/\n/g,'<br>')}</p><b>${esc(nm(x.by))} ${heart('#ff4d6d')}</b></div></div>`,
  x.by===m&&!x.opened?[{t:'تمام'},{t:'امسحها',c:'ghost',f:()=>R().set('p.letters',{[x.id]:null})}]:[{t:'❤'}]);
 if(x.to===m&&!x.opened)setTimeout(()=>confetti(80,.5,.3),700)}
function unreadLetters(){const m=me(),now=Date.now();return letters().filter(x=>x.to===m&&x.open<=now&&!x.opened)}
function nextLocked(){const m=me(),now=Date.now();return letters().filter(x=>x.to===m&&x.open>now).sort((a,b)=>a.open-b.open)[0]}

/* ================= bucket list ================= */
function openBucket(stay){renderBucket();if(!stay)go('bucket')}
function renderBucket(){const el=$('#bucketb');if(!el)return;const L=dreams(),done=L.filter(x=>x.done).length;
 el.innerHTML=`<div class="card stack rise"><div class="row nw"><input id="bkt" maxlength="80" placeholder="نطلع رحلة سفاري سوا"><button class="btn sm" id="bkadd" aria-label="ضيف">${Admin.ICON.plus}</button></div>
  ${L.length?`<div class="st-prog"><i style="width:${done/L.length*100}%"></i></div><small class="mute center">حققتوا ${AR(done)} من ${AR(L.length)} · كل حلم يتحقق بـ ١٠ قلوب</small>`:''}</div>
  <div class="al st-bk" style="margin-top:12px">${L.map((x,i)=>`<div class="ai rise ${x.done?'dn':''}" style="--i:${Math.min(i,10)}"><button class="st-ck" data-ck="${x.id}" aria-label="اتعملت">${x.done?'✓':''}</button><div><b class="clamp">${esc(x.t)}</b><small>${x.done?`اتحققت ${esc(fdt(x.done))}`:`${esc(nm(x.by))} ${male(x.by)?'ضافها':'ضافتها'}`}</small></div><div class="aa"><button class="ib sm" data-bd="${x.id}" aria-label="مسح">${Admin.ICON.del}</button></div></div>`).join('')||Admin.empty('قايمة أحلامنا فاضية','اكتبوا الحاجات اللي نفسكم تعملوها سوا، ولما تتعمل علّموا عليها وتتحول لذكرى.').replace(/<button[^>]*data-adm[^>]*>.*?<\/button>/,'')}</div>`;
 const add=()=>{const t=$('#bkt').value.trim();if(!t)return toast('اكتب الحلم');R().set('p.bucket',{[nid()]:{t,by:me(),at:Date.now(),done:null}});$('#bkt').value='';sfx.pop()};
 $('#bkadd').onclick=add;$('#bkt').onkeydown=e=>{if(e.key==='Enter')add()};
 el.querySelector('.st-bk').onclick=e=>{const c=e.target.closest('[data-ck]'),d=e.target.closest('[data-bd]');
  if(c){const x=dreams().find(z=>z.id===c.dataset.ck);if(!x)return;
   if(x.done){R().set('p.bucket',{[x.id]:{...strip(x),done:null,doneBy:null}});sfx.tap();return}
   R().set('p.bucket',{[x.id]:{...strip(x),done:Date.now(),doneBy:me()}});sfx.win();confetti(120);UI.fly('⭐');
   setTimeout(()=>modal(`<div class="st-bm"><div class="st-bdg big">⭐</div><h3>حلم اتحقق!</h3><p class="mute">+١٠ ${heart('#ff4d6d')} · تحب تضيفها في ذكرياتنا بصورة وكلمتين؟</p></div>`,[{t:'ضيفها ذكرى',f:()=>addMemory(x)},{t:'بعدين',c:'ghost'}]),900)}
  if(d)Admin.confirmDel(()=>R().set('p.bucket',{[d.dataset.bd]:null}))}}
const strip=x=>{const{id,...r}=x;return r};
async function addMemory(x){try{await Vault.save(z=>{z.memories.push({id:nid(),t:x.t,d:dkey(),m:'',ph:[],game:true})});toast('اتضافت في ذكرياتنا، تقدر تضيف صور من لوحة التحكم')}catch(e){toast('محصلش، جرّب تاني')}}

/* ================= hearts + coupons ================= */
function openCoupons(stay){renderCoupons();if(!stay)go('coupons')}
function renderCoupons(){const el=$('#couponsb');if(!el)return;const h=hearts(),m=me(),B=buys(),RW=rewards();
 const mine=B.filter(x=>x.by===m&&!x.used),theirs=B.filter(x=>x.by!==m&&!x.used),used=B.filter(x=>x.used).slice(0,10);
 const cp=(x,act)=>`<div class="st-cp rise"><span class="e">${esc(x.e||'🎟️')}</span><div><b>${esc(x.t)}</b><small>${act==='use'?'كوبونك':act==='theirs'?`كوبون ${esc(nm(x.by))}`:`اتستخدم ${esc(Us.ago(x.used))}`}</small></div>${act==='use'?`<button class="btn sm" data-use="${x.id}">استخدمه</button>`:''}</div>`;
 el.innerHTML=`<div class="st-bal rise"><span>${heart('#ff4d6d','class="beat"')}</span><b>${AR(h.left)}</b><small>قلب في رصيدكم المشترك</small><p class="mute">بتكسبوا قلوب من كل لعبة، وكل يوم تجاوبوا فيه سؤال اليوم، وكل حلم يتحقق.</p></div>
  ${mine.length?`<h3 class="sec-t">كوبوناتك</h3><div class="al">${mine.map(x=>cp(x,'use')).join('')}</div>`:''}
  ${theirs.length?`<h3 class="sec-t">كوبونات ${esc(nm(ot()))}</h3><div class="al">${theirs.map(x=>cp(x,'theirs')).join('')}</div>`:''}
  <h3 class="sec-t">اشتري كوبون <small>الكوبون بيبقى ليك تستخدمه على ${esc(nm(ot()))}</small></h3>
  <div class="st-shop">${RW.filter(r=>r.to==null||r.to===2||r.to===m).map((r,i)=>`<button class="st-it rise ${h.left<r.cost?'poor':''}" style="--i:${Math.min(i,10)}" data-buy="${r.id}"><span class="e">${esc(r.e||'🎁')}</span><b>${esc(r.t)}</b>${r.m||r.ph?'<small class="mute">فيها مفاجأة مخبّية</small>':''}<span class="cost">${AR(r.cost)} ${heart('#ff4d6d')}</span></button>`).join('')}</div>
  ${used.length?`<h3 class="sec-t">اتستخدمت</h3><div class="al">${used.map(x=>cp(x,'used')).join('')}</div>`:''}`;
 el.onclick=e=>{const b=e.target.closest('[data-buy]'),u=e.target.closest('[data-use]');
  if(b){const r=RW.find(x=>x.id===b.dataset.buy);if(!r)return;if(hearts().left<r.cost){sfx.bad();return toast(`محتاجين ${AR(r.cost-hearts().left)} قلب كمان`)}
   modal(`<div class="st-bm"><div class="st-bdg big">${esc(r.e||'🎁')}</div><h3>${esc(r.t)}</h3><p class="mute">هيتخصم ${AR(r.cost)} قلب من رصيدكم</p></div>`,[{t:'اشتري',f:()=>buy(r)},{t:'لا',c:'ghost'}])}
  if(u){const x=B.find(z=>z.id===u.dataset.use);if(!x)return;modal(`<div class="st-bm"><div class="st-bdg big">${esc(x.e||'🎟️')}</div><h3>تستخدم «${esc(x.t)}»؟</h3><p class="mute">${esc(nm(ot()))} هيوصله إشعار</p></div>`,[{t:'استخدمه',f:()=>{R().set('p.coupons',{[x.id]:{...strip(x),used:Date.now()}});R().emit('app','coupon',{t:x.t,e:x.e});sfx.win();confetti(90)}},{t:'لا',c:'ghost'}])}}}
async function buy(r){const id='b.'+nid();R().set('p.coupons',{[id]:{r:r.id,by:me(),at:Date.now(),cost:r.cost,t:r.t,e:r.e||'🎁',used:null}});sfx.win();confetti(100);
 if(r.m||r.ph){const u=r.ph?await Vault.photo(r.ph):null;
  setTimeout(()=>modal(`<div class="st-bm"><small class="mute">المفاجأة</small>${u?`<div class="st-sp" style="background-image:url('${u}')"></div>`:''}${r.m?`<p style="font-size:18px;font-weight:700;white-space:pre-line">${esc(g(r.m,me()))}</p>`:''}</div>`,[{t:'❤'}]),700)}
 else toast('الكوبون بقى معاك ❤')}
function onCoupon(d,m){if(m.mine||!d)return;sfx.ping();navigator.vibrate&&navigator.vibrate([100,60,100]);
 modal(`<div class="st-bm"><div class="st-bdg big">${esc(d.e||'🎟️')}</div><small class="mute">${esc(nm(m.from))} ${male(m.from)?'استخدم':'استخدمت'} كوبون</small><h3>${esc(d.t)}</h3><p class="mute">${g('اتفضل{|ي} نفّذ{|ي}',me())} 😄</p></div>`,[{t:'حاضر ❤'}])}

/* ================= home + room hookup ================= */
function extraTiles(){const h=hearts(),ul=unreadLetters().length,nl=nextLocked(),dr=dreams();
 return[['story',ICON.story,'قصتنا',(()=>{const g=stats().games,b=earnedBadges().length;return g||b?`${g?AR(g)+' لعبة':'لسه مفيش لعب'}${b?' · '+AR(b)+' وسام':''}`:'لسه بتبدأ'})()],
  ['letters',ICON.letter,'رسايل',ul?`<span class="st-new">${AR(ul)} جديدة</span>`:nl?`واحدة تتفتح بعد ${cd(nl.open-Date.now())}`:'رسالة تتفتح بعدين'],
  ['bucket',ICON.dream,'أحلامنا',dr.length?`${AR(dr.filter(x=>x.done).length)}/${AR(dr.length)} اتحققت`:'قايمة نفسنا نعملها'],
  ['coupons',ICON.gift,'كوبونات',h.left?`${AR(h.left)} ❤ في الرصيد`:'لسه مفيش قلوب']]}
function openTile(k){({story:()=>openStory(),letters:()=>openLetters(),bucket:()=>openBucket(),coupons:()=>openCoupons()})[k]?.()}
function refresh(){const on=id=>$('#'+id)&&$('#'+id).classList.contains('on');
 if(on('story'))renderStory();if(on('letters'))renderLetters();if(on('bucket'))renderBucket();if(on('coupons'))renderCoupons();
 Us.renderHome&&$('#home').classList.contains('on')&&Us.renderHome();checkBadges()}
let letterT=null;
function letterWatch(){clearTimeout(letterT);const nl=nextLocked();
 if(nl){const ms=nl.open-Date.now();if(ms<36e5*6)letterT=setTimeout(()=>{sfx.ping();toast(`💌 وصلتك رسالة من ${nm(nl.by)}`);refresh();letterWatch()},Math.max(500,ms+500))}}
function extraRoom(r){let first=true;
 const onL=(s,keys,mine)=>{refresh();letterWatch();if(!mine&&!first&&keys.some(k=>!k.startsWith('o.')&&s[k]&&s[k].to===me()&&s[k].open<=Date.now()+5e3)){sfx.ping();toast(`💌 ${nm(ot())} ${male(ot())?'بعتلك':'بعتتلك'} رسالة`)}};
 const u=[r.watch('p.log',refresh),r.watch('p.bucket',(s,k,mine)=>{refresh();if(!mine&&!first)toast(`⭐ ${nm(ot())} ${male(ot())?'حدّث':'حدّثت'} قايمة أحلامنا`)}),r.watch('p.coupons',refresh),r.watch('p.letters',onL),r.on('app','coupon',onCoupon)];
 setTimeout(()=>{first=false;letterWatch();checkBadges()},2500);return u}


/* one live line for a game's home tile: last score, compatibility, or how many times */
function gameStat(id){const L=logs().filter(x=>x.g===id&&!x.q);if(!L.length)return'';const x=L[L.length-1];
 if(x.pct!=null)return`توافقكم ${AR(x.pct)}٪`;
 if(x.sc&&x.sc.length===2&&id!=='ladder')return`آخر نتيجة: ${AR(x.sc[0])} - ${AR(x.sc[1])}`;
 return`لعبتوها ${AR(L.length)} ${L.length>2&&L.length<11?'مرات':'مرة'}`}
Game.hooks.stat=gameStat;
Us.extraTiles=extraTiles;Us.extraRoom=extraRoom;Us.openTile=openTile;
window.Story={record,sheet,shareImg,openStory,openLetters,openBucket,openCoupons,hearts,stats,BADGES,earnedBadges,unreadLetters,rewards,BASE_REWARDS};
})();
