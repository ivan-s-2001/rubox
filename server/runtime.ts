import {randomBytes} from 'node:crypto';
import {PackStore} from './packs';
import {createServer,type IncomingMessage,type ServerResponse} from 'node:http';
import {discoverAdapters,usableAddress as usable,lanDiagnostic} from './network';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {Server} from 'socket.io';
import QRCode from 'qrcode';
import {Rooms} from './rooms';
import {VoiceStore} from './voice';
import {narrationCue,narrationCues,estimateSpeechMs} from '../src/games/bunker/narration-text';
import {getPublicView,validatePack} from '../src/games/bunker/rules';
export interface ServerOptions{port?:number;root?:string;defaults?:string;dataDir?:string;voiceDir?:string;winter?:string;classic?:string}
export async function startServer(options:ServerOptions={}):Promise<{port:number;close:()=>Promise<void>}>{
let port=options.port??Number(process.env.PORT||8787),root=resolve(options.root||'dist');
if(!Number.isInteger(port)||port<0||port>65535)throw Error('Некорректный порт');
const readAdapters=()=>{
 const manual=process.env.RUBOX_LAN_IP;
 const adapters=discoverAdapters(manual).map(a=>({...a,verified:true}));
 // Synthetic addresses are enabled only by the explicit test harness. Production never advertises an unassigned IP.
 const testIp=process.env.RUBOX_TEST_LAN==='1'&&manual&&usable(manual)?manual:undefined;
 if(testIp&&!adapters.some(a=>a.ip===testIp))adapters.unshift({ip:testIp,name:'Тестовый адрес',priority:10000,virtual:false,physical:null,gateway:false,metric:0,kind:'unknown',verified:false});
 return adapters;
};
let adapterCache=readAdapters();
const links=(code:string)=>adapterCache.map(a=>({...a,url:`http://${a.ip}:${port}/?join=${code}`}));
const urls=(code:string)=>links(code).map(a=>a.url);
const dataDir=options.dataDir||process.env.RUBOX_DATA_DIR;const packs=new PackStore(dataDir?resolve(dataDir,'bunker-pack.json'):undefined,options.defaults);await packs.init();
const winter=validatePack(JSON.parse(await readFile(options.winter||resolve('src/games/bunker/winter.json'),'utf8')));const classic=validatePack(JSON.parse(await readFile(options.classic||resolve('src/games/bunker/classic.json'),'utf8')));const voices=await VoiceStore.load(options.voiceDir);const rooms=new Rooms(urls,4,10,mode=>mode==='winter'?winter:mode==='classic'?classic:packs.get(),game=>{const cues=narrationCues(getPublicView(game,[]));return Math.min(180000,Math.max(12000,cues.reduce((n,c)=>n+(voices.duration(c)??estimateSpeechMs(c.text)),1200)))});
const editorTokens=new Set<string>();
const json=(res:ServerResponse,status:number,body:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body))};
const loop=(req:IncomingMessage)=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||'');
const localHost=(req:IncomingMessage)=>loop(req)&&/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'');
const sameOrigin=(req:IncomingMessage)=>!req.headers.origin||req.headers.origin===`http://${req.headers.host}`;
async function body(req:IncomingMessage,max=8192){const chunks:Buffer[]=[];let size=0;for await(const chunk of req){const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=bytes.length;if(size>max)throw Error('Слишком большой запрос');chunks.push(bytes)}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,size)))}
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.woff2':'font/woff2','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;media-src 'self' blob:;connect-src 'self' ws:;object-src 'none';base-uri 'none';frame-ancestors 'none'");
 try {
  const u=new URL(req.url||'/', 'http://localhost');
  if(req.method==='GET'&&u.pathname==='/health')return json(res,200,{status:'ok'});
  if(req.method==='GET'&&u.pathname==='/api/network'){if(!localHost(req))return json(res,403,{error:'Только на компьютере'});const code=u.searchParams.get('code')||'';if(!rooms.exists(code))return json(res,404,{error:'Комната не найдена'});adapterCache=readAdapters();broadcast(code);return json(res,200,{...lanDiagnostic(adapterCache,port),adapters:links(code)})}
  if(req.method==='POST'&&u.pathname.startsWith('/api/')){
   if(!sameOrigin(req)||!req.headers['content-type']?.startsWith('application/json'))return json(res,403,{error:'Запрос отклонён'});
   if(u.pathname==='/api/editor'){if(!localHost(req))return json(res,403,{error:'Редактор доступен только на компьютере'});if(editorTokens.size>=64)editorTokens.delete(editorTokens.values().next().value!);const token=randomBytes(32).toString('base64url');editorTokens.add(token);return json(res,200,{token})}
   if(u.pathname==='/api/pack'){if(!localHost(req)||!editorTokens.has((req.headers.authorization||'').replace(/^Bearer /,'')))return json(res,403,{error:'Нет доступа к редактору'});return json(res,200,await packs.save(await body(req,8*1024*1024)))}
   if(u.pathname==='/api/create'){if(!loop(req)||! /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||''))return json(res,403,{error:'Создайте комнату на компьютере'});return json(res,200,rooms.create())}
   if(u.pathname==='/api/join'){const b=await body(req);const code=String(b.code||'').trim().toUpperCase();const c=rooms.join(code,b.name);broadcast(code);return json(res,200,c)}
  }
  if(req.method==='POST'&&u.pathname==='/api/qr')return json(res,404,{error:'Нет маршрута'});
  if(req.method==='GET'&&u.pathname==='/api/voice'){if(!localHost(req)||!sameOrigin(req))return json(res,403,{error:'Только на общем экране'});const a=rooms.auth(u.searchParams.get('code'),(req.headers.authorization||'').replace(/^Bearer /,''));if(!a||a.actor.role!=='host'||!a.room.game)return json(res,403,{error:'Нет доступа к озвучке'});const view=getPublicView(a.room.game,a.room.players.map((p,seat)=>({id:p.id,name:p.name,seat})));const cue=narrationCues(view).find(c=>c.id===u.searchParams.get('cue'));if(view.paused||view.phaseId!==u.searchParams.get('phaseId')||!cue)return json(res,404,{error:'Озвучка недоступна'});const clip=await voices.read(cue);if(!clip)return json(res,404,{error:'Нет локальной записи'});res.writeHead(200,{'Content-Type':clip.type,'Cache-Control':'no-store'});return res.end(clip.data)}
  if(req.method==='GET'&&u.pathname==='/api/pack'){if(!localHost(req)||!sameOrigin(req)||!editorTokens.has((req.headers.authorization||'').replace(/^Bearer /,'')))return json(res,403,{error:'Нет доступа к редактору'});return json(res,200,packs.get())}
  if(req.method==='GET'&&u.pathname==='/api/qr'){
   const code=u.searchParams.get('code')||'',idx=Number(u.searchParams.get('index')||0);
   const ip=u.searchParams.get('ip');const target=ip?(localHost(req)&&usable(ip)?`http://${ip}:${port}/?join=${code}`:undefined):urls(code)[idx];if(!rooms.exists(code)||!target)return json(res,404,{error:'Нет адреса'});
   const png=await QRCode.toBuffer(target,{margin:2,width:320});res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'});return res.end(png);
  }
  if(req.method!=='GET')return json(res,404,{error:'Нет маршрута'});
  const file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
  if(!file.startsWith(root+sep)||!(await stat(file)).isFile())return json(res,404,{error:'Не найдено'});
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file));
 }catch(e){if(!res.headersSent)json(res,400,{error:e instanceof Error?e.message:'Ошибка'});else res.end()}
});
const io=new Server(server,{maxHttpBufferSize:8192,allowRequest:(req,cb)=>cb(null,sameOrigin(req))});
io.use((socket,next)=>{const a=rooms.auth(socket.handshake.auth.code,socket.handshake.auth.token);if(!a||(a.actor.role==='host'&&!localHost(socket.request)))return next(Object.assign(Error('Комната закрыта или ключ недействителен'),{data:{code:'INVALID_CREDENTIAL'}}));socket.data.auth=a;next()});
function broadcast(code:string){for(const s of io.sockets.sockets.values()){const a=s.data.auth;if(a?.room.code===code&&rooms.exists(code)){if(!rooms.hasActor(a.room,a.actor)){s.emit('closed');s.disconnect(true)}else s.emit('snapshot',rooms.snapshot(a.room,a.actor));}}}
io.on('connection',s=>{const a=s.data.auth;const {room,actor}=a;rooms.connect(room,actor,s.id);broadcast(room.code);
 s.on('command',(raw,callback)=>{if(typeof callback!=='function')return;const ack=rooms.exists(room.code)?rooms.command(room,actor,raw):{ok:false,revision:room.revision,error:'Комната закрыта'};callback(ack);if(!rooms.exists(room.code)){for(const peer of io.sockets.sockets.values())if(peer.data.auth?.room===room){peer.emit('closed');peer.disconnect(true)}}else broadcast(room.code)});
 s.on('disconnect',()=>{rooms.disconnect(room,actor,s.id);broadcast(room.code)});
});
await new Promise<void>((ok,fail)=>{const onError=(err:Error)=>fail(err);server.once('error',onError);server.listen(port,'0.0.0.0',()=>{server.off('error',onError);ok()})});
const address=server.address();if(address&&typeof address!=='string')port=address.port;
const timer=setInterval(()=>{for(const code of rooms.tick())broadcast(code)},250);timer.unref();
return {port,close:()=>{clearInterval(timer);return new Promise<void>(ok=>io.close(()=>ok()))}};
}
