/* app.js — the shell: home menu, synced navigation, reactions, settings,
   and the game-module registry (window.Game). Login, the couple's private data and the
   dashboard live in vault.js + admin.js, which call Game.start() once someone is logged in.
   Game modules live in games/<id>.js and only call Game.register(). See GAME_API.md. */
(function(){
const {$,esc,LS,sfx,go,toast,modal,closeModal,heart,color,confetti,fly,copy}=UI;
const games=[];             // registered modules, in menu order
let room=null,active=null;  // active = {def, ctx, cleanups}
const contentCache={};
/* hooks filled in by admin.js: extra content from the dashboard, hidden games, home extras */
const hooks={sort:L=>L,stat:()=>'',content:async(name,c)=>c,hidden:()=>false,home:()=>{},room:()=>{},opened:()=>{}};
const templates={};

/* ---------------- registry ---------------- */
function unregister(id){const i=games.findIndex(g=>g.id===id);if(i<0)return;games.splice(i,1);const st=document.querySelector(`style[data-game="${id}"]`);if(st)st.remove();if($('#games'))renderHome()}
function register(def){
 if(!def||!def.id||!def.mount)throw new Error('Game.register needs id and mount');
 if(def.css){const st=document.createElement('style');st.dataset.game=def.id;st.textContent=def.css;document.head.appendChild(st)}
 const i=games.findIndex(g=>g.id===def.id);if(i>=0)games[i]=def;else games.push(def);
 games.sort((a,b)=>(a.order??99)-(b.order??99));
 if($('#games'))renderHome();
}
async function loadContent(name){
 if(!name)return null;if(name in contentCache)return contentCache[name];
 try{const r=await fetch(`content/${name}.json`,{cache:'no-cache'});contentCache[name]=r.ok?await r.json():null}catch(e){contentCache[name]=null}
 return contentCache[name]}
/* content for anything outside a game (question of the day...), with the dashboard's additions merged in */
async function content(name){const c=await loadContent(name);try{return await hooks.content(name,c?JSON.parse(JSON.stringify(c)):null,null)}catch(e){console.error(e);return c}}

/* ---------------- ctx handed to a game ---------------- */
function makeCtx(def,el,content,rm){
 const room=rm,scope='g.'+def.id,cl=[];
 const names=()=>room.names().map((n,i)=>n||(i===room.seat?'أنا':'التاني'));
 const ctx={
  id:def.id,el,content,
  get me(){return room.seat},get other(){return room.other},get isHost(){return room.seat===0},
  name:i=>names()[i],color,online:i=>room.online(i),
  get state(){return room.get(scope)},
  set:patch=>room.set(scope,patch),
  reset:obj=>room.reset(scope,obj),
  watch(fn){const u=room.watch(scope,fn);cl.push(u);try{fn(room.get(scope),[],false)}catch(e){console.error(e)}return u},
  emit:(type,data)=>room.emit(scope,type,data),
  on(type,fn){const u=room.on(scope,type,fn);cl.push(u);return u},
  onPresence(fn){const u=room.onPresence(()=>fn([0,1].map(i=>room.online(i))));cl.push(u);return u},
  assets:{put:d=>room.putAsset(d),get:id=>room.getAsset(id)},
  local:{get:(k,d)=>LS.get(`g.${def.id}.${room.code}.${k}`,d),set:(k,v)=>LS.set(`g.${def.id}.${room.code}.${k}`,v)},
  isMale:i=>{const p=room.presence(i);const sx=(p&&p.sex)||(i===room.seat?LS.get('sex','m'):null);return sx?sx==='m':i===0},
  g(str,seat){const m=ctx.isMale(seat);return String(str).replace(/\{([^|{}]*)\|([^{}]*)\}/g,(_,a,b)=>m?a:b)},
  rand:seed=>UI.seeded(seed),
  ui:UI,
  setTitle:t=>{$('#ptitle').textContent=t},
  exit:()=>room.solo?soloExit():room.set('app',{game:null}),
  /* a round finished: logs it in "قصتنا", adds hearts, and shows the shared result sheet once per phone.
     r = {id (same on both phones), title?, w: winner seat|-1, sc:[a,b]?, pct?, note?, quiet?, h?} */
  done:r=>{try{window.Story&&Story.record(def,r)}catch(e){console.error(e)}},
  cleanup:fn=>{cl.push(fn)},
  hash:x=>{const s=typeof x==='string'?x:JSON.stringify(x);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(36)},
  _cl:cl
 };
 return ctx}

async function openGame(id){
 if(active&&active.def.id===id&&!solo)return;
 const sh=document.getElementById('sheet');if(sh)sh.classList.remove('on');
 closeGame();soloOff();
 const def=games.find(g=>g.id===id);if(!def)return;
 const content=await prepare(def);
 if(!room)return;
 mount(def,content,room);
}
/* shows the skeleton, goes to the game screen and loads the game's content (+ the dashboard's additions) */
async function prepare(def){
 $('#ptitle').textContent=def.title;
 const el=$('#pbody');el.innerHTML='<div class="skel" aria-label="بنحمّل"><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s3"></i><i class="s3"></i></div>';
 go('play');
 let content=await loadContent(def.content);
 try{content=await hooks.content(def.content,content?JSON.parse(JSON.stringify(content)):null,def.id)}catch(e){console.error(e)}
 return content}
function mount(def,content,rm){
 /* a fresh host per mount: timers left over from a previous mount only touch their own, detached host */
 const box=$('#pbody');box.innerHTML='';const el=document.createElement('div');el.className='gm-host';box.appendChild(el);
 const ctx=makeCtx(def,el,content,rm);active={def,ctx,content};
 if(!rm.solo)room.setPresence({at:def.id});
 {const o=opened();if(!o.includes(def.id)){o.push(def.id);LS.set('opened',o)}}
 try{hooks.opened(def.id)}catch(e){}
 try{def.mount(ctx)}catch(e){console.error(e);el.innerHTML='<p class="center mute">حصلت مشكلة في اللعبة دي</p>'}
}

/* ---------------- one phone, two players ----------------
   The game runs in a room that lives only on this phone (Net.solo). Whoever holds the phone is "me";
   passing the phone remounts the game for the other seat behind a curtain, so secrets stay hidden.
   Games opt out with solo:false; turn-based games name their turn key (soloTurn) and switch by themselves. */
let solo=null;   // {def, content, room, unT}
const soloOK=def=>def.solo!==false;
async function soloStart(id,seat){
 const def=games.find(g=>g.id===id);if(!def||!room||!soloOK(def))return;
 const sh=document.getElementById('sheet');if(sh)sh.classList.remove('on');
 closeGame();soloOff();
 const d=window.Vault&&Vault.doc,c=d&&d.couple;
 const sr=Net.solo(room,seat??room.seat,c&&c.names,c&&c.sex);
 solo={def,room:sr};
 document.body.classList.add('solo');
 const content=await prepare(def);if(!solo||solo.room!==sr)return;solo.content=content;
 soloMount();
 room.setPresence({at:def.id})}
function soloMount(){if(!solo)return;mount(solo.def,solo.content,solo.room);soloBar();
 const k=solo.def.soloTurn;if(k){const sr=solo.room;const u=sr.watch('g.'+solo.def.id,s=>{const t=s[k];if(typeof t==='number'&&t!==sr.seat&&s.phase!=='end'){clearTimeout(solo.tt);solo.tt=setTimeout(()=>{if(solo&&solo.room===sr&&sr.get('g.'+solo.def.id)[k]===t&&t!==sr.seat)soloPass(false)},2600)}});active.ctx._cl.push(u)}}
function soloBar(){const b=$('#solobar');if(!b||!solo)return;const sr=solo.room,o=sr.other,n=sr.names()[o]||'التاني';
 b.innerHTML=`<span class="sb-me" style="--pc:${color(sr.seat)}"><i>${esc((sr.names()[sr.seat]||'؟').slice(0,1))}</i>دلوقتي مع ${esc(sr.names()[sr.seat]||'')}</span><button class="btn sm" id="sbpass" style="--pc:${color(o)}">📱 سلّم الموبايل لـ${esc(n)}</button>`;
 b.hidden=false;b.querySelector('#sbpass').onclick=()=>{sfx.tap();soloPass(true)}}
/* curtain: hide the screen until the other player taps "أنا ..."; turn games pass without one */
function soloPass(curtain){if(!solo)return;const sr=solo.room,to=sr.other,n=sr.names()[to]||'التاني';
 const swap=()=>{if(!solo||solo.room!==sr)return;closeGame(true);sr.setSeat(to);soloMount()};
 if(!curtain){swap();toast('دور '+n);return}
 const P=$('#pass');P.style.setProperty('--pc',color(to));
 const m=sr.presence(to).sex==='m';
 P.innerHTML=`<div class="center"><svg class="phone" viewBox="0 0 40 64" fill="none" stroke="#fff" stroke-width="3"><rect x="3" y="3" width="34" height="58" rx="7"/><path d="M15 53h10"/></svg>
  <div class="av" style="background:${color(to)}">${esc(n.slice(0,1))}</div><h2>${m?'هات':'هاتي'} الموبايل يا ${esc(n)}</h2>
  <p class="mute" style="margin:0 0 22px">${m?'متبصش':'متبصيش'} على الشاشة غير لما الموبايل يبقى معاك${m?'':'ي'}</p>
  <button class="btn" id="passok">أنا ${esc(n)}، يلا</button></div>`;
 swap();P.classList.add('on');sfx.flip();
 P.querySelector('#passok').onclick=()=>{sfx.pop();P.classList.remove('on')}}
function soloOff(){if(!solo)return;clearTimeout(solo.tt);solo=null;document.body.classList.remove('solo');const b=$('#solobar');if(b)b.hidden=true;$('#pass').classList.remove('on')}
function soloExit(){closeGame();soloOff();go('home');renderHome()}
function soloPick(){if(!room)return;const L=games.filter(g=>soloOK(g)&&!hooks.hidden(g.id));
 modal(`<h3 class="mt">نلعب من موبايل واحد 📱</h3><p class="mute" style="margin:-4px 0 12px">انتو الاتنين جنب بعض؟ اختاروا لعبة، ولما ييجي دور التاني سلّموا الموبايل لبعض.</p>
  <div class="solo-l">${L.map(g=>`<button class="solo-g" data-sg="${g.id}" style="--c1:${g.colors?.[0]||'#ff4d6d'};--c2:${g.colors?.[1]||'#b5174a'}"><span class="gi">${g.icon||heart('#fff')}</span><b>${esc(g.title)}</b></button>`).join('')}</div>
  <p class="mute" style="font-size:13px;margin:10px 0 0">النقط والقلوب بتتحسب في «قصتنا» عادي.</p>`,[{t:'إلغاء',c:'ghost'}]);
 document.querySelector('.solo-l').onclick=e=>{const b=e.target.closest('[data-sg]');if(!b)return;sfx.pop();closeModal();soloStart(b.dataset.sg)}}

function closeGame(swap){UI.say('');$('#peer')&&$('#peer').classList.remove('on');if(!active)return;try{active.def.unmount&&active.def.unmount(active.ctx)}catch(e){console.error(e)}active.ctx._cl.forEach(u=>u());$('#pbody').innerHTML='';active=null;if(!swap){closeModal();if(room)room.setPresence({at:'home'})}}

/* ---------------- shell screens ---------------- */
function renderCouple(){if(!room)return;const n=room.names();
 $('#couple').innerHTML=[0,1].map(i=>`<b style="color:${color(i)}"><span class="dot ${room.online(i)?'on':''}"></span> ${esc(n[i]||'مستني...')}</b>`).join(heart('#ff4d6d','class="beat"'));
 $('#pdot').className='dot '+(room.online(room.other)?'on':'');
 $('#pname').textContent=n[room.other]||'';
}
/* home: the game of the day big, then a compact 3-column grid; «الكل» opens the full list with times */
const MIN={talk:10,know:10,wheel:10,memory:8,treasure:15,wyr:5,draw:8,sent:6,ladder:10,lie:6,emoji:5,speed:3,date:5,song:8,lock:8,topics:6};
const opened=()=>LS.get('opened',[]);
const isNew=g=>g.isNew&&!opened().includes(g.id);
const meta=g=>`${(MIN[g.id]||5).toLocaleString('ar-EG')} ${(MIN[g.id]||5)>10?'دقيقة':'دقايق'} · ${soloOK(g)?'موبايل أو اتنين':'موبايلين'}`;
function dayPick(L){const k=new Date();const n=k.getFullYear()*372+k.getMonth()*31+k.getDate();return L[(n*7919)%L.length]}
const gvars=g=>`--c1:${g.colors?.[0]||'#ff4d6d'};--c2:${g.colors?.[1]||'#b5174a'}`;
const gic=g=>g.icon||heart('#fff');
function sndLabel(){const on=LS.get('sound',true),b=$('#sndBtn');if(b)b.setAttribute('aria-label',on?'الصوت شغال، دوس عشان تقفله':'الصوت مقفول، دوس عشان تشغله');if(b)b.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/>${on?'<path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>':'<path d="M17 9l5 6M22 9l-5 6"/>'}</svg><span>${on?'الصوت':'صامت'}</span>`}
let expanded=false;
function renderHome(){
 const cur=room&&room.get('app').game;let L=games.filter(g=>!hooks.hidden(g.id));try{L=hooks.sort(L)||L}catch(e){}
 const el=$('#games');if(!L.length){el.innerHTML='';renderCouple();return}
 const day=dayPick(L.filter(g=>g.id!=='talk'&&!g.custom).length?L.filter(g=>g.id!=='talk'&&!g.custom):L);
 const rest=L.filter(g=>g!==day),SHOW=5,more=rest.length-SHOW,all=expanded||more<=1;
 const st=g=>{try{return hooks.stat(g.id)||''}catch(e){return''}};
 el.innerHTML=`<button class="gday rise" style="--i:6;${gvars(day)}" data-g="${day.id}"><span class="gd-t">لعبة النهارده</span><span class="gi">${gic(day)}</span><h3>${esc(day.title)}</h3>
  <p>${esc(st(day)||day.desc||'')}</p><span class="gd-r"><small>${esc(meta(day))}</small><span class="gd-go">يلا نلعب</span></span></button>
  <div class="sec-h"><h3>ألعابنا <small class="mute">${L.length.toLocaleString('ar-EG')}</small></h3>${more>1?`<button class="linkb" data-all="1">${expanded?'أقل':'الكل'}</button>`:''}</div>
  <div class="gx-grid">${rest.slice(0,all?rest.length:SHOW).map((g,i)=>`<button class="gx rise ${cur===g.id?'live':''}" style="--i:${all&&i>=SHOW?i-SHOW:7+i};${gvars(g)}" data-g="${g.id}">${isNew(g)?'<i class="nw" aria-label="جديدة"></i>':''}<span class="gi">${gic(g)}</span><b>${esc(g.title)}</b></button>`).join('')}
  ${!all?`<button class="gx more rise" style="--i:${7+SHOW}" data-all="1"><span class="gi"><b>+${more.toLocaleString('ar-EG')}</b></span><b>كل الألعاب</b></button>`:''}</div>
  ${expanded?'<button class="gx-less" data-all="1">اعرض أقل</button>':''}`;
 renderCouple();
 try{hooks.home()}catch(e){console.error(e)}
 sndLabel();
}

/* start({code, seat, name, sex, key}): join the couple's own room (called by admin.js after login) */
/* card -> screen: the tapped card grows into the game screen */
function zoomFrom(card){if(UI.RM||!card)return;const r=card.getBoundingClientRect(),z=document.createElement('div');z.className='gzoom';
 z.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:${getComputedStyle(card).backgroundImage}`;
 z.innerHTML=card.querySelector('.gi')?card.querySelector('.gi').outerHTML:'';document.body.appendChild(z);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{z.classList.add('big')}));
 setTimeout(()=>z.classList.add('out'),420);setTimeout(()=>z.remove(),900)}

let peerOn=null;
function peerWatch(){if(!room)return;const o=room.other,on=room.online(o),n=room.names()[o]||'التاني',p=$('#peer'),f=(room.presence(o)||{}).sex==='f';
 if(peerOn!==null&&on!==peerOn){if(!on&&active){p.textContent=f?`${n} خرجت من اللعبة... مستنيينها ترجع`:`${n} خرج من اللعبة... مستنيينه يرجع`;p.classList.add('on')}
  if(on){p.classList.remove('on');if(active)toast(`${n} ${f?'رجعت':'رجع'} ❤`)}}
 if(!active)p.classList.remove('on');peerOn=on}

async function start(o){
 if(room&&room.code===o.code&&room.seat===o.seat){go('home');renderHome();return room}
 if(room)leave(true);
 $('#net').textContent='بنوصل...';$('#net').classList.add('on');
 try{room=await Net.open({code:o.code,name:o.name,sex:o.sex,seat:o.seat,key:o.key,raw:true})}catch(e){$('#net').classList.remove('on');toast('مش قادرين نوصل للنت، جرّب تاني');sfx.bad();throw e}
 $('#net').classList.toggle('on',!room.connected());$('#net').textContent='النت فصل، بنحاول نوصل...';
 room.onPresence(()=>{renderCouple();peerWatch()});peerOn=room.online(room.other);
 room.onStatus(c=>{$('#net').classList.toggle('on',!c);$('#net').textContent='النت فصل، بنحاول نوصل...'});
 room.watch('p.prefs',s=>{if(s.theme&&s.theme!==LS.get('theme','rose'))UI.setTheme(s.theme)});
 {const t=room.get('p.prefs').theme;if(t)UI.setTheme(t)}
 room.watch('app',s=>{const g=s.game||null;if(solo){if(g&&g!==solo.def.id){const d=games.find(x=>x.id===g);toast(`${room.names()[room.other]||'التاني'} فتح «${d?d.title:''}» عنده`)}return}
  if(g)openGame(g);else if(active){closeGame();go('home');renderHome()}});
 room.on('app','rx',(d,m)=>{if(typeof d==='string'&&d.length<12){fly(d);if(!m.mine)sfx.pop()}});
 room.on('app','hi',(d,m)=>{if(!m.mine){toast(room.names()[m.from]+' دخل');sfx.ping()}});
 room.emit('app','hi',1);
 $('#rx').hidden=false;document.body.classList.add('rxon');
 try{hooks.room(room)}catch(e){console.error(e)}
 renderHome();
 const g=room.get('app').game;if(g)openGame(g);else go('home');
 return room}
function leave(quiet){closeGame();soloOff();if(room)room.leave();room=null;$('#rx').hidden=true;document.body.classList.remove('rxon');if(!quiet)go('auth')}

/* ---------------- wiring ---------------- */
function boot(){
 UI.startBg();
 document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){sfx.tap();go(g.dataset.go)}});
 $('#games').onclick=e=>{if(e.target.closest('[data-all]')){sfx.tap();expanded=!expanded;renderHome();const g=$('#games .sec-h');if(g&&!expanded)g.scrollIntoView({block:'start',behavior:'smooth'});return}const b=e.target.closest('[data-g]');if(!b||!room)return;sfx.pop();zoomFrom(b);room.set('app',{game:b.dataset.g})};
 $('#pback').onclick=()=>{sfx.tap();if(solo)return soloExit();room&&room.set('app',{game:null})};
 $('#nav').onclick=e=>{const b=e.target.closest('[data-nv]');if(!b)return;const v=b.dataset.nv;sfx.tap();
  if(v==='rx'){$('#rx').classList.toggle('open');return}if(v==='story'){window.Us&&Us.openTile?Us.openTile('story'):go('story');return}if(v==='settings'){$('#setBtn').click();return}go('home')};
 $('#pTalk').onclick=()=>{if(!room)return;sfx.pop();room.set('app',{game:'talk'})};
 $('#pSolo').onclick=()=>{sfx.tap();soloPick()};
 $('#sndBtn').onclick=()=>{LS.set('sound',!LS.get('sound',true));renderHome();sfx.tap()};
 /* reactions */
 const RX=['❤️','😂','😘','🥺','🔥','👏'];
 $('#rx .rl').innerHTML=RX.map(r=>`<button data-r="${r}" aria-label="${r}">${r}</button>`).join('');
 $('#rx .rt').onclick=()=>{$('#rx').classList.toggle('open');sfx.tap()};
 $('#rx .rl').onclick=e=>{const b=e.target.closest('[data-r]');if(!b||!room)return;room.emit('app','rx',b.dataset.r)};
 /* close the reactions list when tapping anywhere else */
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#rx'))$('#rx').classList.remove('open')});
 if(window.Us)Us.boot();
 if(window.Admin)Admin.boot();
}

window.Game={register,unregister,boot,start,leave,hooks,renderHome,content,
 template(name,fn){templates[name]=fn},make(name,data){return templates[name]?templates[name](data):null},
 get room(){return room},solo:soloPick,soloStart,get soloRoom(){return solo&&solo.room},get list(){return games.slice()},
 visible(){let L=games.filter(g=>!hooks.hidden(g.id));try{L=hooks.sort(L)||L}catch(e){}return L},meta,isNew,dayPick,get active(){return active&&active.def.id}};
})();
