import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import classic from "./classic.json" with {type:"json"};
const base = new URL("./public/", import.meta.url);
const ctx = createContext({});
for(const file of ["card-art.js","art.js"]) runInContext(readFileSync(new URL(file,base),"utf8"),ctx);
const image = c => runInContext(`cardImage(${JSON.stringify(c)})`,ctx);
const generic = {profession:"prop04.webp",biology:"c02.png",health:"c03.png",hobby:"c04.png",baggage:"c05.png",inventory:"c05.png",fact:"c06.png"};
test("Все 363 исходные и семейные карточки получают существующее и логичное изображение; 90 предметных",()=>{
 let total=0,specific=0;
 for(const c of classic.categories) for(const card of c.cards) {
   const dealt={...card,id:c.id+":"+card.id,categoryId:c.id};
   const file=image(dealt);
   assert(existsSync(new URL("a/"+file,base)),file);
   total++; if(file!==generic[c.id]) specific++;
   assert.equal(image({...dealt,text:"Другой текст"}),generic[c.id]);
 }
 assert.equal(total,363); assert.equal(specific,90);
});
test("Неизвестный и импортированный текст не получает постороннюю иллюстрацию",()=>{
 assert.equal(image({id:"foo",categoryId:"fact",text:"Сломался генератор"}),"c06.png");
 assert.equal(image({id:"foo",categoryId:"health",text:"Не люблю компьютеры"}),"c03.png");
 assert.equal(image({id:"constructor",categoryId:"constructor",text:"x"}),"c06.png");
});
