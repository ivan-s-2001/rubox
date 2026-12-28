/* Existing engine reads the native pack from a global before startup. */
(function(){
  'use strict';
  try{
    const saved=RuBoxQuizboardContent.read(localStorage);
    if(saved){window.RUBOX_QUIZBOARD_CUSTOM=true;window.SVOYA_DATA=RuBoxQuizboardContent.native(saved.items,saved.title);}
  }catch(e){
    window.RUBOX_QUIZBOARD_ERROR='Сохраненный набор не загружен: '+e.message+' Используется встроенный набор.';
  }
})();
