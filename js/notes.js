/* notes.js — popup messages (window.Notes): write a short message and it pops up on the other phone
   right away, wherever they are in the app (even mid-game). If they are offline, it pops the next
   time they open the app. The sender sees when it was seen and when it got a heart.

   Shared, durable room state (net.js keeps it on both phones and heals broker wipes):
     p.notes   <id>: {by, to, t, k, at}   one message (k = card style), written only by the sender
               s.<id>: seenAt              written only by the receiver
               h.<id>: heartAt             written only by the receiver
   Entry points: the «رسالة» button on the home partner card, and ✍️ in the reactions bubble. */
(function(){
const {$,esc,LS,sfx,toast,modal,closeModal,heart,burst}=UI;
const R=()=>Game.room;
const me=()=>Us.me(),ot=()=>Us.ot(),nm=i=>Us.nm(i),g=(s,i)=>Us.g(s,i),male=i=>Us.male(i);
const KEEP=40;              // each sender keeps their last 40 messages
const MAX=220;
/* card styles: key -> [emoji, label, color a, color b] */
const KINDS={love:['💌','حب','#ff6b88','#c2163e'],miss:['🥺','وحشتني','#748ffc','#4c3fb8'],fun:['😂','هزار','#ffc857','#f08c00'],sun:['☀️','صباح','#ffa94d','#e8590c'],moon:['🌙','مسا','#9775fa','#3b2a7a']};
/* ready lines; {male|female} is chosen by who receives it */
const QUICK=['بحب{ك|ِك} ❤','وحشت{ني|يني} أوي','بتعمل{|ي} إيه دلوقتي؟','{تعالى|تعالي} نلعب 🎮','صباح الفل ☀️','{تصبح|تصبحي} على خير 🌙','فاكر{|ة} أول مرة اتقابلنا؟','أنا فخور{|ة} بي{ك|ِك}'];

const st=()=>{const r=R();return r?r.get('p.notes'):{}};
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function all(){const s=st(),o=[];for(const k in s){const v=s[k];if(v&&typeof v==='object'&&!/^[sh]\./.test(k))o.push({id:k,...v,seen:s['s.'+k]||null,hrt:s['h.'+k]||null})}return o.sort((a,b)=>a.at-b.at)}
const shownKey=()=>'nshown.'+me();
const shown=()=>LS.get(shownKey(),[]);
function markShown(id){const L=shown();if(!L.includes(id)){L.push(id);LS.set(shownKey(),L.slice(-80))}}

/* ---------------- compose ---------------- */
let kind='love';
function compose(prefill){const r=R();if(!r)return toast('استنى لحد ما نتوصل');const o=ot();sfx.tap();
 const hist=all().slice(-6).reverse();
 modal(`<div class="nt-c"><h3 class="mt center">${g('رسالة {له|لها}',o)} <span class="nt-to">${esc(nm(o))}</span></h3>
  <p class="mute center nt-sub">${r.online(o)?g('{هتنطله|هتنطلها} على الشاشة دلوقتي',o):g('أول ما {يفتح|تفتح} اللعبة {هتنطله|هتنطلها}',o)}</p>
  <div class="nt-kinds" role="radiogroup">${Object.keys(KINDS).map(k=>`<button type="button" data-k="${k}" class="${k===kind?'on':''}" style="--a:${KINDS[k][2]};--b:${KINDS[k][3]}" aria-label="${KINDS[k][1]}">${KINDS[k][0]}</button>`).join('')}</div>
  <div class="nt-pv" id="ntpv" style="--a:${KINDS[kind][2]};--b:${KINDS[kind][3]}"><textarea id="ntt" maxlength="${MAX}" rows="3" placeholder="${esc(g('اكتب{له|لها} حاجة حلوة...',o))}">${esc(prefill||'')}</textarea><small id="ntn">${MAX}</small></div>
  <div class="nt-q">${QUICK.map((q,i)=>`<button type="button" data-q="${i}">${esc(g(q,o))}</button>`).join('')}</div>
  ${hist.length?`<div class="nt-h"><div class="lbl">آخر الرسايل</div>${hist.map(n=>`<div class="nt-hi ${n.by===me()?'mine':''}"><span>${esc(KINDS[n.k]?KINDS[n.k][0]:'💌')}</span><p>${esc(n.t)}</p><small>${n.by===me()?(n.hrt?'❤':n.seen?'👀 اتشافت':'✓ اتبعتت'):esc(Us.ago(n.at))}</small></div>`).join('')}</div>`:''}
 </div>`,[{t:'ابعت 💌',keep:true,f:send},{t:'إلغاء',c:'ghost'}]);
 const ta=$('#ntt'),cnt=()=>{$('#ntn').textContent=MAX-ta.value.length};cnt();ta.oninput=cnt;
 const box=document.querySelector('.nt-c');
 box.onclick=e=>{const k=e.target.closest('[data-k]');if(k){kind=k.dataset.k;sfx.tick();box.querySelectorAll('[data-k]').forEach(b=>b.classList.toggle('on',b===k));const pv=$('#ntpv');pv.style.setProperty('--a',KINDS[kind][2]);pv.style.setProperty('--b',KINDS[kind][3]);pv.classList.remove('bump');void pv.offsetWidth;pv.classList.add('bump');return}
  const q=e.target.closest('[data-q]');if(q){sfx.tap();ta.value=g(QUICK[+q.dataset.q],ot());cnt();ta.focus()}};
 setTimeout(()=>{if(!prefill)ta.focus()},350)}

function send(){const r=R(),ta=$('#ntt');if(!r||!ta)return;const t=ta.value.trim().slice(0,MAX);
 if(!t){$('#ntpv').classList.add('shake');setTimeout(()=>$('#ntpv')&&$('#ntpv').classList.remove('shake'),500);return toast('اكتب الرسالة الأول')}
 const id=nid(),o=ot(),p={[id]:{by:me(),to:o,t,k:kind,at:Date.now()}};
 /* keep only my last KEEP messages (and their receipts) */
 const mine=all().filter(n=>n.by===me());mine.slice(0,Math.max(0,mine.length-KEEP+1)).forEach(n=>{p[n.id]=null;p['s.'+n.id]=null;p['h.'+n.id]=null});
 r.set('p.notes',p);
 const pv=$('#ntpv');if(pv){pv.classList.add('fly');burst(pv,14)}
 sfx.whoosh();setTimeout(()=>{closeModal();toast(g('اتبعتت{له|لها} 💌',o))},520)}

/* ---------------- receive: the popup ---------------- */
let queue=[],busy=false;
function host(){let e=$('#npop');if(!e){e=document.createElement('div');e.id='npop';e.setAttribute('role','dialog');e.setAttribute('aria-modal','true');document.body.appendChild(e)}return e}
function check(){if(!R())return;const m=me(),S=shown();
 all().forEach(n=>{if(n.to===m&&!n.seen&&!S.includes(n.id)&&!queue.some(q=>q.id===n.id))queue.push(n)});
 next()}
function next(){if(busy||!queue.length)return;busy=true;show(queue.shift())}
function show(n){const e=host(),from=n.by,K=KINDS[n.k]||KINDS.love,left=queue.length;
 markShown(n.id);
 e.style.setProperty('--a',K[2]);e.style.setProperty('--b',K[3]);
 const words=esc(n.t).split(/(\s+)/).map((w,i)=>/^\s+$/.test(w)?w:`<span style="--w:${i}">${w}</span>`).join('');
 e.innerHTML=`<div class="np-bg"></div><div class="np-wrap">
  <div class="np-env"><div class="np-back"></div>
   <div class="np-paper"><div class="np-from"><span class="np-av" data-avs="${from}" style="--pc:var(--p${from})">${esc(nm(from).slice(0,1))}</span><b>${g('رسالة من',from)} ${esc(nm(from))}</b><span class="np-k">${K[0]}</span></div>
    <p class="np-t">${words}</p><small class="np-at">${esc(Us.ago(n.at))}</small></div>
   <div class="np-front"></div><div class="np-flap"></div><div class="np-seal">${heart('#fff')}</div></div>
  <div class="np-btns"><button class="btn np-h" data-a="h">${heart('#fff')} ${g('ابعت{له|لها} قلب',from)}</button><button class="btn ghost" data-a="r">${male(me())?'رد':'ردي'} ${male(from)?'عليه':'عليها'}</button>
   <button class="linkb np-x" data-a="x">${left?`الرسالة الجاية (${left})`:'قفل'}</button></div></div>`;
 e.classList.remove('open','out');void e.offsetWidth;e.classList.add('on');
 sfx.ping();UI.buzz&&UI.buzz([60,40,60]);
 /* the seal pops, the flap opens, the paper slides up */
 setTimeout(()=>{e.classList.add('open');sfx.flip();const s=e.querySelector('.np-seal');if(s)burst(s,10)},UI.RM?0:900);
 const r=R();if(r)r.set('p.notes',{['s.'+n.id]:Date.now()});
 e.querySelector('.np-btns').onclick=ev=>{const b=ev.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='h'){const r=R();if(r)r.set('p.notes',{['h.'+n.id]:Date.now()});sfx.good();burst(b,18);b.disabled=true;setTimeout(()=>close(),700);return}
  if(a==='r'){close(true);setTimeout(()=>compose(),380);return}
  close()};
 e.querySelector('.np-bg').onclick=()=>{if(e.classList.contains('open'))close()}}
function close(stop){const e=host();e.classList.add('out');sfx.tap();
 setTimeout(()=>{e.classList.remove('on','open','out');e.innerHTML='';busy=false;if(stop)queue=[];else setTimeout(next,250)},UI.RM?0:420)}

/* receipts for the sender */
let known=null;
function receipts(s){const m=me(),now={};for(const k in s)if(/^[sh]\./.test(k))now[k]=1;
 if(known){for(const k in now)if(!known[k]){const id=k.slice(2),n=s[id];if(!n||n.by!==m)continue;
  if(k[0]==='h'){sfx.good();UI.fly('❤️');toast(`${nm(n.to)} ${male(n.to)?'حب':'حبت'} رسالتك ❤`)}
  else if(Date.now()-(s[k]||0)<60000)toast(`${nm(n.to)} ${male(n.to)?'شاف':'شافت'} رسالتك 👀`)}}
 known=now}

function onRoom(r){known=null;queue=[];rxButton();
 const u=r.watch('p.notes',s=>{receipts(s);check()});
 receipts(r.get('p.notes'));setTimeout(check,1500);
 return[u]}

/* ✍️ in the reactions bubble: write a message from anywhere, even in a game (app.js fills the bubble at boot) */
function rxButton(){const rl=$('#rx .rl');if(rl&&!rl.querySelector('.nt-rx')){const b=document.createElement('button');b.dataset.note='1';b.className='nt-rx';b.setAttribute('aria-label','اكتب رسالة');b.textContent='✍️';rl.appendChild(b);
  b.addEventListener('click',()=>{$('#rx').classList.remove('open');compose()})}}
function boot(){
 const prev=Us.extraRoom;Us.extraRoom=r=>prev(r).concat(onRoom(r))}

window.Notes={compose,check};
boot();
})();
