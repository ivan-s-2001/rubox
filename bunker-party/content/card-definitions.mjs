// Reviewed semantic projection of the 900 existing cards. Original ID/text
// fingerprints are retained in the source files and are checked before use.
import records from './card-definitions.json' with {type:'json'};
import {createHash} from 'node:crypto';
const sha=t=>createHash('sha256').update(t,'utf8').digest('hex');
export const cardDefinitions=records.cards;
export function normalizedCard(category,card){
 const d=Object.hasOwn(records.cards,card.id)?records.cards[card.id]:null;
 // A user/imported third-party card with a reused historical ID and different
 // value is not silently rewritten. The extension activation forbids collision.
 if(!d||d.categoryId!==category||sha(card.text)!==d.sourceSha256)return card;
 return {...card,text:d.text,spokenText:d.spokenText,details:structuredClone(d.details)};
}
export function normalizedCatalogue(pack){return {...pack,categories:pack.categories.map(c=>({...c,cards:c.cards.map(card=>normalizedCard(c.id,card))}))};}
// Plausibility constraint for fictional dossier consistency only; not a score
// or eligibility assessment. Controlled list covers the common education paths.
export function careerStartAge(occupation){
 const value=String(occupation??'').toLocaleLowerCase('ru');
 if(/хирург|патологоанатом/u.test(value))return 26;
 if(/врач|терапевт|стоматолог|психиатр|ветеринар/u.test(value))return 24;
 if(/инженер|уч[её]н|психолог|юрист|адвокат|судь[яьи]|фармацевт|учитель|метеоролог|геолог/u.test(value))return 21;
 return 18;
}
export function requireFeasibleAgePool(raw){
 const pack=normalizedCatalogue(raw),cat=id=>pack.categories.find(x=>x.id===id)?.cards??[];
 const biology=cat('biology'),profession=cat('profession'),hobby=cat('hobby');
 // Legacy external pack may not declare ages or experience; never fabricate them.
 if(!biology.length||biology.some(c=>c.details?.age===undefined))return;
 const top=a=>a.sort((x,y)=>y-x).slice(0,16);
 const ages=top(biology.map(c=>c.details.age));
 const careers=top(profession.map(c=>c.details?.experienceYears===undefined?18:careerStartAge(c.details.occupation)+c.details.experienceYears));
 const hobbies=top(hobby.map(c=>c.details?.experienceYears===undefined?18:5+c.details.experienceYears));
 const worst=top([...careers,...hobbies]);
 for(let i=0;i<Math.min(16,ages.length);i++)if(ages[i]<(worst[i]??18))throw Error('Недостаточно возрастных карт для самого требовательного набора стажа. Проверьте профессии, хобби и возраст.');
}
