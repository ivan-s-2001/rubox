// Black-box contract for LAN connected classical games.
// Run from repo: node --test test/classic-phone-contract.cjs
// Test-only trusted TV simulator. The browser integration suite must separately
// exercise actual TV engine scoring/animation, because server queues TV actions.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {Readable}=require("node:stream");
const KINDS=["board","word","popular","closest","quiz"];
const SECRET="QA_PRIVATE_ANSWER_NOT_PUBLIC";
const names=Array.from({length:10},(_,i)=>"QA игрок "+(i+1));

async function setup(t){
 if(process.env.RUBOX_CLASSIC_SERVER_HTTP_TEST){
   // Actual integrated server routing. Listen without legacy-mode disk save;
   // classic sessions live in memory. Suitable for strict read-only QA.
   const {createServer}=require(process.env.RUBOX_CLASSIC_SERVER_HTTP_TEST);
   const app=createServer({file:"/nonexistent-rubox-qa/unused-legacy-session.json",port:0,networkAddresses:()=>["192.168.10.5"]});
   await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve)});
   t.after(()=>new Promise(r=>app.server.close(r)));const base="http://127.0.0.1:"+app.server.address().port;
   const staticResp=await fetch(base+"/classic-play.html");assert.equal(staticResp.status,200);assert(staticResp.headers.get("content-security-policy")?.includes("script-src"));assert((await staticResp.text()).includes("/classic/classic-phone.js"));
   const js=await fetch(base+"/classic/classic-phone.js");assert.equal(js.status,200);assert(js.headers.get("content-type").includes("javascript"));await js.text();
   async function req(method,url,token,body){const response=await fetch(base+url,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(6000)});return {ok:response.ok,status:response.status,body:await response.json()}}
   return {get:(code,token)=>req("GET","/api/classic/state?room="+encodeURIComponent(code),token),action:(data,token)=>req("POST","/api/classic/action",token,data)};
 }
 if(process.env.RUBOX_CLASSIC_HANDLER_HTTP_TEST){
   // Actual loopback HTTP request/response transport, no persistent session file.
   const {createClassicRoomHandler}=require(process.env.RUBOX_CLASSIC_HANDLER_HTTP_TEST),http=require("node:http");
   let server;const handler=createClassicRoomHandler({networkAddresses:()=>["192.168.10.5"],port:()=>server.address().port});
   server=http.createServer(async(req,res)=>{if(!await handler(req,res,new URL(req.url,"http://127.0.0.1")))res.writeHead(404).end()});
   await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
   t.after(()=>new Promise(r=>server.close(r)));const base="http://127.0.0.1:"+server.address().port;
   async function req(method,url,token,body){const response=await fetch(base+url,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(6000)});return {ok:response.ok,status:response.status,body:await response.json()}}
   return {get:(code,token)=>req("GET","/api/classic/state?room="+encodeURIComponent(code),token),action:(data,token)=>req("POST","/api/classic/action",token,data)};
 }
 if(process.env.RUBOX_CLASSIC_HANDLER_TEST){
   // Same public handler contract without TCP/temp writes, useful in read-only QA.
   const {createClassicRoomHandler}=require(process.env.RUBOX_CLASSIC_HANDLER_TEST);
   const handle=createClassicRoomHandler({networkAddresses:()=>["192.168.10.5"],port:()=>8765});
   async function req(method,url,token,body,remoteAddress="127.0.0.1"){
     const input=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]); input.method=method;input.headers={host:"127.0.0.1:8765",...(token?{authorization:"Bearer "+token}:{})};input.socket={remoteAddress};
     let result,status;const res={headersSent:false,writeHead(code){status=code;this.headersSent=true},end(payload){result=JSON.parse(payload)}};
     assert(await handle(input,res,new URL(url,"http://127.0.0.1:8765")));return {ok:status<400,status,body:result};
   }
   return {get:(code,token,remoteAddress)=>req("GET","/api/classic/state?room="+encodeURIComponent(code),token,null,remoteAddress),action:(data,token,remoteAddress)=>req("POST","/api/classic/action",token,data,remoteAddress)};
 }
 const {createServer}=require("../src/server.cjs");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"rubox-classic-phone-"));
 const app=createServer({file:path.join(dir,"session.json"),port:0});
 await app.start();
 t.after(async()=>{await new Promise(r=>app.server.close(r));fs.rmSync(dir,{recursive:true,force:true})});
 const base="http://127.0.0.1:"+app.server.address().port;
 const staticResp=await fetch(base+"/classic-play.html");assert.equal(staticResp.status,200);assert(staticResp.headers.get("content-security-policy")?.includes("script-src"));assert((await staticResp.text()).includes("/classic/classic-phone.js"));
 const js=await fetch(base+"/classic/classic-phone.js");assert.equal(js.status,200);assert(js.headers.get("content-type").includes("javascript"));await js.text();
 async function req(method,url,token,body){
   const response=await fetch(base+url,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(6000)});
   return {ok:response.ok,status:response.status,body:await response.json()};
 }
 return {
   get:(code,token)=>req("GET","/api/classic/state?room="+encodeURIComponent(code),token),
   action:(data,token)=>req("POST","/api/classic/action",token,data)
 };
}
function good(r,context=""){assert(r.ok,context+" "+r.status+" "+JSON.stringify(r.body));return r.body}
function bad(r,context=""){assert(!r.ok,context+" should reject: "+JSON.stringify(r.body))}
const stateOf=body=>body.state||body;
function assertPrivate(body){
 const s=stateOf(body),j=JSON.stringify(s);
 assert(!j.includes(SECRET),"private answer leaked");
 assert(!s.actions?.length,"player/public projection leaks queued raw inputs");
 assert(!s.players?.some(p=>Object.hasOwn(p,"token")),"player bearer token leaked");
 assert(!Object.hasOwn(s.snapshot||{},"correct"),"correct index leaked");
 assert(!Object.hasOwn(s.snapshot||{},"answer"),"answer leaked");
 assert(!Object.hasOwn(s.snapshot||{},"guesses"),"raw guesses leaked");
}
async function room(api,kind,count){
 const tv=good(await api.action({action:"create",kind}));assert(tv.code&&tv.token&&tv.role==="tv");const phones=[];
 for(let i=0;i<count;i++){const p=good(await api.action({action:"join",code:tv.code,name:names[i]}));assert.equal(p.role,"player");assert(p.token);phones.push(p)}
 const s=stateOf(good(await api.get(tv.code,tv.token)));assert.equal(s.players.length,count);
 assert.equal(new Set(s.players.map(p=>p.id)).size,count);assert.equal(s.players.filter(p=>p.host).length,1);
 return {tv,phones,s,code:tv.code,host:phones[0]};
}
function playerId(p){return stateOf(p).me.id}
function epochOf(s){return stateOf(s).epoch}
function makeSnapshot(s,phase,extra={}){
 return {phase,epoch:s.epoch+1,turn:null,players:s.players.map(({id,name,score})=>({id,name,score:score||0})),question:"QA question",roundIndex:1,rounds:2,...extra};
}
async function send(api,r,p,kind,value,epoch){return api.action({action:"input",code:r.code,epoch,kind,...(value!==undefined?{value}:{})},p?.token)}
async function tvState(api,r){return stateOf(good(await api.get(r.code,r.tv.token)))}
async function phoneState(api,r,p){return stateOf(good(await api.get(r.code,p.token)))}
async function publish(api,r,snapshot,ackThrough){
 return stateOf(good(await api.action({action:"publish",code:r.code,snapshot,ackThrough},r.tv.token),"TV publish"));
}
function highestSeq(s){return Math.max(0,...(s.actions||[]).map(a=>a.seq))}
async function start(api,r,phase,extra={}){
 const before=await tvState(api,r);
 bad(await send(api,r,r.phones[1],"start",undefined,before.epoch),"nonhost start");
 good(await send(api,r,r.host,"start",undefined,before.epoch),"host start");
 const queued=await tvState(api,r);assert(queued.actions.some(a=>a.kind==="start"&&a.playerId===playerId(r.host)));
 const intro=await publish(api,r,makeSnapshot(queued,"intro"),highestSeq(queued));
 good(await send(api,r,r.host,"intro-skip",undefined,intro.epoch));
 const q=await tvState(api,r);
 return publish(api,r,makeSnapshot(q,phase,extra),highestSeq(q));
}
test("LAN lobby: individual IDs/tokens, unique host, four players min, ten max, reconnect and room isolation",async t=>{
 const api=await setup(t),r=await room(api,"quiz",1);
 bad(await send(api,r,r.host,"start",undefined,r.s.epoch),"under four players");
 bad(await api.action({action:"join",code:r.code,name:names[0]}),"duplicate name");
 for(let i=1;i<10;i++)r.phones.push(good(await api.action({action:"join",code:r.code,name:names[i]})));
 const full=await tvState(api,r);assert.equal(full.players.length,10);
 assert.equal(full.players.filter(p=>p.host).length,1);assert.equal(new Set(full.players.map(p=>p.id)).size,10);
 bad(await api.action({action:"join",code:r.code,name:"QA overflow"}));
 let old=await phoneState(api,r,r.phones[3]),again=await phoneState(api,r,r.phones[3]);assert.equal(old.me.id,again.me.id);assert.equal(again.players.length,10);
 assertPrivate(again);
 const publicView=await api.get(r.code,null);if(publicView.ok)assertPrivate(publicView.body);
 const invalidView=await api.get(r.code,"bogus-token");if(invalidView.ok)assertPrivate(invalidView.body);
 const second=await room(api,"word",4);
 bad(await send(api,second,r.phones[3],"start",undefined,second.s.epoch),"cross-room token");
 bad(await api.action({action:"publish",code:r.code,snapshot:makeSnapshot(full,"prompt"),ackThrough:0},r.host.token),"phone cannot publish");
});
test("LAN closest: simultaneous individual numeric inputs, duplicate/stale/secret isolation and cumulative ack",async t=>{
 const api=await setup(t),r=await room(api,"closest",4);
 let active=await start(api,r,"prompt",{unit:"сек.",numericSubmitted:[],mayReveal:true,correct:SECRET,answer:SECRET,guesses:{x:SECRET}});
 for(const p of r.phones)assertPrivate(await phoneState(api,r,p));
 bad(await send(api,r,r.host,"numeric","not number",active.epoch),"bad numeric");
 bad(await send(api,r,r.host,"numeric","1e-99999",active.epoch),"nonzero underflow must not lock player");
 bad(await send(api,r,r.host,"numeric","-1e-99999",active.epoch),"negative underflow must not lock");
 bad(await send(api,r,null,"numeric","1000",active.epoch),"unauthenticated numeric");
 bad(await send(api,r,{token:r.tv.token},"numeric","1000",active.epoch),"TV token not a player");
 const races=await Promise.all(r.phones.map((p,i)=>send(api,r,p,"numeric",String(3600+i),active.epoch)));
 races.forEach((v,i)=>good(v,"concurrent numeric "+i));
 await send(api,r,r.phones[0],"numeric","999",active.epoch); // rejection or idempotent no-op; assert exactly 4 queued inputs below
 const q=await tvState(api,r),inputs=q.actions.filter(a=>a.kind==="numeric");assert.equal(inputs.length,4);
 assert.equal(new Set(inputs.map(a=>a.playerId)).size,4);assert.equal(new Set(inputs.map(a=>a.seq)).size,4);
 assert(inputs.every(a=>a.epoch===active.epoch));
 // The public and phone GET endpoints cannot read TV-only raw guesses.
 for(const token of [null,r.host.token,r.phones[2].token])assertPrivate(good(await api.get(r.code,token)));
 if(process.env.RUBOX_CLASSIC_HANDLER_TEST){bad(await api.get(r.code,r.tv.token,"192.168.10.20"),"TV state token cannot be used from LAN");bad(await api.action({action:"publish",code:r.code,snapshot:makeSnapshot(q,"revealed"),ackThrough:highestSeq(q)},r.tv.token,"192.168.10.20"),"remote TV publish");}
 for(const p of r.phones)assertPrivate(await phoneState(api,r,p));
 bad(await send(api,r,r.phones[2],"reveal",undefined,active.epoch),"nonhost reveal");
 const ack=highestSeq(q);
 const consumed=await publish(api,r,makeSnapshot(q,"prompt",{epoch:active.epoch,numericSubmitted:[],mayReveal:true}),ack);
 assert.equal(consumed.actions.length,0);bad(await send(api,r,r.host,"numeric","123",active.epoch),"acknowledged one-shot remains locked");
 const reveal=await publish(api,r,makeSnapshot(q,"revealed",{players:q.players.map((p,i)=>({id:p.id,name:p.name,score:i===0?100:0})),result:"3600",canNext:true}),ack);
 bad(await send(api,r,r.host,"numeric","3600",active.epoch),"stale epoch");
 const q2=await tvState(api,r);assert.equal(q2.actions.length,0);assert.equal(q2.players[0].score,100);
 let reconnected=await phoneState(api,r,r.phones[0]);assert.equal(reconnected.me.id,playerId(r.phones[0]));assert.equal(reconnected.players[0].score,100);
 await api.action({action:"publish",code:r.code,snapshot:makeSnapshot(q,"prompt",{epoch:active.epoch}),ackThrough:0},r.tv.token);
 const after=await tvState(api,r);assert.equal(after.epoch,reveal.epoch,"stale TV publish rolled back epoch");assert.equal(after.phase,reveal.phase);assert.equal(after.players[0].score,100);
});
test("LAN quiz: valid choice only, one per player and no correct option/raw choice before reveal",async t=>{
 const api=await setup(t),r=await room(api,"quiz",5);
 const active=await start(api,r,"prompt",{options:["А","Б","В","Г"],quizSubmitted:[],mayReveal:true,correct:SECRET,answer:SECRET});
 bad(await send(api,r,r.phones[0],"quiz-choice",4,active.epoch),"out-of-range choice");
 const race=await Promise.all([send(api,r,r.phones[1],"quiz-choice",1,active.epoch),send(api,r,r.phones[1],"quiz-choice",2,active.epoch)]);
 assert(race.some(v=>v.ok),"at least one concurrent submission must be accepted");
 for(const p of r.phones)assertPrivate(await phoneState(api,r,p));
 const q=await tvState(api,r);assert.equal(q.actions.filter(a=>a.kind==="quiz-choice").length,1);
});
test("LAN word: player turn, valid letter, one pending guess, new epoch and host-only advance",async t=>{
 const api=await setup(t),r=await room(api,"word",4);
 const active=await start(api,r,"prompt",{turn:playerId(r.phones[0]),wordMask:"□□□",guessed:[],answer:SECRET,mayReveal:true});
 bad(await send(api,r,r.phones[1],"letter","А",active.epoch),"out of turn");
 bad(await send(api,r,r.host,"letter","AB",active.epoch),"invalid letter");
 good(await send(api,r,r.host,"letter","А",active.epoch));
 const q=await tvState(api,r);assert.equal(q.actions.filter(a=>a.kind==="letter").length,1);
 const next=await publish(api,r,makeSnapshot(q,"prompt",{turn:playerId(r.phones[1]),wordMask:"□□□",guessed:["А"],mayReveal:true}),highestSeq(q));
 bad(await send(api,r,r.host,"letter","Б",active.epoch),"stale turn");
 bad(await send(api,r,r.phones[2],"reveal",undefined,next.epoch),"nonhost reveal");
 good(await send(api,r,r.phones[1],"solve","ТЕСТ",next.epoch));
});
test("LAN popular: no team entities, hidden answer text/points and turn gating",async t=>{
 const api=await setup(t),r=await room(api,"popular",4);
 const active=await start(api,r,"prompt",{turn:playerId(r.host),popularRows:[{rank:1,text:SECRET,points:999,revealed:false}],bank:0,mayReveal:true});
 const s=await phoneState(api,r,r.phones[2]);assertPrivate(s);
 assert(!JSON.stringify(s).includes('"teams"'));assert.equal(s.players.length,4);
 const row=s.snapshot.popularRows[0];assert(!row.text,"hidden row text leaked");assert(!row.points,"hidden row score leaked");
 bad(await send(api,r,r.phones[2],"popular","Ответ",active.epoch),"wrong turn");
 bad(await send(api,r,r.host,"popular","!!!",active.epoch),"punctuation-only guess must not lock player");
 good(await send(api,r,r.host,"popular","Ответ",active.epoch));
 const q=await tvState(api,r);assert.equal(q.actions.filter(a=>a.kind==="popular").length,1);
});
test("LAN board: selection, buzz lock, secret answer, judge only host",async t=>{
 const api=await setup(t),r=await room(api,"board",4);
 const active=await start(api,r,"board",{turn:playerId(r.host),board:[{name:"Тема",questions:[{points:100,used:false,answer:SECRET,question:SECRET}]}]});
 for(const p of r.phones)assertPrivate(await phoneState(api,r,p));
 good(await send(api,r,r.host,"board-select",{category:0,question:0},active.epoch));
 const q=await tvState(api,r);
 const prompt=await publish(api,r,makeSnapshot(q,"prompt",{question:"Открытый вопрос",mayReveal:true,buzzPlayer:null,answer:SECRET}),highestSeq(q));
 const race=await Promise.all(r.phones.slice(1,3).map(p=>send(api,r,p,"board-buzz",undefined,prompt.epoch)));
 assert.equal(race.filter(v=>v.ok).length,1,"first buzzer only");
 const buzz=await tvState(api,r),winner=buzz.actions.find(a=>a.kind==="board-buzz");assert(winner);
 const buzzer=r.phones.find(p=>playerId(p)===winner.playerId),outsider=r.phones.find(p=>!stateOf(p).me.host&&playerId(p)!==winner.playerId);
 const selected=await publish(api,r,makeSnapshot(buzz,"prompt",{question:"Открытый вопрос",buzzPlayer:winner.playerId,mayReveal:true}),highestSeq(buzz));
 bad(await send(api,r,outsider,"board-answer","Жульничество",selected.epoch),"answer from non-buzzer");
 good(await send(api,r,buzzer,"board-answer","Ответ игрока",selected.epoch));
 bad(await send(api,r,outsider,"board-judge",{correct:true},selected.epoch),"nonhost judge");
 const answer=await tvState(api,r),judge=await publish(api,r,makeSnapshot(answer,"revealed",{question:"Открытый вопрос",buzzPlayer:winner.playerId,canJudge:true,boardAnswer:SECRET,canNext:false}),highestSeq(answer));
 assert.equal((await phoneState(api,r,buzzer)).snapshot.boardAnswer,SECRET);
 assert.equal((await phoneState(api,r,r.host)).snapshot.boardAnswer,SECRET);
 assertPrivate(await phoneState(api,r,outsider));
 good(await send(api,r,r.host,"board-judge",{correct:true},judge.epoch));
});

test("LAN avatar identity: game-specific immutable ownership after start and stable reconnect",async t=>{
 const api=await setup(t),r=await room(api,"word",1);
 const explicit=good(await api.action({action:"join",code:r.code,name:names[1],avatarId:"word-10"}));r.phones.push(explicit);
 assert.equal(stateOf(explicit).me.avatarId,"word-10");
 bad(await api.action({action:"join",code:r.code,name:"QA Чужой",avatarId:"word-10"}),"join claimed avatar");
 for(let i=2;i<4;i++)r.phones.push(good(await api.action({action:"join",code:r.code,name:names[i]})));
 const current=await tvState(api,r),ids=current.players.map(p=>p.avatarId);assert(ids.every(id=>/^word-(?:0[1-9]|10)$/.test(id)));assert.equal(new Set(ids).size,4);
 const p=r.phones[1],pid=playerId(p),claimed=ids[0],free=Array.from({length:10},(_,i)=>"word-"+String(i+1).padStart(2,"0")).find(id=>!ids.includes(id));
 bad(await api.action({action:"avatar-select",code:r.code,avatarId:claimed},p.token),"claimed avatar");
 bad(await api.action({action:"avatar-select",code:r.code,avatarId:"quiz-01"},p.token),"foreign game avatar");
 bad(await api.action({action:"avatar-select",code:r.code,avatarId:free},r.tv.token),"TV token cannot change player avatar");
 good(await api.action({action:"avatar-select",code:r.code,avatarId:free},p.token),"authenticated player changes own avatar");
 await api.action({action:"avatar-select",code:r.code,avatarId:free,playerId:playerId(r.host)},p.token); // reject or no-op; cannot change another identity
 const same=await phoneState(api,r,p);assert.equal(same.me.id,pid);assert.equal(same.me.avatarId,free);assert.equal(same.players.find(x=>x.id===playerId(r.host)).avatarId,claimed);
 assert.equal(same.players.find(x=>x.id===pid).avatarId,free);assert.equal(new Set(same.players.map(x=>x.avatarId)).size,4);
 const fresh=await tvState(api,r);good(await send(api,r,r.host,"start",undefined,fresh.epoch));bad(await api.action({action:"avatar-select",code:r.code,avatarId:ids[1]},p.token),"avatar change after start queued");
 const startq=await tvState(api,r),intro=await publish(api,r,makeSnapshot(startq,"intro"),highestSeq(startq));
 bad(await api.action({action:"avatar-select",code:r.code,avatarId:ids[1]},p.token),"avatar change after lobby");
 const reconnected=await phoneState(api,r,p);assert.equal(reconnected.me.id,pid);assert.equal(reconnected.me.avatarId,free);
});
