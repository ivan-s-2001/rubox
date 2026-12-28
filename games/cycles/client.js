import * as THREE from "three";
import { runGame, colorOf, smooth, makeLabel } from "../../client/lib/shell.js";

let roundsToWin=3;
runGame({
  game:"cycles",
  title:"Морозные следы",
  tagline:"Оставляйте ледяную дорожку. Последний на льду выигрывает раунд.",
  help:"Стрелки на телефоне · не пересекайте следы · первым возьмите три раунда",
  stage:{background:0x102e45},
  scoreText:p=>String(p.score)+"/"+roundsToWin,
  bannerText:msg=>"Морозные следы · раунд "+msg.s.round,
  bigText:msg=>msg.s.roundWinner?(msg.s.roundWinner==="Никто"?"Ничья!":msg.s.roundWinner+" — победитель раунда"):"",
  create({scene,camera,info}){
    roundsToWin=info.roundsToWin;
    const S=info.size,cx=(S-1)/2,root=new THREE.Group(),trails=new Map(),assets=new Set();
    scene.add(root);
    const geo=g=>(assets.add(g),g),mat=m=>(assets.add(m),m);
    const basic=(color,rest={})=>mat(new THREE.MeshBasicMaterial({color,...rest}));
    const boxG=geo(new THREE.BoxGeometry(1,1,1)),ballG=geo(new THREE.SphereGeometry(1,8,6)),coneG=geo(new THREE.ConeGeometry(1,1,5));
    const box=(w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(boxG,m);o.scale.set(w,h,d);o.position.set(x,y,z);root.add(o);return o;};
    const ice=basic(0x244961),rim=basic(0xbde9ef),edge=basic(0x5ca7bf),deep=basic(0x152d40),snow=basic(0xe4f6f5),pine=basic(0x1b5b67),gold=basic(0xf6c66d);
    // Actual 3D ice floe, raised snow banks and crisp board. No dynamic lights or shadows.
    box(S+1.3,1.3,S+1.3,cx,-.83,cx,deep);
    box(S,.28,S,cx,-.14,cx,ice);
    for(const z of [-.67,S-.33]){box(S+1.48,.66,.55,cx,.08,z,rim);box(S+1.48,.15,.26,cx,.48,z,edge);}
    for(const x of [-.67,S-.33]){box(.55,.66,S+1.48,x,.08,cx,rim);box(.26,.15,S+1.48,x,.48,cx,edge);}
    const grid=new THREE.GridHelper(S,S/2,0x366581,0x315774);
    grid.position.set(cx,.018,cx);root.add(grid);assets.add(grid.geometry);assets.add(grid.material);
    // Snow, fir silhouettes and gold festive lights only outside the collision board.
    const treePositions=[[-3,1],[-4,8],[-4,39],[-3,46],[S+2,1],[S+3,9],[S+3,38],[S+2,46],[7,-3],[40,-3],[7,S+2],[40,S+2]];
    const trees=new THREE.InstancedMesh(coneG,pine,treePositions.length*3),caps=new THREE.InstancedMesh(coneG,snow,treePositions.length),lights=new THREE.InstancedMesh(ballG,gold,treePositions.length);
    const dummy=new THREE.Object3D();
    for(let i=0;i<treePositions.length;i++){
      const [x,z]=treePositions[i];
      for(let j=0;j<3;j++){dummy.position.set(x,1.13+j*.85,z);dummy.scale.set(1.38-j*.28,1.65-j*.16,1.38-j*.28);dummy.updateMatrix();trees.setMatrixAt(i*3+j,dummy.matrix);}
      dummy.position.set(x,3.35,z);dummy.scale.set(.55,.84,.55);dummy.updateMatrix();caps.setMatrixAt(i,dummy.matrix);
      dummy.position.set(x,3.85,z);dummy.scale.setScalar(.19);dummy.updateMatrix();lights.setMatrixAt(i,dummy.matrix);
    }
    root.add(trees,caps,lights);
    const driftCount=32,drifts=new THREE.InstancedMesh(ballG,snow,driftCount);
    for(let i=0;i<driftCount;i++){let p=(i%8)*6.5+.7,side=Math.floor(i/8),x=side<2?(side===0?-2.8:S+1.9):p,z=side<2?p:(side===2?-2.6:S+1.9);dummy.position.set(x,-.25,z);dummy.scale.set(2.4,.42,1.0);dummy.updateMatrix();drifts.setMatrixAt(i,dummy.matrix);}
    root.add(drifts);
    let lastAspect=0,lastRound=-1;
    const target=new THREE.Vector3(cx,0,cx),v=new THREE.Vector3(),camDir=new THREE.Vector3(0,.965,.263);
    function fit(){
      const a=Math.max(.35,camera.aspect||16/9);if(Math.abs(a-lastAspect)<.001)return;
      lastAspect=a;camera.fov=39;const tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
      const d=Math.max((S+8)/(2*tangent*a),(S+8)/(2*tangent));
      camera.position.copy(target).addScaledVector(camDir,d*1.12);camera.lookAt(target);camera.updateProjectionMatrix();
    }
    // Buffer is bounded by the authoritative 48x48 grid. Each segment has a low solid
    // ice wall and a luminous cap. A single mesh per rider, no point lights/transparent fill.
    const MAX_VERT=S*S*18,wallH=.72,railW=.23;
    const headMat=basic(0xf3fbff),headDark=basic(0x132d40);
    function addRider(id,name){
      const color=colorOf(id),paint=basic(color),trailMat=basic(color,{side:THREE.DoubleSide});
      const g=new THREE.BufferGeometry(),positions=new Float32Array(MAX_VERT*3);
      g.setAttribute("position",new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));g.setDrawRange(0,0);
      // The board itself bounds this dynamic geometry; do not recompute its box per packet.
      g.boundingSphere=new THREE.Sphere(new THREE.Vector3(cx,wallH/2,cx),S*.76);
      const wall=new THREE.Mesh(g,trailMat);root.add(wall);
      const head=new THREE.Group(),chassis=new THREE.Mesh(boxG,paint),top=new THREE.Mesh(boxG,headMat),nose=new THREE.Mesh(boxG,headDark),skids=new THREE.Group();
      chassis.scale.set(1.20,.46,.95);chassis.position.y=.36;top.scale.set(.70,.28,.54);top.position.set(0,.73,.02);nose.scale.set(.47,.20,.25);nose.position.set(0,.52,.56);
      for(const x of [-.51,.51]){const ski=new THREE.Mesh(boxG,headDark);ski.scale.set(.22,.14,1.43);ski.position.set(x,.12,.02);skids.add(ski);}
      head.add(chassis,top,nose,skids);root.add(head);
      const label=makeLabel(name||"Игрок");label.position.set(0,1.7,0);label.scale.set(4.5,1.12,1);head.add(label);
      const tr={wall,head,label,positions,trailMat,paint,points:[],target:null,name,alive:false,direction:0};
      trails.set(id,tr);return tr;
    }
    function disposeRider(tr){
      tr.wall.geometry.dispose();tr.trailMat.dispose();tr.paint.dispose();assets.delete(tr.trailMat);assets.delete(tr.paint);
      tr.label.material.map?.dispose();tr.label.material.dispose();root.remove(tr.wall,tr.head);
    }
    function updateTrail(tr,points){
      // A server snapshot contains the compressed corner list plus current head.
      // Compare only corners/head until a changed value; upload only live range.
      const old=tr.points;let same=old.length===points.length;
      if(same){for(let i=0;i<points.length;i++){if(old[i][0]!==points[i][0]||old[i][1]!==points[i][1]){same=false;break;}}}
      if(same)return;
      tr.points=points;const a=tr.positions;let p=0;
      const quad=(x1,y1,z1,x2,y2,z2,x3,y3,z3,x4,y4,z4)=>{for(const n of [x1,y1,z1,x2,y2,z2,x3,y3,z3,x1,y1,z1,x3,y3,z3,x4,y4,z4])a[p++]=n;};
      for(let i=0;i<points.length-1&&p+54<=a.length;i++){
        const [x1,z1]=points[i],[x2,z2]=points[i+1],dx=x2-x1,dz=z2-z1;if(!dx&&!dz)continue;
        const l=Math.hypot(dx,dz),nx=-dz/l*railW,nz=dx/l*railW;
        quad(x1+nx,.035,z1+nz,x2+nx,.035,z2+nz,x2-nx,.035,z2-nz,x1-nx,.035,z1-nz);
        quad(x1+.02,0,z1+.02,x2+.02,0,z2+.02,x2+.02,wallH,z2+.02,x1+.02,wallH,z1+.02);
        quad(x1+nx,wallH,z1+nz,x1-nx,wallH,z1-nz,x2-nx,wallH,z2-nz,x2+nx,wallH,z2+nz);
      }
      tr.wall.geometry.setDrawRange(0,p/3);const attr=tr.wall.geometry.attributes.position;
      attr.clearUpdateRanges?.();if(p)attr.addUpdateRange?.(0,p);attr.needsUpdate=true;
    }
    fit();
    return {
      state(msg){
        const newRound=lastRound!==msg.s.round;lastRound=msg.s.round;
        const names=new Map(msg.players.map(p=>[p.id,p.name])),seen=new Set();
        for(const c of msg.s.c){
          seen.add(c.id);const name=String(names.get(c.id)||"Игрок").slice(0,16);let tr=trails.get(c.id);
          if(!tr)tr=addRider(c.id,name);
          if(tr.name!==name){tr.head.remove(tr.label);tr.label.material.map?.dispose();tr.label.material.dispose();tr.label=makeLabel(name);tr.label.position.set(0,1.7,0);tr.label.scale.set(4.5,1.12,1);tr.head.add(tr.label);tr.name=name;}
          updateTrail(tr,c.t);tr.target=c.t.at(-1);tr.direction=c.dir;tr.alive=c.alive;tr.head.visible=c.alive;
          const tint=new THREE.Color(colorOf(c.id));if(!c.alive)tint.multiplyScalar(.51);tr.trailMat.color.copy(tint);
          if(newRound&&tr.target){tr.head.position.set(tr.target[0],0,tr.target[1]);}
        }
        for(const [id,tr] of trails)if(!seen.has(id)){disposeRider(tr);trails.delete(id);}
      },
      frame(dt){
        fit();
        for(const tr of trails.values()){
          if(!tr.target||!tr.alive)continue;
          const [x,z]=tr.target;v.set(x,0,z);
          if(tr.head.position.distanceTo(v)>3)tr.head.position.copy(v);else tr.head.position.lerp(v,smooth(dt,20));
          tr.head.rotation.y=Math.PI-tr.direction*Math.PI/2;
        }
      },
      dispose(){for(const tr of trails.values())disposeRider(tr);trails.clear();scene.remove(root);for(const x of assets)x.dispose?.();assets.clear();}
    };
  }
});
