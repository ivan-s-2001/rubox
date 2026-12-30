import {normalizedCatalogue} from './content/card-definitions.mjs';
import test from "node:test";
import assert from "node:assert/strict";
import {createNarrator} from "./ai-host.mjs";
import {familyTextAllowed} from "./audience.mjs";
import {table,step} from "./demo.mjs";
const v=(over={})=>({gameId:"one",phase:"discussion",phaseId:"same",round:2,rounds:5,capacity:2,players:[{id:"p1",name:"Лунный Кот",alive:true,revealed:[]}],config:{audience:"family"},eligible:4,submitted:0,hasVote:true,...over});
test("same-shot discussion/ability/all-ready do not cut audio; exact acknowledgement drains priority order",()=>{
 const cues=[],clears=[];const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0,onCue:x=>cues.push(x.id),onClear:()=>clears.push("clear")});
 n.observe(v());const first=n.snapshot().cue;assert.equal(first.cueKey,"bunker.discussion.open");
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2}}));
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2},submitted:4}));
 assert.equal(n.snapshot().cue.id,first.id);assert.equal(clears.length,0);assert.equal(cues.length,1);
 assert.equal(n.completeCue("wrong"),false);assert.equal(n.completeCue(first.id),true);
 const second=n.snapshot().cue;assert.equal(second.cueKey,"bunker.ability.used");assert.equal(clears.length,1);
 assert.equal(n.completeCue(first.id),false);assert.equal(n.completeCue(second.id),true);
 const third=n.snapshot().cue;assert.equal(third.cueKey,"bunker.discussion.ready");assert(n.completeCue(third.id));assert.equal(n.snapshot().cue,null);assert.equal(clears.length,3);n.close();
});
test("explicit scene change or player speech cancels active and discards queued stale comments",()=>{
 const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0});
 n.observe(v());const first=n.snapshot().cue;
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2}}));
 n.observe(v({phase:"vote",phaseId:"vote"}));assert.equal(n.snapshot().cue.cueKey,"bunker.vote.open");
 assert(!n.completeCue(first.id));n.completeCue(n.snapshot().cue.id);assert.equal(n.snapshot().cue,null);
 n.observe(v({phase:"reveal",phaseId:"speaking",speakerStage:"speaking"}));assert.equal(n.snapshot().cue,null);n.close();
});
test("natural card readout exact value, no duplicate prefix, optional quoted nickname, old fallback retained",()=>{
 const n=createNarrator({enabled:true,natural:true,nicknames:true,cooldownMs:0}),card={id:"card",title:"Профессия",categoryId:"profession",text:"Инженер-механик",revealed:true};
 n.observe(v({phase:"reveal",phaseId:"open",speakerStage:"announcing",activeId:"p1",players:[{id:"p1",name:"Лунный Кот",alive:true,revealed:[card]}],lastRevealed:{playerId:"p1",card}}));
 const c=n.snapshot().cue;assert.match(c.spokenText,/Досье игрока «Лунный Кот»\. Профессия — Инженер-механик/);assert(!c.spokenText.includes("Характеристика:"));assert(c.fallbackText.includes("Характеристика: Профессия."));assert(!c.fallbackText.includes("Лунный Кот"));assert(familyTextAllowed(c.spokenText));
 n.observe(v({phase:"reveal",phaseId:"speaking",speakerStage:"speaking"}));assert.equal(n.snapshot().cue,null);n.close();
});
test("actual 5/16-player games both modes, completion ack no interruption, full public facts and clean family speech",()=>{
 for(const size of [5,16])for(const audience of ["family","adult"]){
  const t=table(size,{audience},42),n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0});let cues=0;
  for(let i=0;i<500;i++){
   const p=t.show();n.observe(p);const c=n.snapshot().cue;
   if(p.phase==="reveal"&&p.speakerStage==="speaking")assert.equal(c,null);
   if(c){assert(c.spokenText);assert(c.fallbackText);if(audience==="family")assert(familyTextAllowed(c.spokenText));if(p.phase==="intro"&&p.introBeat==="catastrophe")assert(c.spokenText.includes(p.scenario.description.replace(/90%/g,"90 процентов")));if(p.phase==="intro"&&p.introBeat==="shelter")assert(c.spokenText.includes("Изоляция")&&c.spokenText.includes("Еда на всех"));n.completeCue(c.id);cues++;}
   if(p.phase==="final")break;
   if(t.g.phase==="reveal"&&t.g.speakerStage==="choose"){
      const own=t.show(t.g.activeId).me,card=own.cards.find(c=>!c.revealed&&(t.g.round!==1||c.categoryId==="profession"));
      t.send(t.g.activeId,"reveal",{cardId:card.id,announceCard:true});
   }else step(t);
  }
  assert.equal(t.g.phase,"final");console.log("natural",size,audience,cues,"completed cues");n.close();
 }
});
test("completion-driven production skips redundant turn speech, then speaks actual card before player",()=>{
 const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0});
 n.observe(v({phase:"reveal",phaseId:"choose",speakerStage:"choose",activeId:"p1"}));assert.equal(n.snapshot().cue,null);
 const card={id:"card",title:"Профессия",categoryId:"profession",text:"Диджей",revealed:true};
 n.observe(v({phase:"reveal",phaseId:"open",speakerStage:"announcing",activeId:"p1",players:[{id:"p1",alive:true,revealed:[card]}],lastRevealed:{playerId:"p1",card}}));assert.match(n.snapshot().cue.spokenText,/Диджей/);
 n.completeCue(n.snapshot().cue.id);n.observe(v({phase:"reveal",phaseId:"speaking",speakerStage:"speaking"}));assert.equal(n.snapshot().cue,null);n.close();
});

// Runtime natural mode is enabled by production, not merely the legacy voice bank.
test("five production stage palettes have 30 unique short family-safe variations, delivered by natural narrator",async()=>{
 const {livePhaseBanks,naturalCue}=await import("./voice-natural.mjs");
 const keys={vote:"vote",runoff:"runoff",readyVote:"ready",ready:"ready",discussion:"discussion"};
 for(const [key,bank] of Object.entries(livePhaseBanks)){
  assert.equal(bank.length,30,key);assert.equal(new Set(bank).size,30,key);
  const spoken=bank.map((line,i)=>naturalCue({kind:keys[key],mode:"family",fact:"",readout:""},v({hasVote:key==="readyVote"}) ,"",(group,lines)=>lines[i]).spokenText);
  assert.deepEqual(spoken,bank);assert(spoken.every(x=>x.length<180&&familyTextAllowed(x)),key);
 }
});
test("all 47 committed ability cues describe actual public rule, never hidden value, cache fallback remains old",async()=>{
 const {abilityMeta}=await import("./ability-catalog.ts");
 const {generatePlan,createSegmenter}=await import("./voice-bank-plan.mjs");
 const {fileURLToPath}=await import("node:url");const split=createSegmenter(generatePlan(fileURLToPath(new URL(".",import.meta.url))));
 for(const audience of ["family","adult"])for(const [kind,meta] of Object.entries(abilityMeta)){
  const narrator=createNarrator({enabled:true,natural:true,cooldownMs:0});
  narrator.observe(v({config:{audience}}));
  narrator.observe(v({config:{audience},lastAbility:{id:"a1",kind,round:2,privateValue:"SECRET_DO_NOT_READ"}}));
  const cue=narrator.snapshot().cue;
  assert.equal(cue.cueKey,"bunker.ability.used");assert(cue.spokenText.includes(meta.title));assert(cue.spokenText.includes(meta.text));
  assert(!cue.spokenText.includes("SECRET_DO_NOT_READ"));assert(split(cue.fallbackText),"old cached fallback for "+kind);
  if(audience==="family")assert(familyTextAllowed(cue.spokenText));
  narrator.close();
 }
});
test("all active audience cards preserve values and readouts; human-sized unit pronunciation",async()=>{
 const {familyPack,adultPack}=await import("./audience.mjs");
 const {default:classic}=await import("./classic.json",{with:{type:"json"}});
 const {generatePlan,createSegmenter}=await import("./voice-bank-plan.mjs");
 const {fileURLToPath}=await import("node:url");const split=createSegmenter(generatePlan(fileURLToPath(new URL(".",import.meta.url))));
 let total=0;
 for(const [audience,pack] of [["family",normalizedCatalogue(familyPack(classic))],["adult",normalizedCatalogue(adultPack(classic))]])for(const cat of pack.categories)for(const card of cat.cards){
  const c={...card,categoryId:cat.id,title:cat.title,revealed:true};
  const narrator=createNarrator({enabled:true,natural:true,cooldownMs:0});
  narrator.observe(v({config:{audience},phase:"reveal",phaseId:"open",speakerStage:"announcing",activeId:"p1",players:[{id:"p1",name:"Тест",alive:true,revealed:[c]}],lastRevealed:{playerId:"p1",card:c}}));
  const cue=narrator.snapshot().cue;assert.equal(cue.cueKey,"bunker.reveal.card-open");
  assert(cue.text.includes(c.text),c.id);assert(cue.spokenText.includes(c.spokenText),c.id);assert(split(cue.fallbackText),c.id);
  if(audience==="family")assert(familyTextAllowed(cue.spokenText),c.id);
  if(c.text.includes("183 см"))assert(cue.spokenText.includes(c.spokenText||"183 сантиметра"));
  if(c.text.includes("105 кг"))assert(cue.spokenText.includes(c.spokenText||"105 килограммов"));
  narrator.close();total++;
 }
 assert.equal(total,[familyPack(classic),adultPack(classic)].reduce((sum,pack)=>sum+pack.categories.reduce((n,cat)=>n+cat.cards.length,0),0));
});

test("off-mode guide never announces disabled ability; all rules remain available",async()=>{
 const {rulesGuidePages}=await import("./rules-guide.mjs");
 let count=0;
 for(const audience of ["family","adult"])for(let total=4;total<=16;total++)for(const pace of ["fast","standard"])for(const campVotes of [true,false]){
  const config={audience,pace,campVotes,specialMode:"off"},pages=rulesGuidePages(config,total),n=createNarrator({enabled:true,natural:true,cooldownMs:0});
  for(let i=0;i<pages.length;i++){
   n.observe(v({config,phase:"rules",phaseId:"guide"+i,round:0,capacity:Math.floor(total/2),players:Array.from({length:total},(_,j)=>({id:"p"+j,alive:true,revealed:[]})),rulesGuide:{...pages[i],page:i+1,total:4}}));
   const c=n.snapshot().cue;assert(c?.fallbackText);
   if(i===2){assert(c.spokenText.includes("В этой партии специальные карты отключены."));assert(!c.fallbackText.includes("Две одноразовые"));assert(c.fallbackText.includes("До перехода готовность можно отменить."));}
   count++;
  }
  n.close();
 }
 assert.equal(count,416);
});
test("no discovered threats does not tell group to account for nonexistent announced threats",()=>{
 const n=createNarrator({enabled:true,natural:true,cooldownMs:0});
 n.observe(v({phase:"round",phaseId:"round3",round:3,discoveryEntries:[{round:3,text:"Угрозы — не обнаружены"}],schedule:[0,1,1,1,1]}));
 const c=n.snapshot().cue;assert.match(c.spokenText,/Угрозы — не обнаружены/);assert(!c.spokenText.includes("Сопоставьте объявленные угрозы"));assert(!c.spokenText.includes("справиться с этими условиями"));n.close();
});

test("contextual live cards now cover practical hobbies, inventory and facts; health/biology stay objective",async()=>{
 const {naturalCue}=await import("./voice-natural.mjs");
 const {familyPack,adultPack}=await import("./audience.mjs");
 const {default:classic}=await import("./classic.json",{with:{type:"json"}});
 const categories={profession:["occupation","Профессия"],biology:["bio","Биология"],health:["health","Здоровье"],hobby:["hobby","Хобби"],inventory:["baggage","Багаж"],fact:["facts","Факт о себе"]};
 for(const [mode,pack] of [["family",familyPack(classic)],["adult",adultPack(classic)]]){
  const covered={};let total=0;
  for(const category of pack.categories){
   if(!Object.hasOwn(categories,category.id))continue; // new categories have separate 600-case intro/metadata test
   let count=0;const [key,label]=categories[category.id];
   for(const c of category.cards){
    const readout="Характеристика: "+label+". "+c.text+(/[.!?…]$/u.test(c.text)?"":".");
    const e={kind:"card-open",mode,category:key,readout,fields:{"revealed-card":c.text}};
    const lines=[];let projection=naturalCue(e,{round:1,activeId:"p1",order:["p1"],discoveryEntries:[{round:1,text:"Жилой сектор — Плита и базовая посуда"}]},"",(group,options)=>{if(group.startsWith("tag-"))lines.push(...options);return options[0]});
    if(lines.length){count++;assert(lines.length>=2&&lines.length<=4,c.id);assert(lines.every(x=>x.length<=125),c.id);}
    if(mode==="family")assert(familyTextAllowed(projection.spokenText),c.id);
    if(key==="health"||key==="bio")assert.equal(lines.length,0,c.id);
    assert(projection.text.includes(c.text),c.id);total++;
   }
   covered[category.id]=count;
  }
  assert.equal(total,pack.categories.filter(cat=>Object.hasOwn(categories,cat.id)).reduce((n,cat)=>n+cat.cards.length,0));
  const thresholds=mode==="family"?{profession:50,hobby:35,inventory:45,fact:25}:{profession:65,hobby:45,inventory:65,fact:30};
  for(const [category,min] of Object.entries(thresholds))assert(covered[category]>=min,category+":"+covered[category]);
  console.log("context coverage",mode,covered);
 }
});
test("conditional equipment comments only use public discovered rooms; hidden farm cannot be inferred",async()=>{
 const {naturalCue}=await import("./voice-natural.mjs");
 const e={kind:"card-open",mode:"family",category:"baggage",readout:"Характеристика: Багаж. Семена овощей в нескольких упаковках.",fields:{"revealed-card":"Семена овощей в нескольких упаковках"}};
 const choose=(group,lines)=>group.startsWith("comment-cadence")?lines[0]:lines.at(-1);
 const hidden=naturalCue(e,{round:1,activeId:"p1",order:["p1"],discoveryEntries:[],futureStages:["Секретная комната — Гидропонная ферма"]},"",choose);
 assert(!hidden.spokenText.includes("уже обнаружено"));assert(!hidden.spokenText.includes("Секретная комната"));
 const seen=naturalCue(e,{round:1,activeId:"p1",order:["p1"],discoveryEntries:[{round:2,text:"Секретная комната — Гидропонная ферма"}]},"",choose);
 assert(seen.spokenText.includes("Оборудование для выращивания уже обнаружено"));
});
test("deterministic runtime cadence: no forced talk on every card and no consecutive duplicate topic",()=>{
 for(const [categoryId,title,word,expected] of [["profession","Профессия","Врач-терапевт",15],["inventory","Багаж","Семена овощей в нескольких упаковках",10]]){
  let n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0}),count=0,lastComment="";
  for(let i=0;i<20;i++){
   let c={id:"card"+i,title,categoryId,text:word,revealed:true},actor="p"+i,order=Array.from({length:20},(_,j)=>"p"+j);
   n.observe(v({round:1,order,phase:"reveal",phaseId:"open"+i,speakerStage:"announcing",activeId:actor,players:[{id:actor,alive:true,revealed:[c]}],lastRevealed:{playerId:actor,card:c}}));
   const cue=n.snapshot().cue,base=title+" — "+word+".",comment=cue.text.slice(base.length).trim();assert(cue.text.startsWith(base));
   if(comment){count++;assert.notEqual(comment,lastComment);lastComment=comment;}
   assert(n.completeCue(cue.id));
  }
  assert.equal(count,expected,categoryId);n.close();
 }
});

test("specific inventory word boundaries do not confuse warning signs with food",async()=>{
 const {naturalCue}=await import("./voice-natural.mjs");
 const v={round:1,activeId:"p1",order:["p1"]};
 const phrase=word=>naturalCue({kind:"card-open",mode:"adult",category:"baggage",readout:"Характеристика: Багаж. "+word+".",fields:{"revealed-card":word}},v,"",(_group,lines)=>lines[0]).spokenText;
 assert.match(phrase("Рулон предупреждающих табличек «Не лезь!»"),/маркировка/);
 assert(!phrase("Рулон предупреждающих табличек «Не лезь!»").includes("продовольствен"));
 assert.match(phrase("Аптечка с перевязочными материалами"),/Медицинские принадлежности/);
 assert.match(phrase("Холодильная сумка без источника холода"),/не создаёт холод/);
});
