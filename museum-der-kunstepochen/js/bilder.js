/* Museum der Kunstepochen – bilder.js
   Bild-URLs für Wikimedia Commons (MD5-Pfad wie bei MediaWiki), Ladefolge mit Ausweichdateien,
   optionale Offline-Bilder (bilder/bilder-offline.js). Es werden ausschließlich die in daten.js
   genannten Commons-Dateien verwendet. */
(function () {
  'use strict';
  var KM = window.KM = window.KM || {};

  // ------------------------------------------------------------------ MD5 (für Commons-Pfade)
  var K = new Int32Array(64);
  for (var i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  var S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];

  function utf8(s) {
    if (window.TextEncoder) return new TextEncoder().encode(s);
    var u = unescape(encodeURIComponent(s)), a = new Uint8Array(u.length);
    for (var i = 0; i < u.length; i++) a[i] = u.charCodeAt(i);
    return a;
  }
  function md5(str) {
    var b = utf8(str), len = b.length, nb = ((len + 8) >> 6) + 1, w = new Int32Array(nb * 16), i;
    for (i = 0; i < len; i++) w[i >> 2] |= b[i] << ((i % 4) * 8);
    w[len >> 2] |= 0x80 << ((len % 4) * 8);
    w[nb * 16 - 2] = len * 8;
    var a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
    for (var blk = 0; blk < nb; blk++) {
      var A = a0, B = b0, C = c0, D = d0, F, g;
      for (i = 0; i < 64; i++) {
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        F = (F + A + K[i] + w[blk * 16 + g]) | 0;
        A = D; D = C; C = B;
        var s = S[(i >> 4) * 4 + (i % 4)];
        B = (B + ((F << s) | (F >>> (32 - s)))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    var out = '', arr = [a0, b0, c0, d0];
    for (i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var v = (arr[i] >>> (j * 8)) & 255; out += (v < 16 ? '0' : '') + v.toString(16); }
    return out;
  }
  KM.md5 = md5;

  // ------------------------------------------------------------------ Commons-URLs
  var BASIS = 'https://upload.wikimedia.org/wikipedia/commons/';
  function normal(name) {
    var n = name.replace(/ /g, '_');
    return n.charAt(0).toUpperCase() + n.slice(1);
  }
  function enc(n) { return encodeURIComponent(n); }
  function endung(n) { return n.split('.').pop().toLowerCase(); }

  KM.commons = {
    seite: function (name) { return 'https://commons.wikimedia.org/wiki/File:' + enc(normal(name)); },
    original: function (name) { var n = normal(name), h = md5(n); return BASIS + h[0] + '/' + h.slice(0, 2) + '/' + enc(n); },
    /* Vorschaubild in Breite b. kurz=true: MediaWiki kürzt lange Namen (> 160 Byte) zu "thumbnail.ext". */
    vorschau: function (name, b, kurz) {
      var n = normal(name), h = md5(n), e = endung(n);
      var tn = kurz ? 'thumbnail.' + e : n, datei;
      if (e === 'tif' || e === 'tiff') datei = 'lossy-page1-' + b + 'px-' + enc(tn) + '.jpg';
      else if (e === 'svg') datei = b + 'px-' + enc(tn) + '.png';
      else datei = b + 'px-' + enc(tn);
      return BASIS + 'thumb/' + h[0] + '/' + h.slice(0, 2) + '/' + enc(n) + '/' + datei;
    },
    langerName: function (name) { return utf8(normal(name)).length > 160; }
  };

  /* Liste möglicher URLs für ein Werk in gewünschter Breite (Reihenfolge = Ladeversuche). */
  KM.bildKandidaten = function (werk, breite) {
    var b = werk.bild, liste = [];
    var off = window.KM_OFFLINE_BILDER && window.KM_OFFLINE_BILDER[werk.id];
    if (off) {
      if (breite <= 400 && off.k) liste.push(off.k);
      if (off.m) liste.push(off.m);
      if (off.k && liste.indexOf(off.k) < 0) liste.push(off.k);
    }
    if (!b || b.status !== 'frei') return liste;
    b.dateien.forEach(function (d, i) {
      var e = endung(d);
      var bekannteBreite = i === 0 ? b.breite : 0;
      if (bekannteBreite && bekannteBreite <= breite && e !== 'tif' && e !== 'tiff') { liste.push(KM.commons.original(d)); return; }
      var lang = KM.commons.langerName(d);
      liste.push(KM.commons.vorschau(d, breite, lang));
      liste.push(KM.commons.vorschau(d, breite, !lang));
    });
    // letzte Rückfallebene: Originaldatei (nur wenn nicht riesig und kein TIFF)
    b.dateien.forEach(function (d, i) {
      var e = endung(d);
      if (e === 'tif' || e === 'tiff') return;
      if (i === 0 && b.breite > 4500) return;
      var u = KM.commons.original(d);
      if (liste.indexOf(u) < 0) liste.push(u);
    });
    return liste;
  };

  // ------------------------------------------------------------------ Laden mit Rückfallebenen
  var cache = {};       // werkId|breite -> {status:'ok'|'fehler', url, img}
  var warten = {};      // laufende Ladevorgänge -> Callback-Listen

  function ladeUrl(url, ms, fertig) {
    var img = new Image(), erledigt = false;
    if (url.indexOf('data:') !== 0) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    var timer = setTimeout(function () { if (!erledigt) { erledigt = true; img.src = ''; fertig(null); } }, ms);
    img.onload = function () { if (erledigt) return; erledigt = true; clearTimeout(timer); fertig(img.naturalWidth > 0 ? img : null); };
    img.onerror = function () { if (erledigt) return; erledigt = true; clearTimeout(timer); fertig(null); };
    img.src = url;
  }

  /* Lädt das Bild eines Werks. cb(img|null, url) */
  KM.ladeWerkBild = function (werk, breite, cb) {
    var key = werk.id + '|' + breite;
    var c = cache[key];
    if (c) { setTimeout(function () { cb(c.img, c.url); }, 0); return; }
    if (warten[key]) { warten[key].push(cb); return; }
    warten[key] = [cb];
    var liste = KM.bildKandidaten(werk, breite), i = 0;
    function weiter() {
      if (i >= liste.length) { abschliessen(null, null); return; }
      var url = liste[i++];
      ladeUrl(url, url.indexOf('data:') === 0 ? 30000 : 20000, function (img) { if (img) abschliessen(img, url); else weiter(); });
    }
    function abschliessen(img, url) {
      cache[key] = { img: img, url: url };
      var cbs = warten[key]; delete warten[key];
      cbs.forEach(function (f) { try { f(img, url); } catch (e) { console.error(e); } });
    }
    weiter();
  };
  KM.bildCacheStatus = function (werk, breite) { return cache[werk.id + '|' + breite]; };
  /* Gibt es eine nutzbare Abbildung? (freie Commons-Datei oder lokal eingebundene Datei) */
  KM.hatBild = function (werk) { return werk.bild.status === 'frei' || !!(window.KM_OFFLINE_BILDER && window.KM_OFFLINE_BILDER[werk.id]); };
  KM.eigenesBild = function (werk) { var o = window.KM_OFFLINE_BILDER && window.KM_OFFLINE_BILDER[werk.id]; return o && o.eigen ? o : null; };

  /* <img>-Element mit Rückfallebenen befüllen (für Dialoge und Karten) */
  KM.bildInElement = function (imgEl, werk, breite, beiFehler) {
    KM.ladeWerkBild(werk, breite, function (img, url) {
      if (img && url) { imgEl.crossOrigin = url.indexOf('data:') === 0 ? null : 'anonymous'; imgEl.src = url; imgEl.classList.add('geladen'); }
      else if (beiFehler) beiFehler();
    });
  };
})();
