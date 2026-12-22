// Star Time card. Part of the Star Time integration (MIT). Font: Comic Relief, SIL Open Font License (OFL.txt).
// Talks to Home Assistant only through Star Time's own commands (star_time/*): no scripts, no MQTT.
// Ported from the working page's card v1.1.0. Layout is unchanged here; new layouts come in a later step.
(() => {
if (customElements.get('star-time-card')) return;
if(!document.getElementById('star-time-font')){const f=n=>new URL(`comic-relief-700-${n}.woff2`,import.meta.url).href,st=document.createElement('style');st.id='star-time-font';
 st.textContent=`@font-face{font-family:'Comic Relief';font-style:normal;font-weight:700;font-display:swap;src:url(${f('latin')}) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:'Comic Relief';font-style:normal;font-weight:700;font-display:swap;src:url(${f('latin-ext')}) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}`;document.head.append(st);}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HM=t=>{const [h,m]=String(t||'0:0').split(':');return (+h||0)*60+(+m||0);},QUIET=(a,b)=>{const x=new Date(),n=x.getHours()*60+x.getMinutes(),s=HM(a),e=HM(b);return s===e?false:s<e?n>=s&&n<e:n>=s||n<e;};
const HOLD=700, DAY=d=>{const x=new Date(d);return x.getFullYear()+'-'+x.getMonth()+'-'+x.getDate();};
const TILE=[['#e8447f','#a9225a'],['#1f84d6','#125a96'],['#2f9e44','#1d6b2d'],['#8a4fe0','#5d2da6'],['#d9600a','#963f02'],['#0f8f7e','#076055']];
const BALL=['#ff5d8f','#3fa9f5','#ffc928','#8f6bff','#35c66b','#ff8a3d','#19c5c0','#f06ee0','#5c7cfa'];
const EMO='💖 🌟 ⭐ 😊 😴 🩲 🚽 🪥 🛁 🛏️ 👕 👟 🎒 📚 ✏️ 🎨 🧩 🧸 🧹 🧺 🍽️ 🍎 🥦 💧 👂 🤝 🫶 💪 🦸 🤫 🧘 🏊 🚲 ⚽ 🎹 💃 🐶 🐱 🌈 🦄 🙏 👧 🐮 🚜 🍫 🍦 🍿 🍕 🍗 🍟 🧁 🛍️ 🎁 🎬 🌙 🚀 🎡 🏖️ 🦁 🎠 🎳 👑 💰 🎈'.split(' ');
// Picture guesser: first match wins, words match from their start.
const MATCH=[['🍦','ice.?cream|ice.?loll|mcflurry'],['🎬','cinema|film|movie'],['🏊','swim'],['🐮','farm|cow'],['🦁','zoo|safari'],['🏖️','beach|seaside'],['🎡','theme park|fair|day trip|day out'],['🎳','bowling'],['🛝','park|playground|slide|soft play|play ?cent'],['🎢','roller'],['⛺','camp|tent'],['✈️','plane|flight|holiday|airport'],['🚂','train'],['🚀','rocket|space|extreme'],['🍕','pizza'],['🍔','burger|mcdonald|happy meal'],['🍗','kfc|chicken|takeaway'],['🍟','chips|fries'],['🍿','popcorn'],['🧁','cake|bun|bak(e|ing)'],['🍩','donut|doughnut'],['🍪','biscuit|cookie'],['🥞','pancake'],['🍫','choc'],['🍬','sweet|haribo|pick.?n'],['🌙','late night|stay up|staying up'],['🪥','teeth|tooth|brush'],['💇','hair'],['🛁','bath|shower|wash'],['🧼','hands|soap'],['🚽','toilet|potty|\\bwee|\\bpoo'],['🩲','knicker|pants|dry'],['😴','sle(ep|pt)|nap|through the night'],['🛏️','bed'],['👕','dress|clothes|uniform|pyjama|\\bpj'],['👟','shoe|trainers|coat'],['📖','read|book|story'],['✏️','homework|writ|spelling|school ?work'],['🔢','maths|number|times table|count'],['🎒','school|jobs|ready|respons'],['🧺','laundry|washing'],['🧸','tidy|tidied|toy|teddy'],['🧹','clean|sweep|hoover|chore'],['🍽️','eat|dinner|tea\\b|lunch|breakfast|plate|table'],['🥦','veg|broccoli|greens'],['🍎','fruit|apple|healthy'],['💧','drink|water'],['👂','listen|ear\\b|told'],['🙏','p.?s (&|and) t|please|thank|manners|polite'],['🤝','help|shar(e|ing)|team'],['💖','kind|gentle|caring'],['🦸','brave|hero'],['🧘','calm|quiet|patien|feelings'],['💪','try|tried|strong|best|hard work'],['🌟','brilliant|behav|amazing|super'],['👧','good girl'],['🐶','dog|puppy'],['🐱','cat\\b|kitten'],['🐴','horse|pony|riding'],['💃','danc|ballet'],['🤸','gym|cartwheel'],['⚽','football|sport'],['🚲','bike|cycl|scooter'],['🎹','piano|music|practi'],['🎤','sing|song'],['🎨','paint|draw|art\\b|craft|colour'],['🧩','puzzle|jigsaw|game'],['📱','tablet|ipad|phone|screen'],['📺','tv\\b|telly|television'],['🎈','balloon|party|birthday'],['🛍️','shop|£\\d'],['💰','money|pound|pocket'],['🌳','outside|garden|walk'],['🎁','present|gift|prize|surprise'],['🍬','treat'],['💖','love|nice']].map(([e,p])=>[e,new RegExp('(^|[^a-z0-9£])('+p+')','i')]);
const guess=t=>(MATCH.find(m=>m[1].test(t||'')&&canShow(m[0]))||[])[0];
const firstEmoji=t=>{const g=window.Intl?.Segmenter?[...new Intl.Segmenter().segment(t)].map(x=>x.segment):[...t];return g.find(x=>/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x));};
const QUICK=[['🤝','Helping out'],['🦸','Being brave'],['😊','Good manners'],['🍽️','Eating well'],['🎨','Lovely work'],['💗','Being kind']];
// Can this screen draw an emoji? Old tablets show newer ones as empty boxes, or split joined ones in two.
const SHOW={};const canShow=e=>{if(!e)return false;if(e in SHOW)return SHOW[e];let ok=true;try{const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');x.font='30px sans-serif';x.textBaseline='top';
 const pic=t=>{x.clearRect(0,0,40,40);x.fillText(t,0,0);return x.getImageData(0,0,40,40).data.join();},wid=t=>x.measureText(t).width;
 ok=pic(e)!==pic('\u{10FFFF}')&&wid(e)<=wid('😀')*1.6;}catch(err){ok=true;}return SHOW[e]=ok;};
const em=e=>canShow(e)?e:'⭐';
const THEME={
 purple:{body:'#b58bff',edge:'#8a56ea',cheek:'#ff8fc4',name:'#6b2fd0',bow:'#ff5d9e',bowE:'#d42f76',party:'#6b2fd0'},
 yellow:{body:'#ffd23f',edge:'#f2a900',cheek:'#ff9d7a',name:'#c25700',bow:'#ff6b57',bowE:'#c9362a',party:'#ef6a1a'},
 pink:{body:'#ff9ccf',edge:'#ee5fa6',cheek:'#ff5f8f',name:'#c2187a',bow:'#8a5cff',bowE:'#5b2fd0',party:'#d81b7a'},
 blue:{body:'#7cc4ff',edge:'#3d8fe6',cheek:'#ff9db5',name:'#1658b8',bow:'#ffc531',bowE:'#d99400',party:'#1e63c9'},
 green:{body:'#8de07a',edge:'#4fb33d',cheek:'#ff9d9d',name:'#24801a',bow:'#ff7a3d',bowE:'#d1541a',party:'#2b8f22'},
 orange:{body:'#ffae5c',edge:'#f07d1a',cheek:'#ff7f7f',name:'#b54700',bow:'#35b8a8',bowE:'#1d8579',party:'#e0611a'}};
// Bow, crown or nothing. Old charts without a choice: crown for yellow, bow for the rest, as on the original page.
const ACC=(t,a)=>['bow','crown','none'].includes(a)?a:(t==='yellow'?'crown':'bow');
const starPts=(R,r)=>{let p=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r:R;p.push((q*Math.cos(a)).toFixed(1)+','+(q*Math.sin(a)).toFixed(1));}return p.join(' ');};
const plural=n=>n===1?'1 star':n+' stars';
const rnd=seed=>{let x=Math.sin(seed*127.1+11.7)*43758.5453;return x-Math.floor(x);};

function buddy(t,a,x){const c=THEME[t]||THEME.purple;a=ACC(t,a);
 const hat=x?SANTA:a==='none'?'':a==='crown'
  ?`<g transform="translate(0,-86)"><path d="M-34 12 L-38 -26 L-16 -6 L0 -36 L16 -6 L38 -26 L34 12Z" fill="#ff8a3d" stroke="#d9600a" stroke-width="4" stroke-linejoin="round"/><circle cx="0" cy="-36" r="6" fill="#fff"/><circle cx="-38" cy="-26" r="6" fill="#fff"/><circle cx="38" cy="-26" r="6" fill="#fff"/></g>`
  :`<g transform="translate(26,-78) rotate(16)"><path d="M0 0 C-14 -26 -46 -24 -42 0 C-46 24 -14 24 0 0Z M0 0 C14 -26 46 -24 42 0 C46 24 14 24 0 0Z" fill="${c.bow}" stroke="${c.bowE}" stroke-width="4" stroke-linejoin="round"/><circle r="9" fill="${c.cheek}" stroke="${c.bowE}" stroke-width="4"/></g>`;
 return `<g class="bud"><g class="legs" stroke="${c.edge}" stroke-width="13" stroke-linecap="round"><path d="M-26 66 L-30 104"/><path d="M26 66 L30 104"/></g>
 <ellipse cx="-38" cy="108" rx="21" ry="12" fill="${c.bow}"/><ellipse cx="38" cy="108" rx="21" ry="12" fill="${c.bow}"/>
 <path class="armL" d="M-66 4 Q-96 14 -100 44" fill="none" stroke="${c.edge}" stroke-width="13" stroke-linecap="round"/>
 <path class="armR" d="M66 0 Q92 -14 92 -48" fill="none" stroke="${c.edge}" stroke-width="13" stroke-linecap="round"/>
 <polygon points="${starPts(84,52)}" fill="${c.edge}" stroke="${c.edge}" stroke-width="36" stroke-linejoin="round"/>
 <polygon points="${starPts(82,50)}" fill="${c.body}" stroke="${c.body}" stroke-width="26" stroke-linejoin="round"/>
 <g class="eyes"><ellipse cx="-22" cy="-8" rx="13" ry="17" fill="#2b1b4a"/><ellipse cx="22" cy="-8" rx="13" ry="17" fill="#2b1b4a"/><circle cx="-17" cy="-15" r="5.5" fill="#fff"/><circle cx="27" cy="-15" r="5.5" fill="#fff"/><circle cx="-26" cy="0" r="2.6" fill="#fff"/><circle cx="18" cy="0" r="2.6" fill="#fff"/></g>
 <ellipse cx="-44" cy="16" rx="12" ry="8" fill="${c.cheek}" opacity=".8"/><ellipse cx="44" cy="16" rx="12" ry="8" fill="${c.cheek}" opacity=".8"/>
 <path d="M-17 16 Q0 44 17 16Z" fill="#7a1f3d" stroke="#7a1f3d" stroke-width="5" stroke-linejoin="round"/><path d="M-8 28 Q0 36 8 28 Q0 23 -8 28Z" fill="#ff7d9c"/>${hat}</g>`;}

function balloon(x,y,r,col,txt,hx,hy,i){
 return `<g class="bl" style="animation-delay:${-(i*0.7)}s"><path d="M${x} ${y+r*1.2} Q${(x+hx)/2-10} ${(y+hy)/2+30} ${hx} ${hy}" fill="none" stroke="#fff" stroke-width="2.5" opacity=".9"/>
 <path d="M${x-7} ${y+r*1.32} L${x+7} ${y+r*1.32} L${x} ${y+r*1.1}Z" fill="${col}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*1.18}" fill="${col}"/>
 <ellipse cx="${x-r*.38}" cy="${y-r*.5}" rx="${r*.2}" ry="${r*.32}" fill="#fff" opacity=".55" transform="rotate(28 ${x-r*.38} ${y-r*.5})"/>
 <text x="${x}" y="${y+r*.34}" text-anchor="middle" font-size="${txt.startsWith('+')?r*.8:r*.95}" fill="#fff" class="bt">${esc(txt)}</text></g>`;}

function stage(k,x){
 const cap=Math.max(5,...k.rewards.map(r=>r.n)), W=206,H=296,x0=259,y0=446; let s=60;
 const fit=q=>{const c=Math.floor(W/q),rows=Math.floor((H-q)/(q*.86))+1;let n=0;for(let i=0;i<rows;i++)n+=c-(i%2);return n;};
 while(s>12&&fit(s)<cap)s-=.5;
 const cols=Math.floor(W/s); let out='',n=Math.min(k.total,cap),row=0,col=0;
 for(let i=0;i<n;i++){const rc=cols-(row%2),lx=x0+(W-rc*s)/2+col*s+s/2+(rnd(i)-.5)*s*.16,ly=y0-s/2-row*s*.86+(rnd(i+99)-.5)*s*.1;
  out+=`<use href="#fhst" transform="translate(${lx.toFixed(1)} ${ly.toFixed(1)}) rotate(${((rnd(i+7)-.5)*50).toFixed(0)}) scale(${(s/200).toFixed(3)})"/>`; if(++col>=rc){col=0;row++;}}
 const tl=k.today, hx=199,hy=330;
 const P=[[112,150],[58,96],[166,92],[112,52],[30,176],[196,172],[74,214],[150,216],[212,60]];
 let bl='';const show=tl.length>9?tl.slice(0,8):tl; const list=show.map((e,i)=>[P[i],BALL[i%BALL.length],e.e]); if(tl.length>9)list.push([P[8],BALL[8],'+'+(tl.length-8)]);
 list.slice().reverse().forEach((b,i)=>{bl+=balloon(b[0][0],b[0][1],33,b[1],b[2],hx,hy,i);});
 const say=tl.length?'':`<g class="say"><path d="M34 88 h170 a26 26 0 0 1 26 26 v54 a26 26 0 0 1 -26 26 h-62 l-22 30 l-6 -30 h-80 a26 26 0 0 1 -26 -26 v-54 a26 26 0 0 1 26 -26Z" fill="#fff"/><text x="119" y="133" text-anchor="middle" font-size="27" fill="#3b2a63">Shall we get</text><text x="119" y="167" text-anchor="middle" font-size="27" fill="#3b2a63">some stars?</text></g>`;
 return `<svg class="stg" viewBox="0 0 500 470" aria-hidden="true"><defs><g id="fhst"><polygon points="${starPts(88,50)}" fill="#ffcb1f" stroke="#e89a00" stroke-width="18" stroke-linejoin="round"/><polygon points="${starPts(52,30)}" fill="#ffe27a" transform="translate(-6 -8)"/></g></defs>
 ${x?tree(224,452,100):''}<ellipse cx="362" cy="458" rx="128" ry="11" fill="#000" opacity=".16"/><ellipse cx="107" cy="460" rx="80" ry="9" fill="#000" opacity=".16"/>
 <path d="M272 108 C272 140 246 142 246 178 V424 Q246 456 278 456 H446 Q478 456 478 424 V178 C478 142 452 140 452 108Z" fill="#fff" opacity=".34"/>
 <g class="pile">${out}</g>
 <path d="M272 108 C272 140 246 142 246 178 V424 Q246 456 278 456 H446 Q478 456 478 424 V178 C478 142 452 140 452 108Z" fill="none" stroke="#fff" stroke-width="8" opacity=".95"/>
 <path d="M266 190 V404" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity=".6"/>
 <rect x="256" y="90" width="212" height="28" rx="14" fill="#fff"/><rect x="256" y="106" width="212" height="12" rx="6" fill="#c6e4f8"/>${x?`<path d="M252 96 Q256 72 290 78 Q320 62 350 76 Q390 60 420 74 Q462 66 472 96 Q468 104 460 98 Q450 108 440 98 Q420 106 400 98 Q370 108 350 98 Q320 108 300 98 Q276 106 264 98 Q256 104 252 96Z" fill="#fff"/>${elf(420,66,.78,'#2f9e44',1,'sit')}`:''}
 <rect class="jt" data-act="count" x="240" y="84" width="244" height="380" fill="transparent"/>
 ${bl}${say}<g transform="translate(107 356) scale(.92)">${buddy(k.theme,k.acc,x)}</g></svg>`;}

const CSS=`
:host([calm]) *{animation:none!important}
:host{display:block;font-family:'Comic Relief','Comic Sans MS',sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box;margin:0}button{font:inherit;border:0;cursor:pointer;color:inherit;-webkit-touch-callout:none}
.w{position:relative;--u:1px;--ut:1px;height:calc(100vh - var(--header-height,56px));overflow:hidden;color:#33235c;background:linear-gradient(#4db4ff,#9fdcff 38%,#e2f6ff 60%);isolation:isolate}
.w.night{background:linear-gradient(#1d1c5c,#4a3b9c 42%,#a876c9 64%)}
.w.xmas{background:linear-gradient(#5fb4f2,#b9e0ff 40%,#eef8ff 62%)}.w.xmas.night{background:linear-gradient(#0d1540,#24357e 44%,#5f6fc0 66%)}
.bgx,.sn,.gl{display:none}.w.xmas .gl{display:block}
.gl{position:absolute;top:0;left:0;right:0;height:calc(34*var(--ut));pointer-events:none;z-index:0}.gl svg{position:absolute;top:0;left:0;width:100%;height:100%}.gl i{position:absolute;width:calc(11*var(--ut));height:calc(15*var(--ut));margin:calc(-2*var(--ut)) 0 0 calc(-5.5*var(--ut));border-radius:50% 50% 45% 45%;box-shadow:0 0 calc(8*var(--ut)) rgba(255,255,220,.8)}.w.xmas .bgx{display:block}.w.xmas .bg:not(.bgx){display:none}.w.xmas .sn{display:block}
.sn{position:absolute;top:0;left:0;right:0;bottom:0;z-index:-1;pointer-events:none;overflow:hidden}.sn i{position:absolute;width:var(--z);height:var(--z);border-radius:50%;background:#fff;opacity:.9;box-shadow:0 0 4px rgba(255,255,255,.8);animation:fall var(--t) linear infinite}
@keyframes fall{from{transform:translate(0,-60vh)}to{transform:translate(var(--dx),60vh)}}
.fl{animation:twinkle 1.6s ease-in-out infinite alternate}@keyframes twinkle{from{opacity:1}to{opacity:.35}}
.w.xmas.night .fl{filter:drop-shadow(0 0 7px rgba(255,255,230,.9))}
.elf.sit .wave{transform-origin:-22px -24px;animation:wave 2.4s ease-in-out infinite}@keyframes wave{0%,70%,100%{transform:rotate(0)}80%,90%{transform:rotate(40deg)}}
.bg{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;z-index:-2}.cl{position:absolute;z-index:-1;width:190px;opacity:.9;animation:drift 90s linear infinite}.night .cl{opacity:.28}
@keyframes drift{from{transform:translateX(-260px)}to{transform:translateX(1340px)}}
.top{display:flex;align-items:center;justify-content:center;height:calc(92*var(--ut));position:relative}
h1{font-size:calc(60*var(--ut));letter-spacing:1px;color:#fff;paint-order:stroke;-webkit-text-stroke:calc(12*var(--ut)) #6b2fd0;line-height:1}
h1 span{display:inline-block;animation:bob 2.6s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-7px)}}
.gu{position:absolute;right:calc(20*var(--ut));top:calc(18*var(--ut));height:calc(56*var(--ut));padding:0 calc(20*var(--ut));border-radius:calc(28*var(--ut));background:rgba(255,255,255,.88);font-size:max(15px,calc(20*var(--ut)));overflow:hidden}
.kids{display:grid;grid-template-columns:repeat(var(--cols,2),minmax(0,1fr));gap:calc(20*var(--u));padding:0 calc(20*var(--u)) calc(14*var(--u));height:calc(100% - calc(92*var(--ut)))}
.kid{display:flex;flex-direction:column;min-width:0;min-height:0}
.nm{display:flex;align-items:center;justify-content:space-between;gap:calc(8*var(--u));padding:0 calc(10*var(--u));height:calc(84*var(--u));flex:none}
.nm b{font-size:calc(68*var(--u));line-height:1;color:var(--n);paint-order:stroke;-webkit-text-stroke:calc(12*var(--u)) #fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;padding:calc(10*var(--u)) calc(9*var(--u)) calc(22*var(--u));margin:calc(-10*var(--u)) calc(-9*var(--u)) calc(-22*var(--u))}
.tot{display:flex;align-items:center;gap:calc(6*var(--u));font-size:calc(72*var(--u));line-height:1;color:#fff;paint-order:stroke;-webkit-text-stroke:calc(12*var(--u)) #d98400;flex:none}.tot svg{width:calc(66*var(--u));height:calc(66*var(--u));overflow:visible}
.tot.bump{animation:bump .6s}@keyframes bump{40%{transform:scale(1.45) rotate(-6deg)}}
.stw{flex:1 1 0;min-height:calc(300*var(--u));display:flex;justify-content:center}.stg{width:100%;height:100%;overflow:visible}.stg text{font-family:'Comic Relief','Comic Sans MS',sans-serif}
.bl{animation:sway 4.5s ease-in-out infinite;transform-origin:199px 330px}@keyframes sway{0%,100%{transform:rotate(-2.2deg)}50%{transform:rotate(2.2deg)}}
.bud{transform-box:fill-box;transform-origin:50% 100%;animation:breathe 3.4s ease-in-out infinite}@keyframes breathe{50%{transform:scale(1.025,.975)}}
.eyes{transform-box:fill-box;transform-origin:center;animation:blink 5.2s infinite}@keyframes blink{0%,95%,100%{transform:scaleY(1)}97.5%{transform:scaleY(.08)}}
.jump .bud{animation:jump .55s cubic-bezier(.3,.7,.4,1) 4}@keyframes jump{0%,100%{transform:scale(1.1,.88)}50%{transform:translateY(-46px) scale(.95,1.08) rotate(5deg)}}
.nx{width:100%;height:calc(74*var(--u));flex:none;margin:calc(10*var(--u)) 0 calc(12*var(--u));padding:calc(8*var(--u)) calc(18*var(--u));border-radius:calc(33*var(--u));background:#fff;font-size:max(15px,calc(25*var(--u)));line-height:1.15;display:flex;align-items:center;justify-content:center;gap:calc(12*var(--u));text-align:left;box-shadow:0 calc(5*var(--u)) 0 rgba(50,30,100,.16)}
.nx i{font-style:normal;font-size:calc(36*var(--u))}.nx.rdy{background:#ffdf4d;animation:pulse 1.3s ease-in-out infinite}@keyframes pulse{50%{transform:scale(1.035)}}
.tr{flex:none;position:relative;display:flex;justify-content:space-between;padding:0 calc(4*var(--u));height:calc(118*var(--u))}
.ln{position:absolute;left:calc(44*var(--u));right:calc(44*var(--u));top:calc(36*var(--u));height:calc(14*var(--u));border-radius:calc(7*var(--u));background:rgba(255,255,255,.75);overflow:hidden}.ln i{display:block;height:100%;border-radius:7px;background:#ffb300;transition:width 1s}
.nd{position:relative;width:calc(86*var(--u));background:none;padding:0;font-size:max(13px,calc(24*var(--u)));text-align:center}.nd u{text-decoration:none;display:flex;align-items:center;justify-content:center;width:calc(82*var(--u));height:calc(82*var(--u));margin:0 auto;border-radius:50%;background:#fff;border:calc(6*var(--u)) solid #d9d3ee;font-size:calc(40*var(--u));line-height:1}
.nd em{font-style:normal;display:inline-block;margin-top:calc(-12*var(--u));position:relative;padding:calc(2*var(--u)) calc(12*var(--u));border-radius:calc(14*var(--u));background:#fff;box-shadow:0 2px 0 rgba(50,30,100,.2)}
.nd.on u{border-color:#ffb300;background:#fff6cf}.nd.rdy u{animation:wig .9s infinite}@keyframes wig{25%{transform:rotate(-9deg) scale(1.08)}75%{transform:rotate(9deg) scale(1.08)}}
.nd.had u{border-color:#35b558;background:#dff7e5}.nd.had em{background:#2f9e44;color:#fff}
.ts{flex:none;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:var(--th);gap:calc(16*var(--u)) calc(14*var(--u));padding-top:calc(14*var(--u))}
.t{position:relative;min-height:var(--tmin);height:100%;border-radius:calc(30*var(--u));background:var(--a);color:#fff;box-shadow:0 calc(9*var(--u)) 0 var(--b),0 calc(14*var(--u)) calc(16*var(--u)) rgba(30,20,70,.22);overflow:hidden;padding:calc(8*var(--u)) calc(10*var(--u)) calc(10*var(--u));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:calc(4*var(--u));font-size:max(15px,calc(25*var(--u)));line-height:1.08;touch-action:pan-y;transition:transform .12s}
.t>*{position:relative}.t .e{font-size:max(30px,calc(58*var(--u)));line-height:1.1}.t.wide{grid-column:span 2}.t .d{min-height:calc(24*var(--u));font-size:max(12px,calc(20*var(--u)));letter-spacing:1px}
.t::before,.hb::before{content:'';position:absolute;top:0;right:0;bottom:0;left:0;background:rgba(255,255,255,.42);transform:scaleY(0);transform-origin:bottom;transition:transform .18s}
.t.h,.hb.h{transform:translateY(6px);box-shadow:0 3px 0 var(--b)}.t.h::before,.hb.h::before{transform:scaleY(1);transition:transform ${HOLD}ms linear}.t.h .e{animation:shake .16s infinite}@keyframes shake{25%{transform:translate(-3px,1px) scale(1.12) rotate(-5deg)}75%{transform:translate(3px,-1px) scale(1.12) rotate(5deg)}}
.t.x{--a:#fff;--b:#c9bff0;color:#5a34b8}
.wt{position:absolute;right:calc(10*var(--u));top:calc(8*var(--u));background:rgba(0,0,0,.24);border-radius:calc(14*var(--u));padding:calc(3*var(--u)) calc(10*var(--u));font-size:max(12px,calc(19*var(--u)))}
.tst{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);background:#33235c;color:#fff;border-radius:34px;padding:12px 14px 12px 28px;font-size:24px;display:flex;gap:18px;align-items:center;box-shadow:0 8px 20px rgba(0,0,0,.35);z-index:5;max-width:94%}.tst button{background:#ffd23f;color:#33235c;border-radius:24px;padding:10px 22px}.tst[hidden]{display:none}
.fx{position:fixed;top:0;right:0;bottom:0;left:0;z-index:20;pointer-events:none;overflow:hidden}.fx canvas{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%}
.fb{position:absolute;bottom:-190px;width:110px;height:170px;pointer-events:auto;will-change:transform;animation:rise var(--s) cubic-bezier(.35,.1,.6,1) var(--dl) forwards}@keyframes rise{to{transform:translate(var(--dx),calc(-100vh - 400px)) rotate(var(--r))}}
.fly{position:absolute;width:70px;height:70px;left:0;top:0;overflow:visible}
.ov{position:fixed;top:0;right:0;bottom:0;left:0;z-index:15;background:rgba(35,18,80,.62);display:flex;align-items:flex-start;justify-content:center;padding:70px 20px 20px;overflow:auto}.ov[hidden]{display:none}
.sh{width:min(860px,100%);background:#fff;border-radius:36px;padding:28px;font-size:23px;color:#33235c}.sh h2{font-size:36px;line-height:1.1}.sh h3{font-size:25px;margin:24px 0 10px;color:#6b2fd0}
.rw{display:flex;align-items:center;gap:10px;margin-bottom:10px}.sh .b{background:#ece6ff;border-radius:20px;padding:0 20px;min-height:56px;font-size:22px}.sh .go{background:#2f9e44;color:#fff}.sh .no{background:#ffe1e1;color:#a01616}
.sh .b.sel{background:#6b2fd0;color:#fff}.sh .sw2{width:64px;height:64px;padding:0;border-radius:50%;background:var(--c);border:5px solid var(--e)}.sh .sw2.sel{background:var(--c);box-shadow:0 0 0 5px #fff,0 0 0 9px #6b2fd0}.eb{width:62px;height:58px;border-radius:18px;background:#fff3c4;font-size:34px;flex:none}
input{font:inherit;font-size:23px;color:#33235c;border:3px solid #d5caf5;border-radius:18px;height:58px;padding:0 14px;min-width:0;background:#fff;-webkit-user-select:text;user-select:text}input:focus{outline:none;border-color:#6b2fd0}.gr{flex:1}.num{width:92px;text-align:center}
.st{display:flex;align-items:center;gap:6px;flex:none}.st .b{min-height:52px;padding:0;width:52px;font-size:30px}.st span{min-width:54px;text-align:center}
.eg{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px;margin:6px 0 14px}.eg button{height:60px;font-size:36px;background:#f6f2ff;border-radius:16px}
.ch{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:18px 0}.ch button{background:#f1ebff;border-radius:24px;padding:14px 8px;font-size:22px;line-height:1.1}.ch button.sel{background:#6b2fd0;color:#fff}.ch i{font-style:normal;display:block;font-size:46px;line-height:1.2}
.sr{display:flex;justify-content:center;gap:8px;margin:20px 0}.sr button{background:none;padding:4px;width:84px;height:84px}.sr svg{width:100%;height:100%;overflow:visible}.sr .off{opacity:.22;filter:grayscale(1)}
.hb{--b:#1d6b2d;position:relative;overflow:hidden;width:100%;min-height:92px;border-radius:30px;background:#2f9e44;color:#fff;font-size:30px;box-shadow:0 9px 0 var(--b);margin-bottom:9px;touch-action:none}.hb>*{position:relative}
.ln2{display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:2px solid #f0ebff}.ln2 small{color:#6d6291;font-size:19px}
.pt{position:fixed;top:0;right:0;bottom:0;left:0;z-index:18;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;background:#6b2fd0;overflow:hidden;padding:20px}.pt[hidden]{display:none}
.ry{position:absolute;left:50%;top:44%;width:260vmax;height:260vmax;margin:-130vmax;background:repeating-conic-gradient(rgba(255,255,255,.16) 0 12deg,transparent 12deg 24deg);animation:spin 40s linear infinite}@keyframes spin{to{transform:rotate(1turn)}}
.pt>*:not(.ry){position:relative}.pt h2{font-size:min(112px,15vw);line-height:1;paint-order:stroke;-webkit-text-stroke:14px rgba(40,10,90,.55)}.pt .bs{width:min(460px,64vw);overflow:visible;margin:60px 0 16px}.pt .bs .bud{animation:jump .7s ease-in-out infinite}
.pt .pr{font-size:min(150px,24vw);line-height:1.15;animation:pulse 1.1s infinite}.pt p{font-size:min(52px,7.4vw);line-height:1.15;max-width:900px}.pt button{margin-top:44px;background:#fff;color:#33235c;font-size:46px;border-radius:50px;padding:20px 80px;box-shadow:0 10px 0 rgba(0,0,0,.25);pointer-events:auto}
.dots{height:34px;margin-bottom:14px}.dots i{display:inline-block;width:20px;height:20px;border-radius:50%;background:#6b2fd0;margin:0 7px}.kp{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px}.kp button{height:84px;border-radius:26px;background:#ece6ff;font-size:36px}.kp .go{background:#2f9e44;color:#fff}
.sw{display:none}
.jt{cursor:pointer}
.cn{position:fixed;top:0;right:0;bottom:0;left:0;z-index:17;display:flex;flex-direction:column;align-items:center;color:#fff;padding:14px 14px 18px;text-align:center;touch-action:manipulation}
.cn[hidden]{display:none}
.cnh{display:flex;width:100%;align-items:center;gap:12px}.cnh b{flex:1;font-size:clamp(24px,4.4vw,48px);line-height:1.1}
.cnh button{width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,.9);color:#33235c;font-size:30px;flex:none}
.cnn{font-size:clamp(64px,13vw,150px);line-height:1;paint-order:stroke;-webkit-text-stroke:12px rgba(40,10,90,.45)}
.cnp{position:relative;flex:1;width:100%;min-height:160px}
.cs{position:absolute;background:none;padding:0;transform:rotate(var(--r))}.cs.gone{pointer-events:none}.cs svg{width:100%;height:100%;overflow:visible;display:block}
.cs span{position:absolute;left:0;right:0;top:50%;margin-top:-.6em;font-size:30px;color:#7a4a00;line-height:1.2}
.cnt{font-size:clamp(20px,3.4vw,34px);line-height:1.3;margin:6px 0}.cnt button{margin:10px 6px 0;background:#fff;color:#33235c;border-radius:30px;padding:12px 30px;font-size:inherit}
.cnj{width:clamp(110px,22vmin,220px);flex:none}
@media(max-width:699px){.sh{padding:18px;border-radius:26px;font-size:20px}.ov{padding:14px 8px}.ch{grid-template-columns:1fr 1fr}.sr button{width:58px;height:58px}.rw.jr{flex-wrap:wrap}input{font-size:18px}}

/* Layouts, chosen by fit() from the space the card is given. */
.w.tight .tr{display:none}.w.scroll.tight .stw{height:calc(220*var(--u))}.w.tight .stw{min-height:calc(190*var(--u))}.w.tight .nx{margin-bottom:calc(14*var(--u))}
.w.narrow .tst{top:6px;bottom:auto;left:8px;right:8px;transform:none;max-width:none;font-size:17px;line-height:1.2;padding:6px 6px 6px 16px;gap:10px;justify-content:space-between;border-radius:24px}.w.narrow .tst span{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.w.narrow .tst button{flex:none;padding:10px 18px;min-height:44px}
.w.narrow.scroll .tst{top:auto;bottom:12px}
.w.scroll{height:auto;overflow:visible}.w.scroll .kids{height:auto}.w.scroll .tst{position:fixed}
.w.scroll .stw{flex:none;height:calc(380*var(--u))}
.w.tabs .sw{display:flex;gap:calc(10*var(--ut));padding:calc(4*var(--ut)) calc(20*var(--u)) calc(8*var(--ut))}
.sw button{flex:1;height:calc(52*var(--ut));min-height:44px;border-radius:calc(26*var(--ut));background:rgba(255,255,255,.6);font-size:max(17px,calc(24*var(--ut)))}.sw button.sel{background:#fff}
.w.tabs .kids{height:calc(100% - calc(92*var(--ut)) - max(44px,calc(52*var(--ut))) - calc(12*var(--ut)))}.w.tabs.scroll .kids{height:auto}
.w.tabs .kid.off{display:none}
.w.narrow .top{justify-content:flex-start;padding-left:14px}
.w.side .kid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;column-gap:calc(20*var(--u))}
.w.side .nm{grid-column:1}.w.side .stw{grid-column:1;grid-row:2;max-height:none}.w.side .nx{grid-column:1}.w.side .tr{grid-column:1}
.w.side .ts{grid-column:2;grid-row:1/span 4;align-content:center;padding-top:calc(10*var(--u));padding-bottom:calc(12*var(--u))}
.w.scroll.side .stw{height:calc(300*var(--u))}
`;
// ---- Snowy Christmas (Grown-ups › This screen). Our own elves, trees with fairy lights, an igloo and falling snow.
const LIGHTS=['#ff4d6d','#ffd43b','#4dabf7','#69db7c','#da77f2','#ff922b'];
// An elf sitting with legs dangling (x,y = seat). c = tunic colour. Original design.
const elf=(x,y,s,c='#2f9e44',flip=1,cls='')=>`<g class="elf ${cls}" transform="translate(${x} ${y}) scale(${s*flip} ${s})">
 <g stroke-linecap="round"><path d="M-12 0 Q-16 26 -10 44" stroke="#e03131" stroke-width="10" fill="none"/><path d="M-12 0 Q-16 26 -10 44" stroke="#fff" stroke-width="10" stroke-dasharray="6 6" fill="none"/>
 <path d="M12 0 Q16 26 12 44" stroke="#e03131" stroke-width="10" fill="none"/><path d="M12 0 Q16 26 12 44" stroke="#fff" stroke-width="10" stroke-dasharray="6 6" fill="none"/></g>
 <path d="M-20 44 Q-10 38 -4 46 Q-8 52 -22 50 Q-30 46 -26 40Z" fill="${c}"/><path d="M4 46 Q12 38 22 44 Q30 40 28 48 Q22 52 6 52Z" fill="${c}"/>
 <path d="M-24 2 Q-26 -34 0 -38 Q26 -34 24 2Z" fill="${c}"/><path d="M-24 2 H24" stroke="#5c3a1e" stroke-width="7"/><rect x="-5" y="-2" width="10" height="8" rx="2" fill="#ffd43b"/>
 <path d="M-20 -32 L-12 -24 L-4 -32 L4 -24 L12 -32 L20 -24" stroke="#e03131" stroke-width="6" fill="none" stroke-linejoin="round"/>
 <path class="wave" d="M-22 -24 Q-40 -10 -36 8" stroke="#ffd8b5" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M22 -24 Q40 -10 34 8" stroke="#ffd8b5" stroke-width="9" fill="none" stroke-linecap="round"/>
 <path d="M-26 -62 L-42 -74 L-24 -54Z M26 -62 L42 -74 L24 -54Z" fill="#ffc9a3"/>
 <circle cy="-58" r="26" fill="#ffd8b5"/><circle cx="-9" cy="-60" r="3.6" fill="#2b1b4a"/><circle cx="9" cy="-60" r="3.6" fill="#2b1b4a"/>
 <circle cx="-15" cy="-50" r="5" fill="#ff8fa3" opacity=".8"/><circle cx="15" cy="-50" r="5" fill="#ff8fa3" opacity=".8"/><path d="M-8 -48 Q0 -40 8 -48" stroke="#7a1f3d" stroke-width="3.5" fill="none" stroke-linecap="round"/>
 <path d="M-28 -70 Q-6 -126 34 -118 Q12 -108 22 -72Z" fill="#e03131"/><circle cx="36" cy="-118" r="7" fill="#ffd43b"/><path d="M-30 -72 Q0 -84 30 -72" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/></g>`;
// Just a head and hat, for peeking round things.
const peek=(x,y,s,flip=1)=>`<g class="elf peek" transform="translate(${x} ${y}) scale(${s*flip} ${s})"><path d="M-26 -62 L-42 -74 L-24 -54Z M26 -62 L42 -74 L24 -54Z" fill="#ffc9a3"/><circle cy="-58" r="26" fill="#ffd8b5"/><circle cx="-9" cy="-60" r="3.6" fill="#2b1b4a"/><circle cx="9" cy="-60" r="3.6" fill="#2b1b4a"/><circle cx="-15" cy="-50" r="5" fill="#ff8fa3" opacity=".8"/><circle cx="15" cy="-50" r="5" fill="#ff8fa3" opacity=".8"/><path d="M-8 -48 Q0 -40 8 -48" stroke="#7a1f3d" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M-28 -70 Q-6 -126 34 -118 Q12 -108 22 -72Z" fill="#2f9e44"/><circle cx="36" cy="-118" r="7" fill="#fff"/><path d="M-30 -72 Q0 -84 30 -72" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="-30" cy="-40" r="9" fill="#ffd8b5"/></g>`;
const tree=(x,y,h)=>{const w=h*.62;let t='',lights='';
 [[0,1],[.3,.82],[.56,.62]].forEach(([o,k],i)=>{const ty=y-h*o,tw=w*k,th=h*.5;t+=`<path d="M${x} ${ty-th} L${x+tw/2} ${ty} Q${x} ${ty+14} ${x-tw/2} ${ty}Z" fill="${i%2?'#2b8a3e':'#2f9e44'}"/><path d="M${x-tw/2} ${ty} Q${x-tw/4} ${ty-14} ${x} ${ty-4} Q${x+tw/4} ${ty-14} ${x+tw/2} ${ty} Q${x} ${ty+14} ${x-tw/2} ${ty}Z" fill="#fff" opacity=".9"/>`;
  for(let j=0;j<5;j++){const f=(j+.5)/5,lx=x-tw/2*.86+tw*.86*f,ly=ty-th*.38+Math.abs(f-.5)*th*.3;lights+=`<circle class="fl" cx="${lx.toFixed(0)}" cy="${ly.toFixed(0)}" r="${(h/38).toFixed(1)}" fill="${LIGHTS[(i*5+j)%6]}" style="animation-delay:${((i*5+j)*.37%2).toFixed(2)}s"/>`;}});
 return `<rect x="${x-h*.05}" y="${y-6}" width="${h*.1}" height="${h*.14}" rx="4" fill="#8a5a2b"/>${t}${lights}<polygon points="${starPts(h*.09,h*.045)}" transform="translate(${x} ${y-h*1.08})" fill="#ffd43b" stroke="#f08c00" stroke-width="4" stroke-linejoin="round"/>`;};
const igloo=(x,y,k,f,who='')=>`<g transform="translate(${x} ${y}) scale(${k*f} ${k})"><path d="M-150 0 A150 130 0 0 1 150 0Z" fill="#fff"/><path d="M-150 0 A150 130 0 0 1 150 0" fill="none" stroke="#bcd7ee" stroke-width="6"/><path d="M-138 -44 H138 M-104 -88 H104 M-58 -120 H58 M-80 0 V-44 M10 0 V-44 M100 0 V-44 M-40 -44 V-88 M50 -44 V-88 M-20 -88 V-120 M30 -88 V-120" stroke="#bcd7ee" stroke-width="5"/><path d="M60 0 V-50 A46 46 0 0 1 152 -50 V0Z" fill="#fff" stroke="#bcd7ee" stroke-width="5"/><path d="M78 0 V-44 A28 28 0 0 1 134 -44 V0Z" fill="#3b4b7a"/>${who}</g>`;
const BGX=`<svg class="bg bgx" viewBox="0 0 1080 1860" preserveAspectRatio="xMidYMax slice">
 <path d="M0 860 Q260 700 560 830 T1080 790 V1860 H0Z" fill="#f8fcff"/>
 <g opacity=".8">${tree(70,800,120)}${tree(150,770,90)}${tree(930,800,130)}${tree(1020,790,95)}${tree(520,822,80)}</g>
 <path d="M0 1010 Q300 880 640 990 T1080 960 V1860 H0Z" fill="#e6f2fc"/>
 ${igloo(300,836,.55,1,peek(106,30,.9))}
 ${igloo(770,822,.5,-1)}
 <path d="M0 1390 Q340 1270 700 1370 T1080 1340 V1860 H0Z" fill="#d2e6f7"/></svg>`;
// Fairy lights strung along the top of the screen, where nothing covers them.
const GARLAND=`<div class="gl"><svg viewBox="0 0 1000 40" preserveAspectRatio="none"><path d="${Array.from({length:8},(_,i)=>`${i?'':'M0 4 '}Q${i*125+62.5} 44 ${(i+1)*125} 4`).join(' ')}" fill="none" stroke="#2b3a55" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>${Array.from({length:32},(_,i)=>{const f=(i+.5)/32,seg=(f*8)%1,y=4+40*2*seg*(1-seg)*0.98;return `<i class="fl" style="left:${(f*100).toFixed(2)}%;top:calc(${y.toFixed(1)} / 40 * 100%);background:${LIGHTS[i%6]};animation-delay:${(i*.37%2).toFixed(2)}s"></i>`;}).join('')}</div>`;
const SNOW=`<div class="sn">${Array.from({length:42},(_,i)=>`<i style="left:${(rnd(i+500)*100).toFixed(1)}%;top:${(rnd(i+900)*100).toFixed(1)}%;--z:${(4+rnd(i+300)*9).toFixed(1)}px;--t:${(7+rnd(i+700)*9).toFixed(1)}s;--dx:${((rnd(i+40)-.5)*80).toFixed(0)}px;animation-delay:-${(rnd(i+60)*16).toFixed(1)}s"></i>`).join('')}</div>`;
const SANTA=`<g transform="translate(-4,-84) rotate(-12)"><path d="M-42 6 Q-20 -64 40 -48 Q20 -30 34 6Z" fill="#e03131"/><circle cx="44" cy="-50" r="13" fill="#fff"/><path d="M-46 8 Q0 -10 44 8" stroke="#fff" stroke-width="18" fill="none" stroke-linecap="round"/></g>`;
const BG=`<svg class="bg" viewBox="0 0 1080 1860" preserveAspectRatio="xMidYMax slice"><g fill="none" stroke-width="30" opacity=".62"><path d="M-70 1000 A610 760 0 0 1 1150 1000" stroke="#ff6b6b"/><path d="M-40 1000 A580 730 0 0 1 1120 1000" stroke="#ffa94d"/><path d="M-10 1000 A550 700 0 0 1 1090 1000" stroke="#ffe066"/><path d="M20 1000 A520 670 0 0 1 1060 1000" stroke="#69db7c"/><path d="M50 1000 A490 640 0 0 1 1030 1000" stroke="#4dabf7"/><path d="M80 1000 A460 610 0 0 1 1000 1000" stroke="#b197fc"/></g><path d="M0 860 Q260 700 560 830 T1080 790 V1860 H0Z" fill="#8fdc7c"/><path d="M0 1010 Q300 880 640 990 T1080 960 V1860 H0Z" fill="#6cc95f"/><path d="M0 1390 Q340 1270 700 1370 T1080 1340 V1860 H0Z" fill="#4fb254"/></svg>`;
const cloud=(t,s,d)=>`<svg class="cl" style="top:${t}px;width:${190*s}px;animation-delay:${d}s" viewBox="0 0 190 90"><path d="M30 84a28 28 0 0 1 2-56 42 42 0 0 1 78-8 32 32 0 0 1 48 22 22 22 0 0 1 2 42Z" fill="#fff"/></svg>`;
const STAR=`<svg viewBox="-110 -110 220 220"><polygon points="${starPts(88,50)}" fill="#ffcb1f" stroke="#e89a00" stroke-width="18" stroke-linejoin="round"/><polygon points="${starPts(52,30)}" fill="#ffe27a" transform="translate(-6 -8)"/></svg>`;

class StarsCard extends HTMLElement{
 setConfig(c){this.c={...c};this.k={};this.sel=null;this.q=[];this.snap=null;}
 // Children come from Star Time. Optional config kids: [names] picks which to show, in that order.
 ids(){const ch=this.snap?.children||[];if(!Array.isArray(this.c.kids)||!this.c.kids.length)return ch.map(x=>x.id);
  return this.c.kids.map(n=>ch.find(x=>x.id===n||x.chart.name.toLowerCase()===String(n).toLowerCase())?.id).filter(Boolean);}
 child(id){return this.snap?.children.find(x=>x.id===id);}
 sub(){const c=this._h?.connection;if(!c||this._sub||this._subC===c)return;this._subC=c;
  this._sub=c.subscribeMessage(m=>{if(m.resubscribe){this.unsub();this.sub();return;}this.snap=m;this.sync();},{type:'star_time/subscribe'})
   .catch(e=>{this._sub=null;this._subC=null;this.snapErr=e?.message||'Star Time is not set up';this.sync();setTimeout(()=>this.sub(),10000);});}
 unsub(){const p=this._sub;this._sub=null;this._subC=null;p?.then(u=>u&&u()).catch(()=>{});}
 ws(m){return this._h.callWS(m);}
 getCardSize(){return 20;} static getStubConfig(){return{};}
 ls(k,d){try{const v=localStorage.getItem('star-time-'+k);return v===null?d:JSON.parse(v);}catch(e){return d;}}
 lsSet(k,v){try{localStorage.setItem('star-time-'+k,JSON.stringify(v));}catch(e){}}
 connectedCallback(){if(this._h)this.sub();if(this._rz){addEventListener('resize',this._rz);this._fit=null;this.fit();}try{if(window.speechSynthesis&&!this._vc){this._vc=()=>{if(this.mode==='grown'){this.pull();this.gSheet();}};speechSynthesis.addEventListener('voiceschanged',this._vc);}}catch(e){}this._t=setInterval(()=>this.tick(),30000);this._v=()=>{if(!document.hidden)this.tick();};document.addEventListener('visibilitychange',this._v);if(this.shadowRoot)this.tick();}
 disconnectedCallback(){this.unsub();this.countEnd();if(this._rz)removeEventListener('resize',this._rz);clearTimeout(this._il);if(this.shadowRoot)this.close();clearInterval(this._t);clearInterval(this._pt);document.removeEventListener('visibilitychange',this._v);this.stopFx();}
 calm(){return this.ls('calm',!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);}
 xmas(){return !!this.ls('xmas',false);}
 tick(){this.toggleAttribute('calm',this.calm());this.$('.w')?.classList.toggle('xmas',this.xmas());const h=new Date().getHours();this.$('.w')?.classList.toggle('night',h>=19||h<6);const d=DAY(Date.now());if(this._d!==d){this._d=d;this.k={};}this.sync();}
 $(s){return this.shadowRoot?.querySelector(s);}
 set hass(h){this._h=h;if(!this.shadowRoot)this.build();if(this.isConnected)this.sub();this.sync();}
 read(id){const x=this.child(id);if(!x)return null;const a=x.chart,d=DAY(Date.now());
  const log=a.log||[];return{id,name:a.name||id,say:x.say_as||'',acc:x.accessory,theme:a.theme||'purple',total:+a.total,rev:a.rev,jobs:a.jobs||[],rewards:a.rewards||[],claims:a.claims||{},log,today:log.filter(e=>DAY(e.t)===d)};}
 // ---- layout: from the space the card is given, not the screen size
 // Sizes are in design pixels (the original 1080x1920 screen). u = real pixels per design pixel.
 fit(){const w=this.$('.w');if(!w)return;const W=this.clientWidth||innerWidth,hh=parseFloat(getComputedStyle(this).getPropertyValue('--header-height'))||56;
  const vh=window.visualViewport?.height||innerHeight,y=this.getBoundingClientRect().top,H=+this.c.height||Math.max(300,vh-(y>0&&y<vh/2?y:hh)),ids=this.ids(),n=Math.max(1,ids.length),UMIN=.6,TMIN=84;
  const jobs=Math.max(1,...ids.map(id=>this.k[id]?.jobs.length||0)),R=Math.ceil((jobs+1)/2),tp=u=>Math.max(TMIN,112*u);
  const ut=Math.max(.6,Math.min(1.2,W/1080)),top=92*ut,tabsH=Math.max(44,52*ut)+12*ut;
  // Height needed at size u, in real pixels. Scene: name, scene, next reward, reward track. Buttons: rows of tiles.
  const SCENE=84+300+96+118,GRID=u=>(26+(R-1)*16)*u+R*tp(u),need={stack:u=>(SCENE+14)*u+GRID(u),side:u=>Math.max(SCENE*u,GRID(u))+14*u,tight:u=>(84+190+96+14)*u+GRID(u)},per={stack:510,side:960,tight:510};
  const best=(f,avail,hi)=>{let lo=.3;if(f(hi)<=avail)return hi;for(let i=0;i<20;i++){const m=(lo+hi)/2;if(f(m)<=avail)lo=m;else hi=m;}return lo;};
  const opts=[];for(const cols of n>1?[n,1]:[1])for(const mode of ['side','stack','tight']){const tabs=cols<n,colW=(W-20*(cols+1))/cols,avail=H-top-(tabs?tabsH:0)-8;
   const uw=Math.min(1.25,colW/per[mode]);opts.push({cols,mode,tabs,uw,avail,colW,u:best(need[mode],avail,uw)});}
  const ok=o=>o.u>=UMIN;let pick=(opts.some(o=>ok(o)&&o.mode!=='tight')?opts.filter(o=>ok(o)&&o.mode!=='tight'):opts.filter(ok)).sort((a,b)=>(a.tabs-b.tabs)||(b.u-a.u))[0],scroll=false;
  if(!pick){const t=opts.filter(o=>o.tabs||n===1),wide=t[0].colW>t[0].avail*1.2;pick=t.find(o=>o.mode===(wide?'side':'tight'));pick={...pick,u:wide?UMIN:Math.max(UMIN,Math.min(pick.uw,1))};scroll=true;}
  const u=pick.u,tm=tp(u);let th=tm;
  if(!scroll){if(pick.mode==='side')th=Math.min(250*u,Math.max(tm,(pick.avail-(40+(R-1)*16)*u)/R));
   else th=Math.min(250*u,tm+Math.max(0,pick.avail-need[pick.mode](u))*.45/R);}
  const key=[pick.cols,pick.mode,pick.tabs,scroll,u.toFixed(3),th.toFixed(1),ut.toFixed(3),H].join();if(this._fit===key)return;this._fit=key;
  w.classList.toggle('side',pick.mode==='side');w.classList.toggle('stack',pick.mode!=='side');w.classList.toggle('tight',pick.mode==='tight');w.classList.toggle('tabs',pick.tabs);w.classList.toggle('scroll',scroll);w.classList.toggle('narrow',W<700);
  w.style.setProperty('--u',u+'px');w.style.setProperty('--ut',ut+'px');w.style.setProperty('--cols',pick.tabs?1:pick.cols);
  w.style.setProperty('--tmin',tm+'px');w.style.setProperty('--th',th+'px');w.style.height=scroll?'':H+'px';w.style.minHeight=scroll?H+'px':'';this.tabs=pick.tabs;}
 build(){const r=this.attachShadow({mode:'open'});
  r.innerHTML=`<style>${CSS}</style><div class="w">${BG}${BGX}${SNOW}${GARLAND}${cloud(30,1,-20)}${cloud(150,.7,-62)}${cloud(330,.85,-41)}<div class="top"><h1>${'Star Time!'.split('').map((c,i)=>c===' '?'&nbsp;':`<span style="animation-delay:${i*.13}s">${c}</span>`).join('')}</h1><button class="gu" data-act="lock">🔒 Grown-ups</button></div><div class="sw"></div><div class="kids"></div><div class="tst" hidden></div></div><div class="ov" id="slider" hidden></div><div class="pt" hidden></div><div class="cn" hidden></div><div class="fx"></div>`;
  this._d=DAY(Date.now());
  r.addEventListener('contextmenu',e=>{if(e.target.tagName!=='INPUT')e.preventDefault();});
  r.addEventListener('pointerdown',e=>this.down(e));['pointerup','touchend','click'].forEach(n=>r.addEventListener(n,()=>this.wake(),{passive:true}));['pointerup','pointercancel'].forEach(n=>r.addEventListener(n,()=>this.up()));
  r.addEventListener('pointermove',e=>{if(this.hd&&Math.hypot(e.clientX-this.hd.x,e.clientY-this.hd.y)>26)this.up(true);});
  r.addEventListener('click',e=>this.click(e));r.addEventListener('input',e=>this.typed(e.target));['keydown','keyup','keypress'].forEach(n=>r.addEventListener(n,e=>{if(e.target.tagName==='INPUT')e.stopPropagation();}));
  this._ro=new ResizeObserver(()=>this.fit());this._ro.observe(this);this._rz=()=>this.fit();addEventListener('resize',this._rz);
  this.tick();}
 sync(){if(!this.shadowRoot||!this._h)return;const ids=this.ids(),kk=this.$('.kids'),sig=ids.join('|');
  if(!this.snap){kk.innerHTML=`<section class="kid"><div class="nx">${esc(this.snapErr||'Waiting for the stars…')}</div></section>`;kk._s=null;return;}
  if(kk._s!==sig){kk._s=sig;this.k={};kk.innerHTML=ids.length?ids.map(k=>`<section class="kid" data-k="${esc(k)}"></section>`).join(''):'<section class="kid"><button class="nx" data-act="lock">Tap here, enter the PIN, and add a child to start ⭐</button></section>';}
  if(this._nk&&ids.includes(this._nk)){this.sel=this._nk;this._nk=null;}
  if(!ids.includes(this.sel))this.sel=ids[0]||null;
  for(const id of ids){const k=this.read(id),o=this.k[id];if(!k){if(!o)this.$(`.kid[data-k="${id}"]`).innerHTML=`<div class="nx">Waiting for ${esc(id)}'s stars…</div>`;continue;}
   if(!o||o.rev!==k.rev){this.k[id]=k;this.draw(k);}this.fresh(k);}
  const sw=this.$('.sw'),html=ids.map(id=>`<button data-act="sel" data-v="${esc(id)}" class="${id===this.sel?'sel':''}">${esc(this.k[id]?.name||id)}</button>`).join('');if(sw._h!==html){sw._h=html;sw.innerHTML=html;}
  this.shadowRoot.querySelectorAll('.kid').forEach(e=>e.classList.toggle('off',e.dataset.k!==this.sel));this.fit();}
 fresh(k){if(!this.isConnected||document.hidden)return;const seen=this.ls('seen',{}),top=Math.max(0,...k.log.map(e=>e.id));
  if(seen[k.id]===undefined){seen[k.id]=top;this.lsSet('seen',seen);return;}
  const nw=k.log.filter(e=>e.id>seen[k.id]);if(!nw.length)return;seen[k.id]=top;this.lsSet('seen',seen);
  const add=nw.reduce((s,e)=>s+e.n,0),was=k.total-add;const got=k.rewards.filter(r=>r.n<=k.total&&r.n>was);
  this.party(k,nw,add,got);}
 draw(k){const el=this.$(`.kid[data-k="${k.id}"]`);const rw=k.rewards,ready=rw.filter(r=>r.n<=k.total&&!k.claims[r.id]),next=rw.find(r=>r.n>k.total);
  let nx;if(ready.length)nx=`<button class="nx rdy" data-act="rew" data-v="${esc(ready[0].id)}"><i>${esc(em(ready[0].e))}</i><span>${esc(ready[0].l)} is ready!</span></button>`;
  else if(next)nx=`<button class="nx" data-act="rew" data-v="${esc(next.id)}"><i>${esc(em(next.e))}</i><span>${next.n-k.total} more for ${esc(next.l)}</span></button>`;
  else nx=`<div class="nx"><i>🏆</i><span>${rw.length?'Every reward won! Time for a new chart':'Add some rewards in Grown-ups'}</span></div>`;
  let pc=0;if(rw.length){let i=rw.findIndex(r=>r.n>k.total);if(i<0)pc=100;else if(i>0)pc=((i-1)+(k.total-rw[i-1].n)/(rw[i].n-rw[i-1].n))/(rw.length-1)*100;}
  const tiles=k.jobs.map((j,i)=>{const c=TILE[i%TILE.length],n=k.today.filter(e=>e.l===j.l).reduce((s,e)=>s+e.n,0);return `<button class="t" style="--a:${c[0]};--b:${c[1]}" data-hold="job" data-v="${esc(j.id)}">${j.n>1?`<span class="wt">${j.n} ⭐</span>`:''}<span class="e">${esc(em(j.e))}</span><span>${esc(j.l)}</span><span class="d">${n?(n>5?'⭐ × '+n:'⭐'.repeat(n)):''}</span></button>`;}).join('');
  el.style.setProperty('--n',(THEME[k.theme]||THEME.purple).name);
  el.innerHTML=`<div class="nm"><b>${esc(k.name)}</b><div class="tot">${k.total}${STAR}</div></div><div class="stw">${stage(k,this.xmas())}</div>${nx}<div class="tr">${rw.length>1?`<div class="ln"><i style="width:${pc}%"></i></div>`:''}${rw.map(r=>`<button class="nd ${k.claims[r.id]?'on had':r.n<=k.total?'on rdy':''}" data-act="rew" data-v="${esc(r.id)}"><u>${esc(em(r.e))}</u><em>${k.claims[r.id]?'✓':r.n}</em></button>`).join('')}</div><div class="ts">${tiles}<button class="t x ${k.jobs.length%2?'':'wide'}" data-act="else"><span class="e">✨</span><span>Something else</span></button></div>`;}
 kidOf(el){return el.closest('.kid')?.dataset.k||this.ovK;}
 // ---- press and hold
 down(e){this.idle();if(e.target&&(!this._spk||this.ac?.state!=='running'))['touchend','pointerup'].forEach(n=>e.target.addEventListener(n,()=>this.wake(),{once:true,passive:true}));if(this.hd)return;const b=e.target.closest('[data-hold]');if(!b||e.button>0)return;this.au();this.hd={b,x:e.clientX,y:e.clientY,t:setTimeout(()=>{this.hd=null;b.classList.remove('h');this._sup=Date.now();this.held(b);},HOLD)};b.classList.add('h');if(b.dataset.hold==='job')this.snd('charge');}
 up(moved){if(!this.hd)return;const h=this.hd;this.hd=null;clearTimeout(h.t);h.b.classList.remove('h');if(!moved)this.toast('Hold it down until it fills up!');}
 async held(b){const id=this.kidOf(b),k=this.k[id];
  if(b.dataset.hold==='job'){const j=k.jobs.find(x=>x.id===b.dataset.v);if(j){this.fly(b,k);await this.call({op:'add',kid:id,label:j.l,emoji:j.e,stars:j.n});}}
  if(b.dataset.hold==='one'){const o=this.one,l=(this.$('#ol')?.value||o.l||'').trim()||'Something special';this.fly(b,k);this.close();await this.call({op:'add',kid:id,label:l,emoji:o.e,stars:o.n});}
  if(b.dataset.hold==='had'){this.close();if(await this.call({op:'claim',kid:id,reward:b.dataset.v}))this.toast('Enjoy it! 🎉');}}
 // Returns Star Time's answer (truthy) or false after showing why.
 async call(d){const k=d.kid,E=o=>({type:'star_time/edit',pass:this.pass||'',child:k,...o});let m;
  if(d.op==='add')m={type:'star_time/give_star',child:k,stars:d.stars||1,label:d.label,emoji:d.emoji};
  else if(d.op==='undo')m={type:'star_time/undo',child:k,entry_id:+d.entry};
  else if(d.op==='claim'||d.op==='unclaim')m={type:'star_time/claim',child:k,reward:d.reward,had:d.op==='claim'};
  else if(d.op==='adjust')m=E({op:'set_total',total:d.stars,rev:d.rev});
  else if(d.op==='setup')m=E({op:'set_lists',jobs:d.jobs,rewards:d.rewards});
  else if(d.op==='reset')m=E({op:'new_start'});
  else if(d.op==='say')m=E({op:'set_say_as',say_as:d.say_as});
  try{return (await this.ws(m))||true;}catch(e){if(e?.code==='pin'&&this.mode==='grown'){this.close();}this.toast(e?.message||"That didn't save. Please try again");}return false;}
 toast(m,undo){const t=this.$('.tst');t.innerHTML=`<span>${esc(m)}</span>${undo?`<button data-act="undo">Undo</button>`:''}`;t.hidden=false;this._u=undo;clearTimeout(this._tt);this._tt=setTimeout(()=>t.hidden=true,undo?12000:4500);}
 // ---- taps
 async click(e){if(Date.now()-(this._sup||0)<350)return;const b=e.target.closest('[data-act]');if(!b){if(e.target===this.$('.ov')&&this.mode!=='grown'&&this.mode!=='pin')this.close();return;}
  const a=b.dataset.act,v=b.dataset.v;
  if(a==='sel'){this.sel=v;this.sync();}
  else if(a==='undo'){const u=this._u;this.$('.tst').hidden=true;if(u&&await this.call({op:'undo',kid:u.kid,entry:u.id}))this.toast('Star taken off');}
  else if(a==='else'){this.ovK=this.kidOf(b);this.one={e:'🌟',l:'',n:1};this.oneSheet();}
  else if(a==='count')this.count(this.kidOf(b));
  else if(a==='cn'){this.countTap(b);}
  else if(a==='cnx'){this.countEnd();}
  else if(a==='cnr'){this.count(this._cn?.k.id);}
  else if(a==='rew'){this.ovK=this.kidOf(b);this.rewSheet(v);}
  else if(a==='lock'){this.pin='';this.pinSheet('Enter your PIN');}
  else if(this.mode==='pin'&&a==='k')this.key(v);
  else if(a==='close')this.close();
  else if(a==='yay')this.endParty();
  else if(a==='q'){const q=QUICK[+v];this.one.e=q[0];this.one.l=q[1];this.oneSheet();}
  else if(a==='on'){this.one.l=this.$('#ol').value;this.one.n=+v;this.oneSheet();}
  else if(a==='unhad'){this.close();await this.call({op:'unclaim',kid:this.ovK,reward:v});}
  else if(this.mode==='kid')this.kAct(a,v);
  else if(this.mode==='grown')this.gAct(a,v,b);}
 open(h,m){this.mode=m;const o=this.$('.ov'),y=o.scrollTop;o.innerHTML=`<div class="sh">${h}</div>`;o.hidden=false;o.scrollTop=y;}
 close(){this.mode=null;const o=this.$('.ov');o.hidden=true;o.innerHTML='';}
 oneSheet(){const k=this.k[this.ovK],o=this.one;this.open(`<div class="rw"><h2 class="gr">A star for ${esc(k.name)}!</h2><button class="b" data-act="close">✕</button></div><div class="ch">${QUICK.map((q,i)=>`<button data-act="q" data-v="${i}" class="${o.l===q[1]?'sel':''}"><i>${q[0]}</i>${q[1]}</button>`).join('')}</div><div class="rw"><input id="ol" class="gr" maxlength="60" placeholder="Or type what it's for" value="${esc(o.l)}"></div><div class="sr">${[1,2,3,4,5].map(i=>`<button data-act="on" data-v="${i}" class="${i>o.n?'off':''}" aria-label="${plural(i)}">${STAR}</button>`).join('')}</div><button class="hb" data-hold="one"><span>Hold to give ${plural(o.n)}</span></button>`,'one');}
 rewSheet(id){const k=this.k[this.ovK],r=k.rewards.find(x=>x.id===id);if(!r)return;const had=k.claims[id],left=r.n-k.total;
  this.open(`<div style="text-align:center"><div style="font-size:130px;line-height:1.2">${esc(r.e)}</div><h2>${esc(r.l)}</h2><p style="font-size:28px;margin:14px 0 26px">${had?`${esc(k.name)} has had this one ✓`:left>0?`${left===1?'Just 1 more star':left+' more stars'} to go, ${esc(k.name)}!`:`${esc(k.name)} did it!`}</p>${!had&&left<=0?`<button class="hb" data-hold="had" data-v="${esc(id)}"><span>Hold when ${esc(k.name)} has had it</span></button>`:''}<div class="rw" style="justify-content:center;margin-top:16px">${had?`<button class="b" data-act="unhad" data-v="${esc(id)}">Not had it yet</button>`:''}<button class="b" data-act="close">Close</button></div></div>`,'rew');}
 // ---- grown-ups (PIN checked by a script that returns {who:'name'} or {who:''}; placeholder name)
 pinSheet(m){this.open(`<div style="max-width:420px;margin:0 auto;text-align:center"><h2>Grown-ups only</h2><p style="font-size:24px;margin:14px 0 6px;min-height:32px">${esc(m)}</p><div class="dots">${'<i></i>'.repeat(this.pin.length)||'&nbsp;'}</div><div class="kp">${['1','2','3','4','5','6','7','8','9','⌫','0','OK'].map(k=>`<button data-act="k" data-v="${k}" class="${k==='OK'?'go':''}">${k}</button>`).join('')}</div><button class="b" data-act="close">Cancel</button></div>`,'pin');}
 async key(v){if(this._chk)return;if(v==='⌫')this.pin=this.pin.slice(0,-1);else if(v!=='OK'){if(this.pin.length<8)this.pin+=v;}
  else{const w=Math.ceil(((this._lock||0)-Date.now())/1000);if(w>0){this.pin='';return this.pinSheet(`Too many tries. Wait ${w} seconds`);}
   if(this.pin.length<4)return this.pinSheet('Your PIN is at least 4 numbers');this._chk=true;let m='';
   try{const x=await this.ws({type:'star_time/unlock',pin:this.pin});this.pass=x.pass;this._bad=0;this.pin='';if(this.mode==='pin')this.grown();return;}
    catch(e){const w=/wait (\d+)/i.exec(e?.message||'');if(e?.code!=='pin')m="Couldn't check the PIN. Try again";else if(w){this._lock=Date.now()+(+w[1])*1000;m=`Too many tries. Wait ${w[1]} seconds`;}else m="That's not right. Try again";}finally{this._chk=false;}
   this.pin='';if(this.mode==='pin')this.pinSheet(m);return;}
  this.pinSheet('Enter your PIN');}
 idle(){clearTimeout(this._il);this._il=setTimeout(()=>{if(this.mode==='grown'||this.mode==='pin')this.close();},180000);}
 grown(){this.hp=new WeakSet();this.og=new WeakMap();this.dr={};for(const id of this.ids()){const k=this.k[id];if(k)this.dr[id]={jobs:k.jobs.map(x=>({...x})),rewards:k.rewards.map(x=>({...x})),total:k.total,t0:k.total,rev:k.rev,say:k.say,say0:k.say,s0:JSON.stringify([k.jobs,k.rewards])};}this.gk=this.dr[this.sel]&&this.tabs?this.sel:Object.keys(this.dr)[0];if(!this.gk){this.nk=null;return this.kidSheet();}this.em=null;this.arm=null;this.gSheet();}
 // Typing: suggest a picture, unless one was picked by hand since opening Grown-ups.
 typed(i){this.idle();if(this.mode==='grown'&&i.dataset.say!==undefined){this.dr[this.gk].say=i.value;return;}
  if(this.mode==='grown'&&i.dataset.voice!==undefined){this.lsSet('voiceName',i.value);return;}
  if(i.id==='ol'){const o=this.one,q=QUICK.find(x=>x[1]===i.value);o.l=i.value;o.e=q?q[0]:guess(i.value)||'🌟';return;}
  if(this.mode!=='grown')return;const d=this.dr[this.gk];let x,key;
  if(i.dataset.em){key=i.dataset.em;x=d[key[0]==='j'?'jobs':'rewards'][+key.slice(1)];if(!x||!i.value)return;const e=firstEmoji(i.value);if(!e)return this.toast('That box is for an emoji');i.value='';if([...e].length>8)return this.toast('That emoji is too fancy to save. Try another');x.e=e;this.hp.add(x);}
  else if(i.dataset.l?.endsWith('.l')){const [t,n]=i.dataset.l.split('.');x=d[t][+n];key=t[0]+n;if(!x||this.hp.has(x))return;if(!this.og.has(x))this.og.set(x,{g:guess(x.l),e:x.e});const o=this.og.get(x),g=guess(i.value);x.e=!g||g===o.g?o.e:g;}
  else return;const b=this.$(`.eb[data-v="${key}"]`);if(b)b.textContent=x.e;}
 pull(){const d=this.dr[this.gk];this.$('.ov').querySelectorAll('input[data-l]').forEach(i=>{const [t,n,f]=i.dataset.l.split('.');if(d[t][n])d[t][n][f]=f==='n'?i.value:i.value;});}
 dirty(id){const d=this.dr[id];return d.total!==d.t0||d.say!==d.say0||JSON.stringify([d.jobs,d.rewards.map(r=>({...r,n:+r.n}))])!==d.s0;}
 gSheet(){const d=this.dr[this.gk],k=this.k[this.gk],eg=(t,i)=>this.em===t+i?`<div class="eg">${EMO.filter(canShow).map(e=>`<button data-act="em" data-v="${t}.${i}.${e}">${e}</button>`).join('')}</div><div class="rw"><input class="gr" data-em="${t+i}" autocomplete="off" placeholder="Or any emoji, from your keyboard"></div>`:'';
  const s=this.ls('snd',innerWidth>=1000),v=this.ls('voice',innerWidth>=1000);
  this.open(`<div class="rw"><h2 class="gr">Grown-ups</h2><button class="b go" data-act="save">Save</button><button class="b" data-act="shut">${this.arm==='shut'?'Lose changes?':'✕'}</button></div>
  <div class="rw" style="flex-wrap:wrap">${Object.keys(this.dr).map(id=>`<button class="b gr ${id===this.gk?'sel':''}" data-act="gk" data-v="${esc(id)}">${esc(this.k[id].name)}</button>`).join('')}${(this.snap?.children||[]).length<8?'<button class="b" data-act="nk">＋ Add a child</button>':''}</div>
  <h3>Stars so far</h3><div class="st"><button class="b" data-act="tot" data-v="-1">−</button><span style="font-size:32px">${d.total}</span><button class="b" data-act="tot" data-v="1">+</button></div>
  <h3>What ${esc(k.name)} earns stars for</h3>${d.jobs.map((j,i)=>`<div class="rw jr"><button class="eb" data-act="eb" data-v="j${i}">${esc(j.e)}</button><input class="gr" maxlength="40" data-l="jobs.${i}.l" value="${esc(j.l)}" placeholder="What is it for?"><div class="st"><button class="b" data-act="jn" data-v="${i}.-1">−</button><span>${j.n} ⭐</span><button class="b" data-act="jn" data-v="${i}.1">+</button></div><button class="b no" data-act="del" data-v="jobs.${i}">✕</button></div>${eg('j',i)}`).join('')}${d.jobs.length<8?'<button class="b" data-act="add" data-v="jobs">＋ Add another</button>':''}
  <h3>Rewards</h3>${d.rewards.map((r,i)=>`<div class="rw"><button class="eb" data-act="eb" data-v="r${i}">${esc(r.e)}</button><input class="gr" maxlength="50" data-l="rewards.${i}.l" value="${esc(r.l)}" placeholder="What's the reward?"><input class="num" type="number" inputmode="numeric" min="1" max="999" data-l="rewards.${i}.n" value="${esc(r.n)}"><span>⭐</span><button class="b no" data-act="del" data-v="rewards.${i}">✕</button></div>${eg('r',i)}`).join('')}${d.rewards.length<5?'<button class="b" data-act="add" data-v="rewards">＋ Add another</button>':''}
  <h3>Latest stars</h3>${k.log.slice(0,6).map(e=>`<div class="ln2"><span style="font-size:32px">${esc(e.e)}</span><span class="gr">${esc(e.l)} <small>${new Date(e.t).toLocaleString('en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit'})} · ${plural(e.n)}</small></span><button class="b no" data-act="rm" data-v="${e.id}">${this.arm==='rm'+e.id?'Sure?':'Take off'}</button></div>`).join('')||'<p>None yet</p>'}
  <h3>How the screen says ${esc(k.name)}</h3><div class="rw"><input class="gr" data-say maxlength="60" autocomplete="off" value="${esc(d.say||'')}" placeholder="Say it like this (blank: ${esc(k.name)})"><button class="b go" data-act="test">▶ Test</button></div>
  <p style="font-size:19px;color:#6d6291">Only if the name sounds wrong. Try splitting it up (Ma-tilda), or spelling it like a word that rhymes. The name on screen stays the same. Voices differ, so test on the screen that will do the talking.</p>
  ${(()=>{const vs=this.voices(),cur=this.voice()?.name||'';if(!vs.length)return '<p style="font-size:19px;color:#6d6291">This screen has no voices, so it will play sounds only.</p>';const en=vs.filter(x=>/^en/i.test(x.lang)),rest=vs.filter(x=>!/^en/i.test(x.lang));
   return `<div class="rw"><span style="font-size:22px">Voice on this screen</span><select class="gr" data-voice>${[...en,...rest].map(x=>`<option value="${esc(x.name)}" ${x.name===cur?'selected':''}>${esc(x.name)} (${esc(x.lang)})</option>`).join('')}</select></div>`;})()}
  <h3>This screen</h3><div class="rw"><button class="b gr ${s?'sel':''}" data-act="snd">Sounds ${s?'on':'off'}</button><button class="b gr ${v?'sel':''}" data-act="voice">Voice ${v?'on':'off'}</button><button class="b gr ${this.calm()?'':'sel'}" data-act="calm">${this.calm()?'Calm: little movement':'Lively: full movement'}</button></div><div class="rw"><button class="b gr ${this.xmas()?'sel':''}" data-act="xmas">❄️ Snowy Christmas ${this.xmas()?'on':'off'}</button></div><p style="font-size:19px;color:#6d6291">Always quiet from ${esc(String(this.snap?.quiet_start||'20:00').slice(0,5))} to ${esc(String(this.snap?.quiet_end||'06:00').slice(0,5))}. Change this in Star Time's settings.</p>
  <h3>Change the PIN</h3><div class="rw"><input class="gr" data-np="1" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" placeholder="New PIN"><input class="gr" data-np="2" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" placeholder="Again"><button class="b" data-act="pin">Change</button></div>
  <p style="font-size:19px;color:#6d6291">Forgotten it? A Home Assistant admin can set a new one in Star Time's settings.</p>
  <h3>Start again</h3><button class="b no" data-act="reset">${this.arm==='reset'?`Tap again: ${esc(k.name)} goes back to 0`:`New chart for ${esc(k.name)}`}</button>`,'grown');}
 // ---- add a child (the same as Settings > Star Time > Add a child)
 kidSheet(){const first=!(this.snap?.children||[]).length,used=(this.snap?.children||[]).map(x=>x.chart.theme);
  const n=this.nk=this.nk||{name:'',theme:Object.keys(THEME).find(t=>!used.includes(t))||'purple',acc:'bow'};
  this.open(`<h2>${first?'Add your first child':'Add a child'}</h2>${first?'<p style="font-size:21px;margin:8px 0 0">PIN is right ✓ Now, who is collecting stars?</p>':''}
  <h3>Name</h3><div class="rw"><input class="gr" id="kn" maxlength="30" autocomplete="off" value="${esc(n.name)}" placeholder="Their name"></div>
  <h3>Colour</h3><div class="rw" style="flex-wrap:wrap">${Object.keys(THEME).map(t=>`<button class="b sw2 ${t===n.theme?'sel':''}" data-act="kt" data-v="${t}" style="--c:${THEME[t].body};--e:${THEME[t].edge}" aria-label="${t}"></button>`).join('')}</div>
  <h3>Wearing</h3><div class="rw">${[['bow','🎀 Bow'],['crown','👑 Crown'],['none','Nothing']].map(([a,l])=>`<button class="b gr ${a===n.acc?'sel':''}" data-act="ka" data-v="${a}">${l}</button>`).join('')}</div>
  <div class="rw" style="margin-top:22px"><button class="b go gr" data-act="kadd">Add</button><button class="b" data-act="${first?'close':'kback'}">${first?'Not now':'Back'}</button></div>
  <p style="font-size:19px;color:#6d6291">They start with the usual jobs and rewards. Change them here in Grown-ups. To remove a child, use Star Time's settings in Home Assistant.</p>`,'kid');}
 async kAct(a,v){const n=this.nk;n.name=this.$('#kn')?.value??n.name;
  if(a==='kt')n.theme=v;else if(a==='ka')n.acc=v;else if(a==='kback'){this.nk=null;return this.grown();}
  else if(a==='kadd'){const name=n.name.trim();if(!name)return this.toast('Type their name first');
   try{const r=await this.ws({type:'star_time/add_child',pass:this.pass||'',name,theme:n.theme,accessory:n.acc});this.nk=null;this._nk=r.child;this.close();this.toast(`${name} is ready! ⭐`);}
   catch(e){if(e?.code==='pin')this.close();this.toast(e?.message||"That didn't save. Please try again");}return;}
  this.kidSheet();}
 async gAct(a,v,b){this.pull();const d=this.dr[this.gk];const arm=this.arm;this.arm=null;
  if(a==='nk'){if(Object.keys(this.dr).some(i=>this.dirty(i)))return this.toast('Save or undo your other changes first');this.nk=null;return this.kidSheet();}
  if(a==='gk'){this.gk=v;this.em=null;}
  else if(a==='tot')d.total=Math.max(0,Math.min(999,d.total+ +v));
  else if(a==='eb')this.em=this.em===v?null:v;
  else if(a==='em'){const [t,i,...e]=v.split('.');const x=d[t[0]==='j'?'jobs':'rewards'][+i];x.e=e.join('.');this.hp.add(x);this.em=null;}
  else if(a==='jn'){const [i,n]=v.split('.');d.jobs[i].n=Math.max(1,Math.min(10,d.jobs[i].n+ +n));}
  else if(a==='del'){const [t,i]=v.split('.');d[t].splice(+i,1);this.em=null;}
  else if(a==='add'){const n=d[v];n.push({id:(v[0])+Date.now().toString(36),e:v==='jobs'?'🌟':'🎁',l:'',n:v==='jobs'?1:(+(n[n.length-1]?.n)||0)+10});}
  else if(a==='snd'||a==='voice')this.lsSet(a,!this.ls(a,innerWidth>=1000));
  else if(a==='calm'){this.lsSet('calm',!this.calm());this.tick();}
  else if(a==='xmas'){this.lsSet('xmas',!this.xmas());this.k={};this.tick();}
  else if(a==='pin'){const [p1,p2]=[1,2].map(n=>this.$(`input[data-np="${n}"]`)?.value||'');
   if(!/^\d{4,8}$/.test(p1))return this.toast('Use 4 to 8 numbers');if(p1!==p2)return this.toast("The two PINs don't match");
   if(Object.keys(this.dr).some(i=>this.dirty(i)))return this.toast('Save or undo your other changes first');
   try{await this.ws({type:'star_time/change_pin',pass:this.pass||'',new_pin:p1});this.pass=null;this.close();this.toast('PIN changed. Use the new one next time');}catch(e){this.toast(e?.message||"That didn't save. Please try again");}return;}
  else if(a==='test'){const k=this.k[this.gk],j=k.jobs[0]?.l||'Being kind';this.say(`Well done ${k.name}! ${j}!`,true,d.say?.trim()?[[k.name,d.say.trim()]]:[]);return;}
  else if(a==='rm'){if(arm==='rm'+v){const r=await this.call({op:'undo',kid:this.gk,entry:+v});if(r){d.total=d.t0=+r.total;d.rev=r.rev;}}else this.arm='rm'+v;}
  else if(a==='reset'){if(arm==='reset'){const r=await this.call({op:'reset',kid:this.gk});if(r){d.total=d.t0=0;d.rev=r.rev;}}else this.arm='reset';}
  else if(a==='shut'){if(arm==='shut'||!Object.keys(this.dr).some(i=>this.dirty(i)))return this.close();this.arm='shut';}
  else if(a==='save'){for(const id of Object.keys(this.dr)){const x=this.dr[id];if(x.rewards.some(r=>r.l.trim()&&!(+r.n>=1))){this.gk=id;this.gSheet();return this.toast('Each reward needs a number of stars');}}
   b.disabled=true;let ok=true;for(const id of Object.keys(this.dr)){const x=this.dr[id];if(!this.dirty(id))continue;
    if(x.total!==x.t0)ok=!!(await this.call({op:'adjust',kid:id,stars:x.total,rev:x.rev}))&&ok;
    ok=!!await this.call({op:'setup',kid:id,jobs:x.jobs.filter(j=>j.l.trim()),rewards:x.rewards.filter(j=>j.l.trim()).map(r=>({...r,n:+r.n}))})&&ok;}
   for(const id of Object.keys(this.dr)){const x=this.dr[id];if(ok&&x.say!==x.say0)ok=!!(await this.call({op:'say',kid:id,say_as:(x.say||'').trim()}))&&ok;}
   if(ok){this.close();this.toast('Saved');}else b.disabled=false;return;}
  if(this.mode==='grown')this.gSheet();}
 // ---- fun
 // iPhones and iPads only let a page make sound after a real tap ends, so unlock audio and speech then.
 wake(){this.au();try{const c=this.ac;if(c&&c.state!=='running'){c.resume?.();const n=c.createBufferSource();n.buffer=c.createBuffer(1,1,22050);n.connect(c.destination);n.start(0);}}catch(e){}
  // Speech: say anything that was waiting (a star given by holding), or a silent word, while this tap still counts.
  try{if(window.speechSynthesis&&!this._spk){const p=this._pv&&Date.now()-this._pv[1]<5000?this._pv[0]:null;this._pv=null;if(p)this.say(...p,true);else{const u=new SpeechSynthesisUtterance(' ');u.volume=0;u.onstart=u.onend=()=>{this._spk=true;};speechSynthesis.speak(u);}}}catch(e){}}
 au(){if(this.ac)return;try{this.ac=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}
 loud(k){const q=this.snap||{};return !QUIET(q.quiet_start||'20:00',q.quiet_end||'06:00')&&this.ls(k,innerWidth>=1000);}
 note(f,t,d,g=.12,ty='triangle',to){const c=this.ac,o=c.createOscillator(),v=c.createGain(),s=c.currentTime+t;o.type=ty;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+d);v.gain.setValueAtTime(0.0001,s);v.gain.exponentialRampToValueAtTime(g,s+.015);v.gain.exponentialRampToValueAtTime(.0001,s+d);o.connect(v).connect(c.destination);o.start(s);o.stop(s+d+.05);}
 snd(n){if(!this.loud('snd'))return;this.au();if(!this.ac)return;try{this.ac.resume?.();
  if(n==='charge')this.note(240,0,.65,.05,'sine',760);
  if(n==='pop')this.note(700,0,.09,.16,'square',120);
  if(n==='star')[523,659,784,1047,1319].forEach((f,i)=>this.note(f,i*.09,.32));
  if(n==='win')[[523,0],[523,.16],[523,.32],[698,.48],[880,.8],[784,1.05],[880,1.25],[1047,1.45]].forEach(([f,t],i)=>{this.note(f,t,i===7?1.2:.3,.13);this.note(f/2,t,i===7?1.2:.3,.07,'sine');});}catch(e){}}
 voices(){try{return window.speechSynthesis?speechSynthesis.getVoices():[];}catch(e){return[];}}
 voice(){const vs=this.voices(),n=this.ls('voiceName','');return vs.find(x=>x.name===n)||vs.find(x=>x.lang==='en-GB')||null;}
 say(t,force,names,again){if(!window.speechSynthesis||!(force||this.loud('voice')))return;if(!this._spk&&!again)this._pv=[[t,force,names],Date.now()];try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(),v=this.voice();u.onstart=()=>{this._spk=true;this._pv=null;};u.lang=v?.lang||'en-GB';u.pitch=1.25;u.rate=.95;if(v)try{u.voice=v;}catch(e){}
  const map=names||(this.snap?.children||[]).filter(x=>x.say_as).map(x=>[x.chart.name,x.say_as]);u.text=map.reduce((x,[n,p])=>x.split(n).join(p),t);speechSynthesis.speak(u);}catch(e){}}
 fly(b,k){if(this.calm())return;const a=b.getBoundingClientRect(),j=this.$(`.kid[data-k="${k.id}"] .stg`)?.getBoundingClientRect();if(!j)return;const f=this.$('.fx'),d=document.createElement('div');d.className='fly';d.innerHTML=STAR;f.append(d);const x=a.left+a.width/2-35,y=a.top+a.height/2-35,X=j.left+j.width*.724-35,Y=j.top+j.height*.12;
  d.animate([{transform:`translate(${x}px,${y}px) scale(.4)`},{transform:`translate(${(x+X)/2}px,${Math.min(y,Y)-90}px) scale(1.9) rotate(260deg)`,offset:.55},{transform:`translate(${X}px,${Y}px) scale(.8) rotate(540deg)`}],{duration:850,easing:'ease-in-out'}).finished.catch(()=>{}).then(()=>d.remove());}
 balloons(n){if(this.calm())return;const f=this.$('.fx');for(let i=0;i<n;i++){const d=document.createElement('div'),c=BALL[i%BALL.length];d.className='fb';d.style.cssText=`left:${(i+.15+Math.random()*.6)/n*100-4}%;--s:${5+Math.random()*3}s;--dl:${Math.random()*1.4}s;--dx:${(Math.random()-.5)*140}px;--r:${(Math.random()-.5)*24}deg`;
   d.innerHTML=`<svg viewBox="0 0 110 170" width="110" height="170"><path d="M55 116 Q42 140 56 168" stroke="#fff" stroke-width="2.5" fill="none"/><path d="M46 122 h18 l-9 -14Z" fill="${c}"/><ellipse cx="55" cy="60" rx="46" ry="55" fill="${c}"/><ellipse cx="38" cy="36" rx="9" ry="15" fill="#fff" opacity=".55" transform="rotate(28 38 36)"/><circle cx="42" cy="62" r="5" fill="#33235c"/><circle cx="68" cy="62" r="5" fill="#33235c"/><path d="M45 76 Q55 88 65 76" stroke="#33235c" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
   d.addEventListener('pointerdown',e=>{e.stopPropagation();const r=d.getBoundingClientRect();this.snd('pop');this.conf(r.left+r.width/2,r.top+60,26);d.remove();});d.addEventListener('animationend',()=>d.remove());f.append(d);}}
 conf(x,y,n,rain){if(this.calm())return;const f=this.$('.fx');let c=f.querySelector('canvas');if(!c){c=document.createElement('canvas');f.prepend(c);}if(!this.P?.length){c.width=innerWidth;c.height=innerHeight;}this.P=this.P||[];
  for(let i=0;i<n&&this.P.length<420;i++){const a=Math.random()*6.283,s=rain?0:3+Math.random()*9;this.P.push({x:rain?Math.random()*innerWidth:x,y:rain?-20-Math.random()*innerHeight*.5:y,u:rain?(Math.random()-.5)*2:Math.cos(a)*s,v:rain?2+Math.random()*4:Math.sin(a)*s-4,r:Math.random()*6,q:(Math.random()-.5)*.3,w:9+Math.random()*11,c:BALL[(Math.random()*BALL.length)|0],l:rain?420:75});}
  if(!this._raf)this._raf=requestAnimationFrame(t=>this.step(t));}
 step(t){const c=this.$('.fx canvas'),g=c?.getContext('2d');if(!g){this._raf=0;return;}const dt=Math.min(3,(t-(this._lt||t))/16.7||1);this._lt=t;g.clearRect(0,0,c.width,c.height);
  this.P=this.P.filter(p=>{p.l-=dt;p.x+=p.u*dt;p.y+=p.v*dt;p.v=Math.min(p.v+.16*dt,7);p.r+=p.q*dt;if(p.l<=0||p.y>c.height+30)return false;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.globalAlpha=Math.min(1,p.l/25);g.fillStyle=p.c;g.fillRect(-p.w/2,-p.w/4*Math.abs(Math.cos(p.r*2))-1,p.w,p.w/2*Math.abs(Math.cos(p.r*2))+2);g.restore();return true;});
  if(this.P.length)this._raf=requestAnimationFrame(q=>this.step(q));else{this._raf=0;this._lt=0;c.remove();}}
 stopFx(){cancelAnimationFrame(this._raf);this._raf=0;this._lt=0;this.P=[];if(this.shadowRoot){this.$('.fx').innerHTML='';this.$('.pt').hidden=true;}this.q=[];}
 party(k,nw,add,got){if(this.tabs&&this.sel!==k.id){this.sel=k.id;this.shadowRoot.querySelectorAll('.kid').forEach(e=>e.classList.toggle('off',e.dataset.k!==k.id));}
  const el=this.$(`.kid[data-k="${k.id}"]`);el.classList.add('jump');el.querySelector('.tot')?.classList.add('bump');setTimeout(()=>el.classList.remove('jump'),2300);
  this.balloons(Math.min(16,9+add*2));this.snd('star');const e=nw[0];
  this.toast(nw.length===1?`${e.e} ${plural(e.n)} for ${k.name}: ${e.l}`:`${plural(add)} for ${k.name}!`,nw.length===1?{kid:k.id,id:e.id}:null);
  if(!got.length)this.say(`Well done ${k.name}! ${nw.length===1?e.l:plural(add)}!`);
  got.forEach(r=>this.q.push({k,r}));if(got.length)setTimeout(()=>this.nextParty(),1500);}
 nextParty(){const p=this.$('.pt');if(!p.hidden||!this.q.length||!this.isConnected)return;const {k,r}=this.q.shift();p.className='pt';p.style.background=(THEME[k.theme]||THEME.purple).party;
  p.innerHTML=`<div class="ry"></div><h2>${esc(k.name)} did it!</h2><svg class="bs" viewBox="-125 -140 250 270">${buddy(k.theme,k.acc)}</svg><div class="pr">${esc(r.e)}</div><p>${plural(r.n)}!<br>${esc(r.l)}</p><button data-act="yay">Yay!</button>`;p.hidden=false;this.$('.tst').hidden=true;
  this.snd('win');this.say(`Wow! ${k.name}, you did it! ${r.l}!`);this.balloons(14);this.conf(0,0,240,true);let n=0;clearInterval(this._pt);this._pt=setInterval(()=>{if(++n>40||p.hidden)return this.endParty();if(n<9)this.conf(innerWidth*Math.random(),innerHeight*(.15+Math.random()*.4),45);},900);}
 // ---- count my stars. Stars tumble out of the jar; tap each to count it back in.
 // Over 20: hundreds and tens come out as big stars first (place value), then ones.
 count(id){const k=this.k[id];if(!k)return;const t=k.total;if(!t)return this.toast(`No stars in the jar yet. Shall we get some?`);
  const parts=t<=20?[[1,t]]:[[100,Math.floor(t/100)],[10,Math.floor(t%100/10)],[1,t%10]],items=[];
  parts.forEach(([v,n])=>{for(let i=0;i<n;i++)items.push(v);});
  this._cn={k,items,done:0,total:t};const c=this.$('.cn'),th=THEME[k.theme]||THEME.purple;c.style.background=th.party;c.hidden=false;
  c.innerHTML=`<div class="cnh"><b>Let's count ${esc(k.name)}'s stars!</b><button data-act="cnx" aria-label="Close">✕</button></div><div class="cnn">0</div>
   <div class="cnp"></div><p class="cnt">${t<=20?'Tap each star to put it back in the jar':'Big stars first! Each big star is worth '+(parts[0][1]?'100':'10')}</p>
   <svg class="cnj" viewBox="0 0 240 230"><path d="M30 20 C30 44 8 46 8 74 V196 Q8 222 34 222 H206 Q232 222 232 196 V74 C232 46 210 44 210 20Z" fill="#fff" opacity=".3"/><rect class="cnf" x="12" y="220" width="216" height="0" fill="#ffcb1f" opacity=".9"/><path d="M30 20 C30 44 8 46 8 74 V196 Q8 222 34 222 H206 Q232 222 232 196 V74 C232 46 210 44 210 20Z" fill="none" stroke="#fff" stroke-width="7"/><rect x="16" y="4" width="208" height="22" rx="11" fill="#fff"/></svg>`;
  this.say(`Let's count ${k.name}'s stars!`);requestAnimationFrame(()=>this.countLay());}
 countLay(){const c=this._cn,p=this.$('.cnp');if(!c||!p)return;const r=p.getBoundingClientRect(),n=c.items.length,asp=r.width/Math.max(1,r.height);
  const cols=Math.max(1,Math.ceil(Math.sqrt(n*asp))),rows=Math.ceil(n/cols),cw=r.width/cols,ch=r.height/rows,base=Math.max(64,Math.min(130,Math.min(cw,ch)*.78));
  p.innerHTML=c.items.map((v,i)=>{const sz=v>1?Math.max(80,Math.min(cw,ch)*.95):base,x=(i%cols)*cw+cw/2+(rnd(i+3)-.5)*cw*.25-sz/2,y=Math.floor(i/cols)*ch+ch/2+(rnd(i+5)-.5)*ch*.25-sz/2;
   return `<button class="cs" data-act="cn" data-v="${v}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:${sz.toFixed(0)}px;height:${sz.toFixed(0)}px;--r:${((rnd(i)-.5)*40).toFixed(0)}deg">${STAR}${v>1?`<span>${v}</span>`:''}</button>`;}).join('');}
 countTap(b){const c=this._cn;if(!c||b._gone)return;const v=+b.dataset.v,big=Math.max(...[...this.$('.cnp').querySelectorAll('.cs')].filter(x=>!x._gone).map(x=>+x.dataset.v));
  if(v<big){b.animate?.([{transform:'translateX(-8px)'},{transform:'translateX(8px)'},{transform:'none'}],{duration:240});this.$('.cnt').textContent=`Count the big ${big}s first!`;return;}
  b._gone=true;b.classList.add('gone');c.done+=v;this.$('.cnn').textContent=c.done;this.snd('star');this.say(String(c.done));
  this.$('.cnf').setAttribute('height',(200*c.done/c.total).toFixed(1));this.$('.cnf').setAttribute('y',(220-200*c.done/c.total).toFixed(1));
  const j=this.$('.cnj').getBoundingClientRect(),a=b.getBoundingClientRect();
  if(this.calm()||!b.animate)b.remove();else b.animate([{transform:'none',opacity:1},{transform:`translate(${(j.left+j.width/2-a.left-a.width/2).toFixed(0)}px,${(j.top+j.height*.4-a.top-a.height/2).toFixed(0)}px) scale(.3)`,opacity:.6}],{duration:520,easing:'ease-in'}).finished.catch(()=>{}).then(()=>b.remove());
  if(c.done>=c.total){const k=c.k;setTimeout(()=>{if(this._cn!==c)return;this.$('.cnt').innerHTML=`${esc(k.name)} has ${plural(c.total)}! 🎉<br><button data-act="cnr">Count again</button> <button data-act="cnx">Done</button>`;
   this.say(`${plural(c.total)}! Well done ${k.name}!`);this.snd('win');this.conf(innerWidth/2,innerHeight*.4,120);},560);}}
 countEnd(){this._cn=null;const c=this.$('.cn');if(c){c.hidden=true;c.innerHTML='';}}
 endParty(){clearInterval(this._pt);this.$('.pt').hidden=true;if(this.q.length)setTimeout(()=>this.nextParty(),400);else if(this._u)this.toast('Added by mistake?',this._u);}
}
customElements.define('star-time-card',StarsCard);
window.customCards=window.customCards||[];if(!window.customCards.some(c=>c.type==='star-time-card'))window.customCards.push({type:'star-time-card',name:'Star Time',description:'Star chart for children: hold to give a star, rewards and celebrations.',preview:false});
})();