/* look.js — interface touches that work across every screen (window.Look):
   1. "how to play" as a deck of cards you flip, made from each game's own intro text
      (any .card whose title is «إزاي نلعب؟»), so the games themselves don't change;
   2. a bar that says where the other one is when you're on different screens, with «روحلها»;
   3. photo avatars: each one picks a photo from the album; every [data-avs="<seat>"] shows it.

   Shared, durable room state:
     p.prefs   av<seat>: photo id     each seat writes only its own key
   Presence: at = a game id, 'home', or 's:<screen>' (story, daily, letters, memo...) */
(function(){
const {$,esc,LS,sfx,toast,modal,closeModal}=UI;
const R=()=>Game.room;
const AR=n=>Number(n).toLocaleString('ar-EG');

/* ---------------- 1. how-to deck ---------------- */
const deckAt={};   // game id -> card index, so a re-render keeps your place
function steps(card){const how=card.querySelector('.kn-how');
 if(how)return[...how.children].map(x=>x.textContent.replace(/^\s*[\d٠-٩]+\s*/,'').trim()).filter(Boolean);
 const p=card.querySelector('h3 + p, p.mute');if(!p)return[];
 return p.textContent.split(/(?<=[.؟!])\s+/).map(t=>t.trim()).filter(Boolean)}
function deckify(card){const S=steps(card);if(S.length<2)return;card.dataset.deck='1';
 const id=Game.active||'',def=Game.list.find(g=>g.id===id)||{},c=def.colors||['#e0264f','#9c0f36'];
 const src=card.querySelector('.kn-how')||card.querySelector('h3 + p, p.mute');
 const d=document.createElement('div');d.className='hw';d.style.cssText=`--c1:${c[0]};--c2:${c[1]}`;
 d.innerHTML=`<div class="hw-st" role="button" tabindex="0" aria-label="الخطوة الجاية">${S.map((t,i)=>`<div class="hw-c" data-i="${i}"><span class="hw-n">${AR(i+1)} من ${AR(S.length)}</span><span class="hw-ic">${def.icon||''}</span><p>${esc(t)}</p></div>`).join('')}</div>
  <div class="hw-dots">${S.map((_,i)=>`<i data-i="${i}"></i>`).join('')}</div><div class="hw-peer"></div>`;
 src.replaceWith(d);
 const h=card.querySelector('h3');if(h)h.classList.add('hw-h');
 let i=Math.min(deckAt[id]||0,S.length-1);
 const paint=()=>{deckAt[id]=i;d.querySelectorAll('.hw-c').forEach(el=>{const k=+el.dataset.i,o=(k-i+S.length)%S.length;el.style.setProperty('--o',o);el.classList.toggle('top',o===0);el.classList.toggle('gone',false)});
  d.querySelectorAll('.hw-dots i').forEach(el=>el.classList.toggle('on',+el.dataset.i===i))};
 const next=dir=>{const top=d.querySelector('.hw-c.top');if(top&&!UI.RM){top.style.setProperty('--dx',(dir||1)*-1);top.classList.add('gone')}sfx.flip();
  setTimeout(()=>{i=(i+1)%S.length;paint()},UI.RM?0:260)};
 const st=d.querySelector('.hw-st');let x0=null;
 st.addEventListener('pointerdown',e=>{x0=e.clientX});
 st.addEventListener('pointerup',e=>{const dx=x0==null?0:e.clientX-x0;x0=null;next(dx>20?-1:1)});
 st.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();next(1)}});
 d.querySelector('.hw-dots').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;i=+b.dataset.i;paint();sfx.tick()};
 paint();peer()}
function scan(){const b=$('#pbody');if(!b)return;b.querySelectorAll('.card').forEach(c=>{if(c.dataset.deck)return;const h=c.querySelector('h3');if(h&&h.textContent.trim()==='إزاي نلعب؟')deckify(c)})}
function peer(){const r=R(),L=document.querySelectorAll('.hw-peer');if(!L.length)return;
 const sr=Game.soloRoom;L.forEach(el=>{if(sr||!r){el.hidden=true;return}
  const o=r.other,n=Us.nm(o),p=r.presence(o)||{},here=r.online(o)&&p.at===Game.active;
  el.hidden=false;el.className='hw-peer '+(here?'ok':'');
  el.innerHTML=`<span class="av sm" data-avs="${o}" style="--pc:var(--p${o})">${esc(n.slice(0,1))}</span><small>${here?`${esc(n)} ${Us.g('{هنا معاك|هنا معاك}',o)}، ${Us.g('{بيقرا|بتقرا}',o)} الشرح ${Us.g('{هو|هي}',o)} كمان`:`مستنيين ${esc(n)} ${Us.g('{يفتح|تفتح}',o)} اللعبة`}</small>`})}

/* ---------------- 2. where is the other one ---------------- */
const SCR={story:'قصتنا',daily:'سؤال النهارده',letters:'رسايل لبعض',bucket:'قايمة أحلامنا',coupons:'القلوب والكوبونات',memo:'ذكرياتنا',album:'صورنا',settings:'الإعدادات',admin:'لوحة التحكم'};
const GOTO={story:()=>Us.openTile('story'),daily:()=>Us.openDaily(),letters:()=>Us.openTile('letters'),bucket:()=>Us.openTile('bucket'),coupons:()=>Us.openTile('coupons'),memo:()=>Admin.openMemo(),album:()=>Admin.openAlbum()};
const myAt=()=>{const s=document.body.dataset.scr;return s==='play'?(Game.active||'play'):s==='home'?'home':'s:'+s};
function label(at){if(!at||at==='home')return'';if(at.startsWith('s:'))return SCR[at.slice(2)]?`«${SCR[at.slice(2)]}»`:'';const g=Game.list.find(x=>x.id===at);return g?`«${g.title}»`:''}
let lastScr='';
function onScr(){const s=document.body.dataset.scr||'';if(s===lastScr)return;lastScr=s;const r=R();
 if(r&&!Game.soloRoom&&s&&s!=='play'&&s!=='home'&&SCR[s])r.setPresence({at:'s:'+s});
 else if(r&&s==='home')r.setPresence({at:'home'});
 bar()}
function bar(){let b=$('#where');if(!b){b=document.createElement('div');b.id='where';b.setAttribute('role','status');document.body.appendChild(b)}
 const r=R(),s=document.body.dataset.scr;
 if(!r||Game.soloRoom||!s||['auth','newv','who','home'].includes(s)){b.classList.remove('on');document.body.classList.remove('whereon');return}
 const o=r.other,p=r.presence(o)||{},at=p.at,lb=label(at);
 if(!r.online(o)||!lb||at===myAt()){b.classList.remove('on');document.body.classList.remove('whereon');return}
 const go=at.startsWith('s:')?GOTO[at.slice(2)]:()=>r.set('app',{game:at});
 const n=Us.nm(o);
 b.innerHTML=`<span class="av sm" data-avs="${o}" style="--pc:var(--p${o})">${esc(n.slice(0,1))}</span><small>${esc(n)} في ${esc(lb)} دلوقتي</small>${go?`<button type="button">${Us.g('{روحله|روحلها}',o)}</button>`:''}`;
 const bt=b.querySelector('button');if(bt)bt.onclick=()=>{sfx.pop();b.classList.remove('on');go()};
 b.classList.add('on');document.body.classList.add('whereon')}

/* ---------------- 3. photo avatars ---------------- */
const urls={};
function avId(seat){const r=R();return r?r.get('p.prefs')['av'+seat]||null:null}
const CH={toon:'كرتون',adv:'مغامرين',line:'أبيض وأسود'},chUrl=id=>'chars/'+id.slice(3)+'.svg';
function paintAv(){document.querySelectorAll('[data-avs]').forEach(el=>{const id=avId(+el.dataset.avs);
 if(el.dataset.avd===(id||'-'))return;el.dataset.avd=id||'-';
 if(!id){el.classList.remove('has-ph');el.style.backgroundImage='';return}
 if(id.startsWith('ch:')){el.style.backgroundImage=`url('${chUrl(id)}')`;el.classList.add('has-ph');return}
 const set=u=>{if(u&&el.dataset.avd===id){el.style.backgroundImage=`url('${u}')`;el.classList.add('has-ph')}};
 if(urls[id])set(urls[id]);else Vault.photo(id).then(u=>{if(u){urls[id]=u;set(u)}}).catch(()=>{})})}
function repaintAv(){document.querySelectorAll('[data-avd]').forEach(el=>delete el.dataset.avd);paintAv()}
async function pickAvatar(){const r=R();if(!r)return;const d=Vault.doc,P=((d&&d.photos)||[]).slice().reverse();sfx.tap();
 const cur=avId(r.seat);let tab=cur&&!cur.startsWith('ch:')?'ph':(cur?cur.slice(3).split('/')[0]:'toon');
 modal(`<h3 class="mt center">اختار شكلك</h3><p class="mute center" style="margin:-4px 0 10px;font-size:14px">بيظهر مكان الحرف عندكم انتو الاتنين</p>
  <div class="av-tabs">${Object.entries(CH).map(([k,l])=>`<button type="button" class="chip" data-tb="${k}">${l}</button>`).join('')}<button type="button" class="chip" data-tb="ph">${ic('camera')} صورة</button></div>
  <div class="av-pick"></div><p class="av-cr">الرسومات: DiceBear · Johan Melin · Lisa Wischofsky (CC BY 4.0)</p>`,
  [{t:'شيل',c:'ghost',f:()=>{r.set('p.prefs',{['av'+r.seat]:null});toast('رجع الحرف')}},{t:'قفل',c:'ghost'}]);
 const m=document.querySelector('#modal'),box=m.querySelector('.av-pick');
 const show=()=>{m.querySelectorAll('[data-tb]').forEach(b=>b.classList.toggle('on',b.dataset.tb===tab));
  if(tab==='ph'){box.innerHTML=P.length?P.map(p=>`<button type="button" data-ph="${esc(p.id)}" aria-label="اختار الصورة دي"></button>`).join(''):'<p class="mute center" style="grid-column:1/-1">ضيفوا صور في «صورنا» من لوحة التحكم الأول</p>';
   box.querySelectorAll('[data-ph]').forEach(b=>Vault.photo(b.dataset.ph).then(u=>{if(u){urls[b.dataset.ph]=u;b.style.backgroundImage=`url('${u}')`}}))}
  else box.innerHTML=Array.from({length:20},(_,i)=>{const id=`ch:${tab}/${i}`;return`<button type="button" data-ph="${id}" class="${id===cur?'on':''}" style="background-image:url('${chUrl(id)}')" aria-label="اختار الشكل ده"></button>`}).join('')};
 show();
 m.onclick=e=>{const t=e.target.closest('[data-tb]');if(t){tab=t.dataset.tb;sfx.tap();show();return}
  const b=e.target.closest('.av-pick [data-ph]');if(!b)return;r.set('p.prefs',{['av'+r.seat]:b.dataset.ph});sfx.good();closeModal();toast('شكلك اتغير ❤')}}

/* ---------------- wiring ---------------- */
let mo;
function boot(){
 mo=new MutationObserver(()=>{clearTimeout(mo.t);mo.t=setTimeout(()=>{scan();paintAv()},30)});
 mo.observe(document.body,{childList:true,subtree:true});
 new MutationObserver(onScr).observe(document.body,{attributes:true,attributeFilter:['data-scr']});
 const sb=$('#savatar');if(sb)sb.onclick=pickAvatar;
 const prev=Us.extraRoom;Us.extraRoom=r=>prev(r).concat([
  r.onPresence(()=>{bar();peer()}),
  r.watch('p.prefs',(st,keys)=>{if(keys.some(k=>String(k).startsWith('av')))repaintAv()}),
 ]).concat((()=>{lastScr='';setTimeout(()=>{onScr();repaintAv()},300);return[]})())}

window.Look={label,pickAvatar,paintAv};
boot();
})();
