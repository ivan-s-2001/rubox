(function () {
  'use strict';
  var c=window.RuBoxWhoamiContent;
  RuBoxOssEditor.mount({
    game:'whoami', title:'Кто я? — карточки', storageKey:c.key,
    fields:[
      {key:'set',label:'Набор',type:'select',required:true,default:'custom',options:c.catalog.map(function(s){return {value:s.id,label:s.title};})},
      {key:'t',label:'Кто / что',type:'text',required:true,maxLength:40},
      {key:'h',label:'Подсказка',type:'text',maxLength:100},
      {key:'s',label:'Уточнение (не обязательно)',type:'text',maxLength:70},
      {key:'c',label:'Тип (замена общей категории)',type:'text',maxLength:100}
    ],
    defaultItems:c.defaults(),validate:c.validate
  });
})();
