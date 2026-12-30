import test from "node:test";
import assert from "node:assert/strict";
import {startServer} from "./runtime.mjs";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("./public/",import.meta.url));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function client(base,screen="mobile"){
 let cookie="";
 return async (a,expected=200)=>{
  const headers={"X-Screen":screen};if(cookie)headers.Cookie=cookie;if(a){headers.Origin=base;headers["Content-Type"]="application/json";}
  const r=await fetch(base+"/api",{method:a?"POST":"GET",headers,body:a?JSON.stringify(a):undefined});
  const c=r.headers.get("set-cookie");if(c)cookie=c.split(";")[0];const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data;
 };
}
for(const n of [4,5,16])test("HTTP one human + "+(n-1)+" server bots",{concurrency:true,timeout:240000},async()=>{
 const server=await startServer({port:0,root});const base="http://127.0.0.1:"+server.port;
 try{
  const human=client(base),stranger=client(base),tv=client(base,"tv");let v=await human();
  const cmd=async(type,x={})=>v=await human({type,phaseId:v.phaseId,...x});
  await cmd("join",{value:"Тестировщик",avatar:1});const id=v.mine;await cmd("bot-fast",{value:true});
  await stranger({type:"bot-add",phaseId:v.phaseId,count:1},400);
  await stranger({type:"join",phaseId:v.phaseId,value:"Подделка",avatar:2,bot:true},400);
  await cmd("bot-add",{count:n-1});assert.equal(v.roster.length,n);const bots=v.roster.filter(p=>p.bot===true);assert.equal(bots.length,n-1);assert.equal(new Set(v.roster.map(p=>p.avatar)).size,n);
  await human({type:"transfer",phaseId:v.phaseId,targetId:bots[0].id},400);
  await human({type:"bot-add",phaseId:v.phaseId,count:16},400);
  await cmd("bot-remove",{targetId:bots.at(-1).id});assert.equal(v.roster.length,n-1);await cmd("bot-add",{count:1});
  // This is a headless mechanics test, not a TV playback simulation.
  await cmd("narration",{value:false});await cmd("ready",{value:true});await cmd("start");
  await human({type:"bot-add",phaseId:v.phaseId,count:1},400);
  await cmd("rule-skip");let turns=0,snapshot;const storyResults=new Set(),prepared=new Map();
  const start=Date.now();
  while(Date.now()-start<210000){
   v=await human();snapshot=await tv();assert(!snapshot.me);assert.equal(v.mine,id);assert(v.roster.filter(p=>p.bot).every(p=>p.online));assert.equal(v.leader,id);
   if(v.phase==="final")break;
   const me=v.me;
   try{
    if(v.phase==="reveal"){
      if(me.canReveal){const c=me.cards.find(c=>!c.revealed&&(v.round!==1||c.categoryId==="profession"));await cmd("reveal",{cardId:c.id});turns++;}
      else if(me.canBeginSpeech)await cmd("begin-speech");
      else if(me.canDone)await cmd("done");
    }else if(v.phase==="discussion"){
      if(me.canReady&&!v.players.find(p=>p.id===id).ready)await cmd("ready",{value:true});
      else if(v.eligible>0&&v.submitted===v.eligible)await cmd("advance");
    }else if(v.phase==="story-prepare"){
      const offered=me.storyContributionOptions?.[0];
      if(offered)await cmd("story-contribute",{targetId:offered.optionId,cardId:offered.cardId});
      else{
        const at=prepared.get(v.phaseId)??Date.now();prepared.set(v.phaseId,at);
        if(Date.now()-at>1500)await cmd("advance");
      }
    }else if(v.phase==="story-vote"){
      if(me.canStoryVote)await cmd("story-vote",{targetId:v.story.ballot.options.find(o=>o.enabled).id});
    }else if(v.phase==="story-result"){
      storyResults.add(v.phaseId);await cmd("advance");
    }else if(["vote","runoff"].includes(v.phase)){
      if(me.canVote)await cmd("vote",{targetId:v.candidates.find(x=>x!==id)});
    }else if(v.phase==="threat"){
      if(me.canAdvise)await cmd("advice",{value:"Проверим запасы"});
      else if(v.submitted===v.eligible)await cmd("advance");
    }else await cmd("advance");
   }catch(e){if(!/этап|Голосование|готовых|недоступно/.test(String(e)))throw e;}
   await wait(100);
  }
  assert.equal(v.phase,"final");assert.equal(v.survivors.length,Math.floor(n/2));assert(turns>0);assert.equal(storyResults.size,3);assert.equal(v.story.decisions.length,2);await cmd("lobby");assert.equal(v.roster.filter(p=>p.bot).length,n-1);
  console.log(n,"total",Date.now()-start,"ms; human turns",turns);
 }finally{await server.close();}
});
