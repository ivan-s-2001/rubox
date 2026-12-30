/** Runtime reads only the server-validated active compiled catalogue. */
import {renderCatalogRules} from './narrator-validator.mjs';
import {familyTextAllowed} from '../family-text.mjs';
const categoryAliases={occupation:'profession',bio:'biology',baggage:'inventory',facts:'fact'};
const part=(compiled,k)=>compiled?.extras?.[k]||[];
export function studioNarratorLines(compiled,cue,audience,{placement,storyMode=false,anonymousVote=true,hasVote=false}={}){
 const b=part(compiled,'narrator').find(x=>x.value.cue===cue&&x.value.audience===audience)?.value;
 if(!b)return null; // absent catalogue: exact legacy fallback
 if(b.activation!=='active')return [];
 const context={storyMode,anonymousVote,hasVote};
 return b.records.filter(r=>(!placement||r.placement===placement)&&Object.entries(r.conditions||{}).every(([k,v])=>context[k]===v)&&
   (audience==='adult'||familyTextAllowed(r.text)&&familyTextAllowed(r.spokenText)));
}
export function studioRulesPages(compiled,config,players){
 const g=part(compiled,'rules').find(x=>x.value.format==='shlyuz-rules-guide')?.value;
 return g?renderCatalogRules(g,config,players):null;
}
export function studioAudioManifest(compiled,defaults){
 const a=part(compiled,'audio').find(x=>x.value.format==='shlyuz-audio-catalog')?.value;
 return a?structuredClone(a.mapping):defaults;
}
// All factual material comes from the already sanitized public event. Never
// concatenate authored text with hidden objects or interpret author placeholders.
export function studioNarratorCue(compiled,cue,e,v,name,choose){
 const category=['reveal','card-open'].includes(e.kind)&&e.cardVoice;
 const categoryId=categoryAliases[e.category]||e.category;
 const key=category?'bunker.reveal.card-open.'+categoryId:cue;
 const context={storyMode:v.config?.storyMode===true,anonymousVote:v.config?.anonymousVote!==false,hasVote:v.hasVote===true};
 const bank=studioNarratorLines(compiled,key,e.mode,context);
 if(bank===null)return null;
 const chooseRecord=(placement)=>{
  const rows=bank.filter(x=>x.placement===placement);
  if(!rows.length)return null;
  const picked=choose('studio|'+key+'|'+placement,rows.map(x=>x.text));
  return rows.find(x=>x.text===picked)||rows[0];
 };
 const join=(...x)=>x.filter(Boolean).join(' ');
 if(category){
  const line=chooseRecord('intro')||chooseRecord('comment');
  const actor=name?'Досье игрока «'+name+'».':'';
  return {text:join(actor,e.fields?.['revealed-category']+' — '+e.cardVoice.value,e.cardVoice.detail,line?.text),
    spokenText:join(actor,line?.spokenText||e.fields?.['revealed-category']+'.',e.cardVoice.spokenValue,e.cardVoice.detail)};
 }
 // Use full actual readout for factual phases, including edited rules; only
 // replace generic prompts in phases where the instruction itself is the fact.
 const prompt=['turn','discussion','ready','vote','runoff'].includes(e.kind);
 const line=chooseRecord(prompt?'instruction':'comment')||chooseRecord('intro')||chooseRecord('comment');
 const actor=e.kind==='turn'&&name?'Игрок «'+name+'».':'';
 if(prompt&&line?.placement==='instruction')return {text:join(actor,line.text),spokenText:join(actor,line.spokenText)};
 const ability=e.kind==='ability'&&part(compiled,'specialCards').find(x=>x.value.kind==='abilities')?.value.records.find(r=>r.effectId===e.abilityKind&&r.enabled&&(r.audience===e.mode||r.audience==='both'));
 const base=ability?join('Спецкарта «'+ability.spokenTitle+'».',ability.spokenEffect):e.readout||e.fact;
 const fact=ability?join('Спецкарта «'+ability.title+'».',ability.effectText):e.fact;
 return {text:join(actor,fact,line?.text),spokenText:join(actor,base,line?.spokenText)};
}
