import {createGame,applyGameAction,getPublicView,getPlayerView,type Game} from '../src/games/na-glaz/rules';
import {botAction,botDelay} from '../src/games/na-glaz/bots';
import {randomBytes,randomUUID} from 'node:crypto';
import type {Ack,Command,Credential,Role,Snapshot,PlayerPublic} from '../src/protocol';
type Actor={id:string;token:string;role:Role;sockets:Set<string>;acks:Map<string,Ack>};
type Player=Actor&{name:string;ready:boolean;readyRevision:number;bot?:boolean};
type Room={code:string;phase:'lobby'|'session';revision:number;host:Actor;players:Player[];touched:number;game?:Game;gameEpoch?:string;botPlans?:Map<string,{phaseId:string;at:number}>};
const token=()=>randomBytes(32).toString('base64url');
const actor=(role:Role):Actor=>({id:randomUUID(),token:token(),role,sockets:new Set(),acks:new Map()});
const normalize=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru');
export class Rooms {
 private rooms=new Map<string,Room>();
 constructor(readonly urls:(code:string)=>string[],readonly minimum=4,readonly maximum=10,readonly items?:()=>{items:unknown;comparisons?:unknown}|unknown){}
 create():Credential {
  for(const [code,r] of this.rooms) if(Date.now()-r.touched>12*3600_000&&!r.host.sockets.size&&!r.players.some(p=>p.sockets.size)) this.rooms.delete(code);
  if(this.rooms.size>=32) throw Error('Слишком много комнат');
  let code:string;do{code=randomBytes(4).toString('hex').slice(0,6).toUpperCase()}while(this.rooms.has(code));
  const host=actor('host');this.rooms.set(code,{code,phase:'lobby',revision:0,host,players:[],touched:Date.now()});return{code,token:host.token,role:'host'};
 }
 join(code:string,name:unknown):Credential {
  const r=this.rooms.get(code);if(!r)throw Error('Комната не найдена');
  if(r.phase!=='lobby')throw Error('Сессия уже началась');
  if(typeof name!=='string')throw Error('Введите имя');
  name=name.normalize('NFKC').trim().replace(/\s+/gu,' ');
  if(typeof name!=='string'||!name||Array.from(name).length>24||/[\p{Cc}\p{Cf}]/u.test(name))throw Error('Имя: от 1 до 24 символов');
  if(r.players.length>=this.maximum)throw Error('Нет свободных мест');
  if(r.players.some(p=>normalize(p.name)===normalize(name as string)))throw Error('Это имя уже занято');
  const p={...actor('player'),name:name as string,ready:false,readyRevision:0};r.players.push(p);this.bump(r);return{code,token:p.token,role:'player'};
 }
 auth(code:unknown,token:unknown){if(typeof code!=='string'||typeof token!=='string')return;const r=this.rooms.get(code);const a=r&&[r.host,...r.players.filter(p=>!p.bot)].find(a=>a.token===token);if(r&&a)return{room:r,actor:a}}
 private bump(r:Room){r.revision++;r.touched=Date.now()}
 connect(r:Room,a:Actor,socket:string){const before=a.sockets.size;a.sockets.add(socket);if(!before)this.bump(r)}
 disconnect(r:Room,a:Actor,socket:string){if(a.sockets.delete(socket)&&!a.sockets.size)this.bump(r)}
 snapshot(r:Room,a:Actor):Snapshot {
  const players:PlayerPublic[]=r.players.map(p=>({id:p.id,name:p.name,ready:p.ready,online:!!p.bot||!!p.sockets.size,bot:!!p.bot}));
  const base={code:r.code,phase:r.phase,revision:r.revision,players,minimum:this.minimum,maximum:this.maximum,hostOnline:!!r.host.sockets.size,gameEpoch:r.gameEpoch};
  return a.role==='host'?{...base,role:'host',joinUrls:this.urls(r.code),game:r.game?getPublicView(r.game,r.players.map((p,seat)=>({id:p.id,name:p.name,seat}))):undefined}:{...base,role:'player',me:{id:a.id,ready:!!players.find(p=>p.id===a.id)?.ready},game:r.game?getPlayerView(r.game,a.id):undefined};
 }
 command(r:Room,a:Actor,raw:unknown):Ack {
  const fail=(error:string)=>({ok:false,revision:r.revision,error});
  if(!raw||typeof raw!=='object')return fail('Неизвестная команда');
  const c=raw as Command;
  if(typeof c.id!=='string'||!/^[a-zA-Z0-9-]{16,64}$/.test(c.id))return fail('Неверный номер команды');
  const prior=a.acks.get(c.id);if(prior)return prior;
  if(a.acks.size>=4096)return fail('Лимит команд сессии');
  let ack:Ack;
  if(!Number.isSafeInteger(c.revision)||c.revision<0||c.revision>r.revision||(!['ready','submit','keep'].includes(c.type)&&c.revision!==r.revision))ack=fail('Состояние изменилось. Повторите действие.');
  else if(c.type==='ready'&&a.role==='player'&&r.phase==='lobby'&&typeof c.ready==='boolean'){
   const p=r.players.find(p=>p.id===a.id)!;if(c.revision<p.readyRevision)ack=fail('Готовность уже изменена. Повторите действие.');else{p.ready=c.ready;this.bump(r);p.readyRevision=r.revision;ack={ok:true,revision:r.revision};}
  }else if(c.type==='addBot'&&a.role==='host'&&r.phase==='lobby'&&r.players.length<this.maximum){
    let n=1;while(r.players.some(p=>normalize(p.name)===normalize('Бот '+n)))n++;r.players.push({...actor('player'),name:'Бот '+n,ready:true,readyRevision:r.revision+1,bot:true});this.bump(r);ack={ok:true,revision:r.revision};
   }else if(c.type==='removeBot'&&a.role==='host'&&r.phase==='lobby'&&typeof c.playerId==='string'){
    const i=r.players.findIndex(p=>p.id===c.playerId&&p.bot);if(i<0)ack=fail('Бот не найден');else{r.players.splice(i,1);this.bump(r);ack={ok:true,revision:r.revision}}
   }else if(c.type==='start'&&a.role==='host'&&r.phase==='lobby'&&r.players.length>=this.minimum&&r.players.some(p=>!p.bot&&p.sockets.size)&&r.players.every(p=>p.ready&&(p.bot||p.sockets.size))){
   try{if(this.items){const pack=this.items();const gameId=randomUUID();const itemPack=pack&&typeof pack==='object'&&'items'in pack?pack as {items:unknown;comparisons?:unknown}:{items:pack};r.game=createGame({...itemPack,playerIds:r.players.map(p=>p.id),seed:randomBytes(4).readUInt32LE(),now:Date.now(),gameId});r.gameEpoch=gameId;r.botPlans=new Map()}r.phase='session';this.bump(r);ack={ok:true,revision:r.revision}}catch(e){ack=fail(e instanceof Error?e.message:'Невозможно начать игру')}
  }else if((c.type==='submit'||c.type==='keep'||c.type==='advance')&&r.game){if(c.gameEpoch!==r.gameEpoch)ack=fail('Эта партия уже закончилась');else{const result=applyGameAction(r.game,{role:a.role,id:a.id},c,Date.now());if(result.game!==r.game){r.game=result.game;this.bump(r)}ack=result.ok?{ok:true,revision:r.revision}:fail(result.error)}
  }else if(c.type==='return'&&a.role==='host'&&r.game?.phase==='final'){r.game=undefined;r.gameEpoch=undefined;r.botPlans=undefined;r.phase='lobby';for(const p of r.players){p.ready=!!p.bot;p.readyRevision=r.revision+1}this.bump(r);ack={ok:true,revision:r.revision}
  }else if(c.type==='close'&&a.role==='host'){this.rooms.delete(r.code);this.bump(r);ack={ok:true,revision:r.revision}}
  else ack=fail('Действие сейчас недоступно');
  a.acks.set(c.id,ack);return ack;
 }
 tick(now=Date.now()){
  const changed:string[]=[];
  for(const r of this.rooms.values()){
   if(!r.game)continue;let updated=false;const apply=(a:ReturnType<typeof applyGameAction>)=>{if(a.game!==r.game){r.game=a.game;this.bump(r);updated=true}};
   if(r.game.deadlineAt!==null&&r.game.deadlineAt<=now){apply(applyGameAction(r.game,{role:'host',id:r.host.id},{type:'tick',phaseId:r.game.phaseId},now))}
   if(r.game.phase==='prompt'||r.game.phase==='revise'){
    const plans=r.botPlans??(r.botPlans=new Map());const phaseId=r.game.phaseId;
    for(const [id,p] of plans)if(p.phaseId!==phaseId)plans.delete(id);
    for(const [seat,p] of r.players.entries()){
     if(!p.bot||r.game.phaseId!==phaseId)continue;
     const prior=plans.get(p.id);
     if(!prior){const delay=botDelay(r.game,p.id,seat,now);if(delay!==null)plans.set(p.id,{phaseId,at:now+delay});continue}
     if(prior.at<=now){plans.delete(p.id);const action=botAction(r.game,p.id,now);if(action&&action.phaseId===phaseId)apply(applyGameAction(r.game,{role:'player',id:p.id},action,now))}
    }
   }else r.botPlans?.clear();
   if(updated)changed.push(r.code);
  }
  return changed;
 }

 exists(code:string){return this.rooms.has(code)}
}
