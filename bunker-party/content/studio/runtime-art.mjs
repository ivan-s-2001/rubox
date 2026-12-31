/** Public projection of a validated, room-pinned Studio record.
 * Active Studio replaces extension art; without it retain previous behavior.
 * No record paths, authored descriptions, assignments or hidden cards are sent.
 * Built-in components are rendered by checked local code, never loaded by sourceRefs.
 */
import {publicContentArt,publicContentAvatars,allowedAvatarSlots} from '../active-catalog.mjs';
// Runtime passes pinned, already validated compiled data; accept a validated
// active record as well for local tooling. Never pass player-provided JSON.
const extras=studio=>studio?.compiled?.extras??studio?.extras??null;
const active=studio=>Boolean(extras(studio));
export const STATIC_CARD_ART_IDS=Object.freeze([
 'alarm','arrow','biology-f','biology-m','body','card-back','clock','cross','dispatcher','dossier','fan','height-tape','lock','microphone',
 'mute','personality','phobia','plunger','prop-bunk','prop-food','prop-med','reaction','ready','room-plants','room-power','room-radio',
 'room-seed-store','room-service','room-store','room-tank','room-terrarium','skill','sound','spider-fear','spray','star','unlock','valve','wait','welding'
]);
const staticCards=new Set(STATIC_CARD_ART_IDS);
const layers=['id','shape','x','y','w','h','fill','stroke','radius','rotation','shadow','texture','animation','delayMs','durationMs'];
export function studioContentArt(audience,studio,extension){
 if(!active(studio))return publicContentArt(audience,extension);
 const specs=extras(studio).art.filter(x=>x.source==='custom').map(x=>x.spec);
 // Palette is independent of any dealt hand and identical across audiences.
 // Geometry contains no descriptions/text; catalog art IDs are already public-safe.
 if(!specs.length)return undefined;
 return Object.fromEntries(specs.map(a=>[a.id,{kind:a.kind,componentId:a.componentId,width:a.width,height:a.height,layers:a.layers.map(l=>Object.fromEntries(layers.filter(k=>Object.hasOwn(l,k)).map(k=>[k,l[k]]))),style:a.style}]));
}
export function studioContentAvatars(studio,extension){
 if(!active(studio))return publicContentAvatars(extension);
 const specs=extras(studio).avatars.filter(x=>x.source==='custom').map(x=>x.spec).sort((a,b)=>a.id.localeCompare(b.id,'en'));
 if(!specs.length)return undefined;
 return Object.fromEntries(specs.map((a,i)=>[i+17,{id:a.id,title:a.title,states:Object.fromEntries(a.states.map(s=>[s.id,{art:s.art,animation:s.animation}]))}]));
}
export function studioAvatarSlots(studio,extension){
 if(!active(studio))return allowedAvatarSlots(extension);
 return Array.from({length:16+Object.keys(studioContentAvatars(studio,extension)??{}).length},(_,i)=>i+1);
}
/** Only call for a public/revealed card, never for a hidden hand. Native
 * IDs select a fixed approved drawing, while custom IDs select the palette.
 * Returns undefined for missing/unsupported refs, causing neutral fallback.
 */
export function studioCardIllustration(id,studio){
 if(!active(studio)||typeof id!=='string')return undefined;
 const record=extras(studio).art.find(x=>x.id===id);
 if(record?.source==='approved-static'&&staticCards.has(record.componentId))return record.componentId;
 if(record?.source==='custom'&&['prop','symbol'].includes(record.spec.kind))return record.id;
 return undefined;
}
