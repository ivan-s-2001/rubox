import {readFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyDuty} from './tools/duty/verify-duty.mjs';
import {loadPlan} from './tools/duty/duty-catalog.mjs';
import {createVoiceBank,readPCM16,winterFallbackText,normalize} from './bunker-party/voice-bank.mjs';
import {withDispatcher} from './bunker-party/dispatcher.mjs';
import {createNarrator} from './bunker-party/ai-host.mjs';
import {familyPack,adultPack,familyTextAllowed} from './bunker-party/audience.mjs';
import {winterPack,winterScenarioIds,winterDiscoveryNotes} from './bunker-party/winter.mjs';
import {scenario} from './bunker-party/scenario.mjs';
import {table,step} from './bunker-party/demo.mjs';
import classic from './bunker-party/classic.json' with {type:'json'};
import legacy from './bunker-party/dispatcher.json' with {type:'json'};
const diagnostic=process.argv.includes('--pre-extension');
const root=resolve('bunker-party/voicebank'), custom=join(root,'duty');
if(process.env.SHLYUZ_VOICE_BANK||process.env.SHLYUZ_DUTY_ONLY)throw Error('QA requires published default; unset env');
const plan=loadPlan('tools/duty/voicebank/voice-bank.json','tools/duty/voicebank/event-pools.json');
const full=createVoiceBank({manifestPath:join(custom,'voice-bank.json'),packPath:custom});
const legacyHashes=new Set(Object.values(legacy).map(x=>x.sha256));
let factoryCalls=0; const factory={split(){factoryCalls++;return null},render(){factoryCalls++;return null}};
const bank=withDispatcher(factory,root);
const sha=b=>createHash('sha256').update(b).digest('hex');
const pools=JSON.parse(readFileSync(join(custom,'events','index.json'),'utf8')).pools;
const results={verified:null,categories:{},scenarios:{},runs:{},poolTests:{},legacy:[],captionOnly:[],detailsLost:[],wrongPools:[],errors:[],factoryCalls:0};
let currentV;let pending=[];
function onCue(c,v,group){
  const naturalText=c.spokenText||c.text;
  const fallbackText=v.config?.newYear===true?winterFallbackText(c,bank):c.fallbackText;
  const text=bank.line(c.cueKey,v,naturalText,fallbackText,c.cardVoice,c.fallbackText)??(!bank.split(naturalText)?fallbackText||naturalText:naturalText);
  const e={group,key:c.cueKey,mode:v.config?.audience,newYear:!!v.config?.newYear,scenario:v.scenario?.id,text,naturalText,fallbackText,card:c.cardVoice};
  if(c.cardVoice?.category&&!pools['bunker.reveal.prefix.'+c.cardVoice.category]?.[v.config?.audience]?.some(x=>text.startsWith(x.text+' ')))results.wrongPools.push(e);
  if(c.cardVoice?.detail&&!normalize(text).includes(normalize(c.cardVoice.detail)))results.detailsLost.push(e);
  if(c.cardVoice?.value&&!normalize(text).includes(normalize(c.cardVoice.value)))results.detailsLost.push({...e,missingValue:true});
  if(v.config?.newYear===true){let detail='';if(c.cueKey==='bunker.intro.catastrophe')detail=v.scenario?.description||'';else if(c.cueKey==='bunker.intro.shelter')detail=v.scenario?.shelterDescription||'';else if(c.cueKey==='bunker.round.open')detail=v.discoveryEntries?.find(x=>x.round===v.round)?.description||'';else if(c.cueKey==='bunker.final.threat')detail=v.scenario?.finalChallenge||'';if(detail&&!normalize(text).includes(normalize(detail)))results.detailsLost.push({...e,scenarioDetail:detail});}
  if(v.config?.audience==='family'&&!familyTextAllowed(text))results.errors.push({...e,why:'family filter'});
  pending.push(e);
}
async function verifyPending(){
 for(const e of pending){
  const g=results[e.groupKind||'runs'];
  const target=results.runs[e.group]??= {cues:0,voiced:0,legacy:0,captionOnly:0};target.cues++;
  try{const wav=await bank.render(e.text);if(!wav){target.captionOnly++;results.captionOnly.push(e);continue;}const {rate,pcm}=readPCM16(wav);if(rate!==24000||!pcm.length)throw Error('bad pcm');
   if(legacyHashes.has(sha(wav))){target.legacy++;results.legacy.push(e);}else target.voiced++;
  }catch(err){results.errors.push({...e,error:String(err)});}
 }
 pending=[];
}
function observe(n,v,g){currentV=v;n.observe(v)}
function narrator(g){return createNarrator({enabled:true,natural:true,cooldownMs:0,onCue:c=>onCue(c,currentV,g)})}
results.verified=await verifyDuty(plan,custom);console.log('VERIFY',JSON.stringify(results.verified));
const expected=diagnostic?{segments:3347,clips:3346,eventWavs:369}:{segments:3355,clips:3354,eventWavs:369};
if(JSON.stringify(results.verified)!==JSON.stringify(expected))throw Error('Incorrect bank size '+JSON.stringify(results.verified));
for(const [key,modes] of Object.entries(pools))for(const [mode,entries] of Object.entries(modes)){
 const expected=new Set(entries.map(x=>x.text));const used=new Set();let counts=entries.length; let last;
 for(let i=0;i<counts;i++){
  const t=bank.line(key,{config:{audience:mode},eligible:4,submitted:4});if(!expected.has(t)||t===last||used.has(t))results.wrongPools.push({key,mode,text:t});used.add(t);last=t;
 }
 results.poolTests[key+'|'+mode]={expected:counts,seen:used.size};
}
for(const audience of ['family','adult'])for(const winter of [false,true]){
 const pack0=audience==='family'?familyPack(classic):adultPack(classic);const pack=winter?winterPack(pack0,audience):pack0;
 let nCards=0;const g='cards/'+audience+'/'+(winter?'winter':'neutral');
 for(const category of pack.categories)for(const card of category.cards){
  if(winter&&!card.id.startsWith('ny-'))continue;
  nCards++;const c={...card,categoryId:category.id,title:category.title,revealed:true};
  const v={gameId:'one',round:1,rounds:5,capacity:2,config:{audience,newYear:winter},players:[{id:'p1',alive:true,revealed:[c]}],phase:'reveal',phaseId:'open',speakerStage:'announcing',activeId:'p1',lastRevealed:{playerId:'p1',card:c}};
  const n=narrator(g);observe(n,v,g);if(n.snapshot().cue?.cueKey!=='bunker.reveal.card-open')results.errors.push({why:'no card cue',group:g,card:card.id});n.close();
 }
 await verifyPending();results.categories[g]=nCards;console.log('CARDS',g,nCards,results.runs[g]);
}
for(const mode of ['family','adult'])for(const nPlayers of [5,16])for(const winter of [false,true]){
 const ids=winter?winterScenarioIds(mode):[undefined];
 const g='party/'+mode+'/'+nPlayers+'/'+(winter?'winter':'neutral');
 for(const id of ids){const t=table(nPlayers,{audience:mode,newYear:winter},42,id);const n=narrator(g);for(let i=0;i<500;i++){const v=t.show();observe(n,v,g);if(t.g.phase==='final')break;step(t)}if(t.g.phase!=='final')results.errors.push({why:'party not final',g,id});n.close();}
 await verifyPending();console.log('PARTIES',g,ids.length,results.runs[g]);
}
results.factoryCalls=factoryCalls;
console.log('RESULTS',JSON.stringify(results));
const expectedCards={'cards/family/neutral':360,'cards/family/winter':50,'cards/adult/neutral':540,'cards/adult/winter':60};
for(const [k,v] of Object.entries(expectedCards))if(results.categories[k]!==v||results.runs[k]?.cues!==v)throw Error('Incomplete card coverage '+k);
const expectedParties=Object.entries(results.runs).filter(([k])=>k.startsWith('party/'));
if(expectedParties.length!==8||expectedParties.some(([k,v])=>v.cues<43))throw Error('Incomplete game coverage');
const faults={legacy:results.legacy.length,captionOnly:results.captionOnly.length,detailsLost:results.detailsLost.length,wrongPools:results.wrongPools.length,errors:results.errors.length,factoryCalls:results.factoryCalls};
if(!diagnostic&&Object.values(faults).some(x=>x))throw Error('Duty coverage failure '+JSON.stringify(faults));
console.log('FINAL QA',diagnostic?'PRE-EXTENSION DIAGNOSTIC':'PASS',JSON.stringify(faults));
