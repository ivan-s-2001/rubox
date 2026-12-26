"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),os=require("node:os");
const engine=require("../engine.cjs");
const token=()=>crypto.randomBytes(24).toString("base64url");
function create({clock=Date.now,host=token(),code=String(crypto.randomInt(1000,10000)),seed=token()}={}){
 let state=null,people=[],sessions=new Map(),seq=0;
 const lab={host,code};
 const json=(res,x,status=200)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(x));};
 const error=(res,m,status=400)=>json(res,{error:m},status);
 const pump=()=>{if(!state)return;const now=clock();state=engine.tick(state,now);for(let pass=0;pass<2;pass++)for(const p of people.filter(x=>x.bot)){const plan=engine.botAction(state,p.id,now);if(plan)try{state=engine.act(state,p.id,plan.action,plan.payload,now);}catch(e){if(e.code!=="INVALID_ACTION")throw e;}}};
 function add(name,bot){const p={id:"p"+(++seq),name:name.trim().slice(0,40),bot};people.push(p);return p;}
 const lobby=(id,isHost)=>({phase:"lobby",code,players:people.map(({id,name,bot})=>({id,name,bot})),serverNow:clock(),host:isHost||id===people[0]?.id&&!!id,me:id?{id}:null});
 const projection=(id,isHost)=>{pump();return state?{...engine.view(state,id),code,serverNow:clock(),host:isHost||id===people[0]?.id&&!!id}:lobby(id,isHost)};
 const files={"/":"index.html","/tv":"index.html","/play":"index.html","/show.mjs":"show.mjs","/app.mjs":"app.mjs","/show.css":"show.css","/bayun.webp":"../art/bayun.webp","/bayun-mouth.webp":"../art/bayun-mouth.webp","/scene.webp":"../art/scene.webp"};
 const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,"http://local"),pathname=url.pathname;
 res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; media-src 'self'; frame-ancestors 'none'; base-uri 'none'");
 if(req.method==="GET"&&Object.hasOwn(files,pathname)){
 const f=path.join(__dirname,files[pathname]);
 if(!fs.existsSync(f))return error(res,"Ресурс не найден",404);
 res.writeHead(200,{"Content-Type":({"html":"text/html; charset=utf-8","mjs":"text/javascript; charset=utf-8","css":"text/css; charset=utf-8","webp":"image/webp"})[f.split(".").pop()],"Cache-Control":"no-store"});return fs.createReadStream(f).pipe(res);}
 if(pathname==="/api/state"&&req.method==="GET"){const auth=req.headers["x-session"],isHost=auth===host,id=sessions.get(auth);return json(res,projection(id,isHost));}
 if(req.method!=="POST")return error(res,"Не найдено",404);
 if(!String(req.headers["content-type"]).startsWith("application/json"))return error(res,"Неверный формат");
 let chunks=[],length=0;for await(const chunk of req){length+=chunk.length;if(length>8192)return error(res,"Слишком большой запрос",413);chunks.push(chunk)}
 const data=JSON.parse(Buffer.concat(chunks).toString()),auth=req.headers["x-session"],isHost=auth===host,id=sessions.get(auth);
 if(pathname==="/api/join"){
 if(state)return error(res,"Матч уже идёт");if(data.code!==code)return error(res,"Проверьте код комнаты");if(people.length>=10)return error(res,"Все места заняты");if(typeof data.name!=="string"||!data.name.trim()||data.name.trim().length>40)return error(res,"Введите имя от 1 до 40 символов");
 if(id&&people.some(x=>x.id===id))return json(res,{token:auth,id});
 const p=add(data.name,false),key=token();sessions.set(key,p.id);return json(res,{token:key,id:p.id});}
 if(pathname==="/api/lobby"){
 if(!(isHost||id&&id===people[0]?.id)||state)return error(res,"Недоступно",403);
 if(data.action==="bot"){if(people.length>=10)return error(res,"Все места заняты");add("Бот "+(people.filter(x=>x.bot).length+1),true);}
 else if(data.action==="remove"){const p=people.find(x=>x.id===data.id&&x.bot);if(!p)return error(res,"Можно убрать только бота");people=people.filter(x=>x!==p);}
 else if(data.action==="start"){if(people.length<4||people.length>10||!people.some(x=>!x.bot))return error(res,"Нужно 4–10 игроков, хотя бы один человек");state=engine.init(people,seed,clock());}
 else return error(res,"Неизвестное действие");return json(res,projection(id,isHost));}
 if(pathname==="/api/act"){if(!state||!id)return error(res,"Войдите через телефон",403);pump();state=engine.act(state,id,data.action,data.payload,clock());return json(res,projection(id,isHost));}
 return error(res,"Не найдено",404);
 }catch(e){if(!res.headersSent)error(res,e.code==="INVALID_ACTION"?e.message:e instanceof SyntaxError?"Некорректный JSON":"Ошибка сервера",e.code==="INVALID_ACTION"||e instanceof SyntaxError?400:500);if(!(e.code==="INVALID_ACTION"||e instanceof SyntaxError))console.error(e);}});
 return {server,lab,pump};
}
if(require.main===module){
 const {server,lab}=create(),port=Number(process.env.PORT)||3939;server.listen(port,"0.0.0.0",()=>{console.log("ТВ: http://127.0.0.1:"+port+"/tv#"+lab.host);console.log("Код: "+lab.code);for(const a of Object.values(os.networkInterfaces()).flat().filter(a=>a.family==="IPv4"&&!a.internal))console.log("Телефон: http://"+a.address+":"+port+"/play");});
}
module.exports={create};
