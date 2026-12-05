/* Museum der Kunstepochen – steuerung.js
   Eingaben: Tastatur (WASD/Pfeile), Maus (Ziehen zum Umsehen, Klick zum Öffnen),
   Touch (virtueller Joystick, Wischen, Antippen). */
(function () {
  'use strict';
  var KM = window.KM = window.KM || {};

  function Steuerung(canvas, app) {
    this.c = canvas; this.app = app;
    this.tasten = {};
    this.joy = { x: 0, y: 0, id: null };
    this.blick = null;           // aktiver Zeiger zum Umsehen
    this.umkehren = false; this.empf = 1;
    this.touch = false;
    var self = this;

    // ---------------- Tastatur
    window.addEventListener('keydown', function (e) {
      if (!app.eingabeAktiv()) { app.tasteImDialog(e); return; }
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      var k = e.key.toLowerCase();
      if (e.target && e.target.tagName === 'BUTTON' && (k === 'enter' || k === ' ')) return;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '].indexOf(k) >= 0) e.preventDefault();
      self.tasten[k] = true;
      if (k === 'e' || k === 'enter' || k === ' ') app.interagieren();
      else if (k === 'm') app.ui.karteOeffnen();
      else if (k === 'h') app.ui.oeffne('dlgHilfe');
    });
    window.addEventListener('keyup', function (e) { self.tasten[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', function () { self.tasten = {}; self.joyZurueck(); });

    // ---------------- Zeiger auf der Szene (Maus & Touch)
    canvas.addEventListener('pointerdown', function (e) {
      if (!app.eingabeAktiv()) return;
      if (e.pointerType === 'touch') self.touchErkannt();
      if (self.blick && self.blick.id !== e.pointerId) return;
      self.blick = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), weg: 0, typ: e.pointerType };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignorieren */ }
      canvas.classList.add('ziehen');
      canvas.focus({ preventScroll: true });
    });
    canvas.addEventListener('pointermove', function (e) {
      if (self.blick && self.blick.id === e.pointerId) {
        var dx = e.clientX - self.blick.x, dy = e.clientY - self.blick.y;
        self.blick.x = e.clientX; self.blick.y = e.clientY;
        self.blick.weg += Math.abs(dx) + Math.abs(dy);
        var s = (self.blick.typ === 'touch' ? 0.0052 : 0.0034) * self.empf * (self.umkehren ? -1 : 1);
        app.drehen(dx * s, dy * s);
      } else if (e.pointerType === 'mouse') {
        app.zeigerUeber(e.offsetX, e.offsetY);
      }
    });
    function ende(e) {
      if (!self.blick || self.blick.id !== e.pointerId) return;
      var b = self.blick; self.blick = null;
      canvas.classList.remove('ziehen');
      if (e.type === 'pointerup' && b.weg < 10 && performance.now() - b.t < 600) {
        var r = canvas.getBoundingClientRect();
        app.antippen(e.clientX - r.left, e.clientY - r.top);
      }
    }
    canvas.addEventListener('pointerup', ende);
    canvas.addEventListener('pointercancel', ende);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // ---------------- Joystick
    var js = document.getElementById('joystick'), knauf = js.querySelector('.knauf');
    this.js = js; this.knauf = knauf;
    js.addEventListener('pointerdown', function (e) {
      e.preventDefault(); self.touchErkannt();
      self.joy.id = e.pointerId; try { js.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      self.joySetzen(e);
    });
    js.addEventListener('pointermove', function (e) { if (self.joy.id === e.pointerId) self.joySetzen(e); });
    function joyEnde(e) { if (self.joy.id === e.pointerId) self.joyZurueck(); }
    js.addEventListener('pointerup', joyEnde); js.addEventListener('pointercancel', joyEnde);

    window.addEventListener('touchstart', function () { self.touchErkannt(); }, { passive: true, once: true });
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) this.touchErkannt();
  }

  Steuerung.prototype.touchErkannt = function () {
    if (this.touch) return;
    this.touch = true; document.body.classList.add('touch');
    if (this.app.imMuseum) this.js.hidden = false;
  };
  Steuerung.prototype.joySetzen = function (e) {
    var r = this.js.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2 - 14;
    var dx = e.clientX - cx, dy = e.clientY - cy, l = Math.hypot(dx, dy);
    if (l > max) { dx *= max / l; dy *= max / l; }
    this.joy.x = dx / max; this.joy.y = dy / max;
    this.knauf.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  };
  Steuerung.prototype.joyZurueck = function () {
    this.joy.x = 0; this.joy.y = 0; this.joy.id = null;
    if (this.knauf) this.knauf.style.transform = '';
  };

  /* Liefert gewünschte Bewegung: vor (+1 vorwärts), seit (+1 rechts), drehen (rad/s), schnell */
  Steuerung.prototype.eingabe = function () {
    var t = this.tasten;
    var vor = (t.w || t.arrowup ? 1 : 0) - (t.s || t.arrowdown ? 1 : 0);
    var seit = (t.d ? 1 : 0) - (t.a ? 1 : 0);
    var drehen = (t.arrowleft ? 1 : 0) - (t.arrowright ? 1 : 0);
    var jx = this.joy.x, jy = this.joy.y;
    if (Math.hypot(jx, jy) > 0.12) { vor += -jy; seit += jx; }
    return { vor: Math.max(-1, Math.min(1, vor)), seit: Math.max(-1, Math.min(1, seit)), drehen: drehen, schnell: !!t.shift || Math.hypot(jx, jy) > 0.92 };
  };
  Steuerung.prototype.loslassen = function () { this.tasten = {}; this.joyZurueck(); this.blick = null; this.c.classList.remove('ziehen'); };

  KM.Steuerung = Steuerung;
})();
