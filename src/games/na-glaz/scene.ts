import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type FactoryPhase='lobby'|'prompt'|'question'|'answer'|'reveal'|'score'|'final';
export interface FactoryPlayer{id:string;name:string;seat?:number;ready?:boolean;submitted?:boolean;online?:boolean;score?:number}
export interface FactoryRow{id:string;guess:number|null;distance:number|null;points?:number;rank:number|null;exact?:boolean;score?:number}
export interface FactoryView{phase:FactoryPhase;phaseId?:string|number;revision?:number;round?:number;totalRounds?:number;deadlineAt?:number|null;question?:{text:string;unit?:string;category?:string};players:FactoryPlayer[];result?:{answer:number;explanation?:string;source?:string;rows:FactoryRow[]};ranks?:{id:string;rank:number;score:number}[]}
export interface FactoryScene{setState(v:FactoryView):void;resize():void;dispose():void;diagnostics():{available:boolean;phase:FactoryPhase;actors:number;draws:number;triangles:number;textures:number;moving:boolean;publicAnswer:boolean;thinking:number;typing:number;ready:number;terminalModels:number;shot:'close'|'wide'|'transition'}}
const colors=[0xff7564,0x65bdf4,0xffc653,0x9fe0c0,0xbda2f2,0xed9bcd,0x4caad5,0xe39a54,0xc7d272,0x9daefa];
const shade=(n:number)=>'#'+n.toString(16).padStart(6,'0');
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const fmt=(x:number|null|undefined)=>finite(x)?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:4}).format(x).replace(/\u00a0/g,' '):'—';
const ease=(t:number)=>{let x=Math.max(0,Math.min(1,t));return x*x*(3-2*x)};
function roundShape(w:number,h:number,r:number){let s=new THREE.Shape(),a=w/2,b=h/2;r=Math.min(w/2,h/2,r);s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);return s}
type TextFace={mesh:THREE.Mesh;set(lines:string[],color?:string,size?:number):void};
type Motion={start:number;terminal:number;from:THREE.Vector3;to:THREE.Vector3;progress:number};
type Actor={id:string;seat:number;color:number;root:THREE.Group;body:THREE.Group;head:THREE.Group;arms:THREE.Group[];legs:THREE.Group[];label:TextFace;lamp:THREE.MeshStandardMaterial;motion:Motion|null;stage:'thinking'|'queued'|'walk'|'typing'|'leaving'|'ready';lastSubmitted:boolean;lastRound:string;wait:THREE.Vector3;done:THREE.Vector3;target:THREE.Vector3};
const WIDTH=2048,HEIGHT=944;
const phaseAllowed=(p:FactoryPhase)=>['reveal','score','final'].includes(p);
export function createFactoryScene(mount:HTMLElement,options:{quality?:'low'|'auto'|'high';reducedMotion?:boolean}={}):FactoryScene{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(33,16/9,.05,80);
 const geos=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
 const material=(c:number,r=.65,metal=0)=>{let m=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:metal});mats.add(m);return m};
 const ink=material(0x182637),navy=material(0x1b3558),blue=material(0x2357a0,.45,.10),cobalt=material(0x184d9b,.42,.18),cream=material(0xf5e4bd,.65),warm=material(0xfef5dc,.78),coral=material(0xf46756,.45,.12),brass=material(0xdbac57,.40,.48),metal=material(0x354254,.36,.50),grey=material(0xaac0c9,.47,.12),glass=material(0xb8e6e9,.22,.10),black=material(0x111d2e,.82);
 const root=new THREE.Group(),monitor=new THREE.Group(),terminals=new THREE.Group(),cast=new THREE.Group();scene.add(root);root.add(monitor,terminals,cast);scene.background=new THREE.Color(0xe4e7ec);scene.fog=new THREE.Fog(0xe4e7ec,34,52);
 const hemi=new THREE.HemisphereLight(0xfff0d9,0x35455d,2.4),key=new THREE.DirectionalLight(0xffe6c8,3.8),fill=new THREE.DirectionalLight(0xd0e8ff,1.3);key.position.set(-9,15,12);fill.position.set(12,7,-5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-12;key.shadow.camera.right=12;key.shadow.camera.top=13;key.shadow.camera.bottom=-12;key.shadow.camera.near=.1;key.shadow.camera.far=45;key.shadow.normalBias=.035;key.shadow.bias=-.00015;scene.add(hemi,key,fill);
 const mesh=(g:THREE.Object3D,geom:THREE.BufferGeometry,mat:THREE.Material,x=0,y=0,z=0)=>{geos.add(geom);const o=new THREE.Mesh(geom,mat);o.position.set(x,y,z);o.castShadow=mat instanceof THREE.MeshStandardMaterial;o.receiveShadow=mat instanceof THREE.MeshStandardMaterial;g.add(o);return o};
 const box=(g:THREE.Object3D,w:number,h:number,d:number,mat:THREE.Material,x=0,y=0,z=0)=>mesh(g,new THREE.BoxGeometry(w,h,d),mat,x,y,z);
 const bevel=(g:THREE.Object3D,w:number,h:number,d:number,r:number,mat:THREE.Material,x=0,y=0,z=0)=>{let b=Math.min(.035,d*.15,r*.2);let geo=new THREE.ExtrudeGeometry(roundShape(w,h,r),{depth:d,bevelEnabled:true,bevelSegments:1,bevelSize:b,bevelThickness:b,curveSegments:5});geo.translate(0,0,-d/2);return mesh(g,geo,mat,x,y,z)};
 const cyl=(g:THREE.Object3D,r1:number,r2:number,h:number,mat:THREE.Material,x=0,y=0,z=0,n=22)=>mesh(g,new THREE.CylinderGeometry(r1,r2,h,n),mat,x,y,z);
 const disc=(g:THREE.Object3D,r:number,h:number,mat:THREE.Material,x=0,y=0,z=0,n=32)=>{let o=cyl(g,r,r,h,mat,x,y,z,n);o.rotation.x=Math.PI/2;return o};
 const sphere=(g:THREE.Object3D,r:number,mat:THREE.Material,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{let o=mesh(g,new THREE.SphereGeometry(r,16,12),mat,x,y,z);o.scale.set(sx,sy,sz);return o};
 const torus=(g:THREE.Object3D,r:number,t:number,mat:THREE.Material,x=0,y=0,z=0)=>mesh(g,new THREE.TorusGeometry(r,t,8,36),mat,x,y,z);
 function batch(g:THREE.Object3D){
  const buckets=new Map<THREE.Material,THREE.Mesh[]>();for(const o of [...g.children])if(o instanceof THREE.Mesh&&!Array.isArray(o.material)&&o.material instanceof THREE.MeshStandardMaterial){const a=buckets.get(o.material)||[];a.push(o);buckets.set(o.material,a)}
  for(const [ma,items] of buckets){if(items.length<2)continue;const parts=items.map(o=>{o.updateMatrix();let p=o.geometry.clone();p.applyMatrix4(o.matrix);if(p.index){const n=p.toNonIndexed();p.dispose();p=n}return p});const merged=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(!merged)continue;for(const o of items){o.removeFromParent();geos.delete(o.geometry);o.geometry.dispose()}mesh(g,merged,ma)}
 }
 function label(g:THREE.Object3D,w:number,h:number,x:number,y:number,z:number,pw=512,ph=160):TextFace{
  let c=document.createElement('canvas');c.width=pw;c.height=ph;const ctx=c.getContext('2d')!,tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;textures.add(tex);
  const ma=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide});mats.add(ma);const o=mesh(g,new THREE.PlaneGeometry(w,h),ma,x,y,z);o.renderOrder=2;
  let previous='';return {mesh:o,set(lines,color='#162638',size=100){const k=JSON.stringify([lines,color,size]);if(k===previous)return;previous=k;ctx.clearRect(0,0,pw,ph);size=Math.min(size,ph/Math.max(1,lines.length)*.90);ctx.font='800 '+size+'px Arial, sans-serif';while(Math.max(0,...lines.map(s=>ctx.measureText(s).width))>pw*.92&&size>15){size-=2;ctx.font='800 '+size+'px Arial, sans-serif'}let lh=size*1.04;ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=color;lines.forEach((s,i)=>ctx.fillText(s,pw/2,ph/2-(lines.length-1)*lh/2+i*lh));tex.needsUpdate=true}}
 }
 // Material: original enamel cabinet, brass trims and warm studio floor. Real soft contact.
 const grain=document.createElement('canvas');grain.width=grain.height=128;let gc=grain.getContext('2d')!;gc.fillStyle='#efe9dd';gc.fillRect(0,0,128,128);let seed=448;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<78;i++){let y=rand()*128;gc.strokeStyle='rgba(128,115,98,'+(.03+rand()*.10)+')';gc.lineWidth=.5;gc.beginPath();gc.moveTo(0,y);gc.lineTo(128,y+rand()*.5);gc.stroke()}const grainTex=new THREE.CanvasTexture(grain);grainTex.colorSpace=THREE.SRGBColorSpace;grainTex.wrapS=grainTex.wrapT=THREE.RepeatWrapping;grainTex.repeat.set(3,3);textures.add(grainTex);cobalt.map=grainTex;cream.map=grainTex;
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;let sc=shadowCanvas.getContext('2d')!,rad=sc.createRadialGradient(64,64,5,64,64,63);rad.addColorStop(0,'rgba(24,28,40,.34)');rad.addColorStop(.55,'rgba(24,28,40,.2)');rad.addColorStop(1,'rgba(24,28,40,0)');sc.fillStyle=rad;sc.fillRect(0,0,128,128);let shadowTex=new THREE.CanvasTexture(shadowCanvas);textures.add(shadowTex);let shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false});mats.add(shadowMat);
 const contact=(g:THREE.Object3D,w:number,d:number,x:number,y:number,z:number)=>{let o=mesh(g,new THREE.PlaneGeometry(w,d),shadowMat,x,y,z);o.rotation.x=-Math.PI/2;return o};
 const studioFloor=material(0xc9d2de,.8);let floor=mesh(root,new THREE.PlaneGeometry(90,90),studioFloor,0,-.08,-7);floor.rotation.x=-Math.PI/2;floor.castShadow=false;floor.receiveShadow=true;
 // Continuous tabletop: its physical edges remain outside every shot.
 box(root,110,.27,130,ink,0,-.04,-30);box(root,110,.12,130,cream,0,.115,-30);
 // A single real retro terminal carries every game phase. Its GLB origin,
 // editable source and glass anchor match the approved Sculta asset.
 const terminalScale=16,terminalOrigin=new THREE.Vector3(0,.18,-1.6);
 monitor.position.copy(terminalOrigin);const heroMount=new THREE.Group(),heroFallback=new THREE.Group();monitor.add(heroMount,heroFallback);
 const glassLocal=new THREE.Vector3(-.012*terminalScale,.186*terminalScale,.0665*terminalScale+.015);
 const glassWidth=.236*terminalScale,glassHeight=.136*terminalScale;
 bevel(heroFallback,5.38,3.65,1.90,.28,cream,0,2.90,0);bevel(heroFallback,4.32,2.72,.18,.12,ink,-.192,2.976,.86);bevel(heroFallback,3.88,2.29,.07,.07,black,-.192,2.976,.96);
 bevel(heroFallback,3.52,.29,2.82,.12,metal,0,.145,0);box(heroFallback,1.15,.88,1.16,cobalt,0,.72,.14);disc(heroFallback,.176,.14,coral,2.32,2.88,1.50);batch(heroFallback);
 // Canvas logical coordinates stay stable; physical screen preserves 1.7:1
 // aspect and glyph proportions by applying the y-coordinate conversion only.
 const screenCanvas=document.createElement('canvas');screenCanvas.width=WIDTH;screenCanvas.height=1184;const screenY=screenCanvas.height/HEIGHT,ctx=screenCanvas.getContext('2d')!,screenTex=new THREE.CanvasTexture(screenCanvas);screenTex.colorSpace=THREE.SRGBColorSpace;screenTex.minFilter=THREE.LinearFilter;screenTex.magFilter=THREE.LinearFilter;textures.add(screenTex);const screenMat=new THREE.MeshBasicMaterial({map:screenTex,toneMapped:false});mats.add(screenMat);const screen=mesh(monitor,new THREE.PlaneGeometry(glassWidth,glassHeight),screenMat,glassLocal.x,glassLocal.y,glassLocal.z);screen.renderOrder=3;screen.castShadow=screen.receiveShadow=false;
 contact(root,7.3,4.4,0,.182,-1.3);
 // Two physical stepped zones, left waiting / right accepted, 3 independent computers.
 const zones:{label:TextFace;sign:THREE.Group}[]=[];
 for(let s of [-1,1]){const x=s*5.5;box(root,5.35,.17,3.40,s<0?blue:metal,x,.27,2.0);box(root,5.35,.55,1.40,s<0?blue:metal,x,.87,.73);box(root,5.35,.08,.15,brass,x,1.18,1.39);
  let tag=new THREE.Group();root.add(tag);tag.position.set(x,.39,3.96);bevel(tag,4.95,.38,.15,.10,ink);const t=label(tag,4.80,.33,0,0,.126,1455,100);t.set([s<0?'ДУМАЮТ':'ГОТОВЫ'],'#fff2d6',76);zones.push({label:t,sign:tag});}
 const terminalsX=[-1.12,0,1.12],terminalLamps:THREE.MeshStandardMaterial[]=[],terminalFaces:TextFace[]=[];let terminalModels=0;
 const terminalFree=[0,0,0];let lastFrame=0;
 // One connected keyboard desk for the same hero terminal; three positions
 // allow concurrent receipts without three competing monitors or collisions.
 const consoleDesk=new THREE.Group();terminals.add(consoleDesk);consoleDesk.position.set(0,.18,.72);contact(consoleDesk,4.5,1.8,0,.012,.0);
 bevel(consoleDesk,4.35,.20,1.21,.13,metal,0,.10,.03);for(let x of [-1.76,1.76])cyl(consoleDesk,.11,.14,.67,cobalt,x,.47,.03,14);
 bevel(consoleDesk,4.48,.16,1.25,.12,cream,0,.86,.03);
 for(let i=0;i<3;i++){let x=terminalsX[i],lm=material(0x83a6a7,.4,.06);lm.emissive=new THREE.Color(0xffbc6d);lm.emissiveIntensity=.08;terminalLamps.push(lm);
  box(consoleDesk,1.0,.085,.38,metal,x,.975,.38);for(let j=0;j<3;j++)for(let k=0;k<8;k++)box(consoleDesk,.087,.033,.077,cream,x-.39+k*.111,1.035,.25+j*.108);box(consoleDesk,.46,.025,.07,cream,x,1.045,.54);sphere(consoleDesk,.062,lm,x+.45,.96,.63,1,.75,1);
 }
 // Physical power/data bundles from keyboard to the cabinet; they are part of the 3D set.
 for(let x of [-1.4,1.4]){const path=new THREE.CatmullRomCurve3([new THREE.Vector3(x,.85,-.02),new THREE.Vector3(x,.66,-.42),new THREE.Vector3(x,.49,-.70),new THREE.Vector3(x,.45,-1.08)]);mesh(root,new THREE.TubeGeometry(path,12,.045,7,false),metal);}
 batch(consoleDesk);
 batch(root);
 const actors=new Map<string,Actor>();
 function createActor(p:FactoryPlayer,i:number):Actor{let seat=p.seat??i,color=colors[((seat%10)+10)%10],accent=material(color,.36,.13),lamp=material(color,.3,.15);lamp.emissive=new THREE.Color(color);
  const a=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group();cast.add(a);a.add(body);contact(a,.92,.78,0,.004,0);
  // Actual articulated two-legged character, not a carrier puck: hip, foot, shoulder.
  const legs:THREE.Group[]=[];for(let s of [-1,1]){let leg=new THREE.Group();body.add(leg);leg.position.set(s*.17,.46,0);sphere(leg,.075,metal);cyl(leg,.078,.09,.27,accent,0,-.15,0,14);sphere(leg,.066,metal,0,-.29);bevel(leg,.24,.14,.37,.075,metal,0,-.39,.075);batch(leg);legs.push(leg)}
  bevel(body,.58,.72,.42,.16,accent,0,.85);bevel(body,.40,.30,.045,.11,cream,0,.88,.24);disc(body,.075,.08,metal,0,.90,.285,16);sphere(body,.064,lamp,0,1.18,.19);
  body.add(head);head.position.set(0,1.39,0);const v=seat%5,hw=[.68,.78,.62,.72,.66][v],hh=[.52,.55,.69,.56,.63][v];bevel(head,hw,hh,.53,.17,accent,0,.17);bevel(head,hw*.76,hh*.55,.05,.1,ink,0,.18,.29);
  for(let s of [-1,1]){sphere(head,.078,warm,s*.12,.21,.335,.92,1.05,.45);sphere(head,.035,ink,s*.12+.012,.21,.365,1,1,.5);let e=cyl(head,.12,.12,.12,metal,s*(hw/2+.03),.17,0,16);e.rotation.z=Math.PI/2}bevel(head,.24,.065,.045,.025,cream,0,.045,.307);
  if(v===0||v===3){cyl(head,.035,.035,.25,metal,0,.60,0,10);sphere(head,.085,accent,0,.73)}if(v===1){let top=bevel(head,.54,.16,.56,.08,cream,0,.54);top.rotation.z=-.1}if(v===2)torus(head,.17,.037,brass,0,.61).rotation.x=.20;if(v===4)for(let s of [-1,1])sphere(head,.14,cream,s*.25,.54,0,1,1,.7);
  const arms:THREE.Group[]=[];for(let s of [-1,1]){let arm=new THREE.Group();body.add(arm);arm.position.set(s*.37,1.09,0);sphere(arm,.1,metal);cyl(arm,.065,.075,.24,accent,0,-.12,0,14);sphere(arm,.075,metal,0,-.25);sphere(arm,.1,cream,0,-.36,0,.92,1.22,.84);arm.rotation.z=s*.19;batch(arm);arms.push(arm)}
  // Small nameplate fixed to root, never turns away with the actor while typing.
  bevel(a,1.11,.28,.06,.07,ink,0,.43,.46);const labelFace=label(a,1.05,.24,0,.43,.52,438,100);labelFace.set([p.name],'#fff3d4',84);batch(body);batch(head);
  const obj:Actor={id:p.id,seat,color,root:a,body,head,arms,legs,label:labelFace,lamp,motion:null,stage:'thinking',lastSubmitted:false,lastRound:'',wait:new THREE.Vector3(),done:new THREE.Vector3(),target:new THREE.Vector3()};actors.set(p.id,obj);return obj
 }
 // Public state only, plus bounded local receipt animation. Names/values are
 // never read from phones or hidden server state. Snapshot after reconnect = settle.
 let renderer:THREE.WebGLRenderer|null=null,disposed=false,raf=0,timerTick:number|undefined,dirty=true,view:FactoryView={phase:'lobby',players:[]},phase:FactoryPhase='lobby',phaseKey='',roundKey='',publicAnswer=false,hasSnapshot=false;
 const reduced=options.reducedMotion??window.matchMedia('(prefers-reduced-motion: reduce)').matches,low=options.quality==='low',high=options.quality==='high';
 const input=(v:FactoryView)=>['prompt','question','answer'].includes(v.phase),duration=1750;
 function zonePosition(i:number,n:number,right:boolean){const row=Math.floor(i/5),col=i%5,cols=Math.min(n,5),x=(right?5.5:-5.5)+(col-(cols-1)/2)*.94+(row?.13:0);
  // rear riser raises faces above the front row, avoiding overlap at 10 seats.
  return new THREE.Vector3(x,row===0?.37:1.15,row===0?2.45:.57)}
 function updateRoster(v:FactoryView,newRound:boolean){const list=v.players.slice(0,10),ids=new Set(list.map(p=>p.id)),now=performance.now();for(let [id,a] of actors)if(!ids.has(id)){if(a.motion&&a.motion.terminal>=0)terminalFree[a.motion.terminal]=0;a.motion=null;a.root.visible=false;}
  for(let i=0;i<list.length;i++){let p=list[i],a=actors.get(p.id),fresh=!a;if(!a)a=createActor(p,i);a.root.visible=true;a.root.scale.setScalar(list.length>6?.64:.80);a.wait.copy(zonePosition(i,list.length,false));a.done.copy(zonePosition(i,list.length,true));let name=p.name.trim()||'Игрок';if(name.length>13)name=name.slice(0,12)+'…';a.label.set([name],'#fff3d4',84);
   const submitted=!!p.submitted||(!input(v)&&!!p.ready);if(newRound||fresh){a.lastSubmitted=submitted;a.lastRound=roundKey;a.motion=null;a.stage=submitted?'ready':'thinking';a.root.position.copy(submitted?a.done:a.wait);a.target.copy(a.root.position);a.body.rotation.y=0;}
   else if((input(v)||v.phase==='reveal')&&submitted&&!a.lastSubmitted){a.lastSubmitted=true;
    if(reduced||!hasSnapshot){a.stage='ready';a.root.position.copy(a.done);a.motion=null}
    else{a.motion={start:now,terminal:-1,from:a.root.position.clone(),to:a.done.clone(),progress:0};a.stage='queued';}
   }else if(!input(v)&&submitted&&!a.lastSubmitted){a.lastSubmitted=true;a.stage='ready';a.motion=null;a.root.position.copy(a.done)}
   a.lamp.emissiveIntensity=a.lastSubmitted?.55:.04;
  }
 }
 // Unified monitor graph: mapped line is linear, colored exact ticks never shift.
 // Clustering is only a layout device for labels, not a change to any number.
 function text(s:string,x:number,y:number,size:number,color='#162638',align:CanvasTextAlign='left',weight=800){ctx.font=weight+' '+size+'px Arial,sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y*screenY)}
 function fitText(s:string,x:number,y:number,w:number,size:number,color='#162638',align:CanvasTextAlign='left'){ctx.font='800 '+size+'px Arial,sans-serif';while(ctx.measureText(s).width>w&&size>24){size-=2;ctx.font='800 '+size+'px Arial,sans-serif'}text(s,x,y,size,color,align)}
 function wrap(s:string,w:number,maxSize:number,linesMax:number){let size=maxSize,res:string[]=[];while(size>28){ctx.font='800 '+size+'px Arial,sans-serif';let out:string[]=[],cur='';for(const word of s.split(/\s+/)){let t=cur?cur+' '+word:word;if(cur&&ctx.measureText(t).width>w){out.push(cur);cur=word}else cur=t}if(cur)out.push(cur);res=out;if(out.length<=linesMax&&out.every(x=>ctx.measureText(x).width<=w))break;size-=3}return {lines:res.slice(0,linesMax),size}}
 function rect(x:number,y:number,w:number,h:number,color:string){ctx.fillStyle=color;ctx.fillRect(x,y*screenY,w,h*screenY)}
 function circle(x:number,y:number,r:number,color:string){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y*screenY,r,0,Math.PI*2);ctx.fill()}
 function line(x1:number,y1:number,x2:number,y2:number,color:string,w=4){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1*screenY);ctx.lineTo(x2,y2*screenY);ctx.stroke()}
 function playerColor(p:FactoryPlayer,i:number){return shade(colors[(((p.seat??i)%10)+10)%10])}
 function legend(caption:(p:FactoryPlayer)=>string,y:number){let list=view.players.slice(0,10),cols=list.length<=5?list.length||1:5,w=1880/cols;for(let i=0;i<list.length;i++){let p=list[i],x=84+(i%cols)*w,yy=y+Math.floor(i/cols)*76;circle(x+14,yy,12,playerColor(p,i));fitText(p.name+' · '+caption(p),x+38,yy,w-53,43,'#25384c','left')}}
 let lastScreen='';
 function monitorDraw(){const rows=new Map((view.result?.rows||[]).map(r=>[r.id,r])),ranks=new Map((view.ranks||[]).map(r=>[r.id,r])),seconds=finite(view.deadlineAt)?Math.max(0,Math.ceil((view.deadlineAt-Date.now())/1000)):null,submitted=view.players.filter(p=>p.submitted).length,key=JSON.stringify([phase,view.phaseId,view.round,view.question,view.players.map(p=>[p.id,p.name,p.submitted,p.score]),view.result,view.ranks,seconds]);
  if(key===lastScreen)return;lastScreen=key;rect(0,0,WIDTH,HEIGHT,'#fffefa');rect(0,0,WIDTH,104,'#f8faff');line(70,102,WIDTH-70,102,'#c9d6e8',3);rect(70,99,160,6,'#2457a6');rect(230,99,48,6,'#e98954');text('НА ГЛАЗ!',76,53,49,'#2457a6');text(view.round?'ЗАДАНИЕ '+view.round+(view.totalRounds?' / '+view.totalRounds:''):'ПОДКЛЮЧЕНИЕ',WIDTH/2,53,42,'#52657b','center',700);
  if(input(view)){text((seconds==null?'':seconds+' с · ')+submitted+' / '+view.players.length,WIDTH-76,53,50,'#bd6635','right');const question=view.question?.text||'Приготовьтесь к оценке';let q=wrap(question,1790,112,4),y=355-(q.lines.length-1)*q.size*.56;q.lines.forEach((s,i)=>text(s,WIDTH/2,y+i*q.size*1.13,q.size,'#172a43','center'));line(120,650,WIDTH-120,650,'#d7e0eb',4);rect(120,646,120,8,'#2457a6');text(view.question?.unit?'Единица ответа: '+view.question.unit:'Введите число на телефоне',WIDTH/2,738,56,'#52657b','center',700);text('Оценки скрыты до раскрытия',WIDTH/2,833,41,'#61748b','center',600);}
  else if(phase==='lobby'){text('Подключайтесь',WIDTH/2,385,132,'#172a43','center');text('Собираем компанию',WIDTH/2,575,68,'#70583b','center');}
  else if(phase==='reveal'&&publicAnswer&&view.result){const answer=view.result.answer,guesses=view.players.map((p,i)=>({p,i,value:rows.get(p.id)?.guess})).filter(x=>finite(x.value)) as {p:FactoryPlayer;i:number;value:number}[];let vals=[answer,...guesses.map(x=>x.value)],lo=Math.min(...vals),hi=Math.max(...vals);let pad=hi===lo?Math.max(.5,Math.abs(hi)*.08):Math.max((hi-lo)*.055,1e-8);const raw=(hi-lo+2*pad)/4,mag=Math.pow(10,Math.floor(Math.log10(raw))),step=([1,2,2.5,5,10].find(v=>v*mag>=raw)??10)*mag;lo=Math.floor((lo-pad)/step)*step;hi=Math.ceil((hi+pad)/step)*step;if(!(hi>lo))hi=lo+step;const X=(value:number)=>140+(value-lo)/(hi-lo)*(WIDTH-280),y=475;
   text('ПРАВИЛЬНЫЙ ОТВЕТ',76,161,39,'#9b593c');fitText(fmt(answer)+(view.question?.unit?' '+view.question.unit:''),WIDTH/2,235,1800,102,'#172a43','center');
   line(140,y,WIDTH-140,y,'#273b50',12);for(let i=0;i<=Math.round((hi-lo)/step);i++){const value=lo+i*step,x=X(value);line(x,y-15,x,y+22,'#273b50',4);fitText(new Intl.NumberFormat('ru-RU',{maximumFractionDigits:Math.min(9,Math.max(0,Math.ceil(-Math.log10(step))+1))}).format(value),x,y+65,280,38,'#5d655e','center')}
   // Exact truth marker plus color-coded value ticks. Label groups are derived
   // from pixel proximity only and use an explicit aggregate count.
   let ax=X(answer);line(ax,y-132,ax,y+21,'#e85848',12);ctx.fillStyle='#e85848';ctx.beginPath();ctx.moveTo(ax-17,(y-135)*screenY);ctx.lineTo(ax+17,(y-135)*screenY);ctx.lineTo(ax,(y-103)*screenY);ctx.closePath();ctx.fill();
   let groups:{x:number;items:typeof guesses}[]=[];for(const g of guesses.sort((a,b)=>a.value-b.value||a.i-b.i)){let x=X(g.value),last=groups.at(-1);line(x,y-22,x,y+15,playerColor(g.p,g.i),8);if(last&&x-last.x<91){last.items.push(g);last.x=last.items.reduce((z,a)=>z+X(a.value),0)/last.items.length}else groups.push({x,items:[g]})}
   for(let j=0;j<groups.length;j++){let g=groups[j],x=g.x,yy=350-(j%2)*52;if(g.items.length===1){let item=g.items[0];line(X(item.value),y-23,x,yy+22,'#536579',3);circle(x,yy,25,playerColor(item.p,item.i));text(String(item.i+1),x,yy,31,'#182637','center')}
    else{for(let k=0;k<g.items.length;k++){let item=g.items[k],xx=x+(k-(g.items.length-1)/2)*23;circle(xx,yy,15,playerColor(item.p,item.i));line(X(item.value),y-21,xx,yy+17,'#536579',2)}text(String(g.items.length)+' чел.',x,yy-34,28,'#273b50','center')}}
   rect(0,630,WIDTH,HEIGHT-630,'#f3f6fa');line(76,630,WIDTH-76,630,'#b8c9de',3);rect(76,627,138,6,'#2457a6');text('ОЦЕНКИ ИГРОКОВ',76,687,38,'#2457a6');legend(p=>fmt(rows.get(p.id)?.guess),770);
  }else if(phase==='score'||phase==='final'){let win=new Set(view.ranks?.filter(r=>r.rank===1).map(r=>r.id)||[]),winners=view.players.filter(p=>win.has(p.id)).map(p=>p.name);let title=phase==='final'?(winners.length===1?'ПОБЕДИТЕЛЬ: '+winners[0]:winners.length>1?'ПОБЕДИТЕЛИ: '+winners.join(', '):'ИТОГ ИГРЫ'):'ОБЩИЙ СЧЁТ';fitText(title,WIDTH/2,180,1850,81,'#172a43','center');
   const ordered=[...view.players].sort((a,b)=>(b.score??0)-(a.score??0));let max=Math.max(1,...ordered.map(p=>p.score??0)),cols=ordered.length>5?2:1,per=Math.ceil(ordered.length/cols),cw=1840/cols;ordered.forEach((p,i)=>{const column=Math.floor(i/per),r=i%per,x=100+column*cw,y=300+r*103,score=ranks.get(p.id)?.score??p.score??0;circle(x+16,y,14,playerColor(p,view.players.indexOf(p)));fitText(p.name,x+47,y,cw*.30,44);rect(x+cw*.35,y-19,cw*.43,39,'#e7edf4');rect(x+cw*.35,y-19,cw*.43*score/max,39,playerColor(p,view.players.indexOf(p)));text(fmt(score),x+cw*.92,y,48,'#172a43','right')})
   text(phase==='final'?'Итоговые очки':'Сумма очков после раунда',WIDTH/2,870,44,'#52657b','center');
  }
  screenTex.needsUpdate=true;
 }
 // Stable camera: tiny deliberate move by phase, keeps monitor & lower blocking in frame.

 const loadTerminal=()=>new GLTFLoader().loadAsync(new URL('./assets/terminal.glb',import.meta.url).href).then(gltf=>{
  if(disposed){gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});return;}
  const instance=gltf.scene;instance.scale.setScalar(terminalScale);heroMount.add(instance);instance.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;geos.add(o.geometry);for(const mat of Array.isArray(o.material)?o.material:[o.material]){mats.add(mat);for(const value of Object.values(mat))if(value instanceof THREE.Texture)textures.add(value)}}});heroFallback.visible=false;terminalModels=1;invalidate();
 }).catch(()=>{/* Original local geometric cabinet is a safe functional fallback. */});
 // Continuous camera staging: close on the very same physical glass, dolly
 // out to show the actor workflow, push back to that screen for actual data.
 const wideTarget=new THREE.Vector3(0,2.40,.1),closeTarget=terminalOrigin.clone().add(glassLocal),widePos=new THREE.Vector3(3.8,8.0,22.0);
 let shotBlend=1,shotFrom=1,shotTo=1,shotAt=0,shotDuration=0,shotElapsed=0,pendingIntro=false,introTimer:number|undefined,revealTimer:number|undefined;
 const questionOverlay=document.createElement('div');questionOverlay.setAttribute('aria-hidden','true');questionOverlay.style.cssText='display:none;position:absolute;top:3%;left:5%;right:5%;z-index:2;pointer-events:none;text-align:center;color:#182a43;font:800 clamp(18px,2.6vw,48px)/1.14 Arial,sans-serif;letter-spacing:-.02em';
 function clearShotTimers(){pendingIntro=false;if(introTimer!==undefined){clearTimeout(introTimer);introTimer=undefined}if(revealTimer!==undefined){clearTimeout(revealTimer);revealTimer=undefined}}
 function setShot(to:number,ms=780){shotFrom=shotBlend;shotTo=to;shotAt=performance.now();shotElapsed=0;shotDuration=reduced?0:ms;if(reduced)shotBlend=to;invalidate()}
 function updateCamera(now:number,dt:number){shotElapsed+=dt;let f=shotDuration?ease(shotElapsed/shotDuration):1;shotBlend=shotFrom+(shotTo-shotFrom)*f;const aspect=Math.max(.35,camera.aspect),fovClose=33,fovWide=aspect<1.6?38:30;
  const halfTan=Math.tan(THREE.MathUtils.degToRad(fovClose/2)),distance=Math.max(glassHeight/2/halfTan,glassWidth/2/(halfTan*aspect))*1.09;
  const closePos=closeTarget.clone().add(new THREE.Vector3(0,0,distance));camera.position.lerpVectors(closePos,widePos,shotBlend);const look=closeTarget.clone().lerp(wideTarget,shotBlend);camera.fov=fovClose+(fovWide-fovClose)*shotBlend;camera.updateProjectionMatrix();camera.lookAt(look);
  questionOverlay.style.display=input(view)&&shotBlend>.80?'block':'none';if(input(view))questionOverlay.textContent=view.question?.text||'';if(pendingIntro&&f>=1&&shotTo===0){pendingIntro=false;introTimer=window.setTimeout(()=>{introTimer=undefined;setShot(1,880)},2200)}return f<1;
 }
 function setState(next:FactoryView){if(disposed||!next||!Array.isArray(next.players)||!['lobby','prompt','question','answer','reveal','score','final'].includes(next.phase))return;let allowed=phaseAllowed(next.phase);view={...next,result:allowed?next.result:undefined,ranks:allowed?next.ranks:undefined};phase=view.phase;publicAnswer=allowed&&!!view.result&&finite(view.result.answer);const key=phase+'|'+(view.phaseId??view.round??''),rk=String(view.round??'lobby'),newRound=rk!==roundKey||!hasSnapshot;roundKey=rk;if(newRound)terminalFree.fill(0);let phaseChanged=key!==phaseKey;if(phaseChanged){clearShotTimers();phaseKey=key;}
  updateRoster(view,newRound);hasSnapshot=true;monitorDraw();
  if(phaseChanged){if(input(view)){setShot(0,440);pendingIntro=true}
   else if(phase==='lobby')setShot(1,500);
   else if(phase==='reveal'){const pending=[...actors.values()].some(a=>a.motion);if(pending&&shotBlend>.65){revealTimer=window.setTimeout(()=>{revealTimer=undefined;setShot(0,750)},850)}else setShot(0,750)}
   else setShot(0,350);
  }else if(input(view)&&[...actors.values()].some(a=>a.motion)&&shotTo!==1){pendingIntro=false;if(introTimer!==undefined){clearTimeout(introTimer);introTimer=undefined}setShot(1,650)}
if(timerTick!==undefined)clearInterval(timerTick);timerTick=undefined;if(input(view)&&finite(view.deadlineAt))timerTick=window.setInterval(()=>{monitorDraw();invalidate()},1000);invalidate()
 }
 function animateActor(a:Actor,now:number,dt:number){let m=a.motion;if(!m){a.root.position.copy(a.lastSubmitted?a.done:a.wait);a.stage=a.lastSubmitted?'ready':'thinking';a.body.rotation.y=0;a.head.rotation.set(a.lastSubmitted?0:-.08,0,a.lastSubmitted?0:.10);a.arms[0].rotation.set(a.lastSubmitted?0:-.42,0,-.19);a.arms[1].rotation.set(0,0,a.lastSubmitted?.25:.19);a.legs.forEach(l=>l.rotation.x=0);return false}
  if(m.terminal<0){const idx=terminalFree.indexOf(0);if(idx<0){a.stage='queued';return true;}m.terminal=idx;terminalFree[idx]=1;m.start=now;}m.progress+=dt;let t=m.progress/duration;if(t>=1){terminalFree[m.terminal]=0;a.motion=null;a.stage='ready';a.root.position.copy(m.to);a.body.rotation.y=0;a.head.rotation.set(0,0,0);a.arms.forEach((arm,j)=>arm.rotation.set(0,0,j? .19:-.19));a.legs.forEach(l=>l.rotation.x=0);return false}
  const tx=terminalsX[m.terminal],dest=new THREE.Vector3(tx,.18,1.72),slotZ=2.90-m.terminal*.58;
  if(t<.34){a.stage='walk';let f=ease(t/.34),mid=new THREE.Vector3(m.from.x+.9,.18,slotZ);if(f<.45)a.root.position.lerpVectors(m.from,mid,f/.45);else a.root.position.lerpVectors(mid,dest,(f-.45)/.55);a.body.rotation.y=Math.PI/2;let w=Math.sin(f*Math.PI*4);a.legs[0].rotation.x=.36*w;a.legs[1].rotation.x=-.36*w;a.arms[0].rotation.x=-.22*w;a.arms[1].rotation.x=.22*w;a.head.rotation.set(0,0,0)}
  else if(t<.68){a.stage='typing';a.root.position.copy(dest);a.body.rotation.y=Math.PI;a.head.rotation.x=.14;a.legs.forEach(l=>l.rotation.x=0);let q=(t-.34)/.34;a.arms[0].rotation.x=-1.24+.19*Math.sin(q*Math.PI*9);a.arms[1].rotation.x=-1.24-.19*Math.sin(q*Math.PI*9);terminalLamps[m.terminal].emissiveIntensity=.8;}
  else{a.stage='leaving';let f=ease((t-.68)/.32),mid=new THREE.Vector3(m.to.x-.9,.18,slotZ);if(f<.65)a.root.position.lerpVectors(dest,mid,f/.65);else a.root.position.lerpVectors(mid,m.to,(f-.65)/.35);a.body.rotation.y=Math.PI/2;let w=Math.sin(f*Math.PI*4);a.legs[0].rotation.x=.36*w;a.legs[1].rotation.x=-.36*w;a.arms[0].rotation.x=-.22*w;a.arms[1].rotation.x=.22*w;a.head.rotation.set(0,0,0)}
  return true
 }
 function render(now:number){raf=0;if(!renderer||disposed||document.hidden)return;let dt=lastFrame?Math.max(8,Math.min(190,now-lastFrame)):16;lastFrame=now;let moving=false;moving=updateCamera(now,dt)||moving;
  for(let i=0;i<3;i++){terminalLamps[i].emissiveIntensity=.08;}
  for(let a of actors.values())if(a.root.visible)moving=animateActor(a,now,dt)||moving;
  const population=[...actors.values()].filter(a=>a.root.visible),waiting=population.filter(a=>a.stage==='thinking'||a.stage==='queued').length,ready=population.filter(a=>a.stage==='ready').length;zones[0].label.set(['ДУМАЮТ · '+waiting],'#fff2d6',78);zones[1].label.set(['ГОТОВЫ · '+ready],'#fff2d6',78);
  if(dirty||moving){renderer.render(scene,camera);dirty=false}if(moving)raf=requestAnimationFrame(render);else lastFrame=0
 }
 function invalidate(){dirty=true;if(renderer&&!disposed&&!raf)raf=requestAnimationFrame(render)}
 function resize(){if(!renderer||disposed)return;let w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);invalidate()}
 let observer:ResizeObserver|null=null;function onVisible(){if(!document.hidden){monitorDraw();invalidate()}}
 function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);clearShotTimers();questionOverlay.remove();if(timerTick!==undefined)clearInterval(timerTick);observer?.disconnect();document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('resize',resize);for(let x of geos)x.dispose();for(let x of mats)x.dispose();for(let x of textures)x.dispose();renderer?.dispose();renderer?.domElement.remove();renderer=null}
 try{renderer=new THREE.WebGLRenderer({antialias:!low,alpha:false,powerPreference:low?'low-power':'default'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,low?1:high?1.5:1.25));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.shadowMap.enabled=!low;renderer.shadowMap.type=THREE.PCFSoftShadowMap;if(high)key.shadow.mapSize.set(2048,2048);renderer.domElement.style.cssText='display:block;width:100%;height:100%;position:absolute;inset:0;pointer-events:none';renderer.domElement.setAttribute('aria-hidden','true');renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);raf=0;mount.dataset.scene='fallback'});mount.prepend(renderer.domElement);mount.append(questionOverlay);mount.dataset.scene='factory';observer=new ResizeObserver(resize);observer.observe(mount);window.addEventListener('resize',resize);document.addEventListener('visibilitychange',onVisible);resize();setState(view);void loadTerminal()}catch(e){mount.dataset.scene='fallback';console.warn('3D factory unavailable',e);renderer=null}
 return{setState,resize,dispose,diagnostics:()=>{const population=[...actors.values()].filter(a=>a.root.visible);return {available:!!renderer&&mount.dataset.scene==='factory',phase,actors:population.length,draws:renderer?.info.render.calls||0,triangles:renderer?.info.render.triangles||0,textures:renderer?.info.memory.textures||0,moving:!!raf,publicAnswer,thinking:population.filter(a=>a.stage==='thinking'||a.stage==='queued').length,typing:population.filter(a=>a.stage==='typing').length,ready:population.filter(a=>a.stage==='ready').length,terminalModels,shot:shotBlend<.08?'close':shotBlend>.92?'wide':'transition'}}};
}

