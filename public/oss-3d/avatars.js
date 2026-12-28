/* RuBox character adapter for KayKit CC0 rigged actors.
   Actual skinned GLBs, native clip playback. No private game data or remote runtime CDN. */
import {THREE} from './stage.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {clone} from './vendor/utils/SkeletonUtils.js';
const names=['rogue','barbarian','mage','rogue_hooded','knight'];
const cache=new Map(),altCache=new Map(),loader=new GLTFLoader(),textureLoader=new THREE.TextureLoader();
function loadAlt(name){if(!altCache.has(name))altCache.set(name,textureLoader.loadAsync(new URL("./avatars/"+name+"-alt.png",import.meta.url).href));return altCache.get(name);}
const colors=['#ef7667','#66bce8','#f2bf57','#a590df','#7ab49e','#df8baf','#89b5fb','#d79760','#b7a5e5','#a8bf76'];
function hash(s){let n=2166136261;for(let c of String(s)){n^=c.codePointAt(0);n=Math.imul(n,16777619)}return n>>>0;}
export function preloadAvatars(){return Promise.all(names.map(load));}
function load(name){if(!cache.has(name)){const p=loader.loadAsync(new URL('./avatars/'+name+'.glb',import.meta.url).href).catch(e=>{cache.delete(name);throw e});cache.set(name,p);}return cache.get(name);}
function clipBy(a,n){return a.find(c=>c.name===n);}
const poses={idle:'Idle',think:'Idle',ready:'Interact',active:'PickUp',celebrate:'Cheer',wrong:'Idle'};
export function createAvatar({id='0',color,scale=1,seat}={}){
 const index=Number.isInteger(seat)?Math.abs(seat):hash(id);
 const variant=index%names.length,alternate=Math.floor(index/names.length)%2===1,name=names[variant],group=new THREE.Group(),actor=new THREE.Group();group.add(actor);
 group.scale.setScalar(Math.max(.1,Math.min(4,Number(scale)||1))); group.userData={avatarId:String(id),variant,character:name,color:color||colors[index%colors.length]};
 const material=new THREE.MeshStandardMaterial({color:group.userData.color,roughness:.65}),ring=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.05,28),material);ring.position.y=-.027;group.add(ring);
 const reactMat=new THREE.MeshStandardMaterial({color:'#ffc96b',roughness:.46,emissive:'#db982b',emissiveIntensity:.13});
 const darkMat=new THREE.MeshStandardMaterial({color:'#28354e',roughness:.65});
 const prop=new THREE.Group(),question=new THREE.Group(),bulb=new THREE.Group();group.add(prop);prop.position.y=2.17;prop.add(question,bulb);
 const qPts=[[-.10,.12,0],[-.09,.23,0],[.04,.29,0],[.15,.22,0],[.12,.10,0],[.01,.05,0],[0,-.02,0]].map(a=>new THREE.Vector3(...a));
 question.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(qPts),16,.035,6,false),reactMat));const dot=new THREE.Mesh(new THREE.SphereGeometry(.044,10,8),reactMat);dot.position.y=-.12;question.add(dot);
 const lamp=new THREE.Mesh(new THREE.SphereGeometry(.13,14,10),reactMat);lamp.scale.y=1.2;lamp.position.y=.12;bulb.add(lamp);const foot=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,.105,10),darkMat);foot.position.y=-.025;bulb.add(foot);prop.visible=false;
 let mixer=null,model=null,current=null,clips=[],pose='idle',path=null,anim=0,react=0,disposed=false,loaded=false,error=null;
 const reduce=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 let head=null,handAnchor=null,altMaterial=null;
 function play(p,{loop=false}={}){
  if(!mixer)return;let c=clipBy(clips,p);if(!c)return;
  if(current){current.stop();}const next=mixer.clipAction(c);next.reset().setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);next.clampWhenFinished=true;next.play();
  current=next;mixer.update(0);anim=loop?Infinity:Math.min(c.duration, p==='Idle'?.001:c.duration);
  if(reduce&&!loop){next.time=p==='Idle'?.001:Math.min(c.duration*.42,c.duration-.001);mixer.update(0);next.paused=true;anim=0;}
 }
 function applyPose(p){
  if(!loaded)return;
  play(poses[p]||'Idle');if(p==='think'||p==='wrong'){
   const clip=current?.getClip();if(current&&clip){current.time=clip.duration*.25;current.paused=true;mixer.update(0);anim=0;}
   if(head){head.rotation.x+=p==='wrong'?.17:-.08;head.rotation.z+=p==='wrong'?.12:-.12;}
  }
 }
 const ready=Promise.all([load(name),alternate?loadAlt(name):null]).then(([gltf,alt])=>{
  if(disposed)return false;model=clone(gltf.scene);clips=gltf.animations;model.updateMatrixWorld(true);
  // All originals face +Z; normalize to a common 1.95 world-unit standing height.
  const box=new THREE.Box3().setFromObject(model,true),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const s=1.95/size.y;model.scale.setScalar(s);model.position.set(-center.x*s,-box.min.y*s,-center.z*s);actor.add(model);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(alt){if(!altMaterial){altMaterial=o.material.clone();alt.colorSpace=o.material.map?.colorSpace||THREE.SRGBColorSpace;alt.flipY=false;alt.minFilter=o.material.map?.minFilter||THREE.LinearMipmapLinearFilter;alt.magFilter=o.material.map?.magFilter||THREE.LinearFilter;alt.needsUpdate=true;altMaterial.map=alt;altMaterial.needsUpdate=true;}o.material=altMaterial;}}if(o.name==='head')head=o;if(o.name==='handslot.r')handAnchor=o;});
  mixer=new THREE.AnimationMixer(model);loaded=true;applyPose(pose);return true;
 }).catch(e=>{error=e;group.visible=false;console.warn('RuBox character not available',name,e);return false;});
 function setPose(p){if(disposed||!poses[p]||p===pose)return false;pose=p;if(!path)applyPose(p);react=reduce?0:p==='think'||p==='wrong'?1.0:p==='ready'||p==='celebrate'?1:0;prop.visible=react>0;question.visible=p==='think'||p==='wrong';bulb.visible=p==='ready'||p==='celebrate';return true;}
 function approach(targetXYZ,seconds=.6){if(disposed||!Array.isArray(targetXYZ)||targetXYZ.length!==3||!targetXYZ.every(Number.isFinite))return false;
  if(reduce){group.position.fromArray(targetXYZ);return true;}const from=group.position.clone(),to=new THREE.Vector3(...targetXYZ);const delta=to.clone().sub(from);if(delta.length()<.001)return false;
  path={from,to,t:0,d:Math.max(.24,Math.min(2,Number(seconds)||.6)),ry:actor.rotation.y,face:Math.atan2(delta.x,delta.z)};actor.rotation.y=path.face;if(loaded)play('Running_A',{loop:true});return true;
 }
 function update(dt){if(disposed)return false;let changed=false;dt=Math.max(0,Math.min(.1,Number(dt)||0));
  if(path){const a=path;a.t+=dt;const f=Math.min(1,a.t/a.d);group.position.lerpVectors(a.from,a.to,f);changed=true;if(f>=1){path=null;actor.rotation.y=a.ry;applyPose(pose);}}
  if(mixer&&anim>0){mixer.update(dt);if(Number.isFinite(anim))anim=Math.max(0,anim-dt);changed=true;}
  if(react>0){react-=dt;prop.position.y=2.17+.045*Math.sin(react*8);changed=true;if(react<=0)prop.visible=false;}
  return changed||(!loaded&&!error)||!!path;
 }
 function dispose(){if(disposed)return;disposed=true;group.removeFromParent();mixer?.stopAllAction();if(model)mixer?.uncacheRoot(model);ring.geometry.dispose();material.dispose();altMaterial?.dispose();reactMat.dispose();darkMat.dispose();prop.traverse(o=>o.isMesh&&o.geometry.dispose());}
 return {group,ready,setPose,approach,update,dispose,get moving(){return !disposed&&(!loaded&&!error||!!path||anim>0||react>0)},get pose(){return pose},get handAnchor(){return handAnchor},get loaded(){return loaded},dimensions:{width:1.55,height:2.08,depth:1.12,face:'+Z'}};
}
export function avatarPoolInfo(){return {entries:cache.size};}
