/* RuBox editorial stage. Original procedural geometry, no provider or network.
   Only rendered public DOM is observed. No Brek/Party/answer bank access. */
import {THREE,createStage} from '/oss-3d/stage.js';
const root=document.querySelector('.tv-stage');
const params=new URLSearchParams(location.search);
if(root&&!params.has('no3d')&&params.get('render')!=='2d')boot();
function boot(){
  const mount=document.createElement('div');mount.className='bn3d-world';mount.setAttribute('aria-hidden','true');root.prepend(mount);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),quality=params.get('render')==='low'||params.get('quality')==='low'?'low':{pixelRatio:1,shadows:false};
  const initial={position:[0,1.8,20],target:[0,0,0],orthoHeight:12};
  let st;try{st=createStage({mount,camera:initial,background:'#211912',quality});if(!st.available){mount.remove();return;}}catch(e){mount.remove();return;}
  const {scene,camera,lights}=st;
  lights.ambient.intensity=1.6;lights.key.intensity=2.2;lights.fill.intensity=.8;lights.rim.intensity=.5;
  lights.key.position.set(-5,7,10);lights.fill.position.set(7,-2,7);
  const mats={
    paper:new THREE.MeshBasicMaterial({color:'#f0e7d0',toneMapped:false}),
    dark:new THREE.MeshBasicMaterial({color:'#282019',toneMapped:false}),
    red:new THREE.MeshBasicMaterial({color:'#b83b32',toneMapped:false}),
    gold:new THREE.MeshBasicMaterial({color:'#d9af66',toneMapped:false}), dark2:new THREE.MeshBasicMaterial({color:'#2b2721',toneMapped:false}),
    edge:new THREE.MeshStandardMaterial({color:'#c3ae87',roughness:.83}),
    darkEdge:new THREE.MeshStandardMaterial({color:'#3e2d23',roughness:.72}),
    redEdge:new THREE.MeshStandardMaterial({color:'#792b24',roughness:.67}),
    shadow:new THREE.MeshBasicMaterial({color:'#130e0b',transparent:true,opacity:.58,depthWrite:false}),
    fold:new THREE.MeshBasicMaterial({color:'#d6c6a5',toneMapped:false}),
    wood:new THREE.MeshStandardMaterial({color:'#50372a',roughness:.94}),
    brass:new THREE.MeshStandardMaterial({color:'#aa7748',metalness:.64,roughness:.35}),
    ink:new THREE.MeshStandardMaterial({color:'#4c1618',roughness:.44}),
    ebony:new THREE.MeshStandardMaterial({color:'#221615',roughness:.58})
  };
  const boxGeo=new THREE.BoxGeometry(1,1,1),planeGeo=new THREE.PlaneGeometry(1,1),foldGeo=new THREE.BufferGeometry();
  foldGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-1,0,0,0,-1,0],3));foldGeo.computeVertexNormals();
  // Distinct surface: seeded hand-painted fine grain on a real table plane.
  function grain(){
    const c=document.createElement('canvas');c.width=1024;c.height=512;const cx=c.getContext('2d');if(!cx)return null;
    cx.fillStyle='#544438';cx.fillRect(0,0,c.width,c.height);let seed=2026;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)|0)>>>0;
    for(let i=0;i<1900;i++){const y=rnd()%512,x=rnd()%1024,len=40+rnd()%280;cx.strokeStyle=i%4?'rgba(130,87,51,.024)':'rgba(14,9,6,.047)';cx.beginPath();cx.moveTo(x,y);cx.bezierCurveTo(x+len*.35,y+((rnd()%7)-3),x+len*.7,y-2,x+len,y+1);cx.stroke();}
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;return tex;
  }
  const deskMat=new THREE.MeshStandardMaterial({color:'#c6b6a2',map:grain(),roughness:.96});
  const table=new THREE.Mesh(new THREE.PlaneGeometry(30,18),deskMat);table.position.z=-1.05;scene.add(table);
  // Real bevel-like layers and mechanical props placed at the edge, never in the answer flow.
  const scenery=new THREE.Group();scene.add(scenery);
  function cube(w,h,d,mat,x=0,y=0,z=0){const m=new THREE.Mesh(boxGeo,mat);m.scale.set(w,h,d);m.position.set(x,y,z);return m;}
  const ledger=new THREE.Group();ledger.position.set(-10.15,-3.95,-.58);ledger.scale.set(.36,.44,.7);ledger.rotation.z=.04;
  for(let i=0;i<4;i++)ledger.add(cube(1.7,2.4,.035,i===3?mats.paper:mats.edge,.02*i,-.023*i,.04*i));
  ledger.add(cube(1.7,.16,.025,mats.red,0,-.86,.19));scenery.add(ledger);
  const pen=new THREE.Group();pen.position.set(-10.16,.15,-.5);pen.scale.set(.75,.38,.8);pen.rotation.z=-.10;
  pen.add(cube(.12,2.9,.13,mats.ebony),cube(.13,.5,.13,mats.brass,0,1.63,0),cube(.035,.65,.028,mats.brass,.07,.87,.09));scenery.add(pen);
  const pad=new THREE.Group();pad.position.set(10.12,-4.3,-.54);pad.scale.set(.35,.52,.65);pad.rotation.z=-.03;pad.add(cube(1.8,1.32,.19,mats.ebony),cube(1.54,1.08,.06,mats.ink,0,0,.13));scenery.add(pad);
  const stamp=new THREE.Group();
  stamp.add(cube(.82,.48,.13,mats.ink),cube(.90,.54,.07,mats.brass,0,0,.115));
  const handleMat=new THREE.MeshStandardMaterial({color:'#82352d',roughness:.48});
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.13,.21,.53,12),handleMat);stem.rotation.x=Math.PI/2;stem.position.z=.42;stamp.add(stem);
  const grip=new THREE.Mesh(new THREE.SphereGeometry(.24,14,9),handleMat);grip.scale.set(1.1,.89,1.2);grip.position.z=.74;stamp.add(grip);
  stamp.position.set(10.12,-4.25,.1);stamp.rotation.set(.16,.18,-.10);stamp.scale.setScalar(.60);scenery.add(stamp);
  // Finite paper flecks; kept behind UI and never sent to phones.
  const flecks=new THREE.Group(),chips=[];scene.add(flecks);
  for(let i=0;i<18;i++){const m=cube(.07+(i%3)*.035,.10+(i%4)*.03,.024,i%3===0?mats.red:mats.edge);m.visible=false;flecks.add(m);chips.push(m);}
  const snowPos=new Float32Array(40*3),snowSpeeds=[];
  for(let i=0;i<40;i++){snowPos[i*3]=-10.5+(i*7.37)%21;snowPos[i*3+1]=-5.8+(i*3.13)%11.6;snowPos[i*3+2]=-.75+(i%3)*.035;snowSpeeds[i]=.08+(i%4)*.045;}
  const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPos,3));
  const snowPts=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:'#eee5d3',size:.04,opacity:.56,transparent:true,depthWrite:false}));snowPts.visible=false;scene.add(snowPts);
  let stopSnow=null,snowTime=0;
  function snowSync(){const active=document.body.classList.contains('bn-fest')&&!!root.querySelector('.bn-decor:not([hidden]) .bn-snow:not([hidden])');snowPts.visible=active;
    if(active&&!reduce.matches&&quality!=='low'&&!stopSnow){stopSnow=st.onFrame((dt,elapsed)=>{if(elapsed-snowTime<.26)return false;const step=snowTime?Math.min(.5,elapsed-snowTime):.26;snowTime=elapsed;for(let i=0;i<40;i++){const n=i*3;snowPos[n]+=.015*Math.sin(i+elapsed);snowPos[n+1]-=snowSpeeds[i]*step;if(snowPos[n+1]<-6)snowPos[n+1]+=12;}snowGeo.attributes.position.needsUpdate=true;return true;});}
    if((!active||reduce.matches||quality==='low')&&stopSnow){stopSnow();stopSnow=null;}
  }
  const plates=new Map(),select='.bn-paper,.bn-clip,.bn-row,.bn-sum-item,.bn-pod-step,.bn-tile,.bn-festcard,.bn-timer,.bn-opt,.bn-rv-q,.bn-rv-why,.bn-rv-author';
  let phase='',raf=0,dead=false,stop=null,until=0,lastStamp=null,stampStarted=0;
  function show(n){return n.isConnected && !n.closest('[hidden]') && n.getClientRects().length!==0 && getComputedStyle(n).visibility!=='hidden';}
  function plateMode(n){
    if(n.matches('.bn-paper,.bn-clip,.bn-row.is-first,.bn-sum-item.is-truth'))return 'paper';
    if(n.matches('.bn-pod--1 .bn-pod-step'))return 'red';if(n.matches('.bn-opt.is-focus'))return 'gold';if(n.matches('.bn-tile.is-focus'))return 'dark2';return 'dark';
  }
  function newPlate(mode){
    const g=new THREE.Group(),sh=cube(1,1,.04,mats.shadow,0,-.04,-.04),base=cube(1,1,.08,mode==='paper'?mats.edge:mode==='red'?mats.redEdge:mats.darkEdge),top=new THREE.Mesh(planeGeo,mats[mode]),fold=new THREE.Mesh(foldGeo,mats.fold);
    top.position.z=.049;fold.position.z=.051;g.add(sh,base,top,fold);fold.visible=mode==='paper';scene.add(g);return {g,sh,base,top,fold,mode,born:performance.now()};
  }
  // Camera-aligned paper faces and true side-thickness map precisely onto native DOM labels.
  // Rectangles are read only from visible elements; this module never accesses hidden truth/data.
  function project(x,y,z=0){
    const m=mount.getBoundingClientRect(),h=camera.top-camera.bottom,w=camera.right-camera.left;
    return camera.localToWorld(new THREE.Vector3(((x-m.left)/m.width-.5)*w,(.5-(y-m.top)/m.height)*h,-Math.hypot(...camera.position.toArray())+z));
  }
  function align(n,p){
    const r=n.getBoundingClientRect(),m=mount.getBoundingClientRect();if(!m.width||!m.height||r.width<=0||r.height<=0)return false;
    let a=0;
    for(let e=n;e&&e!==root;e=e.parentElement){let s=getComputedStyle(e).transform;if(s&&s!=='none'){try{let x=new DOMMatrixReadOnly(s);a+=Math.atan2(x.b,x.a);}catch{}}}
    let c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),den=c*c-s*s;
    let ww=den>.5?(c*r.width-s*r.height)/den:r.width,hh=den>.5?(c*r.height-s*r.width)/den:r.height;
    if(ww<=0||hh<=0){ww=r.width;hh=r.height;}
    let w=ww/m.width*(camera.right-camera.left),h=hh/m.height*(camera.top-camera.bottom);
    p.g.position.copy(project(r.left+r.width/2,r.top+r.height/2,.27));
    p.g.quaternion.copy(camera.quaternion);p.g.rotateZ(-a);
    p.base.scale.set(w,h,.09);p.top.scale.set(w,h,1);p.sh.scale.set(w+.03,h+.05,.035);p.sh.position.set(.03,-.065,-.065);
    const f=Math.min(.11,w*.09,h*.16);p.fold.position.set(w/2,h/2,.052);p.fold.scale.set(f,f,1);p.fold.rotation.x=reduce.matches?0:Math.max(0,1-(performance.now()-p.born)/310)*.75;
    return true;
  }
  function sync(){
    if(dead||!st.available)return;
    const ph=root.querySelector('.tv-screen:not([hidden]) .bn-phase'),active=root.querySelector('.tv-screen:not([hidden])');
    const next=ph?.className.match(/bn-phase--(\w+)/)?.[1]||active?.id||active?.className||'home';
    const changed=phase!==next;
    const visible=new Set(Array.from(root.querySelectorAll(select)).filter(show));
    for(let [n,p] of plates)if(!visible.has(n)){scene.remove(p.g);plates.delete(n);n.classList.remove('bn3d-plate');}
    for(let n of visible){let m=plateMode(n),p=plates.get(n);if(p&&p.mode!==m){scene.remove(p.g);plates.delete(n);p=null;}
      if(!p){p=newPlate(m);if(!changed)p.born-=310;plates.set(n,p);} if(align(n,p)&&!n.classList.contains('bn3d-plate'))n.classList.add('bn3d-plate');
    }
    if(changed){phase=next;until=performance.now()+360;if(!reduce.matches)st.setCamera({position:[phase==='reveal' ? .32 : 0,phase==='scores' ? 2.15 : 1.8,20],target:[0,0,0],orthoHeight:12},.32);}
    // The native stamp is hidden until the public reveal. Never inspect its text or truth class.
    const realStamp=Array.from(root.querySelectorAll('.bn-stamp')).find(show);
    if(realStamp&&realStamp!==lastStamp){lastStamp=realStamp;stampStarted=performance.now();until=Math.max(until,stampStarted+650);}
    if(!realStamp)lastStamp=null;
    snowSync();st.invalidate();
    const info=st.renderer?.info;
    if(info){mount.dataset.drawCalls=String(info.render.calls);mount.dataset.triangles=String(info.render.triangles);mount.dataset.geometries=String(info.memory.geometries);mount.dataset.textures=String(info.memory.textures);}
    if(!stop && !reduce.matches && performance.now()<until){stop=st.onFrame(()=>{for(let [n,p] of plates)if(show(n))align(n,p);animate();const ri=st.renderer?.info;if(ri){mount.dataset.drawCalls=String(ri.render.calls);mount.dataset.triangles=String(ri.render.triangles);mount.dataset.geometries=String(ri.memory.geometries);mount.dataset.textures=String(ri.memory.textures);}if(performance.now()>=until){let off=stop;stop=null;off?.();}return true;});}
    if(reduce.matches){stamp.position.set(10.12,-4.25,.1);chips.forEach(m=>m.visible=false);}
  }
  function animate(){
    let t=(performance.now()-stampStarted)/1000;
    if(lastStamp&&stampStarted&&t<.65){
      const r=lastStamp.getBoundingClientRect(),m=mount.getBoundingClientRect(),hit=project(Math.min(m.right-22,r.right+16),r.top+r.height*.22,.05);
      const u=t<.21?t/.21:Math.max(0,1-(t-.21)/.44);
      stamp.position.lerpVectors(new THREE.Vector3(10.12,-4.25,.1),hit,u);
      stamp.position.z+=Math.sin(Math.PI*u)*.8;stamp.rotation.z=-.21+u*.36;
      for(let i=0;i<chips.length;i++){let b=chips[i],p=Math.max(0,t-.21)*2.1;b.visible=t>.21&&t<.58;b.position.copy(hit).add(new THREE.Vector3(Math.cos(i*2.39)*p*(.3+i%4*.09),Math.sin(i*2.39)*p*.42,-.22));b.rotation.z=i+p*2;}
    } else {stamp.position.set(10.12,-4.25,.1);stamp.rotation.z=-.21;chips.forEach(m=>m.visible=false);}
  }
  const schedule=()=>{if(dead||raf)return;raf=requestAnimationFrame(()=>{raf=0;sync();});};
  const watchSelect=select+',.bn-stamp,.bn-phase,.tv-screen,.bn-decor,.bn-snow';
  const relevant=n=>n.nodeType===1&&(n.matches?.(watchSelect)||n.querySelector?.(watchSelect));
  const observer=new MutationObserver(records=>{if(records.some(r=>{
    if(r.target===mount||mount.contains(r.target))return false;
    if(r.type==='childList')return [...r.addedNodes,...r.removedNodes].some(relevant);
    if(r.attributeName==='hidden')return r.target.matches?.(watchSelect)||r.target.querySelector?.(watchSelect);
    return r.target.matches?.('.bn-stamp,.bn-phase,.tv-screen,.bn-tile,.bn-opt');
  }))schedule();});
  observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});
  const resize=new ResizeObserver(schedule);resize.observe(root);
  function fallback(){if(dead)return;dead=true;observer.disconnect();resize.disconnect();if(raf)cancelAnimationFrame(raf);stop?.();stopSnow?.();for(let n of plates.keys())n.classList.remove('bn3d-plate');plates.clear();root.classList.remove('bn3d-live');st.dispose();mount.remove();}
  mount.addEventListener('rubox3dfallback',fallback,{once:true});window.addEventListener('pagehide',fallback,{once:true});
  // No overlay is altered before a working stage is established.
  root.classList.add('bn3d-live');schedule();
}
