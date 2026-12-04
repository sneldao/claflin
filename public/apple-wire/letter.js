(function () {
  'use strict';
  var DATA = JSON.parse(document.getElementById('editions').textContent);
  var EDS = DATA.editions;
  var KEY = 'claflin.study.apple.illustrated.watch.v1';
  var live = document.getElementById('live');
  var amount = 100;
  var memIndex = null;      // this-visit fallback when storage throws
  var storageOK = true;
  var toggledThisVisit = false;

  function readWatch() {
    var raw;
    try { raw = window.localStorage.getItem(KEY); }
    catch (e) { storageOK = false; return memIndex; }
    if (raw === null) return null;
    try {
      var v = JSON.parse(raw);
      return (v && (v.lastIndex === 0 || v.lastIndex === 1)) ? v.lastIndex : null;
    } catch (e) { return null; }  // corrupt value = no preference
  }
  function writeWatch(i) {
    try { window.localStorage.setItem(KEY, JSON.stringify({ lastIndex: i })); }
    catch (e) { storageOK = false; memIndex = i; }
  }
  function clearWatch() {
    try { window.localStorage.removeItem(KEY); } catch (e) { storageOK = false; }
    memIndex = null;
  }


  /* House funnel beacon — same contract as the app's lib/funnel/client.ts:
     enums and booleans only, per-tab random visit id, honouring Global
     Privacy Control, Do Not Track and automated browsers. Silent on file://
     and never surfaces failure. Sharing the app's session keys means the
     walk into a desk is one continuous visit, counted once. */
  (function beacon() {
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
    var nav = navigator;
    if (nav.globalPrivacyControl === true || nav.doNotTrack === '1' || nav.webdriver === true) return;
    var VISIT_KEY = 'claflin.visit.v1';
    var SEEN_KEY = 'claflin.seen.v1';
    var visit = null;
    try { visit = JSON.parse(window.sessionStorage.getItem(VISIT_KEY) || 'null'); } catch (e) { visit = null; }
    if (!visit || typeof visit.id !== 'string') {
      var newcomer = true;
      try {
        if (window.localStorage.getItem(SEEN_KEY)) newcomer = false;
        else for (var i = 0; i < window.localStorage.length; i += 1) {
          var k = window.localStorage.key(i);
          if (k && k.indexOf('claflin.') === 0) { newcomer = false; break; }
        }
      } catch (e) { /* storage blocked: count as new */ }
      var bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      var bin = '';
      bytes.forEach(function (b) { bin += String.fromCharCode(b); });
      visit = {
        id: btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
        newcomer: newcomer,
        instructed: false,
        opened: false
      };
      try { window.localStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* storage may be blocked */ }
    }
    if (visit.opened) return;
    visit.opened = true;
    try { window.sessionStorage.setItem(VISIT_KEY, JSON.stringify(visit)); } catch (e) { /* memory copy still holds */ }
    var body = JSON.stringify({
      visit: visit.id,
      newcomer: visit.newcomer,
      events: [{ event: 'visit_started', landing: 'study' }]
    });
    try {
      var blob = new Blob([body], { type: 'application/json' });
      if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon('/api/funnel', blob)) return;
      fetch('/api/funnel', { method: 'POST', body: body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(function () {});
    } catch (e) { /* counting must never break the study */ }
  })();

  var previousVisit = readWatch();          // immutable for this load
  var editionIndex = previousVisit === null ? 0 : Math.min(previousVisit + 1, EDS.length - 1);
  if (previousVisit !== null && editionIndex > previousVisit) writeWatch(editionIndex);
  var userWatching = previousVisit !== null;

  function ed() { return EDS[editionIndex]; }
  function hhmm(iso) {
    var d = new Date(iso);
    return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }
  function hhmmss(iso) {
    var d = new Date(iso);
    return hhmm(iso) + ':' + String(d.getUTCSeconds()).padStart(2, '0');
  }
  function stampText(e) { return 'Recorded edition · 4 Dec 2026 · ' + hhmm(e.at) + ' UTC'; }
  function usd(v) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(v));
  }
  function money(v) {  // full precision, evidence views only
    var n = Number(v);
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  }
  function el(id) { return document.getElementById(id); }
  function setText(id, t) { el(id).textContent = t; }

  var ROUTES = { '': 'home', '#home': 'home', '#desk': 'desk', '#ticket': 'ticket', '#estimate': 'estimate' };
  function currentRoute() {
    var h = location.hash;
    return Object.prototype.hasOwnProperty.call(ROUTES, h) ? ROUTES[h] : 'home';
  }

  function proofHTML(container, e) {
    var p = e.proof;
    var sign = Number(p.spreadBps) > 0 ? '+' : '';
    var rows = [
      ['Jupiter mark · ' + hhmmss(e.at) + ' UTC', money(e.price) + ' per AAPLx'],
      ['Independent check · ' + hhmmss(p.at) + ' UTC', ''],
      ['Tokenized RWA aggregate', money(p.rwa)],
      ['Token, mint-verified', money(p.token)],
      ['Raydium pool (' + p.dex + ')', money(p.pool)],
      ['Pool vs aggregate', sign + p.spreadBps + ' bps']
    ];
    container.innerHTML = '';
    rows.forEach(function (r) {
      var div = document.createElement('div');
      var dt = document.createElement('dt'); dt.textContent = r[0];
      var dd = document.createElement('dd'); dd.textContent = r[1];
      div.appendChild(dt); div.appendChild(dd);
      container.appendChild(div);
    });
    var attr = document.createElement('p');
    attr.className = 'attr';
    attr.textContent = p.attribution;
    container.appendChild(attr);
    var note = document.createElement('p');
    note.className = 'note';
    note.textContent = 'A Jupiter estimate is sized to your order; the CoinGecko check is a dated observation. Neither is an exchange fill.';
    container.appendChild(note);
  }

  function renderDelta() {
    var d = el('home-delta'), main = el('delta-main'), sub = el('delta-sub');
    if (!(userWatching && !toggledThisVisit && previousVisit !== null)) { d.hidden = true; return; }
    var e = ed();
    if (editionIndex > previousVisit) {
      var diff = Number(e.price) - Number(EDS[previousVisit].price);
      var cents = Math.round(Math.abs(diff) * 100);
      main.textContent = 'About ' + cents + '¢ ' + (diff < 0 ? 'lower' : 'higher') + ' per AAPLx.';
      sub.textContent = hhmm(EDS[previousVisit].at) + ' → ' + hhmm(e.at) + ' UTC · next recorded edition';
    } else {
      main.textContent = 'No newer reading in this study.';
      sub.textContent = '';
    }
    d.hidden = false;
  }

  function renderWatch() {
    var b = el('watch'), b2 = el('est-watch');
    var label = userWatching ? 'Watching AAPLx ✓' : 'Watch AAPLx';
    b.textContent = label; b2.textContent = label;
    b.setAttribute('aria-pressed', String(userWatching));
    b2.setAttribute('aria-pressed', String(userWatching));
    var note = el('watch-note');
    if (!storageOK) note.textContent = 'Watch lasts for this visit only — device storage unavailable.';
    else if (userWatching) note.textContent = 'Tap again to unwatch.';
    else note.textContent = 'Only on this device.';
    renderDelta();
  }

  function renderEstimate() {
    var e = ed();
    var q = e.quotes[String(amount)];
    setText('est-headline', amount + ' USDC → about ' + q.short + ' AAPLx');
    setText('est-fee', (q.feeBps / 100).toFixed(2) + '%');
    setText('est-expiry', hhmmss(q.expiresAt) + ' UTC');
    setText('est-stamp', stampText(e));
    var r = el('est-receipt');
    r.innerHTML = '';
    [
      ['You would get', q.out + ' AAPLx (Backed / xStocks)'],
      ['Route', 'Jupiter ' + q.router + ' on Solana'],
      ['Quoted at', hhmmss(q.quotedAt) + ' UTC, 4 Dec 2026'],
      ['Expired at', hhmmss(q.expiresAt) + ' UTC, 4 Dec 2026'],
      ['Slot', String(q.slot)],
      ['Multiplier', q.multiplier],
      ['Venue fee', q.feeBps + ' bps'],
      ['Slippage tolerance', q.slippageBps + ' bps'],
      ['Price impact', q.impactPercent + '%']
    ].forEach(function (row) {
      var div = document.createElement('div');
      var dt = document.createElement('dt'); dt.textContent = row[0];
      var dd = document.createElement('dd'); dd.textContent = row[1];
      div.appendChild(dt); div.appendChild(dd);
      r.appendChild(div);
    });
  }

  function render() {
    var e = ed();
    setText('home-stamp', stampText(e));
    setText('home-mark', usd(e.price));
    setText('desk-stamp', stampText(e));
    setText('ticket-stamp', stampText(e));
    proofHTML(el('desk-proof'), e);
    proofHTML(el('est-proof'), e);
    renderEstimate();
    renderWatch();
  }

  var ANNOUNCE = { home: 'Apple after hours', desk: 'Two prices, different jobs', ticket: 'Paper ticket', estimate: 'Estimate' };
  function show(view, focus) {
    ['home', 'desk', 'ticket', 'estimate'].forEach(function (v) {
      el('view-' + v).hidden = v !== view;
    });
    if (view === 'estimate') renderEstimate();
    var h = document.querySelector('#view-' + view + ' h1');
    if (focus !== false && h) { h.setAttribute('tabindex', '-1'); h.focus(); }
    live.textContent = ANNOUNCE[view] + ' view shown.';
  }
  function go(hash, focus) {
    if (location.hash === hash || (hash === '' && location.hash === '')) show(ROUTES[hash] || 'home', focus);
    else location.hash = hash;
  }

  window.addEventListener('hashchange', function () { show(currentRoute()); });

  function toggleWatch() {
    toggledThisVisit = true;
    if (userWatching) {
      clearWatch(); userWatching = false;
      live.textContent = 'Stopped watching AAPLx.';
    } else {
      writeWatch(editionIndex); userWatching = true;
      live.textContent = storageOK ? 'Watching AAPLx on this device.' : 'Watching AAPLx for this visit.';
    }
    renderWatch();
  }
  el('watch').addEventListener('click', toggleWatch);
  el('est-watch').addEventListener('click', toggleWatch);
  el('ask').addEventListener('click', function () { go('#desk'); });
  el('try-quote').addEventListener('click', function () { go('#ticket'); });
  el('desk-back').addEventListener('click', function () { go(''); });
  el('ticket-back').addEventListener('click', function () { go('#desk'); });
  el('est-change').addEventListener('click', function () { go('#ticket'); });
  el('est-back').addEventListener('click', function () { go(''); });
  el('show-est').addEventListener('click', function () { go('#estimate'); });
  document.querySelectorAll('input[name="study-amount"]').forEach(function (c) {
    c.addEventListener('change', function () {
      amount = Number(c.value);
      document.querySelectorAll('#view-estimate details.deep').forEach(function (d) { d.open = false; });
    });
  });

  el('jesse-img').src = '/apple-wire/jesse.webp';
  render();
  show(currentRoute(), false);
})();
