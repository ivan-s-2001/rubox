/* Only RuBox-owned/bundled CC0 questions: no remote datasets or content builders. */
(function(){
  'use strict';
  SV.PACKS=[];
  SV.prefs.sources=['bundled'];
  SV.prefs.pkg='';
  if(window.RUBOX_QUIZBOARD_CUSTOM){
    const n=SV.sets.bundled.themes.filter(t=>!t.ny).length;
    if(n<12)SV.prefs.cfg.length='short';
    else if(n<18&&SV.prefs.cfg.length==='long')SV.prefs.cfg.length='normal';
  }
  if(window.RUBOX_QUIZBOARD_ERROR)setTimeout(function(){TV.toast(window.RUBOX_QUIZBOARD_ERROR);},300);
})();
