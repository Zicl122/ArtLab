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

  Quiz.prototype.markierte = function () {
    var m = this.app.zustand.markiert || {}, W = this.app.werkNachId;
    return this.app.zustand.reihenfolge.map(function (id) { return W[id]; }).filter(function (w) { return w && m[w.id]; });
  };

  Quiz.prototype.oeffnen = function (ergebnisZeigen) {
    this.auswahl = null;
    if (ergebnisZeigen && this.app.zustand.letztesErgebnis) { this.app.ui.oeffne('quiz'); this.ergebnisZeigen(this.app.zustand.letztesErgebnis); return; }
    // Zuordnung nur für markierte Bilder
    var z = this.zuordnung(), m = this.app.zustand.markiert || {};
    Object.keys(z).forEach(function (id) { if (!m[id]) delete z[id]; });
    $('quizAufgabe').style.display = 'flex'; $('quizErgebnis').hidden = true;
    $('quizTitel').textContent = this.app.zustand.missionErfuellt ? 'Mission erfüllt' : 'Mission: Häng die Irrläufer richtig auf';
    $('quizAnleitung').hidden = false;
    this.zeichnen();
    this.app.ui.oeffne('quiz');
    var n = this.markierte().length;
    if (this.app.zustand.missionErfuellt) this.app.ui.toast('Alle Bilder hängen richtig. Die Lernzettel sind freigeschaltet.', 4500);
    else if (!n) this.app.ui.toast('Du hast noch kein Bild markiert. Öffne im Museum ein Bild, das nicht in seinen Raum passt, und tippe auf „Hängt hier falsch“.', 6000);
    else if (n < 11) this.app.ui.toast('Du hast ' + n + ' von 11 Irrläufern markiert. Du kannst schon zuordnen oder erst weitersuchen.', 4500);
  };

  Quiz.prototype._karteHtml = function (w, klasse) {
    var mini = KM.hatBild(w) ? '' : 'ohne Abbildung';
    return '<button type="button" class="' + klasse + (this.auswahl === w.id ? ' ausgewaehlt' : '') + '" data-id="' + esc(w.id) + '" aria-pressed="' + (this.auswahl === w.id) + '">' +
      '<span class="mini" data-mini="' + esc(w.id) + '">' + mini + '</span>' +
      (klasse === 'karte' ? '<b>' + esc(w.titel) + '</b><small>' + esc(w.kuenstler) + ', ' + esc(w.jahr) + '</small>'
        : '<span>' + esc(w.titel) + '</span><span class="weg" role="button" aria-label="Zuordnung entfernen" data-weg="' + esc(w.id) + '">×</span>') + '</button>';
  };

  Quiz.prototype.zeichnen = function () {
    var self = this, z = this.zuordnung(), werkNachId = this.app.werkNachId;
    var markiert = this.markierte();
    var pool = markiert.filter(function (w) { return !z[w.id]; });
    $('quizPool').classList.toggle('leer', !pool.length);
    $('quizPool').innerHTML = pool.length ? pool.map(function (w) { return self._karteHtml(w, 'karte'); }).join('')
      : (markiert.length ? '<div class="pool-leer">Alle markierten Bilder sind einem Raum zugeordnet. Tippe auf „Auswerten“.</div>'
        : '<div class="pool-leer">Noch keine Bilder markiert.<br>Geh durch die Räume, öffne ein Bild, das nicht passt, und tippe auf „Hängt hier falsch“.</div>');
    $('quizZonen').innerHTML = this.d.epochen.map(function (ep) {
      var drin = markiert.filter(function (w) { return z[w.id] === ep.id; });
      return '<div class="zone' + (self.auswahl ? ' bereit' : '') + '" role="button" tabindex="0" data-epoche="' + ep.id + '" style="--c:' + ep.farbe + '" aria-label="Raum ' + ep.nr + ' ' + esc(ep.name) + ', ' + drin.length + ' Bilder">' +
        '<div class="zone-kopf"><span class="nr">' + ep.nr + '</span><b>' + esc(ep.name) + '</b><small>' + esc(ep.zeitKurz) + '</small></div>' +
        '<div class="zone-chips">' + drin.map(function (w) { return self._karteHtml(w, 'chip'); }).join('') + '</div></div>';
    }).join('');
    var offen = pool.length;
    $('quizZaehler').textContent = markiert.length + ' markiert · ' + offen + ' offen';
    $('quizAuswerten').disabled = !markiert.length || offen > 0;
    $('quizAuswerten').textContent = !markiert.length ? 'Erst Bilder markieren' : offen ? 'Auswerten (noch ' + offen + ' zuordnen)' : 'Auswerten';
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
    if (!$('quizAuswerten').disabled && epId) $('quizAuswerten').focus();
  };

  Quiz.prototype.zuruecksetzen = function () {
    if (!window.confirm('Alle Zuordnungen entfernen? Deine Markierungen bleiben erhalten.')) return;
    this.app.zustand.zuordnung = {}; this.app.speichern(); this.auswahl = null; this.zeichnen();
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
  /* Richtig zugeordnete Irrläufer werden sofort in ihren Raum gehängt. Falsch markierte (hingen richtig) verlieren
     ihre Markierung. Falsch zugeordnete bleiben markiert, ohne dass die Lösung verraten wird. */
  Quiz.prototype.auswerten = function () {
    var st = this.app.zustand, z = this.zuordnung(), H = st.haengung, m = st.markiert || {}, self = this;
    var markiert = this.markierte();
    if (!markiert.length || markiert.some(function (w) { return !z[w.id]; })) return;
    var erg = { umgehaengt: [], falsch: [], richtigGehangen: [], offenRaeume: [], zeit: Date.now() };
    markiert.forEach(function (w) {
      if (H[w.id] === w.epoche) { erg.richtigGehangen.push(w.id); delete m[w.id]; delete z[w.id]; }
      else if (z[w.id] === w.epoche) { erg.umgehaengt.push({ id: w.id, von: H[w.id] }); H[w.id] = w.epoche; delete m[w.id]; delete z[w.id]; }
      else { erg.falsch.push({ id: w.id, gewaehlt: z[w.id] }); delete z[w.id]; } // zurück zu den markierten Bildern
    });
    var start = st.startHaengung || {}, gesamt = 0, punkte = 0, offen = {};
    this.d.werke.forEach(function (w) {
      if (start[w.id] && start[w.id] !== w.epoche) { gesamt++; if (H[w.id] === w.epoche) punkte++; }
      if (H[w.id] !== w.epoche && !m[w.id]) offen[H[w.id]] = 1;
    });
    erg.offenRaeume = Object.keys(offen).map(function (id) { return self.epochen[id].nr; }).sort(function (a, b) { return a - b; });
    erg.punkte = punkte; erg.gesamt = gesamt || 11;
    erg.erfuellt = this.d.werke.every(function (w) { return H[w.id] === w.epoche; });
    var neuFrei = erg.erfuellt && !st.freigeschaltet;
    st.letztesErgebnis = erg; st.ausgewertet = true;
    if (erg.erfuellt) { st.missionErfuellt = true; st.freigeschaltet = true; }
    if (erg.umgehaengt.length) st.neuGehaengt = true;
    this.app.speichern();
    this.app.freischaltungAktualisieren();
    this.ergebnisZeigen(erg, neuFrei);
  };

  Quiz.prototype.ergebnisZeigen = function (erg, neuFrei) {
    var self = this, E = this.epochen, W = this.app.werkNachId;
    var p = Math.round(erg.punkte / erg.gesamt * 100);
    $('quizAufgabe').style.display = 'none'; $('quizErgebnis').hidden = false;
    $('quizTitel').textContent = 'Auswertung'; $('quizAnleitung').hidden = true;
    function mini(w) { return '<span class="mini" data-mini="' + esc(w.id) + '">' + (KM.hatBild(w) ? '' : 'ohne Abbildung') + '</span>'; }
    function kopf(w) { return '<b>' + esc(w.titel) + '</b> <small>· ' + esc(w.kuenstler) + ', ' + esc(w.jahr) + '</small>'; }
    var html = '<div class="ergebnis-kopf"><div class="punktzahl" style="--p:' + p + '"><div><b>' + erg.punkte + '</b><small>von ' + erg.gesamt + '</small></div></div>' +
      '<div><h3>' + (erg.erfuellt ? 'Mission erfüllt! Alle Bilder hängen im richtigen Raum.' : 'Gut, weiter so!') + '</h3><p style="margin:0">' +
      erg.punkte + ' von ' + erg.gesamt + ' Irrläufern hängen jetzt im richtigen Raum.' +
      (erg.umgehaengt.length ? ' ' + erg.umgehaengt.length + (erg.umgehaengt.length === 1 ? ' Bild wurde' : ' Bilder wurden') + ' gerade umgehängt.' : '') + '</p>' +
      (!erg.erfuellt && erg.offenRaeume.length ? '<p style="margin:8px 0 0"><b>Such weiter:</b> In ' + (erg.offenRaeume.length === 1 ? 'Raum ' : 'den Räumen ') + erg.offenRaeume.join(', ') + ' hängt noch ein Irrläufer, den du nicht markiert hast.</p>' : '') +
      '</div></div>';
    if (erg.erfuellt) html += '<div class="freischaltung"><p><b>' + (neuFrei ? 'Freigeschaltet: ' : '') + 'Deine Lernzettel (PDF)</b><br>Elf kompakte Lernzettel – einer pro Epoche – mit Zeitrahmen, Hintergrund, Merkmalen, Farben, Motiven, Künstler*innen, Museumsbeispielen und Merkhilfe.</p>' +
      '<button type="button" class="knopf gold" id="ergPdf">Lernzettel herunterladen</button></div>';
    if (erg.umgehaengt.length) html += '<h3 style="margin:18px 0 8px">Richtig umgehängt</h3><div class="ergebnis-liste">' + erg.umgehaengt.map(function (u) {
      var w = W[u.id];
      return '<div class="fehler-eintrag richtig">' + mini(w) + '<div>' + kopf(w) + '<div class="wahl">Hing in Raum ' + E[u.von].nr + ' · jetzt richtig in <span class="korrekt">Raum ' + E[w.epoche].nr + ': ' + esc(E[w.epoche].name) + '</span></div><p>' + esc(w.erklaerung) + '</p></div></div>';
    }).join('') + '</div>';
    if (erg.falsch.length) html += '<h3 style="margin:18px 0 8px">Noch nicht richtig – diese Bilder bleiben markiert</h3><div class="ergebnis-liste">' + erg.falsch.map(function (f) {
      var w = W[f.id];
      return '<div class="fehler-eintrag">' + mini(w) + '<div>' + kopf(w) + '<div class="wahl">Deine Wahl: <span class="falsch">Raum ' + E[f.gewaehlt].nr + ': ' + esc(E[f.gewaehlt].name) + '</span> passt nicht.</div>' +
        '<p>Tipp: Achte auf das Entstehungsjahr (' + esc(w.jahr) + ') und vergleiche Malweise, Farben und Motive mit den Infotafeln.</p></div></div>';
    }).join('') + '</div>';
    if (erg.richtigGehangen.length) html += '<h3 style="margin:18px 0 8px">Diese Bilder hingen schon richtig</h3><div class="ergebnis-liste">' + erg.richtigGehangen.map(function (id) {
      var w = W[id];
      return '<div class="fehler-eintrag hinweis">' + mini(w) + '<div>' + kopf(w) + '<div class="wahl">Gehört wirklich in <span class="korrekt">Raum ' + E[w.epoche].nr + ': ' + esc(E[w.epoche].name) + '</span> – Markierung entfernt.</div><p>' + esc(w.erklaerung) + '</p></div></div>';
    }).join('') + '</div>';
    html += '<div class="blatt-fuss" style="padding:16px 0 0;border:0">' +
      (!erg.erfuellt ? '<button type="button" class="knopf primaer" id="ergWeiter">Weiter zuordnen</button>' : '') +
      '<button type="button" class="knopf" id="ergMuseum">Zurück ins Museum</button></div>';
    $('quizErgebnis').innerHTML = html;
    $('quizErgebnis').scrollTop = 0;
    $('quizErgebnis').querySelectorAll('[data-mini]').forEach(function (box) { self.app.ui.miniBild(box, W[box.getAttribute('data-mini')], 330); });
    if ($('ergPdf')) $('ergPdf').addEventListener('click', function () { self.app.pdfHerunterladen(); });
    if ($('ergWeiter')) $('ergWeiter').addEventListener('click', function () { self.oeffnen(); });
    $('ergMuseum').addEventListener('click', function () {
      // Umgehängte Bilder wandern auch im 3D-Museum in ihren Raum
      if (self.app.zustand.neuGehaengt) { self.app.zustand.neuGehaengt = false; self.app.speichern(); self.app.ui.toast('Die Bilder werden umgehängt …'); setTimeout(function () { location.reload(); }, 300); return; }
      self.app.ui.schliesse('quiz');
    });
    if (this.app.ui.stapel.indexOf('quiz') < 0) this.app.ui.oeffne('quiz');
  };

  KM.Quiz = Quiz;
})();
