import {createServer,type IncomingMessage,type ServerResponse} from 'node:http';
import {networkInterfaces} from 'node:os';
import {isIPv4} from 'node:net';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {Server} from 'socket.io';
import QRCode from 'qrcode';
import {Rooms} from './rooms';
const port=Number(process.env.PORT||8787),root=resolve('dist');
const urls=(code:string)=>{
 let addresses:string[]=[];try{addresses=Object.values(networkInterfaces()).flatMap(x=>x||[]).filter(x=>x.family==='IPv4'&&!x.internal&&!x.address.startsWith('169.254.')).map(x=>x.address)}catch{/* No discovery permission: allow explicit local address or show no-LAN state. */}
 const manual=process.env.RUBOX_LAN_IP;if(manual&&isIPv4(manual)&&!manual.startsWith('127.')&&manual!=='0.0.0.0')addresses.unshift(manual);
 return [...new Set(addresses)].map(ip=>`http://${ip}:${port}/?join=${code}`);
};
const rooms=new Rooms(urls);
const json=(res:ServerResponse,status:number,body:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body))};
const loop=(req:IncomingMessage)=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||'');
const sameOrigin=(req:IncomingMessage)=>!req.headers.origin||req.headers.origin===`http://${req.headers.host}`;
async function body(req:IncomingMessage){let s='';for await(const chunk of req){s+=chunk;if(s.length>8192)throw Error('Слишком большой запрос')}return JSON.parse(s)}
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;connect-src 'self' ws:;object-src 'none';base-uri 'none';frame-ancestors 'none'");
 try {
  const u=new URL(req.url||'/', 'http://localhost');
  if(req.method==='POST'&&u.pathname.startsWith('/api/')){
   if(!sameOrigin(req)||!req.headers['content-type']?.startsWith('application/json'))return json(res,403,{error:'Запрос отклонён'});
   if(u.pathname==='/api/create'){if(!loop(req)||! /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||''))return json(res,403,{error:'Создайте комнату на компьютере'});return json(res,200,rooms.create())}
   if(u.pathname==='/api/join'){const b=await body(req);const code=String(b.code||'').trim().toUpperCase();const c=rooms.join(code,b.name);broadcast(code);return json(res,200,c)}
  }
  if(req.method==='POST'&&u.pathname==='/api/qr')return json(res,404,{error:'Нет маршрута'});
  if(req.method==='GET'&&u.pathname==='/api/qr'){
   const code=u.searchParams.get('code')||'',idx=Number(u.searchParams.get('index')||0);
   const target=urls(code)[idx];if(!rooms.exists(code)||!target)return json(res,404,{error:'Нет адреса'});
   const png=await QRCode.toBuffer(target,{margin:2,width:320});res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'});return res.end(png);
  }
  if(req.method!=='GET')return json(res,404,{error:'Нет маршрута'});
  const file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
  if(!file.startsWith(root+sep)||!(await stat(file)).isFile())return json(res,404,{error:'Не найдено'});
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file));
 }catch(e){if(!res.headersSent)json(res,400,{error:e instanceof Error?e.message:'Ошибка'});else res.end()}
});
const io=new Server(server,{maxHttpBufferSize:8192,allowRequest:(req,cb)=>cb(null,sameOrigin(req))});
io.use((socket,next)=>{const a=rooms.auth(socket.handshake.auth.code,socket.handshake.auth.token);if(!a)return next(Object.assign(Error('Комната закрыта или ключ недействителен'),{data:{code:'INVALID_CREDENTIAL'}}));socket.data.auth=a;next()});
function broadcast(code:string){for(const s of io.sockets.sockets.values()){const a=s.data.auth;if(a?.room.code===code&&rooms.exists(code))s.emit('snapshot',rooms.snapshot(a.room,a.actor));}}
io.on('connection',s=>{const a=s.data.auth;const {room,actor}=a;rooms.connect(room,actor,s.id);broadcast(room.code);
 s.on('command',(raw,callback)=>{if(typeof callback!=='function')return;const ack=rooms.exists(room.code)?rooms.command(room,actor,raw):{ok:false,revision:room.revision,error:'Комната закрыта'};callback(ack);if(!rooms.exists(room.code)){for(const peer of io.sockets.sockets.values())if(peer.data.auth?.room===room){peer.emit('closed');peer.disconnect(true)}}else broadcast(room.code)});
 s.on('disconnect',()=>{rooms.disconnect(room,actor,s.id);broadcast(room.code)});
});
server.listen(port,'0.0.0.0',()=>console.log(`RuBox: http://127.0.0.1:${port}`));
