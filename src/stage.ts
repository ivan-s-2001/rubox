import * as THREE from 'three';
/** Minimal real TV world, no game or legacy assets. Renders only on resize. */
export function mountStage(host:HTMLElement){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x151d27);
 const camera=new THREE.PerspectiveCamera(42,1,.1,100);camera.position.set(6,5,9);camera.lookAt(0,0,0);
 const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xffe6be,0x263346,2.1));const key=new THREE.DirectionalLight(0xffebce,3);key.position.set(-5,8,4);scene.add(key);
 const geometry=new THREE.CylinderGeometry(3.2,3.8,.65,48);const mat=new THREE.MeshStandardMaterial({color:0x344354,roughness:.65,metalness:.18});const platform=new THREE.Mesh(geometry,mat);platform.position.y=-1;scene.add(platform);
 const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);renderer.render(scene,camera)};const observer=new ResizeObserver(resize);observer.observe(host);resize();
 const lost=(e:Event)=>{e.preventDefault();host.hidden=true};renderer.domElement.addEventListener('webglcontextlost',lost);
 return {dispose(){observer.disconnect();renderer.domElement.removeEventListener('webglcontextlost',lost);geometry.dispose();mat.dispose();renderer.dispose();renderer.domElement.remove()}};
}
