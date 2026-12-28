import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const q=new URLSearchParams(location.search),posed=q.has('pose');const names=['01-binokl','02-metronom','03-stoyka','04-radio','05-kaska'];const scene=new THREE.Scene();scene.background=new THREE.Color(0xe4e7ec);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;document.body.appendChild(renderer.domElement);
const h=2.95,w=h*innerWidth/innerHeight;const cam=new THREE.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,100);cam.position.set(1.7,3.8,13);cam.lookAt(0,.96,0);
scene.add(new THREE.HemisphereLight(0xfff0d9,0x35455d,2.4));
const key=new THREE.DirectionalLight(0xffe6c8,3.8);key.position.set(-5,9,8);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-4.5;key.shadow.camera.right=4.5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.normalBias=.006;scene.add(key);
const fill=new THREE.DirectionalLight(0xd0e8ff,1.3);fill.position.set(9,5,-4);scene.add(fill);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0xc9d2de,roughness:.8}));floor.rotation.x=-Math.PI/2;floor.position.y=-.002;floor.receiveShadow=true;scene.add(floor);
let proof=[];const required=['head','torso','upper_l','upper_r','elbow_l','elbow_r','fore_l','fore_r','hand_l','hand_r','thigh_l','thigh_r','shin_l','shin_r','foot_l','foot_r'];
for(const [i,n] of names.entries()){
 const gltf=await new GLTFLoader().loadAsync('/'+n+'.glb');const model=gltf.scene;const bounds=new THREE.Box3().setFromObject(model);const height=bounds.max.y-bounds.min.y;for(const label of required)if(!model.getObjectByName(label))throw Error(n+' missing '+label);
 const root=new THREE.Group();root.add(model);root.scale.setScalar(1.95/height);root.position.x=(i-2)*1.25;root.position.y=-bounds.min.y*(1.95/height);scene.add(root);
 let meshes=0,tris=0;model.traverse(o=>{if(o.isMesh){meshes++;let g=o.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3;o.castShadow=true;o.receiveShadow=true;}});
 if(posed){const b=n=>model.getObjectByName(n);b('head').rotateZ(i%2?.13:-.13);b('upper_l').rotateX(-.30);b('elbow_l').rotateX(-.75);b('upper_r').rotateZ(i===4?1.15:.30);b('elbow_r').rotateX(-.50);}
 root.updateMatrixWorld(true);proof.push({model:n,height,meshes,triangles:tris,ground:new THREE.Box3().setFromObject(root).min.y,required:required.length});
}
renderer.render(scene,cam);window.proof={models:proof,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls};

