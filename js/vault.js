/* vault.js — the couple's private, password-protected space (window.Vault).

   There is no server. Everything lives on the same public MQTT brokers the game already
   uses, but sealed with AES-GCM so the brokers (and anyone listening) only see ciphertext:

     lobtna1/v/<vid>/k      {w, d}   the data key (DEK), wrapped with a key made from the password
     lobtna1/d/<did>/m      {r, c}   the couple's data (names, memories, questions...), sealed with the DEK
     lobtna1/d/<did>/a/<id> {c}      one photo, sealed with the DEK

   vid and the wrapping key both come from PBKDF2(password), so the password itself is never
   stored or sent. A wrong password points at an empty topic, which is how a login fails.
   Every logged-in phone keeps an encrypted copy (localStorage + IndexedDB) and republishes it
   if a broker ever forgets, and "backup" downloads the same ciphertext as a file. */
(function(){
const NS='lobtna1',ITER=310000,SALT='lobtna.vault.v1';
const S=crypto.subtle,te=new TextEncoder(),td=new TextDecoder();
const b64=u=>{u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=u=>[...u].map(x=>x.toString(16).padStart(2,'0')).join('');
const {LS}=UI;
const uid=n=>Net.uid(n);

async function pbkdf(pw,salt,iter,bits){const k=await S.importKey('raw',te.encode(String(pw).normalize('NFC')),'PBKDF2',false,['deriveBits']);return new Uint8Array(await S.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:te.encode(salt),iterations:iter},k,bits))}
const aesKey=raw=>S.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
async function seal(key,bytes){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await S.encrypt({name:'AES-GCM',iv},key,bytes));const o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return b64(o)}
async function unseal(key,s){const u=unb64(s);return new Uint8Array(await S.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},key,u.subarray(12)))}
async function keysFor(pw){const b=await pbkdf(pw,SALT,ITER,384);return{vid:hex(b.subarray(0,16)),kek:await aesKey(b.subarray(16,48))}}
async function verifier(pw,salt){return hex(await pbkdf(pw,salt,120000,256))}

/* tiny IndexedDB key-value store for sealed photos */
const idb=(()=>{let p;const db=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open('lobtna',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
 const tx=(m,f)=>db().then(d=>new Promise((res,rej)=>{const t=d.transaction('kv',m),q=f(t.objectStore('kv'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}));
 return{get:k=>tx('readonly',s=>s.get(k)).catch(()=>null),set:(k,v)=>tx('readwrite',s=>s.put(v,k)).catch(()=>{}),del:k=>tx('readwrite',s=>s.delete(k)).catch(()=>{})}})();

let bus=null;const B=()=>bus||(bus=Net.bus());
const T={k:vid=>`${NS}/v/${vid}/k`,m:did=>`${NS}/d/${did}/m`,a:(did,id)=>`${NS}/d/${did}/a/${id}`};

/* wait for a retained message. settle>0 keeps listening that long after the first one and returns the newest (by .r) */
async function fetchRetained(topic,ms,settle=0){await B().ready;return new Promise(res=>{let best=null,st=null,done=false;
 const fin=()=>{if(done)return;done=true;clearTimeout(to);clearTimeout(st);un();res(best)};
 const un=B().sub(topic,d=>{if(!best||(d.r||0)>(best.r||0))best=d;if(!settle)fin();else if(!st)st=setTimeout(fin,settle)});
 const to=setTimeout(fin,ms)})}

/* ---------------- state ---------------- */
let sess=null;   // {vid, did, dek(b64), k:{w,d}}
let dek=null,doc=null,rec=null;const W=new Set();
const photoMem={};let liveUn=null,healT=null;

async function loadDoc(r){const d=JSON.parse(td.decode(await unseal(dek,r.c)));d.rev=r.r;return d}
function emit(){W.forEach(f=>{try{f(doc)}catch(e){console.error(e)}})}
function keep(){LS.set('vs',sess);LS.set('vs.m',rec)}

async function useSession(s,r){
 sess=s;dek=await aesKey(unb64(s.dek));
 if(r){rec=r;doc=await loadDoc(r)}
 keep();live()}

/* live updates + self-healing */
function live(){
 if(liveUn)liveUn();
 liveUn=B().sub(T.m(sess.did),async r=>{
  if(!r||typeof r.c!=='string')return;
  if(rec&&r.r<rec.r){heal();return}           // broker has an older copy: put ours back
  if(rec&&r.r===rec.r)return;
  try{const d=await loadDoc(r);rec=r;doc=d;keep();emit()}catch(e){}
 });
 clearTimeout(healT);
 /* if a broker forgot our data (public brokers can be wiped), publish the local copy again */
 healT=setTimeout(async()=>{const m=await fetchRetained(T.m(sess.did),5000);if(!m||m.r<rec.r)heal();
  const k=await fetchRetained(T.k(sess.vid),5000);if(!k&&doc&&doc.k&&doc.k.vid===sess.vid)B().pub(T.k(sess.vid),{w:doc.k.w,d:sess.did},true)},4000);
}
function heal(){if(rec)B().pub(T.m(sess.did),rec,true)}

async function publishDoc(d){
 const r={r:(rec?rec.r:0)+1,c:await seal(dek,te.encode(JSON.stringify({...d,rev:undefined})))};
 rec=r;doc={...d,rev:r.r};keep();
 await B().pub(T.m(sess.did),r,true);emit();return doc}

const BLANK=()=>({v:1,couple:{names:['',''],sex:['m','f'],since:'',story:''},dates:[],memories:[],photos:[],notes:[],
 extra:{know:[],wheel:[],wyr:[]},quizzes:[],hidden:[],admin:null,room:'',k:null});

const Vault={
 get doc(){return doc},get key(){return dek},get ready(){return!!doc},
 hasSession(){return!!LS.get('vs',null)},
 onChange(f){W.add(f);return()=>W.delete(f)},

 /* reopen on this phone without typing the password again */
 async restore(){const s=LS.get('vs',null),r=LS.get('vs.m',null);if(!s)throw new Error('nosess');
  if(r){await useSession(s,r);return doc}
  const m=await fetchRetained(T.m(s.did),9000,1500);if(!m)throw new Error('nodoc');await useSession(s,m);return doc},

 /* -> doc, or throws 'bad' (wrong password) | 'nodoc' (data missing on brokers) */
 async login(pw,lockVid){
  const {vid,kek}=await keysFor(pw);
  if(lockVid&&vid!==lockVid)throw new Error('bad');
  const k=await fetchRetained(T.k(vid),4000);
  if(!k||!k.w)throw new Error('bad');
  let raw;try{raw=await unseal(kek,k.w)}catch(e){throw new Error('bad')}
  const m=await fetchRetained(T.m(k.d),9000,1500);
  if(!m){sess={vid,did:k.d,dek:b64(raw),k};LS.set('vs.pending',sess);throw new Error('nodoc')}
  await useSession({vid,did:k.d,dek:b64(raw)},m);return doc},

 /* first time: make a new space. info: {names, sex, since, pw, adminPw} */
 async create(info){
  const {vid,kek}=await keysFor(info.pw);
  if(await fetchRetained(T.k(vid),3500))throw new Error('taken');
  const raw=crypto.getRandomValues(new Uint8Array(32)),did=uid(16);
  const w=await seal(kek,raw);
  sess={vid,did,dek:b64(raw)};dek=await aesKey(raw);rec=null;
  const d=BLANK();d.couple.names=info.names;d.couple.sex=info.sex;d.couple.since=info.since||'';
  d.room='v'+uid(15);d.k={vid,w};
  if(info.adminPw){const s=uid(12);d.admin={s,h:await verifier(info.adminPw,s)}}
  await B().pub(T.k(vid),{w,d:did},true);
  await publishDoc(d);live();return doc},

 /* change the data: Vault.save(d => { d.memories.push(...) }) */
 async save(mut){const d=JSON.parse(JSON.stringify(doc));delete d.rev;await mut(d);return publishDoc(d)},

 /* admin (dashboard) password: a soft lock inside the encrypted data */
 hasAdmin(){return!!(doc&&doc.admin)},
 async checkAdmin(pw){if(!doc.admin)return true;return(await verifier(pw,doc.admin.s))===doc.admin.h},
 async setAdmin(pw){const s=uid(12),v=pw?{s,h:await verifier(pw,s)}:null;return Vault.save(d=>{d.admin=v})},

 /* new login password: rewrap the same data key under the new password; old one stops working */
 async changePassword(pw){
  const {vid,kek}=await keysFor(pw);if(vid===sess.vid)return;
  if(await fetchRetained(T.k(vid),3500))throw new Error('taken');
  const w=await seal(kek,unb64(sess.dek)),old=sess.vid;
  sess.vid=vid;await B().pub(T.k(vid),{w,d:sess.did},true);
  await Vault.save(d=>{d.k={vid,w}});
  B().pub(T.k(old),null,true);return vid},

 /* photos: dataURL (jpeg) -> id */
 async putPhoto(dataURL){const id=uid(12),bytes=unb64(dataURL.split(',')[1]);const c=await seal(dek,bytes);
  photoMem[id]=dataURL;idb.set(sess.did+'/'+id,c);await B().pub(T.a(sess.did,id),{c},true);return id},
 photo(id){if(!id)return Promise.resolve(null);if(photoMem[id])return Promise.resolve(photoMem[id]);
  return photoMem[id]=(async()=>{let c=await idb.get(sess.did+'/'+id);
   if(!c){const r=await fetchRetained(T.a(sess.did,id),15000);c=r&&r.c;if(c)idb.set(sess.did+'/'+id,c)}
   if(!c){delete photoMem[id];return null}
   try{const u='data:image/jpeg;base64,'+b64(await unseal(dek,c));photoMem[id]=u;return u}catch(e){delete photoMem[id];return null}})()},
 async delPhoto(id){delete photoMem[id];idb.del(sess.did+'/'+id);await B().pub(T.a(sess.did,id),null,true)},
 allPhotoIds(){const d=doc||BLANK(),s=new Set(d.photos.map(p=>p.id));d.memories.forEach(m=>(m.ph||[]).forEach(x=>s.add(x)));(d.rewards||[]).forEach(r=>r.ph&&s.add(r.ph));return[...s]},

 /* republish everything this phone has (after a broker wipe) */
 async republish(){heal();if(doc.k)B().pub(T.k(sess.vid),{w:doc.k.w,d:sess.did},true);let n=0;
  for(const id of Vault.allPhotoIds()){const c=await idb.get(sess.did+'/'+id);if(c){B().pub(T.a(sess.did,id),{c},true);n++}}return n},

 /* backup file: all ciphertext, useless without the password */
 async backup(onProgress){const photos={};const ids=Vault.allPhotoIds();let i=0;
  for(const id of ids){let c=await idb.get(sess.did+'/'+id);if(!c){const r=await fetchRetained(T.a(sess.did,id),12000);c=r&&r.c}if(c)photos[id]=c;onProgress&&onProgress(++i,ids.length)}
  return JSON.stringify({lobtna:1,at:new Date().toISOString(),vid:sess.vid,did:sess.did,k:doc.k,m:rec,photos})},
 async restoreBackup(text,pw){
  const b=JSON.parse(text);if(!b||b.lobtna!==1||!b.m||!b.k)throw new Error('file');
  const {vid,kek}=await keysFor(pw);
  let raw;try{raw=await unseal(kek,b.k.vid===vid?b.k.w:'')}catch(e){throw new Error('bad')}
  sess={vid,did:b.did,dek:b64(raw)};dek=await aesKey(raw);
  await B().pub(T.k(vid),{w:b.k.w,d:b.did},true);
  const cur=await fetchRetained(T.m(b.did),4000,800);
  const m=cur&&cur.r>b.m.r?cur:b.m;await B().pub(T.m(b.did),m,true);
  for(const id in b.photos){idb.set(b.did+'/'+id,b.photos[id]);B().pub(T.a(b.did,id),{c:b.photos[id]},true)}
  await useSession(sess,m);return doc},

 lockFile(){return JSON.stringify({vid:sess.vid})},
 logout(){if(liveUn)liveUn();liveUn=null;clearTimeout(healT);sess=dek=doc=rec=null;LS.del('vs');LS.del('vs.m');LS.del('vs.pending');LS.del('vseat')}
};
window.Vault=Vault;
})();
