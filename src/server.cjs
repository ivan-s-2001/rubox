const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto");
const E=require("./engine.cjs");const publicDir=path.resolve(__dirname,"../public");
function addresses(){let ips=[];try{ips=Object.values(os.networkInterfaces()).flat().filter(x=>x.family==="IPv4"&&!x.internal).map(x=>x.address)}catch{} if(process.env.RUBOX_LAN_IP&&/^\d{1,3}(?:\.\d{1,3}){3}$/.test(process.env.RUBOX_LAN_IP))ips.unshift(process.env.RUBOX_LAN_IP);return [...new Set(ips)].sort((a,b)=>Number(!a.startsWith("192.168."))-Number(!b.startsWith("192.168.")))}
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".woff2":"font/woff2",".ogg":"audio/ogg",".wav":"audio/wav",".glb":"model/gltf-binary"};
function createServer({file=path.join(process.cwd(),"data/session.json"),port=Number(process.env.PORT)||8765,networkAddresses=addresses}={}){
 let state=E.initial();try{const loaded=JSON.parse(fs.readFileSync(file,"utf8"));if(loaded.schema===1&&loaded.players&&loaded.phaseId)state=loaded}catch{}
 let persistedRev=-1;
 function save(){if(state.rev===persistedRev)return;fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+".tmp",JSON.stringify(state),{mode:0o600});fs.renameSync(file+".tmp",file);persistedRev=state.rev}
 function json(res,v,status=200){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(v))}
 async function body(req){let chunks=[],size=0;for await(const b of req){size+=b.length;if(size>32768)throw Error("Слишком большой запрос.");chunks.push(b)}return JSON.parse(Buffer.concat(chunks).toString()||"{}")}
 function auth(req){return (req.headers.authorization||"").replace(/^Bearer /,"")}
 let server=http.createServer(async(req,res)=>{
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'");
  let u;
  try{
   u=new URL(req.url,"http://127.0.0.1");const p=u.pathname;
   if(p==="/api/state"&&req.method==="GET"){if(E.tick(state))save();return json(res,E.project(state,auth(req)))}
   if(p==="/api/network"&&req.method==="GET"){const ips=networkAddresses().filter(ip=>!ip.startsWith("127."));let actual=server.address().port;return json(res,{code:state.code,urls:ips.map(ip=>"http://"+ip+":"+actual+"/play?room="+state.code),localUrl:"http://127.0.0.1:"+actual+"/play?room="+state.code})}
   if(p==="/api/qr"&&req.method==="GET"){
    let ip=u.searchParams.get("ip");if(!networkAddresses().filter(value=>!value.startsWith("127.")).includes(ip))return json(res,{error:"Адрес сети изменился. Обновите адрес на телевизоре."},400);
    const text="http://"+ip+":"+server.address().port+"/play?room="+state.code;
    try{const QRCode=require("qrcode");const svg=await QRCode.toString(text,{type:"svg",margin:2,color:{dark:"#17191d",light:"#ffffff"}});res.writeHead(200,{"Content-Type":"image/svg+xml","Cache-Control":"no-store"});res.end(svg)}catch{return json(res,{error:"QR требует установленного пакета qrcode.",url:text},503)}return
   }
   if(p==="/api/action"&&req.method==="POST"){
    // Reject cross-origin browser POSTs, cap input, and keep tokens outside URLs.
    const origin=req.headers.origin;if(origin&&new URL(origin).host!==req.headers.host)throw Error("Недоверенный источник запроса.");
    const v=await body(req),t=auth(req);const n=Date.now();if(E.tick(state,n))save();
    switch(v.action){
     case "join":if(v.code!==state.code)throw Error("Код комнаты изменился.");{const x=E.join(state,v.name);save();return json(res,{token:x.token,state:E.project(state,x.token)})}
     case "bot":E.addBot(state,t);break;
     case "removeBot":E.removeBot(state,t,v.id);break;
     case "start":E.start(state,t,v.gameId,n);break;
     case "advance":E.advance(state,t,v.phaseId,n);break;
     case "returnLobby":E.returnLobby(state,t,v.phaseId);break;
     case "submit":E.submit(state,t,v.phaseId,v.value,n);break;
     case "vote":E.vote(state,t,v.phaseId,v.key,n);break;
     default:throw Error("Неизвестная команда.")
    }
    save();return json(res,E.project(state,t));
   }
   if(req.method!=="GET"&&req.method!=="HEAD")return json(res,{error:"Не поддерживается."},405);
   const request=p==="/"||p==="/play"?"/index.html":p==="/oss-games/"?"/oss-games/index.html":p;
   if(request.startsWith("/oss-games/"))res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' http: blob:; object-src 'none'; frame-ancestors 'none'");
   const abs=path.resolve(publicDir,"."+decodeURIComponent(request));if(!abs.startsWith(publicDir+path.sep))return json(res,{error:"Не найдено."},404);
   const stat=fs.statSync(abs);if(!stat.isFile())return json(res,{error:"Не найдено."},404);
   res.writeHead(200,{"Content-Type":mime[path.extname(abs)]||"application/octet-stream","Cache-Control":"no-cache"});if(req.method==="HEAD")return res.end();fs.createReadStream(abs).pipe(res)
  }catch(err){if(!res.headersSent)json(res,{error:err.code==="ENOENT"?"Не найдено.":err.message||"Ошибка."},err.code==="ENOENT"?404:400);else res.end()}
 });
 const timer=setInterval(()=>{try{if(E.tick(state))save()}catch(e){console.error(e.message)}},250);timer.unref();server.on("close",()=>clearInterval(timer));
 return {server,start:()=>new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,"0.0.0.0",()=>{save();resolve(server.address())})}),get state(){return state}};
}
if(require.main===module)createServer().start().then(a=>console.log("RuBox: http://127.0.0.1:"+a.port+" | LAN: "+addresses().join(", "))).catch(e=>{console.error(e);process.exit(1)});
module.exports={createServer};
