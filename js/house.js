/* house.js — «بيتنا»: the home screen as a little house that lives with you (window.House).
   The sky follows the real time of day. Each of you has a window upstairs: it lights up while that
   phone is open, shows the photo and today's mood, and goes dark with a curtain after «تصبح على خير».
   The TV glows while a song or a film plays together, smoke and hearts rise from the chimney while
   you're both inside, the mailbox raises its flag for a letter that's ready, and the plant by the door
   («زرعتنا») grows with every day you water it, and droops when it's forgotten.

   Shared, durable room state (net.js keeps a copy on each phone and heals broker wipes):
     p.plant  w.<day>.<seat>: at          each seat waters once a day (only writes its own key)
     p.sleep  <seat>: at | null           «تصبح على خير» (only writes its own key)
     p.meet   next: {d, t, by, at}        the next time you meet («فاضل كام يوم»), either may set it
   Taps: my window = my mood, the other window = call them, door = «صوابعنا», TV = «نسمع سوا»,
   mailbox = letters, moon/sun = good night, plant = water it. */
(function(){
const {$,esc,LS,sfx,toast,modal,closeModal,heart,confetti,burst}=UI;
const AR=n=>Number(n).toLocaleString('ar-EG');
const R=()=>Game.room;
const me=()=>Us.me(),ot=()=>Us.ot(),nm=i=>Us.nm(i),g=(s,i)=>Us.g(s,i),male=i=>Us.male(i);
const st=sc=>{const r=R();return r?r.get(sc):{}};
const dkey=d=>Us.dkey(d),dshift=(k,n)=>Us.dshift(k,n);
const SLEEP_MAX=14*3600e3;  // a good night counts for 14 hours at most

/* ---------------- plant ---------------- */
const STAGES=[[0,'بذرة'],[1,'نبتة صغيرة'],[3,'ورقتين'],[6,'شتلة'],[10,'شتلة كبيرة'],[15,'برعم'],[21,'وردة'],[30,'شجرة ورد']];
function plant(){const s=st('p.plant'),days={};
 for(const k in s){const m=/^w\.(\d{4}-\d\d-\d\d)\.([01])$/.exec(k);if(m&&s[k])(days[m[1]]||(days[m[1]]=new Set())).add(+m[2])}
 let pts=0;for(const d in days)pts+=days[d].size===2?2:1;
 let i=0;while(i<STAGES.length-1&&pts>=STAGES[i+1][0])i++;
 const t=dkey(),y=dshift(t,-1),last=Object.keys(days).sort().pop()||null;
 const next=STAGES[i+1]?STAGES[i+1][0]:null;
 return{pts,stage:i,name:STAGES[i][1],next,mine:!!(days[t]&&days[t].has(me())),theirs:!!(days[t]&&days[t].has(ot())),
  wilt:pts>0&&last&&last<y,last}}
function water(){const r=R();if(!r)return;const p=plant();
 if(p.mine){sfx.tap();toast(p.theirs?'اتسقت النهارده من الاتنين 🌸':g('سقيتها النهارده، {خلّيه يسقيها|خلّيها تسقيها} هي كمان',ot()));return}
 r.set('p.plant',{[`w.${dkey()}.${me()}`]:Date.now()});sfx.pop();
 const h=$('#hs-plant');if(h){h.classList.remove('watering');void h.offsetWidth;h.classList.add('watering')}
 const after=plant();
 if(after.stage>p.stage)setTimeout(()=>{sfx.win();confetti(90,.2,.75);toast(`زرعتنا كبرت: ${after.name} 🌱`)},900);
 else setTimeout(()=>toast(after.theirs?'سقيتوها انتو الاتنين النهارده 💧💧':g('سقيتها 💧 لما {يسقيها|تسقيها} هي كمان تكبر أسرع',ot())),700)}

/* stem + leaves + flower, drawn for the stage (0..7); wilt bends it */
function plantSVG(s,wilt){
 const H=[4,14,22,30,38,46,52,58][s],x=0,top=-H;
 let p=`<g class="hs-stem${wilt?' wilt':''}">`;
 if(s===0)return p+`<ellipse cx="0" cy="-17" rx="12" ry="3" fill="#5a3322"/><path d="M0 -18 q-1 -5 2 -8" stroke="#66bb6a" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
 p+=`<path d="M0 0 C ${wilt?6:-2} ${top*.4}, ${wilt?10:2} ${top*.7}, ${wilt?8:0} ${top}" stroke="#4caf50" stroke-width="${s>5?3.2:2.4}" fill="none" stroke-linecap="round"/>`;
 const leaves=Math.min(6,s===1?2:s+1);
 for(let i=0;i<leaves;i++){const y=-(H*(0.22+i*0.13)),d=i%2?1:-1,sz=5+Math.min(s,5)*1.3;
  p+=`<path d="M${d*1} ${y} q ${d*sz} ${-sz*.9} ${d*sz*2} ${-sz*.2} q ${-d*sz} ${sz*.7} ${-d*sz*2} ${sz*.2}z" fill="${i%2?'#66bb6a':'#43a047'}" transform="rotate(${wilt?d*25:0} 0 ${y})"/>`}
 const tx=wilt?8:0;
 if(s===5)p+=`<ellipse cx="${tx}" cy="${top-3}" rx="4" ry="6" fill="#ff6b8b"/><path d="M${tx-4} ${top} q4 4 8 0" fill="#43a047"/>`;
 if(s>=6){const R=s===7?9:7;p+=`<g transform="translate(${tx} ${top-R+2})" class="hs-flower">${[0,72,144,216,288].map(a=>`<ellipse rx="${R*.55}" ry="${R}" fill="#ff6b8b" transform="rotate(${a}) translate(0 ${-R*.55})"/>`).join('')}<circle r="${R*.45}" fill="#ffc857"/></g>`}
 if(s===7)p+=[[-14,-30],[14,-38],[-10,-46]].map(([a,b])=>`<g transform="translate(${a} ${b})">${[0,90,180,270].map(r=>`<ellipse rx="2.4" ry="4" fill="#ffa8bb" transform="rotate(${r}) translate(0 -2.6)"/>`).join('')}<circle r="1.8" fill="#ffc857"/></g>`).join('');
 return p+'</g>'}

/* ---------------- sleep (good night) ---------------- */
function asleep(i){const t=st('p.sleep')[i];return!!(t&&Date.now()-t<SLEEP_MAX)}
function goodNight(){const r=R();if(!r)return;const m=me();
 if(asleep(m)){r.set('p.sleep',{[m]:null});sfx.good();toast(g('صباح الفل، نورت{|ي} البيت ☀️',m));return}
 r.set('p.sleep',{[m]:Date.now()});sfx.pop();
 const o=ot();
 if(r.online(o))r.emit('app','gn',{});
 toast(asleep(o)?'نورتوا الليل سوا، تصبحوا على خير 🌙':g('{تصبح|تصبحي} على خير 🌙',m))}
function onGN(d,m){if(m.mine)return;const o=m.from;sfx.ping();
 modal(`<div class="hs-gn"><div class="hs-gnm">🌙</div><h3>${esc(nm(o))} ${g('{بيقولك|بتقولك}',o)}<br>${g('{تصبح|تصبحي} على خير',me())}</h3></div>`,
  [{t:g('{وانت|وانتي} من أهله ❤',o),f:()=>{const r=R();if(r){r.set('p.sleep',{[me()]:Date.now()});r.emit('app','gn2',{})}}},{t:'لسه صاحي'+(male(me())?'':'ة'),c:'ghost'}])}
function onGN2(d,m){if(m.mine)return;UI.fly('🌙');toast(`${nm(m.from)} ${g('نام',m.from)}${male(m.from)?'':'ت'} كمان، تصبحوا على خير`)}

/* ---------------- next meeting ---------------- */
function meet(){const n=st('p.meet').next;if(!n||!n.d)return null;const t=new Date(dkey()+'T00:00:00'),d=new Date(n.d+'T00:00:00');
 const days=Math.round((d-t)/864e5);if(days<0)return null;return{...n,days}}
function setMeet(){const r=R();if(!r)return;sfx.tap();const cur=meet();
 const IDEAS=['هنتقابل','خروجتنا','عيد ميلاد'+(male(ot())?'ه':'ها'),'رحلتنا','يوم مهم'];
 modal(`<h3 class="mt center">فاضل كام يوم؟ ⏳</h3><p class="mute center" style="margin:-4px 0 12px;font-size:14px">حطوا ميعاد أقرب مرة هتشوفوا بعض فيها، وعداده يفضل قدامكم في البيت</p>
  <div class="stack"><input type="date" id="hsmd" value="${esc(cur?cur.d:'')}" min="${dkey()}"><input id="hsmt" maxlength="24" placeholder="هنعمل إيه؟ (اختياري)" value="${esc(cur&&cur.t||'')}">
  <div class="hs-ideas">${IDEAS.map(x=>`<button type="button" class="chip" data-i="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`,
  [{t:'تمام',keep:true,f:()=>{const d=$('#hsmd').value;if(!d)return toast('اختار اليوم');r.set('p.meet',{next:{d,t:$('#hsmt').value.trim(),by:me(),at:Date.now()}});closeModal();sfx.good();UI.fly('💞')}},
   ...(cur?[{t:'امسح الميعاد',c:'ghost',f:()=>r.set('p.meet',{next:null})}]:[]),{t:'إلغاء',c:'ghost'}]);
 const box=document.querySelector('#modal .hs-ideas');if(box)box.onclick=e=>{const b=e.target.closest('[data-i]');if(b){$('#hsmt').value=b.dataset.i;sfx.tap()}}}

/* ---------------- the scene ---------------- */
function sky(){const h=new Date().getHours();return h>=6&&h<16?'day':h>=16&&h<19?'dusk':h>=5&&h<6?'dusk':'night'}
const STARS=[[30,22],[64,48],[110,18],[150,40],[208,14],[252,34],[300,20],[336,52],[18,70],[322,86],[90,80],[276,70],[178,26]];

function scene(){return`<div class="hs ${sky()}" id="hs">
 <svg class="hs-svg" viewBox="0 0 360 300" aria-hidden="true">
  <defs>
   <radialGradient id="hsWin" cx=".5" cy=".55" r=".7"><stop offset="0" stop-color="#fff2c4"/><stop offset=".6" stop-color="#ffc857"/><stop offset="1" stop-color="#f08c00"/></radialGradient>
   <linearGradient id="hsWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b2340"/><stop offset="1" stop-color="#3a1228"/></linearGradient>
   <linearGradient id="hsRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0264f"/><stop offset="1" stop-color="#8f1737"/></linearGradient>
   <linearGradient id="hsTvG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#74c0fc"/><stop offset="1" stop-color="#9775fa"/></linearGradient>
   <radialGradient id="hsGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffc857" stop-opacity=".55"/><stop offset="1" stop-color="#ffc857" stop-opacity="0"/></radialGradient>
  </defs>
  <g class="hs-stars">${STARS.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?1.2:1.8}" style="--d:${(i*.37)%2.4}s"/>`).join('')}</g>
  <g class="hs-hill"><ellipse cx="180" cy="300" rx="260" ry="46"/></g>
  <path class="hs-path" d="M168 272 C 160 285, 150 292, 140 300 L 220 300 C 210 292, 200 285, 192 272z"/>
  <g class="hs-smoke"><circle cx="236" cy="62" r="6"/><circle cx="240" cy="52" r="8"/><circle cx="234" cy="40" r="10"/></g>
  <g class="hs-hearts"><path d="M236 58c-3-3-7-1-6 2 0 3 6 6 6 6s6-3 6-6c1-3-3-5-6-2z"/><path d="M244 46c-2-2-5-1-4 1.5 0 2 4 4.5 4 4.5s4-2.5 4-4.5c1-2.5-2-3.5-4-1.5z"/></g>
  <rect x="226" y="66" width="20" height="40" rx="2" fill="#6b2a48"/>
  <rect x="223" y="62" width="26" height="8" rx="2" fill="#7d3356"/>
  <rect x="92" y="118" width="176" height="154" rx="6" fill="url(#hsWall)"/>
  <path d="M76 126 L180 52 L284 126z" fill="url(#hsRoof)"/>
  <path d="M76 126 L180 52 L284 126" fill="none" stroke="#ff8fa3" stroke-width="3" stroke-linejoin="round" opacity=".6"/>
  <circle cx="180" cy="98" r="11" fill="#3a1228"/><path d="M180 104c-6-4.5-9-7.5-9-11a4.5 4.5 0 019-1 4.5 4.5 0 019 1c0 3.5-3 6.5-9 11z" class="hs-roofh"/>
  ${[0,1].map(side=>{const x=side?112:192;return`<g class="hs-win" data-side="${side}">
   <rect class="hs-wglow" x="${x-14}" y="126" width="84" height="76" rx="12" fill="url(#hsGlow)"/>
   <rect x="${x}" y="138" width="56" height="52" rx="8" fill="#20101c" stroke="#ffd6de" stroke-opacity=".25" stroke-width="2"/>
   <rect class="hs-wl" x="${x+3}" y="141" width="50" height="46" rx="6" fill="url(#hsWin)"/>
   <g class="hs-cur"><path d="M${x+3} 141 h25 v46 c-6 -8 -16 -10 -25 -12z" fill="#2b1b4a"/><path d="M${x+53} 141 h-25 v46 c6 -8 16 -10 25 -12z" fill="#3a2563"/></g>
   <rect x="${x-3}" y="188" width="62" height="6" rx="3" fill="#7d3356"/>
   <g class="hs-z"><text x="${x+44}" y="136">z</text><text x="${x+52}" y="126">z</text></g>
  </g>`}).join('')}
  <path class="hs-link" d="M170 160 C 176 150, 184 150, 190 160"/>
  <g class="hs-tv"><rect x="108" y="214" width="46" height="38" rx="6" fill="#20101c" stroke="#ffd6de" stroke-opacity=".25" stroke-width="2"/><rect class="hs-tvl" x="111" y="217" width="40" height="32" rx="4" fill="url(#hsTvG)"/>
   <g class="hs-notes"><text x="116" y="212">♪</text><text x="140" y="206">♫</text></g></g>
  <g class="hs-door"><path d="M162 272 v-50 a18 18 0 0136 0 v50z" fill="#8f1737"/><path d="M166 270 v-47 a14 14 0 0128 0 v47z" fill="#a61e4d"/>
   <path d="M180 246c-4-3-6-5-6-7.5a3 3 0 016-.6 3 3 0 016 .6c0 2.5-2 4.5-6 7.5z" fill="#ffc857"/><circle cx="190" cy="252" r="2" fill="#ffc857"/></g>
  <g class="hs-mail"><rect x="302" y="232" width="5" height="40" fill="#6b2a48"/><rect x="290" y="216" width="30" height="20" rx="8" fill="#e0264f"/><path d="M290 226 h30" stroke="#8f1737" stroke-width="2"/>
   <g class="hs-flag"><rect x="318" y="204" width="3" height="20" fill="#ffd6de"/><path d="M321 204 h12 l-4 5 l4 5 h-12z" fill="#ffc857"/></g></g>
  <g class="hs-pot" transform="translate(44 272)"><g id="hs-plantg" transform="translate(0 -17)"></g><path d="M-16 -16 h32 l-4 18 h-24z" fill="#c2593b"/><rect x="-18" y="-19" width="36" height="6" rx="3" fill="#e0764f"/>
   <g class="hs-drops"><path d="M-4 -46 q3 5 0 7 q-3 -2 0 -7z"/><path d="M2 -50 q3 5 0 7 q-3 -2 0 -7z"/><path d="M-9 -42 q3 5 0 7 q-3 -2 0 -7z"/></g>
   <g class="hs-can"><path d="M14 -50 h16 v13 h-16z" fill="#74c0fc"/><path d="M14 -46 l-11 -5" stroke="#74c0fc" stroke-width="3" stroke-linecap="round"/><path d="M30 -48 q7 2 0 9" stroke="#74c0fc" stroke-width="2.5" fill="none"/></g></g>
 </svg>
 <div class="hs-celest" aria-hidden="true"></div>
 <button class="hs-hot hs-moon" id="hsMoon" aria-label="تصبح على خير"></button>
 <h1 class="hs-brand">Just Us</h1>
 <button class="hs-hot hs-w" data-w="0" id="hsW0"><span class="hs-av" data-avs="0"></span><span class="hs-md"></span></button>
 <button class="hs-hot hs-w" data-w="1" id="hsW1"><span class="hs-av" data-avs="1"></span><span class="hs-md"></span></button>
 <div class="hs-cap" data-c="0"></div><div class="hs-cap" data-c="1"></div>
 <button class="hs-hot hs-tvb" id="hsTv" aria-label="نسمع سوا"></button>
 <button class="hs-hot hs-doorb" id="hsDoor" aria-label="صوابعنا"><span>صوابعنا</span></button>
 <button class="hs-hot hs-mailb" id="hsMail" aria-label="الرسايل"></button>
 <button class="hs-hot hs-plantb" id="hsPlant" aria-label="زرعتنا"></button>
 <div class="hs-ptag" id="hsPtag"></div>
</div>
<div class="hs-bar" id="hsBar"></div>`}

/* which window belongs to whom: mine is on the right (RTL reads me first) */
const winX=seat=>seat===me()?0:1;   // 0 = right window (x 192), 1 = left window (x 112)

function update(){const el=$('#hs');if(!el)return;const r=R(),m=me(),o=ot();
 el.classList.remove('day','dusk','night');el.classList.add(sky());
 const moods=st('p.mood'),today=dkey();
 [m,o].forEach(seat=>{const side=winX(seat),on=r?r.online(seat):seat===m,sl=asleep(seat);
  const w=el.querySelector(`.hs-win[data-side="${side}"]`),b=el.querySelector(`#hsW${side}`),cap=el.querySelector(`.hs-cap[data-c="${side}"]`);
  w.classList.toggle('on',on&&!sl);w.classList.toggle('sleep',sl);b.classList.toggle('on',on&&!sl);b.classList.toggle('sleep',sl);
  const av=b.querySelector('.hs-av');if(av.dataset.avs!==String(seat)){av.dataset.avs=String(seat);delete av.dataset.avd}
  av.textContent=nm(seat).slice(0,1);av.style.setProperty('--pc',`var(--p${seat})`);
  const md=moods[seat],mt=md&&md.at&&dkey(new Date(md.at))===today;b.querySelector('.hs-md').textContent=mt&&!sl?md.e:'';
  b.setAttribute('aria-label',seat===m?'مودك النهارده':g(on?'{ناديله|نادي عليها}':'{ابعتله|ابعتلها}',seat));
  const p=r&&r.presence(seat);
  let s;if(seat===m)s=sl?'نايم'+(male(m)?'':'ة')+' 😴':'أنا';
  else if(sl)s=(male(seat)?'نايم':'نايمة')+' 😴';
  else if(!r)s='بنوصل...';
  else if(on)s=p&&p.at&&p.at!=='home'&&window.Look&&Look.label(p.at)?`في ${Look.label(p.at)}`:'هنا دلوقتي';
  else s=p&&p.t?`آخر ظهور ${Us.ago(p.t)}`:(male(seat)?'لسه مدخلش':'لسه مدخلتش');
  cap.innerHTML=`<b>${esc(nm(seat))}</b><small class="${on&&!sl&&seat!==m?'ok':''}">${esc(s)}</small>`});
 const both=r&&r.online(m)&&r.online(o)&&!asleep(m)&&!asleep(o);
 el.classList.toggle('together',!!both);
 el.classList.toggle('allsleep',asleep(m)&&asleep(o));
 const tv=(window.Music&&Music.playing)||(r&&[0,1].some(i=>r.online(i)&&(r.presence(i)||{}).at==='watch'));
 el.classList.toggle('tvon',!!tv);
 const unread=window.Story&&Story.unreadLetters?Story.unreadLetters().length:0;el.classList.toggle('mail',unread>0);
 $('#hsMail').setAttribute('aria-label',unread?`رسايل مستنياك (${AR(unread)})`:'رسايل لبعض');
 $('#hsMoon').setAttribute('aria-label',asleep(m)?'صحيت':'تصبح على خير');
 /* plant */
 const p=plant(),pg=$('#hs-plantg');const sig=p.stage+'|'+p.wilt;if(pg&&pg.dataset.s!==sig){pg.dataset.s=sig;pg.innerHTML=plantSVG(p.stage,p.wilt)}
 el.classList.toggle('thirsty',!p.mine);
 $('#hsPtag').innerHTML=p.mine?(p.theirs?`🌸 ${esc(p.name)}`:`💧 ${g('مستنيين {يسقيها|تسقيها}',o)}`):(p.wilt?'🥀 عطشانة!':`💧 ${g('اسقي{ها|ها}',m)}`);
 $('#hsPlant').setAttribute('aria-label',`زرعتنا: ${p.name}`);
 bar()}

function bar(){const el=$('#hsBar');if(!el)return;const d=Vault.doc,s=Us.streak(),mt=meet(),o=ot(),r=R(),on=r&&r.online(o);
 const since=d&&d.couple.since&&new Date(d.couple.since+'T00:00:00'),t=new Date(dkey()+'T00:00:00');
 const parts=[];
 if(since&&since<=t){const n=Math.round((t-since)/864e5);parts.push(`<span class="hs-c">💞 <b>${AR(n)}</b> يوم</span>`)}
 parts.push(`<button class="hs-c ${s.n?'hot':''}" data-to="story">${s.n?`🔥 <b>${AR(s.n)}</b> ${s.n<=10&&s.n>2?'أيام':'يوم'}`:'🌱 ابدأوا الستريك'}</button>`);
 parts.push(`<button class="hs-c meet ${mt&&mt.days<=3?'soon':''}" id="hsMeet">${mt?(mt.days===0?`🎉 النهارده ${esc(mt.t||'هنتقابل')}`:`⏳ ${mt.days===1?'بكرة':`فاضل <b>${AR(mt.days)}</b> ${mt.days<=10&&mt.days>2?'أيام':'يوم'}`}${mt.t?' · '+esc(mt.t):''}`):'⏳ هنتقابل امتى؟'}</button>`);
 el.innerHTML=`<div class="hs-acts">
  <button class="hs-a main" id="hsPing">${on?heart('#fff'):'<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2z"/></svg>'}<span>${g(on?'{ناديله|نادي عليها}':'{ابعتله|ابعتلها}',o)}</span></button>
  <button class="hs-a" id="hsNote"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/></svg><span>رسالة</span></button>
  <button class="hs-a" id="hsMood"><i>${(()=>{const x=st('p.mood')[me()];return x&&x.at&&dkey(new Date(x.at))===dkey()?esc(x.e):'🙂'})()}</i><span>مودي</span></button>
  <button class="hs-a" id="hsGn"><i>${asleep(me())?'☀️':'🌙'}</i><span>${asleep(me())?'صحيت':'تصبح'+(male(me())?'':'ي')+' على خير'}</span></button></div>
  <div class="hs-chips">${parts.join('')}</div>`}

/* ---------------- wiring ---------------- */
function wire(root){
 root.addEventListener('click',e=>{const t=e.target;
  if(t.closest('[data-to]')){sfx.tap();Us.openTile(t.closest('[data-to]').dataset.to);return}
  const w=t.closest('.hs-w');if(w){const seat=+w.dataset.w===0?me():ot();if(seat===me())mood();else ping();return}
  if(t.closest('#hsMoon')||t.closest('#hsGn')){goodNight();return}
  if(t.closest('#hsTv')){window.Music?Music.open():null;return}
  if(t.closest('#hsDoor')){sfx.pop();R()&&R().set('app',{game:'touch'});return}
  if(t.closest('#hsMail')){sfx.tap();window.Story&&Story.openLetters();return}
  if(t.closest('#hsPlant')){water();return}
  if(t.closest('#hsPing')){ping();return}
  if(t.closest('#hsNote')){window.Notes&&Notes.compose();return}
  if(t.closest('#hsMood')){mood();return}
  if(t.closest('#hsMeet')){setMeet();return}
 })}
const MOODS=['😍','🥰','😊','😴','🤒','😤','😢','🤯','🥱','🤩','😌','🫶'];
function mood(){sfx.tap();modal(`<h3 class="mt center">${g('مود{ك|ِك} النهارده',me())}</h3><div class="us-moods">${MOODS.map(e=>`<button data-e="${e}">${e}</button>`).join('')}</div>`,[{t:'إلغاء',c:'ghost'}]);
 $('#modal .us-moods').onclick=e=>{const b=e.target.closest('[data-e]');if(!b||!R())return;R().set('p.mood',{[me()]:{e:b.dataset.e,at:Date.now()}});sfx.pop();UI.fly(b.dataset.e);closeModal()}}
let lastPing=0;
function ping(){const r=R();if(!r)return;const o=ot();
 if(!r.online(o)||asleep(o)){if(r.online(o)&&asleep(o))return toast(`${nm(o)} ${male(o)?'نايم':'نايمة'} 😴 ابعت رسالة تصحى عليها`);sfx.tap();open('https://wa.me/?text='+encodeURIComponent(g('{تعالى|تعالي} نلعب سوا ❤ ',o)+location.origin+location.pathname),'_blank','noopener');return}
 if(Date.now()-lastPing<15000)return toast('استنى شوية وابعت تاني');
 lastPing=Date.now();r.emit('app','ping',{});sfx.ping();toast(g('بعتنا{له|لها} ❤',o));
 const w=$(`#hsW${winX(o)}`);if(w)burst(w,10)}

let mounted=false;
function render(){const host=$('#house');if(!host)return;
 if(!mounted){host.innerHTML=scene();wire(host);mounted=true;document.body.classList.add('has-house')}
 update()}

let unsubs=[];
function onRoom(r){
 /* opening the app in the morning wakes you up */
 setTimeout(()=>{const t=st('p.sleep')[me()];if(t&&Date.now()-t>20*60e3&&Game.room===r)r.set('p.sleep',{[me()]:null})},1500);
 return[r.watch('p.plant',update),r.watch('p.sleep',update),r.watch('p.meet',update),r.watch('p.mood',update),r.watch('p.letters',update),r.watch('music',update),
  r.onPresence(update),r.on('app','gn',onGN),r.on('app','gn2',onGN2)]}

function boot(){
 const prev=Us.extraRoom;Us.extraRoom=r=>prev(r).concat(onRoom(r));
 setInterval(()=>{if($('#home')&&$('#home').classList.contains('on'))update()},60000)}

window.House={render,update,plant,asleep,meet,water,goodNight,setMeet};
boot();
})();
