/* The showroom is presentation only. The existing screen owns all text,
 * focus, timers, controls, scores and game state. No engine reads or room writes. */
import {THREE,createStage} from '/oss-3d/stage.js';
const host=document.querySelector('.tv-stage');
const renderMode=new URLSearchParams(location.search).get('render');
if(host&&renderMode!=='2d') install(host);
function install(host){
  const mount=document.createElement('div');
  mount.className='sv-world'; mount.setAttribute('aria-hidden','true');
  host.prepend(mount);
  const views={
    menu:{position:[3,7,23],target:[0,4,0],orthoHeight:12},
    board:{position:[0,6,24],target:[0,4,0],orthoHeight:12},
    question:{position:[-2,5,21],target:[0,4,0],orthoHeight:10.8},
    answer:{position:[2,5.5,20],target:[0,4,0],orthoHeight:10.8},
    special:{position:[3,7,22],target:[0,4,0],orthoHeight:11.2},
    final:{position:[0,7,24],target:[0,4,0],orthoHeight:11.3},
    result:{position:[-3,8,24],target:[0,4,0],orthoHeight:12}
  };
  let stage;
  try { stage=createStage({mount,camera:views.menu,background:0x07121f,quality:renderMode==='low'?'low':'auto'}); }
  catch(e){mount.remove(); return;}
  if(!stage?.available){stage?.dispose();mount.remove(); return;}
  let active=true, cameraPhase='', tiles=[], revision='', pending=0, stopFrames=null,lastTransition=null,revealAt=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g=new THREE.BoxGeometry(1,1,1);
  // Four physical bevel strips around the lit face, with their own normals.
  // Rectangles stay aligned with the HTML while actual metal depth is shaded.
  function bevelGeometry(ix,iy){
    const outside=[[-.5,-.5,.04],[.5,-.5,.04],[.5,.5,.04],[-.5,.5,.04]];
    const inside=[[-.5+ix,-.5+iy,.19],[.5-ix,-.5+iy,.19],[.5-ix,.5-iy,.19],[-.5+ix,.5-iy,.19]];
    const points=[];
    for(let i=0;i<4;i++){const j=(i+1)%4;for(const p of [outside[i],outside[j],inside[j],outside[i],inside[j],inside[i]])points.push(...p);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.computeVertexNormals();return geo;
  }
  const bevel=bevelGeometry(.027,.075),largeBevel=bevelGeometry(.006,.015);
  const env=new THREE.Group(), screen=new THREE.Group();
  stage.scene.add(env,screen);
  const material=(color,metalness=0,roughness=.55,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity});
  const dark=material(0x0b1c31,.25,.68), deep=material(0x112f4f,.35,.55,0x0c2644,.35);
  const steel=material(0x57788b,.56,.34), brass=material(0xb78a48,.58,.36,0x79501a,.23);
  const gold=material(0xe4b970,.35,.33,0xaf8438,.45), navy=material(0x173b58,.22,.46,0x102e4c,.42);
  const blue=material(0x194263,.25,.48,0x0a3658,.55), mute=material(0x0a1728,.20,.65,0x06121e,.20);
  const white=material(0xe9d9b6,.06,.65,0x6a5132,.42), green=material(0x38766e,.22,.49,0x235851,.25);
  const qBlue=material(0x15344f,.14,.56,0x102c46,.55);
  const inner=material(0x101b2c,.24,.68), lamp=material(0xeaba66,.15,.4,0xffb550,1.6);
  function box(parent,w,h,d,m,x=0,y=0,z=0){
    const ob=new THREE.Mesh(g,m); ob.position.set(x,y,z); ob.scale.set(w,h,d); parent.add(ob); return ob;
  }
  // Real, permanent studio: tiered floor, recessed metal wall, brass mullions,
  // six independent overhead lamps. These move in parallax under the camera.
  box(env,31,.38,23,dark,0,-1.7,-2);
  box(env,27,.15,18,dark,0,-1.46,-2);
  box(env,28,15,.34,deep,0,5,-7);
  for(const x of [-11.6,-9.6,9.6,11.6]){
    box(env,.46,13,1.3,steel,x,5,-5.7);
    box(env,.10,12.65,.20,brass,x,5,-4.95);
    box(env,.96,.26,1.72,dark,x,-1.18,-5.7);
  }
  for(const x of [-11.2,-7.2,-3.6,3.6,7.2,11.2]){
    box(env,2,.30,1.3,inner,x,9.72,-3);
    box(env,1.25,.04,.70,lamp,x,9.54,-2.62);
  }
  for(let i=0;i<4;i++) box(env,25-i*.6,.035,.035,steel,0,-1.32,-4+i*.75);
  const fill=new THREE.DirectionalLight(0xffe6c6,1.0);fill.position.set(-5,9,16);stage.scene.add(fill);
  const backLight=new THREE.DirectionalLight(0x729fef,.7);backLight.position.set(6,7,-4);stage.scene.add(backLight);
  // Native UI rectangles determine the exact readable overlay extents. Every
  // rectangle below is a lit solid with front, edge and recessed backing.
  const selectors=[
    ['.sv-board','back'],['.sv-theme','theme'],['.sv-cell:not(.is-none)','cell'],
    ['.sv-q','question'],['.sv-answer','answer'],['.sv-plate','score'],
    ['.sv-pod-block','podium'],['.sv-ftheme','theme'],['.sv-fcard','card'],
    ['.sv-bid','card'],['.sv-stand','card']
  ];
  const colorCache=new Map();
  function playerColor(el){
    const c=getComputedStyle(el).getPropertyValue('--c').trim();
    if(!/^#[\da-f]{3,8}$/i.test(c))return gold;
    if(!colorCache.has(c))colorCache.set(c,material(c,.15,.48,c,.23));
    return colorCache.get(c);
  }
  function metrics(el,kind,stageRect){
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')return null;
    const cls=el.classList, focus=cls.contains('is-focus');
    let face=blue, edge=steel, strip=null;
    if(kind==='back'){face=inner;edge=brass;}
    else if(kind==='theme'){face=navy;edge=steel;}
    else if(kind==='question'){face=qBlue;edge=cls.contains('sv-q--open')?gold:brass;}
    else if(kind==='answer'){face=white;edge=gold;}
    else if(kind==='score'||kind==='podium'){face=navy;edge=steel;strip=playerColor(el);if(cls.contains('is-picker')||cls.contains('is-answering')){edge=gold;face=blue;}}
    else if(kind==='card'){face=navy;edge=steel;}
    if(cls.contains('is-done')||cls.contains('is-gone')){face=mute;edge=dark;}
    if(focus){face=gold;edge=gold;}
    return{kind,face,edge,strip,x:(r.left-stageRect.left)/stageRect.width,y:(r.top-stageRect.top)/stageRect.height,w:r.width/stageRect.width,h:r.height/stageRect.height};
  }
  function phaseOf(root){
    if(!root)return 'menu';
    if(root.querySelector('.sv-board'))return 'board';
    if(root.querySelector('.sv-podium,.sv-break'))return 'result';
    if(root.querySelector('.sv-final'))return 'final';
    if(root.querySelector('.sv-q--shown'))return 'answer';
    if(root.querySelector('.sv-q--auction,.sv-q--cat'))return 'special';
    if(root.querySelector('.sv-q'))return 'question';
    return 'menu';
  }
  function queue(){if(!active||pending)return;pending=requestAnimationFrame(()=>{pending=0;update();});}
  const camera=stage.camera;
  const cameraPos=new THREE.Vector3(),worldMatrix=new THREE.Matrix4();
  let batches=[];
  function place(){
    if(!active)return;
    const width=camera.right-camera.left,height=camera.top-camera.bottom;
    if(!Number.isFinite(width)||!Number.isFinite(height))return;
    screen.quaternion.copy(camera.quaternion);
    cameraPos.set(0,0,-12).applyQuaternion(camera.quaternion).add(camera.position);
    screen.position.copy(cameraPos);
    for(const t of tiles){
      const o=t.obj,b=t.bounds;
      o.position.set((b.x+b.w/2-.5)*width,(.5-b.y-b.h/2)*height, t.level);
      o.scale.set(b.w*width,b.h*height,1);
      const p=reduced?1:Math.max(0,Math.min(1,(performance.now()-revealAt)/360));
      if(b.kind==='answer'&&cameraPhase==='answer'){
        const e=1-(1-p)**3;
        o.rotation.y=.18*(1-e);
        o.position.z=t.level-.45*(1-e);
      }else{o.rotation.y=0;}
      o.updateMatrix();
      for(const part of t.parts){
        part.batch.mesh.setMatrixAt(part.slot,worldMatrix.multiplyMatrices(o.matrix,part.matrix));
      }
    }
    for(const b of batches)b.mesh.instanceMatrix.needsUpdate=true;
  }
  function update(){
    if(!active)return;
    const root=host.querySelector('.tv-screen:not([hidden])');
    const nextPhase=phaseOf(root);
    if(nextPhase!==cameraPhase){
      cameraPhase=nextPhase;if(nextPhase==='answer')revealAt=performance.now();stage.setCamera(views[nextPhase],.58);
      // A warm reveal/auction cue and a cooler active question. The native
      // state and UI timing are unchanged; lights have no game authority.
      const warm=nextPhase==='answer'||nextPhase==='special'||nextPhase==='result';
      stage.lights.key.color.set(warm?0xffd69a:0xe6edf8);
      stage.lights.rim.intensity=warm?1.4:.55;
      stage.lights.fill.intensity=warm?.95:1.55;
      stopFrames?.();
      const started=performance.now(),until=started+700; let frames=0;
      stopFrames=stage.onFrame(()=>{
        place();frames++;
        if(performance.now()>=until){lastTransition={frames,seconds:(performance.now()-started)/1000};stopFrames?.();stopFrames=null;queue();}
      });
    }
    if(!root)return;
    // The native screen has an 18px fade/slide entrance. Measure relative to
    // its own stage-sized rectangle, not the fixed host, so the geometry does
    // not inherit a transient y-offset if software rendering misses a frame.
    const r=root.getBoundingClientRect();if(!r.width||!r.height)return;
    const bounds=[];
    for(const [sel,kind] of selectors) for(const el of root.querySelectorAll(sel)){
      const b=metrics(el,kind,r);if(b)bounds.push(b);
    }
    const sig=JSON.stringify(bounds.map(b=>[b.kind,b.face.id,b.edge.id,b.strip?.id,...['x','y','w','h'].map(k=>Math.round(b[k]*5000))]));
    if(sig!==revision){
      revision=sig;for(const b of batches)b.mesh.dispose();screen.clear();tiles=[];batches=[];const grouped=new Map();
      for(const b of bounds){
        const ob=new THREE.Group();
        
        const large=b.kind==='back'||b.kind==='question';
        const level=b.kind==='back'?-1.0:b.kind==='question'?-0.6:b.kind==='answer'?0.45:0;
        box(ob,1,1,.20,dark,0,-.015,-.09);
        box(ob,1,1,.12,b.edge,0,0,.04);
        const frame=new THREE.Mesh(large?largeBevel:bevel,b.edge);ob.add(frame);
        const ew=large?.012:.054,eh=large?.030:.15;
        box(ob,1-ew,1-eh,.06,b.face,0,0,.161);
        if(b.strip)box(ob,.955,.07,.045,b.strip,0,.447,.21);
        const parts=[];
        for(const mesh of ob.children){
          mesh.updateMatrix();
          const key=mesh.geometry.id+':'+mesh.material.id;
          let batch=grouped.get(key);
          if(!batch){batch={geometry:mesh.geometry,material:mesh.material,count:0,mesh:null};grouped.set(key,batch);}
          parts.push({batch,slot:batch.count++,matrix:mesh.matrix.clone()});
        }
        // The group is used as a transform only. One GPU draw per shared
        // geometry/material batch, not four draws for each of the 30 tiles.
        ob.clear();
        tiles.push({obj:ob,bounds:b,level,parts});
      }
      batches=[...grouped.values()];
      for(const b of batches){
        b.mesh=new THREE.InstancedMesh(b.geometry,b.material,b.count);
        b.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        b.mesh.frustumCulled=false;screen.add(b.mesh);
      }
    }
    place();stage.invalidate();
    host.classList.add('sv-3d-ready');
  }
  const obs=new MutationObserver(records=>{if(records.some(r=>r.target!==mount&&!mount.contains(r.target)&&!(r.target===host&&r.type==='attributes')))queue();});
  obs.observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden']});
  
  const resize=new ResizeObserver(queue);resize.observe(host);addEventListener('resize',queue);
  const settle=()=>queue();host.addEventListener('animationend',settle);
  document.fonts?.ready.then(queue);
  function cleanup(){
    if(!active)return;active=false;host.classList.remove('sv-3d-ready');obs.disconnect();resize.disconnect();
    host.removeEventListener('animationend',settle);removeEventListener('resize',queue);stopFrames?.();cancelAnimationFrame(pending);
    g.dispose();bevel.dispose();largeBevel.dispose(); for(const m of [dark,deep,steel,brass,gold,navy,blue,mute,white,green,qBlue,inner,lamp,...colorCache.values()])m.dispose();
    for(const b of batches)b.mesh.dispose();stage.dispose(); mount.remove();
  }
  mount.addEventListener('rubox3dfallback',cleanup,{once:true});
  addEventListener('pagehide',cleanup,{once:true});
  // Inspector reports only presentation metadata, never questions/answers.
  window.__ruboxQuizboard3d=()=>({available:active,phase:cameraPhase,solids:tiles.length,camera:camera.position.toArray(),calls:stage.renderer?.info.render.calls,triangles:stage.renderer?.info.render.triangles,lastTransition});
  queue();
}
