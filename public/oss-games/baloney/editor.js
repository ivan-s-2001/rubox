(function(){
  'use strict';
  RuBoxOssEditor.mount({
    game:'baloney', title:'Брехня — редактор выпуска', storageKey:BaloneyPack.STORAGE,
    defaultItems:BaloneyPack.defaultItems(BREK_DATA),
    fields:[
      {key:'category',label:'Рубрика',type:'text',required:true,maxLength:35,default:'Мои вопросы'},
      {key:'season',label:'Выпуск',type:'select',options:[{value:'normal',label:'Обычный'},{value:'festive',label:'Новогодний'}],default:'normal'},
      {key:'q',label:'Вопрос с пропуском ____',type:'textarea',required:true,maxLength:150},
      {key:'a',label:'Правильный ответ',type:'text',required:true,maxLength:30},
      {key:'alt',label:'Другие формы правильного ответа (каждая с новой строки)',type:'lines'},
      {key:'lies',label:'Три ложных ответа редакции (по одному на строку)',type:'lines',required:true},
      {key:'why',label:'Пояснение правды',type:'textarea',required:true,maxLength:240},
      {key:'src',label:'Справочный источник',type:'text',required:true,maxLength:180}
    ],
    validate:BaloneyPack.validate
  });
})();
