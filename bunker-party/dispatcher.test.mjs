import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdtempSync,readFileSync,rmSync,writeFileSync,cpSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {withDispatcher,dispatchLine} from './dispatcher.mjs';
import {readPCM16,createBankTTS} from './voice-bank.mjs';
import {bake} from './voicebox-bake.mjs';
import clips from "./dispatcher.json" with {type:"json"};
import {scenario} from "./scenario.mjs";

const root=fileURLToPath(new URL("./voicebank/",import.meta.url));
const silence={split:()=>null,render:async()=>null};
const sha=x=>createHash("sha256").update(x).digest("hex");
test('real dispatcher WAVs, matching TV captions, no speech during defense or player turns',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'legacy-dispatcher-'));cpSync(join(root,'dispatcher'),join(dir,'dispatcher'),{recursive:true});
  const bank=withDispatcher(silence,dir),tts=createBankTTS({bank});
  tts.setEnabled(true,true);
  for(const [id,{text,sha256}] of Object.entries(clips)){
    const wav=await bank.render(text);
    assert.ok(wav,id);assert.equal(sha(wav),sha256);
    const {rate,pcm}=readPCM16(wav);
    assert.equal(rate,24000);assert.ok(pcm.length/48000>1&&pcm.length/48000<8,id);
    tts.offer({id,phaseId:"s",text});
    await new Promise(resolve=>setImmediate(resolve));
    const tv=tts.status({tv:true});assert.equal(tv.captionText,text);assert.equal(tv.cueId,id);
    assert.deepEqual(tts.media(tv.mediaId,{tv:true}),wav);
    assert.equal(tts.media(tv.mediaId),null);
  }
  tts.close();
  rmSync(dir,{recursive:true,force:true});
  assert.equal(bank.line("bunker.vote.defense",{}),undefined);
  assert.equal(bank.line("bunker.reveal.card-open",{}),undefined);
  assert.equal(withDispatcher(silence,join(root,"absent")).line("bunker.vote.tie",{}),undefined);
  assert.equal(dispatchLine("bunker.intro.briefing",{config:{newYear:true}}),"new-year");
  const talks=new Set();
  for(let round=1;round<=5;round++)talks.add(bank.line("bunker.discussion.open",{round,hasVote:true}));
  assert.equal(talks.size,5);
  for(let n=0;n<3;n++)assert.equal(bank.line("bunker.vote.open",{results:Array(n)}),clips["vote-"+(n+1)].text);
});
test('eight winter challenges use their own recordings and preserve full visible questions',()=>{
  const dir=mkdtempSync(join(tmpdir(),'legacy-winter-'));cpSync(join(root,'dispatcher'),join(dir,'dispatcher'),{recursive:true});
  const questions=new Set(),bank=withDispatcher(silence,dir);
  for(let i=1;i<=8;i++){
    const id="ny0"+i,config={newYear:true,audience:"adult"};
    const s=scenario(5,42,id,config).scenario;
    assert.ok(s.finalChallenge.endsWith("?"));
    assert.ok(s.finalChallenge.startsWith(bank.line("bunker.final.threat",{config,scenario:s})));
    questions.add(s.finalChallenge);
  }
  assert.equal(questions.size,8);rmSync(dir,{recursive:true,force:true});
});
test("offline Voicebox workflow submits only source lines, resumes clips and packs before launch",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"shlyuz-bake-"));
  const text=["Открыта карта.","Остался один шаг."];
  const manifest=join(dir,"test.json");
  writeFileSync(manifest,JSON.stringify({segments:text.map(s=>({id:sha(s),text:s,renderText:s,audioId:sha(s),pauseMs:80}))}));
  const wav=readFileSync(join(root,"dispatcher","sealed.wav"));
  const profiles=[],sent=[],uploads=[];
  const api=createServer(async(req,res)=>{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const data=Buffer.concat(chunks).toString();
    if(req.url==="/profiles"&&req.method==="GET")return res.end(JSON.stringify(profiles));
    if(req.url==="/profiles"){
      profiles.push({id:"test",sample_count:0,...JSON.parse(data)});
      return res.end(JSON.stringify(profiles[0]));
    }
    if(req.url==="/profiles/test/samples"){
      uploads.push(data);profiles[0].sample_count=1;return res.end("{}");
    }
    if(req.url==="/v1/audio/speech"){
      sent.push(JSON.parse(data));return res.end(wav);
    }
    res.writeHead(404);res.end();
  });
  t.after(()=>{api.close();rmSync(dir,{recursive:true,force:true})});
  await new Promise(resolve=>api.listen(0,"127.0.0.1",resolve));
  const options={create:true,port:api.address().port,out:dir,manifest};
  const trial=await bake({...options,limit:1});
  assert.equal(trial.ready,false);
  const ready=await bake(options);
  assert.equal(ready.ready,true);assert.equal(ready.rendered,1);
  assert.equal(profiles.length,1);assert.equal(profiles[0].language,"ru");
  assert.equal(uploads.length,1);assert.ok(uploads[0].includes(clips.sealed.text));
  assert.ok(uploads[0].includes('name="file"')&&uploads[0].includes('name="reference_text"'));
  assert.ok(sent.every(r=>r.voice==="test"&&r.response_format==="wav"));
  assert.deepEqual(sent.map(r=>r.input),text);
  api.close();
  const fallback={split:()=>[],render:async()=>Buffer.from("factory")};
  const missing=withDispatcher(fallback,root,join(dir,"missing"));
  assert.equal(missing.split(text[0]),null);
  assert.equal(await missing.render(text[0]),null);
  assert.equal(missing.available,false);
  assert.equal(await missing.render(clips.sealed.text),null);
  const offline=withDispatcher(fallback,root,ready.bank);
  assert.deepEqual(readPCM16(await offline.render(text.join(" "))).pcm.length,readPCM16(wav).pcm.length*2+3840);
  assert.equal(await offline.render("Нет в банке"),null);
  writeFileSync(join(ready.bank,"voice-0000.bin"),"broken");
  assert.equal(await offline.render(text[0]),null);
});
