/* Museum der Kunstepochen – ui.js
   Dialoge (Gemälde mit Tabs „Entdecken“/„Informationen“, Infotafeln, Lageplan, Vergrößerung,
   Hilfe, Bildnachweise), Bedienleiste und Hinweise. */
(function () {
  'use strict';
  var KM = window.KM = window.KM || {};
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  KM.esc = esc;

  function UI(app) {
    this.app = app; this.d = app.daten;
    this.epochen = {}; var self = this;
    this.d.epochen.forEach(function (e) { self.epochen[e.id] = e; });
    this.stapel = [];   // offene Dialoge
    this.zuletztFokus = null;
    // Schließen-Knöpfe und Klick auf Hintergrund
    document.querySelectorAll('.overlay').forEach(function (ov) {
      if (ov.id === 'start') return;
      ov.addEventListener('click', function (e) { if (e.target === ov && ov.id !== 'zoom') self.schliesse(ov.id); });
      ov.querySelectorAll('[data-schliessen]').forEach(function (b) { b.addEventListener('click', function () { self.schliesse(ov.id); }); });
    });
    $('tabEntdecken').addEventListener('click', function () { self.tab('entdecken'); });
    $('tabInfo').addEventListener('click', function () { self.tab('info'); });
    document.querySelector('#dlgWerk .tabs').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { self.tab(self.aktTab === 'entdecken' ? 'info' : 'entdecken'); (self.aktTab === 'info' ? $('tabInfo') : $('tabEntdecken')).focus(); }
    });
    $('werkZurueck').addEventListener('click', function () { self.werkBlaettern(-1); });
    $('werkWeiter').addEventListener('click', function () { self.werkBlaettern(1); });
    $('werkMarkieren').addEventListener('click', function () { if (self.aktWerk) self._markierKnopf(self.app.markieren(self.aktWerk)); });
    $('werkZoom').addEventListener('click', function () { self.zoomOeffnen(self.aktWerk); });
    this._zoomInit();
    this._karteInit();
  }

  // ------------------------------------------------------------------ Dialog-Verwaltung
  UI.prototype.oeffne = function (id) {
    var el = $(id);
    if (!el.hidden && this.stapel.indexOf(id) >= 0) return;
    if (!this.stapel.length) this.zuletztFokus = document.activeElement;
    el.hidden = false;
    this.stapel = this.stapel.filter(function (x) { return x !== id; }); this.stapel.push(id);
    el.style.zIndex = 20 + this.stapel.length; // zuletzt geöffnetes Fenster liegt oben
    document.body.classList.add('dialog-offen');
    this.app.dialogGeoeffnet();
    var f = el.querySelector('[data-schliessen]') || el.querySelector('button');
    setTimeout(function () { if (f) f.focus({ preventScroll: true }); }, 30);
  };
  UI.prototype.schliesse = function (id) {
    var el = $(id); if (!el || el.hidden) return;
    if (id === 'quiz' && this.app.zustand.neuGehaengt) { this.app.zustand.neuGehaengt = false; this.app.speichern(); this.toast('Die Bilder werden umgehängt …'); setTimeout(function () { location.reload(); }, 300); }
    el.hidden = true;
    this.stapel = this.stapel.filter(function (x) { return x !== id; });
    if (id === 'zoom') this._zoomAus();
    if (!this.stapel.length) {
      document.body.classList.remove('dialog-offen');
      this.app.dialogGeschlossen();
      var c = $('szene'); if (c && this.app.imMuseum) c.focus({ preventScroll: true });
    } else {
      var oben = $(this.stapel[this.stapel.length - 1]).querySelector('[data-schliessen]'); if (oben) oben.focus({ preventScroll: true });
    }
  };
  UI.prototype.schliesseOberstes = function () { if (this.stapel.length) this.schliesse(this.stapel[this.stapel.length - 1]); };
  UI.prototype.offen = function () { return this.stapel.length > 0; };
  UI.prototype.fokusFalle = function (e) {
    if (e.key !== 'Tab' || !this.stapel.length) return;
    var el = $(this.stapel[this.stapel.length - 1]);
    var f = Array.prototype.filter.call(el.querySelectorAll('button, a[href], input, select, [tabindex]:not([tabindex="-1"])'), function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!f.length) return;
    var erst = f[0], letzt = f[f.length - 1];
    if (e.shiftKey && document.activeElement === erst) { e.preventDefault(); letzt.focus(); }
    else if (!e.shiftKey && document.activeElement === letzt) { e.preventDefault(); erst.focus(); }
  };

  UI.prototype.toast = function (text, ms) {
    var t = $('toast'); t.textContent = text; t.classList.add('zeigen');
    clearTimeout(this._toastT); this._toastT = setTimeout(function () { t.classList.remove('zeigen'); }, ms || 3200);
  };

  // ------------------------------------------------------------------ Bedienleiste
  UI.prototype.hudAktualisieren = function (ortName, besucht) {
    $('ortName').textContent = ortName || '';
    var n = 0, self = this, html = '';
    this.d.epochen.forEach(function (e) {
      var an = besucht['raum' + e.nr]; if (an) n++;
      html += '<i class="' + (an ? 'an' : '') + '" style="--c:' + e.farbe + '" title="' + esc(e.name) + '"></i>';
    });
    if (this._letztePunkte !== html) { $('raumPunkte').innerHTML = html; this._letztePunkte = html; }
    $('fortschritt').textContent = 'Räume besucht: ' + n + ' von 11';
    var lz = $('btnLernzettel'); lz.classList.toggle('hervor', !!self.app.zustand.freigeschaltet);
    lz.title = self.app.zustand.freigeschaltet ? 'Lernzettel herunterladen (PDF)' : 'Lernzettel – wird nach der Auswertung freigeschaltet';
  };

  // ------------------------------------------------------------------ Werkdialog
  UI.prototype.werkOeffnen = function (werkId, tab) {
    var w = this.app.werkNachId[werkId]; if (!w) return;
    this.aktWerk = w;
    var ep = this.epochen[w.epoche], raum = this.epochen[KM.raumVon(w)], el = $('dlgWerk'), offen = KM.aufgeloest();
    el.style.setProperty('--c', raum.farbe);
    $('werkRaum').textContent = 'Hängt in Raum ' + raum.nr + ' · ' + raum.name; $('werkRaum').style.setProperty('--c', raum.farbe);
    $('werkTitel').textContent = w.titel;
    this._markierKnopf(KM.istMarkiert(w));
    $('werkUnter').textContent = w.kuenstler + ' · ' + w.jahr;
    // Bild
    var box = $('werkBild'); box.innerHTML = '';
    if (KM.hatBild(w)) {
      var lade = document.createElement('div'); lade.className = 'lade'; lade.textContent = 'Abbildung wird geladen …';
      var img = document.createElement('img'); img.alt = w.titel + ' von ' + w.kuenstler + ' (' + w.jahr + ')';
      img.addEventListener('click', function () { this.zoomOeffnen(w); }.bind(this));
      box.appendChild(lade); box.appendChild(img);
      KM.bildInElement(img, w, 960, function () {
        lade.innerHTML = 'Die Abbildung konnte nicht geladen werden.<br><small>Prüfe die Internetverbindung – Quelle: Wikimedia Commons.</small>';
      });
      img.addEventListener('load', function () { lade.remove(); });
      $('werkZoom').disabled = false;
    } else {
      box.innerHTML = this._ohneBildHtml(w);
      $('werkZoom').disabled = true;
    }
    // Entdecken
    var e = w.entdecken;
    $('panelEntdecken').innerHTML =
      '<h3>Was ist zu sehen?</h3><p>' + esc(e.text) + '</p>' +
      '<h3>Schau genau hin</h3><ol class="fragen">' + e.fragen.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ol>' +
      '<div class="wusstest"><b>Schon gewusst?</b>' + esc(e.wusstest) + '</div>';
    // Informationen
    var nachweis = this._nachweisHtml(w);
    if (!offen) {
      // Vor der Auswertung keine Epoche verraten: Fakten, die beim Detektivspiel helfen, aber nicht die Lösung
      $('panelInfo').innerHTML =
        '<dl class="fakten"><dt>Künstler*in</dt><dd>' + esc(w.kuenstler) + '</dd><dt>Entstehung</dt><dd>' + esc(w.jahr) + '</dd>' +
        '<dt>Technik</dt><dd>' + esc(w.technik) + '</dd><dt>Standort</dt><dd>' + esc(w.ort) + '</dd>' +
        '<dt>Epoche</dt><dd><i>Das findest du heraus.</i></dd></dl>' +
        '<div class="wusstest"><b>Passt dieses Bild in Raum ' + raum.nr + ' (' + esc(raum.name) + ')?</b>Vergleiche Entstehungsjahr, Farben, Motive und Malweise mit der Infotafel des Raums. ' +
        'Passt es nicht, markiere es unten mit „Hängt hier falsch“. Die Epoche und mehr zur Einordnung erfährst du, wenn die Mission erfüllt ist. <button type="button" class="linkknopf" id="zurTafel">Infotafel von Raum ' + raum.nr + ' öffnen</button></div>' +
        nachweis;
      var selbst = this;
      $('zurTafel').addEventListener('click', function () { selbst.epocheOeffnen(raum.id); });
      this.tab(tab || 'entdecken');
      this.oeffne('dlgWerk');
      this.app.werkGesehen(w);
      return;
    }
    $('panelInfo').innerHTML =
      '<dl class="fakten"><dt>Künstler*in</dt><dd>' + esc(w.kuenstler) + '</dd><dt>Entstehung</dt><dd>' + esc(w.jahr) + '</dd>' +
      '<dt>Technik</dt><dd>' + esc(w.technik) + '</dd><dt>Standort</dt><dd>' + esc(w.ort) + '</dd>' +
      '<dt>Epoche</dt><dd>' + esc(ep.name) + (w.hinweisEpoche ? ' (' + esc(w.hinweisEpoche) + ')' : '') + ' · ' + esc(ep.zeitKurz) + '</dd></dl>' +
      '<p>' + esc(w.info) + '</p>' +
      '<h3>Typisch für die Epoche</h3><p>' + esc(ep.kurz) + ' <button type="button" class="linkknopf" id="zurTafel">Ganze Informationstafel öffnen</button></p>' +
      nachweis;
    var self = this;
    $('zurTafel').addEventListener('click', function () { self.epocheOeffnen(ep.id); });
    this.tab(tab || 'entdecken');
    this.oeffne('dlgWerk');
    this.app.werkGesehen(w);
  };
  UI.prototype._markierKnopf = function (an) {
    var b = $('werkMarkieren');
    b.hidden = KM.aufgeloest();
    b.setAttribute('aria-pressed', an ? 'true' : 'false');
    b.textContent = an ? 'Als Irrläufer markiert' : 'Hängt hier falsch';
  };
  UI.prototype._ohneBildHtml = function (w) {
    var b = w.bild, links = (b.links || []).map(function (l) { return '<li><a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a></li>'; }).join('');
    var titel = b.status === 'geschuetzt' ? 'Abbildung aus urheberrechtlichen Gründen nicht gezeigt' : 'Keine geprüfte freie Abbildung verfügbar';
    return '<div class="ohne-bild"><h3>' + esc(titel) + '</h3><p>' + esc(b.lizenz) + '</p><p>' + esc(b.hinweis || '') + '</p>' +
      (links ? '<p>Werk online ansehen:</p><ul>' + links + '</ul>' : '') + '</div>';
  };
  UI.prototype._nachweisHtml = function (w) {
    var b = w.bild, eig = KM.eigenesBild(w);
    if (eig) return '<div class="nachweis"><b>Bildnachweis:</b> ' + esc(eig.nachweis || 'Lokal eingebundene Bilddatei (Nutzungsrechte liegen bei der einbindenden Schule/Lehrkraft).') + '</div>';
    if (b.status !== 'frei') return '<div class="nachweis"><b>Bildrechte:</b> ' + esc(b.lizenz) + '</div>';
    var st = KM.bildCacheStatus(w, 960), datei = b.dateien[0];
    if (st && st.url) b.dateien.forEach(function (d) { if (st.url.indexOf(encodeURIComponent(d.replace(/ /g, '_')).slice(0, 30)) >= 0) datei = d; });
    return '<div class="nachweis"><b>Bildnachweis:</b> ' + esc(b.urheber) + ', „' + esc(w.titel) + '“ (' + esc(w.jahr) + '). ' + esc(b.lizenz) +
      (b.hinweis ? ' ' + esc(b.hinweis) : '') + ' Quelle: <a href="' + esc(KM.commons.seite(datei)) + '" target="_blank" rel="noopener">Wikimedia Commons</a>.</div>';
  };
  UI.prototype.tab = function (welcher) {
    this.aktTab = welcher;
    var ent = welcher === 'entdecken';
    $('tabEntdecken').setAttribute('aria-selected', ent); $('tabInfo').setAttribute('aria-selected', !ent);
    $('tabEntdecken').tabIndex = ent ? 0 : -1; $('tabInfo').tabIndex = ent ? -1 : 0;
    $('panelEntdecken').hidden = !ent; $('panelInfo').hidden = ent;
  };
  UI.prototype.werkBlaettern = function (r) {
    var E = this.epochen, liste = this.d.werke.slice().sort(function (a, b) { return E[KM.raumVon(a)].nr - E[KM.raumVon(b)].nr; });
    var w = this.aktWerk, i = liste.indexOf(w);
    var n = liste[(i + r + liste.length) % liste.length];
    var tab = this.aktTab;
    this.werkOeffnen(n.id, tab);
    if (KM.raumVon(n) !== KM.raumVon(w) && this.app.imMuseum && !this.app.ohne3D) this.app.zuRaum('raum' + this.epochen[KM.raumVon(n)].nr, true);
  };

  // ------------------------------------------------------------------ Informationstafel
  UI.prototype.epocheOeffnen = function (epId) {
    var ep = this.epochen[epId], self = this;
    $('dlgEpoche').style.setProperty('--c', ep.farbe);
    $('epKopf').style.setProperty('--c', ep.farbe);
    $('epRaum').textContent = 'Raum ' + ep.nr + ' · Informationstafel'; $('epRaum').style.setProperty('--c', ep.farbe);
    $('epTitel').textContent = ep.name;
    $('epZeit').textContent = 'Zeitrahmen: ' + ep.zeitraum;
    var werke = this.d.werke.filter(function (w) { return KM.raumVon(w) === epId; });
    $('epInhalt').innerHTML =
      '<section><h3>Historischer Hintergrund</h3><p>' + esc(ep.hintergrund) + '</p></section>' +
      '<section><h3>Typische Merkmale</h3><ul>' + ep.merkmale.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></section>' +
      '<section><h3>Farben</h3><div class="palette">' + ep.palette.map(function (p) { return '<i style="background:' + p + '"></i>'; }).join('') + '</div><p>' + esc(ep.farben) + '</p></section>' +
      '<section><h3>Typische Motive</h3><div class="chips">' + ep.motive.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('') + '</div>' +
      '<h3 style="margin-top:14px">Wichtige Künstler*innen</h3><div class="chips">' + ep.kuenstler.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('') + '</div></section>' +
      '<div class="merkhilfe"><b>MERKHILFE</b>' + esc(ep.merkhilfe) + '</div>' +
      '<section style="grid-column:1/-1"><h3>Werke in diesem Raum</h3><div class="raumwerke">' + werke.map(function (w) {
        return '<button type="button" data-werk="' + esc(w.id) + '"><span class="mini" data-mini="' + esc(w.id) + '">' + (KM.hatBild(w) ? '' : 'ohne Abbildung') + '</span><b>' + esc(w.titel) + '</b><small>' + esc(w.kuenstler) + ', ' + esc(w.jahr) + '</small></button>';
      }).join('') + '</div></section>';
    $('epInhalt').querySelectorAll('[data-werk]').forEach(function (b) { b.addEventListener('click', function () { self.schliesse('dlgEpoche'); self.werkOeffnen(b.getAttribute('data-werk')); }); });
    werke.forEach(function (w) { self.miniBild($('epInhalt').querySelector('[data-mini="' + w.id + '"]'), w, 330); });
    this.oeffne('dlgEpoche');
    this.app.epocheGelesen(ep);
  };
  UI.prototype.miniBild = function (box, w, breite) {
    if (!box || !KM.hatBild(w)) return;
    var img = document.createElement('img'); img.alt = ''; img.loading = 'lazy';
    KM.bildInElement(img, w, breite || 330, function () { box.textContent = 'Bild nicht geladen'; });
    box.appendChild(img);
  };

  // ------------------------------------------------------------------ Lageplan
  UI.prototype._karteInit = function () {
    var self = this, cv = $('karteCanvas');
    cv.addEventListener('click', function (e) {
      if (!self._karteMap) return;
      var r = cv.getBoundingClientRect(), f = cv.width / r.width;
      var x = self._karteMap.invX((e.clientX - r.left) * f), z = self._karteMap.invZ((e.clientY - r.top) * f);
      var raum = self.app.museumRaumAn(x, z);
      if (raum) { self.schliesse('dlgKarte'); self.app.zuRaum(raum.id); }
      else if (z > 0 && z < 16 && x > -14 && x < 14) { self.schliesse('dlgKarte'); self.app.zuOrt(0, 8.5, 0); }
    });
  };
  UI.prototype.karteOeffnen = function () {
    var self = this;
    this.oeffne('dlgKarte');
    this.karteZeichnen();
    var besucht = this.app.zustand.besucht;
    $('raumliste').innerHTML = this.d.epochen.map(function (ep) {
      var werke = self.d.werke.filter(function (w) { return KM.raumVon(w) === ep.id; });
      return '<div class="eintrag"><div class="kopfzeile"><span class="raummarke" style="--c:' + ep.farbe + '">Raum ' + ep.nr + '</span><b>' + esc(ep.name) + '</b>' +
        (besucht['raum' + ep.nr] ? '<span class="besucht-mark">✓ besucht</span>' : '') + '</div>' +
        '<div class="werke"><button type="button" data-tafel="' + ep.id + '">Infotafel</button>' +
        (self.app.ohne3D ? '' : '<button type="button" data-gehe="raum' + ep.nr + '">Hingehen</button>') +
        werke.map(function (w) { return '<button type="button" data-werk="' + esc(w.id) + '">' + (KM.istMarkiert(w) ? '🚩 ' : '') + esc(w.titel) + '</button>'; }).join('') + '</div></div>';
    }).join('') +
      '<div class="eintrag"><div class="kopfzeile"><span class="raummarke" style="--c:#4a4a4a">Lernstation</span><b>Mission &amp; Lernzettel</b></div><div class="werke">' +
      (self.app.ohne3D ? '' : '<button type="button" data-gehe="lern">Hingehen</button>') + '<button type="button" data-quiz>Mission starten</button></div></div>';
    $('raumliste').querySelectorAll('[data-gehe]').forEach(function (b) { b.addEventListener('click', function () { self.schliesse('dlgKarte'); self.app.zuRaum(b.getAttribute('data-gehe')); }); });
    $('raumliste').querySelectorAll('[data-tafel]').forEach(function (b) { b.addEventListener('click', function () { self.epocheOeffnen(b.getAttribute('data-tafel')); }); });
    $('raumliste').querySelectorAll('[data-werk]').forEach(function (b) { b.addEventListener('click', function () { self.werkOeffnen(b.getAttribute('data-werk')); }); });
    $('raumliste').querySelector('[data-quiz]').addEventListener('click', function () { self.schliesse('dlgKarte'); self.app.quiz.oeffnen(); });
  };
  UI.prototype.karteZeichnen = function () {
    var cv = $('karteCanvas'), wrap = cv.parentNode, dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext('2d');
    var p = this.app.spielerPosition();
    this._karteMap = KM.zeichneGrundriss(ctx, cv.width, cv.height, {
      raeume: this.app.museumRaeume(), besucht: this.app.zustand.besucht, spieler: this.app.ohne3D ? null : p, rand: 14 * dpr, kleineNamen: true
    });
  };

  // ------------------------------------------------------------------ Vergrößerung (Zoom & Verschieben)
  UI.prototype._zoomInit = function () {
    var self = this, ov = $('zoom'), img = $('zoomBild');
    this.z = { s: 1, x: 0, y: 0, basis: 1, zeiger: {} };
    function anwenden() {
      var z = self.z;
      img.style.transform = 'translate(' + z.x + 'px,' + z.y + 'px) scale(' + (z.basis * z.s) + ')';
    }
    this._zoomAnwenden = anwenden;
    function zoomUm(fak, cx, cy) {
      var z = self.z, alt = z.s, neu = Math.max(1, Math.min(8, alt * fak));
      var ox = window.innerWidth / 2, oy = window.innerHeight / 2;
      // Punkt unter cx,cy bleibt stehen
      z.x = cx - ox - (cx - ox - z.x) * (neu / alt); z.y = cy - oy - (cy - oy - z.y) * (neu / alt);
      z.s = neu; begrenzen(); anwenden();
    }
    function begrenzen() {
      var z = self.z, bw = img.naturalWidth * z.basis * z.s, bh = img.naturalHeight * z.basis * z.s;
      var mx = Math.max(0, (bw - window.innerWidth) / 2), my = Math.max(0, (bh - window.innerHeight) / 2);
      var cx = -bw / 2, cy = -bh / 2;
      z.x = Math.min(cx + mx, Math.max(cx - mx, z.x)); z.y = Math.min(cy + my, Math.max(cy - my, z.y));
    }
    this._zoomEinpassen = function () {
      var z = self.z; if (!img.naturalWidth) return;
      z.basis = Math.min(window.innerWidth * 0.94 / img.naturalWidth, window.innerHeight * 0.88 / img.naturalHeight);
      z.s = 1; z.x = -img.naturalWidth * z.basis / 2; z.y = -img.naturalHeight * z.basis / 2; anwenden();
    };
    img.addEventListener('load', function () { self._zoomEinpassen(); });
    window.addEventListener('resize', function () { if (!ov.hidden) self._zoomEinpassen(); });
    ov.addEventListener('wheel', function (e) { e.preventDefault(); zoomUm(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    $('zoomPlus').addEventListener('click', function () { zoomUm(1.4, window.innerWidth / 2, window.innerHeight / 2); });
    $('zoomMinus').addEventListener('click', function () { zoomUm(1 / 1.4, window.innerWidth / 2, window.innerHeight / 2); });
    $('zoomReset').addEventListener('click', function () { self._zoomEinpassen(); });
    var letzterTap = 0;
    ov.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      self.z.zeiger[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { ov.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      var jetzt = performance.now();
      if (jetzt - letzterTap < 300) { if (self.z.s > 1.05) self._zoomEinpassen(); else zoomUm(2.5, e.clientX, e.clientY); }
      letzterTap = jetzt;
    });
    ov.addEventListener('pointermove', function (e) {
      var zg = self.z.zeiger, p = zg[e.pointerId]; if (!p) return;
      var ids = Object.keys(zg);
      if (ids.length === 2) {
        var a = zg[ids[0]], b = zg[ids[1]], vorher = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY;
        var nachher = Math.hypot(a.x - b.x, a.y - b.y);
        if (vorher > 0) zoomUm(nachher / vorher, (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else {
        self.z.x += e.clientX - p.x; self.z.y += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; begrenzen(); anwenden();
      }
    });
    function weg(e) { delete self.z.zeiger[e.pointerId]; }
    ov.addEventListener('pointerup', weg); ov.addEventListener('pointercancel', weg);
  };
  UI.prototype.zoomOeffnen = function (w) {
    if (!w || !KM.hatBild(w)) return;
    var img = $('zoomBild'), self = this;
    img.removeAttribute('src'); img.style.transform = '';
    $('zoomTitel').textContent = w.kuenstler + ': ' + w.titel + ' (' + w.jahr + ') – Ziehen zum Verschieben, Mausrad/Doppeltippen/zwei Finger zum Zoomen';
    this.oeffne('zoom');
    KM.ladeWerkBild(w, 1280, function (bild, url) {
      if (bild && url) { img.crossOrigin = url.indexOf('data:') === 0 ? null : 'anonymous'; img.src = url; }
      else KM.ladeWerkBild(w, 960, function (b2, u2) { if (b2 && u2) img.src = u2; else self.toast('Die große Abbildung konnte nicht geladen werden.'); });
    });
  };
  UI.prototype._zoomAus = function () { this.z.zeiger = {}; };

  // ------------------------------------------------------------------ Bildnachweise
  UI.prototype.nachweiseOeffnen = function () {
    var ep = this.epochen;
    $('nwInhalt').innerHTML = '<p>Gemeinfreie Gemälde und ihre originalgetreuen Reproduktionen dürfen frei genutzt werden (in Deutschland § 68 UrhG). ' +
      'Werke lebender Künstler*innen sind nur eingebunden, wenn sie selbst eine freie Lizenz vergeben haben. Maßgeblich ist jeweils die verlinkte Dateiseite auf Wikimedia Commons.</p>' +
      '<table class="nachweise"><thead><tr><th>Nr.</th><th>Werk</th><th>Status</th><th>Lizenz / Quelle</th></tr></thead><tbody>' +
      this.d.werke.map(function (w) {
        var b = w.bild, q;
        if (b.status === 'frei') q = b.dateien.map(function (d, i) { return '<a href="' + esc(KM.commons.seite(d)) + '" target="_blank" rel="noopener">' + esc(d) + '</a>' + (i ? ' <small>(Ausweichdatei)</small>' : ''); }).join('<br>');
        else q = (b.links || []).map(function (l) { return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>'; }).join('<br>');
        return '<tr><td>' + w.nr + '</td><td><b>' + esc(w.kuenstler) + '</b><br>' + esc(w.titel) + ' (' + esc(w.jahr) + ')' + (KM.aufgeloest() ? '<br><small>Raum ' + ep[w.epoche].nr + ': ' + esc(ep[w.epoche].name) + '</small>' : '') + '</td>' +
          '<td>' + (b.status === 'frei' ? '<span class="status-ok">eingebunden</span>' : (KM.eigenesBild(w) ? '<span class="status-ok">lokal eingebunden</span>' : '<span class="status-nein">ohne Abbildung</span>')) + '</td>' +
          '<td>' + esc(b.lizenz) + (b.hinweis ? '<br><small>' + esc(b.hinweis) + '</small>' : '') + '<br>' + q + '</td></tr>';
      }).join('') + '</tbody></table>';
    this.oeffne('dlgNachweise');
  };

  KM.UI = UI;
})();
