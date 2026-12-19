/* games/watch.js — «نتفرج سوا»: a video, a film or a clip that plays and pauses on both phones at the same
   moment (js/together.js does the syncing). Sources: a YouTube link, a direct video link (.mp4, .webm...),
   or a film saved on each phone (each of you picks the same file; the film itself never leaves the phone).
   Shared state (scope g.watch): tv / tv0 / tv1 from Together, hist: last links [{k,v,t,at}] */
(function(){
Game.register({
 id:'watch',solo:false,order:14,title:'نتفرج سوا',desc:'فيديو أو فيلم يشتغل ويقف عندكم في نفس اللحظة',isNew:true,
 colors:['#1c7ed6','#5f3dc4'],
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="10" width="36" height="24" rx="4"/><path d="M21 17v10l8-5z" fill="#fff"/><path d="M16 40h16"/></svg>',
 css:`
.wa-src{display:grid;gap:10px;margin-top:12px}
.wa-row{display:flex;gap:8px}.wa-row input{flex:1;min-width:0}
.wa-file{display:flex;align-items:center;gap:12px;padding:14px;border-radius:18px;background:var(--card);border:1px dashed var(--line);cursor:pointer;color:inherit;text-align:start;width:100%}
.wa-file span:first-child{font-size:26px}
.wa-file b{display:block}.wa-file small{opacity:.7;font-size:12.5px;line-height:1.5}
.wa-file input{display:none}
.wa-h{display:grid;gap:8px;margin-top:6px}
.wa-h button{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--card);border:1px solid var(--line);color:inherit;text-align:start;width:100%}
.wa-h b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}
.wa-tip{font-size:12.5px;line-height:1.6;opacity:.7;text-align:center;margin-top:8px}`,
 mount(ctx){
  const {esc,sfx,toast}=ctx.ui;
  if(!window.Together){ctx.el.innerHTML='<div class="card center">حدّث الصفحة عشان «نتفرج سوا» تشتغل</div>';return}
  ctx.el.innerHTML=`<div class="wa-tv"></div>
   <div class="wa-src"><form class="wa-row" id="waf"><input id="wai" placeholder="لينك يوتيوب أو لينك فيديو" inputmode="url" autocomplete="off"><button class="btn sm">شغّل</button></form>
    <label class="wa-file"><span>🎬</span><span><b>فيلم من موبايلي</b><small>كل واحد يختار نفس الفيلم من موبايله، والتشغيل والوقفة بيبقوا سوا. الفيلم نفسه مش بيتبعت</small></span><input type="file" accept="video/*" id="wafile"></label>
    <div class="wa-h" id="wah"></div>
    <p class="wa-tip">أي حد فيكم يوقّف أو يقدّم، بيحصل عند التاني في نفس اللحظة. ابعتوا رياكشن من القلب وانتو بتتفرجوا ❤</p></div>`;
  /* music in the background stops when a film starts */
  const hush=()=>{if(window.Music&&Music.playing)Music.pause()};
  const tv=Together.mount(ctx,ctx.el.querySelector('.wa-tv'),{kind:'video',onUi:x=>{window.Music&&Music.film&&Music.film(x.on)}});
  ctx.cleanup(()=>{window.Music&&Music.film&&Music.film(false)});
  function go(src){hush();sfx.pop();tv.play(src);
   if(src.k!=='file'){const h=(ctx.state.hist||[]).filter(x=>!(x.k===src.k&&x.v===src.v));h.unshift({k:src.k,v:src.v,t:src.t||'',at:Date.now()});ctx.set({hist:h.slice(0,6)})}}
  ctx.el.querySelector('#waf').onsubmit=e=>{e.preventDefault();const i=ctx.el.querySelector('#wai'),u=i.value.trim();if(!u)return;
   const v=Together.yid(u);if(v){i.value='';i.blur();return go({k:'yt',v,t:''})}
   const l=Together.vlink(u);if(!l)return toast('اللينك ده مش شغّال، جرّب لينك يوتيوب أو لينك فيديو');
   if(/drive\.google|netflix|shahid|osn|watchit|primevideo|disney/i.test(l))toast('المواقع دي مش بتسمح تتشغّل هنا، جرّبوا «فيلم من موبايلي»');
   i.value='';i.blur();go({k:'url',v:l,t:decodeURIComponent(l.split('/').pop().split('?')[0]).slice(0,60)})};
  ctx.el.querySelector('#wafile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;go({k:'file',name:f.name,size:f.size,t:f.name.replace(/\.[^.]+$/,''),file:f})};
  function hist(){const h=ctx.state.hist||[],el=ctx.el.querySelector('#wah');
   el.innerHTML=h.length?`<h3 class="sec-t" style="margin:6px 0 0">اتفرجنا عليه قريب</h3>`+h.map((x,i)=>`<button data-h="${i}"><span>${x.k==='yt'?'▶':'🎞'}</span><b>${esc(x.t||(x.k==='yt'?'فيديو يوتيوب':x.v))}</b></button>`).join(''):''}
  ctx.el.querySelector('#wah').onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;const x=(ctx.state.hist||[])[+b.dataset.h];if(x)go({k:x.k,v:x.v,t:x.t})};
  ctx.watch((s,keys)=>{if(!keys||!keys.length||keys.includes('hist'))hist();
   /* YouTube told us the real title: put it on the recent list too (the one who started it writes) */
   const t=s.tv;if(keys&&keys.includes('tv')&&t&&t.src&&t.src.t&&t.by===ctx.me){const h=s.hist||[],i=h.findIndex(x=>x.k===t.src.k&&x.v===t.src.v&&!x.t);if(i>=0){const n=h.slice();n[i]={...n[i],t:t.src.t};ctx.set({hist:n})}}});
 }
});
})();
