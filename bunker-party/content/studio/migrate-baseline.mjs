/** One-time migration of the existing reviewed catalogue. Never overwrites an
 * author's files without explicit --refresh-baseline, never activates runtime. */
import fs from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import classic from '../../classic.json' with {type:'json'};
import scenarios from '../../sc.json' with {type:'json'};
import {familyPack,adultPack,familyDescriptions,familySecretRooms} from '../../audience.mjs';
import {adultScenarioVariants} from '../../adult-content.mjs';
import {normalizedCatalogue} from '../card-definitions.mjs';
import {EMPTY_EXTENSION} from '../active-catalog.mjs';
import {storyCardTags} from '../../story-design/live.mjs';
import topology from '../../story-design/topology.json' with {type:'json'};
import universal from '../../story-design/story-universal.json' with {type:'json'};
const base=fileURLToPath(new URL('../catalog/',import.meta.url));
const refresh=process.argv.includes('--refresh-baseline');
const write=async(path,value)=>{const dest=join(base,path);await fs.mkdir(dirname(dest),{recursive:true});await fs.writeFile(dest,JSON.stringify(value,null,2)+'\n',{flag:refresh?'w':'wx'});};
const family=normalizedCatalogue(familyPack(classic,EMPTY_EXTENSION)),adult=normalizedCatalogue(adultPack(classic,EMPTY_EXTENSION));
const manifest={format:'shlyuz-catalog',version:1,categories:[],catastrophes:[],universal:{events:'universal/events.json',finales:'universal/finales.json'},art:'art/index.json',avatars:'avatars/index.json',narrator:{format:'shlyuz-narrator-bank',files:[]},specialCards:{format:'shlyuz-special-card-list',files:[]}};
for(const category of adult.categories){
 const familyCategory=family.categories.find(c=>c.id===category.id),f=new Map(familyCategory.cards.map(c=>[c.id,c]));
 const rows=category.cards.map(card=>{const fc=f.get(card.id);if(fc&&fc.text!==card.text)throw Error('Different values under same ID '+card.id);return {...card,audience:fc?'both':'adult',relatedTags:storyCardTags({...card,categoryId:category.id})};});
 for(const card of familyCategory.cards.filter(c=>!category.cards.some(a=>a.id===c.id)))rows.push({...card,audience:'family',relatedTags:storyCardTags({...card,categoryId:category.id})});
 const path='cards/'+category.id+'.json';
 await write(path,{categoryId:category.id,title:category.title,cards:rows});
 manifest.categories.push({id:category.id,title:category.title,path});
}
for(const c of scenarios){
 const root='catastrophes/'+c.id,story=JSON.parse(await fs.readFile(new URL('../../story-design/story-'+c.id+'.json',import.meta.url),'utf8'));
 const shelters=[];
 for(const shelter of story.shelters){
  const path=root+'/shelters/'+shelter.id+'.json';await write(path,shelter);shelters.push({id:shelter.id,path});
 }
 const events=root+'/events.json',finales=root+'/finales.json',map=root+'/topology.json',path=root+'/scenario.json';
 await write(events,story.events);await write(finales,story.finales);
 await write(map,{version:1,shelters:Object.fromEntries(story.shelters.map(s=>[s.id,topology.shelters[s.id]]))});
 await write(path,{id:c.id,title:c.title,descriptions:{family:familyDescriptions[c.id],adult:adultScenarioVariants[c.id]?.intro??c.intro},mood:c.mood??'technology',scene:'catastrophe-'+c.id,...(story.invariants?{designNotes:story.invariants}:{}),...(story.description?{description:story.description}:{}),classic:{duration:c.duration,riskGroup:c.riskGroup,secretRooms:{family:familySecretRooms[c.id],adult:adultScenarioVariants[c.id]?.secret_rooms??c.secret_rooms}},shelters,events,finales,topology:map});
 manifest.catastrophes.push({id:c.id,path});
}
await write(manifest.universal.events,universal.events);await write(manifest.universal.finales,universal.finales);
await write('manifest.json',manifest);
console.log('Migrated',manifest.categories.length,'categories and',manifest.catastrophes.length,'catastrophes. Narrator/art manifests must be populated by their owners.');
