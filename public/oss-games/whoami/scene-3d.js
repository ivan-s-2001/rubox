/* RuBox WhoAmI: a miniature guessing theatre. Native game rules, phone bridge and
   hidden clues are unchanged. This scene reads only the visible public DOM. */
import {THREE,createStage} from '../../oss-3d/stage.js';
import {createAvatar} from '../../oss-3d/avatars.js';
const root=document.querySelector('.tv-stage'),params=new URLSearchParams(location.search);
if(root&&!params.has('flat')&&params.get('render')!=='2d'){
 const mount=document.createElement('div');mount.className='who-3d-world';root.prepend(mount);
 const low=params.get('render')==='low',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const camera={position:[0,3.8,24],target:[0,.0,0],orthoHeight:10.8};
 const stage=createStage({mount,camera,background:0x17254a,quality:{low,pixelRatio:low?1:1.15}});
 const meshGroup=new THREE.Group(),setGroup=new THREE.Group(),castGroup=new THREE.Group();stage.scene.add(meshGroup,setGroup,castGroup);
 const mat=(color,roughness=.82,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const navy=mat(0x1e2b50),backBlue=mat(0x263e6a),wall=mat(0x344c76),edge=mat(0xa5662d,.46,.12),paper=mat(0xffedc4),amber=mat(0xffbf57),crease=mat(0xc39553),dark=mat(0x182444),coral=mat(0xd16769),deck=mat(0x334a6a);
 // Procedural wood-print and fine paper fibers, deliberately subtle and local.
 function materialGrain(m,kind){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#eee6d4';x.fillRect(0,0,128,128);let seed=314159;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   if(kind==='wood'){for(let y=2;y<128;y+=3+(rand()*4|0)){x.strokeStyle='rgba(117,84,48,'+(.055+rand()*.10)+')';x.lineWidth=.6+rand();x.beginPath();x.moveTo(0,y);for(let xx=8;xx<=128;xx+=8)x.lineTo(xx,y+Math.sin(xx*.11+y)*1.1);x.stroke()}}
   else{for(let i=0;i<540;i++){x.fillStyle='rgba(125,111,85,'+(.025+rand()*.04)+')';x.fillRect(rand()*128,rand()*128,1+rand()*2,.7);}}
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;m.map=t;m.needsUpdate=true;
 }
 materialGrain(edge,'wood');materialGrain(paper,'paper');materialGrain(amber,'paper');
 let stageKey='',phase='none',changes=0,active=false,frameStop=null,scheduled=0,settleTimer=0,animated=[],disposed=false;
 const cast=new Map(),identity=new Map();
 function add(g,geo,m,x=0,y=0,z=0){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o;}
 const box=(g,w,h,d,m,x,y,z)=>add(g,new THREE.BoxGeometry(w,h,d),m,x,y,z);
 const cyl=(g,r1,r2,h,m,x,y,z,n=32)=>add(g,new THREE.CylinderGeometry(r1,r2,h,n),m,x,y,z);
 const xy=(x,y)=>[(x-960)/100,(540-y)/100];
 function point(x,y,z){stage.camera.updateMatrixWorld(true);const v=new THREE.Vector3(x/960-1,1-y/540,-1).unproject(stage.camera),w=new THREE.Vector3(x/960-1,1-y/540,1).unproject(stage.camera);const d=w.clone().sub(v),t=(z-v.z)/d.z;return v.addScaledVector(d,t);}
 // Stage set: actual raised floor, tiered aprons, rear wall, paper strips and timber easel.
 function buildSet(){
  const floor=add(setGroup,new THREE.PlaneGeometry(90,90),navy,0,-4.18,-8);floor.rotation.x=-Math.PI/2;
  box(setGroup,22,10,.4,backBlue,0,.7,-6.8);
  for(let i=0;i<8;i++){const x=-10.3+i*2.9;box(setGroup,.12,10,.38,wall,x,.7,-6.48);}
  box(setGroup,20.0,.22,.46,edge,0,-3.96,-5.7);
  box(setGroup,19.5,.44,5.8,deck,0,-3.86,-1.15);
  box(setGroup,19.5,.15,5.85,edge,0,-4.05,-1.15);
  // Side columns are actual folded paper scenery, on the back of the stage.
  for(const x of [-9.1,9.1]){let c=box(setGroup,.6,7.8,.7,wall,x,.23,-5.5);c.rotation.z=x<0?-.055:.055;box(setGroup,.9,.16,.85,edge,x,3.96,-5.5);}
  // Directional desk lamps: simple brass caps, cone shades, no huge light bloom.
  for(const x of [-7.8,7.8]){let post=cyl(setGroup,.05,.07,2.4,edge,x,-2.62,-3.8);let shade=add(setGroup,new THREE.ConeGeometry(.45,.38,22,1,true),amber,x,-1.29,-3.8);shade.rotation.z=Math.PI;box(setGroup,.95,.1,.85,edge,x,-3.77,-3.8);}
 }
 buildSet();
 function cutShape(w,h,f){const s=new THREE.Shape();s.moveTo(-w/2,-h/2);s.lineTo(w/2-f,-h/2);s.lineTo(w/2,-h/2+f);s.lineTo(w/2,h/2);s.lineTo(-w/2,h/2);s.closePath();return s;}
 function card(g,w,h,center,m=paper,rot=0){
  let p=new THREE.Group();p.position.copy(center);p.rotation.z=rot;g.add(p);
  add(p,new THREE.ExtrudeGeometry(cutShape(w,h,.34),{depth:.12,bevelEnabled:true,bevelSegments:1,bevelThickness:.025,bevelSize:.025}),m);
  const f=new THREE.Shape();f.moveTo(w/2-.34,-h/2);f.lineTo(w/2-.34,-h/2+.34);f.lineTo(w/2,-h/2+.34);f.closePath();add(p,new THREE.ShapeGeometry(f),crease,0,0,.155);return p;
 }
 function easel(g,x,y,w,h,z=-.8,m=paper){
  const center=point(x,y,z),p=card(g,w,h,center,m,0); // upright clue card with physical wood supports
  box(g,w+.12,.14,.42,edge,center.x,center.y-h/2-.13,z-.13);
  for(const s of [-1,1]){const leg=box(g,.15,1.35,.20,edge,center.x+s*w*.25,center.y-h/2-.73,z-.29);leg.rotation.z=s*.07;}
  return p;
 }
 function logicalRect(n){const r=root.getBoundingClientRect(),b=n.getBoundingClientRect(),s=r.width/1920;return{x:(b.x-r.x)/s,y:(b.y-r.y)/s,w:b.width/s,h:b.height/s};}
 function wipe(){while(meshGroup.children.length){const o=meshGroup.children[0];o.removeFromParent();o.traverse(x=>x.geometry?.dispose());}animated=[];}
 function roster(screen){return [...screen.querySelectorAll('.player-rail .pt')].map((n,i)=>({id:n.getAttribute('data-id')||'seat-'+i,seat:i,name:n.querySelector('.pt-name')?.textContent?.trim()||'',color:n.style.getPropertyValue('--c').trim(),status:n.classList.contains('is-turn')||n.classList.contains('is-ask')?'active':n.classList.contains('is-done')?'celebrate':n.classList.contains('is-gave')?'wrong':'think'}))}
 function read(){const screen=root.querySelector('.tv-screen:not([hidden])');if(!screen)return null;
  let shot=screen.querySelector('.stage-shot'),home=screen.querySelector('.home-left'),deal=screen.querySelector('.deal'),result=screen.querySelector('.result'),quick=screen.querySelector('.stage--quick,.qturn'),review=screen.querySelector('.review-head'),lobby=screen.querySelector('.qr-card');
  if(shot){let state=['turn','free','verify','reveal','miss'].find(p=>shot.classList.contains('stage-'+p))||'turn';const players=roster(screen);players.forEach(p=>identity.set(p.name,{id:p.id,seat:p.seat}));const name=shot.querySelector('.stage-name')?.textContent||'',focus=['reveal','miss'].includes(state)?players.find(p=>name.startsWith(p.name)):players.find(p=>p.status==='active')||players.find(p=>name.startsWith(p.name));return{phase:state,players,focus:focus?.id,signature:name+'|'+shot.querySelector('.stage-kicker')?.textContent,shot,screen};}
  if(home)return{phase:'home',signature:'home',screen,players:[]};
  if(deal){const players=[...screen.querySelectorAll('.deal-players .mini')].map((n,i)=>({id:'deal-'+i,seat:i,name:n.querySelector('.mini-name')?.textContent,color:n.querySelector('.note')?.style.getPropertyValue('--c'),status:'ready'}));return{phase:'deal',signature:deal.querySelector('.deal-step')?.textContent||'',screen,players};}
  if(lobby)return{phase:'lobby',signature:'lobby',screen,players:[]};
  if(result){const steps=[...result.querySelectorAll('.pstep')],players=steps.map((n,i)=>({id:identity.get(n.querySelector('.pstep-name')?.textContent)?.id||'win-'+i,seat:identity.get(n.querySelector('.pstep-name')?.textContent)?.seat??i,name:n.querySelector('.pstep-name')?.textContent,color:n.querySelector('.note')?.style.getPropertyValue('--c'),status:'celebrate',target:logicalRect(n.querySelector('.note')),rank:n.querySelector('.pstep-base')?.textContent}));return{phase:'result',signature:result.querySelector('.podium-title')?.textContent||'',screen,players};}
  if(quick)return{phase:quick.classList.contains('qturn')?'quick-turn':'quick-ready',signature:quick.querySelector('.stage-name,.qturn-name')?.textContent||'',screen,players:[]};
  if(review)return{phase:'quick-review',signature:review.querySelector('.review-title')?.textContent||'',screen,players:[]};
  return null;
 }
 function enable(on){root.classList.toggle('who-3d-active',on);root.classList.toggle('who-world-active',on);mount.hidden=!on;active=on;if(!on)root.removeAttribute('data-who-world');}
 function removeCast(except){for(const [id,a] of cast)if(!except.has(id)){a.dispose();cast.delete(id);}}
 function setCast(s){
  const ids=new Set(s.players.map(p=>p.id));removeCast(ids);
  const n=s.players.length,playing=['turn','free','verify','reveal','miss'].includes(s.phase);
  for(let i=0;i<n;i++){const p=s.players[i];let a=cast.get(p.id),isNew=!a;
   if(isNew){a=createAvatar({id:p.id,seat:p.seat,color:p.color,scale:n>6?.62:.87});cast.set(p.id,a);castGroup.add(a.group);a.ready.then(ok=>{if(ok&&!disposed)stage.invalidate()});}
   const x=(i-(n-1)/2)*(17.30/n),base=[x,-3.61,1.35];
   let target=base,pose=p.status;
   if(s.phase==='home'){const q=point(395+i*150,358,-.15);target=[q.x,q.y,q.z];a.group.scale.setScalar(.70);}
   else if(s.phase==='result'&&p.target){const t=p.target,pp=point(t.x+t.w/2,t.y+t.h+14,.4);target=[pp.x,pp.y,.4];a.group.scale.setScalar(.85);}
   else if(playing&&p.id===s.focus&&s.phase!=='free'){target=[-6.05,-2.51,-.3];pose=s.phase==='reveal'?'celebrate':s.phase==='miss'?'wrong':s.phase==='verify'?'ready':'think';a.group.scale.setScalar(1.11);}
   else a.group.scale.setScalar(n>6?.62:.87);
   if(isNew||reduced){a.group.position.fromArray(target);}else if(a.group.position.distanceTo(new THREE.Vector3(...target))>.035)a.approach(target,.54);
   a.setPose(pose);
  }
  // Platforms remain below feet and never overlap the active character.
  if(playing){cyl(meshGroup,1.02,1.12,.98,dark,-6.05,-3.11,-.3);cyl(meshGroup,1.06,1.08,.12,amber,-6.05,-2.57,-.3);}
  if(s.phase==='result'){for(const p of s.players){if(!p.target)continue;const t=p.target,q=point(t.x+t.w/2,t.y+t.h+14,.4);box(meshGroup,1.95,.40,1.4,amber,q.x,q.y-.24,.4);}}
 }
 function render(s,eventChanged){
  wipe();phase=s.phase;root.dataset.whoWorld=phase;
  if(['turn','free','verify','reveal','miss'].includes(phase)){
   // Main message is ink on a physical standing note. Leave right side for timer or public reveal.
   const t=s.screen.querySelector('.stage-text');if(t){const r=logicalRect(t);let p=easel(meshGroup,r.x+r.w/2,r.y+r.h/2,r.w/100+.35,r.h/100+.26,-.32,paper);if(phase==='verify')p.rotation.z=.006;}
   const q=s.screen.querySelector('.reveal-card');if(q){const r=logicalRect(q);let p=easel(meshGroup,r.x+r.w/2,r.y+r.h/2,r.w/100+.14,r.h/100+.16,.18,q.classList.contains('is-gave')?paper:amber);if(eventChanged&&!reduced){p.rotation.y=-1.24;animated.push({p,t:0,d:.48,from:-1.24});root.classList.add('who-3d-revealing');}}
  }else if(phase==='home'){
   // An oversized physical deck standing behind the native title; actors on the left apron.
   let p=card(meshGroup,2.12,2.35,point(190,275,-.5),amber,-.12);card(meshGroup,2.16,2.38,point(182,282,-.76),paper,-.19);const base=point(547,371,-.15);box(meshGroup,4.7,.18,1.25,edge,base.x,base.y-.08,base.z);
   for(let i=0;i<3;i++){s.players.push({id:'home-'+i,seat:i,color:['#ed8c79','#75b6d2','#e1b06b'][i],status:'ready'});}
  }else if(phase==='lobby'){
   const n=s.screen.querySelector('.qr-card');if(n){const r=logicalRect(n);easel(meshGroup,r.x+r.w/2,r.y+r.h/2,r.w/100+.22,r.h/100+.22,-.25,dark);}
  }else if(phase==='deal'){
   const n=s.screen.querySelector('.deal');if(n){const r=logicalRect(n);easel(meshGroup,r.x+r.w/2,r.y+r.h/2,r.w/100+.15,r.h/100+.18,-.5,paper);}
  }else if(phase.startsWith('quick-')){
   const n=s.screen.querySelector('.stage--quick,.qturn,.review-head');if(n){const r=logicalRect(n);easel(meshGroup,r.x+r.w/2,r.y+r.h/2,r.w/100+.1,r.h/100+.18,-.3,dark);}
  }
  setCast(s);stage.invalidate();
 }
 function tick(dt){let change=false;for(const a of cast.values())change=a.update(dt)||change;for(const a of animated){a.t+=dt;let f=Math.min(1,a.t/a.d);a.p.rotation.y=a.from*(1-f)**3;change=true;if(f>.42)root.classList.remove('who-3d-revealing');}animated=animated.filter(a=>a.t<a.d);if(!animated.length&&![...cast.values()].some(a=>a.moving)){let fn=frameStop;frameStop=null;fn?.();}return change;}
 function sync(force=false){if(!stage.available||disposed)return;const s=read();if(!s){enable(false);removeCast(new Set());stageKey='';phase='none';return;}
  const k=s.phase+'|'+s.signature+'|'+s.players.map(p=>p.id+':'+p.status).join(',');if(!force&&k===stageKey)return;const changed=k!==stageKey;stageKey=k;if(changed)changes++;
  enable(true);root.classList.remove('who-3d-revealing');root.dataset.whoWorld=s.phase;root.style.setProperty('--who-world-seats',s.players.length||1);
  // CSS layout is computed before placing physical card faces; no old background nodes.
  render(s,changed);if(!frameStop)frameStop=stage.onFrame(tick);
 }
 function schedule(){if(scheduled)return;scheduled=requestAnimationFrame(()=>{scheduled=0;sync()});}
 const observer=new MutationObserver(rs=>{if(rs.some(r=>r.target!==mount&&!mount.contains(r.target)&&r.target!==root))schedule()});
 observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','style']});
 mount.addEventListener('rubox3dfallback',()=>{enable(false);observer.disconnect()});
 function resized(){clearTimeout(settleTimer);settleTimer=setTimeout(()=>sync(true),100)}
 window.addEventListener('resize',resized);window.addEventListener('pagehide',()=>{disposed=true;observer.disconnect();window.removeEventListener('resize',resized);cancelAnimationFrame(scheduled);clearTimeout(settleTimer);removeCast(new Set());stage.dispose()},{once:true});
 if(stage.available){sync(true);setTimeout(schedule,300)}else{enable(false);observer.disconnect()}
 window.__who3dDiagnostics=()=>({available:stage.available,active,phase,changes,actors:cast.size,loaded:[...cast.values()].filter(a=>a.loaded).length,draws:stage.renderer?.info.render.calls||0,triangles:stage.renderer?.info.render.triangles||0,textures:stage.renderer?.info.memory.textures||0,moving:!!frameStop});
}
