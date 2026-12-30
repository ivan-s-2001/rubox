import test from "node:test";
import assert from "node:assert/strict";
import {createNarrator} from "./ai-host.mjs";
import {normalizedCatalogue} from "./content/card-definitions.mjs";
import {generatePlan,createSegmenter,normalize} from "./voice-bank-plan.mjs";
import {pathToFileURL,fileURLToPath} from "node:url";
import {join} from "node:path";
const root=process.env.BUNKER_AI_TEST_ROOT||fileURLToPath(new URL("./",import.meta.url));
const plan=generatePlan(root),split=createSegmenter(plan),byId=new Map(plan.segments.map(x=>[x.id,x]));
const missing=new Set();let cues=0;
function check(text){cues++;const ids=split(text);if(!ids){missing.add(text);return;}assert.equal(ids.map(id=>byId.get(id).text).join(" "),normalize(text));}
test("every supported catastrophe, 4–16 players, 24 generated seeds and current visible discovery each stage",async()=>{
 const {scenario}=await import(pathToFileURL(join(root,"scenario.mjs")));
 const {scenarioIdsFor}=await import(pathToFileURL(join(root,"audience.mjs")));
 for(const audience of ["family","adult"])for(const id of scenarioIdsFor(audience))for(let count=4;count<=16;count++)for(let seed=1;seed<=24;seed++){
  const g=scenario(count,seed,id,{audience,secret:seed%2===0,risk:true,damage:true}),players=Array.from({length:count},(_,i)=>({id:"p"+i,alive:true,revealed:[]}));
  const n=createNarrator({enabled:true,cooldownMs:0,onCue:c=>check(c.spokenText)});
  const base={gameId:"one",rounds:5,capacity:Math.floor(count/2),players,config:{audience},scenario:g.scenario};
  n.observe({...base,phase:"intro",phaseId:"c",introBeat:"catastrophe"});
  n.observe({...base,phase:"intro",phaseId:"s",introBeat:"shelter"});
  for(let round=1;round<=5;round++)n.observe({...base,phase:"round",phaseId:"r"+round,round,discoveries:g.stages.slice(0,round),hasVote:round>1,schedule:[0,1,1,1,2]});
  n.close();
 }
 if(missing.size)console.log("MISSING",missing.size,[...missing].slice(0,20));
 assert.equal(missing.size,0);console.log("exact cues segmented",cues);
});
test("whole 4/5/16 games, family/adult, many seeds through authoritative public engine; no missing custom nickname claim",async()=>{
 const {table,step}=await import(pathToFileURL(join(root,"demo.mjs")));
 for(const count of [4,5,16])for(const audience of ["family","adult"])for(let seed=1;seed<=8;seed++){
  const t=table(count,{audience},seed),n=createNarrator({enabled:true,cooldownMs:0,onCue:c=>check(c.spokenText)});
  for(let i=0;i<500;i++){n.observe(t.show());if(t.g.phase==="final")break;step(t);}
  assert.equal(t.g.phase,"final");n.close();
 }
 if(missing.size)console.log("MISSING",missing.size,[...missing].slice(0,20));
 assert.equal(missing.size,0);assert.equal(split("Привет, произвольный ник Икс."),null);console.log("exact cues segmented total",cues);
});
test("every allowed actual card announcement, every ability title and all rule page variants segment exactly",async()=>{
 const {familyPack,adultPack}=await import(pathToFileURL(join(root,"audience.mjs")));
 const {abilityMeta}=await import(pathToFileURL(join(root,"ability-catalog.ts")));
 const {rulesGuidePages}=await import(pathToFileURL(join(root,"rules-guide.mjs")));
 const {default:classic}=await import(pathToFileURL(join(root,"classic.json")),{with:{type:"json"}});
 for(const audience of ["family","adult"]){
  const pack=normalizedCatalogue(audience==="family"?familyPack(classic):adultPack(classic));
  for(const category of pack.categories)for(const card of category.cards){
   const c={...card,categoryId:category.id,title:category.title,revealed:true};
   const v={gameId:"one",round:1,rounds:5,capacity:2,config:{audience},players:[{id:"p1",alive:true,revealed:[c]}],phase:"reveal",phaseId:"open",speakerStage:"announcing",activeId:"p1",lastRevealed:{playerId:"p1",card:c}};
   const n=createNarrator({enabled:true,cooldownMs:0,onCue:x=>check(x.spokenText)});n.observe(v);assert.equal(n.snapshot().cue.cueKey,"bunker.reveal.card-open");n.close();
  }
  for(const kind of Object.keys(abilityMeta)){
   const v={gameId:"one",round:2,rounds:5,capacity:2,config:{audience},players:[],phase:"discussion",phaseId:"d",eligible:4,submitted:0};
   const n=createNarrator({enabled:true,cooldownMs:0,onCue:x=>check(x.spokenText)});n.observe(v);n.observe({...v,lastAbility:{id:"event",kind,round:2,title:abilityMeta[kind].title}});assert.equal(n.snapshot().cue.cueKey,"bunker.ability.used");n.close();
  }
  for(let total=4;total<=16;total++)for(const pace of ["fast","standard"])for(const campVotes of [true,false])for(const specialMode of ["mixed","abilities"]){
   const config={audience,pace,campVotes,specialMode};const pages=rulesGuidePages(config,total);const n=createNarrator({enabled:true,cooldownMs:0,onCue:x=>check(x.spokenText)});
   for(let i=0;i<pages.length;i++)n.observe({gameId:"one",phase:"rules",phaseId:"r"+i,round:0,rounds:5,config,capacity:Math.floor(total/2),players:Array.from({length:total},(_,i)=>({id:"p"+i,alive:true})),rulesGuide:{...pages[i],page:i+1,total:pages.length}});
   n.close();
  }
 }
 if(missing.size)console.log("MISSING",missing.size,[...missing].slice(0,20));
 assert.equal(missing.size,0);console.log("exact cues segmented total",cues);
});
