/* RuBox browser launch adapter; original Doodle Party source retained. */
(function () {
  'use strict';
  var p = new URLSearchParams(location.search), hub = p.get('hub');
  if (!p.has('lang')) { try { localStorage.setItem('tv.lang','ru'); } catch (_) {} }
  if (hub) {
    try { var u = new URL(hub); if (/^https?:$/.test(u.protocol) && !u.username && !u.password && u.pathname === '/' && !u.search && !u.hash) window.PARTY_URL = u.origin; } catch (_) {}
  }
  if (!window.PARTY_URL && location.hostname) window.PARTY_URL = location.protocol + '//' + location.hostname + ':8787';
}());
