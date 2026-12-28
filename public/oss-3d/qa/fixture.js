import {THREE,createStage,projectPoint,screenToWorld} from '../stage.js';
let mount=document.querySelector('#mount');
const stage=createStage({mount,camera:{position:[4,4,8],target:[0,0,0],orthoHeight:7},background:'#111827',quality:'low'});
window.qa=stage;
if(stage.available){
 const cube=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshStandardMaterial({color:'#e04a28',roughness:.5,metalness:.1}));
 stage.scene.add(cube);const floor=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshStandardMaterial({color:'#444b64',roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.05;stage.scene.add(floor);
 stage.invalidate();
 window.animate=()=>stage.setCamera({position:[0,7,0],target:[0,0,0],up:[0,0,-1],orthoHeight:6},.3);
 window.projectTest=()=>{let q=projectPoint(stage,[0,0,0]),v=screenToWorld(stage,q.x,q.y,0);return Math.abs(v.x)+Math.abs(v.y)<.001&&!q.outside};
 window.simulateSlow=()=>{stage.onFrame(()=>{let end=performance.now()+215;while(performance.now()<end){};return true});return true};
 window.breakContext=()=>stage.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
}
