/* Only RuBox-owned/bundled CC0 questions: no remote datasets or content builders. */
(function(){
  'use strict';
  // Browser launcher exit: close the phone room before returning, not the browser tab.
  let leaving=false;
  TV.exit=function(){
    if(leaving)return;
    leaving=true;
    const go=()=>{location.assign('/oss-games/');};
    if(SV.inGame)SV.leaveGame();
    const room=SV.hub&&SV.hub.room;
    if(room&&room.close){room.close(go);setTimeout(go,4500);}else go();
  };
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
