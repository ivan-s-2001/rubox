import * as THREE from "three";
import { runGame, EntityMap, makeLabel, colorOf, smooth, lerpAngle } from "../../client/lib/shell.js";

// Native server simulation, a single spectator camera, and lightweight original winter toys.
runGame({
  game: "blaster",
  title: "Снежная заваруха",
  tagline: "Снежки на ледяной площадке. Первым набери 10 очков!",
  help: "На телефоне: движение · направление броска · снежок. Четыре попадания замораживают соперника и дают очко.",
  stage: { background: 0x152d44 },
  scoreText: (p) => `${p.score}`,
  bannerText: () => "Снежная заваруха",
  bigText: () => "",

  create({ scene, camera, info }) {
    const root = new THREE.Group(); scene.add(root);
    const size = info.half * 2, geos = new Set(), mats = new Set(), texs = new Set();
    const geo = (g) => (geos.add(g), g), mat = (m) => (mats.add(m), m);
    const m = (color) => mat(new THREE.MeshLambertMaterial({ color }));
    const add = (parent, geometry, material, x=0, y=0, z=0) => {const a=new THREE.Mesh(geometry,material);a.position.set(x,y,z);parent.add(a);return a;};
    const boxGeo=geo(new THREE.BoxGeometry(1,1,1)), orb=geo(new THREE.SphereGeometry(1,12,8)), coneGeo=geo(new THREE.ConeGeometry(1,1,10));
    const cylinder=geo(new THREE.CylinderGeometry(1,1,1,12)), circle=geo(new THREE.CircleGeometry(1,24));
    const snow=m(0xf7fbfb),ice=m(0xc5e2e8),edge=m(0x72aabb),dark=m(0x233349),gold=m(0xf0bb63),carrot=m(0xe98e36),branch=m(0x76513a),pine=m(0x285e55);
    const cube=(p,x,y,z,w,h,d,material)=>{const a=add(p,boxGeo,material,x,y,z);a.scale.set(w,h,d);return a;};
    const sphere=(p,x,y,z,s,material)=>{const a=add(p,orb,material,x,y,z);a.scale.setScalar(s);return a;};
    const disk=(p,x,y,z,r,material)=>{const a=add(p,circle,material,x,y,z);a.rotation.x=-Math.PI/2;a.scale.setScalar(r);return a;};
    const tube=(p,x,y,z,r,h,material)=>{const a=add(p,cylinder,material,x,y,z);a.scale.set(r,h,r);return a;};

    // Ice arena and clearly bordered playable extent; scenery stays beyond collision area.
    const plinth=cube(root,0,-.32,0,size+1.6,.64,size+1.6,edge);
    cube(root,0,-.06,0,size,.12,size,ice);
    const floorLines=new THREE.GridHelper(size,10,0xaacbd3,0xb7d3dc);floorLines.position.y=.008;root.add(floorLines);geos.add(floorLines.geometry);mats.add(floorLines.material);
    for (const [x,z,w,d] of [[0,-info.half,size,.5],[0,info.half,size,.5],[-info.half,0,.5,size],[info.half,0,.5,size]]){
      cube(root,x,.43,z,w,.86,d,edge);cube(root,x,.91,z,w+.14,.12,d+.14,snow);
    }
    const wrap=[m(0xa84643),m(0x337b72),m(0x496b98),m(0x9e7856)];
    // Same exact server obstacle footprints; visible gift-wrap and snowy caps, no invented collision.
    for(let i=0;i<info.obstacles.length;i++){const b=info.obstacles[i],col=wrap[i%wrap.length];
      cube(root,b.x,.77,b.z,b.w,1.54,b.d,col);cube(root,b.x,1.59,b.z,b.w,.14,b.d,snow);
      cube(root,b.x,1.675,b.z,Math.min(.32,b.w*.20),.034,b.d,gold);cube(root,b.x,1.675,b.z,b.w,.034,Math.min(.32,b.d*.20),gold);
      const center=Math.min(b.w,b.d);if(center>2){const bow=sphere(root,b.x,1.78,b.z,.18,gold);bow.scale.set(.36,.14,.18);}
    }
    // Original low-poly winter firs as instanced background silhouettes, no texture downloads.
    const treePositions=[[-23,-23],[-13,-23],[13,-23],[23,-23],[-23,0],[23,0],[-23,23],[0,23],[23,23]];
    const trunks=new THREE.InstancedMesh(cylinder,branch,treePositions.length),branches=new THREE.InstancedMesh(coneGeo,pine,treePositions.length*3),caps=new THREE.InstancedMesh(coneGeo,snow,treePositions.length*3);
    const dummy=new THREE.Object3D();treePositions.forEach(([x,z],i)=>{dummy.position.set(x,.65,z);dummy.scale.set(.18,1.3,.18);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);for(let j=0;j<3;j++){const r=1.30-j*.33;dummy.position.set(x,1.35+j*.85,z);dummy.scale.set(r,1.55,r);dummy.updateMatrix();branches.setMatrixAt(i*3+j,dummy.matrix);dummy.position.y+=.32;dummy.scale.set(r*.74,1.03,r*.74);dummy.updateMatrix();caps.setMatrixAt(i*3+j,dummy.matrix)}});root.add(trunks,branches,caps);
    const names=new Map(),ballsMat=m(0xfffbec),ballGeo=geo(new THREE.SphereGeometry(.22,8,6));
    const hitRingGeo=geo(new THREE.RingGeometry(.65,.90,24));const thawMaterial=mat(new THREE.MeshBasicMaterial({color:0x9de4ff,transparent:true,opacity:.35}));
    const players=new EntityMap(root,(e)=>{
      const g=new THREE.Group(),body=new THREE.Group(),frozen=new THREE.Group();g.add(body,frozen);
      const color=m(colorOf(e.id));
      // Snowman silhouette, scarf, hat and mittens; no weapon-like silhouette.
      disk(g,0,.025,0,.78,mat(new THREE.MeshBasicMaterial({color:colorOf(e.id),transparent:true,opacity:.75})));
      sphere(body,0,.56,0,.53,snow);sphere(body,0,1.23,0,.36,snow);tube(body,0,.95,0,.40,.16,color);
      tube(body,0,1.54,0,.43,.09,color);tube(body,0,1.70,0,.28,.28,color);sphere(body,0,1.88,0,.11,snow);
      sphere(body,-.115,1.30,.323,.044,dark);sphere(body,.115,1.30,.323,.044,dark);
      const nose=add(body,coneGeo,carrot,0,1.21,.40);nose.scale.set(.065,.19,.065);nose.rotation.x=Math.PI/2;
      for(let j=0;j<3;j++)sphere(body,0,.43+j*.16,.49,.038,dark);
      const throwArm=new THREE.Group();throwArm.position.set(.46,.93,0);body.add(throwArm);
      const stick=tube(throwArm,.20,0,.04,.055,.40,branch);stick.rotation.z=-Math.PI/2; sphere(throwArm,.39,0,.09,.13,color);
      const other=tube(body,-.63,.90,.04,.05,.38,branch);other.rotation.z=Math.PI/2;sphere(body,-.81,.90,.04,.13,color);
      const handBall=sphere(throwArm,.43,.06,.12,.17,snow);handBall.visible=false;
      cube(frozen,0,.76,0,1.14,1.52,1.14,thawMaterial);sphere(frozen,0,1.54,0,.21,ice);frozen.visible=false;
      const hp=new THREE.Group();const bg=cube(hp,0,0,0,1.36,.13,.025,dark);const bar=cube(hp,0,0,.014,1.24,.085,.025,color);hp.position.y=2.15;g.add(hp);
      const label=makeLabel((names.get(e.id)||`Игрок ${e.id}`).slice(0,18));label.position.y=2.66;label.scale.set(3.2,.83,1);g.add(label);mats.add(label.material);if(label.material.map)texs.add(label.material.map);
      const flash=mat(new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0}));const ring=add(g,hitRingGeo,flash,0,.04,0);ring.rotation.x=-Math.PI/2;ring.visible=false;
      g.userData={body,frozen,throwArm,handBall,hp,bar,label,flash,ring,lastHp:e.hp,lastAlive:e.alive,lastThrow:e.throwSeq??0,throwAt:0,hitAt:0};return g;
    });
    const balls=new THREE.InstancedMesh(ballGeo,ballsMat,128),ballPositions=new Map(),ballDummy=new THREE.Object3D();balls.count=0;balls.frustumCulled=false;root.add(balls);
    let latest=null;const look=new THREE.Vector3(0,0,0);let aspect=-1;
    function fitCamera(){if(camera.aspect===aspect)return;aspect=camera.aspect;const factor=aspect<1.2?1.23:1;camera.position.set(0,info.half*2.08*factor,info.half*1.36*factor);camera.lookAt(look);}
    fitCamera();
    return {
      state(msg){latest=msg;for(const p of msg.players)names.set(p.id,p.name);},
      frame(dt){if(!latest)return;fitCamera();const t=smooth(dt),now=performance.now();
        players.sync(latest.s.p,(g,e,fresh)=>{const u=g.userData;
          if(fresh||(!u.lastAlive&&e.alive))g.position.set(e.x,0,e.z);else {g.position.x+=(e.x-g.position.x)*t;g.position.z+=(e.z-g.position.z)*t;}
          g.rotation.y=lerpAngle(g.rotation.y,e.a,t);u.body.visible=e.alive;u.frozen.visible=!e.alive;u.hp.visible=e.alive;u.label.visible=true;
          if(e.hp<u.lastHp&&e.alive)u.hitAt=now;if(e.alive&&e.throwSeq!==undefined&&e.throwSeq!==u.lastThrow)u.throwAt=now;u.lastThrow=e.throwSeq??u.lastThrow;u.lastHp=e.hp;u.lastAlive=e.alive;
          let q=Math.min(1,Math.max(0,(now-u.throwAt)/260));u.throwArm.rotation.y=-Math.sin(q*Math.PI)*1.5;u.throwArm.rotation.x=Math.sin(q*Math.PI)*.65;u.handBall.visible=e.alive&&q<.20;
          let hitQ=Math.min(1,(now-u.hitAt)/330);u.ring.visible=hitQ<1;u.ring.scale.setScalar(1+hitQ*.6);u.flash.opacity=(1-hitQ)*.7;
          u.bar.scale.x=1.24*Math.max(.04,e.hp/100);u.bar.position.x=-.62*(1-Math.max(.04,e.hp/100));u.hp.quaternion.copy(camera.quaternion).premultiply(g.quaternion.clone().invert());
        });
        const seen=new Set(),count=Math.min(128,latest.s.b.length),k=smooth(dt,24);for(let i=0;i<count;i++){const e=latest.s.b[i];seen.add(e.id);let p=ballPositions.get(e.id);if(!p){p=new THREE.Vector3(e.x,.88,e.z);ballPositions.set(e.id,p)}else{p.x+=(e.x-p.x)*k;p.z+=(e.z-p.z)*k}ballDummy.position.copy(p);ballDummy.updateMatrix();balls.setMatrixAt(i,ballDummy.matrix);}for(const id of ballPositions.keys())if(!seen.has(id))ballPositions.delete(id);balls.count=count;balls.instanceMatrix.needsUpdate=true;
      },
      dispose(){scene.remove(root);for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const t of texs)t.dispose();}
    };
  },
});
