/* together.js — window.Together: one player that plays and pauses on both phones at the same moment.
   Used by «أغنيتنا» (نسمع سوا) and «نتفرج سوا». A game mounts it with
     const tv = Together.mount(ctx, hostEl, {kind:'song'|'video', onEnded})
     tv.play(src)   src = {k:'yt', v:<youtube id>, t:title}  |  {k:'url', v:<video link>, t}  |  {k:'file', name, size, t}
     tv.stop()      tv.destroy() (also runs on ctx cleanup)
   Shared state, in the game's own scope:
     tv  = {src, play, pos, at, n, by}   pos = seconds at shared time `at` (ms); while playing the position is
           pos + (now - at)/1000. n counts changes so a double press can't undo itself.
     tv0 / tv1 = what each phone is doing now: 'playing' | 'paused' | 'buffering' | 'blocked' | 'nofile' | 'loading'
   Clocks: seat 1 measures its offset to seat 0 with a few ping/pong events, so "now" means the same
   moment on both phones. Each phone corrects itself if it drifts more than ~0.7 s.
   Sources: YouTube through the IFrame API; any other link or a file through <video>. A file never leaves
   the phone: each of you picks the same film on your own phone, and only play/pause/position are shared. */
(function(){
const YTSRC='https://www.youtube.com/iframe_api';
let ytP=null;
function loadYT(){if(window.YT&&YT.Player)return Promise.resolve();if(ytP)return ytP;
 ytP=new Promise((res,rej)=>{const prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{prev&&prev();res()};
  const s=document.createElement('script');s.src=YTSRC;s.onerror=()=>{ytP=null;rej(new Error('yt'))};document.head.appendChild(s)});return ytP}
const yid=u=>{const m=/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/.exec(String(u||''));return m?m[1]:/^[\w-]{11}$/.test(String(u||'').trim())?String(u).trim():null};
/* a link the phone can play by itself: http(s) and not a web page we know can't be embedded */
const vlink=u=>{u=String(u||'').trim();if(!/^https?:\/\//i.test(u))return null;try{new URL(u)}catch(e){return null}return u};
const fmt=t=>{t=Math.max(0,Math.floor(t||0));const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')};
const sameSrc=(a,b)=>!!a&&!!b&&a.k===b.k&&(a.k==='file'?a.name===b.name&&a.size===b.size:a.v===b.v);

const CSS=`
.tv{display:grid;gap:10px}
.tv-box{position:relative;border-radius:22px;overflow:hidden;background:#000;aspect-ratio:16/9;box-shadow:0 10px 30px #0006}
.tv-box.song{aspect-ratio:16/9}
.tv-in{position:absolute;inset:0}
.tv-cover{position:absolute;inset:0;z-index:2;pointer-events:none;display:grid;place-items:center;align-content:center;gap:6px;text-align:center;color:#fff;background:radial-gradient(circle,#5f3dc4,#1a0b2e)}
.tv-cover[hidden]{display:none}
.tv-box iframe,.tv-box video{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}
.tv-box .tv-cv{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:8px;text-align:center;color:#fff;padding:16px;background:radial-gradient(circle at 50% 40%,#5f3dc4,#1a0b2e)}
.tv-box .tv-cv b{font-size:18px}
.tv-box .tv-cv input[type=file]{max-width:100%;color:#fff}
.tv-eq{display:flex;gap:4px;align-items:flex-end;height:20px}
.tv-eq i{width:5px;border-radius:3px;background:currentColor;height:6px}
.tv.on .tv-eq i{animation:tveq .9s ease-in-out infinite}
.tv.on .tv-eq i:nth-child(2){animation-delay:.2s}.tv.on .tv-eq i:nth-child(3){animation-delay:.4s}.tv.on .tv-eq i:nth-child(4){animation-delay:.1s}
@keyframes tveq{0%,100%{height:5px}50%{height:20px}}
.tv-who{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;padding:8px 12px;border-radius:14px;background:var(--card);border:1px solid var(--line)}
.tv-who .tv-eq{color:var(--gold)}
.tv-who span{flex:1}
.tv-who .dot{width:9px;height:9px;border-radius:50%;background:#888;flex:none}
.tv-who .dot.ok{background:#2fbf71;box-shadow:0 0 0 4px #2fbf7133}
.tv-ttl{font-weight:800;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tv-bar{position:relative;height:28px;display:flex;align-items:center;cursor:pointer;touch-action:none}
.tv-bar::before{content:'';position:absolute;inset:12px 0;border-radius:3px;background:var(--line)}
.tv-bar i{position:absolute;right:0;top:12px;height:4px;border-radius:3px;background:linear-gradient(90deg,var(--gold),var(--rose,#e0264f));pointer-events:none}
.tv-bar b{position:absolute;top:7px;width:14px;height:14px;margin-right:-7px;border-radius:50%;background:#fff;box-shadow:0 2px 6px #0007;pointer-events:none}
.tv-tm{display:flex;justify-content:space-between;font-size:12px;opacity:.75;margin-top:-6px;font-variant-numeric:tabular-nums}
.tv-ctl{display:flex;justify-content:center;align-items:center;gap:14px}
.tv-ctl button{width:50px;height:50px;border-radius:50%;border:1px solid var(--line);background:var(--card);color:inherit;font-size:15px;font-weight:800;display:grid;place-items:center}
.tv-ctl .tv-pp{width:72px;height:72px;font-size:28px;border:0;color:#fff;background:linear-gradient(135deg,var(--rose,#e0264f),#5f3dc4);box-shadow:0 8px 22px #e0264f55;transition:transform var(--t-fast,.15s)}
.tv-ctl .tv-pp:active{transform:scale(.92)}
.tv-ctl svg{width:26px;height:26px}
.tv-hint{padding:10px 12px;border-radius:14px;background:#ffc85722;border:1px solid #ffc85766;font-weight:700;text-align:center;font-size:14px}
.tv-hint button{margin-top:8px}`;
let cssDone=false;
const icPlay='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
const icPause='<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg>';

/* ---------- adapters: one interface over YouTube and <video> ----------
   {load(src, at, autoplay), play() -> Promise, pause(), seek(t), time(), dur(), ready, destroy()}
   they call ev(name): 'playing' | 'paused' | 'buffering' | 'ended' | 'ready' | 'error' */
function ytAdapter(box,ev){
 let p=null,ready=false,cur=null,dead=false;const div=document.createElement('div');box.appendChild(div);
 const map={1:'playing',2:'paused',3:'buffering',0:'ended',5:'cued','-1':'unstarted'};
 const a={get ready(){return ready},
  async load(src,at,auto){cur=src;await loadYT();if(dead)return;
   if(!p){p=new YT.Player(div,{videoId:src.v,host:'https://www.youtube-nocookie.com',
     playerVars:{playsinline:1,rel:0,modestbranding:1,controls:1,fs:1,start:Math.floor(at||0),autoplay:auto?1:0},
     events:{onReady:()=>{ready=true;ev('ready')},onStateChange:e=>ev(map[e.data]||'other'),onError:e=>ev('error',e&&e.data)}})}
   else if(ready){cur=src;auto?p.loadVideoById({videoId:src.v,startSeconds:at||0}):p.cueVideoById({videoId:src.v,startSeconds:at||0})}},
  play(){try{p&&ready&&p.playVideo()}catch(e){}return Promise.resolve()},
  pause(){try{p&&ready&&p.pauseVideo()}catch(e){}},
  seek(t){try{p&&ready&&p.seekTo(t,true)}catch(e){}},
  time(){try{return p&&ready?p.getCurrentTime()||0:0}catch(e){return 0}},
  dur(){try{return p&&ready?p.getDuration()||0:0}catch(e){return 0}},
  state(){try{return p&&ready?map[p.getPlayerState()]:'unstarted'}catch(e){return'unstarted'}},
  /* the real title, once YouTube has it for THIS video (right after a switch it still reports the old one) */
  title(){try{const d=p&&ready&&p.getVideoData?p.getVideoData():null;return d&&cur&&d.video_id===cur.v?d.title||'':''}catch(e){return''}},
  destroy(){dead=true;try{p&&p.destroy()}catch(e){}box.innerHTML=''}};
 return a}
function videoAdapter(box,ev){
 const v=document.createElement('video');v.playsInline=true;v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.controls=true;v.preload='auto';box.appendChild(v);
 let url=null,ready=false;
 v.addEventListener('loadedmetadata',()=>{ready=true;ev('ready')});
 v.addEventListener('playing',()=>ev('playing'));v.addEventListener('pause',()=>{if(!v.ended)ev('paused')});
 v.addEventListener('waiting',()=>ev('buffering'));v.addEventListener('ended',()=>ev('ended'));
 v.addEventListener('seeked',()=>ev('seeked'));v.addEventListener('error',()=>ev('error',v.error&&v.error.code===4?'fmt':'net'));
 return{el:v,get ready(){return ready},
  load(src,at,auto,file){ready=false;if(url){URL.revokeObjectURL(url);url=null}
   if(file){url=URL.createObjectURL(file);v.src=url}else v.src=src.v;
   /* play() right away, still inside the tap when there is one (iPhone needs that), then jump to the spot */
   if(auto)v.play().catch(()=>ev('blocked'));
   v.addEventListener('loadedmetadata',()=>{try{if(at)v.currentTime=at}catch(e){}},{once:true})},
  play(){return v.play().catch(e=>{ev('blocked');throw e})},
  pause(){v.pause()},seek(t){try{v.currentTime=t}catch(e){}},
  time(){return v.currentTime||0},dur(){return isFinite(v.duration)?v.duration:0},
  state(){return v.ended?'ended':v.paused?'paused':v.readyState<3?'buffering':'playing'},
  destroy(){v.pause();v.removeAttribute('src');v.load();if(url)URL.revokeObjectURL(url);box.innerHTML=''}}}

function mount(ctx,host,opt={}){
 const {esc,sfx,toast}=ctx.ui,me=ctx.me,ot=ctx.other,kind=opt.kind||'video';
 if(!cssDone){cssDone=true;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st)}
 /* ---- shared clock (ms) ---- */
 let off=0,best=1e9,dead=false;const now=()=>Date.now()+off;
 const offs=[];
 ctx.on('tvping',(d,m)=>{if(m.mine||me!==0)return;ctx.emit('tvpong',{id:d.id,t0:d.t0,ts:Date.now(),to:m.from})});
 ctx.on('tvpong',(d,m)=>{if(m.mine||d.to!==me||me===0)return;const t1=Date.now(),rtt=t1-d.t0;if(rtt>8000)return;
  offs.push({rtt,o:d.ts-(d.t0+t1)/2});offs.sort((a,b)=>a.rtt-b.rtt);if(offs.length>8)offs.length=8;
  if(offs[0].rtt<=best+40||offs.length<3){best=offs[0].rtt;const o=offs[0].o;if(Math.abs(o-off)>60)off=o}});
 const ping=()=>{if(me===0||dead)return;ctx.emit('tvping',{id:Net.uid(6),t0:Date.now()})};
 if(me!==0){[0,700,1600,3000,6000].forEach(t=>setTimeout(ping,t));const pi=setInterval(ping,30000);ctx.cleanup(()=>clearInterval(pi))}
 ctx.onPresence&&ctx.onPresence(p=>{if(p[0]&&p[1])setTimeout(ping,300)});

 /* ---- markup ---- */
 host.innerHTML=`<div class="tv"><div class="tv-who"><i class="dot"></i><span></span><div class="tv-eq"><i></i><i></i><i></i><i></i></div></div>
  <div class="tv-box ${kind}">${opt.cover?`<div class="tv-cover">${opt.cover}</div>`:''}<div class="tv-cv"><div class="tv-eq" style="height:40px;color:#fff"><i></i><i></i><i></i><i></i></div><b>${kind==='song'?'اختاروا أغنية من تحت':'اختاروا حاجة تتفرجوا عليها'}</b></div></div>
  <div class="tv-hint" hidden></div><div class="tv-ttl" hidden></div>
  <div class="tv-bar" hidden><i></i><b></b></div><div class="tv-tm" hidden><span class="a">0:00</span><span class="b">0:00</span></div>
  <div class="tv-ctl" hidden><button class="tv-b" aria-label="ارجع ١٠ ثواني">10-</button><button class="tv-pp" aria-label="تشغيل">${icPlay}</button><button class="tv-f" aria-label="قدّم ١٠ ثواني">10+</button>${kind==='video'?'<button class="tv-fs" aria-label="ملء الشاشة">⛶</button>':''}</div></div>`;
 const root=host.firstElementChild,q=s=>root.querySelector(s);
 const box0=q('.tv-box'),cover=q('.tv-cover');
 /* players live in their own layer so the cover (song guessing) stays on top of them */
 const box=document.createElement('div');box.className='tv-in';box0.insertBefore(box,box0.firstChild);box.appendChild(box0.querySelector('.tv-cv'));
 let bare=!!opt.bare;
 const hint=q('.tv-hint'),bar=q('.tv-bar'),pp=q('.tv-pp');

 let ad=null,adKind=null,loaded=null,file=null,fileFor='';const fkey=x=>x.name+'|'+x.size;  // current adapter, its kind, the src it holds, this phone's picked file
 let squelch=0,want=null,blockT=null,lastSt='',lastN=-1,wasEnded=false;
 const quiet=(ms=1400)=>{squelch=Date.now()+ms};
 let lastSeek=-99;const sk=t=>{lastSeek=t;ad&&ad.seek(t)};
 const L=()=>ctx.state.tv||null;
 const expected=l=>!l?0:l.play?l.pos+(now()-l.at)/1000:l.pos;
 /* where this source stops: its end mark (song guessing plays a short piece) or the video's end */
 const endOf=l=>{const d=ad?ad.dur():0,e=l&&l.src&&l.src.e;return e&&(!d||e<d)?e:d};
 const over=l=>{const e=endOf(l);return!!(l&&l.play&&e&&expected(l)>=e-0.3)};
 const myStatus=s=>{if(s===lastSt)return;lastSt=s;ctx.set({['tv'+me]:s})};
 function write(patch){const l=L();if(!l)return;const o={...l,...patch,at:now(),n:(l.n||0)+1,by:me};
  if(o.play&&ad){const e=endOf(o);if(e&&o.pos>=e-0.5)o.pos=(o.src&&o.src.s)||0}
  ctx.set({tv:o})}

 function ensureAdapter(k){const need=k==='yt'?'yt':'video';if(ad&&adKind===need)return ad;
  if(ad)ad.destroy();box.innerHTML='';adKind=need;loaded=null;ad=need==='yt'?ytAdapter(box,onEv):videoAdapter(box,onEv);return ad}
 function filePicker(src){if(ad){ad.destroy();ad=null;adKind=null;loaded=null}box.innerHTML=`<div class="tv-cv"><b>اختار «${esc(src.name)}» من موبايلك</b><small>${esc(ctx.name(src.by??ot))} ${ctx.g('{اختاره|اختارته}',src.by??ot)} عنده، والفيلم مش بيتبعت؛ كل واحد بيشغّل نسخته</small><input type="file" accept="video/*,audio/*"></div>`;
  myStatus('nofile');
  box.querySelector('input').onchange=e=>{const f=e.target.files[0];if(!f)return;
   if(f.name!==src.name||f.size!==src.size)toast('ده مش نفس الملف بالظبط، هنشغّله برضه');file=f;fileFor=fkey(src);loaded=null;sync(true)}}

 /* bring this phone to the shared state */
 function sync(force){const l=L();if(dead)return;
  if(!l||!l.src){if(ad){ad.destroy();ad=null;adKind=null;loaded=null}
   if(!box.querySelector('.tv-cv'))box.innerHTML=`<div class="tv-cv"><div class="tv-eq" style="height:40px;color:#fff"><i></i><i></i><i></i><i></i></div><b>${kind==='song'?'اختاروا أغنية من تحت':'اختاروا حاجة تتفرجوا عليها'}</b></div>`;
   ui();return}
  const src=l.src;
  if(src.k==='file'&&!(file&&fileFor===fkey(src))){if(!box.querySelector('input[type=file]'))filePicker(src);ui();return}
  const a=ensureAdapter(src.k);
  if(!sameSrc(loaded,src)){loaded=src;wasEnded=false;quiet(2500);want=l.play;
   /* a song left "playing" hours ago: just get it ready, don't blast it */
   const stale=l.play&&now()-l.at>3*3600e3;
   a.load(src,stale?(src.s||0):expected(l),l.play&&!stale,src.k==='file'?file:null);myStatus('loading');armBlock(l);ui();return}
  if(!a.ready){ui();return}
  const exp=expected(l),t=a.time(),d=a.dur();
  if(over(l)){/* finished on both phones */if(a.state()!=='ended'&&a.state()!=='paused'){quiet();a.pause()}ui();return}
  const thr=force?0.4:0.7;
  if(l.play){if(Math.abs(t-exp)>thr){quiet();sk(exp+0.1)}
   if(a.state()!=='playing'&&a.state()!=='buffering'){quiet();want=true;a.play().catch(()=>{});armBlock(l)}}
  else{if(a.state()==='playing'||a.state()==='buffering'){quiet();a.pause()}if(Math.abs(t-l.pos)>thr){quiet();sk(l.pos)}want=false;clearTimeout(blockT);if(lastSt==='blocked'||lastSt==='loading')myStatus('paused')}
  ui()}
 function armBlock(l){clearTimeout(blockT);if(!l.play)return;blockT=setTimeout(()=>{const x=L();if(x&&x.play&&ad&&ad.state()!=='playing'&&ad.state()!=='buffering')showBlocked()},3500)}
 function showBlocked(){myStatus('blocked');ui()}

 /* player events: ours are squelched; anything else is the person using the player's own controls */
 function onEv(e,code){if(dead)return;const l=L();
  if(e==='ready'){sync(true);return}
  if(e==='error'){const emb=code===101||code===150,nf=code===100||code===2;
   hint.hidden=false;hint.innerHTML=emb?'صاحب الفيديو ده مانع تشغيله برّه يوتيوب 😕 جرّبوا نسخة تانية منه (lyrics أو audio بتشتغل غالباً)':nf?'الفيديو ده مش موجود أو اتمسح':code==='fmt'?'الموبايل ده مش بيعرف يشغّل نوع الملف ده. جرّبوا mp4':'مش قادر أشغّل ده هنا. جرّبوا لينك تاني';
   myStatus('error');if(l&&opt.onError&&l.by===me)setTimeout(()=>{const x=L();if(x&&x.n===l.n)opt.onError(x,code)},2500);return}
  if(e==='blocked'){showBlocked();return}
  if(e==='playing'){clearTimeout(blockT);myStatus('playing');
   if(l&&!l.play&&Date.now()>squelch){write({play:true,pos:ad.time()});sfx.tap()}
   else if(l&&over(l)&&Date.now()>squelch){write({play:true,pos:ad.time()})}
   else if(l&&l.play){const diff=ad.time()-expected(l);if(Math.abs(diff)>0.7){if(Date.now()>squelch&&Math.abs(diff)>3){write({pos:ad.time()})}else{quiet();sk(expected(l)+0.1)}}}
   ui();return}
  if(e==='paused'){if(l&&l.play&&Date.now()>squelch){const d=ad.dur(),t=ad.time();if(!over(l)&&!(d&&t>=d-0.6))write({play:false,pos:t})}myStatus(lastSt==='blocked'&&l&&l.play?'blocked':'paused');ui();return}
  if(e==='seeked'){if(l&&(Date.now()>squelch||Math.abs(ad.time()-lastSeek)>1.5)&&Math.abs(ad.time()-expected(l))>2)write({pos:ad.time()});return}
  if(e==='buffering'){myStatus('buffering');return}
  if(e==='ended'){myStatus('paused');if(!wasEnded){wasEnded=true;if(l&&l.play&&opt.onEnded)opt.onEnded(l)}ui()}}

 /* ---- controls ---- */
 function toggle(){const l=L();if(!l||!l.src||!ad)return;sfx.tap();
  const ended=over(l),s0=(l.src&&l.src.s)||0;
  if(l.play&&!ended){quiet();ad.pause();write({play:false,pos:ad.time()})}
  else{quiet(2000);const e=endOf(l),t=ad.time()||l.pos,p=ended||(e&&t>=e-0.5)?s0:t;sk(p);ad.play().catch(()=>{});write({play:true,pos:p})}}
 pp.onclick=toggle;
 /* from a tap: this phone was blocked from playing by itself, start it now in step */
 function kick(){const x=L();if(!x||!ad)return;quiet(2000);sk(expected(x));ad.play().catch(()=>{});myStatus('loading');armBlock(x);hint.hidden=true}
 q('.tv-b').onclick=()=>{const l=L();if(!l||!ad)return;sfx.tap();const p=Math.max(0,expected(l)-10);quiet();sk(p);write({pos:p})};
 q('.tv-f').onclick=()=>{const l=L();if(!l||!ad)return;sfx.tap();const d=ad.dur(),p=Math.min(d?d-1:1e9,expected(l)+10);quiet();sk(p);write({pos:p})};
 const fs=q('.tv-fs');if(fs)fs.onclick=()=>{const v=box.querySelector('video');if(v&&v.webkitEnterFullscreen&&!box.requestFullscreen)return v.webkitEnterFullscreen();(box.requestFullscreen||box.webkitRequestFullscreen||function(){v&&v.webkitEnterFullscreen&&v.webkitEnterFullscreen()}).call(box)};
 let dragging=false;
 const seekAt=x=>{const r=bar.getBoundingClientRect(),f=Math.min(1,Math.max(0,(r.right-x)/r.width));return f*(ad?ad.dur():0)};
 bar.addEventListener('pointerdown',e=>{if(!ad||!ad.dur())return;dragging=true;bar.setPointerCapture(e.pointerId);drawBar(seekAt(e.clientX))});
 bar.addEventListener('pointermove',e=>{if(dragging)drawBar(seekAt(e.clientX))});
 bar.addEventListener('pointerup',e=>{if(!dragging)return;dragging=false;const p=seekAt(e.clientX);sfx.tap();quiet();sk(p);write({pos:p})});

 function drawBar(t){const d=ad?ad.dur():0,f=d?Math.min(1,t/d):0;bar.querySelector('i').style.width=f*100+'%';bar.querySelector('b').style.right=f*100+'%';
  q('.tv-tm .a').textContent=fmt(t);q('.tv-tm .b').textContent=fmt(d)}
 const W={playing:'{شغّال|شغّالة} معاك',paused:'{واقف|واقفة}',buffering:'بيحمّل...',loading:'بيحمّل...',blocked:'محتاج{|ة} {يدوس|تدوس} ▶ عنده',nofile:'لسه {بيختار|بتختار} الملف',error:'مش {قادر|قادرة} {يشغّل|تشغّل}'};
 function ui(){const l=L(),has=!!(l&&l.src),on=has&&l.play&&!over(l);
  root.classList.toggle('on',!!on);
  q('.tv-ctl').hidden=!has||!ad;['.tv-bar','.tv-tm'].forEach(s=>q(s).hidden=!has||!ad||bare);
  q('.tv-b').hidden=q('.tv-f').hidden=bare;if(cover)cover.hidden=!bare;
  const tt=q('.tv-ttl');tt.hidden=!has||!l.src.t;if(has)tt.textContent=l.src.t||'';
  pp.innerHTML=on?icPause:icPlay;pp.setAttribute('aria-label',on?'وقّف':'شغّل');
  const os=ctx.state['tv'+ot],onl=ctx.online(ot);
  q('.tv-who .dot').classList.toggle('ok',onl&&os==='playing');
  q('.tv-who span').innerHTML=!onl?`${esc(ctx.name(ot))} مش ${ctx.g('{فاتح|فاتحة}',ot)} دلوقتي`:!has?`${esc(ctx.name(ot))} ${ctx.g('{معاك|معاكي}',me)} هنا`:`${esc(ctx.name(ot))} ${ctx.g(W[os]||'{معاك|معاكي}',ot).replace('{|ة}',ctx.isMale(ot)?'':'ة')}`;
  if(lastSt==='blocked'&&has&&l.play){hint.hidden=false;hint.innerHTML=`الموبايل منع التشغيل لوحده 🙈 دوس على ${bare?'المربع اللي فوق':'الفيديو نفسه'} مرة واحدة وهيلحق ${ctx.name(ot)} على نفس الثانية<br><button class="btn sm">▶ ${kind==='song'?'اسمع':'اتفرج'} معا${ctx.isMale(ot)?'ه':'ها'}</button>`;
   hint.querySelector('button').onclick=kick}
  else if(lastSt!=='error')hint.hidden=true;
  if(!dragging&&ad&&has)drawBar(ad.ready?ad.time():expected(l));
  if(opt.hideTitle)tt.hidden=true;
  try{const t=has?(l.src.t||(ad&&ad.title&&ad.title())||''):'';if(has&&!l.src.t&&t&&!opt.hideTitle)tt.hidden=false,tt.textContent=t;
   if(has&&!l.src.t&&t&&l.by===me&&l.src.k==='yt'&&!opt.hideTitle)ctx.set({tv:{...l,src:{...l.src,t}}});
   opt.onUi&&opt.onUi({has,on:!!on,title:t,blocked:lastSt==='blocked'&&has&&l.play,partner:onl?os:'off',nofile:lastSt==='nofile',error:lastSt==='error'})}catch(e){console.error(e)}}

 const tick=setInterval(()=>{if(dead)return;const l=L();if(l&&l.src&&ad&&ad.ready&&Date.now()>squelch){
   const st=ad.state();if(l.play&&st==='playing'&&l.src.e&&ad.time()>=l.src.e){quiet();ad.pause();if(!wasEnded){wasEnded=true;opt.onEnded&&opt.onEnded(l)}}
   else if(l.play&&st==='playing'){const diff=ad.time()-expected(l);if(Math.abs(diff)>0.7){quiet();sk(expected(l)+0.1)}}}
  ui()},1000);
 const unw=ctx.watch((s,keys)=>{if(dead)return;const l=s.tv,first=!keys||!keys.length;if(!first&&!keys.includes('tv')){ui();return}
  const n=l?l.n||0:-1;if(n!==lastN||first){lastN=n;if(l&&l.play&&ad&&ad.ready)wasEnded=false;sync(!first)}});
 function destroy(){if(dead)return;dead=true;clearInterval(tick);clearTimeout(blockT);unw&&unw();ad&&ad.destroy();ad=null;ctx.set({['tv'+me]:null})}
 ctx.cleanup(destroy);
 return{
  /* start a new source for both phones (call from a tap so this phone is allowed to play) */
  play(src){const o={src:{...src,by:me},play:true,pos:src.s||0,at:now(),n:((L()||{}).n||0)+1,by:me};
   if(src.k==='file'&&src.file){file=src.file;fileFor=fkey(src);delete o.src.file}
   const a=ensureAdapter(src.k);quiet(2500);
   /* same video again (replay): no reload, just jump and play, still inside the tap */
   if(sameSrc(loaded,o.src)&&a.ready){sk(o.pos);a.play().catch(()=>{});wasEnded=false}else loaded=null;
   ctx.set({tv:o})},
  /* get a source ready on both phones without playing it */
  cue(src){const o={src:{...src,by:me},play:false,pos:src.s||0,at:now(),n:((L()||{}).n||0)+1,by:me};ctx.set({tv:o})},
  setBare(b){bare=!!b;ui()},
  stop(){ctx.set({tv:null})},toggle,kick,
  pause(){const l=L();if(l&&l.play&&ad){quiet();ad.pause();write({play:false,pos:ad.time()})}},
  current:()=>L(),
  destroy}
}
window.Together={mount,yid,vlink,fmt};
})();
