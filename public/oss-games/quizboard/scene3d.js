/* RuBox Quizboard broadcast world: all main gameplay objects have deliberate
   world-space positions. Native TV remains authoritative; this view reads only
   its rendered public labels and forwards actions to the original controls.
   No geometry is derived from DOM bounds. No bank, answer map or engine read. */
import {THREE,createStage} from '/oss-3d/stage.js';
import {GLTFLoader} from '/oss-3d/vendor/loaders/GLTFLoader.js';
import {createAvatar} from '/oss-3d/avatars.js';
const host=document.querySelector('.tv-stage'),renderMode=new URLSearchParams(location.search).get('render');
if(host&&renderMode!=='2d')install(host);
function install(host){
  const mount=document.createElement('div'),ui=document.createElement('div');
  mount.className='sv-world';mount.setAttribute('aria-hidden','true');ui.className='sv-world-ui';host.prepend(mount,ui);
  const views={
    menu:{position:[2.2,6.8,20.2],target:[0,4.2,-1],orthoHeight:11.8},
    lobby:{position:[2.4,6.6,20],target:[0,4.2,-.8],orthoHeight:11.8},
    board:{position:[1.1,6.15,21],target:[0,4.45,-1],orthoHeight:11.1},
    question:{position:[-2.5,6.0,19.5],target:[0,4.3,-1],orthoHeight:10.85},
    answer:{position:[2.6,5.9,19.4],target:[0,4.27,-.8],orthoHeight:10.85},
    special:{position:[-2.7,6.7,20.3],target:[0,4.4,-.8],orthoHeight:11.2},
    final:{position:[1.8,6.3,20],target:[0,4.4,-.8],orthoHeight:11.15},
    result:{position:[-2.6,7.3,20.4],target:[0,3.8,0],orthoHeight:10.9}
  };
  let stage;
  try {stage=createStage({mount,camera:views.menu,background:0x07121e,quality:renderMode==='low'?'low':{pixelRatio:1,shadows:true}});}
  catch(e){mount.remove();ui.remove();return;}
  if(!stage?.available){stage?.dispose();mount.remove();ui.remove();return;}
  const camera=stage.camera,scene=stage.scene;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const boxGeo=new THREE.BoxGeometry(1,1,1);
  const diskGeo=new THREE.CylinderGeometry(1,1,1,40);
  const mat=(color,metalness=0,roughness=.65,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity});
  const navy=mat(0x10263e,.16,.58,0x0b1c2f,.25),dark=mat(0x0a1525,.18,.72),blue=mat(0x165278,.18,.48,0x0d334b,.34);
  const gold=mat(0xc8a05b,.52,.37,0x805926,.15),goldBright=mat(0xe4c077,.33,.32,0xad7e39,.32),silver=mat(0x49627a,.44,.47);
  const muted=mat(0x0c1b2b,.14,.67),cream=mat(0xf0dfbb,.05,.57,0x76603b,.28),wood=mat(0x4e2f21,.04,.65),lamp=mat(0xf4da9c,.08,.42,0xffcb71,1.35);
  const materialCache=new Map();
  function color(s){if(!/^#[a-f\d]{3,8}$/i.test(s||''))return gold;if(!materialCache.has(s))materialCache.set(s,mat(s,.12,.58,s,.10));return materialCache.get(s);}
  const permanent=new THREE.Group(),world=new THREE.Group(),actorsLayer=new THREE.Group(),decorations=new THREE.Group();scene.add(permanent,world,actorsLayer,decorations);
  function mesh(parent,geo,w,h,d,m,x,y,z,rot=0){const ob=new THREE.Mesh(geo,m);ob.position.set(x,y,z);ob.scale.set(w,h,d);ob.rotation.y=rot;ob.castShadow=true;ob.receiveShadow=true;parent.add(ob);return ob;}
  const block=(p,w,h,d,m,x,y,z,rot=0)=>mesh(p,boxGeo,w,h,d,m,x,y,z,rot);
  const disk=(p,r,h,m,x,y,z)=>mesh(p,diskGeo,r,h,r,m,x,y,z);
  // Fixed three-dimensional show venue. The physical floor and distant wall
  // remain in the camera world when the board is moved/changed.
  block(permanent,32,.28,24,dark,0,-.8,-2);
  disk(permanent,9.5,.18,navy,0,-.5,0);
  disk(permanent,8.9,.13,silver,0,-.36,0);
  disk(permanent,8.7,.11,dark,0,-.23,0);
  block(permanent,27,15,.5,navy,0,6,-5.7);
  for(const x of [-10.3,-8.8,8.8,10.3]){
    block(permanent,.5,12,1.2,dark,x,5,-4.7);
    block(permanent,.12,11.8,.12,gold,x,5,-4.02);
    block(permanent,.9,.30,1.7,silver,x,-.01,-4.7);
  }
  block(permanent,21,.36,1.3,silver,0,9.45,-4.3);
  block(permanent,20.6,.07,.07,lamp,0,9.23,-3.61);
  for(const x of [-7,-3.5,0,3.5,7]){
    block(permanent,.90,.38,.9,dark,x,9.1,-3.35);
    if(x===-7||x===7){const spot=new THREE.SpotLight(x<0?0x80b9ff:0xffce88,6,24,.40,.65,1);spot.position.set(x,8.9,-2.8);spot.target.position.set(x*.65,4,-.5);scene.add(spot,spot.target);}
  }
  stage.lights.fill.color.set(0xa6c8ff);
  const loader=new GLTFLoader(),propsMap=new Map();
  let active=true,phase='',revision='',root=null,labels=[],actorCache=new Map(),seq=0,pending=0,rafStop=null,turnAt=0,lastMotion=null,worldBatches=[];
  const animObjects=[],transientMaterials=[],transientGeometries=[];
  function objectProp(id,pos,size,rotation=0){
    const stamp=seq,g=new THREE.Group();g.position.set(...pos);g.rotation.y=rotation;decorations.add(g);
    if(!propsMap.has(id))propsMap.set(id,loader.loadAsync('/oss-3d/assets/props/'+id+'.glb').then(g=>g.scene).catch(()=>null));
    propsMap.get(id).then(source=>{if(!source||!active||seq!==stamp)return;const model=source.clone(true);model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),s=bounds.getSize(new THREE.Vector3()),c=bounds.getCenter(new THREE.Vector3());const f=size/Math.max(...s.toArray());model.scale.multiplyScalar(f);model.position.set(-c.x*f,-bounds.min.y*f,-c.z*f);model.traverse(x=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true;}});g.add(model);stage.invalidate();});
  }
  function cleanText(el){return el?.textContent?.replace(/\s+/g,' ').trim()||'';}
  function txt(s,scope=root){return cleanText(scope?.querySelector(s));}
  function nodes(s,scope=root){return Array.from(scope?.querySelectorAll(s)||[]);}
  const source=(id)=>nodes('[data-id]').find(e=>e.getAttribute('data-id')===id);
  function actionInfo(e){
    const note=e.querySelector('.tv-btn-note'),label=Array.from(e.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
    return{type:'action',id:e.getAttribute('data-id'),text:note&&label?label+' · '+cleanText(note):cleanText(e),focus:e.classList.contains('is-focus'),dim:e.classList.contains('is-dim')};
  }
  function playerInfo(e,i,kind='score'){
    const id=e.getAttribute('data-player-id')||e.getAttribute('data-id')?.replace(/^pl-/,'')||'seat-'+i;
    const c=e.style.getPropertyValue('--c').trim();
    const nm=txt(kind==='pod'?'.sv-pod-name':kind==='rank'?'.sv-stand-name':kind==='lobby'?'.sv-pchip-name':'.sv-plate-name',e);
    const score=txt(kind==='pod'?'.sv-pod-score':kind==='rank'?'.sv-stand-score':'.sv-plate-score',e);
    let pose=e.classList.contains('is-got')?'celebrate':e.classList.contains('is-missed')?'wrong':e.classList.contains('is-picker')||e.classList.contains('is-answering')?'active':kind==='lobby'?'ready':'idle';
    return{id,nm,c,score,pose,tag:txt('.sv-plate-tag',e)||txt('.sv-pchip-role',e),rank:txt('.sv-pod-block',e)||txt('.sv-stand-place',e)};
  }
  function publicState(){
    if(!root)return {phase:'menu'};
    let s={phase:'menu',title:txt('.tv-title'),subtitle:txt('.tv-title-sub'),winter:host.classList.contains('is-ny')};
    if(root.classList.contains('sv-home')){
      s.phase='menu';s.lead=txt('.sv-hero-lead');s.actions=nodes('.sv-home [data-id],.sv-home-links [data-id]').filter(e=>e.getAttribute('data-id')!=='lang').map(actionInfo);
      return s;
    }
    if(root.classList.contains('sv-lobby')){
      s.phase='lobby';s.code=txt('.sv-qr-code');s.url=txt('.sv-qr-url');s.count=txt('.sv-lobby-head .tv-h2');s.players=nodes('.sv-pchip').map((e,i)=>playerInfo(e,i,'lobby'));s.actions=nodes('.sv-opts [data-id]').map(actionInfo);return s;
    }
    if(root.classList.contains('sv-result')){
      s.phase='result';s.players=nodes('.sv-pod').map((e,i)=>playerInfo(e,i,'pod'));s.rest=nodes('.sv-res-list .sv-stand').map((e,i)=>playerInfo(e,i,'rank'));s.winner=txt('.sv-res-title');s.record=txt('.sv-res-record');s.actions=nodes('.sv-res-btns [data-id]').map(actionInfo);s.stats=nodes('.sv-res-side .tv-stat').map(cleanText);return s;
    }
    if(!root.classList.contains('sv-game'))return {phase:'native'};
    s.players=nodes('.sv-plate').map((e,i)=>playerInfo(e,i));
    if(root.querySelector('.sv-board')){
      s.phase='board';s.rows=nodes('.sv-row').map(r=>({name:txt('.sv-theme',r),cells:nodes('.sv-cell',r).map(e=>({...actionInfo(e),done:e.classList.contains('is-done'),none:e.classList.contains('is-none')}))}));s.status=txt('.sv-board-who');return s;
    }
    if(root.querySelector('.sv-break')){
      s.phase='break';s.text=txt('.sv-break-title');s.note=txt('.sv-break-note');s.rest=nodes('.sv-break .sv-stand').map((e,i)=>playerInfo(e,i,'rank'));s.actions=nodes('.sv-break [data-id]').map(actionInfo);return s;
    }
    let panel=root.querySelector('.sv-q');
    if(!panel)return {phase:'native'};
    s.theme=txt('.sv-q-theme',panel);s.price=txt('.sv-q-price',panel);s.kind=txt('.sv-q-kind',panel);
    s.text=txt('.sv-q-text',panel);s.status=txt('.sv-q-status',panel)||txt('.sv-special-text',panel)||txt('.sv-q-note',panel);
    s.note=txt('.sv-answering-name',panel)+' '+txt('.sv-answering-text',panel);
    s.answer=txt('.sv-answer-text',panel);s.answerNote=txt('.sv-answer-alt',panel)||txt('.sv-answer-c',panel);
    s.peek=txt('.sv-peek-text',panel); // only rendered after host explicitly reveals it
    s.actions=nodes('[data-id]',panel).map(actionInfo);
    s.finalThemes=nodes('.sv-ftheme',panel).map(e=>({...actionInfo(e),gone:e.classList.contains('is-gone')}));
    s.finalStatus=nodes('.sv-fst',panel).map(cleanText);
    s.judge=txt('.sv-fcard',panel);
    s.bids=nodes('.sv-bid',panel).map(e=>({name:txt('.sv-bid-name',e),score:txt('.sv-bid-score',e),state:txt('.sv-bid-state',e)}));
    s.specialTitle=txt('.sv-special-title',panel);
    s.phase=panel.classList.contains('sv-final')?'final':panel.classList.contains('sv-q--shown')?'answer':s.specialTitle?'special':'question';return s;
  }
  function addLabel(text,point,w,h,style='',opts={}){
    if(!text&&!opts.live&&!opts.html)return null;
    const e=document.createElement(opts.id?'button':'div');
    e.className='sv-world-label '+style+(opts.id?' sv-world-action':'')+(opts.focus?' is-current':'');
    if(opts.id){e.type='button';e.dataset.worldAction=opts.id;e.disabled=!!opts.dim;e.addEventListener('click',ev=>{ev.stopPropagation();const current=source(opts.id);if(current&&!current.classList.contains('is-dim'))current.click();});}
    if(opts.html){e.append(opts.html.cloneNode(true));}else e.textContent=text||'';
    ui.append(e);
    const rec={e,point:new THREE.Vector3(...point),w,h,opts};labels.push(rec);return rec;
  }
  function project(){
    camera.updateMatrixWorld(true);
    function p(v){const q=v.clone().project(camera);return[(q.x*.5+.5)*1920,(-q.y*.5+.5)*1080];}
    for(const l of labels){const [x,y]=p(l.point),[a]=p(l.point.clone().add(new THREE.Vector3(l.w*.5,0,0))),[b]=p(l.point.clone().add(new THREE.Vector3(-l.w*.5,0,0)));const width=Math.abs(a-b);const top=p(l.point.clone().add(new THREE.Vector3(0,l.h*.5,0)))[1],bottom=p(l.point.clone().add(new THREE.Vector3(0,-l.h*.5,0)))[1];
      l.e.style.left=x+'px';l.e.style.top=y+'px';l.e.style.width=Math.max(2,width)+'px';l.e.style.height=Math.max(2,Math.abs(top-bottom))+'px';
      if(l.opts.live)l.e.textContent=l.opts.live();
    }
  }
  // Bevels are real solids, built in explicit coordinates. Front faces vary
  // by phase/role; generated player geometry does not determine the layout.
  function slab(w,h,d,face,edge,x,y,z){
    block(world,w,h,d,dark,x,y,z);
    block(world,w-.034,h-.034,.075,edge,x,y,z+d*.50);
    block(world,w-.13,h-.12,.06,face,x,y,z+d*.50+.066);
  }
  function fixedStageTitle(s){
    addLabel('СВОЯ ИГРА',[-6.3,8.95,-.5],5.4,.58,'sv-world-title');
    if(s.subtitle)addLabel(s.subtitle,[4.9,8.95,-.5],6.1,.55,'sv-world-kicker');
  }
  function actionRow(actions,y,z,options={}){
    const a=actions.filter(x=>x.id&&!x.dim),n=a.length;if(!n)return;
    const rows=Math.ceil(n/(options.cols||4)),cols=Math.min(n,options.cols||4);
    const total=options.width||12.8,gap=.17,cw=(total-(cols-1)*gap)/cols;
    for(let i=0;i<n;i++){const row=Math.floor(i/cols),col=i%cols,count=Math.min(cols,n-row*cols),x=(col-(count-1)/2)*(cw+gap)+(options.x||0),yy=y-row*.70;slab(cw,.58,.22,a[i].focus?gold:navy,a[i].focus?goldBright:silver,x,yy,z);addLabel(a[i].text,[x,yy,z+.20],cw-.10,.54,'sv-world-control'+(a[i].focus?' sv-world-goldtext':''),a[i]);}
  }
  function ensureActor(p,idx,x,y,z,scale,pose){
    let a=actorCache.get(p.id);
    if(!a){a=createAvatar({id:p.id,seat:idx,color:p.c,scale});actorCache.set(p.id,a);actorsLayer.add(a.group);a.ready.then(()=>{if(active){stage.invalidate();motion(.25);}});}
    a.group.visible=true;a.group.scale.setScalar(scale);a.group.position.set(x,y,z);a.group.rotation.y=0;a.setPose(pose||p.pose||'idle');a.group.userData.used=true;return a;
  }
  function scoreSeats(players){
    if(!players?.length)return;
    const n=players.length,step=Math.min(3.0,16.9/n),scale=n>6?.44:.62;
    players.forEach((p,i)=>{
      const x=(i-(n-1)/2)*step,z=2.60;
      const w=step-.18,activeRole=['active','celebrate'].includes(p.pose);
      disk(world,.74,.15,activeRole?gold:silver,x,.12,z-.43);
      ensureActor(p,i,x,.22,z-.38,scale,p.pose);
      slab(w,.76,.53,navy,activeRole?goldBright:color(p.c),x,.45,z+.45);
      addLabel(p.nm,[x,.61,z+.82],w-.12,.33,'sv-world-player-name');
      addLabel(p.score,[x-(p.tag?w*.24:0),.26,z+.83],p.tag?w*.49:w-.12,.40,'sv-world-score');
      if(p.tag)addLabel(p.tag,[x+w*.21,.28,z+.83],w*.48,.30,'sv-world-tag');
    });
  }
  function buildBoard(s){
    fixedStageTitle(s);
    // 6 x 5 native board is a raised mechanical scoreboard, independent of
    // viewport rectangles. Five themed columns remain horizontally readable.
    const n=s.rows.length,cols=Math.max(...s.rows.map(r=>r.cells.length)),W=16.7,themeW=4.4,gap=.11,w=(W-themeW-gap*cols)/cols,H=5.75,h=(H-(n-1)*gap)/n,y0=7.95;
    block(world,W+.34,H+.34,.52,gold,0,y0-H/2,-1.62);block(world,W+.22,H+.21,.58,dark,0,y0-H/2,-1.58);
    for(let r=0;r<n;r++){
      let row=s.rows[r],y=y0-h/2-r*(h+gap),x=-W/2+themeW/2;
      slab(themeW,h,.24,navy,silver,x,y,-1.14);
      addLabel(row.name,[x,y,-.92],themeW-.22,h-.08,'sv-world-theme');
      row.cells.forEach((cell,j)=>{if(cell.none)return;const xx=-W/2+themeW+gap+w/2+j*(w+gap);const face=cell.done?muted:cell.focus?goldBright:blue,edge=cell.done?dark:cell.focus?gold:silver;slab(w,h,.24,face,edge,xx,y,-1.13);if(!cell.done)addLabel(cell.text,[xx,y,-.90],w-.1,h-.07,'sv-world-price'+(cell.focus?' sv-world-goldtext':''),cell);});
    }
    if(s.status)addLabel(s.status,[0,1.98,-.75],15.7,.32,'sv-world-status');
    scoreSeats(s.players);
  }
  function questionBody(s){
    fixedStageTitle(s);scoreSeats(s.players);
    const z=-1.24,monitor=new THREE.Group();monitor.position.set(0,5.08,z);world.add(monitor);
    // The question is on a large freestanding physical monitor and the answer
    // plaque moves out from its face, rather than a dashboard/card layout.
    block(monitor,14.8,6.07,.62,gold,0,0,-.22);
    block(monitor,14.60,5.88,.65,dark,0,0,-.17);
    block(monitor,14.38,5.67,.16,navy,0,0,.26);
    if(s.phase==='question')animObjects.push({o:monitor,axis:'y',from:-.12,to:0});
    for(const x of [-6.65,6.65])block(world,.37,1.52,1.37,silver,x,1.43,z);
    const front=z+.42;
    addLabel(s.theme||s.kind,[-4.7,7.52,front],4.6,.46,'sv-world-kicker left');
    if(s.price)addLabel(s.price,[5.8,7.52,front],2.2,.60,'sv-world-price');
    if(s.kind&&s.theme)addLabel(s.kind,[0,7.53,front],4.8,.38,'sv-world-tag');
    if(s.specialTitle){
      addLabel(s.specialTitle,[-3.4,6.65,front],6.9,.62,'sv-world-head');
      addLabel(s.status,[-3.3,5.42,front],7.1,1.70,'sv-world-question sv-world-compact-text');
      const x=3.65,y=4.65;
      if(s.specialTitle.includes('Аукцион')){
        // Crafted lathed gavel and striker (interactive auction prop).
        const g=new THREE.Group();g.position.set(x,y,front+.10);g.rotation.z=-.42;world.add(g);
        const prof=[new THREE.Vector2(.29,-.45),new THREE.Vector2(.38,-.37),new THREE.Vector2(.38,-.22),new THREE.Vector2(.29,-.13),new THREE.Vector2(.28,.13),new THREE.Vector2(.38,.22),new THREE.Vector2(.38,.37),new THREE.Vector2(.29,.45)];
        const lathe=new THREE.LatheGeometry(prof,18);transientGeometries.push(lathe);lathe.rotateZ(Math.PI/2);mesh(g,lathe,1.7,1.7,1.7,wood,0,.39,0);
        const handleGeo=new THREE.CylinderGeometry(.13,.15,1.67,18);transientGeometries.push(handleGeo);const handle=new THREE.Mesh(handleGeo,wood);handle.position.y=-.63;handle.rotation.z=-.04;g.add(handle);
        disk(world,.79,.18,gold,x,3.24,front+.05);animObjects.push({o:g,axis:'z',from:.15,to:-.42});
      }else{
        const g=new THREE.Group();g.position.set(x,y-.8,front+.1);world.add(g);
        const geo=new THREE.LatheGeometry([new THREE.Vector2(0,0),new THREE.Vector2(.75,.11),new THREE.Vector2(.85,.55),new THREE.Vector2(.60,1.04),new THREE.Vector2(.28,1.39),new THREE.Vector2(.33,1.65),new THREE.Vector2(.1,1.78)],28);
        transientGeometries.push(geo);const cloth=mat(0x7d5236,.02,.92);transientMaterials.push(cloth);mesh(g,geo,1,1,1,cloth,0,0,0);disk(g,.35,.08,gold,0,1.42,0);
        addLabel('?', [x,y-.15,front+1],1.3,.80,'sv-world-price');animObjects.push({o:g,axis:'y',from:-.35,to:.15});
      }
      if(s.bids.length){let yb=4.48;for(let i=0;i<Math.min(6,s.bids.length);i++){const b=s.bids[i];addLabel(b.name+' · '+b.score+(b.state?' · '+b.state:''),[-3.25,yb-i*.27,front],7,.26,'sv-world-bid');}}
      actionRow(s.actions,2.77,front+.15,{cols:4,width:13.6});
      return;
    }
    if(s.finalThemes.length){
      addLabel('Выберите тему финала',[0,6.58,front],12,.7,'sv-world-head');const a=s.finalThemes,cols=Math.min(3,a.length),cw=4.2;
      a.forEach((t,i)=>{const x=(i%cols-(cols-1)/2)*4.5,y=5.45-Math.floor(i/cols)*.96;slab(cw,.87,.16,t.gone?dark:blue,t.focus?goldBright:silver,x,y,front+.21);addLabel(t.text,[x,y,front+.35],cw-.15,.76,'sv-world-theme',t);});addLabel(s.status,[0,3.10,front],12.6,.40,'sv-world-status');return;
    }
    const reveal=!!s.answer;
    const q=s.text||s.status;
    const qstyle=q.length>180?'sv-world-question sv-world-compact-text':'sv-world-question';
    addLabel(q,[0,reveal?6.25:5.48,front],13.0,reveal?1.39:2.4,qstyle);
    if(reveal){
      const plaque=new THREE.Group();plaque.position.set(0,4.42,front+.17);world.add(plaque);
      block(plaque,10.3,1.73,.27,gold,0,0,0);block(plaque,10.04,1.47,.10,cream,0,0,.19);
      addLabel('ПРАВИЛЬНЫЙ ОТВЕТ',[0,4.93,front+.53],9.8,.34,'sv-world-answer-kicker');
      addLabel(s.answer,[0,4.42,front+.53],9.78,.65,'sv-world-answer');
      if(s.answerNote)addLabel(s.answerNote,[0,3.88,front+.53],9.7,.34,'sv-world-answer-note');
      animObjects.push({o:plaque,axis:'y',from:-.15,to:0});
    }
    if(s.peek&&!reveal)addLabel('Ответ: '+s.peek,[0,3.95,front],11,.40,'sv-world-status');
    if(s.judge)addLabel(s.judge,[0,3.31,front],12.4,.41,'sv-world-status');
    if(s.finalStatus.length&&!reveal)addLabel(s.finalStatus.join('   ·   '),[0,4.01,front],12.6,.45,'sv-world-status');
    if(s.note.trim()&&!reveal)addLabel(s.note,[0,3.72,front],12.9,.42,'sv-world-status');
    const status=s.status!==q?s.status:'';
    if(status)addLabel(status,[0,3.31,front],12.9,.49,'sv-world-status');
    addLabel('',[-6.15,2.66,front+.16],1.0,.48,'sv-world-clock',{live:()=>txt('.sv-clock-num')});
    actionRow(s.actions,2.69,front+.15,{cols:4,width:11.8,x:.66});
  }
  function menu(s){
    if(s.phase==='native')return;
    // 3D studio entry: actual freestanding marquee, not original tiled menu.
    const z=-.9;
    slab(13.4,6.8,.34,navy,gold,0,5.20,z);
    addLabel('СВОЯ ИГРА',[0,7.46,z+.28],12.6,1.05,'sv-world-logo');
    addLabel('Темы. Ставки. Быстрые ответы.',[0,6.42,z+.28],12,.63,'sv-world-subtitle');
    const main=s.actions?.filter(e=>['phones','ny','resume'].includes(e.id))||[];
    main.forEach((a,i)=>{let y=5.15-i*.97;slab(8.7,.76,.25,a.focus?gold:blue,a.focus?goldBright:silver,0,y,z+.25);const label=a.id==='phones'?'Играть с телефонами':a.id==='ny'?'Новогодняя игра':'Продолжить игру';addLabel(label,[0,y,z+.49],8.3,.70,'sv-world-mainbutton'+(a.focus?' sv-world-goldtext':''),a);});
    let extras=s.actions?.filter(e=>['how','prefs','collection'].includes(e.id))||[];actionRow(extras,2.42,z+.34,{cols:3,width:11.2});
    objectProp('floor-lamp',[-7.5,-.05,1.2],2.28,.25);disk(world,.78,.62,silver,7.45,.24,1.2);objectProp('table-lamp',[7.45,.55,1.2],1.2,-.25);
  }
  function lobby(s){
    const z=-.7;
    fixedStageTitle(s);
    slab(5.1,6.3,.54,navy,gold,-5.4,4.8,z);
    addLabel('ПОДКЛЮЧАЙТЕСЬ',[-5.4,7.27,z+.42],4.8,.53,'sv-world-head');
    const qr=root.querySelector('.sv-qr-img svg');
    if(qr)addLabel('',[-5.4,5.51,z+.45],3.54,3.54,'sv-world-qr',{html:qr});
    addLabel('КОД КОМНАТЫ',[-5.4,3.47,z+.45],4.6,.38,'sv-world-kicker');
    addLabel(s.code,[-5.4,2.71,z+.45],4.5,.92,'sv-world-code');
    addLabel(s.url,[-5.4,1.84,z+.48],4.6,.44,'sv-world-caption');
    slab(10.3,6.3,.36,dark,silver,2.66,4.8,z);
    addLabel(s.count+' · каждый за себя',[2.66,7.33,z+.3],9.9,.58,'sv-world-head');
    const ps=s.players||[],cols=ps.length<=5?5:4;
    ps.forEach((p,i)=>{let row=Math.floor(i/cols),col=i%cols,count=Math.min(cols,ps.length-row*cols),x=2.65+(col-(count-1)/2)*(cols===5?1.90:2.22),y=5.08-row*1.62;ensureActor(p,i,x,y,z+.55,.64,'ready');disk(world,.59,.12,color(p.c),x,y-.05,z+.55);addLabel(p.nm,[x,y-.22,z+1.23],cols===5?1.90:2.10,.33,'sv-world-player-name',{id:'pl-'+p.id});});
    if(!ps.length)addLabel('Ожидаем игроков',[2.65,5.28,z+.37],8.4,.66,'sv-world-subtitle');
    const controls=s.actions||[],opts=controls.filter(a=>a.id!=='start');
    actionRow(opts,2.38,z+.31,{cols:2,width:9.6,x:2.65});
    const start=controls.find(a=>a.id==='start');
    if(start){slab(9.7,.59,.2,start.focus?gold:blue,gold,2.65,.76,z+.30);addLabel('Начать игру',[2.65,.76,z+.50],9.3,.55,'sv-world-control'+(start.focus?' sv-world-goldtext':''),start);}
    if(s.winter){objectProp('holiday-tree',[8.9,-.08,-1.9],2.2);objectProp('gift-cube',[8.0,-.1,-.8],.68);}
  }
  function results(s){
    fixedStageTitle(s);
    if(s.phase==='break'){
      addLabel(s.text,[0,7.45,-.48],16,1.0,'sv-world-logo');
      const ps=s.rest||[],n=ps.length,step=Math.min(2.64,16.8/Math.max(1,n));
      ps.forEach((p,i)=>{const x=(i-(n-1)/2)*step,hh=1.5-i*.06;slab(step-.15,hh,.75,navy,color(p.c),x,hh/2+.15,1.2);ensureActor(p,i,x,hh+.20,1.05,.60,'idle');addLabel(p.nm,[x,hh*.64+.15,1.70],step-.2,.43,'sv-world-player-name');addLabel(p.score,[x,hh*.30+.15,1.70],step-.2,.51,'sv-world-score');});
      addLabel(s.note,[0,5.95,-.40],15.5,.65,'sv-world-status');actionRow(s.actions,.42,2.4,{cols:2,width:7.8});return;
    }
    addLabel('ПОБЕДИТЕЛЬ',[0,8.04,-.48],12.5,.42,'sv-world-kicker');addLabel(s.winner,[0,7.19,-.45],14.8,.92,'sv-world-logo');
    if(s.record)addLabel(s.record,[0,6.47,-.45],13.8,.48,'sv-world-subtitle');
    const ps=s.players||[],xmap=[-4.9,0,4.9],hmap=[2.18,3.07,1.58];
    ps.forEach((p,i)=>{const x=xmap[i],h=hmap[i];disk(world,1.58,h,color(p.c),x,h/2-.09,.4);disk(world,1.62,.12,gold,x,h+.02,.4);ensureActor(p,i,x,h+.10,.35,.95,i===1?'celebrate':'ready');addLabel(p.rank,[x,h*.55,.4+1.59],1.9,.96,'sv-world-price');addLabel(p.nm,[x,h*.32,.4+1.61],2.96,.43,'sv-world-player-name');addLabel(p.score,[x,.28,.4+1.62],2.8,.44,'sv-world-score');});
    if(s.rest?.length)addLabel(s.rest.map(p=>p.rank+'. '+p.nm+' · '+p.score).join('     '),[0,1.13,3.0],16.2,.42,'sv-world-status');
    actionRow(s.actions,.13,3.1,{cols:2,width:8.6});if(s.winter){objectProp('holiday-tree',[-8.3,-.08,-1.8],2.3);objectProp('gift-round',[8.2,-.08,1.8],.7);}
  }
  function batchWorld(){
    // Static box components share geometry/material; base & phase objects
    // should stay low draw-call even when 30 cells are visible.
    const groups=new Map();
    for(const o of [...world.children])if(o.isMesh&&(o.geometry===boxGeo||o.geometry===diskGeo)){
      const key=o.geometry.id+':'+o.material.id;let b=groups.get(key);if(!b){b={geo:o.geometry,mat:o.material,matrices:[]};groups.set(key,b);}o.updateMatrix();b.matrices.push(o.matrix.clone());world.remove(o);
    }
    for(const b of groups.values()){const ins=new THREE.InstancedMesh(b.geo,b.mat,b.matrices.length);b.matrices.forEach((m,i)=>ins.setMatrixAt(i,m));ins.castShadow=true;ins.receiveShadow=true;ins.frustumCulled=false;world.add(ins);worldBatches.push(ins);}
  }
  function motion(seconds=.66){
    rafStop?.();if(renderMode==='low')seconds=Math.min(seconds,.40);let start=performance.now(),frames=0;
    rafStop=stage.onFrame((dt)=>{frames++;let now=performance.now(),t=reduced?1:Math.min(1,(now-start)/(seconds*1000));const ease=1-(1-t)**3;
      for(const a of animObjects)a.o.rotation[a.axis]=a.from+(a.to-a.from)*ease;
      let moving=false;for(const a of actorCache.values())if(a.group.visible)moving=a.update(dt)||moving;
      project();
      if(t>=1&&(!moving||now-start>(renderMode==='low'?550:1600))){lastMotion={frames,seconds:(now-start)/1000};rafStop?.();rafStop=null;}
    });
  }
  function rebuild(s){
    seq++;for(const g of transientGeometries.splice(0))g.dispose();for(const m of transientMaterials.splice(0))m.dispose();for(const b of worldBatches)b.dispose();worldBatches=[];world.clear();decorations.clear();ui.replaceChildren();labels=[];animObjects.length=0;
    for(const a of actorCache.values()){a.group.userData.used=false;a.group.visible=false;}
    if(s.phase==='board')buildBoard(s);
    else if(s.phase==='question'||s.phase==='answer'||s.phase==='special'||s.phase==='final')questionBody(s);
    else if(s.phase==='break'||s.phase==='result')results(s);
    else if(s.phase==='lobby')lobby(s);
    else if(s.phase==='menu')menu(s);
    batchWorld();
    project();stage.invalidate();
  }
  function update(){
    if(!active)return;
    root=host.querySelector('.tv-screen:not([hidden])');
    if(!root)return;
    const s=publicState(),key=JSON.stringify(s);
    if(s.phase==='native'){host.classList.remove('sv-world-active');mount.hidden=true;ui.hidden=true;phase='native';revision='';rafStop?.();rafStop=null;return;}
    mount.hidden=false;ui.hidden=false;host.classList.add('sv-world-active');
    if(s.phase!==phase){phase=s.phase;const view=views[s.phase==='break'?'result':s.phase]||views.menu;stage.setCamera(view,reduced?0:.58);
      stage.lights.key.color.set(s.phase==='answer'||s.phase==='result'?0xffd69a:0xe9efff);stage.lights.rim.intensity=s.phase==='answer'?1.35:.65;
      revision='';turnAt=performance.now();
    }
    if(key!==revision){revision=key;rebuild(s);motion(.68);}else project();
  }
  function schedule(){if(!active||pending)return;pending=requestAnimationFrame(()=>{pending=0;update();});}
  const obs=new MutationObserver(records=>{if(records.some(r=>r.target!==mount&&!mount.contains(r.target)&&r.target!==ui&&!ui.contains(r.target)&&r.target!==host))schedule();});
  obs.observe(host,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','hidden']});
  addEventListener('resize',schedule);document.fonts?.ready.then(schedule);
  function cleanup(){if(!active)return;active=false;host.classList.remove('sv-world-active');obs.disconnect();rafStop?.();cancelAnimationFrame(pending);removeEventListener('resize',schedule);for(const a of actorCache.values())a.dispose();for(const b of worldBatches)b.dispose();stage.dispose();mount.remove();ui.remove();}
  mount.addEventListener('rubox3dfallback',cleanup,{once:true});addEventListener('pagehide',cleanup,{once:true});
  window.__ruboxQuizboard3d=()=>({available:active,phase,labels:labels.length,worldMeshes:world.children.length,actors:[...actorCache.values()].filter(a=>a.group.visible).length,loaded:[...actorCache.values()].filter(a=>a.group.visible&&a.loaded).length,camera:camera.position.toArray(),calls:stage.renderer?.info.render.calls,triangles:stage.renderer?.info.render.triangles,lastMotion,layout:'world-anchors'});
  schedule();
}
