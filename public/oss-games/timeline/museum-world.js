import {THREE,createStage,projectPoint} from '/oss-3d/stage.js';
import {createAvatar} from '/oss-3d/avatars.js';
import {GLTFLoader} from '/oss-3d/vendor/loaders/GLTFLoader.js';
const host=document.querySelector('.tv-stage'),mat={},propCache=new Map(),actors=new Map(),cardMap=new Map();
const loader=new GLTFLoader(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const camPlay={position:[0,6.6,18],target:[0,2.4,0],up:[0,1,0],orthoHeight:10.8};
const camHome={position:[1.9,8.2,18],target:[0,2.2,0],up:[0,1,0],orthoHeight:11.2};
const camFinal={position:[.4,6.0,17],target:[0,2.1,0],up:[0,1,0],orthoHeight:10.8};
let stage,world,fixtures,cards,cast,root,phase='',signature='',raf=0,frameStop=null,cameraUntil=0,settleTimer=0,actorIdentity=0,labels=[],epoch=0;
const mesh=(g,m)=>{let o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;return o};
const box=(w,h,d,m,x=0,y=0,z=0)=>{let o=mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);return o};
const cylinder=(r,h,m,x=0,y=0,z=0)=>{let o=mesh(new THREE.CylinderGeometry(r,r,h,18),m);o.position.set(x,y,z);return o};
const ball=(r,m,x=0,y=0,z=0)=>{let o=mesh(new THREE.SphereGeometry(r,12,8),m);o.position.set(x,y,z);return o};
const add=(g,o)=>{g.add(o);return o};
function material(name,color,roughness=.7,metalness=0,map=null){return mat[name]=new THREE.MeshStandardMaterial({color,roughness,metalness,...(map?{map}:{})})}
function woodTexture(){let c=document.createElement('canvas');c.width=c.height=128;let g=c.getContext('2d');g.fillStyle='#95694c';g.fillRect(0,0,128,128);let s=91591;for(let i=0;i<320;i++){s=(s*1664525+1013904223)>>>0;g.globalAlpha=.04+(s%9)/100;g.fillStyle=i%2?'#402c21':'#e0c495';g.fillRect((s>>>8)%128,(s>>>16)%128,12+s%40,1)}let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);return t}
function bevel(w,h,d,r,m){w=Math.max(.08,w);h=Math.max(.08,h);r=Math.min(r,w/3,h/3);const x=-w/2,y=-h/2,s=new THREE.Shape();s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);let g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:2,steps:1,curveSegments:5});g.translate(0,0,-d/2);return mesh(g,m)}
function at(g,o,x,y,z){o.position.set(x,y,z);g.add(o);return o}
function rail(g,w,x,y,z,m=mat.brass){let b=cylinder(.065,w,m,x,y,z);b.rotation.z=Math.PI/2;g.add(b);return b}
function plate(g,w,h,x,y,z,face=mat.cream){const o=new THREE.Group();at(o,bevel(w,h,.22,.07,mat.frame),0,0,0);at(o,bevel(w-.13,h-.13,.06,.05,face),0,0,.15);at(g,o,x,y,z);return o}
function destroy(g){for(let o of [...g.children]){if(o.userData.asset){g.remove(o);continue}o.traverse(x=>x.geometry?.dispose());g.remove(o)}}
function props(id,pos,height,rotation=0){if(!propCache.has(id)){propCache.set(id,loader.loadAsync('/oss-3d/assets/props/'+id+'.glb').then(g=>g.scene).catch(()=>null))}
 let e=epoch;propCache.get(id).then(source=>{if(!source||e!==epoch||!stage.available)return;let o=source.clone(true),bounds=new THREE.Box3().setFromObject(o),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),scale=height/Math.max(.01,size.y);o.scale.setScalar(scale);o.position.set(pos[0]-center.x*scale,pos[1]-bounds.min.y*scale,pos[2]-center.z*scale);o.rotation.y=rotation;o.userData.asset=true;o.traverse(x=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true}});fixtures.add(o);stage.invalidate()})}
function projection(el,x,y,z,w,h,options={}){
 if(!el)return;labels.push({el,x,y,z,w,h,options});
}
function screen(el,x,y,w,h){if(!el)return;el.dataset.museumLabel='1';for(const [k,v] of Object.entries({x,y,w,h}))el.style.setProperty('--museum-'+k,Math.round(v)+'px')}
function labelProject(l){
 const r=host.getBoundingClientRect();const a=projectPoint(stage,[l.x-l.w/2,l.y+l.h/2,l.z]),b=projectPoint(stage,[l.x+l.w/2,l.y-l.h/2,l.z]);if(!a||!b)return;
 const x=(Math.min(a.x,b.x)-r.left)*1920/r.width,y=(Math.min(a.y,b.y)-r.top)*1080/r.height,w=Math.abs(b.x-a.x)*1920/r.width,h=Math.abs(b.y-a.y)*1080/r.height;
 screen(l.el,x,y,Math.max(1,w),Math.max(1,h))
}
function refreshLabels(){for(let l of labels)if(l.el.isConnected)labelProject(l)}
function clearLabels(){for(let l of labels){if(l.el?.isConnected){delete l.el.dataset.museumLabel;for(let k of ['x','y','w','h'])l.el.style.removeProperty('--museum-'+k)}}labels=[]}
function environment(){
 material('floor','#4b5357',.96);material('wall','#263740',.92);material('wood','#8d725a',.82,.03,woodTexture());material('frame','#57392a',.72);material('brass','#c29456',.36,.62);material('cream','#f3d9aa',.88);material('open','#ffdfac',.82);material('dark','#26343a',.92);material('ink','#5c3223',.75);material('gold','#daaa69',.55,.28);material('light','#fdc46d',.5,.1);
 let floor=mesh(new THREE.PlaneGeometry(34,28),mat.floor);floor.rotation.x=-Math.PI/2;floor.position.y=-.12;floor.receiveShadow=true;world.add(floor);
 add(world,box(28,11,.3,mat.wall,0,5.25,-5));add(world,box(24,.18,.12,mat.brass,0,.35,-4.75));
 // Museum architecture: genuine floor, back wall, raised central display dais.
 let dais=box(19.2,.32,6.8,mat.wood,0,.06,.7);world.add(dais);let trim=box(19.25,.075,.08,mat.brass,0,.23,4.14);world.add(trim);
 for(let x of [-10.2,-8.8,8.8,10.2])add(world,box(.12,9.3,.22,mat.wood,x,4.4,-4.7));
}
function makeBeam(n){
 const step=n===5?3.46:4.20,w=step*n-.15,centerY=3.45;
 add(fixtures,box(w+.35,.22,.40,mat.wood,0,1.98,-.05));rail(fixtures,w+.25,0,2.12,.28);
 for(let x of [-w/2+.24,w/2-.24]){add(fixtures,box(.17,1.83,.24,mat.wood,x,1.11,-.16));add(fixtures,box(.64,.15,.65,mat.brass,x,.24,-.05))}
 let ordered=phase==='reveal'&&root.querySelector('.pt-row')?.dataset.timelineState==='ordered';
 for(let i=0;i<n;i++){let x=(i-(n-1)/2)*step;let p=cylinder(.045,.38,mat.brass,x,2.33,.27);fixtures.add(p);fixtures.add(ball(.072,ordered?mat.light:mat.brass,x,2.12,.30))}
 return {step,w:step-.20,h:2.55,y:centerY,z:.16}
}
function physCard(info,x,y,z,open){
 let g=new THREE.Group();at(g,bevel(info.w,info.h,.23,.09,mat.frame),0,0,0);let face=bevel(info.w-.15,info.h-.17,.07,.07,open?mat.open:mat.cream);face.position.z=.19;g.add(face);g.userData.face=face;
 for(let a of [-1,1])for(let b of [-1,1])g.add(ball(.035,mat.brass,a*(info.w/2-.08),b*(info.h/2-.09),.18));
 g.position.set(x,y,z);g.castShadow=true;cards.add(g);return g;
}
function targetSlot(el,n){let tx=0;try{tx=new DOMMatrixReadOnly(el.style.transform||'none').m41}catch{}const step=(1728-(n-1)*24)/n+24;return Math.max(0,Math.min(n-1,Math.round(tx/step)))}
function updateCards(active,rebuild){
 const row=active.querySelector('.pt-row');if(!row)return;
 const dom=[...row.querySelectorAll('.pt-card')],n=dom.length;if(!n)return;
 let info={step:n===5?3.46:4.20,w:(n===5?3.46:4.20)-.20,h:2.55,y:3.45,z:.16};
 if(rebuild)info=makeBeam(n);
 let moved=false;for(let i=0;i<n;i++){
 let el=dom[i],target=(targetSlot(el,n)-(n-1)/2)*info.step,open=el.classList.contains('is-open'),g=cardMap.get(el);
 if(!g){g=physCard(info,target,info.y,info.z,open);cardMap.set(el,g)}
 g.userData.face.material=open?mat.open:mat.cream;
 if(Math.abs(g.position.x-target)>.001 && g.userData.motion?.to!==target){g.userData.motion=reduced?null:{from:g.position.x,to:target,start:performance.now()};if(reduced)g.position.x=target;else moved=true}
 const l={el,x:g.position.x,y:info.y,z:info.z+.25,w:info.w-.30,h:info.h-.32,options:{card:g}};labels.push(l);
 }
 if(moved){root.dataset.museumMoving='1';animate()}else if(![...cardMap.values()].some(g=>g.userData.motion))delete root.dataset.museumMoving;
 // Labels are tied to the physical rail, not to the hidden old progress bar.
 const track=row.querySelector('.pt-track');if(track){screen(track,120,575,1680,40)}
}
function sign(g,x,y,w,h,face=mat.dark){return plate(g,w,h,x,y,.05,face)}
function clock(g,x,y,r){let model=new THREE.Group(),body=cylinder(r,.20,mat.brass);body.rotation.x=Math.PI/2;model.add(body);let face=cylinder(r*.86,.06,mat.dark);face.rotation.x=Math.PI/2;face.position.z=.14;model.add(face);
 for(let i=0;i<12;i++){let a=i*Math.PI/6;model.add(box(.03,.13,.025,mat.cream,Math.sin(a)*r*.69,Math.cos(a)*r*.69,.20));model.children.at(-1).rotation.z=-a}
 at(g,model,x,y,.30);return model}
function stableSeat(el,i){return Number(el.dataset.seat)||i+1}
function actorFor(id,seat,scale){
 let a=actors.get(id);if(!a){a=createAvatar({id,seat:seat-1,scale});a.group.visible=false;cast.add(a.group);actors.set(id,a);a.ready.then(ok=>{if(ok&&stage.available){a.group.visible=true;animate();stage.invalidate()}})}
 a.group.scale.setScalar(scale);return a;
}
function keepActors(ids){for(let [id,a] of actors){if(!ids.has(id)){a.dispose();actors.delete(id)}}}
function markLabel(el){if(!el.dataset.museumLabel)el.dataset.museumLabel='1'}
function castRow(active,next){
 if(next==='reveal'&&active.querySelector('.pt-board')?.classList.contains('is-hidden')){for(let a of actors.values())a.setPose('idle');animate();return}
 const els=next==='reveal'?[...active.querySelectorAll('.pt-board .pt-line')]:[...active.querySelectorAll('.pt-chip')];if(!els.length){keepActors(new Set());return}
 const sorted=els.map((el,i)=>({el,seat:stableSeat(el,i),id:el.dataset.playerId||String(stableSeat(el,i))})).sort((a,b)=>a.seat-b.seat),n=sorted.length,ids=new Set(),step=Math.min(3.35,(next==='lobby'?10.5:16.9)/n),scale=next==='lobby'?(n>6?.52:.73):n>6?.64:.84,center=next==='lobby'?3:0;
 for(let i=0;i<n;i++){let {el,seat,id}=sorted[i],x=center+(i-(n-1)/2)*step,actor=actorFor(id,seat,scale);ids.add(id);actor.group.position.set(x,.22,2.78);
 const face=next==='reveal'?(el.querySelector('.pt-line-delta')?.classList.contains('is-zero')?'wrong':'celebrate'):el.classList.contains('is-done')?'ready':'think';actor.setPose(face);
 // Separate physical floor-label stand and audience figure, no overlaid player characters.
 let w=step-.09;let sign=plate(fixtures,w,.62,x,.50,3.55,mat.dark);sign.userData.castSign=true;projection(el,x,.50,3.80,w-.12,.51);
 }
 keepActors(ids);animate()
}
function finale(active){
 let pods=[...active.querySelectorAll('.pt-pod')].filter(e=>!e.classList.contains('is-hidden')),ids=new Set();
 const xs=[-5.8,-2.8,.20],hs=[1.32,2.05,.95];
 for(let i=0;i<pods.length;i++){let el=pods[i],x=xs[i],h=hs[i],id=el.dataset.playerId||'pod'+i,seat=stableSeat(el,i),actor=actorFor(id,seat,.95);ids.add(id);
 let base=box(2.42,h,.95,i===1?mat.gold:mat.wood,x,.22+h/2,.45);fixtures.add(base);plate(fixtures,2.22,.84,x,.32+h*.40,.99,mat.dark);
 actor.group.position.set(x,.22+h,.46);actor.setPose(i===1?'celebrate':'ready');
 projection(el,x,.32+h*.40,1.24,2.12,.77);
 }
 const rest=[...active.querySelectorAll('.pt-rest .pt-line')],n=rest.length,step=Math.min(2.35,6.8/Math.max(1,n));
 for(let i=0;i<n;i++){let el=rest[i],x=4.8+(i-(n-1)/2)*step,id=el.dataset.playerId||'rest'+i,seat=stableSeat(el,i+3),actor=actorFor(id,seat,n>4?.46:.73);ids.add(id);actor.group.position.set(x,.22,2.73);actor.setPose('ready');
 plate(fixtures,step-.07,.60,x,.48,3.54,mat.dark);projection(el,x,.48,3.75,step-.13,.51)}
 keepActors(ids);animate();
 screen(active.querySelector('.pt-final-side .tv-eyebrow'),1100,100,720,36);screen(active.querySelector('.pt-final-side .pt-h1'),1100,142,720,110);
 let bs=active.querySelectorAll('.pt-final-side>.tv-btn');for(let i=0;i<bs.length;i++){let x=5.2,y=3.1-i*.86;sign(fixtures,x,y,4.8,.68,i?mat.dark:mat.gold);projection(bs[i],x,y,.29,4.65,.59)}
 let vote=active.querySelector('.pt-final-side .pt-vote');if(vote)screen(vote,1180,665,570,80);
 props('cabinet',[8.9,.2,-3.3],2.7,.3);props('book-set',[-8.9,.22,-.8],1.0,.1)
}
function scene(active,next){
 const title=active.querySelector('.pt-head-text'),timer=active.querySelector('.pt-timer');
 if(next==='ask'||next==='reveal'){
  sign(fixtures,-1.25,6.25,14.4,1.45);projection(title,-1.25,6.25,.27,14.1,1.24);
  if(timer){clock(fixtures,7.35,6.06,.92);projection(timer,7.35,6.06,.56,1.54,1.38)}
  updateCards(active,true);castRow(active,next);
  const buttons=active.querySelectorAll('.pt-actions .tv-btn');
  for(let i=0;i<buttons.length;i++){let x=next==='ask'?-6.65:6.25,y=next==='ask'?.55:5.98;let w=next==='ask'?2.7:3.65;sign(fixtures,x,y,w,.61,mat.gold);projection(buttons[i],x,y,.31,w-.10,.54)}
  if(next==='ask'){let stat=active.querySelector('.pt-actions .tv-text');if(stat)screen(stat,1460,986,370,50)}
  else{let vote=active.querySelector('.pt-head .pt-vote');if(vote)screen(vote,1500,220,340,36)}
  props('floor-lamp',[-9.15,.22,-2.8],3.7,.05);props('cabinet',[9.2,.22,-3.4],3.2,-.25)
 }else if(next==='lobby'){
  let qr=active.querySelector('.pt-join');let poster=plate(fixtures,4.38,5.5,-5.7,3.6,.02,mat.dark);poster.rotation.y=.035;
  add(fixtures,box(.22,1.08,.22,mat.frame,-6.8,.77,0));add(fixtures,box(.22,1.08,.22,mat.frame,-4.6,.77,0));
  projection(qr,-5.7,3.6,.25,4.05,5.24);
  screen(active.querySelector('.pt-main>.tv-eyebrow'),862,130,920,30);screen(active.querySelector('.pt-main>.pt-h1'),860,176,920,75);screen(active.querySelector('.pt-main>.pt-lead'),860,270,920,140);screen(active.querySelector('.pt-players-cap'),865,435,900,35);
  castRow(active,next);
  let bs=active.querySelectorAll('.pt-actions .tv-btn');for(let i=0;i<bs.length;i++){let x=2.1+i*2.7,y=2.03;sign(fixtures,x,y,2.55,.66,i===0?mat.gold:mat.dark);projection(bs[i],x,y,.29,2.44,.60)}
  props('shelf',[8.8,.22,-2.8],3.2,-.1);props('table-lamp',[7.6,.22,1.2],1.1,.15);
 }else if(next==='final'){finale(active)}
 else{
  // A physical museum exhibit preview, blank cards only: no concealed answers.
  const info=makeBeam(3);for(let i=0;i<3;i++){let x=(i-1)*info.step;physCard(info,x,info.y,info.z,false)}
  props('cabinet',[-8.8,.22,-2.5],3.1,.12);props('floor-lamp',[8.8,.22,-2],3.4,-.12);
  const intro=active.querySelector('.home-intro'),menu=active.querySelector('.home-menu');if(intro)screen(intro,100,85,1100,250);if(menu)screen(menu,1115,740,700,245);
 }
}
function currentPhase(active){if(active.querySelector('.pt-play-scene'))return 'ask';if(active.querySelector('.pt-reveal-scene'))return 'reveal';if(active.querySelector('.pt-final'))return 'final';if(active.querySelector('.pt-lobby'))return 'lobby';return 'home'}
function digest(active,next){
 let cs=[...active.querySelectorAll('.pt-card')].map(e=>e.style.transform+':'+e.classList.contains('is-open'));
 const hidden=active.querySelector('.pt-board')?.classList.contains('is-hidden');let ps=[...active.querySelectorAll(hidden?'.pt-chip,.pt-pod,.pt-rest .pt-line':'.pt-chip,.pt-board .pt-line,.pt-pod,.pt-rest .pt-line')].map(e=>[e.dataset.playerId,e.className,e.textContent].join(':'));
 return [next,...cs,...ps,hidden].join('|')
}
function sync(force=false){
 raf=0;if(!stage?.available)return;const active=TV.current()?.root;if(!active||!active.getClientRects().length)return;
 let next=currentPhase(active),changed=active!==root||next!==phase;
 const k=digest(active,next);if(!changed&&!force&&k===signature)return;signature=k;
 if(changed){
  if(root){root.classList.remove('museum-world');delete root.dataset.museumMoving;delete root.dataset.museumPhase}
  clearLabels();root=active;phase=next;root.classList.add('museum-world');root.dataset.museumPhase=next;epoch++;destroy(fixtures);destroy(cards);cardMap.clear();
  stage.setCamera(next==='home'?camHome:next==='final'?camFinal:camPlay,.55);cameraUntil=performance.now()+600;stage.lights.key.color.set(next==='reveal'?'#ffcd97':'#fff0d6');
  scene(active,next);animate();clearTimeout(settleTimer);settleTimer=setTimeout(()=>schedule(true),650);
 }else if(next==='ask'||next==='reveal'){
  // Keep the 3D rack and semantic controls stable. Only public cards / actual receipts update.
  clearLabels();const title=active.querySelector('.pt-head-text');projection(title,-1.25,6.25,.27,14.1,1.24);
  const timer=active.querySelector('.pt-timer');if(timer)projection(timer,7.35,6.06,.56,1.54,1.38);
  const old=fixtures.children.filter(o=>o.userData.castSign);old.forEach(o=>{o.traverse(x=>x.geometry?.dispose());fixtures.remove(o)});
  updateCards(active,false);
  // Preserve existing scene objects and update publicly visible actors/labels.
  const visibleScore=next==='reveal'&&!active.querySelector('.pt-board')?.classList.contains('is-hidden');const els=next==='reveal'?(visibleScore?[...active.querySelectorAll('.pt-board .pt-line')]:[]):[...active.querySelectorAll('.pt-chip')];
  if(els.length){const sorted=els.map((el,i)=>({el,seat:stableSeat(el,i),id:el.dataset.playerId||String(stableSeat(el,i))})).sort((a,b)=>a.seat-b.seat),n=sorted.length,step=Math.min(3.35,16.9/n),scale=n>6?.64:.84,ids=new Set();
   for(let i=0;i<n;i++){let {el,seat,id}=sorted[i],x=(i-(n-1)/2)*step,a=actorFor(id,seat,scale);ids.add(id);a.group.position.set(x,.22,2.78);a.setPose(next==='reveal'?(el.querySelector('.pt-line-delta')?.classList.contains('is-zero')?'wrong':'celebrate'):el.classList.contains('is-done')?'ready':'think');let sign=plate(fixtures,step-.09,.62,x,.50,3.55,mat.dark);sign.userData.castSign=true;projection(el,x,.50,3.80,step-.20,.51)}keepActors(ids)
  }
  let bs=active.querySelectorAll('.pt-actions .tv-btn');for(let b of bs)projection(b,next==='ask'?-6.65:6.25,next==='ask'?.55:5.98,.31,next==='ask'?2.60:3.55,.54);
  let stat=active.querySelector('.pt-actions .tv-text');if(stat)screen(stat,1460,986,370,50);
  let vote=active.querySelector('.pt-head .pt-vote');if(vote)screen(vote,1500,220,340,36);animate();
 }else if(next==='lobby'){clearLabels();destroy(fixtures);destroy(cards);cardMap.clear();epoch++;scene(active,next)}
 refreshLabels();stage.invalidate();
}
let forceNext=false;function schedule(force=false){forceNext ||= force;if(!raf)raf=requestAnimationFrame(()=>{let f=forceNext;forceNext=false;sync(f)})}
function animate(){if(frameStop)return;frameStop=stage.onFrame((dt,time,info)=>{
 let busy=performance.now()<cameraUntil;
 for(let a of actors.values())if(a.loaded&&a.moving){if(info.low||info.snap){for(let j=0;j<12&&a.moving;j++)a.update(.1);if(a.moving)busy=true}else if(a.update(dt))busy=true}
 for(let g of cardMap.values()){let a=g.userData.motion;if(!a)continue;let f=info.snap?1:Math.min(1,(performance.now()-a.start)/680);
 if(f<.36){g.position.x=a.from;g.scale.y=Math.max(.035,1-f/.36)}else if(f<.54){g.scale.y=.035;g.position.x=a.to}else{g.position.x=a.to;g.scale.y=Math.min(1,.035+(f-.54)/.46)}
 if(f>=1){g.scale.setScalar(1);g.userData.motion=null}else busy=true}
 for(let l of labels)if(l.options.card)l.x=l.options.card.position.x;
 if(![...cardMap.values()].some(g=>g.userData.motion)&&root)delete root.dataset.museumMoving;
 refreshLabels();
 if(!busy&&frameStop){let stop=frameStop;frameStop=null;stop()}return true
 })}
function fallback(){root?.classList.remove('museum-world');if(root){delete root.dataset.museumMoving;delete root.dataset.museumPhase}clearLabels();host.classList.remove('museum-active')}
if(host){let mount=document.createElement('div');mount.className='museum-world-canvas';host.prepend(mount);stage=createStage({mount,camera:camHome,background:'#253138',quality:{shadows:true,pixelRatio:1.0}});
 if(stage.available){host.classList.add('museum-active');world=new THREE.Group();fixtures=new THREE.Group();cards=new THREE.Group();cast=new THREE.Group();stage.scene.add(world,fixtures,cards,cast);stage.lights.key.position.set(-5,9,10);stage.lights.key.intensity=3.0;stage.lights.ambient.intensity=1.65;stage.lights.fill.intensity=.8;environment();
  mount.addEventListener('rubox3dfallback',fallback);
  const observer=new MutationObserver(records=>{if(records.some(r=>!mount.contains(r.target)&&((r.type==='attributes'&&r.target.matches?.('.tv-screen,.pt-card,.pt-row,.pt-board,.pt-line,.pt-chip'))||r.type==='childList'&&!r.target.closest?.('.pt-timer,.pt-bar,.tv-toast'))))schedule()});
  observer.observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','data-timeline-state']});window.addEventListener('resize',()=>schedule(true));window.addEventListener('pagehide',()=>{observer.disconnect();clearTimeout(settleTimer);frameStop?.();for(let a of actors.values())a.dispose();stage.dispose()},{once:true});schedule(true);
  window.RuBoxTimeline3D={get available(){return stage.available},get phase(){return phase},get cards(){return cardMap.size},get actors(){return actors.size},get loaded(){return [...actors.values()].filter(a=>a.loaded).length},stage};
 }else mount.remove()
}
