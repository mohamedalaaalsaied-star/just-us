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
const hooks={content:async(name,c)=>c,hidden:()=>false,home:()=>{},room:()=>{},opened:()=>{}};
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
  /* a round finished: logs it in "قصتنا", adds hearts, and shows the shared result sheet once per phone.
     r = {id (same on both phones), title?, w: winner seat|-1, sc:[a,b]?, pct?, note?, quiet?, h?} */
  done:r=>{try{window.Story&&Story.record(def,r)}catch(e){console.error(e)}},
  cleanup:fn=>{cl.push(fn)},
  hash:x=>{const s=typeof x==='string'?x:JSON.stringify(x);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(36)},
  _cl:cl
 };
 return ctx}

async function openGame(id){
 if(active&&active.def.id===id)return;
 closeGame();
 const def=games.find(g=>g.id===id);if(!def)return;
 $('#ptitle').textContent=def.title;
 const el=$('#pbody');el.innerHTML='<div class="skel" aria-label="بنحمّل"><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s3"></i><i class="s3"></i></div>';
 go('play');
 let content=await loadContent(def.content);
 try{content=await hooks.content(def.content,content?JSON.parse(JSON.stringify(content)):null,def.id)}catch(e){console.error(e)}
 if(!room)return;
 el.innerHTML='';
 const ctx=makeCtx(def,el,content);active={def,ctx};
 room.setPresence({at:id});
 try{hooks.opened(id)}catch(e){}
 try{def.mount(ctx)}catch(e){console.error(e);el.innerHTML='<p class="center mute">حصلت مشكلة في اللعبة دي</p>'}
}
function closeGame(){$('#peer')&&$('#peer').classList.remove('on');if(!active)return;try{active.def.unmount&&active.def.unmount(active.ctx)}catch(e){console.error(e)}active.ctx._cl.forEach(u=>u());$('#pbody').innerHTML='';active=null;closeModal();if(room)room.setPresence({at:'home'})}

/* ---------------- shell screens ---------------- */
function renderCouple(){if(!room)return;const n=room.names();
 $('#couple').innerHTML=[0,1].map(i=>`<b style="color:${color(i)}"><span class="dot ${room.online(i)?'on':''}"></span> ${esc(n[i]||'مستني...')}</b>`).join(heart('#ff4d6d','class="beat"'));
 $('#pdot').className='dot '+(room.online(room.other)?'on':'');
 $('#pname').textContent=n[room.other]||'';
}
function renderHome(){
 const cur=room&&room.get('app').game;
 $('#games').innerHTML=games.filter(g=>!hooks.hidden(g.id)).map((g,i)=>`<button class="g rise ${cur===g.id?'live':''}" style="--i:${i};--c1:${g.colors?.[0]||'#ff4d6d'};--c2:${g.colors?.[1]||'#b5174a'}" data-g="${g.id}">${g.isNew?'<span class="badge">جديد</span>':''}<div class="gi">${g.icon||heart('#fff')}</div><h3>${esc(g.title)}</h3><p>${esc(g.desc||'')}</p></button>`).join('');
 renderCouple();
 try{hooks.home()}catch(e){console.error(e)}
 $('#sndBtn').textContent=LS.get('sound',true)?'الصوت: شغال':'الصوت: مقفول';
}

/* start({code, seat, name, sex, key}): join the couple's own room (called by admin.js after login) */
/* card -> screen: the tapped card grows into the game screen */
function zoomFrom(card){if(UI.RM||!card)return;const r=card.getBoundingClientRect(),z=document.createElement('div');z.className='gzoom';
 z.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:${getComputedStyle(card).backgroundImage}`;
 z.innerHTML=card.querySelector('.gi')?card.querySelector('.gi').outerHTML:'';document.body.appendChild(z);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{z.classList.add('big')}));
 setTimeout(()=>z.classList.add('out'),420);setTimeout(()=>z.remove(),900)}

let peerOn=null;
function peerWatch(){const o=room.other,on=room.online(o),n=room.names()[o]||'التاني',p=$('#peer'),f=(room.presence(o)||{}).sex==='f';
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
 room.watch('app',s=>{const g=s.game||null;if(g)openGame(g);else if(active){closeGame();go('home');renderHome()}});
 room.on('app','rx',(d,m)=>{if(typeof d==='string'&&d.length<12){fly(d);if(!m.mine)sfx.pop()}});
 room.on('app','hi',(d,m)=>{if(!m.mine){toast(room.names()[m.from]+' دخل');sfx.ping()}});
 room.emit('app','hi',1);
 $('#rx').hidden=false;document.body.classList.add('rxon');
 try{hooks.room(room)}catch(e){console.error(e)}
 renderHome();
 const g=room.get('app').game;if(g)openGame(g);else go('home');
 return room}
function leave(quiet){closeGame();if(room)room.leave();room=null;$('#rx').hidden=true;document.body.classList.remove('rxon');if(!quiet)go('auth')}

/* ---------------- wiring ---------------- */
function boot(){
 UI.startBg();
 document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){sfx.tap();go(g.dataset.go)}});
 $('#games').onclick=e=>{const b=e.target.closest('[data-g]');if(!b||!room)return;sfx.pop();zoomFrom(b);room.set('app',{game:b.dataset.g})};
 $('#pback').onclick=()=>{sfx.tap();room&&room.set('app',{game:null})};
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
 get room(){return room},get list(){return games.slice()},get active(){return active&&active.def.id}};
})();
