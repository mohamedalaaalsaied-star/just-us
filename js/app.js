/* app.js — the shell: profile, lobby (create/join room), home menu, synced navigation,
   reactions, settings, and the game-module registry (window.Game).
   Game modules live in games/<id>.js and only call Game.register(). See GAME_API.md. */
(function(){
const {$,esc,LS,sfx,go,toast,modal,closeModal,heart,color,confetti,fly,copy}=UI;
const games=[];             // registered modules, in menu order
let room=null,active=null;  // active = {def, ctx, cleanups}
const contentCache={};

/* ---------------- registry ---------------- */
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

/* ---------------- ctx handed to a game ---------------- */
function makeCtx(def,el,content){
 const scope='g.'+def.id,cl=[];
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
  exit:()=>room.set('app',{game:null}),
  _cl:cl
 };
 return ctx}

async function openGame(id){
 if(active&&active.def.id===id)return;
 closeGame();
 const def=games.find(g=>g.id===id);if(!def)return;
 $('#ptitle').textContent=def.title;
 const el=$('#pbody');el.innerHTML='<div class="waitp"><div class="pulse">'+heart('#fff')+'</div></div>';
 go('play');
 const content=await loadContent(def.content);
 if(!room)return;
 el.innerHTML='';
 const ctx=makeCtx(def,el,content);active={def,ctx};
 room.setPresence({at:id});
 try{def.mount(ctx)}catch(e){console.error(e);el.innerHTML='<p class="center mute">حصلت مشكلة في اللعبة دي</p>'}
}
function closeGame(){if(!active)return;try{active.def.unmount&&active.def.unmount(active.ctx)}catch(e){console.error(e)}active.ctx._cl.forEach(u=>u());$('#pbody').innerHTML='';active=null;closeModal();if(room)room.setPresence({at:'home'})}

/* ---------------- shell screens ---------------- */
function renderCouple(){if(!room)return;const n=room.names();
 $('#couple').innerHTML=[0,1].map(i=>`<b style="color:${color(i)}"><span class="dot ${room.online(i)?'on':''}"></span> ${esc(n[i]||'مستني...')}</b>`).join(heart('#ff4d6d','class="beat"'));
 $('#pdot').className='dot '+(room.online(room.other)?'on':'');
 $('#pname').textContent=n[room.other]||'';
}
function renderHome(){
 const cur=room&&room.get('app').game;
 $('#games').innerHTML=games.map((g,i)=>`<button class="g rise" style="--i:${i};--c1:${g.colors?.[0]||'#ff4d6d'};--c2:${g.colors?.[1]||'#b5174a'}" data-g="${g.id}"><div class="gi">${g.icon||heart('#fff')}</div><div><h3>${esc(g.title)}</h3><p>${esc(g.desc||'')}</p></div><svg class="arr" width="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button>`).join('');
 renderCouple();
 $('#sndBtn').textContent=LS.get('sound',true)?'الصوت: شغال':'الصوت: مقفول';
}

function inviteLink(code){const u=new URL(location.href);u.hash='r-'+code;return u.toString()}

async function enterRoom(code,create){
 const name=LS.get('name','');
 $('#lmsg').textContent='بنوصل...';
 try{room=await Net.open({code,name,create,sex:LS.get('sex','m')})}catch(e){$('#lmsg').textContent=e.message==='no_room'?'مفيش غرفة بالكود ده، اتأكد منه':'مش قادرين نوصل للنت، جرّب تاني';sfx.bad();return}
 $('#lmsg').textContent='';
 LS.set('room',room.code);history.replaceState(null,'','#r-'+room.code);
 room.onPresence(()=>{renderCouple();checkPartner()});
 room.onStatus(c=>{$('#net').classList.toggle('on',!c);$('#net').textContent='النت فصل، بنحاول نوصل...'});
 room.watch('app',s=>{const g=s.game||null;if(g)openGame(g);else if(active){closeGame();go('home');renderHome()}});
 room.on('app','rx',(d,m)=>{if(typeof d==='string'&&d.length<12){fly(d);if(!m.mine)sfx.pop()}});
 room.on('app','hi',(d,m)=>{if(!m.mine){toast(room.names()[m.from]+' دخل');sfx.ping()}});
 room.emit('app','hi',1);
 $('#rx').hidden=false;
 renderHome();
 const g=room.get('app').game;if(g)openGame(g);else{go(partnerSeen()?'home':'wait');renderWait()}
}
function partnerSeen(){return!!room.presence(room.other)}
function checkPartner(){if($('#wait').classList.contains('on')&&room.online(room.other)){sfx.good();confetti(90);go('home');renderHome()}}
function renderWait(){const link=inviteLink(room.code);$('#wcode').textContent=room.code;$('#wlink').textContent=link;
 $('#wwa').href='https://wa.me/?text='+encodeURIComponent('تعالي نلعب سوا ❤ '+link)}

function leaveRoom(){closeGame();if(room)room.leave();room=null;LS.del('room');history.replaceState(null,'',location.pathname+location.search);$('#rx').hidden=true;go('lobby')}

/* ---------------- wiring ---------------- */
function boot(){
 UI.startBg();
 document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){sfx.tap();go(g.dataset.go)}});
 let sex=LS.get('sex','m');
 $('#segsex').onclick=e=>{const b=e.target.closest('button');if(!b)return;sex=b.dataset.s;sfx.tap();$('#segsex').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))};
 $('#saveName').onclick=()=>{const n=$('#myname').value.trim();if(!n){toast('اكتب اسمك');return}LS.set('name',n);LS.set('sex',sex);sfx.good();route()};
 $('#rename').onclick=()=>{$('#myname').value=LS.get('name','');go('setup')};
 $('#segc').onclick=e=>{const b=e.target.closest('button');if(!b)return;sfx.tap();$('#segc').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));$('#lcreate').hidden=b.dataset.m!=='c';$('#ljoin').hidden=b.dataset.m!=='j'};
 $('#bcreate').onclick=()=>{sfx.pop();enterRoom(Net.newCode(),true)};
 $('#bjoin').onclick=()=>{const c=Net.cleanCode($('#jcode').value);if(c.length!==5){toast('الكود ٥ حروف');return}sfx.pop();enterRoom(c,false)};
 $('#jcode').oninput=e=>{e.target.value=Net.cleanCode(e.target.value)};
 $('#wcopy').onclick=()=>copy(inviteLink(room.code));
 $('#wskip').onclick=()=>{go('home');renderHome()};
 $('#games').onclick=e=>{const b=e.target.closest('[data-g]');if(!b||!room)return;sfx.pop();room.set('app',{game:b.dataset.g})};
 $('#pback').onclick=()=>{sfx.tap();room&&room.set('app',{game:null})};
 $('#sndBtn').onclick=()=>{LS.set('sound',!LS.get('sound',true));renderHome();sfx.tap()};
 $('#setBtn').onclick=()=>{$('#sname').value=LS.get('name','');$('#scode').textContent=room?room.code:'';go('settings')};
 $('#ssave').onclick=()=>{const n=$('#sname').value.trim();if(n){LS.set('name',n);room&&room.setPresence({name:n})}sfx.good();toast('اتحفظ');go('home');renderHome()};
 $('#sinvite').onclick=()=>{go('wait');renderWait()};
 $('#sleave').onclick=()=>modal('<h3 class="center" style="font-size:26px">تخرج من الغرفة؟</h3><p class="center mute">تقدر ترجع لها بنفس الكود.</p>',[{t:'اخرج',f:leaveRoom},{t:'لا',c:'ghost'}]);
 /* reactions */
 const RX=['❤️','😂','😘','🥺','🔥','👏'];
 $('#rx .rl').innerHTML=RX.map(r=>`<button data-r="${r}" aria-label="${r}">${r}</button>`).join('');
 $('#rx .rt').onclick=()=>{$('#rx').classList.toggle('open');sfx.tap()};
 $('#rx .rl').onclick=e=>{const b=e.target.closest('[data-r]');if(!b||!room)return;room.emit('app','rx',b.dataset.r)};
 addEventListener('hashchange',()=>{const m=location.hash.match(/^#r-([A-Za-z0-9]{5})$/);if(m&&(!room||room.code!==m[1].toUpperCase())){if(room)leaveRoom();enterRoom(m[1],false)}});
 route();
}
function route(){
 const name=LS.get('name','');
 if(!name){$('#myname').value='';go('setup');return}
 $('#hello').textContent='أهلاً '+name;
 const m=location.hash.match(/^#r-([A-Za-z0-9]{5})$/);
 const code=m?m[1]:LS.get('room','');
 if(code){go('lobby');enterRoom(code,false);return}
 go('lobby');
}

window.Game={register,boot,get room(){return room},get list(){return games.slice()}};
})();
