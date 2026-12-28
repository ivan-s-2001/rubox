/* RuBox local content adapter. Upstream default bank CC0, original card text unchanged. */
(function (root) {
  'use strict';
  var KEY = 'rubox.oss.whoami.pack.v1';
  var sets = root.WHOAMI_CARDS.sets;
  var custom = {id:'custom', title:'Свои карточки', about:'Ты — что-то из своего набора', kind:'normal'};
  var catalog = sets.map(function(s){return {id:s.id,title:s.title,about:s.about,kind:s.kind};}).concat([custom]);
  function text(v, name, max, required) {
    if (v == null) v = '';
    if (typeof v !== 'string') throw new Error(name+': ожидается текст');
    v=v.trim().normalize('NFC');
    if ((required&&!v)||v.length>max||/[\u0000-\u001f\u007f]/.test(v)) throw new Error(name+': '+(required?'1–':'до ')+max+' символов без переноса строк');
    return v;
  }
  function validate(items) {
    if(!Array.isArray(items)||items.length<2||items.length>1000) throw new Error('В наборе должно быть от 2 до 1000 карточек');
    var seen=Object.create(null);
    return items.map(function(item,i){
      var at='Карточка '+(i+1);
      if(!item||typeof item!=='object'||Array.isArray(item)) throw new Error(at+': ожидается объект');
      if(!catalog.some(function(s){return s.id===item.set;})) throw new Error(at+': неизвестная категория');
      var c={set:item.set,t:text(item.t,at+' · слово',40,true),h:text(item.h,at+' · подсказка',100,false),s:text(item.s,at+' · уточнение',70,false),c:text(item.c,at+' · тип',100,false)};
      var k=c.set+'|'+c.t.toLocaleLowerCase('ru')+'|'+c.s.toLocaleLowerCase('ru');
      if(seen[k]) throw new Error(at+': повторная карточка в категории');
      seen[k]=true;
      return c;
    });
  }
  function defaults() {
    return sets.reduce(function(all,s){return all.concat(s.cards.map(function(c){return {set:s.id,t:c.t,h:c.h||'',s:c.s||'',c:c.c||''};}));},[]);
  }
  function native(items) {
    var by=Object.create(null);
    validate(items).forEach(function(c){
      if(!by[c.set]){
        var d=catalog.find(function(s){return s.id===c.set;});
        by[c.set]={id:d.id,title:d.title,about:d.about,kind:d.kind,cards:[]};
      }
      var card={t:c.t}; ['h','s','c'].forEach(function(k){if(c[k])card[k]=c[k];});
      by[c.set].cards.push(card);
    });
    return catalog.map(function(s){return by[s.id];}).filter(Boolean);
  }
  function saved() {
    try {
      var raw=root.localStorage.getItem(KEY); if(!raw) return null;
      if(raw.length>1024*1024) return null;
      var p=JSON.parse(raw);
      if(p.schema!=='rubox-oss-pack'||p.version!==1||p.game!=='whoami') return null;
      return native(p.items);
    } catch(e) { return null; }
  }
  root.RuBoxWhoamiContent={key:KEY,catalog:catalog,validate:validate,defaults:defaults,native:native,saved:saved};
})(window);
