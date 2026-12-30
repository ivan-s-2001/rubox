import test from 'node:test';
import assert from 'node:assert/strict';
import {table,step} from './demo.mjs';
import {rulesGuidePages} from './rules-guide.mjs';
import {createVoiceBank} from './voice-bank.mjs';
import {loadDutySelector} from './duty-pools.mjs';
import {createNarrator} from './ai-host.mjs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const dir=fileURLToPath(new URL('./voicebank/duty/',import.meta.url));
function until(t,phase){for(let i=0;i<320;i++){if(t.g.phase===phase)return;step(t)}throw Error(phase)}
for(const anonymousVote of [true,false])for(const n of [5,16])test(`${anonymousVote?'secret':'open'} ballot with ${n} players: public mode immutable and only correct target visibility`,()=>{
 const t=table(n,{anonymousVote,campVotes:true,specialMode:'off'});until(t,'vote');
 assert.equal(t.g.anonymousVote,anonymousVote);assert.equal(t.show().config.anonymousVote,anonymousVote);
 assert.throws(()=>t.send(null,'settings',{value:{anonymousVote:!anonymousVote}}));
 const voter=t.g.players[0].id,target=t.show().candidates.find(id=>id!==voter),observer=t.g.players.find(p=>p.id!==voter).id;
 assert.equal(t.show().players.find(p=>p.id===voter).ballotState,'pending');
 t.send(voter,'vote',{targetId:target});
 for(const viewer of [undefined,observer]){
  const view=t.show(viewer),p=view.players.find(p=>p.id===voter);
  assert.equal(p.ballotState,'submitted');assert.equal(p.ready,false);assert.equal(Object.hasOwn(p,'ballotTargetId'),!anonymousVote);if(!anonymousVote)assert.equal(p.ballotTargetId,target);
  assert(!Object.hasOwn(view,'votes'));assert(view.players.filter(x=>x.id!==voter).every(x=>!Object.hasOwn(x,'ballotTargetId')));
 }
 assert.equal(t.show(voter).me.voteTargetId,target);assert.equal(t.show(observer).me.voteTargetId,undefined);
 for(const q of t.g.players.slice(1))if(["vote","runoff"].includes(t.g.phase)&&t.show(q.id).me.canVote)t.send(q.id,"vote",{targetId:t.show().candidates.find(id=>id!==q.id)});
 const result=t.show().result;assert(result);assert.equal(Object.hasOwn(result,"openBallots"),!anonymousVote);
 if(!anonymousVote){assert.equal(result.openBallots.length,n);assert.deepEqual(result.openBallots[0],{voterId:voter,targetId:target});}

});
test('Open mode never announces a secret ballot; existing recorded Duty lines remain usable',()=>{
 const bank=createVoiceBank({manifestPath:join(dir,'voice-bank.json'),packPath:dir});const choose=loadDutySelector(dir,bank,{random:()=>0});
 for(const audience of ['family','adult'])for(const cue of ['bunker.vote.open','bunker.vote.tie'])for(let i=0;i<40;i++){
  const text=choose(cue,{config:{audience,anonymousVote:false}});assert(text);assert(!/тайн|скрыт|аноним|секрет|не узна/iu.test(text),text);assert(bank.split(text),text);
 }
 for(const audience of ['family','adult'])for(const campVotes of [true,false]){
  const config={audience,campVotes,anonymousVote:false,pace:'standard',specialMode:'off'},guide=rulesGuidePages(config,5).at(-1);
  assert.match(guide.lead,/Открытое/);assert.match(guide.items[0].text,/увидят все/);
  const host=createNarrator({enabled:true,natural:true,cooldownMs:0});host.observe({tv:true,config,phase:'rules',gameId:'test',phaseId:'rules-vote',rulesGuide:{...guide,page:4,total:4},players:Array.from({length:5},(_,i)=>({id:String(i),alive:true,revealed:[]}))});
  const cue=host.snapshot().cue;assert(cue);assert(!/тайн|скрыт|аноним/iu.test(cue.spokenText),cue.spokenText);assert(bank.split(cue.spokenText)||bank.split(cue.fallbackText),cue.spokenText);host.close();
 }
});
