/* Museum der Kunstepochen – quiz.js
   Zuordnungsaufgabe: 33 Gemälde → 11 Epochen. Ziehen & Ablegen (Maus, Stift, Finger nach kurzem Halten)
   oder Antippen (erst Gemälde, dann Epoche). Automatische Auswertung mit Punktzahl, Fehlerübersicht
   und Erklärungen; danach Freischaltung des Lernzettel-PDFs. */
(function () {
  'use strict';
  var KM = window.KM = window.KM || {};
  function $(id) { return document.getElementById(id); }
  var esc = function (s) { return KM.esc(s); };

  function Quiz(app) {
    this.app = app; this.d = app.daten; this.auswahl = null; this.drag = null;
    var self = this;
    this.epochen = {}; this.d.epochen.forEach(function (e) { self.epochen[e.id] = e; });
    // feste, gemischte Reihenfolge pro Gerät (im Zustand gespeichert)
    if (!app.zustand.reihenfolge || app.zustand.reihenfolge.length !== this.d.werke.length) {
      var ids = this.d.werke.map(function (w) { return w.id; });
      for (var i = ids.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
      app.zustand.reihenfolge = ids; app.speichern();
    }
    if (!app.zustand.zuordnung) app.zustand.zuordnung = {};
    $('quizReset').addEventListener('click', function () { self.zuruecksetzen(); });
    $('quizAuswerten').addEventListener('click', function () { self.auswerten(); });
    $('quizPool').addEventListener('click', function (e) {
      if (e.target === $('quizPool') && self.auswahl && self.zuordnung()[self.auswahl]) { self.setzen(self.auswahl, null); }
    });
    // Ziehen auf Touch-Geräten: nach Halten Scrollen unterbinden
    document.addEventListener('touchmove', function (e) { if (self.drag && self.drag.aktiv) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointermove', function (e) { self._ziehen(e); });
    document.addEventListener('pointerup', function (e) { self._loslassen(e); });
    document.addEventListener('pointercancel', function (e) { if (self.drag && !self.drag.aktiv) self._abbrechen(); });
  }

  Quiz.prototype.zuordnung = function () { return this.app.zustand.zuordnung; };

  Quiz.prototype.oeffnen = function (ergebnisZeigen) {
    this.auswahl = null;
    if (ergebnisZeigen && this.app.zustand.letztesErgebnis) { this.app.ui.oeffne('quiz'); this.ergebnisZeigen(this.app.zustand.letztesErgebnis); return; }
    $('quizAufgabe').style.display = 'flex'; $('quizErgebnis').hidden = true;
    // Startet mit der aktuellen Hängung im Museum
    if (!Object.keys(this.zuordnung()).length) this.app.zustand.zuordnung = JSON.parse(JSON.stringify(this.app.zustand.haengung || {}));
    $('quizTitel').textContent = 'Mission: Häng die Irrläufer richtig auf';
    $('quizAnleitung').hidden = false;
    this.zeichnen();
    this.app.ui.oeffne('quiz');
    var besucht = Object.keys(this.app.zustand.besucht).filter(function (k) { return /^raum/.test(k); }).length;
    if (besucht < 11 && !this.app.ohne3D) this.app.ui.toast('Tipp: Du hast ' + besucht + ' von 11 Räumen besucht. Schau dir die Räume an – in jedem hängt ein Irrläufer.', 4500);
  };

  Quiz.prototype._karteHtml = function (w, klasse) {
    var mini = KM.hatBild(w) ? '' : 'ohne Abbildung';
    return '<button type="button" class="' + klasse + (this.auswahl === w.id ? ' ausgewaehlt' : '') + '" data-id="' + esc(w.id) + '" aria-pressed="' + (this.auswahl === w.id) + '">' +
      '<span class="mini" data-mini="' + esc(w.id) + '">' + mini + '</span>' +
      (klasse === 'karte' ? '<b>' + esc(w.titel) + '</b><small>' + esc(w.kuenstler) + '</small>'
        : '<span>' + esc(w.titel) + '</span><span class="weg" role="button" aria-label="Zuordnung entfernen" data-weg="' + esc(w.id) + '">×</span>') + '</button>';
  };

  Quiz.prototype.zeichnen = function () {
    var self = this, z = this.zuordnung(), werkNachId = this.app.werkNachId;
    var pool = this.app.zustand.reihenfolge.map(function (id) { return werkNachId[id]; }).filter(function (w) { return w && !z[w.id]; });
    $('quizPool').classList.toggle('leer', !pool.length);
    $('quizPool').innerHTML = pool.length ? pool.map(function (w) { return self._karteHtml(w, 'karte'); }).join('')
      : '<div class="pool-leer">Depot leer: Alle Bilder hängen. Wenn jeder Raum stimmt, tippe auf „Auswerten“.</div>';
    var proRaum = {};
    $('quizZonen').innerHTML = this.d.epochen.map(function (ep) {
      var drin = self.app.zustand.reihenfolge.map(function (id) { return werkNachId[id]; }).filter(function (w) { return z[w.id] === ep.id; });
      proRaum[ep.id] = drin.length;
      return '<div class="zone' + (self.auswahl ? ' bereit' : '') + '" role="button" tabindex="0" data-epoche="' + ep.id + '" style="--c:' + ep.farbe + '" aria-label="Raum ' + ep.nr + ' ' + esc(ep.name) + ', ' + drin.length + ' Bilder">' +
        '<div class="zone-kopf"><span class="nr">' + ep.nr + '</span><b>' + esc(ep.name) + '</b><small' + (drin.length > 3 ? ' class="zuviel" title="Zu viele – jeder Raum bekommt genau drei Bilder"' : '') + '>' + drin.length + ' / 3</small></div>' +
        '<div class="zone-chips">' + drin.map(function (w) { return self._karteHtml(w, 'chip'); }).join('') + '</div></div>';
    }).join('');
    var n = Object.keys(z).length;
    var schief = Object.keys(proRaum).filter(function (k) { return proRaum[k] !== 3; }).length;
    $('quizZaehler').textContent = (33 - n) + ' im Depot';
    $('quizAuswerten').disabled = n < 33 || schief > 0;
    $('quizAuswerten').textContent = n < 33 ? 'Auswerten (noch ' + (33 - n) + ' im Depot)' : schief ? 'Jeder Raum braucht 3 Bilder' : 'Auswerten';
    // Bilder
    document.querySelectorAll('#quiz [data-mini]').forEach(function (box) {
      var w = werkNachId[box.getAttribute('data-mini')]; self.app.ui.miniBild(box, w, 330);
    });
    // Ereignisse
    document.querySelectorAll('#quiz .karte, #quiz .chip').forEach(function (el) {
      el.addEventListener('pointerdown', function (e) { self._start(e, el); });
      el.addEventListener('click', function (e) {
        if (self._unterdrueckeKlick) { self._unterdrueckeKlick = false; return; }
        var weg = e.target.closest('[data-weg]');
        if (weg) { e.stopPropagation(); self.setzen(weg.getAttribute('data-weg'), null); return; }
        e.stopPropagation();
        // Ist schon ein anderes Gemälde ausgewählt, zählt ein Tipp auf ein Werk in einer Epoche als Tipp auf diese Epoche
        var zone = el.classList.contains('chip') && el.closest('#quiz .zone');
        if (zone && self.auswahl && self.auswahl !== el.getAttribute('data-id')) { self.setzen(self.auswahl, zone.getAttribute('data-epoche')); return; }
        self.waehle(el.getAttribute('data-id'));
      });
    });
    document.querySelectorAll('#quiz .zone').forEach(function (el) {
      function ziel() { if (self.auswahl) self.setzen(self.auswahl, el.getAttribute('data-epoche')); }
      el.addEventListener('click', function (e) { if (e.target.closest('.chip')) return; ziel(); });
      el.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); ziel(); } });
    });
  };

  Quiz.prototype.waehle = function (id) {
    this.auswahl = this.auswahl === id ? null : id;
    var self = this;
    document.querySelectorAll('#quiz .karte, #quiz .chip').forEach(function (el) {
      var an = el.getAttribute('data-id') === self.auswahl; el.classList.toggle('ausgewaehlt', an); el.setAttribute('aria-pressed', an);
    });
    document.querySelectorAll('#quiz .zone').forEach(function (el) { el.classList.toggle('bereit', !!self.auswahl); });
    if (this.auswahl) {
      var w = this.app.werkNachId[id];
      $('quizAnleitung').textContent = '„' + w.titel + '“ ausgewählt – tippe jetzt den Raum an, in den es gehört.' + (this.zuordnung()[id] ? ' (Ins Depot: dort freie Fläche antippen.)' : '');
    } else $('quizAnleitung').textContent = 'Tippe ein Bild an und dann den Raum, in den es gehört – oder ziehe es dorthin. Jeder Raum braucht am Ende genau drei Bilder seiner Epoche.';
  };

  Quiz.prototype.setzen = function (werkId, epId) {
    var z = this.zuordnung();
    if (epId) z[werkId] = epId; else delete z[werkId];
    this.auswahl = null;
    this.app.speichern();
    var scroll = [$('quizPool').scrollTop, $('quizPool').scrollLeft, $('quizZonen').scrollTop];
    this.zeichnen();
    $('quizPool').scrollTop = scroll[0]; $('quizPool').scrollLeft = scroll[1]; $('quizZonen').scrollTop = scroll[2];
    this.waehle(null); this.auswahl = null;
    var n = Object.keys(z).length;
    if (n === 33 && !$('quizAuswerten').disabled && epId) $('quizAuswerten').focus();
  };

  Quiz.prototype.zuruecksetzen = function () {
    if (!window.confirm('Alle Bilder wieder so hinhängen, wie sie gerade im Museum hängen?')) return;
    this.app.zustand.zuordnung = JSON.parse(JSON.stringify(this.app.zustand.haengung || {})); this.app.speichern(); this.auswahl = null; this.zeichnen();
  };

  // ------------------------------------------------------------------ Ziehen & Ablegen
  Quiz.prototype._start = function (e, el) {
    if (e.button && e.button !== 0) return;
    if (e.target.closest('[data-weg]')) return;
    if (e.pointerType === 'mouse') e.preventDefault(); // keine Textauswahl beim Ziehen
    var self = this;
    this.drag = { el: el, id: el.getAttribute('data-id'), x0: e.clientX, y0: e.clientY, aktiv: false, typ: e.pointerType, pid: e.pointerId, bereit: e.pointerType !== 'touch' };
    if (e.pointerType === 'touch') {
      this.drag.timer = setTimeout(function () { if (self.drag) { self.drag.bereit = true; self._aktivieren(self.drag.x0, self.drag.y0); } }, 260);
    }
  };
  Quiz.prototype._aktivieren = function (x, y) {
    var d = this.drag; if (!d || d.aktiv) return;
    d.aktiv = true; document.body.classList.add('zieht');
    var g = document.createElement('div'); g.className = 'geist karte';
    g.innerHTML = d.el.innerHTML; g.querySelectorAll('.weg').forEach(function (n) { n.remove(); });
    document.body.appendChild(g); d.geist = g;
    g.style.left = x + 'px'; g.style.top = y + 'px';
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (err) { /* */ }
  };
  Quiz.prototype._ziehen = function (e) {
    var d = this.drag; if (!d || e.pointerId !== d.pid) return;
    var weit = Math.hypot(e.clientX - d.x0, e.clientY - d.y0);
    if (!d.aktiv) {
      if (d.typ === 'touch' && !d.bereit && weit > 10) { this._abbrechen(); return; } // normales Scrollen
      if (d.bereit && weit > 6) this._aktivieren(e.clientX, e.clientY);
      if (!d.aktiv) return;
    }
    d.geist.style.left = e.clientX + 'px'; d.geist.style.top = e.clientY + 'px';
    var ziel = this._zielUnter(e.clientX, e.clientY);
    document.querySelectorAll('#quiz .ziel-aktiv').forEach(function (n) { if (n !== ziel) n.classList.remove('ziel-aktiv'); });
    if (ziel) ziel.classList.add('ziel-aktiv');
  };
  Quiz.prototype._zielUnter = function (x, y) {
    var el = document.elementFromPoint(x, y);
    if (!el) return null;
    return el.closest('#quiz .zone') || el.closest('#quizPool');
  };
  Quiz.prototype._loslassen = function (e) {
    var d = this.drag; if (!d || e.pointerId !== d.pid) return;
    clearTimeout(d.timer);
    if (d.aktiv) {
      var ziel = this._zielUnter(e.clientX, e.clientY);
      d.geist.remove(); document.body.classList.remove('zieht');
      document.querySelectorAll('#quiz .ziel-aktiv').forEach(function (n) { n.classList.remove('ziel-aktiv'); });
      this._unterdrueckeKlick = true;
      var self = this; setTimeout(function () { self._unterdrueckeKlick = false; }, 50);
      this.drag = null;
      if (ziel) this.setzen(d.id, ziel.id === 'quizPool' ? null : ziel.getAttribute('data-epoche'));
      return;
    }
    this.drag = null;
  };
  Quiz.prototype._abbrechen = function () {
    var d = this.drag; if (!d) return;
    clearTimeout(d.timer); if (d.geist) d.geist.remove(); document.body.classList.remove('zieht');
    document.querySelectorAll('#quiz .ziel-aktiv').forEach(function (n) { n.classList.remove('ziel-aktiv'); });
    this.drag = null;
  };

  // ------------------------------------------------------------------ Auswertung
  Quiz.prototype.auswerten = function () {
    var z = this.zuordnung(), self = this;
    if (Object.keys(z).length < 33) return;
    var ergebnis = { punkte: 0, gesamt: 33, fehler: [], richtig: [], zeit: Date.now(), proEpoche: {} };
    this.d.epochen.forEach(function (ep) { ergebnis.proEpoche[ep.id] = { richtig: 0, gesamt: 0 }; });
    this.d.werke.forEach(function (w) {
      var ok = z[w.id] === w.epoche;
      ergebnis.proEpoche[w.epoche].gesamt++;
      if (ok) { ergebnis.punkte++; ergebnis.proEpoche[w.epoche].richtig++; ergebnis.richtig.push(w.id); }
      else ergebnis.fehler.push({ id: w.id, gewaehlt: z[w.id] });
    });
    var st = this.app.zustand;
    st.letztesErgebnis = ergebnis; st.ausgewertet = true;
    st.bestePunkte = Math.max(st.bestePunkte || 0, ergebnis.punkte);
    var neuFrei = !st.freigeschaltet; st.freigeschaltet = true;
    this.app.speichern();
    this.app.freischaltungAktualisieren();
    this.ergebnisZeigen(ergebnis, neuFrei);
  };

  Quiz.prototype.ergebnisZeigen = function (erg, neuFrei) {
    var self = this, E = this.epochen, W = this.app.werkNachId;
    var p = Math.round(erg.punkte / erg.gesamt * 100);
    var urteil = erg.punkte === 33 ? 'Perfekt! Alle Gemälde richtig zugeordnet.' : erg.punkte >= 28 ? 'Sehr gut – fast alles richtig!' :
      erg.punkte >= 22 ? 'Gut gemacht!' : erg.punkte >= 15 ? 'Ein solider Anfang – schau dir die Erklärungen an.' : 'Weiter üben: Besuche die Räume noch einmal und lies die Infotafeln.';
    $('quizAufgabe').style.display = 'none'; $('quizErgebnis').hidden = false;
    $('quizTitel').textContent = 'Auswertung'; $('quizAnleitung').hidden = true;
    function eintrag(id, gewaehlt) {
      var w = W[id], richtigEp = E[w.epoche], ok = !gewaehlt;
      return '<div class="fehler-eintrag' + (ok ? ' richtig' : '') + '"><span class="mini" data-mini="' + esc(w.id) + '">' + (KM.hatBild(w) ? '' : 'ohne Abbildung') + '</span><div>' +
        '<b>' + esc(w.titel) + '</b> <small>· ' + esc(w.kuenstler) + ', ' + esc(w.jahr) + '</small>' +
        '<div class="wahl">' + (ok ? '<span class="korrekt">✓ ' + esc(richtigEp.name) + '</span>' :
          'Deine Wahl: <span class="falsch">' + esc(E[gewaehlt] ? E[gewaehlt].name : '–') + '</span> · Richtig: <span class="korrekt">' + esc(richtigEp.name) + '</span>') + '</div>' +
        '<p>' + esc(w.erklaerung) + '</p></div></div>';
    }
    var start = this.app.zustand.startHaengung || {}, zz = this.zuordnung(), irr = { gesamt: 0, richtig: 0 };
    this.d.werke.forEach(function (w) { if (start[w.id] && start[w.id] !== w.epoche) { irr.gesamt++; if (zz[w.id] === w.epoche) irr.richtig++; } });
    var html = '<div class="ergebnis-kopf"><div class="punktzahl" style="--p:' + p + '"><div><b>' + erg.punkte + '</b><small>von ' + erg.gesamt + '</small></div></div>' +
      '<div><h3>' + esc(urteil) + '</h3><p style="margin:0">' + erg.punkte + ' von 33 Gemälden richtig (' + p + ' %).' +
      (erg.fehler.length ? ' ' + erg.fehler.length + ' Bild' + (erg.fehler.length === 1 ? ' hängt' : 'er hängen') + ' noch im falschen Raum – unten findest du die Erklärungen.' : '') +
      '<br>' + irr.richtig + ' von ' + irr.gesamt + ' Irrläufern richtig umgehängt.' + (erg.fehler.length ? '' : ' <b>Mission erfüllt!</b>') + '</p>' +
      '<p style="margin:10px 0 0"><button type="button" class="knopf primaer" id="ergUmhaengen">Bilder im Museum so aufhängen</button></p></div></div>';
    html += '<div class="freischaltung"><p><b>' + (neuFrei ? 'Freigeschaltet: ' : '') + 'Deine Lernzettel (PDF)</b><br>Elf kompakte Lernzettel – einer pro Epoche – mit Zeitrahmen, Hintergrund, Merkmalen, Farben, Motiven, Künstler*innen, Museumsbeispielen und Merkhilfe.</p>' +
      '<button type="button" class="knopf gold" id="ergPdf">Lernzettel herunterladen</button></div>';
    html += '<h3 style="margin:18px 0 8px">Ergebnis nach Epochen</h3><div class="epochen-bilanz">' + this.d.epochen.map(function (ep) {
      var pe = erg.proEpoche[ep.id], punkte = '';
      for (var i = 0; i < pe.gesamt; i++) punkte += '<i class="' + (i < pe.richtig ? '' : 'f') + '"></i>';
      return '<div><span class="raummarke" style="--c:' + ep.farbe + '">' + ep.nr + '</span><span class="ep-name">' + esc(ep.name) + '</span>' + punkte + '</div>';
    }).join('') + '</div>';
    if (erg.fehler.length) {
      html += '<h3 style="margin:6px 0 10px">Fehlerübersicht mit Erklärungen</h3><div class="fehlerliste">' + erg.fehler.map(function (f) { return eintrag(f.id, f.gewaehlt); }).join('') + '</div>';
    }
    html += '<details class="richtige"' + (erg.fehler.length ? '' : ' open') + '><summary>Richtig zugeordnet (' + erg.richtig.length + ') – mit Erklärungen</summary><div class="fehlerliste">' +
      erg.richtig.map(function (id) { return eintrag(id, null); }).join('') + '</div></details>';
    html += '<div class="blatt-fuss" style="padding:16px 0 0;border:0">' +
      (erg.fehler.length ? '<button type="button" class="knopf primaer" id="ergVerbessern">Fehler verbessern</button>' : '') +
      '<button type="button" class="knopf" id="ergNeu">Neu beginnen</button><button type="button" class="knopf" id="ergMuseum">Zurück ins Museum</button></div>';
    $('quizErgebnis').innerHTML = html;
    $('quizErgebnis').scrollTop = 0;
    $('quizErgebnis').querySelectorAll('[data-mini]').forEach(function (box) { var w = W[box.getAttribute('data-mini')]; self.app.ui.miniBild(box, w, 330); });
    $('ergPdf').addEventListener('click', function () { self.app.pdfHerunterladen(); });
    if ($('ergVerbessern')) $('ergVerbessern').addEventListener('click', function () {
      var z = self.zuordnung(); erg.fehler.forEach(function (f) { delete z[f.id]; }); self.app.speichern(); self.oeffnen();
      self.app.ui.toast('Die Bilder im falschen Raum liegen jetzt im Depot.');
    });
    $('ergNeu').addEventListener('click', function () { self.app.zustand.zuordnung = JSON.parse(JSON.stringify(self.app.zustand.haengung || {})); self.app.speichern(); self.oeffnen(); });
    $('ergUmhaengen').addEventListener('click', function () {
      self.app.zustand.haengung = JSON.parse(JSON.stringify(self.zuordnung())); self.app.speichern();
      self.app.ui.toast('Die Bilder werden umgehängt …'); setTimeout(function () { location.reload(); }, 400);
    });
    $('ergMuseum').addEventListener('click', function () { self.app.ui.schliesse('quiz'); });
    if (this.app.ui.stapel.indexOf('quiz') < 0) this.app.ui.oeffne('quiz');
    setTimeout(function () { var b = $('ergPdf'); if (b) b.focus({ preventScroll: true }); }, 60);
  };

  KM.Quiz = Quiz;
})();
