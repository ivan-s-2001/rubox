/* Folded paper theatre: shared local WebGL stage, public DOM only.
   No reads from WhoApp.state(), phone data, network events or unrevealed answers. */
import {THREE,createStage} from '../../oss-3d/stage.js';
const root=document.querySelector('.tv-stage');
const renderMode=new URLSearchParams(location.search).get('render');
if(root&&!new URLSearchParams(location.search).has('flat')&&renderMode!=='2d'){
 const mount=document.createElement('div');mount.className='who-3d-world';root.prepend(mount);
 const stage=createStage({mount,camera:{position:[0,0,20],target:[0,0,0],orthoHeight:10.8},background:0x17254a,quality:{pixelRatio:renderMode==='low'?1:1.15,low:renderMode==='low'}});
 let group=null, key='',active=false,frameStop=null,scheduled=0,settleTimer=0,phase='none',changes=0;
 let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const materials=new Set(),geometries=new Set();
 const makeMat=(color,roughness=.84,metalness=0,transparent=false,opacity=1)=>{let m=new THREE.MeshStandardMaterial({color,roughness,metalness,transparent,opacity});materials.add(m);return m};
 const warm=makeMat(0xf8efd9),amber=makeMat(0xffc165,.72),creamEdge=makeMat(0xcbb587),navy=makeMat(0x243761,.88),shadow=makeMat(0x101a34,.9,0,true,.46),gold=makeMat(0xd9a34b,.38,.45);
 const add=(parent,geo,mat,x=0,y=0,z=0)=>{geometries.add(geo);let o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o};
 const world=(x,y)=>[(x-960)/100,(540-y)/100];
 const stageRect=()=>root.getBoundingClientRect();
 function logicalRect(node){let b=node.getBoundingClientRect(),r=stageRect(),scale=r.width/1920;return{x:(b.x-r.x)/scale,y:(b.y-r.y)/scale,w:b.width/scale,h:b.height/scale};}
 function rectShape(w,h,fold){let s=new THREE.Shape(),a=w/2,b=h/2;s.moveTo(-a,-b);s.lineTo(a-fold,-b);s.lineTo(a,-b+fold);s.lineTo(a,b);s.lineTo(-a,b);s.closePath();return s;}
 // Thin paper stock with real depth and an attached corner crease. No texture or baked glyph.
 function paper(rect,material,fold=.30,angle=0,thickness=.055,tilt=.045){
   const w=rect.w/100,h=rect.h/100,[x,y]=world(rect.x+rect.w/2,rect.y+rect.h/2),p=new THREE.Group();p.position.set(x,y,0.12);group.add(p);
   let f=Math.min(fold,w*.23,h*.23);let shadowGeo=new THREE.ShapeGeometry(rectShape(w,h,f));const sh=add(p,shadowGeo,shadow,.10,-.105,-.18);sh.scale.set(1.015,1.015,1);
   let geo=new THREE.ExtrudeGeometry(rectShape(w,h,f),{depth:thickness,bevelEnabled:true,bevelSize:.014,bevelThickness:.013,bevelSegments:1,curveSegments:2});
   add(p,geo,material);let foldShape=new THREE.Shape();foldShape.moveTo(w/2-f,-h/2);foldShape.lineTo(w/2-f,-h/2+f);foldShape.lineTo(w/2,-h/2+f);foldShape.closePath();
   let fm=material===warm?creamEdge:makeMat(material.color.clone().multiplyScalar(.62));add(p,new THREE.ExtrudeGeometry(foldShape,{depth:.014,bevelEnabled:false}),fm,0,0,thickness+.028);
   p.rotation.set(tilt,-tilt*.78,angle);return p;
 }
 function podium(rect){const [x,y]=world(rect.x+rect.w/2,rect.y+rect.h/2),g=new THREE.Group();g.position.set(x,y,.10);group.add(g);let w=rect.w/100,h=rect.h/100;add(g,new THREE.BoxGeometry(w,h,.30),amber);add(g,new THREE.BoxGeometry(w+.10,.12,.43),gold,0,-h/2,.01);add(g,new THREE.BoxGeometry(w+.13,.09,.38),gold,0,h/2,.02);g.rotation.x=.06;return g;}
 // Stage-space 3D surfaces, not fake rectangular UI. The visible DOM text remains the accessible ink layer.
 function panel(rect){let p=paper(rect,warm,.45,0,.045,.009);return p;}
 function disposeGroup(){if(!group)return;stage.scene.remove(group);group.traverse(o=>{if(o.geometry){o.geometry.dispose();geometries.delete(o.geometry)}if(o.material&&!([warm,amber,creamEdge,navy,shadow,gold].includes(o.material))){o.material.dispose();materials.delete(o.material)}});group=null;}
 function getVisibleScreen(){return root.querySelector('.tv-screen:not([hidden])');}
 function read(){let screen=getVisibleScreen();if(!screen)return null;
   let shot=screen.querySelector('.stage-shot'),home=screen.querySelector('.home-left'),deal=screen.querySelector('.deal'),result=screen.querySelector('.result'),quick=screen.querySelector('.stage--quick,.qturn'),review=screen.querySelector('.review-head'),lobby=screen.querySelector('.qr-card');
   if(shot){let state=['turn','free','verify','reveal','miss'].find(p=>shot.classList.contains('stage-'+p))||'turn';const b=logicalRect(shot);const avatar=shot.querySelector('.stage-ava .note');const reveal=state==='reveal'?shot.querySelector('.reveal-card'):null;return{phase:state,signature:shot.querySelector('.stage-name')?.textContent||'',body:b,avatar:avatar?{rect:logicalRect(avatar),color:getComputedStyle(avatar).getPropertyValue('--c').trim()}:null,reveal:reveal?{rect:logicalRect(reveal),gave:reveal.classList.contains('is-gave')}:null};}
   if(quick){let n=quick.querySelector('.note');return{phase:quick.classList.contains('qturn')?'quick-turn':'quick-ready',signature:quick.querySelector('.stage-name,.qturn-name')?.textContent||'',body:logicalRect(quick),avatar:n?{rect:logicalRect(n),color:getComputedStyle(n).getPropertyValue('--c').trim()}:null};}
   if(review){let n=review.querySelector('.note');return{phase:'quick-review',signature:review.querySelector('.review-title')?.textContent||'',avatar:n?{rect:logicalRect(n),color:getComputedStyle(n).getPropertyValue('--c').trim()}:null};}
   if(lobby){return{phase:'lobby',signature:'lobby',body:logicalRect(lobby)};}
   if(deal){return{phase:'deal',signature:deal.querySelector('.deal-step')?.textContent||'',body:logicalRect(deal)};}
   if(result){const steps=[...result.querySelectorAll('.pstep .note')].map(n=>({rect:logicalRect(n),color:getComputedStyle(n).getPropertyValue('--c').trim()}));const bases=[...result.querySelectorAll('.pstep-base')].map(logicalRect);return{phase:'result',signature:result.querySelector('.podium-title')?.textContent||'',steps,bases};}
   if(home){let b=logicalRect(home),title=logicalRect(home.querySelector('.home-title'));return{phase:'home',signature:'home',avatar:{rect:{x:b.x+12,y:title.y-228,w:174,h:188},color:'#ffc165'}};}
   return null;
 }
 function enable(on){root.classList.toggle('who-3d-active',on);if(!on)root.classList.remove('who-3d-revealing','who-3d-moving');mount.hidden=!on;active=on;}
 function sync(force=false){if(!stage.available)return;let s=read();if(!s){enable(false);key='';phase='none';return;}let k=s.phase+'|'+s.signature+'|'+Math.round(s.body?.h||0)+'|'+(s.avatar?.color||'')+'|'+(s.steps?.length||0);let eventChanged=k!==key;if(!force&&!eventChanged)return;key=k;phase=s.phase;if(eventChanged)changes++;if(frameStop){frameStop();frameStop=null;}disposeGroup();group=new THREE.Group();stage.scene.add(group);const animated=[];
   // Warm desk notes in phase geometry. The actual folded edges are separate meshes.
   if(s.phase==='home'){const r=s.avatar.rect;let stack=paper({x:r.x-12,y:r.y+10,w:r.w,h:r.h},navy,.38,-.16,.050,.09);stack.position.z=-.12;let front=paper(r,amber,.40,.15,.06,.10);animated.push(front);}
   else if(s.phase==='deal'){const r=s.body;panel(r);}
   else if(s.phase==='lobby'){const r=s.body;paper(r,navy,.30,0,.085,.02);}
   else if(s.phase.startsWith('quick-')){if(s.body)paper(s.body,navy,.40,0,.08,.008);if(s.avatar){let n=paper(s.avatar.rect,makeMat(s.avatar.color||'#ffc165'),.32,.08,.08,.13);n.position.z=.58;animated.push(n);}}
   else if(s.phase==='result'){for(let x of s.bases){let base=podium(x);base.userData.podium=true;animated.push(base);}for(let n of s.steps)animated.push(paper(n.rect,makeMat(n.color||'#ffc165'),.32,.08,.08,.11));}
   else{const r=s.body,right=s.phase==='reveal'?555:s.phase==='miss'?0:390;panel({x:r.x,y:r.y+30,w:r.w-right,h:r.h-56});if(s.avatar){let note=paper(s.avatar.rect,makeMat(s.avatar.color||'#ffc165'),.52,.10,.08,.13);note.position.z=.58;animated.push(note);}if(s.reveal){let note=paper(s.reveal.rect,s.reveal.gave?warm:amber,.42,-.036,.075,.05);note.position.z=.38;note.userData.reveal=true;animated.push(note);}}
   // Slight dolly per phase, bounded so HTML ink never crosses the physical sheet.
   let cam=s.phase==='reveal'?{position:[.10,0,20],target:[.10,0,0],orthoHeight:10.93}:s.phase==='result'?{position:[-.08,0,20],target:[-.08,0,0],orthoHeight:10.9}:{position:[0,0,20],target:[0,0,0],orthoHeight:10.8};stage.setCamera(cam,eventChanged?.32:0);enable(true);root.classList.remove('who-3d-revealing','who-3d-moving');
   if(!reduced&&eventChanged&&animated.length){let t=0,duration=s.phase==='reveal'?.50:.36;const originals=animated.map(o=>({x:o.position.x,y:o.position.y,z:o.position.z,rx:o.rotation.x,ry:o.rotation.y}));
      root.classList.add('who-3d-moving');if(s.phase==='reveal')root.classList.add('who-3d-revealing');
      const pose=ease=>{for(let i=0;i<animated.length;i++){const o=animated[i],a=originals[i],q=1-ease;o.position.y=a.y+q*(o.userData.podium?-.28:.22);o.position.z=a.z+q*.22;o.rotation.x=a.rx+q*.14;o.rotation.y=a.ry+q*(o.userData.reveal?-1.35:0);}};pose(0);
      frameStop=stage.onFrame(dt=>{t+=dt;let f=Math.min(1,t/duration),ease=1-(1-f)**3;pose(ease);if(f>.36)root.classList.remove('who-3d-revealing','who-3d-moving');if(f>=1){let stop=frameStop;frameStop=null;stop?.();}return true;});}stage.invalidate();
 }
 function schedule(){if(scheduled)return;scheduled=requestAnimationFrame(()=>{scheduled=0;sync();});}
 const observer=new MutationObserver(records=>{if(records.some(r=>r.target!==mount&&!mount.contains(r.target)))schedule()});observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','style']});
 mount.addEventListener('rubox3dfallback',()=>{enable(false);observer.disconnect();});
 function resized(){clearTimeout(settleTimer);settleTimer=setTimeout(()=>sync(true),80);}
 window.addEventListener('resize',resized);window.addEventListener('pagehide',()=>{observer.disconnect();window.removeEventListener('resize',resized);cancelAnimationFrame(scheduled);clearTimeout(settleTimer);stage.dispose();},{once:true});
 if(stage.available){sync(true);setTimeout(schedule,300);}else{enable(false);observer.disconnect();}
 window.__who3dDiagnostics=()=>({available:stage.available,active,phase,changes,draws:stage.renderer?.info.render.calls||0,triangles:stage.renderer?.info.render.triangles||0,textures:stage.renderer?.info.memory.textures||0,geometries:stage.renderer?.info.memory.geometries||0,moving:!!frameStop});
}
