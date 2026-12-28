import * as THREE from "three";
import {hostKey,read,socket,el,save} from "/party/net.js";
export const COLORS = [0xff5a5f, 0x3fa7ff, 0xffc93c, 0x5ad17a, 0xb57bff, 0xff8f3c, 0x3ce0d0, 0xff6fb5];
export const colorOf = (id) => COLORS[(id - 1) % COLORS.length];
export const TEAM_COLORS = [0xff5a5f, 0x3fa7ff];

export function createStage({ background = 0x10141f, fog = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1, Math.sqrt(1000000 / Math.max(1, innerWidth * innerHeight))));
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  if (fog) scene.fog = new THREE.Fog(background, fog[0], fog[1]);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500);

  scene.add(new THREE.HemisphereLight(0xdde6ff, 0x30283a, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(20, 40, 15);
  sun.castShadow = false;
  sun.shadow.mapSize.set(512, 512);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 120 });
  scene.add(sun);

  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1, Math.sqrt(1000000 / Math.max(1, innerWidth * innerHeight))));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();
  return { renderer, scene, camera, sun };
}

/** Text sprite that always faces the camera (player names). */
export function makeLabel(text, color = "#fff") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  g.font = "bold 30px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 6;
  g.strokeStyle = "rgba(0,0,0,.7)";
  g.strokeText(text, 128, 32);
  g.fillStyle = color;
  g.fillText(text, 128, 32);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  sprite.scale.set(4, 1, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** Frame-rate independent smoothing toward the latest server value. */
export const smooth = (dt, rate = 14) => 1 - Math.exp(-rate * dt);

export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Keeps one mesh per server entity id: creates new ones, removes ones the server dropped. */
export class EntityMap {
  constructor(scene, make) {
    Object.assign(this, { scene, make, map: new Map() });
  }
  sync(list, update) {
    const seen = new Set();
    for (const e of list) {
      seen.add(e.id);
      let obj = this.map.get(e.id);
      const fresh = !obj;
      if (fresh) {
        obj = this.make(e);
        this.map.set(e.id, obj);
        this.scene.add(obj);
      }
      update(obj, e, fresh);
    }
    for (const [id, obj] of this.map) {
      if (!seen.has(id)) {
        this.scene.remove(obj);
        this.map.delete(id);
      }
    }
  }
  get(id) {
    return this.map.get(id);
  }
  clear() {
    for (const obj of this.map.values()) this.scene.remove(obj);
    this.map.clear();
  }
}


export const keys=new Set();
export const axis=()=>0;
export async function runGame(def){
 const c=read(hostKey);
 if(!c){location.replace('/');return}
 let stage;
 try{stage=createStage(def.stage)}catch(e){document.body.append(el('h1',{textContent:'Не удалось запустить 3D. Включите аппаратное ускорение.'}),el('a',{href:'/',textContent:'В меню'}));return}
 const board=el('ol',{className:'board'}),banner=el('div',{className:'banner'}),big=el('div',{className:'big'}),btn=el('button',{className:'menu-return',textContent:'В меню'}),ui=el('div',{className:'ui'},el('div',{className:'hud'},board,banner,big,btn));
 document.body.append(ui);btn.hidden=true;
 const debug=window.__game={phase:'connecting',players:[],myId:0,states:0,renderer:stage.renderer.getContext().getParameter(stage.renderer.getContext().RENDERER)};
 let game=null,latest=null,epoch=-1,lastHud='',lastTime=performance.now();
 const ctx={THREE,...stage,myId:0,info:{},input(){}};
 const conn=socket(c,m=>{
   if(m.t==='closed'){conn.close();save(hostKey,null);location.replace('/');return}
   if(m.t==='state'){
      if(m.phase==='waiting'||m.game!==def.game){conn.close();location.replace('/');return}
      if(!m.s)return;
      if(epoch!==m.epoch){game?.dispose?.();ctx.info=m.info;game=def.create(ctx);epoch=m.epoch;lastHud=''}
      latest=m;debug.phase=m.phase;debug.players=m.players;debug.state=m;debug.states++;debug.result=m.result;game.state(m);
      const playerKey=JSON.stringify(m.players.map(p=>[p.id,p.score,p.online,def.scoreText?.(p,m)]));if(playerKey!==lastHud){lastHud=playerKey;board.replaceChildren(...(m.phase==='over'&&m.result?.ranking?m.result.ranking.map(r=>m.players.find(p=>p.id===r.id)).filter(Boolean):[...m.players].sort((a,b)=>b.score-a.score)).map(p=>{const color=colorOf(p.id),li=el('li',{},el('span',{textContent:p.name}),el('b',{textContent:def.scoreText?.(p,m)??p.score}));li.style.setProperty('--c','#'+color.toString(16).padStart(6,'0'));return li}))}
      const mm=m.timer==null?'':Math.floor(m.timer/60)+':'+String(m.timer%60).padStart(2,'0');
      banner.textContent=m.phase==='countdown'?'Приготовьтесь':m.phase==='over'?'Игра завершена':(def.bannerText?.(m)||def.title)+' · '+mm;
      big.dataset.phase=m.phase;big.textContent=m.phase==='countdown'?String(m.timer):m.phase==='over'?(m.result?.winner||'Раунд завершён'):(def.bigText?.(m,0)||'');
      btn.hidden=false;btn.textContent=m.phase==='over'?'В меню':'Завершить раунд';
   }
 },code=>{if(code===1008){save(hostKey,null);location.replace('/')}else banner.textContent='Восстанавливаем связь…'});
 btn.onclick=()=>{if(latest?.phase==='over'||confirm('Завершить текущий раунд?'))conn.send({t:'return'})};
 let last=performance.now();
 stage.renderer.setAnimationLoop(now=>{if(document.hidden)return;let dt=Math.min(.1,(now-last)/1000);last=now;if(game&&latest?.phase!=='over'){game.frame(dt);stage.renderer.render(stage.scene,stage.camera)}else if(game&&debug.phase==='over'){game.frame(dt);stage.renderer.render(stage.scene,stage.camera)}});
 addEventListener('pagehide',()=>{conn.close();game?.dispose?.();stage.renderer.setAnimationLoop(null);stage.renderer.dispose()},{once:true});
}
