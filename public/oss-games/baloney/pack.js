/* RuBox Baloney pack contract. A local editor pack is data, never executable code. */
(function(root,factory){var api=factory();if(typeof module!=='undefined'&&module.exports){module.exports=api;}else{root.BaloneyPack=api;}})(this,function(){
  'use strict';
  var STORAGE='rubox.oss.baloney.pack.v1', SCHEMA='rubox-oss-pack', LIMIT=1000;
  function trim(x){return typeof x==='string'?x.trim():'';}
  function checkText(value,limit,label){var s=trim(value);if(!s||s.length>limit||/[\u0000-\u001f\u007f]/.test(s))throw new Error(label+' — от 1 до '+limit+' символов');return s;}
  function fold(s){return trim(s).toLowerCase().replace(/ё/g,'е').replace(/[^0-9a-zа-я]+/g,' ').trim();}
  function lines(v){if(typeof v==='string')return v.split(/\r?\n/).map(trim).filter(Boolean);if(Array.isArray(v))return v.map(trim).filter(Boolean);return [];}
  function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
  function validate(items){
    if(!Array.isArray(items)||items.length<1||items.length>LIMIT)throw new Error('В наборе должно быть 1–1000 вопросов.');
    var qs=Object.create(null),cats=Object.create(null),out=[],regular=0;
    for(var i=0;i<items.length;i++){
      var r=items[i]||{},p='Вопрос '+(i+1),q=checkText(r.q,150,p+' · вопрос'),category=checkText(r.category,35,p+' · рубрика'),a=checkText(r.a,30,p+' · правда');
      if((q.match(/____/g)||[]).length!==1||q.indexOf('_____')>=0)throw new Error(p+' — используйте ровно один пропуск ____');
      if(!fold(a))throw new Error(p+' — ответ должен содержать буквы или цифры.');
      var qk=fold(q);if(!qk||qs[qk])throw new Error(p+' — повтор вопроса.');qs[qk]=true;
      var alt=lines(r.alt),lies=lines(r.lies),taken=Object.create(null);taken[fold(a)]=true;
      if(alt.length>10||lies.length!==3)throw new Error(p+' — до 10 вариантов правды и ровно три ложных ответа.');
      alt=alt.map(function(v){v=checkText(v,30,p+' · вариант ответа');var k=fold(v);if(!k||taken[k])throw new Error(p+' — варианты правды должны различаться.');taken[k]=true;return v;});
      lies=lies.map(function(v){v=checkText(v,30,p+' · брехня');var k=fold(v);if(!k||taken[k])throw new Error(p+' — три брехни должны отличаться от правды и друг от друга.');taken[k]=true;return v;});
      var season=r.season===true||r.season==='festive',canonical=season?'Новогодний выпуск':category;
      if(!season&&canonical==='Новогодний выпуск')throw new Error(p+' — отметьте новогоднюю рубрику как праздничную.');
      if(!season)regular++;
      cats[canonical]=(cats[canonical]||0)+1;
      out.push({category:canonical,season:season?'festive':'normal',q:q,a:a,alt:alt,lies:lies,why:checkText(r.why,240,p+' · пояснение'),src:checkText(r.src,180,p+' · справочный источник')});
    }
    if(Object.keys(cats).filter(function(n){return n!=='Новогодний выпуск';}).length>8)throw new Error('Максимум восемь обычных рубрик плюс новогодняя.');
    return out;
  }
  function defaultItems(data){
    var names={};data.cats.forEach(function(c){names[c.id]=c;});
    return data.items.map(function(q){var c=names[q.cat];return {category:c.name,season:c.season?'festive':'normal',q:q.q,a:q.a,alt:q.alt.slice(),lies:q.lies.slice(),why:q.why,src:q.src};});
  }
  function toNative(items,bundled){
    var normalized=validate(items),cats=[],catIds=Object.create(null),ids=Object.create(null),data=[];
    // A custom pack without festive facts keeps our bundled festive issue.
    if(!normalized.some(function(x){return x.season==='festive';}))normalized=normalized.concat(defaultItems(bundled).filter(function(x){return x.season==='festive';}));
    if(!normalized.some(function(x){return x.season==='normal';}))normalized=normalized.concat(defaultItems(bundled).filter(function(x){return x.season==='normal';}));
    normalized.forEach(function(r){
      var season=r.season==='festive',name=r.category,id=season?'newyear':'c'+hash(name);
      if(catIds[id]&&catIds[id]!==name)throw new Error('Конфликт идентификаторов рубрик.');
      if(!catIds[id]){catIds[id]=name;cats.push({id:id,name:name,short:name.length>12?name.slice(0,12):name,name_en:name,short_en:name.slice(0,12),season:season});}
      var qid='r'+hash(r.q);if(ids[qid])throw new Error('Конфликт идентификаторов вопросов.');ids[qid]=true;
      data.push({id:qid,cat:id,q:r.q,a:r.a,alt:r.alt,lies:r.lies,why:r.why,src:r.src});
    });
    return {version:1,cats:cats,items:data,items_en:bundled.items_en};
  }
  function parse(text,bundled){
    var p=JSON.parse(text);
    if(!p||p.schema!==SCHEMA||p.version!==1||p.game!=='baloney'||!Array.isArray(p.items))throw new Error('Это не набор Брехни версии 1.');
    return toNative(p.items,bundled);
  }
  return {STORAGE:STORAGE,validate:validate,defaultItems:defaultItems,toNative:toNative,parse:parse};
});
