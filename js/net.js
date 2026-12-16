/* net.js — online rooms for exactly two players.
   Transport: public MQTT brokers over secure WebSocket (no account, no server of ours).
   Both brokers are used at once and every message is idempotent, so one broker
   going down does not split the couple. `?net=local` uses BroadcastChannel
   (two tabs on one computer) for testing.

   Room data model (all under  lobtna1/<CODE>/ ):
     p/<seat>          presence, retained   {name, on, at, t}
     s/<scope>/<key>   shared state, retained, per-key last-writer-wins {v, by, val}
     e                 events, not retained {id, by, scope, type, data}
     a/<id>            shared images, retained {d: dataURL}
   Scopes that start with "p." (daily answers, moods, letters, story log...) are durable:
   every phone keeps a local copy and puts back anything a broker forgot when it reconnects.
   Exposes window.Net. */
(function(){
const NS='lobtna1';
const ALPHA='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const MQTT_SRC=['https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js','https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js'];
const uid=(n=10)=>{let s='';const a=crypto.getRandomValues(new Uint8Array(n));for(const x of a)s+='abcdefghijkmnpqrstuvwxyz23456789'[x%32];return s};
const newCode=()=>{let s='';const a=crypto.getRandomValues(new Uint8Array(5));for(const x of a)s+=ALPHA[x%ALPHA.length];return s};
const cleanCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);

function loadScript(srcs){return new Promise((res,rej)=>{if(window.mqtt)return res();let i=0;const next=()=>{if(i>=srcs.length)return rej(new Error('lib'));const s=document.createElement('script');s.src=srcs[i++];s.onload=()=>window.mqtt?res():next();s.onerror=next;document.head.appendChild(s)};next()})}

/* ---------- transports: {connect(will), pub(path,data,retain), onMsg(fn), onStatus(fn), close()} ---------- */
function mqttTransport(code){
 const base=`${NS}/${code}/`;let clients=[],h=()=>{},st=()=>{};
 const status=()=>st(clients.some(c=>c.connected));
 return{
  async connect(will){
   await loadScript(MQTT_SRC);
   const cid='lb_'+uid(8);
   clients=BROKERS.map((url,i)=>{const c=window.mqtt.connect(url,{clientId:cid+'_'+i,clean:true,keepalive:20,reconnectPeriod:2500,connectTimeout:9000,
     will:{topic:base+will.path,payload:JSON.stringify(will.data),qos:1,retain:true}});
    c.on('connect',()=>{c.subscribe(base+'#',{qos:1});status()});
    c.on('close',status);c.on('offline',status);c.on('error',()=>{});
    c.on('message',(t,p)=>{const path=t.slice(base.length);if(!p||!p.length)return h(path,null);try{h(path,JSON.parse(new TextDecoder().decode(p)))}catch(e){}});
    return c});
   /* resolve when the first broker connects (or after 10 s either way) */
   await new Promise(r=>{const t=setTimeout(r,10000);clients.forEach(c=>c.once('connect',()=>{clearTimeout(t);r()}))});
  },
  pub(path,data,retain){const p=data==null?'':JSON.stringify(data);clients.forEach(c=>{if(c.connected)c.publish(base+path,p,{qos:1,retain:!!retain})})},
  onMsg(f){h=f},onStatus(f){st=f},
  close(){clients.forEach(c=>{try{c.end(true)}catch(e){}});clients=[]}
 }}

function localTransport(code){
 const key=`lbret:${code}:`;let ch,h=()=>{},st=()=>{},will;
 return{
  async connect(w){will=w;ch=new BroadcastChannel('lobtna-'+code);ch.onmessage=e=>h(e.data.path,e.data.data);
   addEventListener('pagehide',()=>this.pub(will.path,will.data,true));
   setTimeout(()=>{st(true);for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(key))try{h(k.slice(key.length),JSON.parse(localStorage.getItem(k)))}catch(e){}}},50)},
  pub(path,data,retain){if(retain){try{localStorage.setItem(key+path,JSON.stringify(data))}catch(e){}}ch&&ch.postMessage({path,data});setTimeout(()=>h(path,data),0)},
  onMsg(f){h=f},onStatus(f){st=f},close(){ch&&ch.close()}
 }}

/* ---------- end-to-end encryption wrapper ----------
   With a key (the couple's vault key, AES-GCM) every payload is sealed before it leaves
   the phone, so the public brokers only ever see ciphertext. Unsealed messages are ignored. */
const b64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function seal(key,obj){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(obj))));const o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return{x:b64(o)}}
async function unseal(key,rec){const u=unb64(rec.x);return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},key,u.subarray(12))))}
function sealed(T,key){
 let h=()=>{},chain=Promise.resolve();
 T.onMsg((path,data)=>{if(data==null)return h(path,null);if(!data||typeof data.x!=='string')return;unseal(key,data).then(d=>h(path,d),()=>{})});
 return{
  async connect(will){return T.connect({path:will.path,data:await seal(key,will.data)})},
  /* keep publish order: each seal waits for the previous one */
  pub(path,data,retain){if(data==null){chain=chain.then(()=>T.pub(path,null,retain));return}chain=chain.then(()=>seal(key,data)).then(d=>T.pub(path,d,retain),()=>{})},
  onMsg(f){h=f},onStatus:f=>T.onStatus(f),close:()=>T.close()
 }}

/* ---------- bus: exact-topic pub/sub with retained messages (used by vault.js) ---------- */
function bus(){
 const subs={};const deliver=(t,d)=>{const s=subs[t];if(s&&d!=null)s.forEach(f=>{try{f(d)}catch(e){console.error(e)}})};
 if(new URLSearchParams(location.search).get('net')==='local'){
  const ch=new BroadcastChannel('lobtna-bus');ch.onmessage=e=>deliver(e.data.t,e.data.d);
  return{ready:Promise.resolve(),
   sub(t,f){(subs[t]||(subs[t]=new Set())).add(f);setTimeout(()=>{const v=localStorage.getItem('lbbus:'+t);if(v&&subs[t]&&subs[t].has(f))f(JSON.parse(v))},40);return()=>subs[t].delete(f)},
   pub(t,d,ret){if(ret){try{d==null?localStorage.removeItem('lbbus:'+t):localStorage.setItem('lbbus:'+t,JSON.stringify(d))}catch(e){}}ch.postMessage({t,d});setTimeout(()=>deliver(t,d),0);return Promise.resolve()},
   close(){ch.close()}}}
 let clients=[];
 const ready=loadScript(MQTT_SRC).then(()=>{const cid='lv_'+uid(8);
  clients=BROKERS.map((url,i)=>{const c=window.mqtt.connect(url,{clientId:cid+'_'+i,clean:true,keepalive:30,reconnectPeriod:3000,connectTimeout:9000});
   c.on('connect',()=>{const ts=Object.keys(subs).filter(t=>subs[t].size);if(ts.length)c.subscribe(ts,{qos:1})});
   c.on('error',()=>{});
   c.on('message',(t,p)=>{if(!p||!p.length)return;try{deliver(t,JSON.parse(new TextDecoder().decode(p)))}catch(e){}});return c});
  return new Promise(r=>{const t=setTimeout(r,10000);clients.forEach(c=>c.once('connect',()=>{clearTimeout(t);r()}))})});
 return{ready,
  sub(t,f){const s=subs[t]||(subs[t]=new Set());const first=!s.size;s.add(f);if(first)clients.forEach(c=>c.connected&&c.subscribe(t,{qos:1}));
   return()=>{s.delete(f);if(!s.size)clients.forEach(c=>c.connected&&c.unsubscribe(t))}},
  /* publishes go to both brokers; mqtt.js queues them while a broker is reconnecting */
  pub(t,d,ret){return ready.then(()=>{const p=d==null?'':JSON.stringify(d);clients.forEach(c=>c.publish(t,p,{qos:1,retain:!!ret}))})},
  close(){clients.forEach(c=>{try{c.end(true)}catch(e){}})}}
}

/* ---------- room ---------- */
/* Net.open({code, name, create}) -> Promise<Room>
   create:true makes you seat 0. A joiner takes seat 1 (or the seat that already has their name). */
/* Vault rooms pass {seat, key, raw:true}: fixed seat, long random code, encrypted payloads. */
async function open({code,name,create,sex,seat:fixed,key,raw}){
 code=raw?String(code):cleanCode(code);
 const mode=new URLSearchParams(location.search).get('net')==='local'?'local':'mqtt';
 let T=mode==='local'?localTransport(code):mqttTransport(code);
 if(key)T=sealed(T,key);
 const saved=fixed!=null?fixed:UI.LS.get('seat.'+code,null);
 let seat=create?0:(saved??1);
 const pres=[null,null];               // presence of both seats
 const state={};                       // scope -> key -> {v,by,val}
 const watchers={};                    // scope -> Set(fn)
 const evh={};                         // scope|type -> Set(fn)
 const presW=new Set(),statW=new Set();
 const assets={},assetW={};
 const seen=new Set();let clock=0,connected=false,myPres={name,sex,on:true,at:'home'};
 const newer=(a,b)=>!b||a.v>b.v||(a.v===b.v&&a.by>b.by);
 /* durable scopes ("p.*"): local copy on this phone, republished after a broker wipe */
 const DK='dur.'+code,durable=sc=>sc.slice(0,2)==='p.';let dtimer=null;
 const saveDur=()=>{dtimer=null;const o={};for(const sc in state)if(durable(sc))o[sc]=state[sc];UI.LS.set(DK,o)};

 const pending={};let ptimer=null;
 function notify(scope,keys,mine){const w=watchers[scope];if(!w)return;const snap=get(scope);w.forEach(f=>{try{f(snap,keys,mine)}catch(e){console.error(e)}})}
 function flush(){ptimer=null;for(const sc in pending){const {keys,mine}=pending[sc];delete pending[sc];notify(sc,keys,mine)}}
 function apply(scope,key,rec,quiet){
  const s=state[scope]||(state[scope]={});
  if(rec.v>clock)clock=rec.v;
  if(!newer(rec,s[key]))return false;
  s[key]=rec;
  if(durable(scope)&&!dtimer)dtimer=setTimeout(saveDur,400);
  if(!quiet){const p=pending[scope]||(pending[scope]={keys:[],mine:rec.by===seat});p.keys.push(key);if(!ptimer)ptimer=setTimeout(flush,40)}
  return true}
 function get(scope){const s=state[scope]||{},o={};for(const k in s)if(s[k].val!==null&&s[k].val!==undefined)o[k]=s[k].val;return o}

 T.onMsg((path,data)=>{
  const [kind,...rest]=path.split('/');
  if(kind==='p'){const i=+rest[0];if(i!==0&&i!==1)return;pres[i]=data;presW.forEach(f=>f(pres.slice()));
   /* someone else claims my seat with another name: keep it, they are the stale one */
   return}
  if(kind==='s'&&data&&typeof data.v==='number'){apply(rest[0],rest.slice(1).join('/'),data);return}
  if(kind==='b'&&data&&data.recs){const ch=[];for(const k in data.recs){const r=data.recs[k];if(r&&typeof r.v==='number'&&apply(data.scope,k,r,true))ch.push(k)}if(ch.length)notify(data.scope,ch,data.by===seat);return}
  if(kind==='e'&&data&&data.id){if(seen.has(data.id))return;seen.add(data.id);const f=evh[data.scope+'|'+data.type];if(f)f.forEach(fn=>{try{fn(data.data,{from:data.by,mine:data.by===seat})}catch(e){console.error(e)}});return}
  if(kind==='a'&&data&&data.d){const id=rest[0];assets[id]=data.d;(assetW[id]||[]).forEach(f=>f(data.d));delete assetW[id]}
 });
 T.onStatus(c=>{const was=connected;connected=c;if(c&&!was)T.pub('p/'+seat,{...myPres,on:true,t:Date.now()},true);statW.forEach(f=>f(c))});

 await T.connect({path:'p/'+seat,data:{name,on:false,t:Date.now()}});
 /* wait briefly for retained presence to arrive, then settle the seat */
 await new Promise(r=>setTimeout(r,mode==='local'?150:1500));
 if(!create&&saved==null){
  if(pres[0]&&pres[0].name===name&&!(pres[1]&&pres[1].name===name))seat=0;else seat=1;
 }
 if(fixed==null&&!create&&!pres[0]&&!pres[1]){T.close();throw new Error('no_room')}
 UI.LS.set('seat.'+code,seat);
 /* put back durable records the brokers no longer have (or have older) */
 const heal=()=>{const c=UI.LS.get(DK,{});for(const sc in c)for(const k in c[sc]){const r=c[sc][k];if(r&&typeof r.v==='number'&&apply(sc,k,r,true))T.pub(`s/${sc}/${k}`,r,true)}};
 heal();
 const pub=()=>T.pub('p/'+seat,{...myPres,on:true,t:Date.now()},true);
 pub();
 /* the will was registered on seat chosen before settling; re-register cheaply by publishing presence regularly */
 const beat=setInterval(pub,25000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')pub()});
 addEventListener('pagehide',()=>T.pub('p/'+seat,{...myPres,on:false,t:Date.now()},true));

 const room={
  code,mode,
  get seat(){return seat},get other(){return 1-seat},
  names(){return[0,1].map(i=>(pres[i]&&pres[i].name)||(i===seat?name:''))},
  online(i){return i===seat?connected:!!(pres[i]&&pres[i].on)},
  presence(i){return pres[i]},
  connected(){return connected},
  setPresence(patch){Object.assign(myPres,patch);pub()},
  onPresence(f){presW.add(f);return()=>presW.delete(f)},
  onStatus(f){statW.add(f);return()=>statW.delete(f)},
  /* shared state */
  get,
  set(scope,patch){const recs={},ch=[];for(const k in patch){const rec={v:++clock,by:seat,val:patch[k]===undefined?null:patch[k]};recs[k]=rec;if(apply(scope,k,rec,true))ch.push(k)}
   T.pub('b',{scope,by:seat,recs},false);for(const k in recs)T.pub(`s/${scope}/${k}`,recs[k],true);if(ch.length)notify(scope,ch,true)},
  reset(scope,obj={}){const cur=get(scope),p={};for(const k in cur)p[k]=null;Object.assign(p,obj);room.set(scope,p)},
  watch(scope,f){(watchers[scope]||(watchers[scope]=new Set())).add(f);return()=>watchers[scope].delete(f)},
  /* events */
  emit(scope,type,data){const m={id:uid(12),by:seat,scope,type,data};seen.add(m.id);const f=evh[scope+'|'+type];if(f)f.forEach(fn=>{try{fn(data,{from:seat,mine:true})}catch(e){console.error(e)}});T.pub('e',m,false)},
  on(scope,type,f){const k=scope+'|'+type;(evh[k]||(evh[k]=new Set())).add(f);return()=>evh[k].delete(f)},
  /* images */
  putAsset(d){const id=uid(10);assets[id]=d;T.pub('a/'+id,{d},true);return id},
  getAsset(id,timeout=15000){if(assets[id])return Promise.resolve(assets[id]);return new Promise(r=>{(assetW[id]||(assetW[id]=[])).push(r);setTimeout(()=>r(assets[id]||null),timeout)})},
  leave(){clearInterval(beat);T.pub('p/'+seat,{...myPres,on:false,t:Date.now()},true);setTimeout(()=>T.close(),300)}
 };
 return room}

/* one phone, two players: a room that lives only in this tab. Game scopes (app, g.*) stay here;
   durable scopes (p.*: hearts, story log, bucket list...) and images go to the couple's real room.
   The seat is whoever holds the phone now; the shell switches it with setSeat(). */
function solo(main,seat0,names,sexes){
 let seat=seat0||0,clock=0;const state={},watchers={},evh={};
 const local=sc=>sc.slice(0,2)!=='p.';
 const get=sc=>{if(!local(sc))return main.get(sc);const s=state[sc]||{},o={};for(const k in s)if(s[k]!==null&&s[k]!==undefined)o[k]=JSON.parse(JSON.stringify(s[k]));return o};
 const room={
  code:main.code,mode:'solo',solo:true,
  get seat(){return seat},get other(){return 1-seat},setSeat(i){seat=i?1:0},
  names:()=>[0,1].map(i=>(names&&names[i])||main.names()[i]||''),
  online:()=>true,
  presence:i=>({name:room.names()[i],sex:(sexes&&sexes[i])||(i?'f':'m'),on:true,at:'solo'}),
  connected:()=>true,setPresence(){},
  onPresence:()=>()=>{},onStatus:()=>()=>{},
  get,
  set(sc,patch){if(!local(sc))return main.set(sc,patch);const s=state[sc]||(state[sc]={}),keys=[];++clock;
   for(const k in patch){s[k]=patch[k]===undefined?null:JSON.parse(JSON.stringify(patch[k]));keys.push(k)}
   const w=watchers[sc];if(w&&keys.length){const snap=get(sc);w.forEach(f=>{try{f(snap,keys,true)}catch(e){console.error(e)}})}},
  reset(sc,obj={}){const cur=get(sc),p={};for(const k in cur)p[k]=null;Object.assign(p,obj);room.set(sc,p)},
  watch(sc,f){if(!local(sc))return main.watch(sc,f);(watchers[sc]||(watchers[sc]=new Set())).add(f);return()=>watchers[sc].delete(f)},
  emit(sc,type,data){const f=evh[sc+'|'+type];if(f)f.forEach(fn=>{try{fn(data,{from:seat,mine:true})}catch(e){console.error(e)}})},
  on(sc,type,f){const k=sc+'|'+type;(evh[k]||(evh[k]=new Set())).add(f);return()=>evh[k].delete(f)},
  putAsset:d=>main.putAsset(d),getAsset:(id,t)=>main.getAsset(id,t),
  leave(){}
 };
 return room}

window.Net={open,newCode,cleanCode,bus,uid,solo};
})();
