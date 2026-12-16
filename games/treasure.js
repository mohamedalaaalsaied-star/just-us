/* games/treasure.js — "رحلة الكنز" online.
   Either player (the maker, whoever taps «أنا هجهّز») prepares riddles about the relationship for the other,
   the other (the solver) solves them one by one on hers while he watches live, then opens the treasure chest.
   Answers never travel in plain text: only a hash of the normalized answer goes into the shared state.
   Shared state keys (scope g.treasure):
     maker: seat that prepares            phase: 'setup'|'intro'|'play'|'final'
     hunt: {intro, stages:[{title,riddle,hint,success,image,h:[hashes]}], final}   (maker writes)
     hintFor: stage index the maker revealed early                                  (maker writes)
     i: current stage   done: stages solved   wrong: wrong tries on stage i   tries: [wrong guesses]
     lastOk: the right answer as typed   opened: chest opened   reply: 'yes'        (solver writes)  */
Game.register({
 id:'treasure',order:4,title:'رحلة الكنز',desc:'ألغاز عن قصتكم، وفي الآخر مفاجأة',
 colors:['#d4a017','#8a5a00'],content:'treasure-hunt',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"><path d="M6 22h36v18H6z"/><path d="M6 22c0-8 6-13 18-13s18 5 18 13"/><path d="M6 28h36"/><rect x="20" y="24" width="8" height="9" rx="2" fill="#fff"/></svg>',
 css:`
.tr-map{position:relative;border-radius:24px;padding:6px 4px 2px;margin-bottom:14px;background:radial-gradient(120% 90% at 50% 0%,rgba(255,200,87,.16),transparent 70%),linear-gradient(180deg,rgba(60,30,10,.55),rgba(30,10,14,.55));border:1.5px solid rgba(255,200,87,.35);overflow:hidden;box-shadow:inset 0 0 40px rgba(0,0,0,.35)}
.tr-map svg{display:block;width:100%;height:auto;overflow:visible}
.tr-map .base{stroke:rgba(255,214,222,.3);stroke-width:3;stroke-dasharray:2 9;stroke-linecap:round;fill:none}
.tr-map .gold{stroke:url(#trgd);stroke-width:5;stroke-linecap:round;fill:none;filter:drop-shadow(0 0 6px rgba(255,200,87,.7))}
.tr-map .draw{stroke-dasharray:1;stroke-dashoffset:1;animation:trdraw 1.3s cubic-bezier(.6,.05,.3,1) .15s forwards}
@keyframes trdraw{to{stroke-dashoffset:0}}
.tr-map .nd.cu circle.ring{fill:none;stroke:var(--rose);stroke-width:3;transform-box:fill-box;transform-origin:center;animation:trring 1.8s ease-out infinite}
@keyframes trring{0%{transform:scale(1);opacity:.9}100%{transform:scale(2.1);opacity:0}}
.tr-map .nd.dn .ck{animation:trpopg .5s var(--ease) both;transform-box:fill-box;transform-origin:center}
@keyframes trpopg{from{transform:scale(0)}}
.tr-map .pin{transition:transform 1.4s cubic-bezier(.6,.05,.3,1)}
.tr-map .pin .bob{animation:trbob 1.6s ease-in-out infinite}
@keyframes trbob{50%{transform:translateY(-4px)}}
.tr-map .chs.lit{filter:drop-shadow(0 0 10px #ffc857)}
.tr-map .chs.lit .gl{animation:trglow 1.4s ease-in-out infinite alternate}
@keyframes trglow{from{opacity:.2}to{opacity:.8}}
.tr-map .spark{animation:trtw 2.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes trtw{0%,100%{opacity:.15;transform:scale(.6)}50%{opacity:1;transform:scale(1)}}
.tr-map .cmp{animation:trspin 26s linear infinite;transform-box:fill-box;transform-origin:center;opacity:.5}
@keyframes trspin{to{transform:rotate(360deg)}}
.tr-unroll{animation:trunroll 1.1s cubic-bezier(.2,.9,.3,1) both}
@keyframes trunroll{from{clip-path:inset(0 0 0 100%);opacity:.3}to{clip-path:inset(0 0 0 0);opacity:1}}
.tr-st .tt{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.tr-st h3{font-size:26px;color:var(--gold)}
.tr-rd{font-size:20px;font-weight:700;line-height:1.7;margin:4px 0 14px;white-space:pre-line}
.tr-img{width:100%;border-radius:16px;margin:0 0 12px;max-height:240px;object-fit:cover}
.tr-in{display:flex;gap:8px}
.tr-in input{flex:1;min-width:0;font-size:18px;text-align:center}
.tr-in .btn{flex:none;padding:0 20px}
.tr-dots{display:flex;gap:6px;justify-content:center;margin-top:8px;min-height:10px}
.tr-dots i{width:9px;height:9px;border-radius:50%;background:var(--rose);animation:trpopg .3s var(--ease) both}
.tr-msg{text-align:center;min-height:24px;margin-top:8px;color:var(--rose2);font-weight:700}
.tr-hint{margin-top:12px;padding:12px 14px;border-radius:16px;background:rgba(255,200,87,.1);border:1.5px dashed rgba(255,200,87,.6);display:flex;gap:10px;align-items:flex-start;animation:trhint .6s var(--ease) both}
.tr-hint svg{width:22px;flex:none;margin-top:3px}
@keyframes trhint{from{opacity:0;transform:translateY(-10px) scale(.95)}}
.tr-ok{text-align:center;padding:10px 0 4px}
.tr-ok .bd{width:110px;height:110px;margin:0 auto 10px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle,rgba(125,255,176,.25),transparent 70%);animation:pop .6s var(--ease) both}
.tr-ok .bd svg{width:70px}
.tr-ok .bd path{stroke-dasharray:30;stroke-dashoffset:30;animation:trck .5s .25s ease-out forwards}
@keyframes trck{to{stroke-dashoffset:0}}
.tr-ok h3{font-size:34px;margin-bottom:6px}
.tr-ok p{font-size:18px;margin:0 0 16px}
.tr-ans{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0 0 12px;padding:10px 14px;border-radius:14px;background:rgba(0,0,0,.25);font-size:15px}
.tr-ans b{color:var(--gold)}
.tr-live{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--mute);margin:10px 0 8px}
.tr-ty{display:inline-flex;gap:3px;opacity:0;transition:opacity .3s}
.tr-ty.on{opacity:1}
.tr-ty i{width:6px;height:6px;border-radius:50%;background:var(--rose2);animation:trty 1s infinite}
.tr-ty i:nth-child(2){animation-delay:.15s}.tr-ty i:nth-child(3){animation-delay:.3s}
@keyframes trty{0%,60%,100%{transform:none;opacity:.4}30%{transform:translateY(-5px);opacity:1}}
.tr-tries{display:flex;flex-wrap:wrap;gap:6px}
.tr-tries .chip{border-color:rgba(255,77,109,.5);color:#ffb3c1;text-decoration:line-through;animation:pop .4s var(--ease) both}
.tr-wait{text-align:center;padding:20px 0}
.tr-wait .cst{width:170px;margin:10px auto 6px;display:block;animation:trfloat 3s ease-in-out infinite}
@keyframes trfloat{50%{transform:translateY(-10px) rotate(-2deg)}}
.tr-wait h3{font-size:28px;margin-bottom:6px}
.tr-chest{position:relative;width:220px;margin:6px auto 0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.tr-chest svg{position:relative;width:100%;overflow:visible;display:block}
.tr-chest .lid{transform-box:fill-box;transform-origin:50% 100%;transition:transform .9s cubic-bezier(.3,1.6,.5,1)}
.tr-chest.shut{animation:trwob 2.2s ease-in-out infinite}
@keyframes trwob{0%,80%,100%{transform:none}84%{transform:rotate(-3deg)}88%{transform:rotate(3deg)}92%{transform:rotate(-2deg)}96%{transform:rotate(1deg)}}
.tr-chest.open .lid{transform:translateY(-14px) rotate(-24deg)}
.tr-chest .rays{position:absolute;inset:-60px;background:repeating-conic-gradient(from 0deg,rgba(255,200,87,.35) 0 4%,transparent 4% 12.5%);-webkit-mask:radial-gradient(circle,#000 20%,transparent 65%);mask:radial-gradient(circle,#000 20%,transparent 65%);opacity:0;transform:scale(.4);transition:opacity .8s,transform 1.2s cubic-bezier(.2,.9,.3,1)}
.tr-chest.open .rays{opacity:1;transform:scale(1);animation:trspin 18s linear infinite}
.tr-chest .glow{opacity:0;transition:opacity .6s .2s}
.tr-chest.open .glow{opacity:1}
.tr-fly{position:fixed;pointer-events:none;z-index:60;width:26px;animation:trfly 1.8s cubic-bezier(.2,.7,.3,1) forwards}
@keyframes trfly{0%{transform:translate(0,0) scale(.3);opacity:0}15%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(1) rotate(var(--r));opacity:0}}
.tr-fin{margin-top:4px;text-align:center}
.tr-fin .ph{width:100%;border-radius:18px;margin-bottom:14px;box-shadow:0 20px 50px -20px #000;animation:trph 1s var(--ease) both}
@keyframes trph{from{opacity:0;transform:rotate(-6deg) scale(.8)}}
.tr-letter{font-size:19px;line-height:1.9;white-space:pre-line;text-align:start;min-height:1.9em}
.tr-letter .cur{display:inline-block;width:2px;height:1.1em;background:var(--rose2);vertical-align:middle;animation:trblink .8s infinite}
@keyframes trblink{50%{opacity:0}}
.tr-sig{text-align:end;font:24px Lalezar,sans-serif;color:var(--rose2);margin-top:8px}
.tr-inv{position:relative;margin-top:22px;padding:22px 16px 18px;border-radius:22px;background:linear-gradient(160deg,rgba(255,200,87,.18),rgba(255,77,109,.12));border:2px dashed var(--gold);text-align:center}
.tr-inv .tk{position:absolute;top:-14px;right:50%;transform:translateX(50%);background:var(--gold);color:#3a1505;font-weight:800;font-size:13px;padding:3px 14px;border-radius:999px;white-space:nowrap}
.tr-inv .w{font:28px Lalezar,sans-serif;margin:6px 0 10px}
.tr-inv .r{display:flex;align-items:center;justify-content:center;gap:8px;font-weight:700;margin:4px 0}
.tr-inv .r svg{width:18px;flex:none}
.tr-inv .bt{position:relative;display:flex;gap:10px;justify-content:center;align-items:center;margin-top:16px;min-height:56px}
.tr-no{transition:transform .25s var(--ease)}
.tr-yes{font:30px Lalezar,sans-serif;color:var(--gold);animation:pop .6s var(--ease) both}
.tr-set .card{margin-bottom:12px}
.tr-set h4{margin:0 0 6px;font:22px Lalezar,sans-serif;font-weight:400}
.tr-set label{display:block;font-size:13px;color:var(--mute);margin:10px 0 4px;font-weight:700}
.tr-set details{background:var(--card);border:1px solid var(--line);border-radius:18px;margin-bottom:10px;overflow:hidden;transition:border-color .3s}
.tr-set details[open]{border-color:rgba(255,200,87,.5)}
.tr-set summary{list-style:none;display:flex;align-items:center;gap:10px;padding:12px 14px;min-height:52px;cursor:pointer;font-weight:800}
.tr-set summary::-webkit-details-marker{display:none}
.tr-set summary .n{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(255,200,87,.18);color:var(--gold);font:16px Lalezar,sans-serif;flex:none}
.tr-set summary .s{margin-inline-start:auto;font-size:12px;padding:2px 10px;border-radius:999px;flex:none}
.tr-set summary .s.ok{background:rgba(125,255,176,.15);color:#7dffb0}
.tr-set summary .s.no{background:rgba(255,77,109,.18);color:#ffb3c1}
.tr-set .bd{padding:0 14px 14px}
.tr-set .todo{font-size:13px;color:var(--gold);background:rgba(255,200,87,.08);border-radius:10px;padding:6px 10px}
.tr-set .del{color:#ffb3c1;font-size:13px;font-weight:700;margin-top:10px;min-height:40px}
.tr-set .bad{border-color:var(--rose)!important;box-shadow:0 0 0 3px rgba(255,77,109,.25)}
.tr-set .phv{display:flex;gap:10px;align-items:center;margin-top:8px}
.tr-set .phv img{width:64px;height:64px;border-radius:12px;object-fit:cover}
.tr-set .phv .btn{color:var(--ink);font-size:15px}
.tr-send{position:sticky;bottom:calc(10px + var(--bot));z-index:5;margin-top:6px}
.tr-swap{display:block;margin:6px auto 0;color:var(--mute);font-size:13px;text-decoration:underline;min-height:40px}`,

 mount(ctx){
  const {esc,sfx,confetti,heart,toast,modal,LS,norm,shrink}=ctx.ui;
  const C=ctx.content||{};
  const PH='✏️';
  const me=ctx.me,ot=ctx.other;
  const isPH=v=>typeof v==='string'&&v.includes(PH);
  const clean=v=>isPH(v)?'':(v==null?'':String(v));
  const hintOf=v=>isPH(v)?v.replace(PH,'').trim():'';
  /* answer key: README normalization + drop every space/punctuation, so "14 / 2" == "14/2" == "١٤/٢" */
  const key=s=>norm(s).replace(/[^\p{L}\p{N}]/gu,'');
  const hash=s=>{let h=2166136261;for(const c of 'tr:'+s)h=Math.imul(h^c.codePointAt(0),16777619);return(h>>>0).toString(36)};
  const hashes=(a,acc)=>[...new Set([a,...acc].map(key).filter(Boolean).map(hash))];

  /* ---------- roles ---------- */
  const defMaker=()=>{const m0=ctx.isMale(0),m1=ctx.isMale(1);return m0&&!m1?0:!m0&&m1?1:0};
  const makerSeat=s=>s.maker??defMaker();
  const iAmMaker=s=>makerSeat(s)===me;
  const solverSeat=s=>1-makerSeat(s);
  const G=(str,s)=>ctx.g(str,solverSeat(s||ctx.state));   // text addressed to / about the solver

  /* ---------- the maker's draft (this phone only, survives new rooms) ---------- */
  const DK='treasure.draft.'+me,AK='treasure.sent';
  const A=t=>ctx.g(String(t||''),me);   // v2 content: {male|female} = the author's gender
  const SUG=(C.stage_suggestions||[]).filter(x=>x.id!=='custom');
  const fromSug=x=>({sid:x.id,title:A(x.title),todo:A(x.ask_author||''),riddle:A(x.riddle||''),rph:'',answer:'',aph:A(x.ask_author||''),accept:'',hint:'',hph:'',success:A(x.success)||'صح ❤️',image:null});
  function fromContent(){
   if(C.version>=2){const E=C.editor||{},I=C.intro_default||{},F=C.final_default||{},n=Math.max(3,Math.min(E.max_stages||8,E.min_stages||3));
    return{intro:{title:A(I.title)||'رحلة الكنز 🗝️',text:A(I.text)},stages:SUG.slice(0,n).map(fromSug),
     final:{type:'invite',title:A(F.title)||'الكنز ❤️',message:'',mph:'اكتب من قلبك',photo:null,photoData:null,invite:{what:'',where:'',when:'',button:A(F.invite_button)||'موافقة 😍'},signature:ctx.name(me)}}}
   const st=(C.stages&&C.stages.length?C.stages:[{title:'البداية',riddle:'',answer:'',accept:[],hint:'',success:'صح ❤️'}]);
   const f=C.final||{},iv=f.invite||{};
   return{
    intro:{title:clean(C.intro&&C.intro.title)||'رحلة الكنز 🗝️',text:clean(C.intro&&C.intro.text)||'في كنز مستخبي ليكي في آخر الرحلة دي. كل لغز بيفتح اللي بعده. جاهزة؟'},
    stages:st.map(s=>({title:clean(s.title),todo:s.todo||'',riddle:clean(s.riddle),rph:hintOf(s.riddle),answer:clean(s.answer),aph:hintOf(s.answer),accept:(s.accept||[]).filter(x=>!isPH(x)).join('، '),hint:clean(s.hint),hph:hintOf(s.hint),success:clean(s.success)||'صح ❤️',image:isPH(s.image)?null:(s.image||null)})),
    final:{type:['message','photo','invite'].includes(f.type)?f.type:'invite',title:clean(f.title)||'الكنز ❤️',message:clean(f.message),mph:hintOf(f.message),photo:isPH(f.photo)?null:(f.photo||null),photoData:null,
     invite:{what:clean(iv.what),where:clean(iv.where),when:clean(iv.when),button:clean(iv.button)||'موافقة 😍'},signature:clean(f.signature)||ctx.name(me)}
   }}
  let draft=LS.get(DK,null)||LS.get('treasure.draft',null)||fromContent();
  const saveDraft=()=>{try{LS.set(DK,draft)}catch(e){draft.final.photoData=null;try{LS.set(DK,draft)}catch(_){}toast('الصورة كبيرة، اختار غيرها')}};
  const stageOk=s=>!!(s.riddle.trim()&&key(s.answer));

  /* ---------- per-phone animation memory ---------- */
  let view='',lastDone=null,lastPin=null,lastWrong=0,shownOk=-1,openedAnim=false,yesShown=false,tyT=0,tyHide=0;

  /* ---------- map ---------- */
  function pts(N){const W=340,P=[],rows=N<=6?1:2,cols=Math.ceil(N/rows),step=(W-60)/Math.max(1,cols-1);
   for(let k=0;k<N;k++){const r=Math.floor(k/cols),c=k-r*cols,cc=r%2?cols-1-c:c,x=W-30-cc*step;
    const y=rows===1?(k%2?118:62):(r?140:52)+(c%2?16:-6);P.push([Math.round(x),y])}
   return P}
  const segs=(P,a,b)=>{if(b<=a)return'';let d=`M${P[a][0]},${P[a][1]}`;const f=v=>v.toFixed(1);
   for(let k=a;k<b;k++){const p0=P[k-1]||P[k],p1=P[k],p2=P[k+1],p3=P[k+2]||p2;
    d+=` C${f(p1[0]+(p2[0]-p0[0])/6)},${f(p1[1]+(p2[1]-p0[1])/6)} ${f(p2[0]-(p3[0]-p1[0])/6)},${f(p2[1]-(p3[1]-p1[1])/6)} ${p2[0]},${p2[1]}`}return d};
  const LOCK='<path d="M-5 -1h10v8h-10z" fill="#e0aab8"/><path d="M-3 -1v-3a3 3 0 016 0v3" fill="none" stroke="#e0aab8" stroke-width="1.8"/>';
  function mapHTML(n,cur,done,unroll){
   const N=n+1,P=pts(N),H=N<=6?170:200,prev=lastDone==null||lastDone>done?done:lastDone;
   const pinAt=Math.min(Math.max(done,cur,0),n),from=lastPin==null||lastPin>pinAt?pinAt:lastPin;
   const nodes=P.slice(0,n).map(([x,y],k)=>{const st=k<done?'dn':k===cur?'cu':'lk';
    return`<g class="nd ${st}" transform="translate(${x},${y})">${st==='cu'?'<circle class="ring" r="15"/>':''}<circle r="15" fill="${st==='dn'?'#ffc857':st==='cu'?'#ff4d6d':'#3a1424'}" stroke="${st==='lk'?'rgba(255,255,255,.25)':'#fff4f6'}" stroke-width="2"/>${st==='dn'?'<path class="ck" d="M-6 0l4 4 8-8" fill="none" stroke="#3a1505" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>':st==='cu'?`<text y="6" text-anchor="middle" font-family="Lalezar,sans-serif" font-size="17" fill="#fff">${k+1}</text>`:LOCK}</g>`}).join('');
   const [cx,cy]=P[n],lit=done>=n;
   const chest=`<g class="chs ${lit?'lit':''}" transform="translate(${cx},${cy})"><circle class="gl" r="24" fill="#ffc857" opacity="${lit?.5:0}"/><path d="M-16 -2h32v16h-32z" fill="#9a5418" stroke="#ffc857" stroke-width="2.4"/><path d="M-16 -2c0-9 7-13 16-13s16 4 16 13z" fill="#b5651d" stroke="#ffc857" stroke-width="2.4"/><rect x="-4" y="-4" width="8" height="9" rx="2" fill="#ffc857"/>${lit?'':'<path d="M-26 -30l8 8m0-8l-8 8" stroke="#ff4d6d" stroke-width="3" stroke-linecap="round"/>'}</g>`;
   const sp=[[24,24],[180,18],[310,H-14],[90,H-10],[326,96],[170,H/2]].map(([x,y],k)=>`<path class="spark" style="animation-delay:${k*.4}s" d="M${x} ${y-5}l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#ffc857"/>`).join('');
   const pin=P[from],to=P[pinAt];
   requestAnimationFrame(()=>requestAnimationFrame(()=>{const p=ctx.el.querySelector('#trpin');if(p)p.style.transform=`translate(${to[0]}px,${to[1]-26}px)`}));
   lastDone=done;lastPin=pinAt;
   return`<div class="tr-map ${unroll?'tr-unroll':''}"><svg viewBox="0 0 340 ${H}"><defs><linearGradient id="trgd" x1="1" x2="0"><stop offset="0" stop-color="#ffe29a"/><stop offset="1" stop-color="#ffb02e"/></linearGradient></defs>
    <g class="cmp" transform="translate(30 ${H-30})"><circle r="16" fill="none" stroke="#ffc857" stroke-width="1.2"/><path d="M0-14l3 14-3 14-3-14z" fill="#ffc857"/><path d="M-14 0l14 3 14-3-14-3z" fill="#ffd6de" opacity=".6"/></g>${sp}
    <path class="base" d="${segs(P,0,n)}"/>
    ${prev>0?`<path class="gold" d="${segs(P,0,Math.min(prev,n))}"/>`:''}
    ${done>prev?`<path class="gold draw" pathLength="1" d="${segs(P,prev,Math.min(done,n))}"/>`:''}
    ${nodes}${chest}
    <g class="pin" id="trpin" style="transform:translate(${pin[0]}px,${pin[1]-26}px)"><g class="bob"><path d="M0 14c-8-9-12-13-12-19a7 7 0 0112-5 7 7 0 0112 5c0 6-4 10-12 19z" transform="translate(0,-6) scale(.85)" fill="#ff4d6d" stroke="#fff" stroke-width="2"/></g></g>
   </svg></div>`}

  /* ---------- helpers ---------- */
  const $=q=>ctx.el.querySelector(q);
  const CHEST=(cls='')=>`<svg viewBox="0 0 200 170" class="${cls}"><defs><linearGradient id="trwd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c0702a"/><stop offset="1" stop-color="#7a3e10"/></linearGradient><radialGradient id="trgl"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#ffc857" stop-opacity="0"/></radialGradient></defs><ellipse cx="100" cy="160" rx="88" ry="8" fill="#000" opacity=".35"/><ellipse class="glow" cx="100" cy="76" rx="84" ry="44" fill="url(#trgl)"/><rect x="20" y="78" width="160" height="80" rx="8" fill="url(#trwd)" stroke="#ffc857" stroke-width="5"/><rect x="20" y="100" width="160" height="10" fill="#ffc857"/><path d="M50 78v80M150 78v80" stroke="#ffc857" stroke-width="5" opacity=".7"/><rect x="88" y="92" width="24" height="30" rx="4" fill="#ffc857" stroke="#7a3e10" stroke-width="2"/><circle cx="100" cy="104" r="4" fill="#7a3e10"/><path d="M98 106h4v8h-4z" fill="#7a3e10"/><g class="lid"><path d="M20 80V62c0-30 35-44 80-44s80 14 80 44v18z" fill="url(#trwd)" stroke="#ffc857" stroke-width="5"/><path d="M60 24v56M140 24v56" stroke="#ffc857" stroke-width="7"/></g></svg>`;
  const OKMARK='<div class="bd"><svg viewBox="0 0 24 24" fill="none" stroke="#7dffb0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></div>';
  const ICO={pin:'<svg viewBox="0 0 24 24" fill="none" stroke="#ffc857" stroke-width="2.2"><path d="M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
   clock:'<svg viewBox="0 0 24 24" fill="none" stroke="#ffc857" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
   bulb:'<svg viewBox="0 0 24 24" fill="none" stroke="#ffc857" stroke-width="2.2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0012 3z"/></svg>',
   eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="18"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'};
  function burst(n,x,y,kind){if(ctx.ui.RM)return;for(let k=0;k<n;k++){const e=document.createElement('div');e.className='tr-fly';
    e.innerHTML=kind==='coin'&&k%2?'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffc857" stroke="#b07a00" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="#b07a00" stroke-width="1.5"/></svg>':heart(k%3?'#ff4d6d':'#ffd6de');
    const a=-Math.PI/2+(Math.random()-.5)*2.4,d=140+Math.random()*200;
    e.style.left=x+'px';e.style.top=y+'px';e.style.setProperty('--dx',Math.cos(a)*d+'px');e.style.setProperty('--dy',Math.sin(a)*d+'px');e.style.setProperty('--r',(Math.random()*360-180)+'deg');e.style.animationDelay=(k*25)+'ms';
    document.body.appendChild(e);setTimeout(()=>e.remove(),2300)}}
  const WRONG=['قرب{ت|تي}… فكّر{|ي} تاني','لأ يا {باشا|قمر}، جرّب{|ي} تاني','مش هي، بس إنت{|ي} شاطر{|ة}','ركّز{|ي} ❤️ إنت{|ي} عارف{ها|اها}','تؤ تؤ… حاول{|ي} تاني'];

  /* ---------- render ---------- */
  function render(s){
   if(s.maker==null&&!s.hunt){if(view!=='pick'){view='pick';renderPick()}return}
   const ph=s.phase||'setup',mk=iAmMaker(s);
   if(ph==='setup'){if(mk){if(view!=='setup'){view='setup';renderSetup(s)}}else{view='wait';renderWait(s)}return}
   const h=s.hunt;if(!h){ctx.el.innerHTML='';return}
   if(ph==='intro'){view='intro';return renderIntro(s,h,mk)}
   if(ph==='play'){view='play';return mk?renderWatch(s,h):renderSolve(s,h)}
   if(ph==='final'){if(view!=='final'){view='final';renderFinal(s,h,mk)}else updateFinal(s,h,mk)}
  }

  /* ----- who prepares? each one builds a hunt for the other ----- */
  function renderPick(){
   ctx.el.innerHTML=`<div class="tr-wait pop">${CHEST('cst')}<h3>مين ${ctx.g('{هيجهّز|هتجهّز}',me)} رحلة للتاني؟</h3>
    <p class="mute" style="margin:0 0 16px">كل واحد يقدر يعمل رحلة ألغاز للتاني بنفسه. اللي يجهّز يكتب الألغاز وإجاباتها، والتاني يحلها. ولما تخلص، التاني يجهّز رحلته.</p>
    <button class="btn gold wide" id="trme">أنا ${ctx.g('{هجهّز|هجهّز}',me)} رحلة لـ${esc(ctx.name(ot))} ✨</button></div>`;
   $('#trme').onclick=()=>{sfx.pop();view='';ctx.set({maker:me,phase:'setup'})}}

  /* ----- solver waits while the maker prepares ----- */
  function renderWait(s){const m=makerSeat(s),on=ctx.online(m);
   ctx.el.innerHTML=`<div class="tr-wait pop">${CHEST('cst')}<h3>${esc(ctx.name(m))} ${ctx.g('{بيجهّز|بتجهّز}',m)}${G('{لك|لِك}',s)} مفاجأة</h3><p class="mute" style="margin:0 0 14px">رحلة ألغاز عن قصتكم، وفي آخرها كنز. أول ما التجهيز يخلص هتبدأ هنا لوحدها.</p>
    <span class="chip"><span class="dot ${on?'on':''}"></span> ${on?ctx.g('{بيكتب|بتكتب} الألغاز دلوقتي…',m):ctx.g('مش موجود{|ة} دلوقتي',m)}</span>
    <button class="tr-swap" id="trsw">لا، أنا اللي هجهّز الرحلة</button></div>`;
   $('#trsw').onclick=()=>{sfx.tap();view='';ctx.set({maker:me,phase:'setup'})};
  }

  /* ----- maker: setup editor ----- */
  function renderSetup(s){
   const d=draft,f=d.final,sv=solverSeat(s);
   const stageHTML=(st,k)=>`<details data-k="${k}" ${k===0&&!stageOk(st)?'open':''}><summary><span class="n">${k+1}</span><span class="tl">${esc(st.title||'لغز '+(k+1))}</span><span class="s ${stageOk(st)?'ok':'no'}">${stageOk(st)?'جاهز':'ناقص'}</span></summary><div class="bd">
     ${st.todo?`<div class="todo">${esc(st.todo)}</div>`:''}
     <label>اسم المرحلة</label><input data-f="title" value="${esc(st.title)}" placeholder="مثلاً: البداية">
     <label>اللغز (${esc(ctx.name(sv))} ${G('{هيشوفه|هتشوفه}',s)})</label><textarea data-f="riddle" placeholder="${esc(st.rph||'اكتب السؤال أو اللغز')}">${esc(st.riddle)}</textarea>
     <label>الإجابة (سر، مش بتتبعت لموبايل ${esc(ctx.name(sv))})</label><input data-f="answer" value="${esc(st.answer)}" placeholder="${esc(st.aph||'الإجابة')}">
     <label>إجابات تانية مقبولة (افصل بينهم بفاصلة)</label><input data-f="accept" value="${esc(st.accept)}" placeholder="اختياري">
     <label>تلميح (يظهر لوحده بعد غلطتين)</label><input data-f="hint" value="${esc(st.hint)}" placeholder="${esc(st.hph||'اختياري')}">
     <label>رسالة لما تحلّه</label><input data-f="success" value="${esc(st.success)}">
     ${d.stages.length>1?`<button class="del" data-del="${k}">احذف اللغز ده</button>`:''}</div></details>`;
   ctx.el.innerHTML=`<div class="tr-set">
    <div class="card pop"><h4>جهّز الرحلة 🗝️</h4><p class="mute" style="margin:0;font-size:14px">اكتب ألغاز عن قصتكم. ${esc(ctx.name(sv))} مش ${G('هيشوف',s)} أي حاجة غير لما تدوس "ابعت"، والإجابات بتفضل سر على موبايلك. اللي بتكتبه بيتحفظ لوحده.</p>
     <label>العنوان</label><input data-i="title" value="${esc(d.intro.title)}"><label>كلمة البداية</label><textarea data-i="text">${esc(d.intro.text)}</textarea></div>
    <div id="trst">${d.stages.map(stageHTML).join('')}</div>
    ${d.stages.length<10?`<div class="row" style="margin-bottom:12px">${SUG.length?'<button class="btn ghost sm" id="trsug" style="flex:1">💡 لغز من الاقتراحات</button>':''}<button class="btn ghost sm" id="tradd" style="flex:1">+ لغز من عندك</button></div>`:''}
    <div class="card"><h4>الكنز</h4>
     <div class="seg" id="trtp" style="grid-template-columns:1fr 1fr 1fr">${[['message','رسالة'],['photo','صورة'],['invite','دعوة خروجة']].map(([v,t])=>`<button data-t="${v}" class="${f.type===v?'on':''}">${t}</button>`).join('')}</div>
     <label>عنوان</label><input data-x="title" value="${esc(f.title)}">
     <label>رسالتك</label><textarea data-x="message" style="min-height:120px" placeholder="${esc(f.mph||'اكتب من قلبك')}">${esc(f.message)}</textarea>
     <div id="trph" ${f.type==='message'?'hidden':''}><label>صورة ${f.type==='photo'?'':'(اختياري)'}</label><div class="phv">${f.photoData?`<img src="${f.photoData}" alt="">`:''}<label class="btn ghost sm" style="margin:0">${f.photoData?'غيّر الصورة':'اختار صورة'}<input type="file" accept="image/*" id="trfile" hidden></label>${f.photoData?'<button class="del" id="trphx" style="margin:0">شيلها</button>':''}</div></div>
     <div id="triv" ${f.type==='invite'?'':'hidden'}><label>الخروجة إيه؟</label><input data-v="what" value="${esc(f.invite.what)}" placeholder="عشا / سينما / سفرية"><label>فين؟</label><input data-v="where" value="${esc(f.invite.where)}" placeholder="المكان"><label>إمتى؟</label><input data-v="when" value="${esc(f.invite.when)}" placeholder="اليوم والساعة"><label>زرار الموافقة</label><input data-v="button" value="${esc(f.invite.button)}"></div>
     <label>التوقيع</label><input data-x="signature" value="${esc(f.signature)}"></div>
    <div class="tr-send"><button class="btn gold wide" id="trgo">ابعت الرحلة ✨</button></div>
    <button class="tr-swap" id="trsw">لا، أنا اللي هحل</button>
    <button class="tr-swap" id="trrs">رجّع الاقتراحات</button></div>`;
   const el=ctx.el,stEl=el.querySelector('#trst');
   const status=k=>{const sm=el.querySelector(`details[data-k="${k}"] .s`),ok=stageOk(d.stages[k]);if(sm){sm.className='s '+(ok?'ok':'no');sm.textContent=ok?'جاهز':'ناقص'}};
   stEl.addEventListener('input',e=>{const t=e.target,dt=t.closest('details');if(!dt||!t.dataset.f)return;const k=+dt.dataset.k;d.stages[k][t.dataset.f]=t.value;t.classList.remove('bad');if(t.dataset.f==='title')dt.querySelector('.tl').textContent=t.value||'لغز '+(k+1);status(k);saveDraft()});
   stEl.addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b)return;const k=+b.dataset.del;modal('<h3 class="center" style="font-size:24px">تحذف اللغز ده؟</h3>',[{t:'احذف',f:()=>{d.stages.splice(k,1);saveDraft();keepScroll(()=>renderSetup(ctx.state))}},{t:'لا',c:'ghost'}])});
   el.querySelectorAll('[data-i]').forEach(i=>i.oninput=()=>{d.intro[i.dataset.i]=i.value;saveDraft()});
   el.querySelectorAll('[data-x]').forEach(i=>i.oninput=()=>{f[i.dataset.x]=i.value;i.classList.remove('bad');saveDraft()});
   el.querySelectorAll('[data-v]').forEach(i=>i.oninput=()=>{f.invite[i.dataset.v]=i.value;i.classList.remove('bad');saveDraft()});
   el.querySelector('#trtp').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;sfx.tap();f.type=b.dataset.t;saveDraft();keepScroll(()=>renderSetup(ctx.state))};
   const add=el.querySelector('#tradd');if(add)add.onclick=()=>{sfx.pop();d.stages.push({title:'لغز '+(d.stages.length+1),todo:'',riddle:'',answer:'',accept:'',hint:'',success:'صح ❤️',image:null});saveDraft();keepScroll(()=>renderSetup(ctx.state));const l=el.querySelectorAll('#trst details'),last=l[l.length-1];last.open=true;last.scrollIntoView({behavior:'smooth',block:'center'})};
   const sg=el.querySelector('#trsug');if(sg)sg.onclick=()=>{const used=new Set(d.stages.map(x=>x.sid)),L=SUG.filter(x=>!used.has(x.id));if(!L.length)return toast('استخدمت كل الاقتراحات');
    modal(`<h3 class="mt">اختار لغز</h3><div class="stack">${L.map(x=>`<button class="opt" data-sg="${esc(x.id)}"><b>${esc(A(x.title))}</b><small class="mute" style="margin-inline-start:auto">${esc(A(x.ask_author||''))}</small></button>`).join('')}</div>`,[{t:'إلغاء',c:'ghost'}]);
    document.querySelectorAll('#modal [data-sg]').forEach(b=>b.onclick=()=>{const x=SUG.find(y=>y.id===b.dataset.sg);ctx.ui.closeModal();sfx.pop();d.stages.push(fromSug(x));saveDraft();keepScroll(()=>renderSetup(ctx.state));const l=el.querySelectorAll('#trst details'),last=l[l.length-1];if(last){last.open=true;last.scrollIntoView({behavior:'smooth',block:'center'})}})};
   const fi=el.querySelector('#trfile');if(fi)fi.onchange=async()=>{const file=fi.files[0];if(!file)return;try{f.photoData=await shrink(file,640);saveDraft();sfx.good();keepScroll(()=>renderSetup(ctx.state))}catch(e){toast('مش قادر أفتح الصورة دي')}};
   const px=el.querySelector('#trphx');if(px)px.onclick=()=>{f.photoData=null;saveDraft();keepScroll(()=>renderSetup(ctx.state))};
   el.querySelector('#trsw').onclick=()=>{sfx.tap();view='';ctx.set({maker:ot})};
   el.querySelector('#trrs').onclick=()=>modal('<h3 class="center" style="font-size:24px">ترجّع الاقتراحات؟</h3><p class="center mute">اللي كتبته هيتمسح.</p>',[{t:'رجّعها',f:()=>{draft=fromContent();saveDraft();renderSetup(ctx.state)}},{t:'لا',c:'ghost'}]);
   el.querySelector('#trgo').onclick=send;
  }
  function keepScroll(fn){const sc=ctx.el.closest('.screen'),y=sc?sc.scrollTop:0,open=[...ctx.el.querySelectorAll('details')].map(x=>x.open);fn();ctx.el.querySelectorAll('details').forEach((x,k)=>{if(open[k])x.open=true});if(sc)sc.scrollTop=y}

  async function send(){
   const d=draft,f=d.final,el=ctx.el;let bad=null;
   d.stages.forEach((st,k)=>{if(stageOk(st))return;const dt=el.querySelector(`details[data-k="${k}"]`);dt.open=true;
    if(!st.riddle.trim())dt.querySelector('[data-f="riddle"]').classList.add('bad');if(!key(st.answer))dt.querySelector('[data-f="answer"]').classList.add('bad');bad=bad||dt});
   if(!f.message.trim()){const i=el.querySelector('[data-x="message"]');i.classList.add('bad');bad=bad||i}
   if(f.type==='invite'&&!f.invite.what.trim()){const i=el.querySelector('[data-v="what"]');i.classList.add('bad');bad=bad||i}
   if(f.type==='photo'&&!f.photoData&&!f.photo)bad=bad||el.querySelector('#trph');
   if(bad){sfx.bad();bad.scrollIntoView({behavior:'smooth',block:'center'});bad.classList.add('shake');setTimeout(()=>bad.classList.remove('shake'),500);toast('في حاجات لسه ناقصة (معلّمة بالأحمر)');return}
   const b=el.querySelector('#trgo');b.disabled=true;b.textContent='بنبعت…';
   let photoId=null;if(f.type!=='message'&&f.photoData)photoId=await ctx.assets.put(f.photoData);
   const hunt={intro:{title:d.intro.title||'رحلة الكنز',text:d.intro.text||''},
    stages:d.stages.map(st=>({title:st.title||'',riddle:st.riddle,hint:st.hint||'',success:st.success||'صح ❤️',image:st.image||null,h:hashes(st.answer,String(st.accept||'').split(/[،,]/))})),
    final:{type:f.type,title:f.title||'الكنز ❤️',message:f.message,photo:f.type==='message'||photoId?null:(f.photo||null),photoId,invite:f.type==='invite'?f.invite:null,signature:f.signature||''}};
   LS.set(AK,d.stages.map(st=>st.answer));
   sfx.win();confetti(80);
   lastDone=lastPin=null;shownOk=-1;openedAnim=yesShown=false;
   ctx.reset({maker:me,phase:'intro',hunt});
  }

  /* ----- intro ----- */
  function renderIntro(s,h,mk){
   lastDone=lastPin=null;
   const sv=solverSeat(s),on=ctx.online(sv);
   ctx.el.innerHTML=`${mapHTML(h.stages.length,-1,0,true)}<div class="card center pop" style="animation-delay:.5s"><h3 style="font-size:32px;color:var(--gold);margin-bottom:8px">${esc(h.intro.title)}</h3><p style="font-size:18px;margin:0 0 6px;white-space:pre-line">${esc(h.intro.text)}</p><p class="mute" style="font-size:14px;margin:0 0 16px">${h.stages.length} ألغاز قبل الكنز</p>
    ${mk?`<span class="chip"><span class="dot ${on?'on':''}"></span> ${on?'مستني '+esc(ctx.name(sv))+' '+G('{يبدأ|تبدأ}',s):esc(ctx.name(sv))+' '+G('مش موجود{|ة} دلوقتي',s)}</span><button class="tr-swap" id="tred">عدّل الألغاز</button>`:`<button class="btn gold wide" id="trbg">يلا نبدأ 🗺️</button>`}</div>`;
   if(mk)$('#tred').onclick=()=>{sfx.tap();view='';ctx.set({phase:'setup'})};
   else $('#trbg').onclick=()=>{sfx.pop();if((ctx.state.phase)!=='intro')return;ctx.set({phase:'play',i:0,done:0,wrong:0,tries:[],hintFor:null,lastOk:null})};
  }

  /* ----- solver: play ----- */
  function renderSolve(s,h){
   const n=h.stages.length,i=Math.min(s.i||0,n-1),st=h.stages[i],done=s.done||0,solved=done>i,wrong=s.wrong||0;
   const prevIn=$('#trans'),val=prevIn?prevIn.value:'',foc=!!prevIn&&document.activeElement===prevIn;
   const showHint=st.hint&&(wrong>=2||s.hintFor===i);
   ctx.el.innerHTML=`${mapHTML(n,Math.max(i,done),done)}<div class="card tr-st ${solved?'':'rise'}" id="trcard">
    ${solved?`<div class="tr-ok">${OKMARK}<h3 class="disp">صح كده!</h3><p>${esc(st.success)}</p><button class="btn ${i+1<n?'':'gold'} wide" id="trnx">${i+1<n?'اللغز اللي بعده':G('افتح{|ي} الكنز 🗝️',s)}</button></div>`
    :`<div class="tt"><h3>${esc(st.title||'لغز '+(i+1))}</h3><span class="chip">${i+1} من ${n}</span></div>
     ${st.image?`<img class="tr-img" src="${esc(st.image)}" alt="" onerror="this.remove()">`:''}
     <p class="tr-rd">${esc(st.riddle)}</p>
     <form class="tr-in" id="trf" autocomplete="off"><input id="trans" placeholder="الإجابة" enterkeyhint="done" autocapitalize="off"><button class="btn">${G('جرّب{|ي}',s)}</button></form>
     <div class="tr-msg" id="trmsg"></div><div class="tr-dots">${'<i></i>'.repeat(Math.min(wrong,8))}</div>
     ${showHint?`<div class="tr-hint">${ICO.bulb}<div><b style="color:var(--gold)">تلميح${s.hintFor===i&&wrong<2?' من '+esc(ctx.name(makerSeat(s))):''}:</b> ${esc(st.hint)}</div></div>`:''}`}
   </div>`;
   if(solved){
    lastWrong=0;
    if(shownOk!==i){shownOk=i;sfx.good();confetti(60);const r=$('#trcard').getBoundingClientRect();burst(16,r.left+r.width/2,r.top+70)}
    $('#trnx').onclick=()=>{sfx.tap();const c=ctx.state;if((c.i||0)!==i||(c.done||0)<=i)return;if(i+1<n)ctx.set({i:i+1,wrong:0,tries:[],lastOk:null});else ctx.set({phase:'final'})};
    return}
   const inp=$('#trans');inp.value=val;if(foc)inp.focus();
   if(wrong>lastWrong){$('#trf').classList.add('shake');$('#trmsg').textContent=G(WRONG[(wrong-1)%WRONG.length],s);if(wrong===2&&st.hint)setTimeout(sfx.ping,300)}
   lastWrong=wrong;
   inp.oninput=()=>{const t=Date.now();if(t-tyT>1200){tyT=t;ctx.emit('ty',1)}};
   $('#trf').onsubmit=e=>{e.preventDefault();const v=inp.value.trim();if(!v)return;const c=ctx.state;if((c.i||0)!==i||(c.done||0)>i)return;
    if(st.h.includes(hash(key(v)))){inp.blur();ctx.set({done:i+1,lastOk:v.slice(0,40)})}
    else{sfx.bad();inp.value='';const f=$('#trf');if(f){f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake')}ctx.set({wrong:(c.wrong||0)+1,tries:(c.tries||[]).concat(v.slice(0,40)).slice(-12)})}};
  }

  /* ----- maker: live watch ----- */
  function renderWatch(s,h){
   const n=h.stages.length,i=Math.min(s.i||0,n-1),st=h.stages[i],done=s.done||0,solved=done>i,wrong=s.wrong||0,sv=solverSeat(s),on=ctx.online(sv);
   const ans=(LS.get(AK,[])||[])[i],hinted=wrong>=2||s.hintFor===i,nt=(s.tries||[]).length;
   ctx.el.innerHTML=`${mapHTML(n,Math.max(i,done),done)}<div class="card tr-st">
    <div class="tt"><h3>${esc(st.title||'لغز '+(i+1))}</h3><span class="chip">${i+1} من ${n}</span></div>
    <p class="tr-rd" style="font-size:17px;opacity:.85">${esc(st.riddle)}</p>
    ${ans?`<div class="tr-ans">${ICO.eye}<span>الإجابة (إنت بس اللي شايفها):</span><b>${esc(ans)}</b></div>`:''}
    ${solved?`<div class="tr-ok">${OKMARK}<h3 class="disp">${esc(ctx.name(sv))} ${G('حلّ{ها|تها}',s)}!</h3><p class="mute">${s.lastOk?G('كتب{|ت}',s)+': '+esc(s.lastOk)+' · ':''}${nt?'بعد '+nt+' '+(nt>1?'محاولات':'محاولة'):'من أول مرة 🔥'}</p></div>`
    :`<div class="tr-live"><span class="dot ${on?'on':''}"></span> ${esc(ctx.name(sv))} ${on?G('{بيفكر|بتفكر}',s):G('مش موجود{|ة}',s)} <span class="tr-ty" id="trtyp"><i></i><i></i><i></i></span></div>
     <div class="tr-tries">${(s.tries||[]).map(t=>`<span class="chip">${esc(t)}</span>`).join('')}</div>
     ${st.hint?`<button class="btn ghost sm wide" id="trhn" style="margin-top:14px" ${hinted?'disabled':''}>${hinted?'التلميح ظهر':'ابعت التلميح 💡'}</button>`:''}`}
   </div><button class="tr-swap" id="trab">ابدأ الرحلة من الأول</button>`;
   if(solved&&shownOk!==i){shownOk=i;sfx.good();confetti(50)}
   if(!solved&&wrong>lastWrong)sfx.tick();lastWrong=solved?0:wrong;
   const hb=$('#trhn');if(hb)hb.onclick=()=>{sfx.pop();ctx.set({hintFor:i})};
   $('#trab').onclick=()=>modal('<h3 class="center" style="font-size:24px">تبدأ من الأول؟</h3>',[{t:'نفس الألغاز',f:()=>{lastDone=lastPin=null;shownOk=-1;ctx.set({phase:'intro',i:0,done:0,wrong:0,tries:[],hintFor:null,opened:null,reply:null,lastOk:null})}},{t:'عدّل الألغاز',c:'gold',f:()=>{view='';ctx.set({phase:'setup'})}},{t:'لا',c:'ghost'}]);
  }

  /* ----- final: chest + surprise ----- */
  function renderFinal(s,h,mk){
   const sv=solverSeat(s),n=h.stages.length;
   ctx.el.innerHTML=`${mapHTML(n,n,n)}
    <h3 class="center pop" style="font-size:32px;color:var(--gold)" id="trft">${s.opened?esc(h.final.title):mk?esc(ctx.name(sv))+' '+G('وصل{|ت}',s)+' للكنز!':G('وصلت{|ي} للكنز!',s)}</h3>
    <p class="center mute" id="trfs" style="margin:4px 0 0">${s.opened?'':mk?'مستني '+G('{يفتح|تفتح}',s)+' الصندوق…':G('اضغط{|ي} على الصندوق',s)}</p>
    <div class="tr-chest ${s.opened?'open':'shut'}" id="trch"><div class="rays"></div>${CHEST()}</div><div id="trfin"></div>`;
   $('#trch').onclick=()=>{if(mk||ctx.state.opened)return;sfx.tap();ctx.set({opened:true})};
   if(s.opened){openedAnim=true;showFin(h,mk,false)}
  }
  function updateFinal(s,h,mk){
   const ch=$('#trch');if(!ch){view='';return render(s)}
   if(s.opened)ctx.done({id:'treasure.'+ctx.hash(h),title:'وصلنا للكنز!',note:(h.final&&h.final.title)||'',delay:5000});
   if(s.opened&&!openedAnim){openedAnim=true;ch.classList.remove('shut');sfx.flip();
    setTimeout(()=>{ch.classList.add('open');sfx.win();const r=ch.getBoundingClientRect();burst(30,r.left+r.width/2,r.top+r.height*.45,'coin');confetti(140)},250);
    $('#trft').textContent=h.final.title;$('#trfs').textContent='';setTimeout(()=>showFin(h,mk,true),1300);return}
   if(s.opened)updReply(s,h,mk);
  }
  async function showFin(h,mk,anim){
   const f=h.final,iv=f.invite,box=$('#trfin');if(!box||box.innerHTML)return;
   box.innerHTML=`<div class="card tr-fin pop"><div id="trimg"></div><div class="tr-letter" id="trlt"></div><div class="tr-sig" id="trsg" style="opacity:0;transition:opacity .8s">${f.signature?'— '+esc(f.signature):''}</div>
    ${iv?`<div class="tr-inv" id="triv" style="opacity:0;transform:translateY(20px);transition:opacity .7s,transform .7s var(--ease)"><span class="tk">دعوة لـ${esc(ctx.name(solverSeat(ctx.state)))}</span><div class="w">${esc(iv.what)}</div>${iv.where?`<div class="r">${ICO.pin}${esc(iv.where)}</div>`:''}${iv.when?`<div class="r">${ICO.clock}${esc(iv.when)}</div>`:''}<div class="bt" id="trbt"></div></div>`:''}</div>
    <div class="row" style="justify-content:center;margin-top:14px">${mk?'<button class="btn ghost sm" id="trnew">رحلة جديدة</button>':`<button class="btn sm" id="trmine">دورك! ${ctx.g('{جهّز|جهّزي}',me)} رحلة لـ${esc(ctx.name(ot))}</button>`}<button class="btn ghost sm" id="trmn">القائمة</button></div>`;
   $('#trmn').onclick=()=>ctx.exit();
   const mi=$('#trmine');if(mi)mi.onclick=()=>{sfx.pop();view='';openedAnim=yesShown=false;shownOk=-1;lastDone=lastPin=null;ctx.reset({maker:me,phase:'setup'})};
   const nw=$('#trnew');if(nw)nw.onclick=()=>modal('<h3 class="center" style="font-size:24px">تجهّز رحلة جديدة؟</h3><p class="center mute">ألغازك القديمة هتفضل محفوظة تعدّل عليها.</p>',[{t:'يلا',f:()=>{view='';openedAnim=yesShown=false;shownOk=-1;lastDone=lastPin=null;ctx.reset({maker:me,phase:'setup'})}},{t:'لا',c:'ghost'}]);
   const lt=$('#trlt'),txt=f.message||'';
   const tail=()=>{const sg=$('#trsg');if(sg)sg.style.opacity=1;const v=$('#triv');if(v){v.style.opacity=1;v.style.transform='none'}updReply(ctx.state,h,mk)};
   (f.photoId?ctx.assets.get(f.photoId):Promise.resolve(f.photo)).then(src=>{const im=$('#trimg');if(src&&im)im.innerHTML=`<img class="ph" src="${esc(src)}" alt="" onerror="this.remove()">`});
   if(!anim||ctx.ui.RM){lt.textContent=txt;tail();return}
   const chars=[...txt];let k=0;lt.innerHTML='<span></span><i class="cur"></i>';const sp=lt.firstChild;
   const step=()=>{if(!lt.isConnected)return;k=Math.min(chars.length,k+(chars.length>220?3:2));sp.textContent=chars.slice(0,k).join('');if(k%8<2)sfx.tick();if(k<chars.length)setTimeout(step,40);else{lt.textContent=txt;setTimeout(tail,350)}};
   lt.onclick=()=>{k=chars.length-1};step();
  }
  function updReply(s,h,mk){
   const bt=$('#trbt'),iv=h.final.invite;if(!bt||!iv)return;const sv=solverSeat(s);
   if(s.reply==='yes'){if(!bt.querySelector('.tr-yes')){bt.innerHTML=`<div class="tr-yes">${mk?esc(ctx.name(sv))+' '+G('وافق{|ت}',s)+' ❤️':'اتفقنا ❤️'}</div>`;if(!yesShown){yesShown=true;sfx.win();confetti(200);const r=bt.getBoundingClientRect();burst(24,r.left+r.width/2,r.top)}}return}
   if(mk){if(!bt.querySelector('.chip'))bt.innerHTML=`<span class="chip" style="display:flex;align-items:center;gap:8px"><span class="tr-ty on"><i></i><i></i><i></i></span> مستني الرد…</span>`;return}
   if(bt.querySelector('#tryes'))return;
   bt.innerHTML=`<button class="btn gold" id="tryes">${esc(iv.button||'موافقة 😍')}</button><button class="btn ghost tr-no" id="trno">لأ</button>`;
   $('#tryes').onclick=()=>ctx.set({reply:'yes'});
   const no=$('#trno');let hop=0;
   const run=e=>{e.preventDefault();if(no.disabled)return;hop++;sfx.pop();const x=(Math.random()*2-1)*110,y=-(24+Math.random()*60);no.style.transform=`translate(${x}px,${y}px) scale(${Math.max(.5,1-hop*.12)})`;if(hop===3)no.textContent=G('متأكد{|ة}؟',s);if(hop>=5){no.textContent='😅';no.disabled=true;toast('مفيش "لأ" هنا')}};
   no.addEventListener('pointerdown',run);no.onclick=e=>e.preventDefault();
  }

  ctx.watch(s=>render(s));
  ctx.on('ty',(d,m)=>{if(m.mine)return;const t=$('#trtyp');if(!t)return;t.classList.add('on');clearTimeout(tyHide);tyHide=setTimeout(()=>{const x=$('#trtyp');if(x)x.classList.remove('on')},2600)});
  ctx.onPresence(()=>{const s=ctx.state,ph=s.phase||'setup';if(ph==='play'||ph==='intro'||(ph==='setup'&&!iAmMaker(s)))render(s)});
 },
 unmount(){document.querySelectorAll('.tr-fly').forEach(e=>e.remove())}
});
