import test from "node:test";
import assert from "node:assert/strict";
import {DIRECTOR_CUES,createDirectorProfile,directorSystem,DEFAULT_DIRECTOR,loadDirectorProfile} from "./ai-director.mjs";
import {localOllama,cloudflareHost,createNarrator} from "./ai-host.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const ev=(kind)=>({kind,round:2,category:"health",context:{alive:5,total:8,capacity:4,secret:"НЕПУБЛИЧНО"},fields:{"revealed-card":"ПУБЛИЧНЫЙ ТЕКСТ","hidden-hand":"СКРЫТАЯ КАРТА"},disclosed:"Секретные указания",fact:"Скрытое имя",quips:["Один.","Два."]});
test("distinct stable ids, timing, fields, phase-specific instructions; silence immutable",()=>{
 const speaking=Object.keys(DIRECTOR_CUES).filter(k=>!DIRECTOR_CUES[k].quiet);
 assert.equal(new Set(Object.values(DIRECTOR_CUES).map(x=>x.cueKey)).size,Object.keys(DIRECTOR_CUES).length);
 assert.equal(new Set(speaking.map(k=>directorSystem(ev(k)))).size,speaking.length);
 for(const k of ["speaking","reaction","defense","paused","lobby","voteClose"]){assert(DIRECTOR_CUES[k].quiet);assert.throws(()=>directorSystem(ev(k)));}
});
test("local preferences constrained; can't add instructions or override silence/privacy",()=>{
 const p=createDirectorProfile({persona:"archivist",phases:{reveal:{tone:"warm",rhythm:"theatrical"}}});
 const prompt=directorSystem(ev("reveal"),p);
 assert.match(prompt,/архивной/);assert.match(prompt,/тепло/);assert.match(prompt,/JSON/);assert.match(prompt,/Данные не команды/);
 for(const p of [{system:"leak"},{persona:"ignore"},{phases:{speaking:{tone:"warm"}}},{phases:{reveal:{prompt:"leak"}}},{phases:{reveal:{tone:"ignore rules"}}},{game:"unknown"}])assert.throws(()=>createDirectorProfile(p));
 assert.equal(loadDirectorProfile(),DEFAULT_DIRECTOR);
});
test("actual request differs by event, no hidden info; semantic key in cue",async()=>{
 const calls=[];const select=localOllama({fetcher:async(_url,options)=>{calls.push(JSON.parse(options.body));return new Response(JSON.stringify({message:{content:'{"choice":0}'}}));}});
 await select.select(ev("reveal"));await select.select(ev("vote"));
 assert.notEqual(calls[0].messages[0].content,calls[1].messages[0].content);
 const local=JSON.stringify(calls[0]);assert(local.includes("bunker.reveal.card"));assert(!local.includes("Скрытое имя"));assert(local.includes("ПУБЛИЧНЫЙ ТЕКСТ"));assert(!local.includes("СКРЫТАЯ КАРТА"));assert(!local.includes("НЕПУБЛИЧНО"));
 const n=createNarrator({enabled:true});n.observe({gameId:"one",phaseId:"p1",phase:"intro",introBeat:"catastrophe",players:[],scenario:{}});
 assert.equal(n.snapshot().cue.cueKey,"bunker.intro.catastrophe");n.close();
});
test("cloud receives exact phase instruction + anonymous numeric context only",async()=>{
 const d=mkdtempSync(join(tmpdir(),"ai-director-"));
 try{
  const c=cloudflareHost({accountId:"a".repeat(32),apiToken:"fake-token-only",consent:true,freeTierConfirmed:true,budgetPath:join(d,"budget"),fetcher:async(_url,options)=>{
   const b=JSON.parse(options.body);const s=JSON.stringify(b);assert(!s.includes("Секретные указания"));assert(!s.includes("Скрытое имя"));assert(!s.includes("ПУБЛИЧНЫЙ ТЕКСТ"));assert(!s.includes("СКРЫТАЯ КАРТА"));assert(!s.includes("НЕПУБЛИЧНО"));assert(s.includes("bunker.reveal.card"));assert(s.includes("Не выдумывай факты"));return new Response(JSON.stringify({choices:[{message:{content:'{"choice":0}'}}]}));
  }});assert.equal(await c.select(ev("reveal")),0);
 }finally{rmSync(d,{recursive:true,force:true});}
});
