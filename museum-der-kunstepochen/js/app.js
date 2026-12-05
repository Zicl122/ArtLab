/* Museum der Kunstepochen – app.js
   Start, Spielschleife, Bewegung mit Kollision, Raumerkennung, Fortschritt (lokal gespeichert),
   Interaktion mit Gemälden/Tafeln, Freischaltung und Download der Lernzettel. */
(function () {
  'use strict';
  var KM = window.KM = window.KM || {};
  function $(id) { return document.getElementById(id); }
  var SPEICHER = 'km-kunstepochen-v2';

  function App() {
    var self = this;
    this.daten = window.KM_DATEN;
    this.werkNachId = {}; this.daten.werke.forEach(function (w) { self.werkNachId[w.id] = w; });
    this.zustand = this.laden();
    this.haengungSichern();
    // Wo hängt ein Werk gerade? (Mission: in jedem Raum hängt anfangs ein Bild aus einer falschen Epoche)
    KM.raumVon = function (w) { var h = self.zustand.haengung; return (h && h[w.id]) || w.epoche; };
    KM.aufgeloest = function () { return !!(self.zustand.missionErfuellt || self.lehrkraft); };
    KM.istMarkiert = function (w) { return !!(self.zustand.markiert && self.zustand.markiert[w.id]); };
    this.einstellungen = this.zustand.einstellungen || (this.zustand.einstellungen = { umkehren: false, empf: 1, qualitaet: 'auto' });
    this.lehrkraft = /[?&#]lehrkraft\b/i.test(location.search + location.hash);
    if (this.lehrkraft) { this.zustand.freigeschaltet = true; }
    this.imMuseum = false; this.ohne3D = false; this.pausiert = true;
    this.mobil = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
    this.ui = new KM.UI(this);
    this.quiz = new KM.Quiz(this);
    this.ziel = null;
    this._knoepfe();
    // 3D aufbauen
    var status = $('startStatus');
    setTimeout(function () {
      try {
        self.engine = new KM.Engine($('szene'));
        self.museum = new KM.Museum(self.engine, self.daten, { mobil: self.mobil });
        self.museum.beiBildStatus = function () { self._ladeInfo(); };
        self.steuerung = new KM.Steuerung($('szene'), self);
        self.steuerung.umkehren = !!self.einstellungen.umkehren; self.steuerung.empf = self.einstellungen.empf || 1;
        self.qualitaetSetzen(self.einstellungen.qualitaet || 'auto');
        var pos = self.zustand.position;
        self.engine.kamera.pos = pos ? [pos[0], 1.65, pos[1]] : [0, 1.65, 8.5];
        self.engine.kamera.yaw = pos ? pos[2] : 0;
        self.engine.kamera.pitch = 0;
        self._startKamera = { pos: self.engine.kamera.pos.slice(), yaw: self.engine.kamera.yaw };
        self.engine.spaeter = true; self.freischaltungAktualisieren(); self.engine.spaeter = false;
        self.engine.rendern();
        status.textContent = pos ? 'Bereit – du machst dort weiter, wo du aufgehört hast.' : 'Bereit.';
        $('btnStart').disabled = false; $('btnStart').focus();
        self._zuletzt = performance.now();
        requestAnimationFrame(function (t) { self.schleife(t); });
      } catch (err) {
        console.error(err);
        status.classList.add('fehler');
        status.textContent = 'Die 3D-Ansicht kann auf diesem Gerät nicht gestartet werden (' + (err.message || err) + '). Du kannst alle Räume, Gemälde, Infotafeln und die Zuordnung trotzdem über die Raumliste nutzen.';
        $('btnStart').hidden = true; $('btnOhne3D').hidden = false; $('btnOhne3D').focus();
        self.ohne3D = true;
      }
    }, 30);
    document.addEventListener('keydown', function (e) { self.ui.fokusFalle(e); });
    window.addEventListener('resize', function () { if (self.ui.stapel.indexOf('dlgKarte') >= 0) self.ui.karteZeichnen(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { self.speichern(); if (self.steuerung) self.steuerung.loslassen(); } });
    window.addEventListener('pagehide', function () { self.speichern(); });
  }

  // ------------------------------------------------------------------ Zustand
  App.prototype.laden = function () {
    try { var s = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); if (s && typeof s === 'object') { s.besucht = s.besucht || {}; return s; } } catch (e) { /* kein Speicher */ }
    return { besucht: {}, zuordnung: {}, gelesen: {}, gesehen: {} };
  };
  /* Startaufstellung auslosen: aus jedem Raum wandert ein Bild (mit Abbildung) in den nächsten Raum einer
     zufälligen Runde. So hängt in jedem Raum genau ein Irrläufer, und keiner landet zufällig im richtigen Raum. */
  App.prototype.haengungSichern = function () {
    var z = this.zustand, d = this.daten;
    if (z.haengung && Object.keys(z.haengung).length === d.werke.length && z.startHaengung) return;
    var h = {}, runde = d.epochen.map(function (e) { return e.id; });
    d.werke.forEach(function (w) { h[w.id] = w.epoche; });
    for (var i = runde.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = runde[i]; runde[i] = runde[j]; runde[j] = t; }
    var wandert = runde.map(function (ep) {
      var werke = d.werke.filter(function (w) { return w.epoche === ep; });
      var mitBild = werke.filter(function (w) { return KM.hatBild(w); });
      var wahl = mitBild.length ? mitBild : werke;
      return wahl[Math.floor(Math.random() * wahl.length)];
    });
    wandert.forEach(function (w, k) { h[w.id] = runde[(k + 1) % runde.length]; });
    z.haengung = h; z.startHaengung = JSON.parse(JSON.stringify(h)); z.zuordnung = {}; z.markiert = {};
    this.speichern();
  };
  App.prototype.markieren = function (w) {
    var m = this.zustand.markiert || (this.zustand.markiert = {});
    if (m[w.id]) { delete m[w.id]; if (this.zustand.zuordnung) delete this.zustand.zuordnung[w.id]; }
    else m[w.id] = 1;
    this.speichern();
    var n = Object.keys(m).length;
    this.ui.toast(m[w.id] ? '„' + w.titel + '“ als Irrläufer markiert. Markiert: ' + n + ' von 11.' : 'Markierung entfernt. Markiert: ' + n + ' von 11.');
    return !!m[w.id];
  };
  App.prototype.speichern = function () {
    if (this.engine && this.imMuseum) { var k = this.engine.kamera; this.zustand.position = [Math.round(k.pos[0] * 100) / 100, Math.round(k.pos[2] * 100) / 100, Math.round(k.yaw * 1000) / 1000]; }
    try { localStorage.setItem(SPEICHER, JSON.stringify(this.zustand)); } catch (e) { /* privater Modus o. Ä. */ }
  };

  // ------------------------------------------------------------------ Knöpfe
  App.prototype._knoepfe = function () {
    var self = this;
    $('btnStart').addEventListener('click', function () { self.betreten(); });
    $('btnOhne3D').addEventListener('click', function () { self.ohne3D = true; self.imMuseum = true; $('start').hidden = true; $('hud').hidden = false; self._hudOhne3D(); self.ui.karteOeffnen(); });
    $('btnStartNachweise').addEventListener('click', function () { self.ui.nachweiseOeffnen(); });
    $('btnKarte').addEventListener('click', function () { self.ui.karteOeffnen(); });
    $('btnQuiz').addEventListener('click', function () { self.quiz.oeffnen(); });
    $('btnLernzettel').addEventListener('click', function () { self.lernzettelKnopf(); });
    $('btnHilfe').addEventListener('click', function () { self.ui.oeffne('dlgHilfe'); });
    $('btnNachweise').addEventListener('click', function () { self.ui.nachweiseOeffnen(); });
    $('btnAnsehen').addEventListener('click', function () { self.interagieren(); });
    $('btnVollbild').addEventListener('click', function () {
      var d = document, el = d.documentElement;
      try {
        if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        else (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      } catch (e) { self.ui.toast('Vollbild wird von diesem Browser nicht unterstützt.'); }
    });
    $('btnReset').addEventListener('click', function () {
      if (!window.confirm('Fortschritt zurücksetzen und neue Irrläufer auslosen? Die Bilder werden dabei neu verteilt.')) return;
      var e = self.einstellungen; self.zustand = { besucht: {}, zuordnung: {}, gelesen: {}, gesehen: {}, einstellungen: e, reihenfolge: self.zustand.reihenfolge };
      if (self.lehrkraft) self.zustand.freigeschaltet = true;
      self.haengungSichern(); // neue Irrläufer auslosen
      self.speichern(); location.reload();
    });
    var opt = this.einstellungen;
    $('optUmkehren').checked = !!opt.umkehren; $('optEmpf').value = opt.empf || 1; $('optQualitaet').value = opt.qualitaet || 'auto';
    $('optUmkehren').addEventListener('change', function () { opt.umkehren = this.checked; if (self.steuerung) self.steuerung.umkehren = opt.umkehren; self.speichern(); });
    $('optEmpf').addEventListener('input', function () { opt.empf = parseFloat(this.value); if (self.steuerung) self.steuerung.empf = opt.empf; self.speichern(); });
    $('optQualitaet').addEventListener('change', function () { opt.qualitaet = this.value; self.qualitaetSetzen(opt.qualitaet); self.speichern(); });
  };

  App.prototype.qualitaetSetzen = function (q) {
    if (!this.engine) return;
    this.qualitaet = q;
    this.engine.pixelFaktor = q === 'hoch' ? 1 : q === 'mittel' ? 0.75 : q === 'sparsam' ? 0.55 : (this.mobil ? 0.8 : 1);
    if (this.museum) this.museum.texMax = q === 'sparsam' ? 512 : (q === 'hoch' ? 1024 : (this.mobil ? 768 : 1024));
  };

  App.prototype.betreten = function () {
    this.imMuseum = true; this.pausiert = false;
    if (this._startKamera) { this.engine.kamera.pos = this._startKamera.pos.slice(); this.engine.kamera.yaw = this._startKamera.yaw; }
    $('start').hidden = true; $('hud').hidden = false;
    if (this.steuerung.touch) $('joystick').hidden = false;
    $('szene').focus({ preventScroll: true });
    this._hud(true);
    if (!this.zustand.begruesst) {
      this.ui.toast(this.steuerung.touch ? 'Joystick links: gehen · Wischen: umsehen · Antippen: Gemälde öffnen' : 'W A S D: gehen · Maus ziehen: umsehen · Klick oder E: Gemälde öffnen', 5200);
      this.zustand.begruesst = true; this.speichern();
    }
  };
  App.prototype._hudOhne3D = function () {
    $('ortName').textContent = 'Raumliste (ohne 3D)';
    this.ui.hudAktualisieren('Raumliste (ohne 3D)', this.zustand.besucht);
  };

  // ------------------------------------------------------------------ Dialog-Status
  App.prototype.eingabeAktiv = function () { return this.imMuseum && !this.ohne3D && !this.ui.offen(); };
  App.prototype.dialogGeoeffnet = function () { this.pausiert = true; if (this.steuerung) this.steuerung.loslassen(); $('aktion').hidden = true; $('btnAnsehen').hidden = true; };
  App.prototype.dialogGeschlossen = function () { this.pausiert = !this.imMuseum || this.ohne3D; this._zuletzt = performance.now(); this._hud(true); };
  App.prototype.tasteImDialog = function (e) {
    if (e.key === 'Escape') { e.preventDefault(); this.ui.schliesseOberstes(); return; }
    if (this.ui.stapel[this.ui.stapel.length - 1] === 'dlgWerk' && !/INPUT|SELECT/.test(document.activeElement.tagName)) {
      if (e.key === 'ArrowRight' && document.activeElement.getAttribute('role') !== 'tab') this.ui.werkBlaettern(1);
      if (e.key === 'ArrowLeft' && document.activeElement.getAttribute('role') !== 'tab') this.ui.werkBlaettern(-1);
    }
  };

  // ------------------------------------------------------------------ Spielschleife
  App.prototype.schleife = function (t) {
    var self = this;
    var dt = Math.min(0.1, Math.max(0, (t - this._zuletzt) / 1000)); this._zuletzt = t;
    if (this.engine && this.engine.warteschlange && this.engine.warteschlange.length) this.engine.abarbeiten(this.imMuseum ? 6 : 14);
    if (!this.pausiert && !this.engine.verloren) {
      this.bewegen(dt);
      this._intervall = (this._intervall || 0) + dt;
      if (this._intervall > 0.12) { this._intervall = 0; this._umgebung(); }
      this.engine.rendern();
      this._leistung(dt);
    } else if (!this.imMuseum && this.engine && !this.ohne3D) {
      // Startseite: Kamera schwenkt langsam
      this.engine.kamera.yaw += dt * 0.05; this.engine.rendern();
      this._umgebungLangsam = (this._umgebungLangsam || 0) + dt;
      if (this._umgebungLangsam > 0.5) { this._umgebungLangsam = 0; this.museum.aktualisiere(this.engine.kamera.pos); }
    }
    requestAnimationFrame(function (tt) { self.schleife(tt); });
  };

  App.prototype._leistung = function (dt) {
    if (this.qualitaet !== 'auto') return;
    this._fz = (this._fz || 0) + dt; this._fn = (this._fn || 0) + 1;
    if (this._fz > 2.5) {
      var mittel = this._fz / this._fn, e = this.engine;
      if (mittel > 0.034 && e.pixelFaktor > 0.55) e.pixelFaktor = Math.max(0.55, e.pixelFaktor - 0.12);
      else if (mittel < 0.019 && e.pixelFaktor < (this.mobil ? 0.9 : 1)) e.pixelFaktor = Math.min(this.mobil ? 0.9 : 1, e.pixelFaktor + 0.08);
      this._fz = 0; this._fn = 0;
    }
  };

  App.prototype.drehen = function (dyaw, dpitch) {
    var k = this.engine.kamera;
    k.yaw += dyaw; k.pitch = Math.max(-1.2, Math.min(1.2, k.pitch + dpitch));
    this.ziel = null;
  };

  App.prototype.bewegen = function (dt) {
    var k = this.engine.kamera, ein = this.steuerung.eingabe();
    k.yaw += ein.drehen * 1.9 * dt;
    var tempo = ein.schnell ? 5.0 : 2.9;
    var fx = -Math.sin(k.yaw), fz = -Math.cos(k.yaw), rx = Math.cos(k.yaw), rz = -Math.sin(k.yaw);
    var vx = (fx * ein.vor + rx * ein.seit), vz = (fz * ein.vor + rz * ein.seit), l = Math.hypot(vx, vz);
    if (l > 1) { vx /= l; vz /= l; }
    this.v = this.v || [0, 0];
    var glatt = 1 - Math.exp(-dt * 12);
    this.v[0] += (vx * tempo - this.v[0]) * glatt; this.v[1] += (vz * tempo - this.v[1]) * glatt;
    if (Math.abs(this.v[0]) + Math.abs(this.v[1]) > 0.001) {
      var nx = k.pos[0] + this.v[0] * dt, nz = k.pos[2] + this.v[1] * dt;
      var p = this.museum.kollidiere(nx, nz, 0.32);
      k.pos[0] = p[0]; k.pos[2] = p[1];
      this.ziel = null;
    }
    // sanftes Ausrichten nach Sprung (Lageplan)
    if (this.ziel) {
      var d = this.ziel.yaw - k.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      k.yaw += d * Math.min(1, dt * 6); k.pitch *= 1 - Math.min(1, dt * 6);
      if (Math.abs(d) < 0.002) this.ziel = null;
    }
  };

  App.prototype._umgebung = function () {
    var k = this.engine.kamera, m = this.museum;
    var bereich = m.bereichAn(k.pos[0], k.pos[2]);
    if (bereich.id !== 'tuer') this._bereich = bereich;
    var b = this._bereich || bereich;
    if (b.raum && b.raum.epoche && !this.zustand.besucht[b.id]) {
      this.zustand.besucht[b.id] = Date.now(); this.speichern();
      var n = Object.keys(this.zustand.besucht).filter(function (x) { return /^raum/.test(x); }).length;
      this.ui.toast('Raum ' + b.raum.nr + ': ' + b.raum.name + ' – ' + n + ' von 11 Räumen besucht' + (n === 11 ? '. Jetzt zur Lernstation!' : ''));
      this.freischaltungAktualisieren();
    }
    this._hud();
    m.aktualisiere(k.pos);
    // Blickziel (Bildschirmmitte)
    var s = this.engine.strahl(this.engine.canvas.clientWidth / 2, this.engine.canvas.clientHeight / 2);
    var t = m.treffer(s.o, s.d, 7.5);
    this.blickziel = t ? t.objekt : null;
    this._aktionAnzeigen();
    this._ladeInfo();
    this._speicherT = (this._speicherT || 0) + 1;
    if (this._speicherT > 40) { this._speicherT = 0; this.speichern(); }
  };

  App.prototype._hud = function (erzwingen) {
    var name = this._bereich ? this._bereich.name : 'Eingangshalle';
    if (erzwingen || name !== this._hudName) { this._hudName = name; this.ui.hudAktualisieren(name, this.zustand.besucht); }
  };

  App.prototype._beschreibung = function (o) {
    if (!o) return '';
    if (o.typ === 'werk') { var w = this.werkNachId[o.id]; return '„' + w.titel + '“ ansehen'; }
    if (o.typ === 'epoche') return 'Informationstafel öffnen';
    return { karte: 'Lageplan öffnen', quiz: 'Mission starten', lernzettel: 'Lernzettel', credits: 'Bildnachweise', hilfe: 'Hilfe öffnen' }[o.typ] || 'Öffnen';
  };
  App.prototype._aktionAnzeigen = function () {
    var o = this.blickziel, a = $('aktion'), touch = this.steuerung.touch;
    $('fadenkreuz').classList.toggle('aktiv', !!o);
    if (!o || this.pausiert) { a.hidden = true; $('btnAnsehen').hidden = true; return; }
    var text = this._beschreibung(o);
    if (touch) { $('btnAnsehen').hidden = false; $('btnAnsehen').textContent = o.typ === 'werk' ? 'Ansehen' : 'Öffnen'; a.hidden = false; a.textContent = text; }
    else { a.hidden = false; a.innerHTML = '<kbd>E</kbd>' + KM.esc(text) + ' <span style="opacity:.7">· oder klicken</span>'; }
  };
  App.prototype._ladeInfo = function () {
    if (!this.museum) return;
    var g = this.museum.gemaelde, offen = 0, fehler = 0, nah = 0;
    g.forEach(function (x) { if (x.abstand < 26 && KM.hatBild(x.werk)) { nah++; if (x.status === 'laedt' || x.status === 'leer') offen++; if (x.status === 'fehler') fehler++; } });
    var el = $('ladeInfo');
    if (offen && this.imMuseum) { el.hidden = false; el.textContent = 'Abbildungen werden geladen … (' + (nah - offen) + '/' + nah + ')'; }
    else if (fehler && this.imMuseum) { el.hidden = false; el.textContent = fehler + ' Abbildung(en) nicht erreichbar – Internetverbindung prüfen'; }
    else el.hidden = true;
  };

  // ------------------------------------------------------------------ Interaktion
  App.prototype.zeigerUeber = function (x, y) {
    if (!this.eingabeAktiv()) return;
    var s = this.engine.strahl(x, y), t = this.museum.treffer(s.o, s.d, 9);
    $('szene').classList.toggle('zeigt', !!t);
  };
  App.prototype.antippen = function (x, y) {
    if (!this.eingabeAktiv()) return;
    var s = this.engine.strahl(x, y), t = this.museum.treffer(s.o, s.d, 11);
    if (t) this.oeffneObjekt(t.objekt);
  };
  App.prototype.interagieren = function () {
    if (!this.eingabeAktiv()) return;
    if (this.blickziel) this.oeffneObjekt(this.blickziel);
  };
  App.prototype.oeffneObjekt = function (o) {
    if (this.steuerung) this.steuerung.loslassen();
    if (o.typ === 'werk') this.ui.werkOeffnen(o.id);
    else if (o.typ === 'epoche') this.ui.epocheOeffnen(o.id);
    else if (o.typ === 'karte') this.ui.karteOeffnen();
    else if (o.typ === 'quiz') this.quiz.oeffnen();
    else if (o.typ === 'lernzettel') this.lernzettelKnopf();
    else if (o.typ === 'credits') this.ui.nachweiseOeffnen();
    else if (o.typ === 'hilfe') this.ui.oeffne('dlgHilfe');
  };
  App.prototype.werkGesehen = function (w) { this.zustand.gesehen = this.zustand.gesehen || {}; this.zustand.gesehen[w.id] = 1; if (this.ohne3D) this._ohne3DBesuch(KM.raumVon(w)); };
  App.prototype.epocheGelesen = function (ep) { this.zustand.gelesen = this.zustand.gelesen || {}; this.zustand.gelesen[ep.id] = 1; if (this.ohne3D) this._ohne3DBesuch(ep.id); this.speichern(); };
  App.prototype._ohne3DBesuch = function (epId) {
    var ep = this.daten.epochen.filter(function (e) { return e.id === epId; })[0];
    if (ep && !this.zustand.besucht['raum' + ep.nr]) { this.zustand.besucht['raum' + ep.nr] = Date.now(); this.speichern(); this.ui.hudAktualisieren('Raumliste (ohne 3D)', this.zustand.besucht); }
  };

  // ------------------------------------------------------------------ Navigation
  App.prototype.museumRaeume = function () { return this.museum ? this.museum.raeume : KM.raeumeOhne3D(this.daten); };
  App.prototype.museumRaumAn = function (x, z) { var rs = this.museumRaeume(); for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r; } return null; };
  App.prototype.spielerPosition = function () { var k = this.engine ? this.engine.kamera : { pos: [0, 0, 8.5], yaw: 0 }; return { x: k.pos[0], z: k.pos[2], yaw: k.yaw }; };
  App.prototype.zuRaum = function (id, ohneToast) {
    if (this.ohne3D || !this.museum) return;
    var r = this.museum.raumMap[id]; if (!r) return;
    this.zuOrt(r.ziel.x, r.ziel.z, r.ziel.yaw);
    if (!ohneToast) this.ui.toast(r.epoche ? 'Raum ' + r.nr + ': ' + r.name : 'Lernstation');
  };
  App.prototype.zuOrt = function (x, z, yaw) {
    var k = this.engine.kamera; k.pos = [x, 1.65, z]; k.yaw = yaw; k.pitch = 0; this.v = [0, 0];
    this._bereich = null; this._umgebung(); this.engine.rendern();
  };

  // ------------------------------------------------------------------ Lernzettel
  App.prototype.freischaltungAktualisieren = function () {
    var frei = !!this.zustand.freigeschaltet;
    if (this.museum) {
      this.museum.zeichneLernzettelTafel(frei);
      var n = Object.keys(this.zustand.besucht).filter(function (x) { return /^raum/.test(x); }).length;
      this.museum.zeichneTerminal({ besucht: n, gesamt: 11, freigeschaltet: frei });
    }
    this._hud(true);
  };
  App.prototype.lernzettelKnopf = function () {
    if (this.zustand.freigeschaltet) this.pdfHerunterladen();
    else this.ui.toast('Die Lernzettel werden freigeschaltet, sobald alle Irrläufer im richtigen Raum hängen.', 4200);
  };
  App.prototype.pdfHerunterladen = function () {
    var name = 'Lernzettel_Kunstepochen.pdf';
    var b64 = window.KM_LERNZETTEL_PDF;
    if (!b64) { window.open('lernzettel/' + name, '_blank'); return; }
    try {
      var bin = atob(b64), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var blob = new Blob([arr], { type: 'application/pdf' }), url = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      this.ui.toast('Lernzettel-PDF wird heruntergeladen …');
    } catch (e) {
      console.error(e); window.open('lernzettel/' + name, '_blank');
    }
  };

  // Raumdaten auch ohne WebGL (für Lageplan in der Raumliste)
  KM.raeumeOhne3D = function (d) {
    var liste = d.epochen.map(function (ep) {
      var west = ep.nr <= 6, slot = west ? ep.nr : 13 - ep.nr;
      return { id: 'raum' + ep.nr, epoche: ep, nr: ep.nr, name: ep.name, farbe: ep.farbe, kurzLabel: String(ep.nr), legende: ep.nr + '  ' + ep.name,
        x0: west ? -13.9 : 3.1, x1: west ? -3.1 : 13.9, z0: -11 * slot + 0.1, z1: -11 * (slot - 1) - 0.1 };
    });
    liste.push({ id: 'lern', epoche: null, nr: 12, name: 'Lernstation', farbe: '#4a4a4a', kurzLabel: 'L', legende: 'L  Lernstation', x0: 3.1, x1: 13.9, z0: -10.9, z1: -0.1 });
    return liste;
  };

  window.addEventListener('DOMContentLoaded', function () {
    if (!window.KM_DATEN) { document.getElementById('startStatus').textContent = 'Fehler: Die Datei js/daten.js fehlt.'; return; }
    KM.app = new App();
  });
})();
