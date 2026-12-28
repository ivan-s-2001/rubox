import * as THREE from "three";
import { runGame, EntityMap, makeLabel, colorOf, smooth } from "../../client/lib/shell.js";

let roundsToWin = 3;
const mat = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const cylinder = (top, bottom, height, segments, material) => new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, segments), material);
const sphere = (radius, material, segments = 16) => new THREE.Mesh(new THREE.SphereGeometry(radius, segments, 12), material);
const snowWhite = 0xe7f5f8;

runGame({
  game: "sumo",
  title: "Ледяная арена",
  tagline: "Столкни соперников с льдины и останься последним.",
  help: "Управляй движением с телефона. Рывок — сильный толчок. Побеждает первый, кто выиграет три раунда.",
  stage: { background: 0x112539, fog: [60, 120] },
  scoreText: (p) => `${p.score}/${roundsToWin}`,
  bannerText: (msg) => `Раунд ${msg.s.round}`,
  bigText: (msg) => msg.s.roundWinner === "Ничья" ? "Ничья!" : msg.s.roundWinner ? `${msg.s.roundWinner} выигрывает раунд ${msg.s.round}` : "",

  create({ scene, camera, info }) {
    roundsToWin = info.roundsToWin;
    const root = new THREE.Group(); scene.add(root);
    // Cold water, distant snowy banks and a shrinking physical ice floe.
    const water = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), mat(0x16384d, .72, .12));
    water.rotation.x = -Math.PI / 2; water.position.y = -2.05; root.add(water);
    const floe = new THREE.Group(); root.add(floe);
    const ice = cylinder(1, .84, 1.15, 64, mat(0x669fc3, .50, .08));
    ice.position.y = -.715; floe.add(ice);
    const cap = cylinder(1, 1, .13, 64, mat(0xcbe9ef, .84));
    cap.position.y = -.065; floe.add(cap);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(.975, .013, 6, 96), new THREE.MeshBasicMaterial({ color: 0xf6d88c }));
    inner.rotation.x = -Math.PI / 2; inner.position.y = .035; floe.add(inner);
    // Radial ice seams are scaled with the surface and never suggest extra playable ground.
    const seam = new THREE.LineBasicMaterial({color:0x90b4c8,transparent:true,opacity:.40});
    const segs=[];
    for (let i=0;i<20;i++) {
      const a=i/20*Math.PI*2+.11, r=.37+.13*Math.sin(i*3);
      segs.push(Math.cos(a)*.99,.015,Math.sin(a)*.99,Math.cos(a+.13)*r,.015,Math.sin(a+.13)*r);
      if (i%2===0) segs.push(Math.cos(a+.13)*r,.015,Math.sin(a+.13)*r,Math.cos(a+.28)*(r+.09),.015,Math.sin(a+.28)*(r+.09));
    }
    const seamGeo=new THREE.BufferGeometry();seamGeo.setAttribute("position",new THREE.Float32BufferAttribute(segs,3));floe.add(new THREE.LineSegments(seamGeo,seam));
    floe.scale.set(info.ringStart,1,info.ringStart);
    // Low-poly, distant backdrop, all outside the play ring; warm winter lights.
    const treeM=mat(0x244d53), treeSnow=mat(0xc4dce4), trunkM=mat(0x695a55), shoreM=mat(0xa6c9d8);
    // Instance static scenery to keep the winter arena light even on modest GPUs.
    const trees=[],banks=[],lamps=[];
    for(let i=0;i<15;i++){
      const x=-35+i*5,z=-25-(i%3)*3,h=3.5+(i%4)*.65;
      if(Math.hypot(x,z)<info.ringStart+7)continue;
      banks.push([x,-2,z,1,1,1]);trees.push({x,z,h});
      if(i%3===0)lamps.push([x+.8,.35,z+.2,1,1,1]);
    }
    const batch=(geometry,material,rows)=>{
      const group=new THREE.InstancedMesh(geometry,material,rows.length),dummy=new THREE.Object3D();
      rows.forEach(([x,y,z,sx,sy,sz],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();group.setMatrixAt(i,dummy.matrix);});group.instanceMatrix.needsUpdate=true;root.add(group);
    };
    batch(new THREE.CylinderGeometry(3.2,3.8,.65,9),shoreM,banks);
    batch(new THREE.CylinderGeometry(.12,.22,1,7),trunkM,trees.map(({x,z,h})=>[x,-1.7+h*.23,z,1,h*.45,1]));
    const crowns=[],dust=[];
    for(const {x,z,h} of trees)for(let i=0;i<3;i++){const radius=h*(.28-i*.045),y=-1.7+h*(.36+i*.19);crowns.push([x,y,z,radius,h*.43,radius]);dust.push([x,y+h*.072,z,radius*.76,h*.31,radius*.76]);}
    batch(new THREE.ConeGeometry(1,1,7),treeM,crowns);batch(new THREE.ConeGeometry(1,1,7),treeSnow,dust);
    batch(new THREE.SphereGeometry(.18,8,6),new THREE.MeshBasicMaterial({color:0xffce73}),lamps);
    const flakesN=180, flakeData=new Float32Array(flakesN*3);
    for(let i=0;i<flakesN;i++){flakeData[3*i]=((i*73)%997)/997*90-45;flakeData[3*i+1]=((i*131)%991)/991*27;flakeData[3*i+2]=((i*211)%983)/983*90-45;}
    const flakeGeo=new THREE.BufferGeometry();flakeGeo.setAttribute("position",new THREE.BufferAttribute(flakeData,3));const flakes=new THREE.Points(flakeGeo,new THREE.PointsMaterial({color:0xe9f9ff,size:.10,transparent:true,opacity:.64,depthWrite:false}));root.add(flakes);

    const names = new Map();
    const bodyMat=mat(snowWhite,.72), coal=mat(0x263346), eyeWhite=new THREE.MeshBasicMaterial({color:0xfafcff}), noseMat=mat(0xe98e59), shadowMat=new THREE.MeshBasicMaterial({color:0x365568,transparent:true,opacity:.22,depthWrite:false});
    const bodies = new EntityMap(root, (e) => {
      const g = new THREE.Group(); const actor = new THREE.Group();g.add(actor);
      const jacket=mat(colorOf(e.id),.55);const base=sphere(.91,jacket,20);base.position.y=.87;actor.add(base);
      const head=sphere(.54,bodyMat,20);head.position.y=1.98;actor.add(head);
      const scarf=cylinder(.52,.56,.19,20,jacket);scarf.position.y=1.58;actor.add(scarf);const tail=new THREE.Mesh(new THREE.BoxGeometry(.20,.42,.12),jacket);tail.position.set(.35,1.42,.42);tail.rotation.z=.2;actor.add(tail);
      const brim=cylinder(.62,.67,.10,20,jacket);brim.position.y=2.36;actor.add(brim);
      const hat=cylinder(.34,.48,.43,20,jacket);hat.position.y=2.61;actor.add(hat);
      const pom=sphere(.14,bodyMat,10);pom.position.y=2.9;actor.add(pom);
      for(const x of [-.19,.19]){const eye=sphere(.10,eyeWhite,10);eye.position.set(x,2.06,.47);const pupil=sphere(.05,coal,8);pupil.position.set(x,2.07,.55);actor.add(eye,pupil);const mitten=sphere(.28,jacket,12);mitten.position.set(x<0?-1.0:1.0,1.04,.16);actor.add(mitten);}
      const nose=new THREE.Mesh(new THREE.ConeGeometry(.095,.22,10),noseMat);nose.rotation.x=Math.PI/2;nose.position.set(0,1.92,.59);actor.add(nose);
      const label=makeLabel(names.get(e.id) ?? "");label.position.y=3.45;label.scale.set(4.8,1.2,1);g.add(label);
      const mark=new THREE.Mesh(new THREE.CircleGeometry(.99,24),shadowMat);mark.rotation.x=-Math.PI/2;mark.position.y=.027;g.add(mark);
      g.userData.actor=actor;g.userData.mark=mark;g.userData.label=label;return g;
    });
    // Whole arena and all five players stay visible on a common TV.
    camera.position.set(0,30,27);camera.lookAt(0,0,0);
    let latest=null;
    return {
      state(msg){ latest=msg; for(const p of msg.players) names.set(p.id,p.name); },
      frame(dt){
        if(!latest)return; const t=smooth(dt,16),r=Math.max(.001,latest.s.ring);
        floe.scale.x+=(r-floe.scale.x)*t;floe.scale.z=floe.scale.x;
        for(let i=0;i<flakesN;i++){flakeData[i*3+1]-=dt*(.6+(i%5)*.11);flakeData[i*3]+=.12*dt;if(flakeData[i*3+1]<-2)flakeData[i*3+1]+=29;if(flakeData[i*3]>45)flakeData[i*3]=-45;}flakeGeo.attributes.position.needsUpdate=true;
        bodies.sync(latest.s.p,(g,e,fresh)=>{
          const jump=Math.hypot(e.x-g.position.x,e.z-g.position.z)>5;
          if(fresh||jump)g.position.set(e.x,e.y,e.z);
          const dx=e.x-g.position.x,dz=e.z-g.position.z;
          g.position.x+=dx*t;g.position.z+=dz*t;g.position.y+=(e.y-g.position.y)*t;
          if(Math.hypot(dx,dz)>.02)g.userData.actor.rotation.y=Math.atan2(dx,dz);
          g.visible=e.y>-15;g.userData.mark.visible=!e.out;g.userData.label.visible=!e.out;
          const target=e.dash?1.12:1;g.userData.actor.scale.setScalar(g.userData.actor.scale.x+(target-g.userData.actor.scale.x)*t);
          g.userData.actor.rotation.z+=((e.out?.28:e.dash?-.10:0)-g.userData.actor.rotation.z)*Math.min(1,dt*8);
        });
      },
      dispose(){scene.remove(root);const used=new Set();root.traverse(o=>{if(o.geometry&&!used.has(o.geometry)){used.add(o.geometry);o.geometry.dispose();}for(const m of Array.isArray(o.material)?o.material:[o.material])if(m&&!used.has(m)){used.add(m);if(m.map)m.map.dispose();m.dispose();}});}
    };
  }
});
