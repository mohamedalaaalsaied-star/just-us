/* music.js — window.Music: «نسمع سوا», songs that keep playing in the background of the whole app.
   One shared player (js/together.js) lives outside the games, in room scope "music", so it keeps
   playing while you move between the home screen and games, and plays/pauses on both phones together.
   A small floating widget controls it; tapping it opens the full panel (video, seek bar, our songs,
   paste a YouTube link). Songs come from «أغنيتنا» (Vault extra.song). Open with Music.open(). */
(function(){
const {$,esc,sfx,toast,LS}=UI;
const SC='music';
let tv=null,cl=[],info={},open=false,watchOn=false,autoOpen=false;
const yid=u=>Together.yid(u);
const label=x=>x.by===me()?x.t:`أغنية من ${nm(x.by)}`;
const srcOf=x=>({k:'yt',v:yid(x.url),t:label(x),sid:x.id});
/* the song before/after the current one in our list (wraps around) */
function step(d){const L=songs();if(!L.length||!tv)return null;const c=tv.current(),i=c&&c.src&&c.src.sid?L.findIndex(x=>x.id===c.src.sid):-1;return L[((i<0?(d>0?-1:0):i)+d+L.length)%L.length]}
function saveCur(){const c=tv&&tv.current();if(!c||!c.src||c.src.k!=='yt'||!window.Vault)return;
 UI.modal(`<h3 class="mt">نحفظها في أغانينا</h3><div class="stack"><input id="mus-t" maxlength="60" placeholder="اسم الأغنية" value="${esc(c.src.t||'')}"><textarea id="mus-m" maxlength="300" placeholder="الأغنية دي بتفكرني بـ... (اختياري)"></textarea></div>`,
  [{t:'احفظ',keep:true,f:async()=>{const t=document.querySelector('#mus-t').value.trim();if(!t)return toast('اكتب اسم الأغنية');UI.closeModal();
    const o={id:Net.uid(8),url:'https://youtu.be/'+c.src.v,t,alt:'',s:0,m:document.querySelector('#mus-m').value.trim(),by:me()};
    try{await Vault.save(d=>{d.extra=d.extra||{};(d.extra.song=d.extra.song||[]).push(o)});sfx.good();toast('اتحفظت في أغانينا 🎵');
     const x=tv.current();if(x&&x.src&&x.src.v===c.src.v)Game.room.set(SC,{tv:{...x,src:{...x.src,sid:o.id,t}}});list()}catch(e){toast('محصلش، جرّب تاني')}}},{t:'إلغاء',c:'ghost'}])}
const songs=()=>((window.Vault&&Vault.doc&&Vault.doc.extra&&Vault.doc.extra.song)||[]).filter(x=>yid(x.url));
const me=()=>Game.room?Game.room.seat:0;
const nm=i=>{const r=Game.room;return(r&&r.names()[i])||'التاني'};

const CSS=`
#mu{position:fixed;left:0;right:0;bottom:0;z-index:66;max-height:92vh;overflow:auto;padding:14px 14px calc(var(--bot,0px) + 18px);border-radius:26px 26px 0 0;background:var(--surf,var(--bg2));border-top:1px solid var(--line);box-shadow:0 -20px 50px -10px #000a;transform:translateY(105%);transition:transform .38s var(--spring,cubic-bezier(.2,.9,.3,1.2));visibility:hidden}
#mu.open{transform:none;visibility:visible}
#mu.held{visibility:visible}
#mu .mu-h{display:flex;align-items:center;gap:8px;margin-bottom:10px}
#mu .mu-h h3{flex:1;margin:0;font-size:22px}
#mu .mu-h button{width:40px;height:40px;border-radius:50%;background:var(--card);border:1px solid var(--line);color:inherit;font-size:18px}
#mu .mu-grab{width:44px;height:5px;border-radius:3px;background:var(--line);margin:-4px auto 10px}
#mu .mu-q{display:flex;align-items:center;gap:10px;margin-top:10px}
#mu .mu-q[hidden]{display:none}
#mu .tv-ctl{gap:10px}#mu .tv-ctl button{width:46px;height:46px}#mu .tv-ctl .tv-pp{width:70px;height:70px}
#mu .tv-ctl .mu-prev,#mu .tv-ctl .mu-next{border:0;background:none;font-size:20px}
#mu .mu-nx{flex:1;text-align:center;font-size:13px;opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mu .mu-save{margin-top:10px}
#mu .mu-add{display:flex;gap:8px;margin-top:12px}
#mu .mu-add input{flex:1;min-width:0}
#mu .mu-l{display:grid;gap:8px;margin-top:10px}
#mu .mu-it{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:var(--card);border:1px solid var(--line);text-align:start;color:inherit;width:100%}
#mu .mu-it b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mu .mu-it.on{border-color:var(--gold);box-shadow:0 0 0 2px #ffc85733 inset}
#mu-bg{position:fixed;inset:0;z-index:65;background:#0008;opacity:0;pointer-events:none;transition:opacity .3s}
#mu-bg.on{opacity:1;pointer-events:auto}
#mu-mini{position:fixed;z-index:48;inset-inline-end:12px;bottom:calc(var(--bot,0px) + 14px);height:52px;max-width:calc(100% - 96px);display:flex;align-items:center;gap:8px;padding:0 6px 0 12px;border-radius:26px;background:linear-gradient(135deg,#2a0f22,#3b1a5c);border:1px solid #ffffff22;color:#fff;box-shadow:0 12px 28px -8px #000c;transform:translateY(160%);transition:transform .35s var(--spring,ease)}
#mu-mini.on{transform:none}
body[data-scr=home] #mu-mini{bottom:calc(var(--bot,0px) + 86px)}
#mu-mini .mm-x{display:none;width:30px;height:30px;border-radius:50%;flex:none;color:#fff;opacity:.7;font-size:14px}
#mu-mini:not(.play) .mm-x{display:grid;place-items:center}
#mu-mini .mm-t{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.2;cursor:pointer}
#mu-mini .mm-t b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mu-mini .mm-t small{font-size:11px;opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mu-mini .mm-pp{width:40px;height:40px;border-radius:50%;flex:none;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,var(--rose,#e0264f),#5f3dc4)}
#mu-mini .mm-pp svg{width:18px;height:18px}
#mu-mini .tv-eq{flex:none;color:var(--gold);height:18px}
#mu-mini .tv-eq i{width:4px;height:5px;border-radius:2px;background:currentColor}
#mu-mini.play .tv-eq i{animation:tveq .9s ease-in-out infinite}
#mu-mini.play .tv-eq i:nth-child(2){animation-delay:.2s}#mu-mini.play .tv-eq i:nth-child(3){animation-delay:.4s}
#mu-mini.blk{animation:mmblk 1.2s ease-in-out infinite}
@keyframes mmblk{50%{box-shadow:0 0 0 6px #ffc85755,0 12px 28px -8px #000c}}`;
const icPlay='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
const icPause='<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg>';

function shell(){if($('#mu'))return;
 const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
 document.body.insertAdjacentHTML('beforeend',`<div id="mu-bg"></div>
  <section id="mu" role="dialog" aria-label="نسمع سوا"><div class="mu-grab"></div><div class="mu-h"><h3>🎧 نسمع سوا</h3><button class="mu-min" aria-label="صغّر">⌄</button><button class="mu-x" aria-label="وقّف وقفل">✕</button></div>
   <div class="mu-tv"></div>
   <div class="mu-q"><span class="mu-nx"></span></div>
   <button class="btn ghost wide mu-save" hidden>＋ احفظها في أغانينا</button>
   <form class="mu-add"><input placeholder="حط لينك يوتيوب ونسمعه سوا" inputmode="url" autocomplete="off"><button class="btn sm">شغّل</button></form>
   <h3 class="sec-t" style="margin-top:14px">أغانينا</h3><div class="mu-l"></div></section>
  <div id="mu-mini" aria-live="polite"><div class="tv-eq"><i></i><i></i><i></i></div><div class="mm-t"><b>نسمع سوا</b><small></small></div><button class="mm-pp" aria-label="شغّل">${icPlay}</button><button class="mm-x" aria-label="اقفل">✕</button></div>`);
 $('#mu-bg').onclick=()=>show(false);
 $('#mu .mu-min').onclick=()=>{sfx.tap();show(false)};
 $('#mu .mu-x').onclick=()=>{sfx.tap();tv&&tv.stop();show(false)};
 $('#mu .mu-add').onsubmit=e=>{e.preventDefault();const i=e.target.querySelector('input'),v=yid(i.value);if(!v)return toast('حط لينك يوتيوب صح');i.value='';i.blur();sfx.pop();
  tv&&tv.play({k:'yt',v,t:''})};
 $('#mu .mu-l').onclick=e=>{const b=e.target.closest('[data-s]');if(!b||!tv)return;const x=songs().find(s=>s.id===b.dataset.s);if(!x)return;sfx.pop();
  tv.play(srcOf(x))};
 $('#mu .mu-save').onclick=()=>{sfx.tap();saveCur()};
 $('#mu-mini .mm-x').onclick=e=>{e.stopPropagation();sfx.tap();tv&&tv.stop()};
 $('#mu-mini .mm-t').onclick=()=>{sfx.tap();show(true)};
 $('#mu-mini .mm-pp').onclick=e=>{e.stopPropagation();if(!tv)return;/* blocked (iPhone): try in this tap, and open the panel so the video itself can be tapped */
  if(info.blocked){tv.kick();show(true);autoOpen=true;return}tv.toggle()};
 /* swipe the panel down to make it small */
 let y0=null;$('#mu').addEventListener('touchstart',e=>{y0=$('#mu').scrollTop<=0?e.touches[0].clientY:null},{passive:true});
 $('#mu').addEventListener('touchend',e=>{if(y0!=null&&e.changedTouches[0].clientY-y0>90)show(false);y0=null},{passive:true});
}
function wireCtl(){
 /* ⏮ ⏭ sit in the player's own control row, at its two ends */
 const ctl=$('#mu .tv-ctl');if(ctl){ctl.insertAdjacentHTML('afterbegin','<button class="mu-prev" aria-label="اللي قبلها">⏭</button>');ctl.insertAdjacentHTML('beforeend','<button class="mu-next" aria-label="اللي بعدها">⏮</button>')}
 $('#mu .mu-prev').onclick=()=>{const x=step(-1);if(x){sfx.tap();tv.play(srcOf(x))}};
 $('#mu .mu-next').onclick=()=>{const x=step(1);if(x){sfx.tap();tv.play(srcOf(x))}};
}
const R=()=>Game.room;
const iMale=()=>{const r=R(),p=r&&r.presence(r.seat);return((p&&p.sex)||LS.get('sex','m'))==='m'};
function show(on){open=!!on;if(!open)autoOpen=false;shell();$('#mu').classList.toggle('open',open);$('#mu-bg').classList.toggle('on',open);if(open)list();mini()}
function list(){const el=$('#mu .mu-l');if(!el)return;const L=songs(),cur=tv&&tv.current(),sid=cur&&cur.src&&cur.src.sid;
 const canStep=L.length>1||(L.length===1&&!sid);const pv=$('#mu .mu-prev'),nx=$('#mu .mu-next');if(pv)pv.hidden=nx.hidden=!canStep;
 const n=sid?step(1):null;$('#mu .mu-nx').textContent=n&&n.id!==sid?`الجاية: ${label(n)}`:'';$('#mu .mu-q').hidden=!$('#mu .mu-nx').textContent;
 $('#mu .mu-save').hidden=!(cur&&cur.src&&cur.src.k==='yt'&&!sid);
 el.innerHTML=L.map(x=>`<button class="mu-it ${sid===x.id?'on':''}" data-s="${esc(x.id)}"><span>${sid===x.id?'🔊':'🎵'}</span><b>${x.by===me()?esc(x.t):`من اختيار ${esc(nm(x.by))}`}</b><small class="mute">${x.by===me()?'انت ضفتها':''}</small></button>`).join('')
  ||`<p class="mute center">لسه مفيش أغاني. ضيفوها من لعبة «أغنيتنا» أو حطوا لينك فوق</p>`}
function mini(){const m=$('#mu-mini');if(!m)return;const has=!!info.has;
 m.classList.toggle('on',has&&!open);m.classList.toggle('play',!!info.on);m.classList.toggle('blk',!!info.blocked);
 m.querySelector('.mm-pp').innerHTML=info.on?icPause:icPlay;m.querySelector('.mm-pp').setAttribute('aria-label',info.on?'وقّف':'شغّل');
 m.querySelector('.mm-t b').textContent=info.title||'نسمع سوا';
 const r=R(),o=r?r.other:1,f=r&&(r.presence(o)||{}).sex==='f';
 m.querySelector('.mm-t small').textContent=info.blocked?'دوس ▶ عشان تسمع':info.partner==='off'?`${nm(o)} مش ${f?'فاتحة':'فاتح'}`:info.partner==='playing'?`${nm(o)} ${f?'بتسمع':'بيسمع'} ${iMale()?'معاك':'معاكي'}`:info.partner==='blocked'?`${nm(o)} ${f?'محتاجة تدوس':'محتاج يدوس'} ▶`:`مع ${nm(o)}`;
 /* keep the hidden panel's player alive and laid out while something is loaded */
 $('#mu').classList.toggle('held',has)}

/* a ctx-like object over the room's "music" scope, for Together.mount */
function rctx(r){const L=[];const male=i=>{const p=r.presence(i);const sx=(p&&p.sex)||(i===r.seat?LS.get('sex','m'):null);return sx?sx==='m':i===0};
 const c={get me(){return r.seat},get other(){return r.other},name:i=>r.names()[i]||(i===r.seat?'أنا':'التاني'),online:i=>r.online(i),
  isMale:male,g:(s,i)=>String(s).replace(/\{([^|{}]*)\|([^{}]*)\}/g,(_,a,b)=>male(i)?a:b),
  get state(){return r.get(SC)},set:p=>r.set(SC,p),
  watch(fn){const u=r.watch(SC,fn);L.push(u);try{fn(r.get(SC),[],false)}catch(e){console.error(e)}return u},
  emit:(t,d)=>r.emit(SC,t,d),on(t,fn){const u=r.on(SC,t,fn);L.push(u);return u},
  onPresence(fn){const u=r.onPresence(()=>fn([0,1].map(i=>r.online(i))));L.push(u);return u},
  cleanup:fn=>L.push(fn),ui:UI,_cl:L};
 return c}

function onRoom(r){cl.forEach(f=>{try{f()}catch(e){}});cl=[];if(tv){tv.destroy();tv=null}
 if(!r||r.solo||!window.Together)return[];shell();
 const c=rctx(r);
 tv=Together.mount(c,$('#mu .mu-tv'),{kind:'song',onUi:x=>{const was=info.has;info=x;mini();
   /* opened only so the video could be tapped (iPhone): fold it away again once it plays */
   if(autoOpen&&x.on&&!x.blocked){autoOpen=false;setTimeout(()=>{if(open&&info.on)show(false)},1200)}UI.music.hold&&UI.music.hold(x.on||watchOn);
   if(x.has&&!was&&!open){const s=r.get(SC).tv;if(s&&s.by!==r.seat){sfx.ping&&sfx.ping();toast(`${nm(s.by)} ${(r.presence(s.by)||{}).sex==='f'?'شغّلت':'شغّل'} أغنية 🎧`)}}
   if(open)list()},
  onEnded:l=>{/* the one who started it moves on to the next of our songs */
   if(!l.src||!l.src.sid||l.by!==r.seat||songs().length<2)return;const n=step(1);if(n)tv.play(srcOf(n))},
  /* YouTube refused this one (embedding off): skip to the next of our songs */
  onError:l=>{if(!l.src||!l.src.sid||songs().length<2)return;const n=step(1);if(n&&n.id!==l.src.sid){toast('الأغنية دي ممنوعة برّه يوتيوب، شغّلنا اللي بعدها');tv.play(srcOf(n))}}});
 /* a song left from hours ago: clear it so the widget doesn't pop up for nothing */
 setTimeout(()=>{const s=r.get(SC).tv;if(s&&Date.now()-s.at>3*3600e3&&Game.room===r)r.set(SC,{tv:null})},2500);
 wireCtl();list();
 /* a game opening on either phone folds the panel down to the small widget */
 cl.push(r.watch('app',(s,keys)=>{if(keys&&keys.includes('game')&&open)show(false)}));
 cl.push(()=>c._cl.forEach(f=>{try{f()}catch(e){}}));
 if(window.Vault&&Vault.onChange){const u=Vault.onChange(()=>open&&list());if(typeof u==='function')cl.push(u)}
 return[()=>{cl.forEach(f=>{try{f()}catch(e){}});cl=[];if(tv){tv.destroy();tv=null}info={};mini()}]}

window.Music={
 open(){if(!tv)return toast('افتحوا اللعبة الأول');sfx.tap();show(true)},
 close:()=>show(false),
 /* pause for both (used when a game plays its own sound or video) */
 pause(){tv&&tv.pause()},
 /* play one of our songs for both, from a tap (أغنيتنا: «كمّلوها سوا») */
 playSong(x,pos){if(!tv||!x)return;tv.play({...srcOf(x),t:x.t,s:pos||0});show(true)},
 get playing(){return!!info.on},
 /* «نتفرج سوا» tells us when its film plays, so the app's soft music stays quiet */
 film(on){watchOn=!!on;UI.music.hold&&UI.music.hold(watchOn||!!info.on)}};
if(window.Us){const prev=Us.extraRoom;Us.extraRoom=r=>prev(r).concat(onRoom(r))}
})();
