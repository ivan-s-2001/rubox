import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,chmodSync,rmSync,mkdirSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {publishDuty,BRANCH} from './publish-duty.mjs';
import {loadPlan,sha,pickVariant,verifyEvents} from './duty-catalog.mjs';
import {bake} from './bake.mjs';
import {verifyDuty} from './verify-duty.mjs';
import {wavPCM16} from './voice-bank.mjs';
// Synthetic fixture solely for tests. Never ship this audio or call production Voicebox.
const pcm=Buffer.alloc(8000*2/4);for(let n=0;n<pcm.length/2;n++)pcm.writeInt16LE(Math.round(1000*Math.sin(n/10)),n*2);const wav=wavPCM16(pcm,8000);
const segment=(text,renderText=text)=>({id:sha(text),text,renderText,audioId:sha(renderText),pauseMs:220});
test('mock Voicebox, resume, event folders, exact packed verification, mode separation, tamper rejection',async()=>{
 const root=mkdtempSync(join(tmpdir(),'duty-test-')),m=join(root,'manifest.json'),c=join(root,'catalog.json');
 let calls=0;
 const server=createServer((req,res)=>{if(req.url==='/profiles'){res.setHeader('content-type','application/json');res.end(JSON.stringify([{id:'mock-profile'}]));}
 else if(req.url==='/v1/audio/speech'){calls++;req.resume();res.setHeader('content-type','audio/wav');res.end(wav);}
 else {res.statusCode=404;res.end();}});
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  writeFileSync(m,JSON.stringify({segments:[segment('Базовая реплика.'),segment('Другая реплика.')]}));
  const family=[segment('Начинайте обсуждение.'),segment('Слово вам.')],adult=[segment('Обсуждайте, пока двери открыты.')];
  writeFileSync(c,JSON.stringify({version:1,pools:{'bunker.discussion.open':{family,adult}}}));
  const plan=loadPlan(m,c);assert.equal(plan.segments.length,5);
  assert.equal(pickVariant(plan,'bunker.discussion.open',{mode:'family',rng:()=>0}).text,family[0].text);
  assert.equal(pickVariant(plan,'bunker.discussion.open',{mode:'family',recentIds:[family[0].id],rng:()=>0}).text,family[1].text);
  assert.equal(pickVariant(plan,'bunker.discussion.open',{mode:'adult',rng:()=>0}).text,adult[0].text);
  assert.equal(pickVariant(plan,'bunker.discussion.open',{mode:'bogus'}),null);
  const opts={out:join(root,'out'),profile:'mock-profile',port:server.address().port,manifest:m,catalog:c};
  const partial=await bake({...opts,limit:2});assert.equal(partial.ready,false);assert.equal(calls,2);
  assert.equal((await bake({...opts,limit:2})).ready,false);assert.equal(calls,2);
  const done=await bake(opts);assert.equal(done.ready,true);assert.equal(calls,5);
  assert.deepEqual(await verifyDuty(plan,done.bank),{segments:5,clips:5,eventWavs:3});
  assert.equal((await bake(opts)).bank,done.bank);assert.equal(calls,5);
  assert.equal((await bake({...opts,sampleAudioIds:[family[0].audioId],limit:1})).ready,false);assert.equal(calls,5);
  const remote=join(root,'remote.git'),seed=join(root,'seed'),clone=join(root,'clone'),remoteUrl=pathToFileURL(remote).href;
  const g=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  const originalEnv={...process.env};
  Object.assign(process.env,{GIT_AUTHOR_NAME:'Duty QA',GIT_AUTHOR_EMAIL:'duty-qa@example.invalid',GIT_COMMITTER_NAME:'Duty QA',GIT_COMMITTER_EMAIL:'duty-qa@example.invalid'});
  try{
   g(root,'init','--bare',remote);g(root,'init','-b',BRANCH,seed);
   writeFileSync(join(seed,'README.md'),'Test only.');g(seed,'add','README.md');g(seed,'commit','-m','test');g(seed,'push',remote,'HEAD:refs/heads/'+BRANCH);
   const hook=join(remote,'hooks','pre-receive');writeFileSync(hook,'#!/bin/sh\nexit 1\n');chmodSync(hook,0o755);
   await assert.rejects(publishDuty(plan,done.bank,clone,{remoteUrl}));rmSync(hook);
   const p=await publishDuty(plan,done.bank,clone,{remoteUrl});assert.equal(p.pushed,true);assert.equal(g(clone,'rev-parse','--is-shallow-repository'),'true');
   const changed=g(clone,'diff-tree','--no-commit-id','--name-only','-r',p.commit).split('\n');assert(changed.every(x=>x.startsWith('bunker-party/voicebank/duty/')));assert(changed.some(x=>x.includes('/events/')));
   assert.equal((await publishDuty(plan,done.bank,clone,{remoteUrl})).pushed,false);
   g(seed,'pull','--ff-only',remote,BRANCH);writeFileSync(join(seed,'README.md'),'External update.');g(seed,'add','README.md');g(seed,'commit','-m','External update');g(seed,'push',remote,'HEAD:refs/heads/'+BRANCH);
   const ff=await publishDuty(plan,done.bank,clone,{remoteUrl});assert.equal(ff.pushed,false);assert.equal(g(clone,'rev-parse','HEAD'),g(seed,'rev-parse','HEAD'));assert.equal(readFileSync(join(clone,'README.md'),'utf8'),'External update.');
   writeFileSync(join(clone,'DIRTY'),'must not be staged');await assert.rejects(publishDuty(plan,done.bank,clone,{remoteUrl}),/не чист/);
   rmSync(join(clone,'DIRTY'));
   const sources=join(seed,'tools','duty','voicebank');mkdirSync(sources,{recursive:true});
   writeFileSync(join(sources,'voice-bank.json'),readFileSync(m));
   writeFileSync(join(sources,'event-pools.json'),JSON.stringify({version:1,pools:{'bunker.discussion.open':{family:[...family,segment('Ещё одна новая фраза.')],adult}}}));
   g(seed,'add','tools/duty/voicebank');g(seed,'commit','-m','New source plan');g(seed,'push',remote,'HEAD:refs/heads/'+BRANCH);
   await assert.rejects(publishDuty(plan,done.bank,clone,{remoteUrl}),/Тексты в ветке обновились/);
   assert.equal(g(clone,'rev-parse','HEAD'),g(seed,'rev-parse','HEAD'));

  }finally{for(const k of ['GIT_AUTHOR_NAME','GIT_AUTHOR_EMAIL','GIT_COMMITTER_NAME','GIT_COMMITTER_EMAIL']){if(originalEnv[k]===undefined)delete process.env[k];else process.env[k]=originalEnv[k];}}
  const path=join(done.bank,'events',plan.pools['bunker.discussion.open'].family[0].file);
  writeFileSync(path,Buffer.alloc(100));assert.throws(()=>verifyEvents(plan,done.bank));
 }finally{await new Promise(r=>server.close(r));rmSync(root,{recursive:true,force:true});}
});
