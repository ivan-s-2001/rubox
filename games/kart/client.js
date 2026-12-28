import * as THREE from "three";
import { runGame, EntityMap, makeLabel, colorOf, smooth, lerpAngle } from "../../client/lib/shell.js";

const ordinal = (n) => `${n} м.`;
let laps = 3;

runGame({
  game: "kart",
  title: "Снежное ралли",
  tagline: "Три круга по зимней трассе. В сугробах скорость падает.",
  help: "На телефоне: газ, тормоз/задний ход и поворот руля.",
  stage: { background: 0xc3dce8 },
  scoreText: (p, msg) => {
    const k = msg.s.k.find((k) => k.id === p.id);
    if (!k) return `№${p.id} · —`;
    return k.fin != null ? `№${p.id} · ${ordinal(k.place)} · ${k.fin.toFixed(1).replace('.', ',')} с` : `№${p.id} · ${ordinal(k.place)} · ${Math.min(laps, k.lap + 1)}/${laps}`;
  },
  bigText: () => "",
  bannerText: (msg) => {
    const done = msg.s.k.filter(k => k.fin != null).length;
    return done ? `Финишировали: ${done}/${msg.s.k.length}` : `Снежное ралли · ${laps} круга`;
  },

  create({ scene, camera, info }) {
    laps = info.laps;
    // One fixed common screen, not an individual chase camera. The compact
    // lower rail stays clear of the track and maps every car number to a name.
    document.body.dataset.kartScene = "winter";
    const hudStyle = document.createElement('style');
    hudStyle.textContent = `body[data-kart-scene=winter] .hud .board{left:12px;right:180px;bottom:12px;top:auto;min-width:0;max-width:none;display:flex;gap:6px;align-items:stretch;padding:7px;flex-wrap:wrap;background:#132a3de8;border-radius:4px}body[data-kart-scene=winter] .hud .board li{min-width:0;flex:1 1 98px;display:grid;gap:3px;margin:0;padding:4px 5px 4px 8px;line-height:1.12;border-left:5px solid var(--c)}body[data-kart-scene=winter] .hud .board li span{max-width:none;font-size:clamp(12px,1.3vw,20px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}body[data-kart-scene=winter] .hud .board li b{font-size:clamp(10px,1.05vw,16px);font-variant-numeric:tabular-nums;white-space:nowrap}body[data-kart-scene=winter] .hud .menu-return{right:12px;bottom:12px;max-width:160px;padding:12px;font-size:clamp(12px,1.3vw,18px)}body[data-kart-scene=winter] .hud .banner{top:12px;bottom:auto;font-size:clamp(14px,1.7vw,27px);background:#132a3de8;border-radius:4px}@media(max-width:680px){body[data-kart-scene=winter] .hud .board{bottom:61px;right:12px}body[data-kart-scene=winter] .hud .board li{flex-basis:72px}}`;
    document.head.append(hudStyle);
    const root = new THREE.Group();
    scene.add(root);

    const grass = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0xdbeaf0, roughness: 1 }));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    root.add(grass);

    // Track ribbon built from the server's centreline.
    const pts = info.track;
    const n = pts.length;
    const pos = [];
    const curbPos = [];
    const curbCol = [];
    for (let i = 0; i <= n; i++) {
      const a = pts[i % n];
      const b = pts[(i + 1) % n];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      const nx = -dz / len;
      const nz = dx / len;
      const w = info.halfWidth;
      pos.push(a.x + nx * w, 0.02, a.z + nz * w, a.x - nx * w, 0.02, a.z - nz * w);
      const red = Math.floor(i / 2) % 2 ? [0.85, 0.12, 0.16] : [1, 0.96, 0.81];
      curbPos.push(a.x + nx * (w + 0.6), 0.03, a.z + nz * (w + 0.6), a.x + nx * w, 0.03, a.z + nz * w);
      curbPos.push(a.x - nx * w, 0.03, a.z - nz * w, a.x - nx * (w + 0.6), 0.03, a.z - nz * (w + 0.6));
      curbCol.push(...red, ...red, ...red, ...red);
    }
    const strip = (positions, stride) => {
      const idx = [];
      for (let i = 0; i < n; i++) {
        const a = i * stride;
        const b = (i + 1) * stride;
        for (let s = 0; s < stride; s += 2) idx.push(a + s, a + s + 1, b + s, b + s, a + s + 1, b + s + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    const road = new THREE.Mesh(strip(pos, 2), new THREE.MeshStandardMaterial({ color: 0x32465b, roughness: .92, side: THREE.DoubleSide }));
    road.receiveShadow = true;
    root.add(road);
    const curbGeo = strip(curbPos, 4);
    curbGeo.setAttribute("color", new THREE.Float32BufferAttribute(curbCol, 3));
    root.add(new THREE.Mesh(curbGeo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })));

    // Chequered start/finish line across segment 0.
    const tex = (() => {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 16;
      const g = c.getContext("2d");
      for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) {
        g.fillStyle = (x + y) % 2 ? "#111" : "#fff";
        g.fillRect(x * 8, y * 8, 8, 8);
      }
      const t = new THREE.CanvasTexture(c);
      t.magFilter = THREE.NearestFilter;
      return t;
    })();
    const line = new THREE.Mesh(new THREE.PlaneGeometry(info.halfWidth * 2, 1.5), new THREE.MeshBasicMaterial({ map: tex }));
    line.rotation.x = -Math.PI / 2;
    line.rotation.z = Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z); // across the track
    line.position.set(pts[0].x, 0.05, pts[0].z);
    root.add(line);

    // Compact original low-poly winter scenery, deliberately outside the
    // authoritative driving zone (including the four metre snow run-off).
    const rng = (() => { let x = 8172026; return () => { x = (Math.imul(x,1664525)+1013904223)>>>0; return x/4294967296; }; })();
    const dummy = new THREE.Object3D();
    function instance(geometry,material,items,transform){
      const m = new THREE.InstancedMesh(geometry,material,items.length);
      items.forEach((v,i)=>{ dummy.position.set(0,0,0);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);transform(dummy,v,i);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix); });
      m.instanceMatrix.needsUpdate=true;root.add(m);return m;
    }
    function trackDistance(x,z){let d=Infinity;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z;const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));d=Math.min(d,Math.hypot(x-a.x-t*dx,z-a.z-t*dz));}return d;}
    const green=new THREE.MeshStandardMaterial({color:0x165650,roughness:.92}),frost=new THREE.MeshStandardMaterial({color:0xf0f6f5,roughness:1}),bark=new THREE.MeshStandardMaterial({color:0x755c53,roughness:1});
    const locations=[];
    for(let i=0;i<350&&locations.length<46;i++){const x=(rng()-.5)*99,z=(rng()-.5)*72;if(trackDistance(x,z)<14||locations.some(p=>Math.hypot(p.x-x,p.z-z)<3.7))continue;locations.push({x,z,size:.80+rng()*.45});}
    instance(new THREE.CylinderGeometry(.13,.22,1.3,6),bark,locations,(o,p)=>{o.position.set(p.x,.60*p.size,p.z);o.scale.setScalar(p.size)});
    const tiers=locations.flatMap(p=>[0,1,2].map(j=>({...p,j})));
    instance(new THREE.ConeGeometry(1.37,2.1,7),green,tiers,(o,p)=>{const a=(1-p.j*.20)*p.size;o.scale.set(a,a,a);o.position.set(p.x,(1.5+p.j*.98)*p.size,p.z)});
    instance(new THREE.ConeGeometry(1.05,1.55,7),frost,tiers,(o,p)=>{const a=(1-p.j*.20)*p.size;o.scale.set(a,a,a);o.position.set(p.x,(1.87+p.j*.98)*p.size,p.z)});
    // A broad low snowbank is decorative, not a blocking obstacle.
    const bank=pts.filter((_,i)=>i%3===0).flatMap((a,j)=>{const i=j*3,b=pts[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);return [-1,1].map(side=>({x:a.x-side*dz/l*12,z:a.z+side*dx/l*12,size:.6+rng()*.6}))});
    instance(new THREE.SphereGeometry(1,8,5),frost,bank,(o,p)=>{o.position.set(p.x,.10,p.z);o.scale.set(p.size,.20,p.size)});
    // Long broken centreline emphasizes the direction of travel. Small
    // painted chevrons at four strategic bends are not fake checkpoints.
    const dashMat=new THREE.MeshBasicMaterial({color:0xd9e8ee});
    const dashes=pts.filter((_,i)=>i%4===0&&i!==0).map((a,j)=>{const i=pts.indexOf(a),b=pts[(i+1)%n];return {x:a.x,z:a.z,h:Math.atan2(b.x-a.x,b.z-a.z)}});
    instance(new THREE.BoxGeometry(.14,.015,2.1),dashMat,dashes,(o,p)=>{o.position.set(p.x,.045,p.z);o.rotation.y=p.h});
    const chevronShape=new THREE.Shape();chevronShape.moveTo(-.70,-.72);chevronShape.lineTo(0,.35);chevronShape.lineTo(.70,-.72);chevronShape.lineTo(.40,-.72);chevronShape.lineTo(0,-.10);chevronShape.lineTo(-.40,-.72);chevronShape.closePath();
    const chevron=new THREE.ShapeGeometry(chevronShape);chevron.rotateX(-Math.PI/2);chevron.rotateY(Math.PI);
    const arrows=[12,36,60,84].map(i=>{const a=pts[i],b=pts[(i+1)%n];return {x:a.x,z:a.z,h:Math.atan2(b.x-a.x,b.z-a.z)}});
    instance(chevron,new THREE.MeshBasicMaterial({color:0xffd57a,side:THREE.DoubleSide}),arrows,(o,p)=>{o.position.set(p.x,.055,p.z);o.rotation.y=p.h});
    // Start and halfway checkpoint: modest racing flags outside the barriers.
    const poleMat=new THREE.MeshStandardMaterial({color:0x8d9ba4,roughness:.7}),flags=[];
    for(const i of [0,Math.floor(n/2)]){const a=pts[i],b=pts[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);for(const side of [-1,1]){const x=a.x-dz/l*side*11,z=a.z+dx/l*side*11;flags.push({x,z});const flag=new THREE.Mesh(new THREE.BoxGeometry(1.4,.85,.08),new THREE.MeshStandardMaterial({color:i===0?0xc73738:0x277392}));flag.position.set(x+.64,3.0,z);root.add(flag)}}
    instance(new THREE.CylinderGeometry(.075,.075,3.4,6),poleMat,flags,(o,p)=>o.position.set(p.x,1.7,p.z));
    // One small illuminated holiday tree in the centre of the circuit.
    const center=locations.find(p=>Math.hypot(p.x,p.z)<10);if(center){const ornaments=[];for(let j=0;j<20;j++){const h=.95+j*.125,a=j*2.39,rr=1.1*(1-j/26)*center.size;ornaments.push({x:center.x+Math.cos(a)*rr,y:h*center.size,z:center.z+Math.sin(a)*rr})}instance(new THREE.SphereGeometry(.11,6,5),new THREE.MeshBasicMaterial({color:0xffcf72}),ornaments,(o,p)=>o.position.set(p.x,p.y,p.z));}

    const karts = new EntityMap(root, (e) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 2.4), new THREE.MeshStandardMaterial({ color: colorOf(e.id) }));
      body.position.y = 0.55;
      body.castShadow = true;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.7), new THREE.MeshStandardMaterial({ color: 0x222222 }));
      seat.position.set(0, 0.9, -0.3);
      g.add(body, seat);
      const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12).rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
      for (const [x, z] of [[-0.8, 0.8], [0.8, 0.8], [-0.8, -0.8], [0.8, -0.8]]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(x, 0.35, z);
        g.add(w);
      }
      const label = makeLabel(String(e.id));
      label.scale.set(2.6,1.3,1);
      label.position.y = 1.8;
      g.add(label);
      const marker=new THREE.Mesh(new THREE.RingGeometry(1.38,1.58,20),new THREE.MeshBasicMaterial({color:colorOf(e.id),side:THREE.DoubleSide}));marker.rotation.x=-Math.PI/2;marker.position.y=.065;g.add(marker);
      return g;
    });

    let latest = null;
    // Fit full road + legal snow run-off at any screen aspect. A shallow
    // perspective angle preserves visible physical depth without hiding cars.
    let lastCameraKey="";
    function fitCamera(){
      const aspect=Math.max(.5,camera.aspect||innerWidth/innerHeight),compact=innerWidth<=680,key=`${aspect}:${compact}`;if(key===lastCameraKey)return;lastCameraKey=key;
      const minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x)),minZ=Math.min(...pts.map(p=>p.z)),maxZ=Math.max(...pts.map(p=>p.z));
      const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
      const halfX=(maxX-minX)/2+info.halfWidth+9,halfZ=(maxZ-minZ)/2+info.halfWidth+10;
      camera.fov=43;const tan=Math.tan(camera.fov*Math.PI/360);
      const distance=Math.max(halfZ/(tan*.82),halfX/(tan*aspect*.91))*(compact?1.13:1);
      // Compensate for bottom rail, place track a little above screen centre.
      const targetZ=cz+(compact?9:5);camera.position.set(cx,distance*.985,targetZ+distance*.17);camera.lookAt(cx,0,targetZ);camera.updateProjectionMatrix();
    }
    fitCamera();
    return {
      state(msg) {
        latest = msg;
      },
      frame(dt) {
        if (!latest) return;
        const t = smooth(dt, 12);
        karts.sync(latest.s.k, (g, e, fresh) => {
          if (fresh) g.position.set(e.x, 0, e.z);
          g.position.x += (e.x - g.position.x) * t;
          g.position.z += (e.z - g.position.z) * t;
          g.rotation.y = fresh ? e.h : lerpAngle(g.rotation.y, e.h, t);
        });
        fitCamera();
      },
      dispose() {
        scene.remove(root);
        root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){m.map?.dispose();m.dispose()}}});
        hudStyle.remove();delete document.body.dataset.kartScene;
      },
    };
  },
});
