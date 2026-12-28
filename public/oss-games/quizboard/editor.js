/* Game-specific fields for the shared RuBox editor. */
RuBoxOssEditor.mount({
  game:'quizboard',title:'Своя игра · Банк вопросов',storageKey:RuBoxQuizboardContent.KEY,
  fields:[
    {key:'type',label:'Тип',type:'select',options:[{value:'question',label:'Обычный вопрос'},{value:'final',label:'Финал'}],default:'question',required:true},
    {key:'theme',label:'Тема',type:'text',required:true,maxLength:80},
    {key:'question',label:'Вопрос',type:'textarea',required:true,maxLength:600},
    {key:'answer',label:'Ответ',type:'text',required:true,maxLength:120},
    {key:'accepted',label:'Другие допустимые ответы (по одному на строку)',type:'lines'},
    {key:'comment',label:'Комментарий ведущему',type:'textarea',maxLength:600},
    {key:'festive',label:'Сезон',type:'select',options:[{value:'no',label:'Обычный'},{value:'yes',label:'Новый год'}],default:'no',required:true}
  ],
  defaultItems:RuBoxQuizboardContent.flat(window.SVOYA_DATA),
  validate:RuBoxQuizboardContent.validate
});
