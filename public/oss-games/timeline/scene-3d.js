import {THREE,createStage} from '/oss-3d/stage.js';
const stageRoot=document.querySelector('.tv-stage');
let root,stage,meshRoot,props,cardMeshes=new Map(),mode='',key='',pending=0,settle=0,stopMotion=null,railKey='';
const materials={};const meshes=[];
const color=(v)=>new THREE.Color(v);
const cameraStraight={position:[0,0,20],target:[0,0,0],up:[0,1,0],orthoHeight:10.8};
const cameraHero={position:[.4,1.3,20],target:[0,0,0],up:[0,1,0],orthoHeight:10.8};
const cameraReveal={position:[0,.9,20],target:[0,0,0],up:[0,1,0],orthoHeight:10.8};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
let seed=87341;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function grain(base,stroke,wood=false){
 const c=document.createElement('canvas');c.width=c.height=256;let g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,256,256);
 for(let i=0;i<2000;i++){g.globalAlpha=.015+rand()*.10;g.fillStyle=stroke;let x=rand()*256,y=rand()*256;g.fillRect(x,y,wood?5+rand()*55:1+rand()*2,wood? .5+rand()*1.7:1+rand()*2)}
 let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,1);return t;
}
function mat(name,col,rough=.65,metal=0,map){
 if(!materials[name])materials[name]=new THREE.MeshStandardMaterial({color:col,roughness:rough,metalness:metal,...(map?{map}:{})});
 return materials[name]
}
function plate(w,h,d,r,m){
 w=Math.max(.08,w);h=Math.max(.08,h);r=Math.max(.005,Math.min(r,w/3,h/3));const x=-w/2,y=-h/2;
 const s=new THREE.Shape();s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
 const b=Math.min(.04,r/2,d/4);const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,steps:1,curveSegments:5});
 g.translate(0,0,-d/2);const mesh=new THREE.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
function box(w,h,d,m,x=0,y=0,z=0){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;return mesh}
function bar(len,r,m,x,y,z,horizontal=true){const a=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,12),m);a.position.set(x,y,z);if(horizontal)a.rotation.z=Math.PI/2;a.castShadow=true;return a}
function ball(r,m,x,y,z){let a=new THREE.Mesh(new THREE.SphereGeometry(r,12,8),m);a.position.set(x,y,z);a.castShadow=true;return a}
function add(parent,obj,x,y,z){if(x!==undefined)obj.position.set(x,y,z);parent.add(obj);return obj}
function clear(group){if(!group)return;for(let obj of [...group.children]){obj.traverse(o=>{if(o.geometry)o.geometry.dispose()});group.remove(obj)}}
function world(el){
 let s=stageRoot.getBoundingClientRect(),r=el.getBoundingClientRect();const sx=19.2/s.width,sy=10.8/s.height;
 return {x:(r.left+r.width/2-s.left)*sx-9.6,y:5.4-(r.top+r.height/2-s.top)*sy,w:r.width*sx,h:r.height*sy,left:(r.left-s.left)*sx-9.6,top:5.4-(r.top-s.top)*sy};
}
function ns(n){return Math.round(n*100)/100}
function assetPalette(){
 mat('wall','#9e8d7e',.95,.0,grain('#65584e','#3d312a',true));
 mat('wood','#59412e',.86,.02,grain('#a78972','#3a241c',true));
 mat('paper','#655443',.94,.0,grain('#d8b899','#634d3e'));
 mat('paperOpen','#866044',.91,.0,grain('#d7b194','#513929'));
 mat('metal','#bf8c52',.38,.75);
 mat('dark','#282019',.9,.05);
 mat('highlight','#edbf84',.32,.68);
 mat('ink','#5c3a27',.72,.1);
 mat('edge','#806146',.5,.4);mat('control','#c69b6b',.65,.30);
}
function makeEnvironment(){
 const bg=new THREE.Group();stage.scene.add(bg);let wall=box(21,12,.2,materials.wall,0,0,-1.7);wall.castShadow=false;bg.add(wall);
 // Architectural archive alcove: restrained timber trim around, not over reading space.
 for(let x of [-9.48,9.48]){let p=box(.12,10.8,.12,materials.wood,x,0,-1.35);p.castShadow=false;bg.add(p)}
}
function dial(group,cx,cy,r){
 let outer=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.24,48),materials.wood);outer.rotation.x=Math.PI/2;add(group,outer,cx,cy,.1);
 let inner=new THREE.Mesh(new THREE.CylinderGeometry(r*.88,r*.88,.06,48),materials.dark);inner.rotation.x=Math.PI/2;add(group,inner,cx,cy,.25);
 for(let i=0;i<24;i++){let a=Math.PI*2*i/24;let m=box(i%6===0?.075:.03,i%6===0?.20:.10,.045,materials.metal,cx+Math.sin(a)*r*.77,cy+Math.cos(a)*r*.77,.32);m.rotation.z=-a;group.add(m)}
 let hand=box(.08,r*.7,.045,materials.highlight,cx,cy+r*.32,.40);hand.rotation.z=-.42;group.add(hand);add(group,ball(.11,materials.metal,0,0,0),cx,cy,.43)
}
function heroProps(next,active){
 const g=new THREE.Group();props.add(g);
 if(next==='home'){
  const rail=active.querySelector('.home-rail');if(rail){let r=world(rail);add(g,plate(r.w+.24,Math.max(1.05,r.h),.22,.13,materials.wood),r.x,r.y,-.35);g.add(bar(r.w-.4,.04,materials.highlight,r.x,r.y+.42,.05));for(let i=0;i<4;i++){let x=r.left+(i+.50)*r.w/4;g.add(ball(.07,materials.metal,x,r.y+.42,.11))}}
  // Only decorative corner clock where no text is laid over it.
  dial(g,-8.4,-3.85,.54)
 }else if(next==='lobby'){
  let qr=active.querySelector('.pt-join');if(qr){let r=world(qr);add(g,plate(r.w+.14,r.h+.13,.22,.15,materials.wood),r.x,r.y,-.25);add(g,plate(r.w-.25,r.h-.25,.12,.08,materials.dark),r.x,r.y,-.06)}
  let main=active.querySelector('.pt-main');if(main){let r=world(main);g.add(bar(r.w-.18,.024,materials.metal,r.x,r.y-r.h/2+.1,-.15))}
 }
}
function makeCard(info,index){
 const g=new THREE.Group();let w=info.w-.08,h=info.h-.07;
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(w+.10,h+.10),materials.contact||(materials.contact=new THREE.MeshBasicMaterial({color:'#120c09',transparent:true,opacity:.32,depthWrite:false})));shadow.position.set(.045,-.065,-.20);g.add(shadow);
 const back=plate(w,h,.18,.07,materials.wood);g.add(back);
 const surface=plate(w-.14,h-.16,.075,.05,materials.paper);surface.position.z=.13;g.add(surface);
 let cap=box(w-.28,.045,.045,materials.metal,0,h/2-.075,.19);g.add(cap);
 for(let x of [-w/2+.085,w/2-.085])for(let y of [-h/2+.085,h/2-.085]){let screw=new THREE.Mesh(new THREE.CylinderGeometry(.033,.033,.025,10),materials.metal);screw.rotation.x=Math.PI/2;screw.position.set(x,y,.19);g.add(screw)}
 g.userData={surface,cap,dim:[w,h],opened:false,targetX:info.x,targetY:info.y};g.position.set(info.x,info.y,.03);
 const stem=new THREE.Group();const stemLen=Math.max(.07,info.stem);
 stem.add(bar(stemLen,.027,materials.metal,0,-h/2-stemLen/2,-.01,false));stem.add(ball(.065,materials.metal,0,-h/2-stemLen,.02));g.add(stem);
 return g;
}
function cardInfo(el,row){
 const rb=world(row),stageWidth=stageRoot.offsetWidth||1920,stageHeight=stageRoot.offsetHeight||1080,sx=19.2/stageWidth,sy=10.8/stageHeight;
 let tx=0;try{tx=new DOMMatrixReadOnly(el.style.transform||'none').m41}catch{}
 const w=el.offsetWidth*sx,h=el.offsetHeight*sy,x=rb.left+(el.offsetLeft+tx+el.offsetWidth/2)*sx,y=rb.top-(el.offsetTop+el.offsetHeight/2)*sy;
 const track=row.querySelector('.pt-track'),tr=track?world(track):{y:rb.top-rb.h+.42};
 return {x,y,w,h,stem:Math.max(.06,y-h/2-tr.y)};
}
function rebuildRail(row,ordered){
 const r=world(row),t=row.querySelector('.pt-track'),rail=t?world(t):{x:r.x,y:r.top-r.h+.35,w:r.w};
 let k=[ordered,ns(r.x),ns(r.y),ns(r.w),ns(r.h),ns(rail.y)].join(',');if(k===railKey)return;railKey=k;
 if(meshRoot?.children.length)clear(meshRoot);
 let base=plate(r.w+.25,r.h+.12,.20,.10,materials.dark);base.position.set(r.x,r.y,-.22);meshRoot.add(base);
 // Physical connected spine (dashed preparation pieces transform into a continuous rail).
 if(ordered){meshRoot.add(bar(rail.w,.044,materials.highlight,rail.x,rail.y,.02));}
 else{let n=18;for(let i=0;i<n;i++)meshRoot.add(bar(rail.w/n*.63,.028,materials.edge,rail.x-rail.w/2+(i+.5)*rail.w/n,rail.y,.01))}
}
function toCard(g,info,open,animate){
 const ud=g.userData;ud.surface.material=open?materials.paperOpen:materials.paper;
 ud.cap.material=open?materials.highlight:materials.metal;ud.opened=open;
 if(Math.abs(g.position.x-info.x)<.001&&Math.abs(g.position.y-info.y)<.001){ud.motion=null;g.scale.set(1,1,1);return}
 if(ud.motion&&Math.abs(ud.motion.to.x-info.x)<.001&&Math.abs(ud.motion.to.y-info.y)<.001)return;
 ud.motion=animate?{from:g.position.clone(),to:new THREE.Vector3(info.x,info.y,.03),start:performance.now(),duration:700}:null;
 if(!animate){g.position.set(info.x,info.y,.03);g.scale.set(1,1,1)}
}
function animateCards(){
 if(stopMotion)return;root.dataset.timelineReorder='moving';
 stopMotion=stage.onFrame((dt,elapsed,info)=>{let moving=false;const now=performance.now();
  for(let g of cardMeshes.values()){let a=g.userData.motion;if(!a)continue;let f=info.snap?1:clamp((now-a.start)/a.duration,0,1);
   // Mechanical shutters retract in their own slots, switch order while collapsed,
   // then open. Cards never travel through one another; text is hidden until seated.
   if(f<.36){g.position.copy(a.from);g.scale.y=Math.max(.035,1-f/.36)}
   else if(f<.54){g.scale.y=.035;g.position.copy(a.to)}
   else{g.position.copy(a.to);g.scale.y=Math.min(1,.035+(f-.54)/.46)}
   if(f>=1){g.scale.set(1,1,1);g.userData.motion=null}else moving=true
  }
  if(!moving&&stopMotion){let stop=stopMotion;stopMotion=null;stop();if(root)delete root.dataset.timelineReorder}return true
 });
}
function interfaceProps(active){
 const elements=[...active.querySelectorAll('.pt-chip,.tv-header-right .tv-chip,.pt-actions .tv-btn,.pt-final-side>.tv-btn')].filter(el=>el.getClientRects().length);
 for(const el of elements){
  const r=world(el);if(r.w<.1||r.h<.1)continue;
  const isBtn=el.classList.contains('tv-btn'),primary=isBtn&&el.classList.contains('tv-btn--primary'),done=el.classList.contains('is-done');
  add(props,plate(r.w+.02,r.h+.02,.11,.08,materials.wood),r.x,r.y,-.18);
  add(props,plate(r.w-.07,r.h-.07,.055,.065,primary?materials.control:materials.dark),r.x,r.y,-.07);
  if(done)props.add(ball(.055,materials.highlight,r.left+.12,r.y,.01))
 }
}
function rankProps(active,next){
 const els=next==='final'?[...active.querySelectorAll('.pt-pod-block,.pt-rest .pt-line')]:[...active.querySelectorAll('.pt-board .pt-line')];
 for(let el of els){const r=world(el);if(r.w<.1||r.h<.1)continue;const isPod=el.classList.contains('pt-pod-block'),winner=el.closest('.pt-pod--1')||el.classList.contains('is-top');
  add(props,plate(r.w-.04,r.h-.04,isPod?.30:.10,.07,winner?materials.wood:materials.dark),r.x,r.y,-.13);
  if(winner&&isPod)add(props,plate(r.w-.12,r.h-.12,.06,.05,materials.edge),r.x,r.y,.045);
  else if(winner)props.add(box(.055,r.h-.08,.06,materials.highlight,r.left+.07,r.y,.08))
 }
}
function phase(active){
 if(active.querySelector('.pt-play-scene'))return 'ask';
 if(active.querySelector('.pt-reveal-scene'))return 'reveal';
 if(active.querySelector('.pt-final'))return 'final';
 if(active.querySelector('.pt-lobby'))return 'lobby';
 if(active.querySelector('.home-rail'))return 'home';return 'other';
}
function sync(force=false){
 pending=0;if(!stage?.available)return;
 const active=TV.current()?.root;if(!active||!active.getClientRects().length)return;
 const next=phase(active),row=active.querySelector('.pt-row'),cards=row?[...row.querySelectorAll('.pt-card')]:[],ordered=row?.dataset.timelineState==='ordered';
 const phaseChanged=active!==root||next!==mode;
 if(phaseChanged){if(root){root.classList.remove('tl-3d-active');delete root.dataset.timelineReorder}stopMotion?.();stopMotion=null;root=active;mode=next;root.classList.add('tl-3d-active');root.dataset.timelinePhase=next;clear(props);clear(meshRoot);clear(cardLayer);cardMeshes.clear();key='';railKey='';stage.setCamera((next==='home'||next==='lobby')?cameraHero:next==='reveal'?cameraReveal:cameraStraight,.48);stage.lights.key.color.set(next==='reveal'?'#ffdab0':'#ffedda');stage.lights.key.intensity=next==='reveal'?3.2:3.0;
  clearTimeout(settle);settle=setTimeout(()=>schedule(true),450);
 }
 const signature=[next,ordered,active.querySelector('.pt-board')?.classList.contains('is-hidden'),...cards.map(c=>[c.style.transform,c.classList.contains('is-open'),c.offsetWidth,c.offsetHeight]),...active.querySelectorAll('.pt-board .pt-line,.pt-pod-block,.pt-rest .pt-line'),...Array.from(active.querySelectorAll('.pt-chip')).map(el=>el.className+':'+el.textContent)].map(String).join('|');
 if(!phaseChanged&&!force&&signature===key)return;key=signature;
 clear(props);
 if(next==='home'||next==='lobby'){heroProps(next,active)}
 interfaceProps(active);
 if(row&&cards.length){
  rebuildRail(row,ordered);
  for(const [el,g] of cardMeshes){if(!cards.includes(el)){g.traverse(o=>o.geometry?.dispose());cardLayer.remove(g);cardMeshes.delete(el)}}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(let i=0;i<cards.length;i++){let el=cards[i],info=cardInfo(el,row),g=cardMeshes.get(el);if(!g){g=makeCard(info,i);cardLayer.add(g);cardMeshes.set(el,g)}toCard(g,info,el.classList.contains('is-open'),!phaseChanged&&!force&&!reduced)}
  if([...cardMeshes.values()].some(g=>g.userData.motion))animateCards();else delete root.dataset.timelineReorder;
 }
 if((next==='reveal'&&!active.querySelector('.pt-board')?.classList.contains('is-hidden'))||next==='final')rankProps(active,next);
 stage.invalidate();
}
let forced=false;
function schedule(force=false){forced ||= force;if(!pending)pending=requestAnimationFrame(()=>{let f=forced;forced=false;sync(f)})}
function fallback(){if(root){root.classList.remove('tl-3d-active');delete root.dataset.timelineReorder}stageRoot?.classList.remove('tl-3d-full');}
let cardLayer;
if(stageRoot){
 const mount=document.createElement('div');mount.className='tl-3d-world';stageRoot.prepend(mount);
 stage=createStage({mount,camera:cameraStraight,background:'#191512',quality:{shadows:true,pixelRatio:1.0}});
 if(stage.available){
  stageRoot.classList.add('tl-3d-full');stage.lights.key.position.set(-5,7,10);stage.lights.key.intensity=3.0;stage.lights.fill.intensity=.7;stage.lights.ambient.intensity=1.6;
  assetPalette();makeEnvironment();meshRoot=new THREE.Group();props=new THREE.Group();cardLayer=new THREE.Group();stage.scene.add(meshRoot,props,cardLayer);
  mount.addEventListener('rubox3dfallback',fallback);
  const observer=new MutationObserver(records=>{if(records.some(r=>!mount.contains(r.target)&&((r.type==='attributes'&&r.target.matches?.('.tv-screen,.pt-card,.pt-row,.pt-board,.pt-line,.pt-pod-block,.pt-chip'))||r.type==='childList'&&!(r.target.nodeType===1&&r.target.closest?.('.pt-timer,.pt-bar,.tv-toast')))))schedule()});
  observer.observe(stageRoot,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','data-timeline-state']});
  window.addEventListener('resize',()=>schedule(true));window.addEventListener('pagehide',()=>{clearTimeout(settle);observer.disconnect();stopMotion?.();stage.dispose()},{once:true});schedule(true);
  window.RuBoxTimeline3D={get available(){return stage.available},get phase(){return mode},get cards(){return cardMeshes.size},stage};
 }else mount.remove();
}
