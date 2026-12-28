import * as THREE from 'three';
export const pivots={
  "units": "metres",
  "up": "+Y",
  "forward": "+Z",
  "groundY": 0,
  "targetHeight": 1.95,
  "head": [
    0,
    0.222,
    0
  ],
  "shoulder_l": [
    -0.088,
    0.199,
    0
  ],
  "shoulder_r": [
    0.088,
    0.199,
    0
  ],
  "elbow_l": [
    -0.088,
    0.151,
    0
  ],
  "elbow_r": [
    0.088,
    0.151,
    0
  ],
  "wrist_l": [
    -0.088,
    0.107,
    0
  ],
  "wrist_r": [
    0.088,
    0.107,
    0
  ],
  "hip_l": [
    -0.043,
    0.108,
    0
  ],
  "hip_r": [
    0.043,
    0.108,
    0
  ],
  "knee_l": [
    -0.043,
    0.07,
    0
  ],
  "knee_r": [
    0.043,
    0.07,
    0
  ],
  "ankle_l": [
    -0.043,
    0.028,
    0
  ],
  "ankle_r": [
    0.043,
    0.028,
    0
  ],
  "contact": {
    "hand_l": [
      -0.088,
      0.081,
      0
    ],
    "hand_r": [
      0.088,
      0.081,
      0
    ],
    "foot_l": [
      -0.043,
      0,
      0.016
    ],
    "foot_r": [
      0.043,
      0,
      0.016
    ]
  }
};
function mesh(root,name){let found=null;root.traverse(o=>{if(o.isMesh&&(o.name===name||o.name===name+'_1'))found=o;});if(!found)throw Error('Missing component '+name);return found;}
function bone(root,parent,name,point){const g=new THREE.Group();g.name='pivot_'+name;root.add(g);g.position.fromArray(point);root.updateMatrixWorld(true);parent.attach(g);return g;}
function centered(root,parent,name,part){const center=new THREE.Box3().setFromObject(part).getCenter(new THREE.Vector3());const g=bone(root,parent,name,center.toArray());g.attach(part);return g;}
export function createMascotRig(model){
 const root=new THREE.Group();root.add(model);root.updateMatrixWorld(true);
 const b={};
 // The GLB has both a head assembly group and a head mesh, therefore move the
 // whole assembly, not an arbitrary matching node name.
 let headAssembly=null;model.traverse(o=>{if(!o.isMesh&&o.name==='head')headAssembly=o;});
 if(!headAssembly)throw Error('Missing head assembly');
 b.head=bone(root,root,'head',pivots.head);b.head.attach(headAssembly);
 for(const side of ['l','r']){
  b['shoulder_'+side]=bone(root,root,'shoulder_'+side,pivots['shoulder_'+side]);
  b['shoulder_'+side].attach(mesh(model,'upper_'+side));
  b['elbow_'+side]=bone(root,b['shoulder_'+side],'elbow_'+side,pivots['elbow_'+side]);
  b['elbow_'+side].attach(mesh(model,'elbow_'+side));b['elbow_'+side].attach(mesh(model,'fore_'+side));
  b['wrist_'+side]=bone(root,b['elbow_'+side],'wrist_'+side,pivots['wrist_'+side]);b['wrist_'+side].attach(mesh(model,'hand_'+side));
  b['hip_'+side]=bone(root,root,'hip_'+side,pivots['hip_'+side]);b['hip_'+side].attach(mesh(model,'thigh_'+side));
  b['knee_'+side]=bone(root,b['hip_'+side],'knee_'+side,pivots['knee_'+side]);b['knee_'+side].attach(mesh(model,'knee_'+side));b['knee_'+side].attach(mesh(model,'shin_'+side));
  b['ankle_'+side]=bone(root,b['knee_'+side],'ankle_'+side,pivots['ankle_'+side]);b['ankle_'+side].attach(mesh(model,'foot_'+side));
  b['brow_'+side]=centered(root,b.head,'brow_'+side,mesh(headAssembly,'brow_'+side));
  b['eye_'+side]=centered(root,b.head,'eye_'+side,mesh(headAssembly,'eye_'+side));
 }
 b.mouth=centered(root,b.head,'mouth',mesh(headAssembly,'mouth'));
 function pose(kind){for(const x of Object.values(b)){x.rotation.set(0,0,0);x.scale.setScalar(1);}
  if(kind==='think'){b.head.rotation.set(.05,.13,.10);b.shoulder_l.rotation.x=-.6;b.elbow_l.rotation.x=-1.25;b.wrist_l.rotation.x=.8;b.brow_l.rotation.z=.24;b.brow_r.rotation.z=-.12;b.eye_l.scale.y=.8;}
  if(kind==='type'){b.head.rotation.x=.13;for(const s of ['l','r']){b['shoulder_'+s].rotation.x=-.5;b['elbow_'+s].rotation.x=-1;b['wrist_'+s].rotation.x=1.5;b['eye_'+s].scale.y=.78;}}
  if(kind==='ready'){b.head.rotation.set(-.10,0,-.08);for(const s of ['l','r']){b['shoulder_'+s].rotation.set(-.50,0,s==='l'?-1.35:1.35);b['elbow_'+s].rotation.x=-.85;b['wrist_'+s].rotation.x=.65;b['eye_'+s].scale.y=.55;b['brow_'+s].rotation.z=s==='l'?.24:-.24;}b.mouth.scale.set(1.25,2.1,1);}
  root.updateMatrixWorld(true);
 }
 const bounds=new THREE.Box3().setFromObject(root);
 return {root,bones:b,pose,height:bounds.max.y-bounds.min.y,meshCount:(()=>{let n=0;root.traverse(o=>{if(o.isMesh)n++;});return n;})()};
}
