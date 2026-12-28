/* RuBox integration: local pack only; never fetch a third-party content bank. */
(function () {
  'use strict';
  var m = /[?&]hub=([^&#]+)/.exec(window.location.search || '');
  TV.init({ id: 'brekhnya', title: L('Брехня', 'Baloney') });
  var savedHub = TV.store.get('hub', null);
  if (m) { Party.configure({ url: decodeURIComponent(m[1]) }); }
  else if (savedHub) { Party.configure({ url: savedHub }); }
  if (Party.configure) { Party.configure({ lang: LANG }); }
  Brek.loadCfg();
  Brek.setData(BREK_DATA, 'bundled');
  TV.go('home');
})();
