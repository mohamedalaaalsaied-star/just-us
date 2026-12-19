/* games/song.js — "أغنيتنا": your own songs (YouTube links you add), a short piece plays on both
   phones and you guess the song. Whoever added a song doesn't guess it; after the reveal it shows the
   memory you wrote with it ("الأغنية دي بتفكرني بـ...").
   Songs live in the couple's encrypted data (Vault extra.song: {id, url, t, alt, s(start sec), m(memory), by}),
   added here or from the dashboard. Shared state (scope g.song):
     phase: 'intro'|'play'|'end'   qs: [song ids]   i   sc: [n0,n1]
     ok0 / ok1: time of a right guess   pass0 / pass1   playN: counter, bumps when someone presses play
   «نسمع سوا» (listen together, in the background of the whole app) lives in js/music.js; the intro opens it. */
(function(){
const yid=u=>{const m=/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/.exec(String(u||''));return m?m[1]:/^[\w-]{11}$/.test(u)?u:null};
Game.register({
 id:'song',solo:false,order:13,title:'أغنيتنا',desc:'حتة من أغنية من أغانيكم، خمّنوا هي إيه',isNew:true,
 colors:['#d6336c','#5f3dc4'],
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 36V10l22-4v26"/><circle cx="13" cy="36" r="5"/><circle cx="35" cy="32" r="5"/></svg>',
 css:`
.so-pl{position:relative;border-radius:24px;overflow:hidden;background:#000;aspect-ratio:16/9;margin:8px 0 12px}
.so-pl iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.so-hide{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(circle,#5f3dc4,#1a0b2e);color:#fff;gap:6px;align-content:center;text-align:center;pointer-events:none}
.so-hide .eq{display:flex;gap:5px;align-items:flex-end;height:46px}
.so-hide .eq i{width:8px;border-radius:4px;background:#fff;animation:soeq .9s ease-in-out infinite}
.so-hide .eq i:nth-child(2){animation-delay:.2s}.so-hide .eq i:nth-child(3){animation-delay:.4s}.so-hide .eq i:nth-child(4){animation-delay:.1s}
@keyframes soeq{0%,100%{height:10px}50%{height:44px}}
.so-g{display:flex;gap:8px}
.so-g input{flex:1}
.so-lib{display:grid;gap:8px;margin-top:12px}
.so-it{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:var(--card);border:1px solid var(--line)}
.so-it b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.so-lis{display:flex;align-items:center;gap:12px;width:100%;margin-top:14px;padding:14px;border-radius:20px;text-align:start;color:#fff;background:linear-gradient(135deg,#3b1a5c,#d6336c);box-shadow:0 10px 24px -10px #d6336c}
.so-lis>span:last-child{display:flex;flex-direction:column;gap:2px}
.so-lis b{font-size:17px}.so-lis small{opacity:.85;font-size:12.5px;line-height:1.5}
.so-lis .tv-eq{display:flex;gap:4px;align-items:flex-end;height:26px;color:#ffc857}
.so-lis .tv-eq i{width:5px;border-radius:3px;background:currentColor;animation:soeq .9s ease-in-out infinite}
.so-lis .tv-eq i:nth-child(2){animation-delay:.2s}.so-lis .tv-eq i:nth-child(3){animation-delay:.4s}
.so-rv{text-align:center}
.so-rv h3{font-size:30px;color:var(--gold)}
.so-mem{margin-top:10px;padding:14px;border-radius:18px;background:linear-gradient(160deg,#fff4f6,#ffd6de);color:#3a0d1c;font-weight:700;line-height:1.7}`,
 mount(ctx){
  const {esc,heart,sfx,confetti,shuffle,norm,toast,modal,closeModal}=ctx.ui;
  const me=ctx.me,ot=ctx.other,nm=i=>esc(ctx.name(i));
  const songs=()=>((window.Vault&&Vault.doc&&Vault.doc.extra&&Vault.doc.extra.song)||[]).filter(x=>yid(x.url));
  const byId=id=>songs().find(x=>x.id===id);
  const n2=s=>norm(s).replace(/\s+/g,'');
  let view='',shown=-1,endShown=false,played=-1;
  const unV=window.Vault?Vault.onChange(()=>{if(!ctx.state.phase||ctx.state.phase==='intro'){view='';render(ctx.state)}}):null;
  if(unV)ctx.cleanup(unV);
  function addSong(){modal(`<h3 class="mt">ضيف أغنية</h3><div class="stack"><input id="sou" placeholder="لينك يوتيوب" inputmode="url"><input id="sot" maxlength="60" placeholder="اسم الأغنية"><input id="soa" maxlength="80" placeholder="أسماء تانية تتقبل كإجابة (اختياري، افصل بـ ,)"><div class="row nw"><span class="lbl" style="margin:0">تبدأ من ثانية</span><input id="sos" type="number" min="0" value="30" style="width:100px"></div><textarea id="som" maxlength="300" placeholder="الأغنية دي بتفكرني بـ... (بتظهر بعد ما تتعرف)"></textarea></div>`,
   [{t:'احفظ',keep:true,f:async()=>{const url=document.querySelector('#sou').value.trim(),t=document.querySelector('#sot').value.trim();if(!yid(url))return toast('حط لينك يوتيوب صح');if(!t)return toast('اكتب اسم الأغنية');
     const o={id:Net.uid(8),url,t,alt:document.querySelector('#soa').value.trim(),s:Math.max(0,+document.querySelector('#sos').value||0),m:document.querySelector('#som').value.trim(),by:me};
     closeModal();try{await Vault.save(d=>{d.extra=d.extra||{};(d.extra.song=d.extra.song||[]).push(o)});sfx.good();toast('اتضافت 🎵')}catch(e){toast('محصلش، جرّب تاني')}}},{t:'إلغاء',c:'ghost'}])}
  function start(){const L=songs();if(!L.length)return toast('ضيفوا أغنية واحدة على الأقل');sfx.pop();endShown=false;
   ctx.reset({phase:'play',qs:shuffle(L.map(x=>x.id)).slice(0,8),i:0,sc:[0,0],ok0:null,ok1:null,pass0:null,pass1:null,playN:0})}
  const winner=s=>{const a=s.ok0,b=s.ok1;if(a&&b)return a<=b?0:1;if(a)return 0;if(b)return 1;return-1};
  const player=(x,hide,auto)=>`<div class="so-pl"><iframe src="https://www.youtube-nocookie.com/embed/${yid(x.url)}?start=${x.s||0}&end=${(x.s||0)+(hide?15:60)}&autoplay=${auto?1:0}&controls=${hide?0:1}&playsinline=1&rel=0&modestbranding=1" allow="autoplay; encrypted-media" title="أغنية"></iframe>${hide?`<div class="so-hide"><div class="eq"><i></i><i></i><i></i><i></i></div><b>خمّن الأغنية</b><small>لو مسمعتش حاجة دوس على النص</small></div>`:''}</div>`;
  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){if(view==='intro')return;view='intro';const L=songs();
    el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 14px">ضيفوا أغانيكم (لينك يوتيوب + ذكرى صغيرة). في اللعبة حتة من أغنية بتشتغل عندكم، واللي ميعرفهاش يخمّن. اللي ضاف الأغنية ميخمّنش، وبعد ما تتعرف تظهر الذكرى اللي معاها.</p>
     <div class="row" style="justify-content:center"><button class="btn" id="sos2" ${L.length?'':'disabled'}>يلا نلعب</button><button class="btn ghost" id="soadd">🎵 ضيف أغنية</button></div>
     <button class="so-lis" id="solis"><span class="tv-eq"><i></i><i></i><i></i><i></i></span><span><b>🎧 نسمع سوا</b><small>أغنية تشتغل وتقف عندكم في نفس اللحظة، وتفضل شغّالة وانتو بتلعبوا</small></span></button></div>
     <h3 class="sec-t">أغانينا <small>${L.length.toLocaleString('ar-EG')}</small></h3><div class="so-lib">${L.map(x=>`<div class="so-it"><span>🎵</span><b>${x.by===me?esc(x.t):'••••••'}</b><small class="mute">${x.by===me?'انت ضفتها':`${nm(x.by)} ${ctx.g('{ضافها|ضافتها}',x.by)}`}</small></div>`).join('')||'<p class="mute center">لسه مفيش أغاني</p>'}</div>`;
    el.querySelector('#sos2').onclick=start;el.querySelector('#soadd').onclick=addSong;
    el.querySelector('#solis').onclick=()=>{if(window.Music)Music.open();else toast('حدّث الصفحة')};return}
   if(s.phase==='end')return renderEnd(s);
   const x=byId((s.qs||[])[s.i]);
   if(!x){if(view!=='miss'){view='miss';el.innerHTML=`<div class="card center"><p>الأغنية دي اتمسحت</p><button class="btn" id="sonx">اللي بعدها</button></div>`;el.querySelector('#sonx').onclick=()=>next(s)}return}
   const owner=x.by,w=winner(s),done=w>=0||[0,1].every(i=>i===owner||s['pass'+i]);
   const sb=ctx.ui.scoreBar(s.sc||[0,0],null,[ctx.name(0),ctx.name(1)]);
   if(!done){const k='q'+s.i+'.'+(s.playN||0);if(view!==k){view=k;const auto=played!==(s.playN||0)&&(s.playN||0)>0;played=s.playN||0;
     el.innerHTML=`${sb}<div class="center"><span class="chip">${s.i+1} من ${s.qs.length}</span></div>${(s.playN||0)>0?player(x,true,auto):`<div class="so-pl"><div class="so-hide" style="pointer-events:auto"><div class="eq"><i></i><i></i><i></i><i></i></div><b>جاهزين؟</b></div></div>`}
      <button class="btn ghost wide" id="soplay">${(s.playN||0)>0?'🔁 شغّلها تاني عندنا احنا الاتنين':'▶ شغّلها عندنا احنا الاتنين'}</button>
      ${me===owner?`<p class="center mute" style="margin-top:12px">انت اللي ضايف الأغنية دي، استنى ${nm(ot)} ${ctx.g('{يخمّن|تخمّن}',ot)} 😉</p>`
       :`<form class="so-g" style="margin-top:12px" id="sof"><input id="soi" maxlength="60" placeholder="اسم الأغنية..." autocomplete="off"><button class="btn sm">جرّب</button></form><div class="center" style="margin-top:6px"><button class="linkb" id="sopass">مش عارف{|ة}، اكشفها</button></div>`.replace('{|ة}',ctx.isMale(me)?'':'ة')}`;
     el.querySelector('#soplay').onclick=()=>{sfx.tap();if(window.Music&&Music.playing)Music.pause();ctx.set({playN:(ctx.state.playN||0)+1})};
     const f=el.querySelector('#sof');if(f){f.onsubmit=e=>{e.preventDefault();const i=el.querySelector('#soi'),t=i.value.trim();if(!t)return;i.value='';
      const ans=[x.t].concat(String(x.alt||'').split(/[,،]/)).map(n2).filter(Boolean);const g=n2(t);
      if(ans.some(a=>a===g||(g.length>3&&(a.includes(g)||g.includes(a))))){sfx.good();ctx.set({['ok'+me]:Date.now()})}else{sfx.bad();f.classList.add('shake');setTimeout(()=>f.classList.remove('shake'),450)}};
      el.querySelector('#sopass').onclick=()=>{sfx.tap();ctx.set({['pass'+me]:true})}}}
    return}
   if(view==='r'+s.i)return;view='r'+s.i;
   el.innerHTML=`${sb}${player(x,false,false)}<div class="so-rv pop"><h3>${esc(x.t)}</h3><p style="font-weight:800;margin:0">${w>=0?`${nm(w)} ${ctx.g('{عرفها|عرفتها}',w)} 🎉`:'محدش عرفها'}</p>${x.m?`<div class="so-mem">${heart('#e8365c','style="width:18px;display:inline-block;vertical-align:-3px"')} ${esc(x.m)}<br><small>— ${nm(owner)}</small></div>`:''}<button class="btn wide" style="margin-top:14px" id="son">${s.i+1<s.qs.length?'الأغنية اللي بعدها':'النتيجة'}</button></div>`;
   if(shown!==s.i){shown=s.i;w>=0?(sfx.good(),confetti(80),ctx.ui.burst(el.querySelector('.so-rv h3, h3'),14)):sfx.flip();ctx.ui.say(w>=0?`${ctx.name(w)} ${ctx.g('{عرفها|عرفتها}',w)} 🎶`:'دي كانت صعبة 🎧',w>=0?'':'no')}
   el.querySelector('#son').onclick=()=>next(s)}
  function next(s){const c=ctx.state;if(c.i!==s.i)return;sfx.tap();const sc=(c.sc||[0,0]).slice(),w=winner(c);if(w>=0)sc[w]++;
   const base={sc,ok0:null,ok1:null,pass0:null,pass1:null,playN:0};ctx.set(c.i+1<c.qs.length?{...base,i:c.i+1}:{...base,phase:'end'})}
  function renderEnd(s){view='end';const sc=s.sc||[0,0],w=sc[0]===sc[1]?-1:sc[0]>sc[1]?0:1;
   ctx.el.innerHTML=`<div class="card center pop"><div class="crown beat">${heart(w<0?'#ff4d6d':ctx.color(w))}</div><h3 style="font-size:30px;margin-top:6px">${w<0?'تعادل! الأغاني دي بتاعتكم انتو الاتنين':`${nm(w)} ${ctx.g('{كسب|كسبت}',w)} 🎶`}</h3>${ctx.ui.scoreBar(sc,w<0?null:w,[ctx.name(0),ctx.name(1)])}
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="soa2">نلعب تاني</button><button class="btn ghost" id="sox">القائمة</button></div></div>`;
   ctx.el.querySelector('#soa2').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};ctx.el.querySelector('#sox').onclick=()=>ctx.exit();
   if(!endShown){endShown=true;sfx.win();confetti(150)}
   ctx.done({id:'song.'+ctx.hash([s.qs,s.sc]),w,sc})}
  ctx.watch(s=>render(s));
 }
});
})();
