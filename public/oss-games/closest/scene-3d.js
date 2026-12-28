/* Public-state bridge for the optional 3D TV stage. The hidden answer in the
   upstream state is never read: the renderer gets only already-rendered values. */
export function readClosestPublic(tv=window.TV, quiz=window.Quiz){
  const cur=tv?.current?.(); if(!cur?.root)return {phase:'home',key:'home',round:''};
  const root=cur.root,screen=cur.name;
  let phase=screen==='show'?(quiz?.party?._show?.s?.phase||'intro'):screen;
  const round=root.querySelector('.tv-title-sub')?.textContent?.trim()||'';
  const base={phase,round,key:screen+':'+round+':'+phase,submitted:0,total:0};
  if(screen==='show'){
    const label=root.querySelector('.qz-strip-label')?.textContent||'';
    const m=/([0-9]+)\s+из\s+([0-9]+)/.exec(label);
    if(m){base.submitted=Number(m[1]);base.total=Number(m[2]);}
    // Gate on public reveal DOM and phase. Never use quiz._show.s.q or .answers.
    const truth=root.querySelector('.qz-number-big.is-shown');
    if(phase==='reveal'&&truth){
      const target=root.querySelector('.closest-target');
      const dots=[...root.querySelectorAll('.closest-guess-dot')];
      const position=node=>Math.max(0,Math.min(1,parseFloat(node?.style.left||'0')/100));
      const rows=[...root.querySelectorAll('.qz-guess')].filter(row=>row.querySelector('.qz-guess-name'));
      base.result={label:truth.textContent.trim(),target:position(target),
        markers:rows.map((row,i)=>({name:row.querySelector('.qz-guess-name')?.textContent||'',
          guess:row.querySelector('.qz-guess-val')?.textContent||'',
          distance:row.querySelector('.qz-guess-distance')?.textContent||'',
          points:row.querySelector('.qz-guess-gain')?.textContent||'0',
          position:position(dots[i])}))};
    }
  }
  if(screen==='lobby'){base.roster=[...root.querySelectorAll('.qz-player')].map((r,i)=>({id:r.getAttribute('data-id')||'seat-'+i,name:r.querySelector('.qz-player-name')?.textContent||'',index:i}));base.total=base.roster.length;}
  if(phase==='scores'&&root.querySelector('.qz-row.is-lead'))base.ranks=[...root.querySelectorAll('.qz-row')].map(r=>({name:r.querySelector('.qz-row-name')?.textContent||'',rank:Number(r.querySelector('.qz-row-place')?.textContent)||0}));
  if(screen==='final')base.ranks=[...root.querySelectorAll('.closest-final-row')].map(r=>({name:r.querySelector('span')?.textContent||'',rank:Number(r.querySelector('b')?.textContent)||0}));
  return base;
}

import {THREE,createStage} from '/oss-3d/stage.js';
const stageRoot=document.querySelector('.tv-stage');
const params=new URLSearchParams(location.search);const forceFlat=params.get('render')==='2d'||params.get('renderer')==='2d'||params.has('fallback');
const COLORS=['#fa736f','#65c5dc','#9f80ee','#ffd06b','#89c7a6','#f3a5bc','#d4b8ff','#76a4ed','#e6aa80','#b8d7f0'];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const CAM={
  home:{position:[0,11,15],target:[0,0,0],orthoHeight:9.6},
  lobby:{position:[0,7.8,15],target:[0,.3,0],orthoHeight:9.6},
  intro:{position:[-2,9,15],target:[0,0,.4],orthoHeight:7.6},
  read:{position:[0,8.5,17],target:[0,0,.2],orthoHeight:8.8},
  answer:{position:[0,8.5,17],target:[0,0,.2],orthoHeight:8.8},
  reveal:{position:[0,16,14],target:[0,.2,.2],orthoHeight:9.2},
  scores:{position:[-1,8,15],target:[0,.1,0],orthoHeight:10.4},
  final:{position:[-2,7,15],target:[0,.2,0],orthoHeight:10.1}
};
let stage=null,world=null,lobbyWorld=null,rankWorld=null,avatarParking=null,hostAvatar=null,avatarFactory=null,actorMotion=null,actorPool=new Map(),lobbyAnchors=[],rankProps=[],panels=[],panelM=null,panelKeys=[],panelMotion=null,mount=null,labelLayer=null,labelObjects=[],markers=[],shadows=[],groups=[],last='',lastPhase='',stopMotion=null,observer=null,frameQueued=false,disposed=false,lastState=null;
function material(c,metalness=0,roughness=.65){return new THREE.MeshStandardMaterial({color:c,metalness,roughness});}
function mesh(parent,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
const box=(p,w,h,d,m,x,y,z)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
const cy=(p,r,h,m,x,y,z,segments=20)=>mesh(p,new THREE.CylinderGeometry(r,r,h,segments),m,x,y,z);
function bevelBox(p,w,h,d,m,x,y,z){let a=w/2,b=d/2,r=.085,shape=new THREE.Shape();shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);let geo=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:true,bevelSegments:1,bevelSize:.035,bevelThickness:.035,curveSegments:2});geo.rotateX(-Math.PI/2);geo.translate(0,-h/2,0);return mesh(p,geo,m,x,y,z);}
let M;
function build(){
 M={paint:material(0x56374e),steel:material(0xc8b6bf,.6,.35),edge:material(0x836974,.65,.3),dark:material(0x352438),brass:material(0xffcd86,.35,.34),deck:material(0x29202f),rubber:material(0x211c29),ink:material(0x3c2b43,.1,.7),white:material(0xf6e8cb,.1,.58),shadow:new THREE.MeshBasicMaterial({color:0x211c29,opacity:.22,transparent:true,depthWrite:false})};
 world=new THREE.Group();stage.scene.add(world);
 box(world,80,.24,80,M.deck,0,-.24,0);bevelBox(world,13,.4,3.15,M.rubber,0,0,0);bevelBox(world,12.85,.30,2.97,M.paint,0,.26,0);bevelBox(world,12.54,.12,2.63,M.steel,0,.47,0);box(world,12.42,.065,2.48,M.white,0,.56,0);
 for(let v of [-1,1]){box(world,12.85,.10,.12,M.edge,0,.57,v*1.35);box(world,.35,.44,3,M.brass,v*6.28,.27,0);cy(world,.12,.038,M.ink,v*6.28,.51,-1);cy(world,.12,.038,M.ink,v*6.28,.51,1);}
 for(let major of [false,true]){const n=major?11:40,w=major?.048:.024,d=major?.36:.17;let im=new THREE.InstancedMesh(new THREE.BoxGeometry(w,.018,d),M.ink,n),j=0;for(let i=0;i<=50;i++){if((i%5===0)!==major)continue;im.setMatrixAt(j++,new THREE.Matrix4().makeTranslation(-6+12*i/50,.61,1.18-d/2));}world.add(im);}
 box(world,12,.02,.055,M.edge,0,.605,-.9);
 for(let x of [-5.7,5.7])for(let z of [-1,1])box(world,.40,.20,.43,M.rubber,x,-.06,z);
 box(world,2.4,.28,.65,M.paint,0,.18,-2.15);for(let i=0;i<5;i++)cy(world,.085,.03,M.brass,-.75+.375*i,.34,-2.15);
 rankWorld=new THREE.Group();rankWorld.visible=false;stage.scene.add(rankWorld);box(rankWorld,80,.24,80,M.deck,0,-.24,0);
 lobbyWorld=new THREE.Group();lobbyWorld.visible=false;stage.scene.add(lobbyWorld);box(lobbyWorld,80,.24,80,M.deck,0,-.24,0);
 bevelBox(lobbyWorld,9.5,.30,4.2,M.paint,2.4,.15,0);bevelBox(lobbyWorld,9.5,.55,2.0,M.rubber,2.4,.50,-1.2);bevelBox(lobbyWorld,9.5,.12,2.0,M.steel,2.4,.80,-1.2);
 box(world,2.2,.25,1.65,M.paint,5.25,.12,-3.15);bevelBox(world,2.25,.12,1.7,M.brass,5.25,.3,-3.15);
 buildStudioBackdrop(world);buildStudioBackdrop(lobbyWorld);buildStudioBackdrop(rankWorld);
 avatarParking=new THREE.Group();avatarParking.visible=false;stage.scene.add(avatarParking);
 initPanels();
}
/* TV labels remain semantic HTML, but their visible plates are real meshes.
   A fixed pool avoids allocating/recreating geometry during timer/score polls. */
function buildStudioBackdrop(p){
 box(p,24,4.8,.34,M.dark,0,2.25,-5.8);
 box(p,24,.12,.44,M.edge,0,.22,-5.54);
 box(p,24,.08,.42,M.edge,0,.7,-5.56);
 for(const x of [-7.8,7.8]){
  bevelBox(p,1.2,.18,1.2,M.rubber,x,.12,-3.9);
  cy(p,.16,2.6,M.paint,x,1.42,-3.9);cy(p,.25,.13,M.brass,x,2.77,-3.9);
  const lamp=mesh(p,new THREE.SphereGeometry(.38,16,12),M.brass,x,2.94,-3.9);lamp.scale.set(1,.75,1);
 }
}
function initPanels(){
 const base=new THREE.BoxGeometry(1,1,1);
 panelM={body: new THREE.MeshStandardMaterial({color:0x392941,roughness:.72,metalness:.1,emissive:0x150d19,emissiveIntensity:.7}),
  edge:material(0x9c6e7c,.35,.4), focus:new THREE.MeshStandardMaterial({color:0xffae76,roughness:.5,metalness:.2,emissive:0x784725,emissiveIntensity:.3}), focusEdge:material(0xffd5a5,.35,.32)};
 for(let i=0;i<32;i++){const g=new THREE.Group(),face=new THREE.Mesh(base,panelM.body),edge=new THREE.Mesh(base,panelM.edge);g.add(edge,face);face.position.z=.04;face.scale.set(.985,.965,.08);edge.scale.set(1,1,.095);g.visible=false;stage.scene.add(g);panels.push({g,face,edge});}
}
function panelElements(){
 const cur=window.TV.current?.(),root=cur?.root;if(!root)return [];
 let sel='';
 if(cur.name==='home')sel='.closest-mode,.closest-home-links .tv-btn';
 else if(cur.name==='lobby')sel='.qz-join,.qz-player,.qz-lobby-opts [data-focus],.qz-lobby-head .tv-btn';
 else if(cur.name==='show'){
  const phase=window.Quiz?.party?._show?.s?.phase;
  if(phase==='intro')sel='.qz-intro--special';
  else if(phase==='scores')sel='.qz-board';
  else sel='.qz-guess,.qz-number-note,.qz-guesses:empty';
 } else if(cur.name==='final')sel='.closest-final-grid,.closest-final-buttons .tv-btn';
 return [...root.querySelectorAll(sel)].filter(n=>{const r=n.getBoundingClientRect();return !n.closest('[hidden],.is-hidden')&&r.width>2&&r.height>2&&getComputedStyle(n).visibility!=='hidden'&&getComputedStyle(n).display!=='none';}).slice(0,panels.length);
}
function syncPanels(force=false){
 if(!stage?.available||!mount)return;
 const m=mount.getBoundingClientRect(),items=panelElements(),cam=stage.camera; if(!m.width||!m.height)return;
 const right=new THREE.Vector3(1,0,0).applyQuaternion(cam.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion),forward=new THREE.Vector3();cam.getWorldDirection(forward);
 const width=cam.right-cam.left,height=cam.top-cam.bottom;
 let changed=false;
 panels.forEach((p,i)=>{
  const el=items[i];if(!el){if(p.g.visible){p.g.visible=false;changed=true;}panelKeys[i]='';return;}
  const r=el.getBoundingClientRect(),focused=el.classList.contains('is-focus'),key=[r.left,r.top,r.width,r.height,focused].map(x=>typeof x==='number'?Math.round(x*10)/10:x).join(':');
  if(!force&&key===panelKeys[i]&&p.g.visible)return;panelKeys[i]=key;changed=true;
  const x=((r.left+r.width/2-m.left)/m.width-.5)*width,y=(.5-(r.top+r.height/2-m.top)/m.height)*height;
  // Buttons nested in a plate sit slightly closer to the camera.
  const nested=el.closest('.qz-lobby-right')&& !el.classList.contains('qz-lobby-right');
  p.g.position.copy(cam.position).addScaledVector(forward,nested?8.6:9.1).addScaledVector(right,x).addScaledVector(up,y);
  p.g.quaternion.copy(cam.quaternion);
  p.g.scale.set(r.width/m.width*width,r.height/m.height*height,1);
  p.face.material=focused?panelM.focus:panelM.body;p.edge.material=focused?panelM.focusEdge:panelM.edge;p.g.visible=true;
 });
 if(changed)stage.invalidate();
}
function movePanels(){
 if(panelMotion)panelMotion();
 const started=performance.now();
 panelMotion=stage.onFrame(()=>{projectLobbyNames();syncPanels(true);if(performance.now()-started>760){panelMotion?.();panelMotion=null;}});
}
/* Local KayKit actors: stable instances, public lobby roster and displayed
   rank only. Model geometry is cached by the shared loader; state changes
   change poses/parents, not download or rebuild the model. */
function ensureAvatar(id,seat){
 if(!avatarFactory)return null;
 if(!actorPool.has(id)){const a=avatarFactory({id,seat,color:COLORS[seat%COLORS.length],scale:.74});if(!a)return null;actorPool.set(id,a);avatarParking.add(a.group);a.ready.then(()=>{if(!disposed){stage.invalidate();animateActors();schedule();}});}
 return actorPool.get(id);
}
function parkActors(){
 for(const a of actorPool.values()){a.group.visible=false;avatarParking.add(a.group);}
}
function animateActors(){
 if(!stage?.available||actorMotion)return;
 let start=performance.now();
 actorMotion=stage.onFrame(dt=>{
  let changed=false,active=false;
  for(const a of [hostAvatar,...actorPool.values()]){if(!a?.loaded||!a.group.visible||a.group.parent===avatarParking)continue;changed=a.update(dt)||changed;active=active||a.moving;}
  if(changed)stage.invalidate();
  // Native model clips can be one-shot; stop scheduling once idle.
  if((!active&&performance.now()-start>120)||performance.now()-start>2500){actorMotion?.();actorMotion=null;}
  return changed;
 });
}
function loadActorKit(){
 import('/oss-3d/avatars.js').then(mod=>{if(disposed)return;avatarFactory=mod.createAvatar;
  hostAvatar=avatarFactory({id:'closest-host',seat:2,color:'#ffcd86',scale:.84});world.add(hostAvatar.group);hostAvatar.group.position.set(5.25,.35,-3.15);
  hostAvatar.ready.then(()=>{if(!disposed){stage.invalidate();animateActors();}});
  last='';schedule();
 }).catch(()=>{ /* The game remains a complete ruler scene if the optional model kit is unavailable. */ });
}
function showHost(phase){
 if(!hostAvatar)return;
 const lobby=phase==='lobby',ranking=phase==='scores'||phase==='final';
 hostAvatar.group.visible=!ranking;
 if(ranking)return;
 if(lobby){lobbyWorld.add(hostAvatar.group);hostAvatar.group.position.set(-1.6,.15,-2.5);}
 else {world.add(hostAvatar.group);hostAvatar.group.position.set(5.25,.35,-3.15);}
 hostAvatar.group.rotation.y=0;
 hostAvatar.setPose(phase==='reveal'?'celebrate':phase==='answer'?'think':phase==='read'||phase==='intro'?'active':'idle');
 animateActors();
}
function showLobbyActors(state){
 lobbyAnchors=[];stageRoot.classList.toggle('closest-lobby-actors',!!(avatarFactory&&state.roster?.length));
 for(const p of state.roster||[]){
  const a=ensureAvatar(p.id,p.index);if(!a)continue;a.publicName=p.name;
  const col=p.index%5,row=Math.floor(p.index/5),x=2.4+(col-2)*1.62,z=row?-1.24:.82,y=row?.88:.32;
  lobbyWorld.add(a.group);a.group.visible=true;a.group.scale.setScalar(.68);a.group.position.set(x,y,z);a.group.rotation.y=0;a.setPose('idle');
  lobbyAnchors.push({id:p.id,position:new THREE.Vector3(x,y+1.68,z)});
 }
 projectLobbyNames();animateActors();
}
function projectLobbyNames(){
 if(!lobbyAnchors.length||!stage?.camera||window.TV.current?.().name!=='lobby')return;
 const root=window.TV.current().root,grid=root.querySelector('.qz-players'),g=grid?.getBoundingClientRect(),m=mount.getBoundingClientRect();
 if(!grid||!g.width||!g.height||!grid.clientWidth)return;const ratio=g.width/grid.clientWidth;
 for(const a of lobbyAnchors){const node=[...grid.querySelectorAll('.qz-player')].find(x=>x.getAttribute('data-id')===a.id);if(!node)continue;
  const p=a.position.clone().project(stage.camera);node.style.left=((p.x*.5+.5)*m.width+m.left-g.left)/ratio+'px';node.style.top=((-p.y*.5+.5)*m.height+m.top-g.top)/ratio+'px';}
}
function marker(x,z,color,i,scale=1){
 const g=new THREE.Group(),pm=material(color,.2,.4);g.position.set(x,.61,z);g.scale.setScalar(scale);
 cy(g,.245,.14,M.dark,0,.07,0);cy(g,.20,.32,pm,0,.30,0);
 if(i%3===0)cy(g,.26,.13,pm,0,.52,0);else if(i%3===1)box(g,.43,.22,.38,pm,0,.55,0);else mesh(g,new THREE.SphereGeometry(.23,14,9),pm,0,.55,0);
 world.add(g);markers.push(g);const shade=mesh(world,new THREE.CircleGeometry(.33*scale,24),M.shadow,x,.615,z);shade.rotation.x=-Math.PI/2;shade.castShadow=false;shadows.push(shade);return g;
}
function target(x){const g=new THREE.Group();box(g,.065,.04,2.4,M.brass,0,.028,0);box(g,.08,.56,.08,M.brass,0,.28,-.9);mesh(g,new THREE.ConeGeometry(.20,.30,4),M.brass,0,.67,-.9).rotation.z=Math.PI;g.position.set(x,.61,0);world.add(g);markers.push(g);return g;}
function clear(){
 parkActors();lobbyAnchors=[];
 if(stopMotion){stopMotion();stopMotion=null;}
 const shared=new Set(Object.values(M||{})), disposedM=new Set(),disposedG=new Set();
 for(const g of [...markers,...shadows,...rankProps]){g.removeFromParent();g.traverse(o=>{if(o.geometry&&!disposedG.has(o.geometry)){disposedG.add(o.geometry);o.geometry.dispose();}if(o.material&&!shared.has(o.material)&&!disposedM.has(o.material)){disposedM.add(o.material);o.material.dispose();}});}
 markers=[];shadows=[];rankProps=[];groups=[];labelObjects=[];labelLayer?.replaceChildren();
}
function projectLabels(){if(!labelLayer||!stage?.camera)return;for(const o of labelObjects){const p=o.world.clone().project(stage.camera);o.node.style.left=(p.x*.5+.5)*labelLayer.clientWidth+'px';o.node.style.top=(-p.y*.5+.5)*labelLayer.clientHeight+'px';}}
function label(text,x,y,z,cls){const node=document.createElement('span');node.className='closest-3d-label '+cls;node.textContent=text;labelLayer?.append(node);labelObjects.push({node,world:new THREE.Vector3(x,y,z)});}
function nPlayers(n){const a=Math.abs(n)%100,b=a%10;return n+' '+(a>=11&&a<=14?'игроков':b===1?'игрок':b>=2&&b<=4?'игрока':'игроков');}
function numeric(text){const clean=String(text).replace(/[^0-9]/g,'');return clean?Number(clean):0;}
function layoutResult(state){
 const result=state.result,values=[numeric(result.label),...result.markers.map(r=>numeric(r.guess))];let lo=Math.min(...values),hi=Math.max(...values);
 // A local ruler rescales after disclosure so results occupy the full measuring instrument.
 if(lo===hi){const spread=Math.max(1,Math.round(lo*.07));lo=Math.max(0,lo-spread);hi=Math.min(999999999999,hi+spread);}
 const x=n=>lo===hi?0:-5.75+11.5*(n-lo)/(hi-lo);
 const fmt=v=>new Intl.NumberFormat('ru-RU').format(v);
 label(fmt(lo),-5.75,.65,1.42,'axis');label(fmt(hi),5.75,.65,1.42,'axis');
 const sorted=result.markers.map((r,i)=>({r,i,x:x(numeric(r.guess))})).sort((a,b)=>a.x-b.x);
 let clusters=[],cluster=[];for(const m of sorted){if(cluster.length&&m.x-cluster[cluster.length-1].x>.45){clusters.push(cluster);cluster=[];}cluster.push(m);}if(cluster.length)clusters.push(cluster);
 for(const a of clusters){
   if(a.length<=5&&(a.length<4||new Set(a.map(p=>numeric(p.r.guess))).size>1)){a.forEach((p,j)=>{let z=a.length===1?0:-1+2*j/(a.length-1);marker(p.x,z,COLORS[p.i%COLORS.length],p.i,.72);});continue;}
   // A dense cluster has one physical group token + a colored thin positional
   // indicator for every public guess. Exact ties remain on the same x; the
   // deterministic depth lanes never invent different numeric coordinates.
   const cx=a.reduce((sum,p)=>sum+p.x,0)/a.length;
   marker(cx,.8,'#ffb878',0,.86);groups.push(a.length);
   for(let j=0;j<a.length;j++){const p=a[j],z=-1+1.5*j/(a.length-1),g=new THREE.Group(),pm=material(COLORS[p.i%COLORS.length],.15,.5);g.position.set(p.x,.61,z);cy(g,.065,.30,pm,0,.15,0,12);world.add(g);markers.push(g);}
   label(nPlayers(a.length),cx,1.4,.8,'group');
 }
 target(x(numeric(result.label)));
 const screen=window.TV.current()?.root;
 const list=screen?.querySelector('.qz-guesses');if(list&&!list.querySelector('.closest-3d-column-head')){const header=document.createElement('div');header.className='closest-3d-column-head';header.setAttribute('aria-hidden','true');for(let i=0;i<2;i++){const col=document.createElement('div');['Игрок','Ответ','Разница','Очки'].forEach(label=>{const cell=document.createElement('span');cell.textContent=label;col.append(cell);});header.append(col);}list.prepend(header);}
 [...screen.querySelectorAll('.qz-guess')].filter(o=>o.querySelector('.qz-guess-name')).forEach((row,i)=>row.style.setProperty('--token-color',COLORS[i%COLORS.length]));
 if(reduce){stage.invalidate();requestAnimationFrame(projectLabels);return;}
 const started=performance.now(), total=.58+(markers.length-1)*.045;
 markers.forEach(g=>g.position.y=.61+1.6);
 stopMotion=stage.onFrame(()=>{const age=(performance.now()-started)/1000;markers.forEach((g,i)=>{const t=Math.max(0,Math.min(1,(age-i*.045)/.58)),e=1-(1-t)**3;g.position.y=.61+(1-e)*1.6;});projectLabels();stage.invalidate();if(age>=total){stopMotion?.();stopMotion=null;}});
 projectLabels();stage.invalidate();
}
function layoutRanks(state){
 const ranks=state.ranks||[],present=[...new Set(ranks.map(r=>r.rank).filter(r=>r>0))].slice(0,3);
 if(!present.length){stage.invalidate();return;}
 const heights=[1.6,1.12,.8];
 present.forEach((rank,i)=>{
   const x=-4.5+(i-(present.length-1)/2)*1.6,h=heights[i],n=ranks.filter(r=>r.rank===rank).length,g=new THREE.Group();
   g.position.set(x,0,0);rankWorld.add(g);rankProps.push(g);
   const medal=i===0?M.brass:i===1?M.steel:M.edge;
   bevelBox(g,1.5,h,1.5,M.paint,0,h/2,0);bevelBox(g,1.58,.12,1.55,medal,0,h+.05,0);
   cy(g,.37,.11,M.dark,0,h+.17,0);
   const names=ranks.filter(r=>r.rank===rank).map(r=>r.name),representative=[...actorPool.values()].find(a=>names.includes(a.publicName)&&a.group.parent===avatarParking);
   if(representative){g.add(representative.group);representative.group.visible=true;representative.group.position.set(0,h+.22,0);representative.group.scale.setScalar(.68);representative.group.rotation.y=0;representative.setPose(i===0?'celebrate':'idle');}
   else{cy(g,.28,.42,medal,0,h+.43,0);mesh(g,new THREE.SphereGeometry(.31,16,10),medal,0,h+.78,0);}
   label(String(rank),x,h*.50,.83,'rank');
   if(n>1)label(nPlayers(n),x,h+(representative?1.86:1.25),0,'group');
 });
 animateActors();projectLabels();
 if(!reduce){const started=performance.now();stopMotion=stage.onFrame(()=>{projectLabels();stage.invalidate();if(performance.now()-started>=720){stopMotion?.();stopMotion=null;}});}
 stage.invalidate();
}
function renderState(state){
 const sig=state.key+':'+state.submitted+':'+state.total+(state.roster?':'+state.roster.map(p=>p.id+'='+p.name).join('|'):'')+(state.result?':'+state.result.label+':'+state.result.markers.map(r=>r.name+'='+r.guess).join('|'):'')+(state.ranks?':'+state.ranks.map(r=>r.name+'='+r.rank).join('|'):'');
 if(sig===last)return;last=sig;lastState=state;
 stageRoot.dataset.closestPhase=state.phase;
 if(state.phase!==lastPhase){lastPhase=state.phase;stage.setCamera(CAM[state.phase]||CAM.home,reduce?0:.65);if(!reduce)movePanels();}
 clear();
 const ranking=state.phase==='scores'||state.phase==='final',lobby=state.phase==='lobby';if(!lobby)stageRoot.classList.remove('closest-lobby-actors');world.visible=!ranking&&!lobby;rankWorld.visible=ranking;lobbyWorld.visible=lobby;showHost(state.phase);
 if(lobby){showLobbyActors(state);}
 else if(ranking){layoutRanks(state);}
 else if(state.phase==='reveal'&&state.result){layoutResult(state);}
 else if(state.phase==='answer'||state.phase==='read'){
   const n=Math.min(10,state.total||0);
   for(let i=0;i<n;i++){const ready=i<state.submitted;const g=marker((i-(n-1)/2)*.82,-.12,ready?COLORS[i%COLORS.length]:'#7a6677',i,.85);g.position.y=.61;}
 }
 stage.invalidate();
}
function update(){frameQueued=false;if(!disposed&&stage?.available){renderState(readClosestPublic());projectLobbyNames();syncPanels();}}
function schedule(){if(!frameQueued){frameQueued=true;requestAnimationFrame(update);}}
function fallback(){if(disposed)return;disposed=true;observer?.disconnect();window.removeEventListener('resize',schedule);if(stopMotion)stopMotion();if(panelMotion)panelMotion();if(actorMotion)actorMotion();hostAvatar?.dispose();for(const a of actorPool.values())a.dispose();actorPool.clear();stageRoot?.classList.remove('closest-webgl','closest-lobby-actors');stageRoot?.removeAttribute('data-closest-phase');stageRoot?.setAttribute('data-renderer','2d');try{stage?.dispose();}catch(e){}mount?.remove();}
if(!forceFlat&&stageRoot){
 try{
   mount=document.createElement('div');mount.className='closest-3d-world';mount.setAttribute('aria-hidden','true');stageRoot.prepend(mount);
   stage=createStage({mount,camera:CAM.home,background:0x291d31,quality:params.get('render')==='low'||params.get('quality')==='low'?'low':{shadows:true,pixelRatio:1}});
   if(!stage?.available){fallback();}
   else {
    build();labelLayer=document.createElement('div');labelLayer.className='closest-3d-labels';mount.append(labelLayer);stageRoot.classList.add('closest-webgl');stageRoot.setAttribute('data-renderer','3d');
    mount.addEventListener('rubox3dfallback',fallback,{once:true});
    observer=new MutationObserver(schedule);observer.observe(stageRoot,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden']});
    window.addEventListener('pagehide',fallback,{once:true});window.addEventListener('resize',schedule);loadActorKit();schedule();
   }
 }catch(e){fallback();}
}else if(stageRoot)stageRoot.dataset.renderer='2d';
window.__closest3D=()=>({available:!!(stage?.available&&!disposed&&!forceFlat),phase:lastState?.phase,eventKey:lastState?.key,markers:markers.length,publicAnswers:lastState?.result?.markers.length||0,groups:[...groups],rankProps:rankProps.length,avatarLoaded:[hostAvatar,...actorPool.values()].filter(a=>a?.loaded).length,avatarVisible:[hostAvatar,...actorPool.values()].filter(a=>a?.loaded&&a.group.visible&&a.group.parent!==avatarParking).length,uiMeshes:panels.filter(p=>p.g.visible).length,rankStage:!!rankWorld?.visible,answerVisible:!!lastState?.result,renderer:stageRoot?.dataset.renderer,frame:stage?.renderer?.info?.render?.frame||0,calls:stage?.renderer?.info?.render?.calls||0,triangles:stage?.renderer?.info?.render?.triangles||0,geometries:stage?.renderer?.info?.memory?.geometries||0,canvas:[stage?.canvas?.width||0,stage?.canvas?.height||0]});
