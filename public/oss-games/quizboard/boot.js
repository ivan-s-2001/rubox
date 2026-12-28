/* RuBox desktop launch adapter: keep upstream TV engine/Party API unchanged. */
(function(){
  'use strict';
  const p=new URLSearchParams(location.search);
  if(p.get('lang')!=='ru'){p.set('lang','ru');history.replaceState(null,'',location.pathname+'?'+p.toString()+location.hash);}
  try{
    const u=new URL(p.get('hub')||'/oss-party',location.href);
    if(u.protocol==='http:'||u.protocol==='https:')window.PARTY_URL=u.href.replace(/\/$/,'');
  }catch(e){window.PARTY_URL=location.origin+'/oss-party';}
})();
