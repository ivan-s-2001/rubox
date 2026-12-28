/* RuBox integration: local pack only; never fetch a third-party content bank. */
(function () {
  'use strict';
  var m = /[?&]hub=([^&#]+)/.exec(window.location.search || '');
  TV.init({ id: 'brekhnya', title: L('Брехня', 'Baloney') });
  var savedHub = TV.store.get('hub', null);
  if (m) { var hub=decodeURIComponent(m[1]); Party.configure({ url: hub }); TV.store.set('hub',hub); }
  else if (savedHub) { Party.configure({ url: savedHub }); }
  if (Party.configure) { Party.configure({ lang: LANG }); }
  Brek.loadCfg();
  var data=BREK_DATA, source='bundled';
  if(LANG==='ru'){
    try {
      var pending=Brek.party.resumable(), saved=TV.store.get('ruboxPackSnapshot',null);
      if(pending&&saved&&saved.data&&(!pending.Q||!pending.Q.item||saved.data.items.some(function(q){return q.id===pending.Q.item;}))){data=saved.data;source=saved.source;}
      else if(new URLSearchParams(location.search).get('pack')==='winter'&&window.RuBoxWinterPack){data=BaloneyPack.parse(JSON.stringify(window.RuBoxWinterPack),BREK_DATA);source='winter';}
      else {var custom=window.localStorage.getItem(BaloneyPack.STORAGE);if(custom){data=BaloneyPack.parse(custom,BREK_DATA);source='local';}}
    } catch(e) { data=BREK_DATA;source='bundled'; }
    // Preserve the exact data for a TV reload in the middle of a game; future
    // editor changes are seen on a new launch after that game ends.
    try{TV.store.set('ruboxPackSnapshot',{data:data,source:source});}catch(e){}
  }
  Brek.setData(data, source);
  // This is a RuBox browser page, never close the browser or platform app.
  var leaving=false;
  TV.exit=function(){
    if(leaving)return;leaving=true;
    var finished=false;
    function done(){if(finished)return;finished=true;window.location.assign('/oss-games/');}
    try{Brek.party.closeRoom(done);}catch(error){done();}
    window.setTimeout(done,4500);
  };
  TV.go('home');
})();
