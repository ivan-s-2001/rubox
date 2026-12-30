/* Declarative artwork from a locally validated content catalogue.
 * Only finite geometry, the original palette, known CSS shapes and named
 * original keyframes are accepted. No raw HTML, CSS, URLs or JavaScript. */
let authoredArt=Object.create(null),authoredScenes=Object.create(null),authoredAvatars=Object.create(null),authoredAvatarStates=Object.create(null);
const authoredColors=Object.freeze({ink:'#100f18',cream:'#ffefca',yellow:'#ffc134',coral:'#f64a28',mint:'#66edce',violet:'#47376f',orange:'#ff8427',teal:'#40d4bd',pink:'#fc8099',lavender:'#adb1ff',paper:'#ffefca',none:'transparent'});
const authoredAnimations=new Set(['headbob','blink','pop','land','punch','up','zip','woosh','flip','stamp','fly','bubble']);
const authoredShapes=new Set(['rect','ellipse','ring','burst','tape']);
const iNum=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max?x:null;
function approvedSetContentArt(registry,scenarios,avatarsRegistry,players){
 authoredArt=Object.create(null);authoredScenes=Object.create(null);authoredAvatars=Object.create(null);authoredAvatarStates=Object.create(null);
 const entries=Array.isArray(registry)?registry.map(s=>[s?.id,s]):Object.entries(registry||{});
 for(const [id,s] of entries.slice(0,512))if(s&&typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)&&s.style==='approved-ink-css')authoredArt[id]=s;
 for(const [id,s] of Object.entries(scenarios||{}))if(s&&typeof(s.art??s.scene)==='string')authoredScenes[id]=s.art??s.scene;
 for(const [slot,a] of Object.entries(avatarsRegistry||{}))if(iNum(Number(slot),17,32)!==null&&a&&a.states)authoredAvatars[slot]=a.states;
 for(const p of (players||[]))if(p&&Number.isInteger(p.avatar))authoredAvatarStates[p.avatar]=p.alive===false?'eliminated':p.ready?'ready':'idle';
}
function approvedAuthoredArt(id,targetW,targetH,kinds){
 const s=authoredArt[id];if(!s||!kinds.includes(s.kind)||!iNum(s.width,1,1600)||!iNum(s.height,1,900)||!Array.isArray(s.layers)||s.layers.length<1||s.layers.length>120)return '';
 const layers=[];
 for(const a of s.layers){
  if(!a||!authoredShapes.has(a.shape)||!Object.hasOwn(authoredColors,a.fill))return '';
  const x=iNum(a.x,-300,1600),y=iNum(a.y,-300,900),w=iNum(a.w,1,1700),h=iNum(a.h,1,1000),stroke=iNum(a.stroke,0,16),r=iNum(a.rotation,-180,180),radius=iNum(a.radius??0,0,180);
  if([x,y,w,h,stroke,r,radius].includes(null))return '';
  let style='box-sizing:border-box;'+bg(authoredColors[a.fill])+'border:'+stroke+'px solid var(--i);'+rot(r);
  if(a.shape==='ellipse'||a.shape==='ring')style+='border-radius:50%;';
  else if(radius)style+='border-radius:'+radius+'px;';
  if(a.shadow==='ink-offset')style+='box-shadow:4px 7px var(--i);';
  else if(a.shadow==='two-tone')style+='box-shadow:inset -7px -8px #3216284a,inset 5px 5px #fff3,3px 5px var(--i);';
  if(a.shape==='ring')style+='background:transparent;border:'+Math.max(3,stroke)+'px solid '+authoredColors[a.fill]+';outline:2px solid var(--i);';
  if(a.shape==='tape')style+='background:repeating-linear-gradient(120deg,var(--i) 0 20px,'+authoredColors[a.fill]+' 21px 40px);';
  const timing=iNum(a.durationMs,0,10000),delay=iNum(a.delayMs,0,4000);
  if(authoredAnimations.has(a.animation)&&timing>0&&delay!==null){
   style+='animation:'+a.animation+' '+timing+'ms '+(a.animation==='headbob'?'ease-in-out':'var(--e)')+' '+delay+'ms '+(['headbob','blink'].includes(a.animation)?'infinite alternate':'both')+';';
  }
  if(a.shape==='burst'){
   const points=Array.from({length:26},(_,j)=>{const d=j%2?.63:1;return(50+50*Math.cos(j*Math.PI/13)*d)+'% '+(50+50*Math.sin(j*Math.PI/13)*d)+'%'}).join(',');
   style+='clip-path:polygon('+points+');border:0;';
  }
  layers.push(box(x,y,w,h,style,'',a.texture==='halftone'?'shade':''));
 }
 const scale=Math.min(targetW/s.width,targetH/s.height);
 return center(targetW/2,targetH/2,s.width,s.height,'transform:scale('+scale+');',layers.join(''),'authored-css-art','aria-hidden="true" data-authored-art="'+esc(id)+'"');
}
function approvedCustomCard(card,w=200,h=200){
 // Biology must keep exactly the familiar M/F icon; text provides details.
 if(card?.categoryId==='biology')return '';
 return approvedAuthoredArt(card?.illustration,w,h,['prop','symbol']);
}
function approvedCustomScene(s){
 return approvedAuthoredArt(authoredScenes[s?.id]??s?.scene,1600,900,['scene']);
}

function approvedCustomAvatar(slot,view){
 const states=authoredAvatars[slot];if(!states)return '';
 const state=(view==='mini'?states.mini:states[authoredAvatarStates[slot]||'idle'])||states.idle;
 if(!state)return '';
 const markup=approvedAuthoredArt(state.art,200,184,['portrait']);if(!markup)return '';
 const motion=view==='mini'||!authoredAnimations.has(state.animation)?'':anim(state.animation+' '+(['blink','headbob'].includes(state.animation)?'2.4s ease-in-out infinite alternate':'0.5s var(--e) both'));
 return all(markup,motion,'authored-portrait');
}
