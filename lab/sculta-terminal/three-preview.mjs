import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const scene=new THREE.Scene();scene.background=new THREE.Color(0xe4e7ec);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;document.body.appendChild(renderer.domElement);
const camera=new THREE.PerspectiveCamera(31,innerWidth/innerHeight,.01,100);camera.position.set(.56,.48,.8);camera.lookAt(0,.14,0);
scene.add(new THREE.HemisphereLight(0xfff0d9,0x35455d,2.4));
const key=new THREE.DirectionalLight(0xffe6c8,3.8);key.position.set(-.5,.9,.8);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-.65;key.shadow.camera.right=.65;key.shadow.camera.top=.65;key.shadow.camera.bottom=-.65;key.shadow.normalBias=.001;scene.add(key);
const fill=new THREE.DirectionalLight(0xd0e8ff,1.3);fill.position.set(.9,.5,-.4);scene.add(fill);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshStandardMaterial({color:0xc9d2de,roughness:.8}));floor.rotation.x=-Math.PI/2;floor.position.y=-.002;floor.receiveShadow=true;scene.add(floor);
const gltf=await new GLTFLoader().loadAsync('/terminal.glb');const model=gltf.scene;model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});scene.add(model);const bounds=new THREE.Box3().setFromObject(model);renderer.render(scene,camera);window.proof={bounds:bounds.getSize(new THREE.Vector3()).toArray(),min:bounds.min.toArray(),meshCount:0,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls};model.traverse(o=>{if(o.isMesh)window.proof.meshCount++});
