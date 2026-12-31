import content from './adult-content.json' with {type:'json'};

// Original fictional material, deliberately isolated from the family allowlist.
export const adultContentCards=Object.freeze(Object.fromEntries(
  Object.entries(content.cards).map(([category, cards])=>[category,Object.freeze(cards.map(card=>Object.freeze({...card})))])
));
export const adultScenarioVariants=Object.freeze(Object.fromEntries(
  Object.entries(content.scenarioVariants).map(([id,variant])=>[id,Object.freeze({
    intro:variant.intro,secret_rooms:Object.freeze([...variant.secret_rooms])
  })])
));
const norm=text=>text.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru');
// Imported packs may already contain the new IDs/texts. Do not duplicate them.
export function mergeAdultCards(existing,category,legacy=[]){
  const cards=[...existing],ids=new Set(cards.map(c=>c.id)),texts=new Set(cards.map(c=>norm(c.text)));
  for(const card of [...legacy,...(adultContentCards[category]||[])]){
    const txt=norm(card.text);
    if(ids.has(card.id)||texts.has(txt))continue;
    cards.push({...card});ids.add(card.id);texts.add(txt);
  }
  return cards;
}
