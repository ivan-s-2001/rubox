import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {adultPack} from './audience.mjs';
const load=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const context=vm.createContext({window:{},document:{querySelector(){return null},querySelectorAll(){return []}},console});
vm.runInContext(readFileSync(new URL('./public/approved-prototype.js',import.meta.url),'utf8'),context);
const engine=context.window.ShlyuzApproved;
function cssOnly(html){
 assert.equal(typeof html,'string');assert(html.length>150);
 assert(!/<(?:img|svg)\b|\burl\s*\(|(?:NaN|undefined)px/i.test(html),html.slice(0,200));
}
test('classic pack resolves the complete deck to registered art and contextual props',()=>{
 const cards=adultPack(load('./classic.json')).categories.flatMap(c=>c.cards.map(x=>({...x,categoryId:c.id})));assert.equal(cards.length,900);
 let drawings=new Set(), fallback=0;
 for(const card of cards){const html=engine.card(card,112);cssOnly(html);const key=html.match(/data-css-drawing="([^"]+)"/)?.[1];assert(key,card.id);drawings.add(key);if(key==='dossier'){assert(html.includes('data-art-fallback="true"'),card.id);fallback++}else assert(!html.includes('data-art-fallback'),card.id)}
 assert.equal(fallback,0);for(const key of ['body','phobia','personality','skill'])assert(drawings.has(key),key);assert(drawings.size>=120);assert.ok(fallback<100);
 console.log('CSS cards',cards.length,'explicit neutral dossiers',fallback,'distinct drawings',drawings.size);
});
test('all legacy keys render CSS; unillustrated keys are neutral dossiers',()=>{
 for(const [k,count] of [['sys',16],['badge',12],['prop',10],['stamp',10],['c',16],['rx',12],['p',16],['h',16],['b',16],['r',16],['f',16],['w',8]]){
  for(let i=1;i<=count;i++)cssOnly(engine.icon(k+String(i).padStart(2,'0'),46));
 }
 for(const scenario of load('./sc.json'))cssOnly(engine.scenario(scenario,300));
 const layout=readFileSync(new URL('./public/approved-layout.css',import.meta.url),'utf8');
 assert(!/url\s*\(/i.test(layout),'raster URL survived CSS-only layout');
});

test('original card art has conservative value matching and preserved identifiers',()=>{
 const cases=[['Сантехник','profession','plunger'],['Врач-терапевт','profession','prop-med'],['Аптечка с перевязками','inventory','prop-med'],['Мужчина, 40 лет','biology','biology-m'],['Женщина, 40 лет','biology','biology-f'],['Неизвестный факт','fact','dossier'],['Инженер','profession','gear'],['Неизвестная профессия','profession','dossier']];
 for(const [text,categoryId,key] of cases){const h=engine.card({text,categoryId,id:'unchanged'},112);assert(h.includes('data-css-drawing="'+key+'"'),h.slice(0,200));}
 for(const [k,kind] of [['sys15','ready'],['sys16','cross'],['prop05','lock'],['prop06','unlock'],['rx01','reaction'],['unknown-art','dossier']])assert(engine.icon(k).includes('data-css-icon="'+kind+'"'),k);
});
test('contextual props are real CSS drawings shared by TV and phone, without changing editor precedence',()=>{
 const keys=new Set(),shapes=new Set();
 for(const kind of engine.props){
   const h=engine.icon(kind,65);
   cssOnly(h);
   assert(h.includes(`data-css-icon="${kind}"`),kind);
   assert(!h.includes('data-art-fallback'),kind);
   shapes.add(h.replace(/data-(?:css-icon|art)="[^"]+"/g,''));
 }
 assert.equal(shapes.size,engine.props.length);
 const subjects=['health','profession','inventory','hobby','biology','fact','phobia','skill','body','personality'];
 let total=0;
 for(const categoryId of subjects){
   for(const c of load('./content/catalog/cards/'+categoryId+'.json').cards){
     const phone=engine.card({...c,categoryId});cssOnly(phone);
     const key=phone.match(/data-css-drawing="([^"]+)"/)?.[1];
     assert(key&&!phone.includes('data-art-fallback'),c.id);
     keys.add(key);total++;
   }
 }
 assert.equal(total,900);assert(keys.size>=140);
 for(const [categoryId,text,expected] of [
   ['profession','Игровой стример','pad'],['profession','Автомеханик','wrench'],['profession','Фотограф','camera'],
   ['health','Бронхиальная астма','inhaler'],['inventory','Бинокль','binoculars'],['hobby','Шахматы','chess'],
   ['fact','Потерял телефон в автобусе','phone']
 ]){
   const card={id:'a',categoryId,title:'Открытая карта',text,revealed:true};
   const tv=engine.render({tv:true,phase:'reveal',speakerStage:'speaking',players:[{id:'p',avatar:2,alive:true,name:'Тест'}],order:['p'],activeId:'p',lastRevealed:{playerId:'p',card}});
   for(const html of [tv,engine.card(card)])assert(html.includes('data-css-drawing="'+expected+'"'),expected);
   assert(engine.card({...card,illustration:'dossier'}).includes('data-css-drawing="dossier"'));
 }
 console.log('CSS stage props',shapes.size,'catalogue drawings',keys.size,'across',total,'cards');
});
