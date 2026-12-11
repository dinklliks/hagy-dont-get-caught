(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();function e(){try{return globalThis.localStorage??void 0}catch{return}}var t=[`whistle-short`,`whistle-long`,`crowd-ooh`],n={shout:null,"crowd-hush":null,caught:`crowd-ooh`,whistle:`whistle-short`,"red-card":`whistle-long`,banked:null,"final-whistle":`whistle-long`,foul:`crowd-ooh`,mom:`crowd-ooh`,glint:null,blame:`whistle-short`,flag:null,heard:null,var:null},r=`hagy:muted`,i=e=>e.replace(/\/*$/,`/`);function a(e,t){return`${i(t)}sounds/generic/${e}.wav`}function o(e,t){return`${i(t)}sounds/voices/${e.trim().replace(/^\/+/,``)}`}function s(e){try{return e?.getItem(r)===`true`}catch{return!1}}function c(e,t){try{t?.setItem(r,String(e))}catch{}}function l(e,t,r){let i=t[e]?.trim();if(i){let e=r(i);if(e===`ready`||e===`loading`)return{kind:`voice`,file:i}}let a=n[e];return a?{kind:`generic`,name:a}:null}function u(e,t,n){let r=[];e.player.kind!==`shouting`&&t.player.kind===`shouting`&&r.push(`shout`);for(let e of n)switch(e.type){case`warning`:r.push(`crowd-hush`);break;case`caught`:e.reason===`loud`&&r.push(`heard`),r.push(`caught`);break;case`card`:r.push(e.card===`red`?`red-card`:`whistle`);break;case`banked`:e.points>0&&r.push(`banked`);break;case`foul`:r.push(`foul`);break;case`snitch`:r.push(`mom`);break;case`glint`:r.push(`glint`);break;case`blame`:r.push(`blame`);break;case`flag`:r.push(`flag`);break;case`varCheck`:r.push(`var`);break;case`matchOver`:e.result===`survived`&&r.push(`final-whistle`)}return r}function d(e=m()){let n=s(e.storage),r,i=!1,u={},d=new Map,f=(e,t)=>{e.decoded=e.data.then(async n=>{if(n)try{e.buffer=await t.decode(n),e.status=`ready`}catch(t){e.status=`failed`,console.warn(`Sound failed to decode:`,t)}})},p=t=>{if(d.has(t))return;let n={status:`loading`,data:Promise.resolve(void 0)};n.data=e.fetch(t).then(e=>{if(!e.ok)throw Error(`${e.status}`);return e.arrayBuffer()}).catch(e=>{n.status=`failed`,console.warn(`Sound failed to load:`,t,e)}),d.set(t,n),r&&f(n,r)},h=t=>t.kind===`voice`?o(t.file,e.base):a(t.name,e.base),g=t=>d.get(o(t,e.base))?.status,_=()=>{if(!r&&(r=e.createEngine(),r)){r.setMuted(n);for(let e of d.values())f(e,r)}};return{start(){if(!i){i=!0,e.ignoreSilentSwitch();for(let n of t)p(a(n,e.base));e.onFirstGesture(_)}},loadVoices(t){u={...t};for(let t of Object.values(u))t?.trim()&&p(o(t,e.base))},play(t){let i=e.now(),a=()=>{if(n||!r)return;let o=l(t,u,g),s=o&&d.get(h(o));if(s){if(s.status===`ready`)return r.play(s.buffer);s.status===`loading`&&s.decoded?.then(()=>{s.status!==`loading`&&e.now()-i<=1e3&&a()})}};a()},isMuted:()=>n,setMuted(t){n=t,c(t,e.storage),r?.setMuted(t)}}}function f(){let e=navigator.audioSession;if(e)try{e.type=`playback`}catch{}}function p(){if(typeof AudioContext>`u`)return;let e=new AudioContext,t=e.createDynamicsCompressor(),n=e.createGain();return n.connect(t).connect(e.destination),e.resume().catch(()=>{}),{decode:t=>e.decodeAudioData(t),play(t){e.state!==`running`&&e.resume().catch(()=>{});let r=e.createBufferSource();r.buffer=t,r.connect(n),r.start()},setMuted(t){n.gain.setValueAtTime(+!t,e.currentTime)}}}function m(){return{base:`/hagy-dont-get-caught/`,storage:e(),fetch:e=>fetch(e),createEngine:p,onFirstGesture(e){let t=[`touchend`,`click`,`keydown`],n=()=>{for(let e of t)window.removeEventListener(e,n,!0);e()};for(let e of t)window.addEventListener(e,n,!0)},ignoreSilentSwitch:f,now:()=>performance.now()}}var h={hagyPhoto:null,voices:{},quotes:[`ראיתי הכול. אני תמיד רואה הכול.`,`עוד מילה אחת ואתה בחוץ.`,`מי אמר את זה? מי?!`,`אני שופט, לא חבר שלכם.`,`שקט במגרש!`,`אל תסתכל עליי ככה.`],venues:[`הפארק ליד הבית`,`מגרש השכונה`,`אצטדיון החוץ`,`הדרבי הגדול`,`מגרש הבוץ`,`משחק ההכרעה`,`חצי הגמר`,`גמר הגביע`],nicknames:[`הטנק`,`הנסיך`,`בננה`,`הקיר`,`פיצה`,`המהיר`]},g=3e3,_=6e4,v=1e3,y={notLooking:{min:4e3,max:7e3},warning:1500,turning:400,watching:{min:1500,max:2500},turningBack:400},ee=[`watching`,`mirror`],te=3e3,ne=1500,re=2500,ie=5e3,b=2e3,x=1500,ae=2e3,oe=2e4,se=.92,S=8e3,C=[{number:1,title:`משחק ידידות`,newThing:`החזיקו כדי לצעוק "חאגאי", והחליקו כדי להיראות תמימים כשהוא מסתובב.`,config:{length:_,referee:y},stars:{two:800,three:1400}},{number:2,title:`ליגת השכונה`,newThing:`הקישו על יריב כדי לעשות לו עבירה ולקבל נקודות מיד. אבל הוא נשאר על הדשא 3 שניות, ואם חאגאי רואה אותו, זה כרטיס.`,config:{length:_,referee:{notLooking:{min:3500,max:6500},warning:1300,turning:400,watching:{min:1500,max:2500},turningBack:400},opponents:3},stars:{two:1100,three:2e3}},{number:3,title:`משחק חוץ`,newThing:`לפעמים חאגאי רק עושה כאילו הוא מסתובב, וחוזר מהר לצד השני. אי אפשר לדעת מראש, אז תמיד תיראו תמימים.`,config:{length:_,referee:{notLooking:{min:3200,max:6e3},warning:1200,turning:400,watching:{min:1500,max:2500},turningBack:400,fakeTurn:{chance:.35,duration:700}},opponents:3},stars:{two:1e3,three:1900}},{number:4,title:`הדרבי`,newThing:`אמא של חאגאי ביציע. כשהיא מורידה את הטלפון היא מסתכלת, ואם היא תופסת אתכם היא צועקת לו והוא מסתובב מהר. מיד תיראו תמימים.`,config:{length:_,referee:{notLooking:{min:3200,max:6e3},warning:1200,turning:400,watching:{min:1500,max:2500},turningBack:400,fakeTurn:{chance:.3,duration:700}},opponents:3,mom:{away:{min:3e3,max:6e3},warning:1e3,watching:{min:1500,max:2500},spin:600}},stars:{two:900,three:1700}},{number:5,title:`משחק בגשם`,newThing:`חאגאי עם משקפי שמש עם מראה: כשהם מנצנצים הוא רואה מאחוריו, אז מיד תיראו תמימים. ואם נתפסתם, הקישו מהר על חבר והוא יקבל את הכרטיס במקומכם. פעמיים במשחק.`,config:{length:_,referee:{notLooking:{min:3200,max:6e3},warning:1200,turning:400,watching:{min:1500,max:2500},turningBack:400,fakeTurn:{chance:.3,duration:700},sunglasses:{chance:.3,glint:800,look:1e3}},opponents:3,mom:{away:{min:3e3,max:6e3},warning:1e3,watching:{min:1500,max:2500},spin:600},teammates:2},stars:{two:850,three:1600}},{number:6,title:`הכרעת הליגה`,newThing:`קוון על הקו. כשהוא מסובב את הראש למגרש הוא עומד להסתכל, ואם הוא תופס אתכם הוא מרים דגל וזה כרטיס, גם כשחאגאי עם הגב.`,config:{length:_,referee:{notLooking:{min:3200,max:6e3},warning:1200,turning:400,watching:{min:1500,max:2500},turningBack:400,fakeTurn:{chance:.3,duration:700},sunglasses:{chance:.3,glint:800,look:1e3}},opponents:3,mom:{away:{min:3e3,max:6e3},warning:1e3,watching:{min:1500,max:2500},spin:600},teammates:2,linesman:{away:{min:4e3,max:7e3},warning:1e3,watching:{min:1200,max:2e3},flag:1e3}},stars:{two:800,three:1500}},{number:7,title:`חצי הגמר`,newThing:`חאגאי שומע! מד הרעש מתמלא כל עוד צועקים. אם הוא עובר את הקו, אתם נתפסים גם כשחאגאי עם הגב. שחררו לפני הקו.`,config:{length:_,referee:{notLooking:{min:3200,max:6e3},warning:1200,turning:400,watching:{min:1500,max:2500},turningBack:400,fakeTurn:{chance:.3,duration:700},sunglasses:{chance:.3,glint:800,look:1e3}},opponents:3,mom:{away:{min:3e3,max:6e3},warning:1e3,watching:{min:1500,max:2500},spin:600},teammates:2,linesman:{away:{min:4e3,max:7e3},warning:1e3,watching:{min:1200,max:2e3},flag:1e3},ears:{limit:3e3}},stars:{two:750,three:1400}},{number:8,title:`גמר הגביע`,newThing:`VAR! אחרי כמה שניות של שקט עולה שלט VAR ובודק את 5 השניות האחרונות. עבירה או צעקה ארוכה שיימצאו שם יביאו כרטיס מאוחר. חזרו לצעוק או לעשות עבירה לפני השידור החוזר, וזה מתבטל.`,config:{length:_,referee:{notLooking:{min:3200,max:6e3},warning:1200,turning:400,watching:{min:1500,max:2500},turningBack:400,fakeTurn:{chance:.3,duration:700},sunglasses:{chance:.3,glint:800,look:1e3}},opponents:3,mom:{away:{min:3e3,max:6e3},warning:1e3,watching:{min:1500,max:2500},spin:600},teammates:2,linesman:{away:{min:4e3,max:7e3},warning:1e3,watching:{min:1200,max:2e3},flag:1e3},ears:{limit:3e3},var:{quiet:re,window:ie,sign:b,replay:x,longShout:ae}},stars:{two:700,three:1300}}];function w(e){return C.find(t=>t.number===e)}function T(e){return w(e.number+1)}function E(e){return Math.min(1+1*e/1e3,5)}function ce(e){let t=e/1e3,n=Math.min(t,4),r=t-n;return 10*(+n+1*n*n/2+5*r)}function le(e){switch(e){case`up`:return`stretch`;case`down`:return`shoe`;case`left`:case`right`:return`whistle`}}function ue(e){return e.kind===`shouting`?Math.round(e.unbanked):null}function de(e){return e.kind!==`shouting`}function fe(e){return e.kind!==`shouting`}function pe(e,t){switch(t.type){case`shoutStart`:return e.kind===`shouting`?{player:e,banked:null}:{player:{kind:`shouting`,held:0,unbanked:0},banked:null};case`shoutEnd`:return e.kind===`shouting`?{player:{kind:`idle`},banked:ue(e)}:{player:e,banked:null};case`swipe`:return{player:{kind:`innocent`,pose:le(t.direction)},banked:ue(e)};case`foul`:return{player:de(e)?{kind:`idle`}:e,banked:null};case`blame`:return{player:e,banked:null}}}function me(e,t){if(e.kind!==`shouting`)return e;let n=e.held+t;return{kind:`shouting`,held:n,unbanked:ce(n)}}function D(e){switch(e.kind){case`innocent`:return null;case`shouting`:return`shouting`;case`idle`:return`notInnocent`}}function he(e,t){return e.kind===`shouting`&&e.held>t}var O=[`notLooking`,`warning`,`turning`,`watching`,`turningBack`];function k(e,t,n){switch(e){case`notLooking`:return n.int(t.notLooking.min,t.notLooking.max);case`warning`:return t.warning;case`turning`:return t.turning;case`watching`:return n.int(t.watching.min,t.watching.max);case`turningBack`:return t.turningBack;case`fakeTurn`:return t.fakeTurn?.duration??0;case`spinning`:return t.turning;case`glint`:return t.sunglasses?.glint??0;case`mirror`:return t.sunglasses?.look??0}}function ge(e){return e===`fakeTurn`||e===`mirror`?`notLooking`:e===`spinning`?`watching`:e===`glint`?`mirror`:O[(O.indexOf(e)+1)%O.length]}function _e(e,t,n){return e===`warning`&&t.fakeTurn&&n.chance(t.fakeTurn.chance)?`fakeTurn`:e===`notLooking`&&t.sunglasses&&n.chance(t.sunglasses.chance)?`glint`:ge(e)}function ve(e,t){let n=e.notLooking.min+e.warning+e.turning+e.watching.min+e.turningBack,r=e.fakeTurn?e.notLooking.min+e.warning+e.fakeTurn.duration:1/0,{sunglasses:i}=e,a=i?e.notLooking.min+i.glint+i.look:1/0;if(n<=0||r<=0||a<=0)throw Error(`referee: cycle must take some time`);return{phase:`notLooking`,elapsed:0,duration:k(`notLooking`,e,t)}}function ye(e){return{phase:`spinning`,elapsed:0,duration:e}}function be(e,t,n,r,i){let{phase:a,elapsed:o,duration:s}=e,c=[],l=n;for(;a!==i&&l>=s-o;)l-=s-o,a=_e(a,t,r),o=0,s=k(a,t,r),c.push(a);return{referee:{phase:a,elapsed:Math.min(o+l,s),duration:s},entered:c}}var xe=[`away`,`warning`,`watching`];function Se(e,t,n){switch(e){case`away`:return n.int(t.away.min,t.away.max);case`warning`:return t.warning;case`watching`:return n.int(t.watching.min,t.watching.max)}}function Ce(e){let t=xe.indexOf(e);return t<0?`away`:xe[(t+1)%xe.length]}function we(e){return e===`watching`}function Te(e,t,n=`watcher`){if(e.away.min+e.warning+e.watching.min<=0)throw Error(`${n}: cycle must take some time`);return{phase:`away`,elapsed:0,duration:Se(`away`,e,t)}}function Ee(e,t,n,r){let i=e.phase,{elapsed:a,duration:o}=e,s=[],c=n;for(;c>=o-a;){c-=o-a;let e=Ce(i);i=e,a=0,o=Se(e,t,r),s.push(e)}return{watcher:{phase:i,elapsed:a+c,duration:o},entered:s}}var De=[`notLooking`,`fakeTurn`];function Oe(e){return we(e)}function ke(e,t){return Te(e,t,`mom`)}function Ae(e,t,n,r){let{watcher:i,entered:a}=Ee(e,t,n,r);return{mom:i,entered:a}}function je(e){return{phase:`snitching`,elapsed:0,duration:e.spin}}function Me(e){return we(e)}function Ne(e,t){return Te(e,t,`linesman`)}function Pe(e,t,n,r){let{watcher:i,entered:a}=Ee(e,t,n,r);return{linesman:i,entered:a}}function Fe(e){return{phase:`flagging`,elapsed:0,duration:e.flag}}function Ie(){return{phase:`off`,quiet:0,elapsed:0,duration:0,record:[],found:null}}function Le(e,t){return{...e,record:[...e.record,t]}}function Re(e){return e.phase===`replay`?e:{...e,phase:`off`,quiet:0,elapsed:0,duration:0,found:null}}function ze(e,t,n){for(let r=e.length-1;r>=0;r--){let i=e[r];if(!(i.at>t))return t-i.at<n?i:null}return null}function Be(e,t,n,r,i){let{phase:a,quiet:o,elapsed:s,duration:c,found:l}=e,u=[],d=n;if(a===`off`){let n=t.quiet-o;if(i)o=0,d=0;else if(n>=0&&d>=n){let i=ze(e.record,r-(d-n),t.window);i===null?(o+=d,d=0):(a=`sign`,o=t.quiet,s=0,c=t.sign,l=i,d-=n,u.push(`sign`))}else o+=d,d=0}if(a===`sign`&&(d>=c-s?(d-=c-s,a=`replay`,s=0,c=t.replay,u.push(`replay`)):(s+=d,d=0)),a===`replay`){if(d>=c-s){let e=Ie();return{var:i?e:{...e,quiet:d-(c-s)},entered:u,verdict:l}}s+=d}let f=e.record.filter(e=>r-e.at<t.window);return{var:{phase:a,quiet:o,elapsed:s,duration:c,record:f,found:l},entered:u,verdict:null}}function Ve(e){return ee.includes(e)}function He(e,t,n={}){let r=e.teammates??0;return{elapsed:0,score:0,yellows:0,result:null,referee:ve(e.referee,t),player:{kind:`idle`},opponents:Array.from({length:e.opponents??0},()=>({down:0})),mom:e.mom?ke(e.mom,t):null,linesman:e.linesman?Ne(e.linesman,t):null,teammates:Array.from({length:r},()=>({card:null})),blame:r>0?{left:2,pending:null,window:0}:null,var:e.var?Ie():null,wasted:e.timeWasting?0:null,grace:0,tutorial:n.tutorial?`shout`:null}}function Ue(e,t){return e===`swipe`&&t===`turning`?`look`:e===`look`&&t===`turningBack`?null:e}function We(e){return D(e.player)??(e.opponents.some(e=>e.down>0)?`evidence`:null)}function Ge(e){return e!==void 0&&e.card!==`red`}function Ke(e,t,n,r,i){if(e.result!==null)return{state:e,events:[]};let a=[],{score:o,yellows:s,player:c,opponents:l,mom:u,linesman:d,teammates:f,blame:p,grace:m,tutorial:h}=e,g=e.var,_=e.wasted,y=null,ee=e=>{s+=1,m=v,a.push({type:`card`,card:e}),e===`red`&&(y=`sentOff`)},re=()=>{if(p===null||p.pending===null)return;let e=p.pending;p={...p,pending:null,window:0},ee(e)},ie=n=>{if(n.type===`blame`){let e=n.teammate;if(p===null||p.pending===null||!fe(c)||!Ge(f[e]))return;let t=p.pending;f=f.map((n,r)=>r===e?{card:t}:n),p={left:p.left-1,pending:null,window:0},m=v,a.push({type:`blame`,teammate:e,card:t});return}if(n.type===`foul`){let t=n.opponent;if(!de(c)||l[t]?.down!==0)return;c=pe(c,n).player,l=l.map((e,n)=>n===t?{down:te}:e),o+=50,a.push({type:`foul`,opponent:t,points:50}),g!==null&&(g=Re(Le(g,{at:e.elapsed,offence:`foul`}))),_!==null&&(_=0);return}let r=c,i=pe(c,n);c=i.player,h===`shout`&&c.kind===`shouting`&&(h=`swipe`),_!==null&&c.kind===`shouting`&&(_=0),g!==null&&t.var&&(r.kind!==`shouting`&&c.kind===`shouting`&&(g=Re(g)),r.kind===`shouting`&&c.kind!==`shouting`&&r.held>t.var.longShout&&(g=Le(g,{at:e.elapsed,offence:`longShout`}))),i.banked!==null&&(o+=i.banked,a.push({type:`banked`,points:i.banked}))};for(let e of n)ie(e);let b=Math.min(r,t.length-e.elapsed),x=e.elapsed+b;if(c=me(c,b),l.some(e=>e.down>0)&&(l=l.map(e=>({down:Math.max(0,e.down-b)}))),m=Math.max(0,m-b),p!==null&&p.pending!==null){let e=Math.max(0,p.window-b);e>0?p={...p,window:e}:re()}let ae=h===`shout`?0:b,oe=h===`swipe`&&c.kind!==`innocent`?`warning`:void 0,se=be(e.referee,t.referee,ae,i,oe),{referee:S}=se,{entered:C}=se;for(let e of C)e===`warning`&&a.push({type:`warning`}),e===`glint`&&a.push({type:`glint`}),h=Ue(h,e);let w=!1;if(u!==null&&t.mom){let e=Ae(u,t.mom,b,i);w=Oe(u.phase)||e.entered.some(Oe),u=e.mom}let T=!1;if(d!==null&&t.linesman){let e=Pe(d,t.linesman,b,i);T=Me(d.phase)||e.entered.some(Me),d=e.linesman}let E=null;if(g!==null&&t.var){let e=Be(g,t.var,b,x,c.kind===`shouting`);g=e.var,E=e.verdict,e.entered.includes(`sign`)&&a.push({type:`varCheck`})}_!==null&&(c.kind===`shouting`?_=0:e.referee.phase===`notLooking`&&(_+=b));let ce=_!==null&&t.timeWasting!==void 0&&_>=t.timeWasting.limit,le=Ve(e.referee.phase)||C.some(Ve),ue=t.ears!==void 0&&he(c,t.ears.limit),D=We({player:c,opponents:l}),O=p!==null&&p.pending!==null,k=null;y===null&&m===0&&!O&&(le&&D!==null?k={reason:D,by:`hagy`}:ue?k={reason:`loud`,by:`hagy`}:T&&D!==null?k={reason:D,by:`linesman`}:E===null?ce&&(k={reason:`wasting`,by:`hagy`}):k={reason:`var`,by:`var`});let ge=k!==null;if(k!==null){k.by===`linesman`&&t.linesman&&(d=Fe(t.linesman),a.push({type:`flag`,reason:k.reason})),k.by===`var`&&E!==null&&a.push({type:`var`,offence:E.offence}),c={kind:`idle`},l=l.map(()=>({down:0})),g!==null&&(g=Ie()),_!==null&&(_=0),a.push({type:`caught`,reason:k.reason});let e=s+1>=2?`red`:`yellow`;p!==null&&p.left>0&&f.some(Ge)?p={...p,pending:e,window:ne}:ee(e)}return!ge&&y===null&&w&&D!==null&&t.mom&&De.includes(S.phase)&&(S=ye(t.mom.spin),u=je(t.mom),a.push({type:`snitch`,reason:D})),y===null&&x>=t.length&&(re(),y===null&&(ie({type:`shoutEnd`}),y=`survived`)),y!==null&&a.push({type:`matchOver`,result:y}),{state:{elapsed:x,score:o,yellows:s,result:y,referee:S,player:c,opponents:l,mom:u,linesman:d,teammates:f,blame:p,var:g,wasted:_,grace:m,tutorial:h},events:a}}var qe=`הארכה`,Je=`כל הטריקים ביחד, ומהר יותר ויותר. אין שעון: משחקים עד האדום. ואל תבזבזו זמן: שקט ארוך מדי כשחאגאי עם הגב זה צהוב.`,Ye=w(8).config;function Xe(e){return Math.min(8,Math.max(0,Math.floor(e/oe)))}function Ze(e){return se**e}function A(e,t,n=0){return Math.max(Math.min(e,n),Math.round(e*t))}function j(e,t){return{min:A(e.min,t),max:A(e.max,t)}}function Qe(e,t){return{...e,away:j(e.away,t),warning:A(e.warning,t,500),watching:j(e.watching,t)}}function $e(e){let t=Ze(e),{referee:n,mom:r,linesman:i}=Ye;return{...Ye,length:1/0,referee:{...n,notLooking:j(n.notLooking,t),warning:A(n.warning,t,500),turning:A(n.turning,t),watching:j(n.watching,t),turningBack:A(n.turningBack,t),fakeTurn:n.fakeTurn&&{...n.fakeTurn,duration:A(n.fakeTurn.duration,t)},sunglasses:n.sunglasses&&{...n.sunglasses,glint:A(n.sunglasses.glint,t,500),look:A(n.sunglasses.look,t)}},mom:r&&{...Qe(r,t),spin:A(r.spin,t,500)},linesman:i&&{...Qe(i,t),flag:A(i.flag,t)},timeWasting:{limit:A(S,t)}}}var et=Array.from({length:9},(e,t)=>$e(t));function tt(e){return et[Xe(e)]}function nt(e){return He(tt(0),e)}function rt(e){let t=e>>>0,n=()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296};return{next:n,range:(e,t)=>e+n()*(t-e),int:(e,t)=>e+Math.floor(n()*(t-e+1)),chance:e=>n()<e,pick:e=>{if(e.length===0)throw Error(`pick: empty list`);return e[Math.floor(n()*e.length)]}}}function it(){return Math.floor(Math.random()*4294967296)}function at(e,t){return Math.abs(e)>Math.abs(t)?e>0?`right`:`left`:t>0?`down`:`up`}function ot(e=30){let t=new Map;function n(){for(let e of t.values())if(e.shouting)return e}function r(e,n){let r=t.get(e);return t.delete(e),r===void 0?null:r.shouting?{type:`shoutEnd`}:!n||r.spent?null:r.opponent===null?r.teammate===null?null:{type:`blame`,teammate:r.teammate}:{type:`foul`,opponent:r.opponent}}return{down(e){if(t.has(e.id))return null;let r=e.onButton&&n()===void 0,i=e.onButton?null:e.opponent??null,a=e.onButton||i!==null?null:e.teammate??null;return t.set(e.id,{startX:e.x,startY:e.y,shouting:r,spent:!1,opponent:i,teammate:a}),r?{type:`shoutStart`}:null},move(r){let i=t.get(r.id);if(i===void 0||i.spent)return null;let a=r.x-i.startX,o=r.y-i.startY,s=Math.hypot(a,o)>=e,c=i.shouting&&!r.onButton;if(!s&&!c)return null;i.spent=!0;let l=n();return l!==void 0&&(l.shouting=!1),{type:`swipe`,direction:at(a,o)}},up:e=>r(e,!0),cancel:e=>r(e,!1),tracking:e=>t.has(e)}}function st(e){let{surface:t,button:n,send:r,opponentAt:i,teammateAt:a}=e,o=ot(e.swipeDistance),s=e=>{e!==null&&r(e)},c=(e,t)=>{let r=n.getBoundingClientRect();return e>=r.left&&e<=r.right&&t>=r.top&&t<=r.bottom},l=(e,t,n=null,r=null)=>({id:e.pointerId,x:e.clientX,y:e.clientY,onButton:t,opponent:n,teammate:r}),u={pointerdown(e){if(e.pointerType===`mouse`&&e.button!==0||(e.preventDefault(),o.tracking(e.pointerId)))return;try{t.setPointerCapture(e.pointerId)}catch{}let r=n.contains(e.target),c=r?null:i?.(e.target)??null,u=r||c!==null?null:a?.(e.target)??null;s(o.down(l(e,r,c,u)))},pointermove(e){o.tracking(e.pointerId)&&s(o.move(l(e,c(e.clientX,e.clientY))))},pointerup(e){s(o.up(e.pointerId))},pointercancel(e){s(o.cancel(e.pointerId))},lostpointercapture(e){s(o.cancel(e.pointerId))},contextmenu(e){e.preventDefault()}};for(let[e,n]of Object.entries(u))t.addEventListener(e,n);return()=>{for(let[e,n]of Object.entries(u))t.removeEventListener(e,n)}}var ct=`Space`,lt=[`Digit1`,`Digit2`,`Digit3`],ut=[`KeyQ`,`KeyW`],dt={ArrowUp:`up`,ArrowDown:`down`,ArrowLeft:`left`,ArrowRight:`right`};function ft(e){return e===ct||mt(e)!==void 0||lt.includes(e)||ut.includes(e)}function pt(e){return e.ctrlKey||e.metaKey||e.altKey}function mt(e){return Object.hasOwn(dt,e)?dt[e]:void 0}function ht(e,t){if(e===`down`&&(t.repeat||pt(t)))return null;if(t.code===ct)return{type:e===`down`?`shoutStart`:`shoutEnd`};let n=mt(t.code);if(e===`down`&&n!==void 0)return{type:`swipe`,direction:n};let r=lt.indexOf(t.code);if(e===`down`&&r>=0)return{type:`foul`,opponent:r};let i=ut.indexOf(t.code);return e===`down`&&i>=0?{type:`blame`,teammate:i}:null}function gt(e,t=window){let n=t=>n=>{if(!ft(n.code)||t===`down`&&pt(n))return;n.preventDefault();let r=ht(t,n);r!==null&&e(r)},r=n(`down`),i=n(`up`);return t.addEventListener(`keydown`,r),t.addEventListener(`keyup`,i),()=>{t.removeEventListener(`keydown`,r),t.removeEventListener(`keyup`,i)}}function _t(){return{requestFrame:e=>requestAnimationFrame(e),cancelFrame:e=>cancelAnimationFrame(e),document,window}}function vt(e,t){return Math.min(50,Math.max(0,t-e))}function yt(e){return Math.ceil(e/1e3)}var bt=[[`window`,`blur`],[`window`,`pagehide`],[`document`,`visibilitychange`]];function xt(e,t={}){let n=t.host??_t(),r=t.onStatus??(()=>{}),i={kind:`stopped`},a=[],o=null,s=null,c=0;function l(e){i=e,r(e)}function u(){o===null&&(o=n.requestFrame(f))}function d(){o!==null&&n.cancelFrame(o),o=null,s=null}function f(t){o=null;let n=s===null?0:vt(s,t);if(s=t,i.kind===`running`){let t=a;a=[],e(n,t)}else i.kind===`countdown`&&(c-=n,c<=0?l({kind:`running`}):yt(c)!==i.count&&l({kind:`countdown`,count:yt(c)}));(i.kind===`running`||i.kind===`countdown`)&&u()}let p=()=>{n.document.hidden&&_.pause()},m=()=>_.pause(),h=e=>e===`visibilitychange`?p:m,_={start(){if(i.kind===`stopped`){a=[];for(let[e,t]of bt)n[e].addEventListener(t,h(t));l({kind:`running`}),u()}},stop(){if(i.kind!==`stopped`){d(),a=[];for(let[e,t]of bt)n[e].removeEventListener(t,h(t));l({kind:`stopped`})}},pause(){if(i.kind===`running`||i.kind===`countdown`){if(d(),i.kind===`running`){let t=[...a,{type:`shoutEnd`}];a=[],e(0,t)}_.status().kind!==`stopped`&&l({kind:`paused`})}},resume(){i.kind===`paused`&&(c=g,l({kind:`countdown`,count:yt(c)}),u())},input(e){i.kind===`running`&&a.push(e)},status:()=>i};return _}function St(e,t,n){return e===`survived`?t>=n.three?3:t>=n.two?2:1:0}var M=`hagy:v1`,Ct=`chagai:v1`,wt={stars:{},bestEndless:null,tutorialSeen:!1};function Tt(e,t){try{let n=e?.getItem(t);if(!n)return{};let r=JSON.parse(n);return Et(r)?r:{}}catch{return{}}}function Et(e){return typeof e==`object`&&!!e&&!Array.isArray(e)}function Dt(e){let t={};if(!Et(e))return t;for(let[n,r]of Object.entries(e)){let e=Number(n);!Number.isInteger(e)||e<1||typeof r!=`number`||!Number.isInteger(r)||r<1||r>3||(t[e]=r)}return t}function Ot(e){return typeof e==`number`&&Number.isFinite(e)&&e>=0?e:null}function kt(e){let t=Tt(e,M);return{stars:Dt(t.stars),bestEndless:Ot(t.bestEndless),tutorialSeen:t.tutorialSeen===!0}}function At(e,t){try{let{stars:n,bestEndless:r,tutorialSeen:i}=t,a={...Tt(e,M),stars:n,bestEndless:r,tutorialSeen:i};e?.setItem(M,JSON.stringify(a))}catch{}}function jt(e){try{e?.removeItem(M)}catch{}return wt}function Mt(e,t,n){return n<=(e.stars[t]??0)?e:{...e,stars:{...e.stars,[t]:n}}}function Nt(e,t){return e.bestEndless!==null&&t<=e.bestEndless?e:{...e,bestEndless:t}}function Pt(e,t){return t<=1||(e.stars[t-1]??0)>0}function Ft(e,t){return t.findLast(t=>Pt(e,t.number))??t[0]}function It(e,t){return(e.stars[t]??0)>0}function Lt(e){return Object.keys(e.stars).length>0||e.bestEndless!==null||e.tutorialSeen}function Rt(e){let t=Tt(e,Ct).yellow;return typeof t==`number`&&Number.isInteger(t)&&t>0?t:0}var zt=`
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path class="speaker" d="M4 9 H8 L13 5 V19 L8 15 H4Z" />
  <path class="waves" d="M16 9 Q18.5 12 16 15 M18.5 6.5 Q23 12 18.5 17.5" />
  <path class="cross" d="M16 9 L22 15 M22 9 L16 15" />
</svg>`;function Bt(e,t=``){let n=document.createElement(`button`);n.type=`button`,n.className=`mute-button ${t}`.trim(),n.innerHTML=zt,e&&n.addEventListener(`click`,e);let r=e=>{n.setAttribute(`aria-pressed`,String(e)),n.setAttribute(`aria-label`,e?`הפעלת קול`:`השתקה`)};return r(!1),{el:n,setMuted:r}}var Vt=1e4,Ht=.75;function Ut(e){let t=Math.max(0,Math.ceil(e/1e3));return`${Math.floor(t/60)}:${String(t%60).padStart(2,`0`)}`}function N(e){let t=Math.max(0,Math.floor(e/1e3));return`${Math.floor(t/60)}:${String(t%60).padStart(2,`0`)}`}function Wt(e){return Array.from({length:2},(t,n)=>n>=e?`empty`:n===1?`red`:`yellow`)}function Gt(e){return Array.from({length:2},(t,n)=>n<e?`left`:`used`)}function Kt(e,t){let n=e.kind===`shouting`?e.held:0;return{fill:t>0?Math.min(1,n*Ht/t):+(n>0),level:n>t?`over`:n>0&&n>=t*.7?`near`:`quiet`}}function qt(e,t){let n=t>0?Math.min(1,e/t):1;return{fill:n,level:n>=.6?`near`:`calm`}}function Jt(e,t){let n=t.length-e.elapsed,{player:r}=e,i=r.kind===`shouting`;return{score:String(e.score),clock:Number.isFinite(t.length)?Ut(n):N(e.elapsed),lowTime:n<=Vt,cards:Wt(e.yellows),blames:e.blame?Gt(e.blame.left):[],blameOpen:e.blame?.pending!=null,ears:t.ears?Kt(r,t.ears.limit):null,wasting:t.timeWasting&&e.wasted!==null?qt(e.wasted,t.timeWasting.limit):null,multiplier:i?`×${E(r.held).toFixed(1)}`:null,pending:i?`+${Math.floor(r.unbanked)}`:null}}var Yt=`
<svg viewBox="0 0 24 24" aria-hidden="true">
  <rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" />
</svg>`,Xt=`
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M8 3 L4 5 L1 10 L5 12 L6 10 L6 21 L18 21 L18 10 L19 12 L23 10 L20 5 L16 3 Q12 6 8 3Z" />
</svg>`,Zt=`
<div class="hud-top">
  <div class="hud-buttons">
    <button type="button" class="hud-button hud-pause" aria-label="השהיה">${Yt}</button>
  </div>
  <div class="hud-middle">
    <div class="hud-clock" dir="ltr" role="timer" aria-label="זמן"></div>
    <div class="hud-tally">
      <div class="hud-cards" aria-label="כרטיסים"></div>
      <div class="hud-blames" data-open="false" aria-label="האשמות" hidden></div>
    </div>
    <div class="hud-wasting" data-level="calm" aria-hidden="true" hidden>
      <span class="hud-wasting-icon">
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M6 2.5 H18 M6 21.5 H18 M7.5 2.5 Q7.5 9 12 12 Q16.5 9 16.5 2.5 M7.5 21.5 Q7.5 15 12 12 Q16.5 15 16.5 21.5" />
</svg></span>
      <span class="hud-wasting-meter"><span class="hud-wasting-fill"></span></span>
    </div>
  </div>
  <div class="hud-score-box">
    <div class="hud-score" dir="ltr" aria-label="נקודות"></div>
    <div class="hud-score-label">נקודות</div>
  </div>
</div>
<div class="hud-multiplier" dir="ltr" aria-hidden="true">
  <span class="hud-mult"></span><span class="hud-pending"></span>
</div>
<div class="hud-ears" data-level="quiet" aria-hidden="true" hidden>
  <span class="hud-ears-icon">
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M7 10 Q7 2 14 2 Q20 2 20 9 Q20 13 16.5 15 Q14.5 16.5 14.5 19 Q14.5 22.5 11 22.5 Q8.5 22.5 8 20" />
  <path d="M11 10 Q11 6.5 14 6.5 Q16.5 6.5 16.5 9.5 Q16.5 11.5 14 12.5" />
</svg></span>
  <span class="hud-ears-meter"><span class="hud-ears-fill"></span><span class="hud-ears-mark"></span></span>
</div>`;function Qt(e={}){let t=document.createElement(`div`);t.className=`hud`,t.innerHTML=Zt;let n=e=>t.querySelector(e),r=n(`.hud-pause`),i=Bt(e.onMute,`hud-button hud-mute`),a=i.el;r.after(a);let o=n(`.hud-clock`),s=n(`.hud-score`),c=n(`.hud-multiplier`),l=n(`.hud-mult`),u=n(`.hud-pending`),d=n(`.hud-cards`),f=Wt(0).map(()=>{let e=document.createElement(`span`);return e.className=`hud-card`,d.append(e),e});for(let e of f)e.addEventListener(`animationend`,()=>e.classList.remove(`is-new`));let p=n(`.hud-blames`),m=Gt(0).map(()=>{let e=document.createElement(`span`);return e.className=`hud-blame`,e.innerHTML=Xt,p.append(e),e}),h=n(`.hud-ears`);h.style.setProperty(`--ears-mark`,String(Ht)),h.addEventListener(`animationend`,()=>h.classList.remove(`is-heard`));let g=n(`.hud-wasting`);g.addEventListener(`animationend`,()=>g.classList.remove(`is-booked`)),e.onPause&&r.addEventListener(`click`,e.onPause);let _=new Map,v=(e,t)=>{_.get(e)!==t&&(_.set(e,t),e.textContent=t)},y=(e,t,n)=>{e.dataset[t]!==n&&(e.dataset[t]=n)};return{el:t,pauseButton:r,muteButton:a,render(e,t,n=[]){let r=Jt(e,t);v(s,r.score),v(o,r.clock),y(o,`low`,String(r.lowTime)),r.cards.forEach((e,t)=>y(f[t],`card`,e));let i=r.blames.length===0;p.hidden!==i&&(p.hidden=i),r.blames.forEach((e,t)=>y(m[t],`use`,e)),y(p,`open`,String(r.blameOpen));let a=r.ears===null;if(h.hidden!==a&&(h.hidden=a),r.ears!==null){let e=r.ears.fill.toFixed(3);_.get(h)!==e&&(_.set(h,e),h.style.setProperty(`--loud`,e)),y(h,`level`,r.ears.level)}let d=r.wasting===null;if(g.hidden!==d&&(g.hidden=d),r.wasting!==null){let e=r.wasting.fill.toFixed(3);_.get(g)!==e&&(_.set(g,e),g.style.setProperty(`--wasted`,e)),y(g,`level`,r.wasting.level)}if(n.some(e=>e.type===`caught`&&e.reason===`wasting`)&&(g.classList.remove(`is-booked`),g.offsetWidth,g.classList.add(`is-booked`)),n.some(e=>e.type===`caught`&&e.reason===`loud`)&&(h.classList.remove(`is-heard`),h.offsetWidth,h.classList.add(`is-heard`)),y(c,`shown`,String(r.multiplier!==null)),r.multiplier!==null&&v(l,r.multiplier),r.pending!==null&&v(u,r.pending),n.some(e=>e.type===`card`)){let t=f[Math.min(e.yellows,f.length)-1];t&&(t.classList.remove(`is-new`),t.offsetWidth,t.classList.add(`is-new`))}},setMuted:i.setMuted}}var $t={calm:[],suspicious:[`squint`],angry:[`browsAngry`,`red`,`whistle`],furious:[`browsAngry`,`red`,`steam`,`whistle`]};function en(e,t){if(e.result===`sentOff`)return`furious`;if(t!==null&&e.elapsed>=t&&e.elapsed-t<1500)return`angry`;let{phase:n}=e.referee;return n===`turning`||n===`fakeTurn`||n===`spinning`||Ve(n)?`suspicious`:`calm`}function tn(e,t){let n=e?.trim();return n?/^(?:[a-z]+:)?\/\//i.test(n)||n.startsWith(`data:`)?n:t.replace(/\/*$/,`/`)+n.replace(/^\/+/,``):null}function nn(e,t,n){let r=!1,i=e=>{r||(r=!0,n(e))};e.addEventListener(`load`,()=>i(e.naturalWidth>0)),e.addEventListener(`error`,()=>i(!1)),e.src=t}var rn=`
<div class="face face-front">
  <svg class="face-drawn" viewBox="0 0 100 100" aria-hidden="true">
    <ellipse class="skin" cx="9" cy="55" rx="7" ry="10" />
    <ellipse class="skin" cx="91" cy="55" rx="7" ry="10" />
    <ellipse class="skin" cx="50" cy="53" rx="40" ry="43" />
    <path class="hair" d="M11 48 Q10 8 50 8 Q90 8 89 48 Q80 22 50 22 Q20 22 11 48Z" />
    <path class="line brows-calm" d="M27 41 L42 43 M58 43 L73 41" />
    <g class="eyes-open">
      <circle class="eye" cx="35" cy="53" r="4.5" />
      <circle class="eye" cx="65" cy="53" r="4.5" />
    </g>
    <path class="line thin" d="M50 57 Q45 67 51 69" />
    <path class="line mouth-calm" d="M37 79 Q50 86 63 79" />
  </svg>
  <div class="face-wash"></div>
  <svg class="face-effects" viewBox="0 0 100 100" aria-hidden="true">
    <path class="fx fx-browsAngry" d="M25 35 L44 45 M56 45 L75 35" />
    <path class="fx fx-squint" d="M28 54 Q35 50 42 54 M58 54 Q65 50 72 54" />
    <g class="fx fx-whistle">
      <path class="whistle-cord" d="M62 83 Q76 92 70 100" />
      <rect class="whistle-body" x="45" y="76" width="22" height="11" rx="5.5" />
      <rect class="whistle-body" x="38" y="78.5" width="10" height="6" rx="1.5" />
      <circle class="whistle-hole" cx="57" cy="78.5" r="2.2" />
    </g>
  </svg>
</div>
<svg class="face face-back" viewBox="0 0 100 100" aria-hidden="true">
  <ellipse class="skin" cx="9" cy="55" rx="7" ry="10" />
  <ellipse class="skin" cx="91" cy="55" rx="7" ry="10" />
  <ellipse class="skin" cx="50" cy="53" rx="40" ry="43" />
  <path class="hair" d="M10 58 Q8 8 50 8 Q92 8 90 58 Q84 84 50 90 Q16 84 10 58Z" />
</svg>
<svg class="face fx-steam" viewBox="0 0 100 100" aria-hidden="true">
  <g class="puff" style="--i:0"><circle cx="4" cy="36" r="6" /><circle cx="-1" cy="27" r="7.5" /><circle cx="5" cy="17" r="5.5" /></g>
  <g class="puff" style="--i:1"><circle cx="96" cy="36" r="6" /><circle cx="101" cy="27" r="7.5" /><circle cx="95" cy="17" r="5.5" /></g>
</svg>`;function an(e,t=tn(h.hagyPhoto,`/hagy-dont-get-caught/`)){if(e.innerHTML=rn,e.dataset.face=`drawn`,t!==null){let n=document.createElement(`img`);n.className=`face-photo`,n.alt=``,n.draggable=!1,e.querySelector(`.face-drawn`).after(n),nn(n,t,t=>{t?e.dataset.face=`photo`:n.remove()})}let n=null,r=``;return{render(t,i=[]){i.some(e=>e.type===`card`||e.type===`blame`)&&(n=t.elapsed),n!==null&&t.elapsed<n&&(n=null);let a=en(t,n);a!==r&&(r=a,e.dataset.mood=a,e.dataset.effects=$t[a].join(` `))}}}var P=1080,on=1350,sn=`hagy-result.png`;function cn(e){return e.replace(/^[a-z]+:\/\//i,``).replace(/\/+$/,``)}function ln(e,t){let n={heading:`חאגאי: אל תיתפס`,address:cn(t)};if(e.kind===`endless`)return{...n,title:e.record?`שיא חדש!`:`כרטיס אדום!`,subtitle:`החזקתי בהארכה`,big:N(e.time),bigLabel:`וצברתי ${e.score} נקודות`,stars:[],mood:e.record?`win`:`loss`};let r=e.result===`survived`;return{...n,title:r?`שרדתי את המשחק!`:`כרטיס אדום!`,subtitle:`משחק ${e.number}: ${e.title}`,big:String(e.score),bigLabel:`נקודות`,stars:r?Array.from({length:3},(t,n)=>n<e.stars):[],mood:r?`win`:`loss`}}var F=`#1d1d27`,I=`#ffd23f`,un=`#e5332a`,dn=`#f0c38e`,fn=`#f0846a`,pn=`#3b2a20`,mn=`#2b2f45`,hn=`#3d9b48`,gn=`#348a3e`,_n=`system-ui, -apple-system, 'Segoe UI', Arial, sans-serif`,L={hair:`M11 48 Q10 8 50 8 Q90 8 89 48 Q80 22 50 22 Q20 22 11 48Z`,browsCalm:`M27 41 L42 43 M58 43 L73 41`,nose:`M50 57 Q45 67 51 69`,mouthCalm:`M37 79 Q50 86 63 79`,browsAngry:`M25 35 L44 45 M56 45 L75 35`,whistleCord:`M62 83 Q76 92 70 100`},vn=`M12 2.5 L14.9 8.6 L21.5 9.4 L16.6 13.9 L17.9 20.5 L12 17.2 L6.1 20.5 L7.4 13.9 L2.5 9.4 L9.1 8.6Z`;function R(e,t,n,r,i){e.beginPath(),e.ellipse(t,n,r,i,0,0,Math.PI*2)}function z(e,t,n,r=F){e.lineWidth=n,e.strokeStyle=r,e.stroke(new Path2D(t))}function yn(e,t,n,r,i,a){if(e.save(),e.translate(t,n),e.scale(r/100,r/100),e.lineCap=`round`,e.lineJoin=`round`,e.fillStyle=a?fn:dn,R(e,9,55,7,10),e.fill(),R(e,91,55,7,10),e.fill(),i){e.save(),R(e,50,53,40,43),e.clip();let t=i.naturalWidth,n=i.naturalHeight,r=Math.max(80/t,86/n);e.drawImage(i,50-t*r/2,53-n*r/2,t*r,n*r),a&&(e.globalCompositeOperation=`multiply`,e.globalAlpha=.45,e.fillStyle=un,e.fillRect(0,0,100,100)),e.restore(),R(e,50,53,40,43),e.lineWidth=1.5,e.strokeStyle=F,e.stroke()}else{R(e,50,53,40,43),e.fill(),e.fillStyle=pn,e.fill(new Path2D(L.hair)),e.fillStyle=F;for(let t of[35,65])R(e,t,53,4.5,4.5),e.fill();z(e,L.nose,2.2),a||(z(e,L.browsCalm,3.5),z(e,L.mouthCalm,3.5))}if(a){z(e,L.browsAngry,6),z(e,L.whistleCord,2,un),e.fillStyle=`#c9ced6`,e.strokeStyle=F,e.lineWidth=1.8;for(let[t,n,r,i,a]of[[45,76,22,11,5.5],[38,78.5,10,6,1.5]])e.beginPath(),e.roundRect(t,n,r,i,a),e.fill(),e.stroke();e.fillStyle=F,R(e,57,78.5,2.2,2.2),e.fill()}e.restore()}function bn(e,t,n,r){e.save(),e.translate(t,n),e.rotate(.22),e.fillStyle=r,e.strokeStyle=F,e.lineWidth=8,e.beginPath(),e.roundRect(-70,-100,140,200,14),e.fill(),e.stroke(),e.restore()}function xn(e,t,n,r){let i=r*.25,a=t.length*r+(t.length-1)*i;t.forEach((t,o)=>{e.save(),e.translate(P/2-a/2+o*(r+i),n-r/2),e.scale(r/24,r/24);let s=new Path2D(vn);e.fillStyle=t?I:`rgba(255, 255, 255, 0.15)`,e.fill(s),e.lineWidth=1.2,e.lineJoin=`round`,e.strokeStyle=t?F:`rgba(255, 255, 255, 0.6)`,e.stroke(s),e.restore()})}function B(e,t,n,r,i,a={}){e.font=`${a.weight??800} ${r}px ${_n}`,e.direction=a.direction??`rtl`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillStyle=i,e.fillText(t,P/2,n,960)}function Sn(e,t,n){let r=t.mood===`loss`;e.fillStyle=mn,e.fillRect(0,0,P,on);for(let t=470,n=0;t<on;t+=110,n++)e.fillStyle=n%2==0?hn:gn,e.fillRect(0,t,P,110);e.strokeStyle=`rgba(255, 255, 255, 0.6)`,e.lineWidth=6,e.beginPath(),e.moveTo(0,474),e.lineTo(P,474),e.stroke(),B(e,t.heading,90,64,I,{weight:900}),yn(e,330,150,420,n,r),r&&bn(e,840,330,un),e.fillStyle=`rgba(12, 14, 28, 0.78)`,e.beginPath(),e.roundRect(60,620,960,590,40),e.fill();let i=700;B(e,t.title,i,84,r?`#ff5a4f`:I,{weight:900}),i+=90,B(e,t.subtitle,i,46,`#fff`),i+=t.stars.length>0?130:160,B(e,t.big,i,170,`#fff`,{weight:900,direction:`ltr`}),i+=115,B(e,t.bigLabel,i,48,`#fff`),t.stars.length>0&&xn(e,t.stars,i+105,100),B(e,t.address,1275,46,I,{weight:800,direction:`ltr`})}async function Cn(e,t,n=document){try{let r=n.createElement(`canvas`);r.width=P,r.height=on;let i=r.getContext(`2d`);if(!i)return null;Sn(i,e,t);let a=await new Promise(e=>r.toBlob(e,`image/png`));return a?new File([a],sn,{type:`image/png`}):null}catch{return null}}function wn(e){return e===null?Promise.resolve(null):new Promise(t=>{let n=new Image;nn(n,e,e=>t(e?n:null))})}var Tn=e=>e===1?`כוכב אחד`:`${e} כוכבים`;function En(e,t){let n;if(e.kind===`endless`)n=`${e.record?`שיא חדש! `:``}החזקתי ${N(e.time)} בהארכה מול חאגאי וצברתי ${e.score} נקודות`;else if(e.result===`survived`){let t=e.stars===1?`ו${Tn(1)}`:`ו-${Tn(e.stars)}`;n=`שרדתי את ${e.title} מול חאגאי: ${e.score} נקודות ${t}`}else n=`חאגאי הוציא לי אדום במשחק ${e.number} אחרי ${e.score} נקודות. מי יחזיק יותר?`;return`${n}\n${t}`}function Dn(e,t){return new URL(t,e+`/`).href}function On(){return typeof navigator>`u`?void 0:navigator}function kn(e=typeof matchMedia==`function`?e=>matchMedia(e):void 0){return e!==void 0&&!e(`(hover: hover) and (pointer: fine)`).matches}var An=e=>({files:e.file?[e.file]:[],text:e.text});function jn(e,t,n){if(!t||e.file===null||typeof n?.share!=`function`||typeof n.canShare!=`function`)return`text`;try{return n.canShare(An(e))?`image`:`text`}catch{return`text`}}var Mn=e=>typeof e==`object`&&!!e&&e.name===`AbortError`;async function Nn(e,t,n=On()){if(jn(e,t,n)===`image`)try{return await n.share(An(e)),`shared`}catch(e){if(Mn(e))return`cancelled`}if(typeof n?.clipboard?.writeText==`function`)try{return await n.clipboard.writeText(e.text),`copied`}catch{}return`failed`}function Pn(e){return e?`שתפו`:`העתיקו את התוצאה`}function Fn(e){switch(e){case`copied`:return`הועתק! אפשר להדביק לחברים`;case`failed`:return`לא הצלחנו לשתף. נסו שוב`;case`shared`:case`cancelled`:return``}}var In=[`twitch`,`hush`,`pocket`];function Ln(e,t=0){switch(e){case`notLooking`:case`warning`:case`glint`:case`mirror`:return`away`;case`turning`:case`turningBack`:return`turning`;case`watching`:return`pitch`;case`fakeTurn`:return t<.5?`turning`:`snapBack`;case`spinning`:return`spinning`}}function Rn(e,t){return e===`glint`||e===`mirror`?e:t?`on`:`none`}function zn(e,t={}){let{phase:n,elapsed:r,duration:i}=e.referee,{player:a}=e,o=a.kind===`shouting`?Math.min(1,Math.max(0,(E(a.held)-1)/4)):0;return{facing:Ln(n,i>0?r/i:1),looking:Ve(n),warning:n===`warning`?In:[],player:a.kind===`innocent`?a.pose:a.kind,shout:o,opponents:e.opponents.map(e=>({down:e.down>0,evidence:Math.min(1,Math.max(0,e.down/te))})),mom:e.mom?.phase??`none`,linesman:e.linesman?.phase??`none`,sunglasses:Rn(n,t.sunglasses??!1),teammates:e.teammates.map(e=>({card:e.card??`none`})),blameOpen:e.blame?.pending!=null,blame:e.blame?.pending==null?0:Math.min(1,Math.max(0,e.blame.window/ne)),...Bn(e)}}function Bn(e){let t=e.var;if(t===null)return{var:`none`,varFound:`none`,varLeft:0};let{phase:n,elapsed:r,duration:i}=t;return{var:n,varFound:t.found?.offence??`none`,varLeft:n!==`off`&&i>0?Math.min(1,Math.max(0,1-r/i)):0}}function Vn(e,t,n){let r=e.map(e=>e.trim()).filter(e=>e!==``),i=[],a=[];for(let e=0;e<t;e++)r.length===0?i.push(``):(a.length===0&&(a=[...r]),i.push(a.splice(n.int(0,a.length-1),1)[0]));return i}var Hn=[`#e94f37`,`#f6c445`,`#3f88c5`,`#f4f4f4`,`#44bba4`,`#ff8c42`,`#8e6cbe`],Un=[`#f1c27d`,`#e0ac69`,`#c68642`,`#8d5524`,`#ffdbac`],Wn=600;function Gn(){let e=[{y:26,r:5.2,offset:0},{y:40,r:5.8,offset:7},{y:55,r:6.4,offset:0}],t=15.4,n=0;return`<svg class="crowd" viewBox="0 0 ${Wn} 70" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${e.map((e,r)=>{let i=[];for(let r=e.offset+t/2;r<Wn;r+=t,n++){let t=Hn[n*3%Hn.length],a=Un[n*2%Un.length];i.push(`<rect x="${(r-e.r*1.3).toFixed(1)}" y="${e.y+e.r*.6}" width="${(e.r*2.6).toFixed(1)}" height="${e.r*2}" rx="${e.r}" fill="${t}"/><circle cx="${r.toFixed(1)}" cy="${e.y}" r="${e.r}" fill="${a}"/>`)}return`<g class="fan-row" style="--i:${r}">${i.join(``)}</g>`}).join(``)}</svg>`}var Kn=`
<svg class="pitch-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <rect x="4" y="2" width="92" height="96" />
  <line x1="4" y1="50" x2="96" y2="50" />
  <ellipse cx="50" cy="50" rx="16" ry="10" />
</svg>`,qn=`
<svg class="hagy-body" viewBox="0 0 100 110" aria-hidden="true">
  <rect class="skin" x="42" y="0" width="16" height="10" />
  <rect class="leg" x="29" y="78" width="13" height="24" />
  <rect class="leg" x="58" y="78" width="13" height="24" />
  <rect class="boot" x="25" y="100" width="19" height="9" rx="4" />
  <rect class="boot" x="56" y="100" width="19" height="9" rx="4" />
  <path class="shirt" d="M24 8 Q50 0 76 8 L96 40 L84 47 L77 34 L77 66 L23 66 L23 34 L16 47 L4 40Z" />
  <rect class="shorts" x="23" y="64" width="54" height="18" rx="3" />
  <text class="shirt-name" x="50" y="40">חאגאי</text>
  <circle class="skin" cx="10" cy="46" r="6" />
  <circle class="skin hand-rest" cx="90" cy="46" r="6" />
  <g class="hand-pocket">
    <path class="shirt" d="M77 36 L84 34 L80 66 L74 66Z" />
    <rect class="card-peek" x="64" y="56" width="11" height="15" rx="1.5" />
    <circle class="skin" cx="75" cy="68" r="6" />
  </g>
</svg>`,Jn=`
<svg class="badge badge-warning" viewBox="0 0 40 40" aria-hidden="true">
  <circle class="badge-bg" cx="20" cy="20" r="18" />
  <rect class="badge-mark" x="17" y="8" width="6" height="16" rx="3" />
  <circle class="badge-mark" cx="20" cy="31" r="3.4" />
</svg>
<svg class="badge badge-looking" viewBox="0 0 40 40" aria-hidden="true">
  <circle class="badge-bg" cx="20" cy="20" r="18" />
  <path class="eye-white" d="M5 20 Q20 6 35 20 Q20 34 5 20Z" />
  <circle class="eye-pupil" cx="20" cy="20" r="6" />
</svg>`,Yn=`
<svg class="face shades" viewBox="0 0 100 100" aria-hidden="true">
  <g class="shades-front">
    <path class="shades-arm" d="M4 50 L22 50 M78 50 L96 50" />
    <path class="shades-arm" d="M44 51 Q50 47 56 51" />
    <rect class="shades-lens" x="21" y="44" width="25" height="17" rx="7" />
    <rect class="shades-lens" x="54" y="44" width="25" height="17" rx="7" />
    <path class="shades-shine" d="M26 48 L32 48 M59 48 L65 48" />
  </g>
  <g class="shades-back">
    <path class="shades-arm" d="M2 52 L14 50 M98 52 L86 50" />
    <rect class="shades-lens shades-edge" x="-3" y="44" width="7" height="15" rx="3" />
    <rect class="shades-lens shades-edge" x="96" y="44" width="7" height="15" rx="3" />
  </g>
  <path class="shades-glint" d="M100 34 L103.5 47.5 L117 51 L103.5 54.5 L100 68 L96.5 54.5 L83 51 L96.5 47.5Z" />
</svg>`,Xn=`
<svg class="badge badge-glint" viewBox="0 0 40 40" aria-hidden="true">
  <circle class="badge-bg" cx="20" cy="20" r="18" />
  <path class="badge-mark" d="M20 5 L23 17 L35 20 L23 23 L20 35 L17 23 L5 20 L17 17Z" />
</svg>`,Zn=`
<svg class="mom-figure" viewBox="0 0 80 100" aria-hidden="true">
  <circle class="mom-hair" cx="40" cy="12" r="8" />
  <circle class="mom-hair" cx="40" cy="33" r="18" />
  <path class="mom-top" d="M16 100 Q18 60 40 56 Q62 60 64 100Z" />
  <circle class="skin" cx="40" cy="37" r="14" />
  <path class="line thin mom-eyes-down" d="M33 38 L37 38 M43 38 L47 38" />
  <g class="mom-eyes-up"><circle class="eye" cx="34" cy="36" r="2.2" /><circle class="eye" cx="46" cy="36" r="2.2" /></g>
  <g class="mom-glasses">
    <circle cx="34" cy="36" r="5" />
    <circle cx="46" cy="36" r="5" />
    <path d="M39 36 L41 36" />
  </g>
  <path class="line thin mom-mouth-shut" d="M36 44 Q40 46 44 44" />
  <ellipse class="mom-mouth-open" cx="40" cy="45" rx="3.4" ry="4" />
  <g class="mom-phone">
    <path class="mom-arm" d="M24 68 L34 78 M56 68 L46 78" />
    <rect class="mom-phone-body" x="33" y="64" width="14" height="20" rx="2.5" />
    <rect class="mom-phone-screen" x="35" y="66" width="10" height="15" rx="1" />
  </g>
  <path class="mom-arm mom-arms-folded" d="M22 70 Q40 84 58 70" />
  <g class="mom-point">
    <path class="mom-arm" d="M24 68 Q32 80 44 78 M56 64 L76 46" />
    <circle class="skin" cx="77" cy="45" r="4" />
  </g>
</svg>`,Qn=`
<div class="mom-badge">${Jn}</div>
<div class="mom-bubble" dir="rtl">חאגאי, תסתכל!</div>`,$n=`
<svg class="linesman-figure" viewBox="0 0 80 100" aria-hidden="true">
  <rect class="linesman-kit" x="30" y="74" width="8" height="21" />
  <rect class="linesman-kit" x="42" y="74" width="8" height="21" />
  <rect class="linesman-boot" x="27" y="93" width="12" height="7" rx="3" />
  <rect class="linesman-boot" x="41" y="93" width="12" height="7" rx="3" />
  <path class="linesman-arm" d="M25 50 L18 72" />
  <circle class="skin" cx="18" cy="73" r="4" />
  <path class="linesman-kit" d="M23 48 Q40 40 57 48 L57 77 L23 77Z" />
  <circle class="skin" cx="40" cy="30" r="13" />
  <path class="hair" d="M27 28 Q28 15 40 15 Q52 15 53 28 Q47 21 40 21 Q33 21 27 28Z" />
  <g class="linesman-eyes-line"><circle class="eye" cx="45" cy="29" r="2" /><circle class="eye" cx="52" cy="29" r="2" /></g>
  <g class="linesman-eyes-pitch"><circle class="eye" cx="35" cy="31" r="2.2" /><circle class="eye" cx="45" cy="31" r="2.2" /></g>
  <path class="line thin linesman-mouth-shut" d="M36 38 L44 38" />
  <ellipse class="linesman-mouth-open" cx="40" cy="38.5" rx="3" ry="3.6" />
  <g class="linesman-flag-down">
    <path class="linesman-arm" d="M55 50 L62 70" />
    <path class="linesman-stick" d="M62 62 L64 97" />
    <rect class="flag-yellow" x="63" y="63" width="10" height="10" />
    <rect class="flag-red" x="63" y="63" width="5" height="5" />
    <rect class="flag-red" x="68" y="68" width="5" height="5" />
    <circle class="skin" cx="62" cy="70" r="4" />
  </g>
  <g class="linesman-flag-up">
    <path class="linesman-arm" d="M55 50 L60 24" />
    <g class="linesman-wave">
      <path class="linesman-stick" d="M60 32 L60 -2" />
      <rect class="flag-yellow" x="60" y="-2" width="20" height="16" />
      <rect class="flag-red" x="60" y="-2" width="10" height="8" />
      <rect class="flag-red" x="70" y="6" width="10" height="8" />
    </g>
    <circle class="skin" cx="60" cy="24" r="4" />
  </g>
</svg>`,er=`
<svg class="player-figure" viewBox="0 0 100 140" aria-hidden="true">
  <g class="pose pose-idle">
    <path class="limb" d="M38 46 L28 82 M62 46 L72 82 M42 92 L40 132 M58 92 L60 132" />
    <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
    <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
    <circle class="skin" cx="50" cy="24" r="15" />
    <path class="line" d="M44 29 Q50 32 56 29" />
  </g>
  <g class="pose pose-shouting">
    <path class="limb" d="M38 46 L18 18 M62 46 L82 18 M42 92 L34 132 M58 92 L66 132" />
    <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
    <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
    <circle class="skin" cx="50" cy="24" r="15" />
    <ellipse class="mouth" cx="50" cy="30" rx="5" ry="6" />
  </g>
  <g class="pose pose-stretch">
    <path class="limb" d="M40 44 L40 2 M60 44 L60 2 M42 92 L42 132 M58 92 L58 132" />
    <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
    <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
    <circle class="skin" cx="50" cy="24" r="15" />
    <path class="line" d="M41 22 L47 22 M53 22 L59 22 M46 30 L54 30" />
  </g>
  <g class="pose pose-shoe">
    <path class="limb" d="M40 80 L30 108 M62 84 L70 112 M44 104 L22 116 L22 134 M58 104 L76 116 L80 134" />
    <rect class="kit" x="34" y="66" width="32" height="40" rx="8" transform="rotate(14 50 86)" />
    <rect class="kit-shorts" x="36" y="100" width="30" height="14" rx="3" />
    <circle class="skin" cx="58" cy="58" r="15" />
    <path class="line" d="M53 66 Q58 68 63 66" />
  </g>
  <g class="pose pose-whistle">
    <path class="limb" d="M38 46 L34 76 M62 46 L66 76 M42 92 L40 132 M58 92 L60 132" />
    <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
    <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
    <circle class="skin" cx="50" cy="24" r="15" />
    <circle class="mouth" cx="55" cy="30" r="2.6" />
    <path class="note" d="M74 6 L74 20 M74 6 L84 4 L84 17" />
    <circle class="note-head" cx="71" cy="21" r="3.4" />
    <circle class="note-head" cx="81" cy="18" r="3.4" />
  </g>
</svg>`,tr=`
<svg class="opponent-figure" viewBox="0 0 100 140" aria-hidden="true">
  <path class="limb" d="M38 46 L28 80 M62 46 L72 80 M42 92 L40 132 M58 92 L60 132" />
  <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
  <rect class="kit-stripe" x="46" y="40" width="8" height="44" />
  <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
  <circle class="skin" cx="50" cy="24" r="15" />
  <g class="opp-eyes-up"><circle class="eye" cx="44" cy="22" r="2.2" /><circle class="eye" cx="56" cy="22" r="2.2" /></g>
  <path class="line thin opp-eyes-down" d="M41 19 L47 25 M47 19 L41 25 M53 19 L59 25 M59 19 L53 25" />
  <path class="line thin" d="M45 30 L55 30" />
</svg>`,nr=`
<svg class="teammate-figure" viewBox="0 0 100 140" aria-hidden="true">
  <path class="limb" d="M38 46 L28 80 M62 46 L72 80 M42 92 L40 132 M58 92 L60 132" />
  <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
  <text class="kit-number" x="50" y="70">7</text>
  <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
  <circle class="skin" cx="50" cy="24" r="15" />
  <g class="eye-dots"><circle class="eye" cx="44" cy="22" r="2.2" /><circle class="eye" cx="56" cy="22" r="2.2" /></g>
  <path class="line thin mate-smile" d="M44 29 Q50 33 56 29" />
  <path class="line thin mate-frown" d="M44 32 Q50 27 56 32" />
</svg>`,rr=[`Q`,`W`],ir=Array.from({length:2},(e,t)=>`
  <button type="button" class="teammate" data-teammate="${t}" data-card="none" tabindex="-1" aria-label="להאשים את חבר הקבוצה ${t+1}" hidden>
    ${nr}
    <span class="teammate-card" aria-hidden="true"></span>
    <span class="teammate-key" dir="ltr" aria-hidden="true">${rr[t]??``}</span>
  </button>`).join(``)+`
  <div class="blame-prompt" dir="rtl" aria-hidden="true">
    <span class="blame-text">תאשימו חבר!</span>
    <span class="blame-bar"></span>
  </div>`,ar=Array.from({length:3},(e,t)=>`
  <button type="button" class="opponent" data-opponent="${t}" data-down="false" tabindex="-1" hidden>
    <span class="opponent-name" dir="rtl"></span>
    ${tr}
    <span class="opponent-evidence" aria-hidden="true"></span>
    <span class="opponent-key" dir="ltr" aria-hidden="true">${t+1}</span>
  </button>`).join(``),or=`
<div class="stands">
  ${Gn()}
  <div class="hush-bubble" dir="rtl">ששש…</div>
</div>
<div class="pitch">${Kn}</div>
<div class="stage">
  <div class="hagy">
    <div class="hagy-badge">${Jn}</div>
    <div class="hagy-head"></div>
    ${qn}
  </div>
  <div class="mom" hidden>
    ${Zn}
    ${Qn}
  </div>
  <div class="linesman" hidden>
    ${$n}
    <div class="linesman-badge">${Jn}</div>
  </div>
  <div class="player">
    <div class="shout-bubble">חאגאי!</div>
    ${er}
  </div>
  
  <div class="var-screen" dir="rtl" aria-hidden="true">
    <span class="var-title" dir="ltr">VAR</span>
    <span class="var-line var-check">בודקים… חזרו לבלגן!</span>
    <span class="var-line var-replay">
      <svg class="var-play" viewBox="0 0 10 10"><path d="M2 1 L9 5 L2 9Z" /></svg>
      <span class="var-found var-found-foul">עבירה!</span>
      <span class="var-found var-found-longShout">צעקה ארוכה!</span>
    </span>
    <span class="var-bar"></span>
  </div>
</div>
<div class="watch-frame" aria-hidden="true"></div>
<div class="swipe-area">
  <div class="opponents">${ar}</div>
  <div class="teammates">${ir}</div>
  <button type="button" class="shout-button" tabindex="-1" aria-label="החזיקו כדי לצעוק">
    <span class="shout-word">חאגאי!</span>
    <span class="shout-hint">החזיקו</span>
  </button>
</div>`;function sr(){let e=document.createElement(`div`);e.className=`scene`,e.innerHTML=or;let t=e.querySelector(`.swipe-area`),n=e.querySelector(`.shout-button`),r=e.querySelector(`.hagy-head`),i=an(r);r.querySelector(`.fx-steam`).insertAdjacentHTML(`beforebegin`,Yn),e.querySelector(`.hagy-badge`).insertAdjacentHTML(`beforeend`,Xn);let a=e.querySelector(`.mom`),o=e.querySelector(`.linesman`),s=!1,c=[...e.querySelectorAll(`.opponent`)].map(e=>({node:e,name:e.querySelector(`.opponent-name`),shown:{hidden:!0,down:`false`,evidence:``}})),l=[...e.querySelectorAll(`.teammate`)].map(e=>({node:e,shown:{hidden:!0,card:`none`}})),u=(t,n,r)=>{if(!(t instanceof Element))return null;let i=t.closest(n);return i===null||i.hidden||!e.contains(i)?null:Number(i.dataset[r])};e.addEventListener(`animationend`,t=>{(t.animationName===`scene-shake`||t.animationName===`scene-flash`)&&e.classList.remove(`is-caught`)});let d={},f=(t,n)=>{d[t]!==n&&(d[t]=n,t.startsWith(`--`)?e.style.setProperty(t,n):e.dataset[t]=n)};return{el:e,swipeArea:t,shoutButton:n,opponentAt:e=>u(e,`.opponent`,`opponent`),teammateAt:e=>u(e,`.teammate`,`teammate`),setNicknames(e){c.forEach((t,n)=>{let r=e[n]??``;t.name.textContent=r,t.node.setAttribute(`aria-label`,r?`עבירה על ${r}`:`עבירה`)})},setSunglasses(e){s=e},render(t,n=[]){let r=zn(t,{sunglasses:s});f(`facing`,r.facing),f(`looking`,String(r.looking)),f(`warning`,r.warning.join(` `)),f(`sunglasses`,r.sunglasses),f(`blame`,r.blameOpen?`open`:`closed`),f(`--blame`,r.blame.toFixed(3)),f(`var`,r.var),f(`varFound`,r.varFound),f(`--var`,r.varLeft.toFixed(3)),f(`mom`,r.mom),a.hidden!==(r.mom===`none`)&&(a.hidden=r.mom===`none`),f(`linesman`,r.linesman),o.hidden!==(r.linesman===`none`)&&(o.hidden=r.linesman===`none`),f(`player`,r.player),f(`--shout`,r.shout.toFixed(3)),c.forEach((e,t)=>{let n=r.opponents[t],i=n===void 0;if(e.shown.hidden!==i&&(e.node.hidden=e.shown.hidden=i),n===void 0)return;let a=String(n.down);e.shown.down!==a&&(e.node.dataset.down=e.shown.down=a);let o=n.evidence.toFixed(3);e.shown.evidence!==o&&(e.shown.evidence=o,e.node.style.setProperty(`--evidence`,o))}),l.forEach((e,t)=>{let n=r.teammates[t],i=n===void 0;e.shown.hidden!==i&&(e.node.hidden=e.shown.hidden=i),n!==void 0&&e.shown.card!==n.card&&(e.node.dataset.card=e.shown.card=n.card)}),i.render(t,n),n.some(e=>e.type===`caught`)&&(e.classList.remove(`is-caught`),e.offsetWidth,e.classList.add(`is-caught`))}}}var cr=1200;function V(e,t){return e.length>0?t.pick(e):``}function lr(e,t){return t[e-1]?.trim()??``}function ur(e){return e<=0?``:`כבר קיבלתם ${e===1?`צהוב אחד`:`${e} צהובים`} במשחק המקורי. הפעם נראה אתכם.`}function dr(e,t){return{callback:ur(t),canReset:Lt(e)}}var fr={open:``,locked:`נעול`,soon:`בקרוב`};function pr(e,t,n,r=8){let i=Array.from({length:r},(r,i)=>{let a=i+1,o=t.find(e=>e.number===a),s=Pt(e,a)?o?`open`:`soon`:`locked`,c=e.stars[a]??0,l=o?.title??`משחק ${a}`,u=lr(a,n),d=[`משחק ${a}`,o?o.title:``,u,s===`open`?`${c} מתוך 3 כוכבים`:fr[s]].filter(e=>e!==``).join(`, `);return{number:a,name:l,venue:u,status:s,stars:c,starSlots:Array.from({length:3},(e,t)=>t<c),label:d}}),a=It(e,r),o=e.bestEndless===null?``:`השיא: ${N(e.bestEndless)}`;return{matches:i,endless:{status:a?`open`:`locked`,name:qe,best:o,label:[qe,a?o:fr.locked].filter(e=>e!==``).join(`, `)},focus:a?`endless`:Ft(e,t)?.number??1}}function mr(e,t,n){return{label:`משחק ${e.number}`,title:e.title,venue:lr(e.number,t.venues),newThing:e.newThing,targets:`2 כוכבים: ${e.stars.two} נקודות · 3 כוכבים: ${e.stars.three}`,quote:n}}function hr(e,t,n,r,i,a=!1){let o=St(t,n,e.stars),s=t===`survived`;return{result:t,mood:s?`win`:`loss`,title:s?`שרדת את המשחק!`:`כרטיס אדום!`,subtitle:s?`${e.title}: סיימת בלי אדום`:`חאגאי שלח אותך למקלחות. עוד ניסיון?`,score:`${n} נקודות`,stars:o,starSlots:Array.from({length:3},(e,t)=>t<o),canNext:s&&r,nextLabel:a?`להארכה!`:`למשחק הבא`,quote:i}}function gr(e,t){return{label:`אחרי הגמר`,title:qe,venue:``,newThing:Je,targets:e===null?`עוד אין שיא. כמה זמן תחזיקו?`:`השיא שלכם: ${N(e)}`,quote:t}}function _r(e,t,n,r){let i=n===null||e>n;return{result:`sentOff`,mood:i?`win`:`loss`,title:i?`שיא חדש!`:`כרטיס אדום!`,subtitle:`${t} נקודות · ${n===null?`השיא הראשון שלכם בהארכה`:i?`השיא הקודם: ${N(n)}`:`השיא שלכם: ${N(n)}`}`,score:N(e),stars:0,starSlots:[],canNext:!1,nextLabel:``,quote:r}}var vr=`
<svg class="star" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 2.5 L14.9 8.6 L21.5 9.4 L16.6 13.9 L17.9 20.5 L12 17.2 L6.1 20.5 L7.4 13.9 L2.5 9.4 L9.1 8.6Z" />
</svg>`,yr=`
<svg class="lock" viewBox="0 0 24 24" aria-hidden="true">
  <path class="lock-shackle" d="M8 11 V8 a4 4 0 0 1 8 0 V11" />
  <rect class="lock-body" x="5" y="11" width="14" height="10" rx="2" />
</svg>`,br=`
<section class="screen screen-menu" aria-label="תפריט">
  <h1 class="screen-title">חאגאי</h1>
  <p class="screen-tagline">אל תיתפס</p>
  <p class="screen-text">צעקו "חאגאי" כשהוא לא מסתכל. כשהוא מסתובב, תיראו תמימים.</p>
  <p class="screen-small menu-callback" hidden></p>
  <button type="button" class="screen-button is-primary" data-action="play">שחקו</button>
  <button type="button" class="screen-link menu-reset" data-action="reset" hidden>איפוס התקדמות</button>
</section>
<section class="screen screen-reset" aria-label="איפוס התקדמות">
  <h2 class="screen-title">לאפס הכול?</h2>
  <p class="screen-text">הכוכבים, המשחקים שנפתחו והשיא יימחקו. אי אפשר לבטל את זה.</p>
  <button type="button" class="screen-button is-primary" data-action="cancelReset">ביטול</button>
  <button type="button" class="screen-button" data-action="confirmReset">כן, לאפס</button>
</section>
<section class="screen screen-campaign" aria-label="המשחקים">
  <h2 class="screen-title">המשחקים</h2>
  <ol class="campaign-list"></ol>
  <button type="button" class="screen-button" data-action="back">חזרה</button>
</section>
<section class="screen screen-intro" aria-label="לפני המשחק">
  <p class="screen-label intro-label"></p>
  <h2 class="screen-title intro-title"></h2>
  <p class="screen-venue intro-venue"></p>
  <p class="screen-text intro-new"></p>
  <p class="screen-small intro-targets"></p>
  <blockquote class="screen-quote intro-quote"></blockquote>
  <button type="button" class="screen-button is-primary" data-action="kickOff">שריקת פתיחה!</button>
</section>
<section class="screen screen-pause" aria-label="השהיה">
  <h2 class="screen-title">הפסקה</h2>
  <button type="button" class="screen-button is-primary" data-action="resume">המשך</button>
  <button type="button" class="screen-button" data-action="quit">יציאה לתפריט</button>
</section>
<section class="screen screen-countdown" aria-hidden="true">
  <div class="countdown-number" dir="ltr"></div>
</section>
<section class="screen screen-result" aria-label="תוצאה">
  <h2 class="screen-title result-title"></h2>
  <p class="screen-text result-subtitle"></p>
  <div class="result-stars" role="img"></div>
  <p class="result-score" dir="rtl"></p>
  <blockquote class="screen-quote result-quote"></blockquote>
  <button type="button" class="screen-button is-primary" data-action="next">למשחק הבא</button>
  <button type="button" class="screen-button" data-action="retry">שוב</button>
  <button type="button" class="screen-button" data-action="share">שתפו</button>
  <p class="screen-small result-share-note" role="status" hidden></p>
  <button type="button" class="screen-button" data-action="menu">לתפריט</button>
</section>`;function xr(e={}){let t=document.createElement(`div`);t.className=`screens`,t.innerHTML=br;let n=e=>t.querySelector(e),r=Bt(e.onMute,`screen-mute`);n(`.screen-menu`).prepend(r.el);let i={play:e.onPlay,endless:e.onEndless,back:e.onBack,kickOff:e.onKickOff,resume:e.onResume,quit:e.onQuit,next:e.onNext,retry:e.onRetry,menu:e.onMenu,share:e.onShare,reset:()=>p(`reset`,m(`reset`)),cancelReset:()=>p(`menu`,m(`menu`)),confirmReset:e.onReset};t.addEventListener(`click`,t=>{let n=t.target.closest(`[data-action]`);n&&(n.dataset.action===`pick`?e.onPickMatch?.(Number(n.dataset.match)):i[n.dataset.action]?.())});let a=n(`.campaign-list`),o=e=>{let t=document.createElement(`li`),n=document.createElement(`button`);n.type=`button`,n.className=`campaign-match`,n.dataset.action=`pick`,n.dataset.match=String(e.number),n.dataset.status=e.status,n.disabled=e.status!==`open`,n.setAttribute(`aria-label`,e.label);let r=document.createElement(`span`);r.className=`campaign-number`,r.textContent=String(e.number);let i=document.createElement(`span`);i.className=`campaign-names`;let a=document.createElement(`span`);if(a.className=`campaign-name`,a.textContent=e.name,i.append(a),e.venue!==``){let t=document.createElement(`span`);t.className=`campaign-venue`,t.textContent=e.venue,i.append(t)}let o=document.createElement(`span`);if(o.className=`campaign-mark`,e.status===`locked`)o.innerHTML=yr;else if(e.status===`soon`)o.textContent=fr.soon;else for(let t of e.starSlots){let e=document.createElement(`span`);e.className=`star-slot`,e.dataset.filled=String(t),e.innerHTML=vr,o.append(e)}return n.append(r,i,o),t.append(n),t},s=e=>{let t=document.createElement(`li`),n=document.createElement(`button`);n.type=`button`,n.className=`campaign-match campaign-endless`,n.dataset.action=`endless`,n.dataset.status=e.status,n.disabled=e.status!==`open`,n.setAttribute(`aria-label`,e.label);let r=document.createElement(`span`);r.className=`campaign-number`,r.textContent=`∞`;let i=document.createElement(`span`);i.className=`campaign-names`;let a=document.createElement(`span`);if(a.className=`campaign-name`,a.textContent=e.name,i.append(a),e.best!==``){let t=document.createElement(`span`);t.className=`campaign-venue`,t.textContent=e.best,i.append(t)}let o=document.createElement(`span`);return o.className=`campaign-mark`,e.status===`locked`&&(o.innerHTML=yr),n.append(r,i,o),t.append(n),t},c=n(`.result-stars`),l=Array.from({length:3},()=>{let e=document.createElement(`span`);return e.className=`star-slot`,e.innerHTML=vr,c.append(e),e}),u=n(`[data-action="next"]`),d=n(`[data-action="retry"]`),f=`none`,p=(e,n)=>{f=e,t.dataset.screen=e,n?.focus({preventScroll:!0})},m=e=>n(`.screen-${e} .is-primary`),h=(e,t)=>{let r=n(e);r.textContent=t,r.hidden=t===``};return p(`none`),{el:t,muteButton:r.el,showMenu(e){h(`.menu-callback`,e.callback),n(`.menu-reset`).hidden=!e.canReset,p(`menu`,m(`menu`))},showCampaign(e){a.replaceChildren(...e.matches.map(o),s(e.endless));let t=e.focus===`endless`?`[data-action="endless"]`:`[data-match="${e.focus}"]`,r=a.querySelector(`${t}:not(:disabled)`);p(`campaign`,r??n(`[data-action="back"]`))},showIntro(e){h(`.intro-label`,e.label),h(`.intro-title`,e.title),h(`.intro-venue`,e.venue),h(`.intro-new`,e.newThing),h(`.intro-targets`,e.targets),h(`.intro-quote`,e.quote),p(`intro`,m(`intro`))},showPause:()=>p(`pause`,m(`pause`)),showCountdown(e){n(`.countdown-number`).textContent=String(e),f!==`countdown`&&p(`countdown`)},showResult(e){t.dataset.result=e.result,t.dataset.mood=e.mood,h(`.result-title`,e.title),h(`.result-subtitle`,e.subtitle),h(`.result-score`,e.score),h(`.result-quote`,e.quote),h(`.result-share-note`,``),c.hidden=e.starSlots.length===0,e.starSlots.forEach((e,t)=>l[t].dataset.filled=String(e)),c.setAttribute(`aria-label`,`${e.stars} מתוך 3 כוכבים`),u.textContent=e.nextLabel,u.hidden=!e.canNext,d.classList.toggle(`is-primary`,!e.canNext),p(`result`,e.canNext?u:d)},setShareLabel(e){n(`[data-action="share"]`).textContent=e},showShareNote(e){h(`.result-share-note`,e)},hide(){let e=document.activeElement;e instanceof HTMLElement&&t.contains(e)&&e.blur(),p(`none`)},current:()=>f,setMuted:r.setMuted}}var Sr={hold:`החזיקו כדי לצעוק`,swipe:`החליקו כדי להיראות תמימים`,wait:`חכו שיסתובב בחזרה`};function Cr(e,t){return e===1&&!t}function wr(e,t){return e.tutorial!==null&&t.tutorial===null}function Tr(e){if(e.result!==null)return null;switch(e.tutorial){case`shout`:return`hold`;case`swipe`:return e.referee.phase===`warning`&&e.player.kind!==`innocent`?`swipe`:null;case`look`:return`wait`;case null:return null}}function Er(e){let t=Tr(e);return{step:t,text:t===null?``:Sr[t]}}var Dr=`
<div class="tutorial-hint" dir="rtl">
  <div class="tutorial-text" role="status"></div>
  
<svg class="tutorial-hand" viewBox="0 0 40 52" aria-hidden="true">
  <rect class="hand-finger" x="15" y="22" width="10" height="28" rx="5" />
  <rect class="hand-palm" x="6" y="2" width="28" height="28" rx="9" />
  <path class="hand-line" d="M13 24 L13 30 M27 24 L27 30" />
  <rect class="hand-cuff" x="8" y="0" width="24" height="7" rx="2" />
</svg>
</div>`;function Or(){let e=document.createElement(`div`);e.className=`tutorial`,e.dataset.step=`none`,e.innerHTML=Dr;let t=e.querySelector(`.tutorial-text`);return{el:e,render(n){let r=Er(n),i=r.step??`none`;e.dataset.step!==i&&(e.dataset.step=i,t.textContent=r.text)}}}var kr=document.querySelector(`#app`),H=rt(it()),U=rt(it()),W=d();W.start();var G=e(),K=kt(G),Ar=Rt(G),q=Ft(K,C),J=!1,Y=He(q.config,H),jr,Mr=kn(),Nr=Dn(location.origin,`/hagy-dont-get-caught/`),Pr,Fr=null,Ir=!1,X=sr(),Lr=Qt({onPause:()=>Q.pause(),onMute:Ur}),Rr=Or(),Z=xr({onPlay:Gr,onPickMatch:e=>{let t=w(e);t&&(q=t,qr())},onEndless:Jr,onBack:$,onKickOff:Yr,onResume:()=>Q.resume(),onQuit:()=>{Q.stop(),$()},onRetry:Yr,onNext:()=>{let e=T(q);e?(q=e,qr()):It(K,8)&&Jr()},onMenu:$,onShare:Qr,onMute:Ur,onReset:()=>{K=jt(G),q=C[0],J=!1,$()}});Z.setShareLabel(Pn(Mr)),kr.append(X.el,Lr.el,Rr.el,Z.el);var Q=xt((e,t)=>{let n=Y,r=Ke(Y,Br(),t,e,H);Y=r.state;for(let e of u(n,Y,r.events))W.play(e);wr(n,Y)&&(K={...K,tutorialSeen:!0},At(G,K)),Vr(r.events),Y.result!==null&&(Q.stop(),jr=setTimeout(Xr,cr))},{onStatus:zr});st({surface:X.swipeArea,button:X.shoutButton,opponentAt:X.opponentAt,teammateAt:X.teammateAt,send:Q.input}),gt(Q.input);function zr(e){switch(e.kind){case`paused`:Z.showPause();break;case`countdown`:Z.showCountdown(e.count);break;case`running`:Z.hide()}}function Br(){return J?tt(Y.elapsed):q.config}function Vr(e){X.render(Y,e),Lr.render(Y,Br(),e),Rr.render(Y)}function Hr(){clearTimeout(jr),Y=J?nt(H):He(q.config,H,{tutorial:Cr(q.number,K.tutorialSeen)}),X.setSunglasses(Br().referee.sunglasses!==void 0),Vr()}function Ur(){W.setMuted(!W.isMuted()),Wr()}function Wr(){Lr.setMuted(W.isMuted()),Z.setMuted(W.isMuted())}function $(){J=!1,Hr(),Wr(),Z.showMenu(dr(K,Ar))}function Gr(){Z.showCampaign(pr(K,C,h.venues))}function Kr(){X.setNicknames(Vn(h.nicknames,Br().opponents??0,U))}function qr(){J=!1,Kr(),Hr(),Z.showIntro(mr(q,h,V(h.quotes,U)))}function Jr(){J=!0,Kr(),Hr(),Z.showIntro(gr(K.bestEndless,V(h.quotes,U)))}function Yr(){Hr(),Wr(),W.loadVoices(h.voices),Z.hide(),Q.start()}function Xr(){if(Y.result===null)return;if(J){let e=K.bestEndless,t=Nt(K,Y.elapsed);t!==K&&(K=t,At(G,K)),Z.showResult(_r(Y.elapsed,Y.score,e,V(h.quotes,U))),Zr({kind:`endless`,time:Y.elapsed,score:Y.score,record:e===null||Y.elapsed>e});return}let e=T(q)===void 0&&q.number>=8,t=hr(q,Y.result,Y.score,T(q)!==void 0||e,V(h.quotes,U),e),n=Mt(K,q.number,t.stars);n!==K&&(K=n,At(G,K)),Z.showResult(t),Zr({kind:`match`,number:q.number,title:q.title,result:Y.result,score:Y.score,stars:t.stars})}function Zr(e){let t={text:En(e,Nr),file:null};Fr=t,Mr&&(Pr??=wn(tn(h.hagyPhoto,`/hagy-dont-get-caught/`)),Pr.then(t=>Cn(ln(e,Nr),t)).then(e=>{t.file=e}))}async function Qr(){if(!(Ir||Fr===null)){Ir=!0;try{Z.showShareNote(Fn(await Nn(Fr,Mr)))}finally{Ir=!1}}}$();