/* Editable Russian Doodle Party words. Runs before game.js, which captures RISO_WORDS. */
(function (root) {
  'use strict';
  var game = 'doodle', key = 'rubox.oss.doodle.pack.v1';
  var categories = {base:'Обычные слова',kids:'Детские слова',ny:'Новогодние слова',phrases:'Фразы для телефона',kidsPhrases:'Детские фразы',nyPhrases:'Новогодние фразы'};
  function norm(s) { return String(s).toLowerCase().replace(/ё/g,'е').replace(/[^0-9a-zа-я]/g,''); }
  function defaults() {
    var result=[]; Object.keys(categories).forEach(function(category){ (root.RISO_WORDS[category]||[]).forEach(function(entry){var forms=entry.split('|');result.push({category,text:forms.shift(),aliases:forms});}); });return result;
  }
  function validate(items) {
    if (!Array.isArray(items) || !items.length || items.length > 5000) throw Error('Нужно от 1 до 5000 записей.');
    var seen=Object.create(null), counts=Object.create(null);
    var result=items.map(function(item,i){var row=i+1;if(!item||!Object.prototype.hasOwnProperty.call(categories,item.category)) throw Error('Запись '+row+': неизвестная категория.');var text=typeof item.text==='string'?item.text.trim():'';var phrase=item.category==='phrases'||item.category.indexOf('Phrases')!==-1, limit=phrase?35:24;if(!norm(text)||text.length>limit||text.indexOf('|')>=0)throw Error('Запись '+row+': текст до '+limit+' символов без |.');var aliases=item.aliases==null?[]:typeof item.aliases==='string'?item.aliases.split(/\r?\n/):item.aliases;if(!Array.isArray(aliases)||aliases.length>15)throw Error('Запись '+row+': до 15 синонимов.');aliases=aliases.map(function(s){if(typeof s!=='string')throw Error('Запись '+row+': неверный синоним.');return s.trim();}).filter(Boolean);if(aliases.some(function(s){return !norm(s)||s.length>35||s.indexOf('|')>=0;}))throw Error('Запись '+row+': неверный синоним.');var id=item.category+'|'+norm(text);if(seen[id])throw Error('Запись '+row+': дубликат «'+text+'».');seen[id]=true;counts[item.category]=(counts[item.category]||0)+1;return {category:item.category,text:text,aliases:aliases};});
    Object.keys(categories).forEach(function(c){var min=c.indexOf('Phrases')!==-1||c==='phrases'?10:3;if(counts[c]&&counts[c]<min)throw Error(categories[c]+': минимум '+min+' записей или пустая категория (исходный набор).');});return result;
  }
  function read() {try {var raw=localStorage.getItem(key);if(!raw)return null;var p=JSON.parse(raw);if(p.schema!=='rubox-oss-pack'||p.version!==1||p.game!==game)throw Error('Неверный формат набора.');return validate(p.items);}catch(e){try{sessionStorage.setItem('rubox.doodle.pack.error',String(e.message));}catch(_){}return null;}}
  function apply(items){var next=Object.assign({},root.RISO_WORDS), grouped={};items.forEach(function(i){(grouped[i.category]||(grouped[i.category]=[])).push([i.text].concat(i.aliases).join('|'));});Object.keys(grouped).forEach(function(c){next[c]=grouped[c];});root.RISO_WORDS=next;}
  root.RuBoxDoodlePack={game:game,key:key,categories:categories,defaults:defaults,validate:validate,read:read,apply:apply};
  if(!/editor\.html$/.test(location.pathname)){var d=read();if(d)apply(d);}
}(window));
