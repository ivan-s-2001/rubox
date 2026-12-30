import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root=new URL('./public/',import.meta.url);
const cand=fs.readFileSync(new URL('art.js',root),'utf8');
const env={num:n=>String(n).padStart(2,'0'),esc:String,tag:x=>'<small>'+x+'</small>'};
const after=vm.createContext({...env});vm.runInContext(cand,after);
const examples={
 'Туалет':'r01','Компостный туалет × 2 (требуется ремонт)':'r01',
 'Душ с холодной водой':'r02','Душ с горячей водой × 2':'r02','Общая ванная':'r02',
 'Оборудованная кухня':'r03','Оборудованная кухня (требуется ремонт)':'r03','Плита и базовая посуда':'r03',
 'Кухня с роботами':'r03','Спальные капсулы':'r04','Матрасы на полу':'r04','Очистка воздуха':'r05',
 'Дизельный генератор':'r06','Гидропонная ферма':'r07','Грибная ферма':'r07','Арсенал':'r08',
 'Запас медикаментов':'r09','Крысы в бункере':'r10','Грибок на стенах':'r11','Коррозия труб':'r12',
 'Столярная мастерская':'r13','Прачечная (требуется ремонт)':undefined,'Склад зимнего спасательного снаряжения (требуется ремонт)':undefined,
 'Ремонтная станция':'r13','Противогаз':'r14','Компьютерный клуб':'r15','Не работает пожаротушение':'r16',
};
for(const [text,expected] of Object.entries(examples)) {
 assert.equal(after.matchArt('room',text),expected,text);
 if(expected) for(const tree of ['a','new/a'])assert(fs.existsSync(new URL(tree+'/'+expected+'.webp',root)),expected);
}
for(const seasonal of [false,true]){
 vm.runInContext('seasonalArt = '+seasonal,after);
 const html=after.sheet('Жилой сектор — Оборудованная кухня (требуется ремонт), Душ с холодной водой');
 const prefix=seasonal?'new/':'';
 assert(html.includes('src="'+prefix+'a/r03.webp"'));
 assert(html.includes('src="'+prefix+'a/r02.webp"'));
 assert(html.includes('src="'+prefix+'a/stamp06.webp"'));
 assert(html.includes('Оборудованная кухня (требуется ремонт)'));
 const secret=after.sheet('Секретная комната — Прачечная (требуется ремонт)');
 assert(secret.includes('src="'+prefix+'a/c14.png"'));assert(secret.includes('src="'+prefix+'a/stamp06.webp"'));
}
console.log('PASS',Object.keys(examples).length,'registries, both neutral/New Year sheet HTML and repair separate stamp');
