import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {createMascotRig} from './rig.mjs';
const q=new URLSearchParams(location.search),pose=q.get('pose')||'think',lineup=q.has('lineup');const names=['01-shurup','02-linza','03-vertik','04-kolpak','05-klyuch'];const scene=new THREE.Scene();scene.background=new THREE.Color(0xe4e7ec);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;document.body.appendChild(renderer.domElement);
const camera=new THREE.PerspectiveCamera(lineup?31:31,innerWidth/innerHeight,.01,100);camera.position.set(lineup?.38:.50,lineup?.36:.36,lineup?1.6:.82);camera.lookAt(0,.17,0);
scene.add(new THREE.HemisphereLight(0xfff0d9,0x35455d,2.4));
const key=new THREE.DirectionalLight(0xffe6c8,3.8);key.position.set(-.5,.9,.8);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-.9;key.shadow.camera.right=.9;key.shadow.camera.top=.9;key.shadow.camera.bottom=-.9;key.shadow.normalBias=.001;scene.add(key);
const fill=new THREE.DirectionalLight(0xd0e8ff,1.3);fill.position.set(.9,.5,-.4);scene.add(fill);
const mat=(c,r=.58)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
function box(w,h,d,x,y,z,c){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o;}
const floor=new THREE.Mesh(new THREE.PlaneGeometry(10,10),mat(0xc9d2de,.8));floor.rotation.x=-Math.PI/2;floor.position.y=-.002;floor.receiveShadow=true;scene.add(floor);
let proof=[];for(const [i,n] of (lineup?names:[q.get('model')||names[0]]).entries()){
 const gltf=await new GLTFLoader().loadAsync('/'+n+'/mascot.glb');const r=createMascotRig(gltf.scene);r.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});scene.add(r.root);r.pose(lineup?'think':pose);
 // For lineup preserve original distinctive heights, translate in x.
 if(lineup)r.root.position.x=(i-2)*.24;
 if(pose==='type'&&!lineup){box(.234,.012,.100,0,.112,.100,0x233d4b);for(const x of [-.107,.107])box(.012,.112,.012,x,.056,.145,0x233d4b);box(.220,.006,.068,0,.122,.082,0xc0ad8e);for(let i=0;i<12;i++)for(let j=0;j<3;j++)box(.013,.004,.014,-.096+i*.0175,.126,.055+j*.020,0x263e48);}
 scene.updateMatrixWorld(true);let hand=r.bones.wrist_l.children.find(o=>o.isMesh),hb=new THREE.Box3().setFromObject(hand);proof.push({model:n,height:r.height,meshCount:r.meshCount,handBottom:hb.min.y,handMaxZ:hb.max.z,handMinZ:hb.min.z,floor:new THREE.Box3().setFromObject(r.root).min.y});
}
renderer.render(scene,camera);window.proof={models:proof,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls};
