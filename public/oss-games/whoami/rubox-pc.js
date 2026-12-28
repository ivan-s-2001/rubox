/* RuBox desktop launch: browser-only adapter, no game rule overrides. */
(function () {
  'use strict';
  var args=new URLSearchParams(location.search);
  var hub=args.get('hub');
  var fallback='http://'+(location.hostname||'127.0.0.1')+':8787';
  try {
    var u=new URL(hub||fallback);
    if(u.protocol!=='http:'&&u.protocol!=='https:') throw new Error('invalid protocol');
    if(u.username||u.password||u.search||u.hash) throw new Error('invalid hub');
    window.Party.configure({url:u.origin+u.pathname.replace(/\/$/,'')});
  } catch(e) { window.Party.configure({url:fallback}); }
  document.body.setAttribute('data-rubox-pc','true');
  var exit=TV.exit;
  TV.exit=function(){if(window.tizen||window.webOS)return exit.apply(TV,arguments); location.href='../index.html';};
})();
