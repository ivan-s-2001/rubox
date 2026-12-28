import * as THREE from './vendor/three.module.min.js';
export {THREE};
const DEFAULT_CAMERA={position:[0,8,14],target:[0,0,0],up:[0,1,0],orthoHeight:12};
const vec=(v,d)=>new THREE.Vector3(...(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v:d));
const cameraSpec=(v={},previous=DEFAULT_CAMERA)=>({
 position:vec(v.position,previous.position).toArray(),
 target:vec(v.target,previous.target).toArray(),
 up:vec(v.up,previous.up).normalize().toArray(),
 orthoHeight:Math.max(.15,Math.min(200,Number(v.orthoHeight)||previous.orthoHeight))
});
const mq=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
function disposeObject(scene){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(let m of (Array.isArray(o.material)?o.material:o.material?[o.material]:[])){materials.add(m);for(let x of Object.values(m))if(x?.isTexture)textures.add(x);if(m.uniforms)for(let x of Object.values(m.uniforms))if(x?.value?.isTexture)textures.add(x.value)}});
 if(scene.background?.isTexture)textures.add(scene.background);
 if(scene.environment?.isTexture)textures.add(scene.environment);
 for(let x of textures)x.dispose();for(let x of materials)x.dispose();for(let x of geometries)x.dispose();
}
/** A single local WebGL2 stage; it never consumes game-engine state or network data.
 * Original HTML remains in place. Owner decides which visible props to replace.
 */
export function createStage({mount,camera:spec=DEFAULT_CAMERA,background=null,quality='auto'}={}){
 if(!(mount instanceof HTMLElement))throw new TypeError('Нужен HTML-элемент сцены');
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.05,500),canvas=document.createElement('canvas');
 canvas.setAttribute('aria-hidden','true');canvas.className='rubox-3d-canvas';canvas.style.cssText='display:block;width:100%;height:100%;position:absolute;inset:0;pointer-events:none';
 const priorPosition=mount.style.position; if(getComputedStyle(mount).position==='static')mount.style.position='relative';
 scene.background=background==null?null:new THREE.Color(background);
 const ambient=new THREE.HemisphereLight(0xfff0da,0x29354a,2.0),key=new THREE.DirectionalLight(0xffedda,3.0),fill=new THREE.DirectionalLight(0xc8e1ff,1.3),rim=new THREE.DirectionalLight(0xffc478,.8);
 key.position.set(-5,9,8);fill.position.set(6,4,-3);rim.position.set(1,8,-9);scene.add(ambient,key,fill,rim);
 const lights={ambient,key,fill,rim};let renderer=null,available=false,disposed=false,raf=0,observer=null,animation=null,current=cameraSpec(spec),last=0,elapsed=0,aspect=16/9,dirty=true,frames=0,slowStreak=0,lastFrameMs=0,degraded=false;
 let selected='auto';try{selected=new URLSearchParams(location.search).get('render')||localStorage.getItem('rubox.oss.render')||'auto'}catch{}
 const callbacks=new Set();let low=selected==='low'||quality==='low'||quality?.low===true,high=selected==='high'||quality==='high'||quality?.high===true,
 maxDpr=Math.max(1,Math.min(2,Number(quality?.pixelRatio)|| (low?1:high?1.5:1.25))),
 maxPixels=low?1280*720:high?2560*1440:1920*1080;
 function applyCamera(){
  camera.position.fromArray(current.position);camera.up.fromArray(current.up);
  // A parallel view/up direction is singular; choose a perpendicular fallback.
  const forward=new THREE.Vector3().fromArray(current.target).sub(camera.position).normalize();
  if(Math.abs(forward.dot(camera.up))>.999)camera.up.set(0,0,-1);
  if(Math.abs(forward.dot(camera.up))>.999)camera.up.set(1,0,0);
  camera.lookAt(...current.target);
  const hh=current.orthoHeight/2;camera.left=-hh*aspect;camera.right=hh*aspect;camera.top=hh;camera.bottom=-hh;camera.updateProjectionMatrix();
 }
 function fit(){
  if(!available)return;
  const r=mount.getBoundingClientRect(),w=r.width,h=r.height;
  if(w<1||h<1)return;
  aspect=w/h;const dpr=Math.min(globalThis.devicePixelRatio||1,maxDpr,Math.sqrt(maxPixels/(w*h)));
  const pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
  if(canvas.width!==pw||canvas.height!==ph)renderer.setSize(pw,ph,false);
  applyCamera();invalidate();
 }
 function schedule(){if(!available||disposed||document.hidden||raf)return;raf=requestAnimationFrame(frame)}
 function invalidate(){dirty=true;schedule()}
 function frame(ts){
  raf=0;if(!available||disposed||document.hidden)return;
  if(low&&last&&ts-last<31){schedule();return}
  const started=performance.now(),raw=last?Math.max(0,(ts-last)/1000):0,dt=Math.min(.25,raw);last=ts;elapsed+=raw;
  const snap=slowStreak>=2||degraded;
  if(snap&&animation){current=animation.to;animation=null;applyCamera();dirty=true}
  if(animation){
   const f=Math.min(1,(ts-animation.start)/animation.ms),u=f*f*(3-2*f),from=animation.from,to=animation.to;
   const mix=(a,b)=>a.map((v,i)=>v+(b[i]-v)*u);
   current={position:mix(from.position,to.position),target:mix(from.target,to.target),up:mix(from.up,to.up),orthoHeight:from.orthoHeight+(to.orthoHeight-from.orthoHeight)*u};
   applyCamera();dirty=true;if(f>=1){current=to;applyCamera();animation=null}
  }
  for(const fn of callbacks){try{if(fn(dt,elapsed,{wallDt:raw,snap,low,reduced:mq()})!==false)dirty=true}catch(error){console.warn('Ошибка кадра 3D',error);callbacks.delete(fn)}}
  if(dirty){try{renderer.render(scene,camera);dirty=false;frames++}catch(error){console.warn('Ошибка рендера 3D',error);fallback('render-error');return}}
  // Measure both RAF interval and synchronous CPU render/callback time (RAF may report stale timestamps).
  const spent=(performance.now()-started)/1000;lastFrameMs=Math.max(raw,spent)*1000;
  if(frames>=3&&Math.max(raw,spent)>.18)slowStreak++;else if(raw>0||spent>0)slowStreak=Math.max(0,slowStreak-1);
  if(slowStreak>=3&&!low){low=true;maxDpr=1;maxPixels=1280*720;renderer.shadowMap.enabled=false;slowStreak=0;fit()}
  if(slowStreak>=4&&low&&!degraded){degraded=true;maxDpr=1;maxPixels=960*540;slowStreak=0;fit()}
  else if(slowStreak>=6&&low&&degraded){fallback('performance');return}
  if(animation||callbacks.size)schedule();else last=0;
 }
 function setCamera(target,seconds=.6){
  const to=cameraSpec(target,current);if(!available||disposed)return;
  if(mq()||seconds<=0||slowStreak>=2){animation=null;current=to;applyCamera();invalidate();return}
  animation={from:cameraSpec(current),to,start:performance.now(),ms:Math.min(4000,Math.max(1,seconds*1000))};schedule();
 }
 function onFrame(fn){if(typeof fn!=='function')throw new TypeError('Нужна функция кадра');if(!available||disposed)return ()=>{};callbacks.add(fn);schedule();return ()=>callbacks.delete(fn)}
 function fallback(reason){
  if(disposed)return;available=false;mount.dataset.rubox3d='fallback';canvas.hidden=true;canvas.style.display='none';
  if(raf)cancelAnimationFrame(raf);raf=0;animation=null;callbacks.clear();
  mount.dispatchEvent(new CustomEvent('rubox3dfallback',{detail:{reason},bubbles:true}));
  if(reason==='performance'||reason==='context-lost')try{window.TV?.toast?.('3D недоступно · обычная сцена',2500)}catch{}
 }
 function visibility(){if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;last=0}else fit()}
 function lost(e){e.preventDefault();fallback('context-lost')}
 function dispose(){
  if(disposed)return;disposed=true;available=false;if(raf)cancelAnimationFrame(raf);raf=0;callbacks.clear();observer?.disconnect();
  document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',fit);canvas.removeEventListener('webglcontextlost',lost);
  disposeObject(scene);if(renderer){renderer.dispose();renderer.forceContextLoss();renderer=null}
  canvas.remove();delete mount.dataset.rubox3d;mount.style.position=priorPosition;
 }
 try{
  if(selected==='2d'||selected==='off')throw new Error('Выбран обычный режим');
  const context=canvas.getContext('webgl2',{alpha:background==null,antialias:!low,depth:true,stencil:false,powerPreference:low?'low-power':'default'});
  if(!context)throw new Error('WebGL2 недоступен');
  const debug=context.getExtension('WEBGL_debug_renderer_info');const info=debug?String(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)):' ';
  if(selected!=='high'&&!high&&/swiftshader|llvmpipe|software/i.test(info)){low=true;maxDpr=1;maxPixels=1280*720;}
  renderer=new THREE.WebGLRenderer({canvas,context,alpha:background==null,antialias:!low});
  renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
  if(quality?.shadows===true&&!low){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;key.castShadow=true;key.shadow.mapSize.set(high?2048:1024,high?2048:1024);key.shadow.camera.left=-12;key.shadow.camera.right=12;key.shadow.camera.top=12;key.shadow.camera.bottom=-12}
  mount.prepend(canvas);canvas.addEventListener('webglcontextlost',lost);
  available=true;mount.dataset.rubox3d='active';observer=new ResizeObserver(fit);observer.observe(mount);window.addEventListener('resize',fit);document.addEventListener('visibilitychange',visibility);fit();
 }catch(error){console.warn('3D недоступно, используется обычная сцена',error);fallback(selected==='2d'||selected==='off'?'opt-out':'unsupported')}
 return {scene,camera,lights,canvas,get renderer(){return renderer},get available(){return available},get diagnostics(){return {frames,slowStreak,low,degraded,lastFrameMs,callbacks:callbacks.size,available}},setCamera,onFrame,invalidate,dispose};
}

/** CSS-pixel projection of a public world anchor. Offscreen points are flagged, not leaked. */
export function projectPoint(stage, point, margin=0){
 if(!stage?.available)return null;
 const v=(point?.isVector3?point.clone():new THREE.Vector3(...point));
 stage.camera.updateMatrixWorld(true);v.project(stage.camera);
 const r=stage.canvas.getBoundingClientRect(),outside=v.x < -1||v.x>1||v.y < -1||v.y>1||v.z < -1||v.z>1;
 const x=r.left+(v.x+1)*r.width/2,y=r.top+(1-v.y)*r.height/2;
 return {x:Math.max(r.left+margin,Math.min(r.right-margin,x)),y:Math.max(r.top+margin,Math.min(r.bottom-margin,y)),outside,depth:v.z};
}
/** Align an object to a public HTML rectangle center on a fixed world-z plane. */
export function screenToWorld(stage,x,y,z=0){
 if(!stage?.available)return null;
 const r=stage.canvas.getBoundingClientRect();if(!r.width||!r.height)return null;
 const ndcX=(x-r.left)/r.width*2-1,ndcY=1-(y-r.top)/r.height*2;
 stage.camera.updateMatrixWorld(true);
 const near=new THREE.Vector3(ndcX,ndcY,-1).unproject(stage.camera),far=new THREE.Vector3(ndcX,ndcY,1).unproject(stage.camera);
 const d=far.sub(near);if(Math.abs(d.z)<1e-8)return null;
 return near.addScaledVector(d,(z-near.z)/d.z);
}
