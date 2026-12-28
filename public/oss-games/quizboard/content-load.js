/* Existing engine reads the native pack from a global before startup. */
(function(){
  'use strict';
  try{
    const winter=new URLSearchParams(location.search).get('pack')==='winter';
    const p=window.RuBoxWinterPack;
    if(winter&&(!p||p.game!=='quizboard'))throw Error('Новогодний набор недоступен.');
    const saved=winter?{title:p.title,items:RuBoxQuizboardContent.validate(p.items)}:RuBoxQuizboardContent.read(localStorage);
    if(saved){window.RUBOX_QUIZBOARD_CUSTOM=true;window.SVOYA_DATA=RuBoxQuizboardContent.native(saved.items,saved.title);}
  }catch(e){
    window.RUBOX_QUIZBOARD_ERROR='Сохраненный набор не загружен: '+e.message+' Используется встроенный набор.';
  }
})();
