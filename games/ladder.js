/* games/ladder.js — "سلم الحب": a 63-square board (7×9) with one shared die.
   Hearts (ladders) take you up. Broken hearts (snakes) take you down AND give a «حكم»: the other
   player picks one of 3 judgments for you. Card squares hold a question, a challenge or something
   romantic. ⭐ squares give another roll. Tokens show each player's character/photo.
   Shared state (scope g.ladder):
     phase: 'intro'|'play'|'end'   turn: seat that rolls   pos: [p0, p1] (0 = start)
     roll: {n, by, v, from, to, end}   (n counts rolls; both phones animate each new n once)
     card: {n, id, k, t, by, opts?} | null    the card to do; with opts (a «حكم») t is null until the
           other player picks one of opts [{id,t}]; then the doer or the other player closes it
     used: [card ids]   win: seat
   Only the seat whose turn it is writes a roll; closing a card is guarded by card.n. */
(function(){
const COLS=7,ROWS=9,END=COLS*ROWS,CW=100/COLS,VH=ROWS*CW;
const LADDERS={4:18,9:23,20:34,28:45,37:51,43:57};
const SNAKES={16:6,26:12,33:19,41:24,49:35,55:39,61:47};
const CARDS=[3,7,11,14,17,22,25,30,32,36,39,44,47,50,53,58];
const STARS=[13,40];
const cpos=c=>{const r=Math.floor((c-1)/COLS),k=(c-1)%COLS,col=r%2?k:COLS-1-k;return{x:col*CW+CW/2,y:(ROWS-1-r)*CW+CW/2}};
Game.register({
 id:'ladder',soloTurn:'turn',order:8,title:'سلم الحب',desc:'لوحة كبيرة فيها أسئلة وتحديات وأحكام',isNew:true,
 colors:['#2f9e44','#1864ab'],content:'ladder',
 icon:'<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 42V6M30 42V6M14 14h16M14 24h16M14 34h16"/><path d="M40 10c-3-3-7 0-4 3l4 4 4-4c3-3-1-6-4-3z" fill="#fff" stroke="none"/></svg>',
 css:`
.ld-b{position:relative;width:100%;aspect-ratio:7/9;border-radius:22px;overflow:hidden;background:linear-gradient(160deg,#173b2a,#0f2540);border:2px solid rgba(255,255,255,.15);box-shadow:inset 0 0 40px rgba(0,0,0,.4)}
.ld-g{position:absolute;inset:0;direction:ltr;display:grid;grid-template-columns:repeat(7,1fr);grid-template-rows:repeat(9,1fr)}
.ld-c{position:relative;border:1px solid rgba(255,255,255,.05);display:grid;place-items:center;font:12px Lalezar,sans-serif;color:rgba(255,255,255,.4)}
.ld-c:nth-child(odd){background:rgba(255,255,255,.035)}
.ld-c .n{position:absolute;top:1px;inset-inline-start:4px;font-size:10px}
.ld-c .k{font-size:17px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))}
.ld-c.crd{background:radial-gradient(circle,rgba(255,200,87,.22),transparent 70%)}
.ld-c.star{background:radial-gradient(circle,rgba(130,200,255,.22),transparent 70%)}
.ld-c.fin{background:radial-gradient(circle,rgba(255,77,109,.45),transparent 75%)}
.ld-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.ld-t{position:absolute;width:10%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);display:grid;place-items:center;font:14px Lalezar,sans-serif;color:#2a0d1a;border:2.5px solid #fff;background-size:cover!important;background-position:center!important;box-shadow:0 6px 14px rgba(0,0,0,.5);transition:left .2s ease,top .2s ease;z-index:2}
.ld-t.slide{transition:left .8s cubic-bezier(.5,0,.3,1),top .8s cubic-bezier(.5,0,.3,1)}
.ld-t.hop{animation:ldhop .2s ease}
@keyframes ldhop{50%{transform:translate(-50%,-75%)}}
.ld-bar{display:flex;align-items:center;gap:12px;margin-top:12px}
.ld-turn{flex:1;font-weight:800}
.ld-die{width:72px;height:72px;flex:none;border-radius:18px;background:#fff;color:#2a0d1a;display:grid;place-items:center;font:40px Lalezar,sans-serif;box-shadow:0 10px 24px -8px rgba(0,0,0,.6),inset 0 -4px 0 rgba(0,0,0,.12);transition:transform .2s var(--ease)}
.ld-die:active{transform:scale(.9)}
.ld-die[disabled]{opacity:.5}
.ld-die.roll{animation:ldroll .6s ease}
@keyframes ldroll{0%{transform:rotate(0) scale(1)}50%{transform:rotate(200deg) scale(1.15)}100%{transform:rotate(360deg) scale(1)}}
.ld-card{margin-top:12px;border-radius:22px;padding:18px;text-align:center;color:#3a0d1c;background:linear-gradient(160deg,#fffaf0,#ffe9c7);border:3px solid var(--pc);animation:pop .5s var(--ease)}
.ld-card small{font-weight:800;color:#8a5a00}
.ld-card.h{background:linear-gradient(160deg,#fff0f3,#ffd6de)}
.ld-opts{display:grid;gap:8px;margin-top:8px}.ld-opts button{padding:12px;border-radius:14px;border:2px solid #e9a7ad;background:#fff;color:#3a0d1c;font:700 15px/1.5 Tajawal,sans-serif;cursor:pointer;text-align:center}
.ld-wait{font-size:15px;color:#7a4a55;margin:6px 0 0}
.ld-prog{display:flex;justify-content:space-between;font-size:13px;color:var(--mute);margin-top:6px}
.ld-card p{font-size:19px;font-weight:800;margin:6px 0 12px;line-height:1.6}`,
 mount(ctx){
  const {esc,heart,sfx,confetti}=ctx.ui;
  const C0=[{id:'x1',k:'r',t:'قول حاجة بتحبها في اللي قدامك'},{id:'x2',k:'q',t:'احكي أحلى ذكرى لينا'}];
  const CS=(ctx.content&&ctx.content.cards&&ctx.content.cards.length)?ctx.content.cards:C0;
  const KN={q:'سؤال',c:'تحدي',r:'رومانسي',h:'حكم'};
  const HS=CS.filter(x=>x.k==='h'),QS=CS.filter(x=>x.k!=='h').length?CS.filter(x=>x.k!=='h'):CS;
  const me=ctx.me,nm=i=>esc(ctx.name(i));
  let shownN=null,anim=false,endShown=false,cardShown=-1;
  const $=q=>ctx.el.querySelector(q);

  function boardHtml(){let cells='';for(let row=ROWS-1;row>=0;row--)for(let col=0;col<COLS;col++){
    const c=row*COLS+(row%2?col:COLS-1-col)+1;const k=LADDERS[c]?'💗':SNAKES[c]?'💔':CARDS.includes(c)?'🃏':STARS.includes(c)?'⭐':c===END?'👑':'';
    cells+=`<div class="ld-c ${CARDS.includes(c)?'crd':''} ${STARS.includes(c)?'star':''} ${c===END?'fin':''}" style="grid-row:${ROWS-row};grid-column:${col+1}"><span class="n">${c.toLocaleString('ar-EG')}</span><span class="k">${k}</span></div>`}
   const line=(a,b,kind)=>{const p=cpos(a),q=cpos(b);if(kind==='l'){const dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy),nx=-dy/L*2.2,ny=dx/L*2.2;let r='';for(let t=.12;t<1;t+=.16)r+=`<line x1="${p.x+dx*t+nx}" y1="${p.y+dy*t+ny}" x2="${p.x+dx*t-nx}" y2="${p.y+dy*t-ny}"/>`;
     return`<g stroke="#ffc857" stroke-width="1.1" stroke-linecap="round" opacity=".85"><line x1="${p.x+nx}" y1="${p.y+ny}" x2="${q.x+nx}" y2="${q.y+ny}"/><line x1="${p.x-nx}" y1="${p.y-ny}" x2="${q.x-nx}" y2="${q.y-ny}"/>${r}</g>`}
    const mx=(p.x+q.x)/2+8,my=(p.y+q.y)/2;return`<path d="M${p.x} ${p.y} Q${mx} ${my-10} ${(p.x+q.x)/2} ${my} T${q.x} ${q.y}" stroke="#ff6b8b" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8" stroke-dasharray="1 3.2"/>`};
   const svg=`<svg class="ld-svg" viewBox="0 0 100 ${VH}" preserveAspectRatio="none">${Object.entries(LADDERS).map(([a,b])=>line(+a,b,'l')).join('')}${Object.entries(SNAKES).map(([a,b])=>line(+a,b,'s')).join('')}</svg>`;
   return`<div class="ld-b"><div class="ld-g">${cells}</div>${svg}${[0,1].map(i=>`<div class="ld-t" id="ldt${i}" data-avs="${i}" style="background:${ctx.color(i)}">${esc(ctx.name(i).slice(0,1))}</div>`).join('')}</div>`}
  function place(i,c,cls){const t=$('#ldt'+i);if(!t)return;const p=c<=0?{x:i?92:80,y:VH-CW/2}:cpos(c);const off=i?2:-2;
   t.className='ld-t '+(cls||'')+(t.classList.contains('has-ph')?' has-ph':'');t.style.left=(p.x+(c>0?off:0))+'%';t.style.top=(p.y/VH*100+(c>0?off*.8:0))+'%';if(cls==='hop'){void t.offsetWidth}}
  /* animate a roll: hop square by square, then slide up a ladder / down a snake */
  function animate(r,done){anim=true;let c=r.from;const target=Math.min(END,r.from+r.v);const step=()=>{if(c<target){c++;place(r.by,c,'hop');sfx.tick();setTimeout(step,230)}
    else if(r.end!==target){setTimeout(()=>{place(r.by,r.end,'slide');r.end>target?(sfx.good(),ctx.ui.say(`${ctx.name(r.by)} ${ctx.g('{طلع|طلعت}',r.by)} على قلب 💗`)):(sfx.bad(),ctx.ui.say(`${ctx.name(r.by)} ${ctx.g('{نزل|نزلت}',r.by)} 💔 معلش`,'no'));setTimeout(fin,850)},250)}else fin()};
   const fin=()=>{anim=false;done()};const d=$('#ldd');if(d){d.classList.remove('roll');void d.offsetWidth;d.classList.add('roll')}sfx.pop();setTimeout(step,500)}

  function start(){sfx.pop();endShown=false;ctx.reset({phase:'play',turn:0,pos:[0,0],roll:null,card:null,used:[]})}
  function roll(){const s=ctx.state;if(s.phase!=='play'||s.turn!==me||s.card||anim)return;const r0=s.roll;if(r0&&shownN!==r0.n)return;
   const v=1+Math.floor(Math.random()*6),pos=(s.pos||[0,0]).slice(),from=pos[me],to=Math.min(END,from+v),end=LADDERS[to]||SNAKES[to]||to;
   pos[me]=end;const n=((r0&&r0.n)||0)+1;const p={roll:{n,by:me,v,from,to,end},pos};
   const used=s.used||[],pick=(L,c)=>{let pool=L.filter(x=>!used.includes(x.id));if(pool.length<c)pool=L;return ctx.ui.shuffle(pool.slice()).slice(0,c)};
   if(end>=END){p.phase='end';p.win=me}
   else if(SNAKES[to]&&HS.length){const o=pick(HS,3);p.card={n,id:null,k:'h',t:null,by:me,opts:o.map(x=>({id:x.id,t:x.t}))};p.used=used.concat(o.map(x=>x.id)).slice(-150)}
   else if(CARDS.includes(end)){const k=pick(QS,1)[0];p.card={n,id:k.id,k:k.k,t:k.t,by:me};p.used=used.concat(k.id).slice(-150)}
   else if(STARS.includes(end)){p.turn=me;setTimeout(()=>ctx.ui.say(`⭐ ${ctx.name(me)} ${ctx.g('{هيرمي|هترمي}',me)} تاني`),1400)}
   else p.turn=1-me;
   ctx.set(p)}
  function closeCard(){const s=ctx.state;if(!s.card)return;sfx.good();ctx.set({card:null,turn:1-s.card.by})}

  function render(s){const el=ctx.el;
   if(!s.phase||s.phase==='intro'){shownN=null;el.innerHTML=`<div class="card center pop"><h3 style="font-size:28px;margin-bottom:6px">إزاي نلعب؟</h3><p class="mute" style="margin:0 0 16px">كل واحد في دوره يرمي الزهر. 💗 بتطلّعك لفوق، 💔 بتنزّلك وعليك حكم يختاره التاني، و🃏 فيها سؤال أو تحدي لازم تعمله، و⭐ بتخليك ترمي تاني. اللي يوصل للتاج 👑 الأول يكسب. (${END.toLocaleString('ar-EG')} خانة)</p><button class="btn" id="lds">يلا نلعب</button></div>`;
    el.querySelector('#lds').onclick=start;return}
   if(!$('.ld-b')){el.innerHTML=`${boardHtml()}<div class="ld-bar"><div class="ld-turn" id="ldtn"></div><button class="ld-die" id="ldd" aria-label="ارمي الزهر">🎲</button></div><div id="ldcard"></div><div id="ldend"></div>`;
    $('#ldd').onclick=roll;const p=s.pos||[0,0];place(0,p[0]);place(1,p[1]);shownN=s.roll?s.roll.n:0}
   const r=s.roll;
   if(r&&r.n!==shownN&&!anim){shownN=r.n;const other=1-r.by;place(other,(s.pos||[0,0])[other]);$('#ldd').textContent=r.v.toLocaleString('ar-EG');animate(r,()=>after(ctx.state));}
   else if(!anim)after(s)}
  function after(s){const pos=s.pos||[0,0];if(!anim){place(0,pos[0]);place(1,pos[1])}
   const t=$('#ldtn'),d=$('#ldd');if(!t)return;
   if(s.phase==='end'){t.innerHTML='';d.disabled=true;return renderEnd(s)}
   const my=s.turn===me&&!s.card;d.disabled=!my;
   t.innerHTML=s.card?(s.card.t?`${nm(s.card.by)} ${ctx.g('{عليه|عليها}',s.card.by)} كارت`:`${nm(1-s.card.by)} ${ctx.g('{بيختار|بتختار}',1-s.card.by)} الحكم`):my?`دورك! ارمي الزهر`:`دور ${nm(s.turn)}...`;
   const cw=$('#ldcard');
   if(s.card){const c=s.card,key=c.n+(c.t?'t':'o');if(cardShown!==key){cardShown=key;sfx.flip();const mine=c.by===me;
     if(!c.t&&c.opts){cw.innerHTML=`<div class="ld-card h" style="--pc:${ctx.color(c.by)}"><small>💔 ${nm(c.by)} ${ctx.g('{نزل|نزلت}',c.by)}، وعليه حكم</small>${mine?`<p>${nm(1-me)} ${ctx.g('{بيختار|بتختار}',1-me)} حكمك دلوقتي... 😈</p>`:`<p>${ctx.g('اختار{|ي}',me)} حكم ل${nm(c.by)}</p><div class="ld-opts">${c.opts.map((o,i)=>`<button type="button" data-o="${i}">${esc(ctx.g(o.t,c.by))}</button>`).join('')}</div>`}</div>`;
      cw.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{const cur=ctx.state;if(!cur.card||cur.card.n!==c.n||cur.card.t)return;const o=c.opts[+b.dataset.o];sfx.pop();ctx.set({card:Object.assign({},cur.card,{id:o.id,t:o.t,opts:null})})})}
     else{cw.innerHTML=`<div class="ld-card ${c.k==='h'?'h':''}" style="--pc:${ctx.color(c.by)}"><small>${KN[c.k]||'كارت'} · ${nm(c.by)}</small><p>${esc(ctx.g(c.t,c.by))}</p><button class="btn sm" id="ldok">${mine?ctx.g('{عملته|عملته} ✓',me):`${nm(c.by)} ${ctx.g('{عمله|عملته}',c.by)} ✓`}</button></div>`;
      $('#ldok').onclick=()=>{const cur=ctx.state;if(!cur.card||cur.card.n!==c.n)return;closeCard()}}}}
   else{cw.innerHTML='';cardShown=-1}}
  function renderEnd(s){const w=s.win;if($('#ldend').innerHTML)return;
   $('#ldend').innerHTML=`<div class="card center pop" style="margin-top:12px"><div class="crown beat">${heart(ctx.color(w))}</div><h3 style="font-size:30px;margin-top:6px">${nm(w)} ${ctx.g('{وصل|وصلت}',w)} للتاج 👑</h3>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="lda">نلعب تاني</button><button class="btn ghost" id="ldx">القائمة</button></div></div>`;
   $('#lda').onclick=()=>{sfx.tap();ctx.reset({phase:'intro'})};$('#ldx').onclick=()=>ctx.exit();
   if(!endShown){endShown=true;sfx.win();confetti(180)}
   ctx.done({id:'ladder.'+ctx.hash([s.roll&&s.roll.n,s.used,s.win]),w,sc:s.pos})}

  ctx.watch(s=>render(s));
 }
});
})();
