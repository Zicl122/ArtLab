/* Museum der Kunstepochen – museum.js
   Baut das begehbare Museum: Eingangshalle, Flur, 11 Ausstellungsräume, Lernstation.
   Erzeugt prozedurale Materialien (Parkett, Stein, Putz), Gemälde mit Rahmen, Werkschilder,
   Informationstafeln, Beleuchtung je Raum, Kollisionsflächen und anklickbare Objekte. */
(function () {
  'use strict';
  var KM = window.KM = window.KM || {};
  var V = KM.V;

  var H = 5.5, HH = 7.2, T = 0.2, TB = 2.6, TH = 3.4;
  var SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif';
  var SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  KM.MASSE = { H: H, HH: HH };

  // ------------------------------------------------------------------ Hilfen
  function leinwand(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function zufall(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
  function hexRgb(hex) { var v = parseInt(hex.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; }
  KM.hexRgb = hexRgb;
  function umbrechen(ctx, text, maxB) {
    var worte = String(text).split(/\s+/), zeilen = [], z = '';
    worte.forEach(function (w) { var t = z ? z + ' ' + w : w; if (ctx.measureText(t).width > maxB && z) { zeilen.push(z); z = w; } else z = t; });
    if (z) zeilen.push(z);
    return zeilen;
  }
  function textBlock(ctx, text, x, y, maxB, zh, maxZ) {
    var z = umbrechen(ctx, text, maxB);
    if (maxZ && z.length > maxZ) { z = z.slice(0, maxZ); z[maxZ - 1] = z[maxZ - 1].replace(/\s*\S*$/, '') + ' …'; }
    z.forEach(function (l, i) { ctx.fillText(l, x, y + i * zh); });
    return y + z.length * zh;
  }
  KM.textBlock = textBlock;

  // ------------------------------------------------------------------ Prozedurale Texturen
  function texParkett() {
    var c = leinwand(1024, 1024), x = c.getContext('2d'), r = zufall(7), pxm = 1024 / 2.88, reihen = 16, rh = 1024 / reihen;
    for (var i = 0; i < reihen; i++) {
      var pos = -r() * 600;
      while (pos < 1024) {
        var lang = (1.0 + r() * 1.3) * pxm;
        var hue = 29 + r() * 7, sat = 26 + r() * 12, lig = 44 + r() * 13;
        [0, -1024, 1024].forEach(function (off) {
          x.fillStyle = 'hsl(' + hue + ',' + sat + '%,' + lig + '%)';
          x.fillRect(pos + off, i * rh, lang, rh);
        });
        // Maserung
        x.save(); x.beginPath(); x.rect(pos, i * rh, lang, rh); x.rect(pos - 1024, i * rh, lang, rh); x.clip();
        for (var g = 0; g < 9; g++) {
          x.strokeStyle = 'rgba(70,40,15,' + (0.05 + r() * 0.10) + ')'; x.lineWidth = 0.6 + r() * 1.4;
          var yy = i * rh + r() * rh, amp = 1 + r() * 3, ph = r() * 6;
          x.beginPath();
          for (var xx = pos - 1024; xx <= pos + lang + 4; xx += 16) { var yv = yy + Math.sin(xx / 70 + ph) * amp; if (xx === pos - 1024) x.moveTo(xx, yv); else x.lineTo(xx, yv); }
          x.stroke();
        }
        x.restore();
        x.fillStyle = 'rgba(40,22,8,0.55)';
        [0, -1024].forEach(function (off) { x.fillRect(pos + off, i * rh, 2, rh); });
        pos += lang;
      }
      x.fillStyle = 'rgba(40,22,8,0.45)'; x.fillRect(0, i * rh, 1024, 1.5);
    }
    // leichte Versiegelungs-Patina
    var gr = x.createLinearGradient(0, 0, 1024, 1024); gr.addColorStop(0, 'rgba(255,240,220,0.05)'); gr.addColorStop(1, 'rgba(60,30,10,0.05)');
    x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024);
    return c;
  }
  function texStein() {
    var c = leinwand(1024, 1024), x = c.getContext('2d'), r = zufall(11), k = 256;
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
      var l = 74 + r() * 6;
      x.fillStyle = 'hsl(' + (36 + r() * 8) + ',' + (14 + r() * 8) + '%,' + l + '%)';
      x.fillRect(i * k, j * k, k, k);
      for (var s = 0; s < 260; s++) {
        x.fillStyle = 'rgba(' + (r() < 0.5 ? '110,95,75' : '255,250,240') + ',' + (0.05 + r() * 0.12) + ')';
        var rr = 0.6 + r() * 1.8; x.beginPath(); x.arc(i * k + r() * k, j * k + r() * k, rr, 0, 7); x.fill();
      }
      x.strokeStyle = 'rgba(120,105,85,0.10)'; x.lineWidth = 1.2;
      x.beginPath(); var vx = i * k + r() * k, vy = j * k;
      x.moveTo(vx, vy); for (var t = 0; t < 8; t++) { vx += (r() - 0.5) * 50; vy += k / 8; x.lineTo(vx, vy); } x.stroke();
    }
    x.fillStyle = 'rgba(150,138,120,0.85)';
    for (i = 0; i < 4; i++) { x.fillRect(i * k, 0, 2, 1024); x.fillRect(0, i * k, 1024, 2); }
    return c;
  }
  function texPutz() {
    var c = leinwand(512, 512), x = c.getContext('2d'), r = zufall(5);
    x.fillStyle = '#f3efe8'; x.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 40; i++) {
      var px = r() * 512, py = r() * 512, rad = 30 + r() * 90, g = x.createRadialGradient(px, py, 0, px, py, rad);
      var tone = r() < 0.5 ? '120,105,90' : '255,255,250';
      g.addColorStop(0, 'rgba(' + tone + ',0.025)'); g.addColorStop(1, 'rgba(' + tone + ',0)');
      x.fillStyle = g;
      [[0, 0], [-512, 0], [512, 0], [0, -512], [0, 512]].forEach(function (o) { x.fillRect(px - rad + o[0], py - rad + o[1], rad * 2, rad * 2); });
    }
    var img = x.getImageData(0, 0, 512, 512), d = img.data;
    for (i = 0; i < d.length; i += 4) { var n = (r() - 0.5) * 7; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    x.putImageData(img, 0, 0);
    return c;
  }
  function texHolz(dunkel) {
    var c = leinwand(256, 256), x = c.getContext('2d'), r = zufall(dunkel ? 3 : 9);
    x.fillStyle = dunkel ? '#5a3c24' : '#b48c5e'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 60; i++) {
      x.strokeStyle = 'rgba(40,20,5,' + (0.05 + r() * 0.12) + ')'; x.lineWidth = 0.5 + r() * 2;
      var y = r() * 256, ph = r() * 6; x.beginPath();
      for (var xx = 0; xx <= 256; xx += 8) { var yy = y + Math.sin(xx / 40 + ph) * 3; if (!xx) x.moveTo(xx, yy); else x.lineTo(xx, yy); }
      x.stroke();
    }
    return c;
  }

  // ------------------------------------------------------------------ Grundriss (Lageplan & Karte)
  /* Zeichnet den Grundriss in ein 2D-Canvas. opt: {raeume, besucht, spieler:{x,z,yaw}, epochen, rand, legende:boolean} */
  KM.zeichneGrundriss = function (ctx, W, Hh, opt) {
    opt = opt || {};
    var rand = opt.rand || 20, legB = opt.legende ? W * 0.44 : 0;
    var bw = W - legB - rand * 2, bh = Hh - rand * 2;
    var s = Math.min(bw / 28, bh / 82), ox = rand + (bw - 28 * s) / 2, oz = rand + (bh - 82 * s) / 2;
    function X(x) { return ox + (x + 14) * s; } function Z(z) { return oz + (z + 66) * s; }
    ctx.save();
    ctx.fillStyle = opt.hintergrund || '#f6f2ea'; ctx.fillRect(0, 0, W, Hh);
    // Flur und Halle
    ctx.fillStyle = '#e6dfd2';
    ctx.fillRect(X(-3), Z(-66), 6 * s, 66 * s); ctx.fillRect(X(-14), Z(0), 28 * s, 16 * s);
    (opt.raeume || []).forEach(function (r) {
      var besucht = opt.besucht && opt.besucht[r.id];
      ctx.fillStyle = r.farbe ? r.farbe : '#d9d2c4';
      ctx.globalAlpha = besucht ? 0.95 : 0.55;
      ctx.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * s, (r.z1 - r.z0) * s);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff';
      ctx.font = '600 ' + Math.round(s * 3.1) + 'px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(r.kurzLabel, X((r.x0 + r.x1) / 2), Z((r.z0 + r.z1) / 2) - (opt.kleineNamen ? s * 1.4 : 0));
      if (opt.kleineNamen && r.name) {
        ctx.font = '500 ' + Math.round(s * 1.15) + 'px ' + SANS;
        textBlockZentriert(ctx, r.name, X((r.x0 + r.x1) / 2), Z((r.z0 + r.z1) / 2) + s * 1.6, (r.x1 - r.x0) * s - 6, s * 1.3);
      }
      if (besucht) { ctx.font = Math.round(s * 1.6) + 'px ' + SANS; ctx.fillText('✓', X(r.x1) - s * 1.4, Z(r.z0) + s * 1.5); }
    });
    // Wände
    ctx.strokeStyle = '#3b352c'; ctx.lineWidth = Math.max(1.5, s * 0.25); ctx.lineCap = 'square';
    function linie(x0, z0, x1, z1) { ctx.beginPath(); ctx.moveTo(X(x0), Z(z0)); ctx.lineTo(X(x1), Z(z1)); ctx.stroke(); }
    linie(-14, -66, 14, -66); linie(-14, -66, -14, 16); linie(14, -66, 14, 16); linie(-14, 16, 14, 16);
    linie(-14, 0, -3, 0); linie(3, 0, 14, 0);
    for (var k = 1; k <= 5; k++) { linie(-14, -11 * k, -3, -11 * k); linie(3, -11 * k, 14, -11 * k); }
    [-3, 3].forEach(function (xl) {
      var cur = -66;
      for (var k2 = 6; k2 >= 1; k2--) { var zc = -11 * k2 + 5.5; linie(xl, cur, xl, zc - TB / 2); cur = zc + TB / 2; }
      linie(xl, cur, xl, 0);
    });
    // Halle beschriften
    ctx.fillStyle = '#5b5346'; ctx.font = '600 ' + Math.round(s * 1.7) + 'px ' + SANS; ctx.textAlign = 'center';
    ctx.fillText('Eingangshalle', X(0), Z(9));
    ctx.save(); ctx.translate(X(0), Z(-33)); ctx.rotate(-Math.PI / 2); ctx.fillText('Flur', 0, 0); ctx.restore();
    // Spieler
    if (opt.spieler) {
      var p = opt.spieler, px = X(p.x), pz = Z(p.z), a = p.yaw;
      ctx.save(); ctx.translate(px, pz); ctx.rotate(-a);
      ctx.fillStyle = '#d62f2f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -s * 2.2); ctx.lineTo(s * 1.4, s * 1.4); ctx.lineTo(0, s * 0.6); ctx.lineTo(-s * 1.4, s * 1.4); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (opt.hierMarke) {
      ctx.fillStyle = '#d62f2f'; ctx.beginPath(); ctx.arc(X(opt.hierMarke.x), Z(opt.hierMarke.z), s * 1.2, 0, 7); ctx.fill();
      ctx.font = '700 ' + Math.round(s * 1.5) + 'px ' + SANS; ctx.textAlign = 'center';
      ctx.fillText('Sie sind hier', X(opt.hierMarke.x), Z(opt.hierMarke.z) + s * 3);
    }
    // Legende
    if (opt.legende) {
      var lx = W - legB + 10, ly = rand + 10;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = '#2b2620'; ctx.font = '600 ' + Math.round(legB * 0.085) + 'px ' + SERIF;
      ctx.fillText('Lageplan', lx, ly); ly += legB * 0.13;
      ctx.font = Math.round(legB * 0.052) + 'px ' + SANS;
      (opt.raeume || []).forEach(function (r) {
        ctx.fillStyle = r.farbe || '#999'; ctx.fillRect(lx, ly + 2, legB * 0.05, legB * 0.05);
        ctx.fillStyle = '#2b2620'; ctx.fillText(r.legende, lx + legB * 0.08, ly); ly += legB * 0.075;
      });
      ly += legB * 0.03;
      ctx.fillStyle = '#5b5346'; ctx.font = Math.round(legB * 0.045) + 'px ' + SANS;
      textBlock(ctx, 'Rundgang: Räume 1–6 auf der linken Flurseite, Räume 7–11 vom Flurende zurück auf der rechten Seite.', lx, ly, legB - 20, legB * 0.058);
    }
    ctx.restore();
    return { X: X, Z: Z, s: s, invX: function (px) { return (px - ox) / s - 14; }, invZ: function (pz) { return (pz - oz) / s - 66; } };
  };
  function textBlockZentriert(ctx, text, cx, y, maxB, zh) {
    var z = umbrechen(ctx, text, maxB); z.forEach(function (l, i) { ctx.fillText(l, cx, y + i * zh); });
  }

  // ------------------------------------------------------------------ Museum
  function Museum(engine, daten, opt) {
    this.e = engine; this.d = daten; this.opt = opt || {};
    this.kollision = []; this.verdecker = []; this.pickbar = []; this.gemaelde = []; this.raeume = []; this.zonen = {};
    this._sammler = {};
    this.texBudget = this.opt.mobil ? 170e6 : 420e6;
    this.texMax = this.opt.mobil ? 768 : 1024;
    this.texBelegt = 0; this.laufend = 0;
    this.epochen = {}; var self = this;
    daten.epochen.forEach(function (ep) { self.epochen[ep.id] = ep; });
    this._texturen(); this._materialien();
    // Schilder, Tafeln und Platzhalter erst nach dem Start hochladen (spart den größten Teil der Aufbauzeit)
    engine.spaeter = true; this._bauen(); engine.spaeter = false;
  }

  Museum.prototype._texturen = function () {
    var e = this.e;
    // Fertige Bilder laden statt jedes Mal Pixel für Pixel zu berechnen; bis dahin ein passender Farbton.
    // Klappt das nicht (z. B. direkt von der Festplatte geöffnet), wird wie bisher berechnet.
    function lade(datei, fabrik, farbe) {
      var t = e.leereTextur(farbe), opt = { wiederholen: true, sofort: true }, img = new Image();
      function berechnen() { try { e._hochladen(t, fabrik(), opt); } catch (err) { console.warn(err); } }
      img.onload = function () { try { e._hochladen(t, img, opt); } catch (err) { berechnen(); } };
      img.onerror = berechnen;
      if (location.protocol === 'file:') setTimeout(berechnen, 0); else img.src = 'bilder/texturen/' + datei + '.jpg';
      return t;
    }
    this.tex = {
      parkett: lade('parkett', texParkett, [162, 128, 89]),
      stein: lade('stein', texStein, [205, 198, 183]),
      putz: lade('putz', texPutz, [242, 237, 231]),
      holz: lade('holz', function () { return texHolz(false); }, [175, 136, 91]),
      holzDunkel: lade('holz-dunkel', function () { return texHolz(true); }, [88, 58, 34])
    };
  };
  Museum.prototype._materialien = function () {
    var t = this.tex;
    this.mat = {
      wand: { farbe: [0.97, 0.955, 0.93], tex: t.putz, wandAO: true },
      wandHalle: { farbe: [0.95, 0.93, 0.89], tex: t.putz, wandAO: true },
      decke: { farbe: [0.97, 0.965, 0.95], minLicht: 0.62 },
      parkett: { farbe: [1, 1, 1], tex: t.parkett, glanz: 0.18 },
      stein: { farbe: [1, 1, 1], tex: t.stein, glanz: 0.22 },
      sockel: { farbe: [0.30, 0.29, 0.27], glanz: 0.1 },
      kehle: { farbe: [0.98, 0.975, 0.96], minLicht: 0.45 },
      oberlicht: { farbe: [0.98, 0.97, 0.93], emissiv: 1 },
      oberlichtRahmen: { farbe: [0.80, 0.79, 0.76] },
      zarge: { farbe: [0.92, 0.90, 0.86], glanz: 0.15 },
      gold: { farbe: [0.86, 0.68, 0.36], glanz: 0.9 },
      goldDunkel: { farbe: [0.55, 0.40, 0.18], glanz: 0.6 },
      holzRahmen: { farbe: [1, 1, 1], tex: t.holzDunkel, glanz: 0.25 },
      eicheHell: { farbe: [1, 1, 1], tex: t.holz, glanz: 0.2 },
      schwarz: { farbe: [0.07, 0.07, 0.07], glanz: 0.3 },
      leinwandKante: { farbe: [0.85, 0.83, 0.78] },
      passepartout: { farbe: [0.96, 0.95, 0.92], minLicht: 0.2 },
      fresko: { farbe: [0.78, 0.74, 0.66] },
      metall: { farbe: [0.22, 0.22, 0.23], glanz: 0.7 },
      bank: { farbe: [1, 1, 1], tex: t.holz, glanz: 0.3 },
      stele: { farbe: [0.20, 0.20, 0.21], glanz: 0.2 },
      glas: { farbe: [0.80, 0.88, 0.93], emissiv: 1 },
      tresen: { farbe: [0.93, 0.91, 0.87], glanz: 0.3 },
      saeule: { farbe: [0.93, 0.91, 0.87], glanz: 0.15, wandAO: true }
    };
  };

  // Sammler: gleiche Materialien je Zone zusammenfassen (weniger Zeichenaufrufe)
  Museum.prototype.b = function (zone, matName) {
    var key = zone.id + '|' + matName;
    if (!this._sammler[key]) this._sammler[key] = { zone: zone, mat: matName, bauer: new KM.Bauer() };
    return this._sammler[key].bauer;
  };
  Museum.prototype._abschliessen = function () {
    for (var k in this._sammler) { var s = this._sammler[k]; this.e.netz(s.zone, s.bauer, this.mat[s.mat]); }
    this._sammler = {};
  };

  /* Wandfläche von p0 nach p1 (x,z), Normale n (in den Raum), Höhe h, Öffnungen [{u0,u1,h}] */
  Museum.prototype.wand = function (zone, p0, p1, n, h, oeffn, matName, ohneLeisten) {
    var b = this.b(zone, matName || 'wand'), L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    var dx = (p1[0] - p0[0]) / L, dz = (p1[1] - p0[1]) / L;
    function pt(u, y, off) { off = off || 0; return [p0[0] + dx * u + n[0] * off, y, p0[1] + dz * u + n[2] * off]; }
    function rechteck(u0, u1, y0, y1) {
      if (u1 - u0 < 0.001 || y1 - y0 < 0.001) return;
      var su = p0[0] * dx + p0[1] * dz; // Weltlage entlang der Wand für durchgehende UV
      b.quad(pt(u0, y0), pt(u1, y0), pt(u1, y1), pt(u0, y1), n, [(su + u0) / 2, y0 / 2, (su + u1) / 2, y0 / 2, (su + u1) / 2, y1 / 2, (su + u0) / 2, y1 / 2]);
    }
    oeffn = (oeffn || []).slice().sort(function (a, c) { return a.u0 - c.u0; });
    var cur = 0, segmente = [];
    oeffn.forEach(function (o) {
      rechteck(cur, o.u0, 0, h); rechteck(o.u0, o.u1, o.h, h);
      segmente.push([cur, o.u0]); cur = o.u1;
    });
    rechteck(cur, L, 0, h); segmente.push([cur, L]);
    if (ohneLeisten) return;
    // Sockelleiste
    var s = this.b(zone, 'sockel');
    segmente.forEach(function (sg) {
      if (sg[1] - sg[0] < 0.01) return;
      s.quad(pt(sg[0], 0, 0.02), pt(sg[1], 0, 0.02), pt(sg[1], 0.11, 0.02), pt(sg[0], 0.11, 0.02), n);
      s.quad(pt(sg[0], 0.11, 0), pt(sg[1], 0.11, 0), pt(sg[1], 0.11, 0.02), pt(sg[0], 0.11, 0.02), [0, 1, 0]);
    });
    // Hohlkehle unter der Decke
    var k = this.b(zone, 'kehle'), kn = V.norm([n[0], -1, n[2]]);
    k.quad(pt(0, h - 0.22, 0), pt(L, h - 0.22, 0), pt(L, h, 0.22), pt(0, h, 0.22), kn);
  };

  Museum.prototype.rechteckKollision = function (x0, z0, x1, z1, h, keinVerdecker) {
    var r = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) };
    this.kollision.push(r);
    if (!keinVerdecker) this.verdecker.push({ min: [r.x0, 0, r.z0], max: [r.x1, h || H, r.z1] });
  };

  // ------------------------------------------------------------------ Aufbau
  Museum.prototype._bauen = function () {
    var self = this, e = this.e, d = this.d;
    // --- Räume definieren
    var reihenfolge = [];
    d.epochen.forEach(function (ep) {
      var west = ep.nr <= 6, slot = west ? ep.nr : 13 - ep.nr;
      reihenfolge.push({ id: 'raum' + ep.nr, epoche: ep, west: west, slot: slot });
    });
    reihenfolge.push({ id: 'lern', epoche: null, west: false, slot: 1 });
    reihenfolge.forEach(function (r) {
      r.x0 = r.west ? -13.9 : 3.1; r.x1 = r.west ? -3.1 : 13.9;
      r.z0 = -11 * r.slot + 0.1; r.z1 = -11 * (r.slot - 1) - 0.1;
      r.cx = (r.x0 + r.x1) / 2; r.zc = -11 * r.slot + 5.5;
      r.tuerX = r.west ? -3 : 3;
      r.rein = r.west ? [-1, 0, 0] : [1, 0, 0];           // Blickrichtung beim Betreten
      r.links = r.west ? [0, 0, 1] : [0, 0, -1];          // links vom Betretenden
      r.ziel = { x: r.west ? -4.6 : 4.6, z: r.zc, yaw: r.west ? Math.PI / 2 : -Math.PI / 2 };
      r.name = r.epoche ? r.epoche.name : 'Lernstation';
      r.nr = r.epoche ? r.epoche.nr : 12;
      r.farbe = r.epoche ? r.epoche.farbe : '#4a4a4a';
      r.kurzLabel = r.epoche ? String(r.epoche.nr) : 'L';
      r.legende = r.epoche ? r.epoche.nr + '  ' + r.epoche.name : 'L  Lernstation (Zuordnung, Lernzettel)';
      self.raeume.push(r);
    });
    this.raumMap = {}; this.raeume.forEach(function (r) { self.raumMap[r.id] = r; });

    // --- Zonen
    var zHalle = e.zone('halle', [-14.2, 0, -0.3], [14.2, HH, 16.2]);
    zHalle.deckenH = HH; zHalle.amb = [0.10, 0.10, 0.10]; zHalle.himmel = [0.20, 0.20, 0.21]; zHalle.boden = [0.07, 0.06, 0.05];
    var zFlur = e.zone('flur', [-3.3, 0, -66.2], [3.3, H, 0.4]);
    zFlur.amb = [0.08, 0.08, 0.08]; zFlur.himmel = [0.16, 0.16, 0.16]; zFlur.boden = [0.06, 0.05, 0.045];
    this.zonen.halle = zHalle; this.zonen.flur = zFlur;
    var warm = [1.0, 0.92, 0.80];
    function punkt(pos, staerke, reichweite) { return { pos: pos, farbe: V.mul(warm, staerke), reichweite: reichweite }; }

    // ================= Eingangshalle =================
    zHalle.licht.push(punkt([-7, HH - 0.6, 5], 1.6, 16), punkt([7, HH - 0.6, 5], 1.6, 16), punkt([-7, HH - 0.6, 12], 1.4, 15),
      punkt([7, HH - 0.6, 12], 1.4, 15), punkt([0, 5.2, 2.0], 1.2, 12));
    this.wand(zHalle, [-13.9, 0.1], [13.9, 0.1], [0, 0, 1], HH, [{ u0: 13.9 - 2.9, u1: 13.9 + 2.9, h: H }], 'wandHalle');
    this.wand(zHalle, [-13.9, 15.9], [-13.9, 0.1], [1, 0, 0], HH, [], 'wandHalle');
    this.wand(zHalle, [13.9, 0.1], [13.9, 15.9], [-1, 0, 0], HH, [], 'wandHalle');
    this.wand(zHalle, [13.9, 15.9], [-13.9, 15.9], [0, 0, -1], HH, [], 'wandHalle');
    this.b(zHalle, 'stein').quad([-13.9, 0, 0.1], [13.9, 0, 0.1], [13.9, 0, 15.9], [-13.9, 0, 15.9], [0, 1, 0], [-13.9 / 3.2, 0.1 / 3.2, 13.9 / 3.2, 0.1 / 3.2, 13.9 / 3.2, 15.9 / 3.2, -13.9 / 3.2, 15.9 / 3.2]);
    this.b(zHalle, 'decke').quad([-13.9, HH, 0.1], [13.9, HH, 0.1], [13.9, HH, 15.9], [-13.9, HH, 15.9], [0, -1, 0]);
    this.b(zHalle, 'oberlicht').quad([-6, HH - 0.02, 4], [6, HH - 0.02, 4], [6, HH - 0.02, 12], [-6, HH - 0.02, 12], [0, -1, 0]);
    var or = this.b(zHalle, 'oberlichtRahmen');
    for (var gx = -6; gx <= 6.01; gx += 2) or.box([gx - 0.04, HH - 0.12, 4], [gx + 0.04, HH - 0.01, 12], 0, 'y');
    for (var gz = 4; gz <= 12.01; gz += 2) or.box([-6, HH - 0.12, gz - 0.04], [6, HH - 0.01, gz + 0.04], 0, 'y');
    // Säulen
    [[-7.5, 3.5], [7.5, 3.5], [-7.5, 12.5], [7.5, 12.5]].forEach(function (p) {
      self.b(zHalle, 'saeule').zylinder(p[0], p[1], 0.38, 0, HH, 20);
      self.b(zHalle, 'sockel').box([p[0] - 0.5, 0, p[1] - 0.5], [p[0] + 0.5, 0.25, p[1] + 0.5], 0, 'xXYzZ');
      self.b(zHalle, 'kehle').box([p[0] - 0.5, HH - 0.25, p[1] - 0.5], [p[0] + 0.5, HH, p[1] + 0.5], 0, 'xXyzZ');
      self.rechteckKollision(p[0] - 0.5, p[1] - 0.5, p[0] + 0.5, p[1] + 0.5, HH);
    });
    // Empfangstresen
    this.b(zHalle, 'tresen').box([-2.6, 0, 11.6], [2.6, 1.1, 12.4], 0, 'xXYzZ');
    this.b(zHalle, 'holzRahmen').box([-2.7, 1.1, 11.5], [2.7, 1.16, 12.5], 0.6, 'xXYzZ');
    this.rechteckKollision(-2.7, 11.5, 2.7, 12.5, 1.2, true);
    // Glastüren (Südwand)
    this.b(zHalle, 'glas').quad([-3, 0.01, 15.88], [3, 0.01, 15.88], [3, 3.6, 15.88], [-3, 3.6, 15.88], [0, 0, -1]);
    var tr = this.b(zHalle, 'metall');
    [-3, -1, 1, 3].forEach(function (x) { tr.box([x - 0.06, 0, 15.8], [x + 0.06, 3.7, 15.9], 0, 'xXYz'); });
    tr.box([-3.06, 3.6, 15.8], [3.06, 3.75, 15.9], 0, 'xXYyz'); tr.box([-3, 1.05, 15.84], [3, 1.1, 15.89], 0, 'Yyz');
    // Bänke in der Halle
    this._bank(zHalle, -9.5, 8.5, false); this._bank(zHalle, 9.5, 8.5, false);
    // Wände der Halle als Kollision
    this.rechteckKollision(-14.1, 15.9, 14.1, 16.2, HH); this.rechteckKollision(-14.1, -0.1, -13.9, 16.2, HH);
    this.rechteckKollision(13.9, -0.1, 14.1, 16.2, HH);
    this.rechteckKollision(-14.1, -0.1, -3.1, 0.1, HH); this.rechteckKollision(3.1, -0.1, 14.1, 0.1, HH);
    this.verdecker.push({ min: [-3.1, H, -0.1], max: [3.1, HH, 0.1] });

    // ================= Flur =================
    for (var li = 0; li < 6; li++) zFlur.licht.push(punkt([0, H - 0.35, -5.5 - 11 * li], 1.5, 12.5));
    var tuerenW = [], tuerenO = [];
    for (var s = 1; s <= 6; s++) {
      var zc = -11 * s + 5.5;
      tuerenW.push({ u0: (zc + 65.9) - TB / 2, u1: (zc + 65.9) + TB / 2, h: TH });
      tuerenO.push({ u0: (0.1 - zc) - TB / 2, u1: (0.1 - zc) + TB / 2, h: TH });
    }
    this.wand(zFlur, [-2.9, -65.9], [-2.9, 0.1], [1, 0, 0], H, tuerenW);
    this.wand(zFlur, [2.9, 0.1], [2.9, -65.9], [-1, 0, 0], H, tuerenO);
    this.wand(zFlur, [2.9, -65.9], [-2.9, -65.9], [0, 0, 1], H, []);
    this.b(zFlur, 'stein').quad([-2.9, 0, -65.9], [2.9, 0, -65.9], [2.9, 0, 0.1], [-2.9, 0, 0.1], [0, 1, 0], [-2.9 / 3.2, -65.9 / 3.2, 2.9 / 3.2, -65.9 / 3.2, 2.9 / 3.2, 0.1 / 3.2, -2.9 / 3.2, 0.1 / 3.2]);
    this.b(zFlur, 'decke').quad([-2.9, H, -65.9], [2.9, H, -65.9], [2.9, H, 0.1], [-2.9, H, 0.1], [0, -1, 0]);
    for (li = 0; li < 6; li++) {
      var lz = -5.5 - 11 * li;
      this.b(zFlur, 'oberlicht').quad([-1.0, H - 0.02, lz - 2.5], [1.0, H - 0.02, lz - 2.5], [1.0, H - 0.02, lz + 2.5], [-1.0, H - 0.02, lz + 2.5], [0, -1, 0]);
      this.b(zFlur, 'oberlichtRahmen').box([-1.08, H - 0.08, lz - 2.58], [1.08, H - 0.01, lz + 2.58], 0, 'xXyzZ');
    }
    this.rechteckKollision(-3.1, -66.1, 3.1, -65.9, H);
    this._bank(zFlur, 0, -63.4, true);

    // ================= Räume =================
    this.raeume.forEach(function (r) { self._raum(r); });

    // Kollision: Trennwände zwischen Räumen, Außenwände, Flurwände mit Türöffnungen
    this.rechteckKollision(-14.1, -66.1, -13.9, 0, H); this.rechteckKollision(13.9, -66.1, 14.1, 0, H);
    this.rechteckKollision(-14.1, -66.1, 14.1, -65.9, H);
    for (var k = 1; k <= 5; k++) { this.rechteckKollision(-14, -11 * k - 0.1, -3, -11 * k + 0.1, H); this.rechteckKollision(3, -11 * k - 0.1, 14, -11 * k + 0.1, H); }
    [-3, 3].forEach(function (xl) {
      var cur = -66;
      for (var k2 = 6; k2 >= 1; k2--) {
        var zc2 = -11 * k2 + 5.5;
        self.rechteckKollision(xl - 0.1, cur, xl + 0.1, zc2 - TB / 2, H); cur = zc2 + TB / 2;
        self.verdecker.push({ min: [xl - 0.1, TH, zc2 - TB / 2], max: [xl + 0.1, H, zc2 + TB / 2] });
      }
      self.rechteckKollision(xl - 0.1, cur, xl + 0.1, 0.1, H);
    });

    // ================= Halle: Titel, Lageplan, Wegweiser =================
    this._hallenTafeln(zHalle);
    this._flurSchilder(zFlur);
    this._abschliessen();
  };

  Museum.prototype._bank = function (zone, x, z, quer) {
    var hx = quer ? 1.1 : 0.28, hz = quer ? 0.28 : 1.1;
    this.b(zone, 'bank').box([x - hx, 0.42, z - hz], [x + hx, 0.48, z + hz], 0.5);
    var m = this.b(zone, 'metall');
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
      var px = x + s[0] * (hx - 0.08), pz = z + s[1] * (hz - 0.08);
      m.box([px - 0.03, 0, pz - 0.03], [px + 0.03, 0.42, pz + 0.03], 0, 'xXzZ');
    });
    this.rechteckKollision(x - hx - 0.05, z - hz - 0.05, x + hx + 0.05, z + hz + 0.05, 0.5, true);
  };

  // ------------------------------------------------------------------ Ein Ausstellungsraum
  Museum.prototype._raum = function (r) {
    var self = this, e = this.e;
    var z = e.zone(r.id, [r.x0 - 0.3, 0, r.z0 - 0.3], [r.x1 + 0.3, H, r.z1 + 0.3]);
    z.amb = [0.07, 0.07, 0.07]; z.himmel = [0.15, 0.15, 0.155]; z.boden = [0.055, 0.045, 0.035];
    this.zonen[r.id] = z; r.zone = z;
    var warm = [1.0, 0.92, 0.80];
    z.licht.push({ pos: [r.cx, H - 0.5, r.zc], farbe: V.mul(warm, 1.35), reichweite: 13 });
    // Wände (Innenflächen)
    if (r.west) {
      this.wand(z, [-3.1, r.z1], [-3.1, r.z0], [-1, 0, 0], H, [{ u0: (r.z1 - r.zc) - TB / 2, u1: (r.z1 - r.zc) + TB / 2, h: TH }]);
      this.wand(z, [-13.9, r.z0], [-13.9, r.z1], [1, 0, 0], H, []);
    } else {
      this.wand(z, [3.1, r.z0], [3.1, r.z1], [1, 0, 0], H, [{ u0: (r.zc - r.z0) - TB / 2, u1: (r.zc - r.z0) + TB / 2, h: TH }]);
      this.wand(z, [13.9, r.z1], [13.9, r.z0], [-1, 0, 0], H, []);
    }
    this.wand(z, [r.x1, r.z0], [r.x0, r.z0], [0, 0, 1], H, []);
    this.wand(z, [r.x0, r.z1], [r.x1, r.z1], [0, 0, -1], H, []);
    // Boden, Decke, Oberlicht
    var bodenMat = r.id === 'lern' ? 'stein' : 'parkett', sk = r.id === 'lern' ? 3.2 : 2.88;
    this.b(z, bodenMat).quad([r.x0, 0, r.z0], [r.x1, 0, r.z0], [r.x1, 0, r.z1], [r.x0, 0, r.z1], [0, 1, 0],
      [r.x0 / sk, r.z0 / sk, r.x1 / sk, r.z0 / sk, r.x1 / sk, r.z1 / sk, r.x0 / sk, r.z1 / sk]);
    this.b(z, 'decke').quad([r.x0, H, r.z0], [r.x1, H, r.z0], [r.x1, H, r.z1], [r.x0, H, r.z1], [0, -1, 0]);
    this.b(z, 'oberlicht').quad([r.cx - 2.2, H - 0.02, r.zc - 2.2], [r.cx + 2.2, H - 0.02, r.zc - 2.2], [r.cx + 2.2, H - 0.02, r.zc + 2.2], [r.cx - 2.2, H - 0.02, r.zc + 2.2], [0, -1, 0]);
    var orb = this.b(z, 'oberlichtRahmen');
    orb.box([r.cx - 2.3, H - 0.1, r.zc - 2.3], [r.cx + 2.3, H - 0.01, r.zc + 2.3], 0, 'xXzZ');
    orb.box([r.cx - 0.03, H - 0.1, r.zc - 2.2], [r.cx + 0.03, H - 0.01, r.zc + 2.2], 0, 'y');
    orb.box([r.cx - 2.2, H - 0.1, r.zc - 0.03], [r.cx + 2.2, H - 0.01, r.zc + 0.03], 0, 'y');
    // Türlaibung (im Flur) + Zargen auf beiden Seiten
    var zf = this.zonen.flur, xa = r.west ? -3.1 : 2.9, xb = r.west ? -2.9 : 3.1;
    var bl = this.b(zf, 'wand');
    bl.quad([xa, 0, r.zc - TB / 2], [xb, 0, r.zc - TB / 2], [xb, TH, r.zc - TB / 2], [xa, TH, r.zc - TB / 2], [0, 0, 1]);
    bl.quad([xa, 0, r.zc + TB / 2], [xb, 0, r.zc + TB / 2], [xb, TH, r.zc + TB / 2], [xa, TH, r.zc + TB / 2], [0, 0, -1]);
    bl.quad([xa, TH, r.zc - TB / 2], [xb, TH, r.zc - TB / 2], [xb, TH, r.zc + TB / 2], [xa, TH, r.zc + TB / 2], [0, -1, 0]);
    this.b(zf, 'stein').quad([xa, 0.002, r.zc - TB / 2], [xb, 0.002, r.zc - TB / 2], [xb, 0.002, r.zc + TB / 2], [xa, 0.002, r.zc + TB / 2], [0, 1, 0], [0, 0, 0.06, 0, 0.06, 0.8, 0, 0.8]);
    [[zf, r.west ? -2.9 : 2.9, r.west ? 1 : -1], [z, r.west ? -3.1 : 3.1, r.west ? -1 : 1]].forEach(function (s) {
      var zb = self.b(s[0], 'zarge'), x0 = s[1], x1 = s[1] + s[2] * 0.03;
      var mn = Math.min(x0, x1), mx = Math.max(x0, x1);
      zb.box([mn, 0, r.zc - TB / 2 - 0.12], [mx, TH + 0.12, r.zc - TB / 2], 0);
      zb.box([mn, 0, r.zc + TB / 2], [mx, TH + 0.12, r.zc + TB / 2 + 0.12], 0);
      zb.box([mn, TH, r.zc - TB / 2], [mx, TH + 0.12, r.zc + TB / 2], 0);
    });
    // Raumschild über der Tür (Flurseite)
    this._raumschild(r);
    if (r.id === 'lern') { this._lernstation(r, z); return; }
    // Bank in der Raummitte (parallel zur Hauptwand)
    this._bank(z, r.cx + (r.west ? -0.6 : 0.6), r.zc, false);
    // Infotafel (Stele) links vom Eingang, dem Eintretenden zugewandt
    this._stele(r, z);
    // Gemälde
    var werke = this.d.werke.filter(function (w) { return KM.raumVon(w) === r.epoche.id; });
    var waende = [this._wandInfo(r, 'haupt'), this._wandInfo(r, 'links'), this._wandInfo(r, 'rechts')];
    if (werke.length <= 3) waende = [waende[1], waende[0], waende[2]]; // wie bisher: links, Hauptwand, rechts
    // Beim Umhängen kann ein Raum zwischendurch mehr als drei Bilder haben: Wände teilen sich dann die Plätze
    var proWand = [0, 0, 0];
    werke.forEach(function (w, i) { proWand[i % 3]++; });
    var belegt = [0, 0, 0];
    werke.forEach(function (w, i) {
      var k = i % 3, c = proWand[k], j = belegt[k]++, wi = waende[k];
      if (c > 1) {
        var teil = wi.laenge / c, off = (j - (c - 1) / 2) * teil;
        wi = { n: wi.n, r: wi.r, laenge: teil, mitte: [wi.mitte[0] + wi.r[0] * off, wi.mitte[1] + wi.r[2] * off] };
      }
      self._gemaelde(w, r, z, wi);
    });
  };

  Museum.prototype._wandInfo = function (r, welche) {
    var n, mitte;
    if (welche === 'haupt') { n = r.west ? [1, 0, 0] : [-1, 0, 0]; mitte = [r.west ? -13.9 : 13.9, r.zc]; }
    else if (welche === 'links') { n = r.west ? [0, 0, -1] : [0, 0, 1]; mitte = [r.cx, r.west ? r.z1 : r.z0]; }
    else { n = r.west ? [0, 0, 1] : [0, 0, -1]; mitte = [r.cx, r.west ? r.z0 : r.z1]; }
    var rr = V.cross(V.mul(n, -1), [0, 1, 0]);
    return { n: n, mitte: mitte, r: rr, laenge: 10.8 };
  };

  // ------------------------------------------------------------------ Gemälde
  /* Box in lokalem Koordinatensystem (Mitte c, Achsen r, up, n). Achsenparallel, da Wände achsenparallel sind. */
  function lokaleBox(b, c, r, up, n, a0, a1, b0, b1, d0, d1, uvM) {
    var pts = [];
    [a0, a1].forEach(function (a) { [b0, b1].forEach(function (bb) { [d0, d1].forEach(function (dd) {
      pts.push(V.add(c, V.add(V.mul(r, a), V.add(V.mul(up, bb), V.mul(n, dd)))));
    }); }); });
    var mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    pts.forEach(function (p) { for (var i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } });
    b.box(mn, mx, uvM || 0);
  }

  Museum.prototype._gemaelde = function (w, r, z, wi) {
    var bild = w.bild, asp = bild.breite / bild.hoehe;
    var g = { werk: w, raum: r, zone: z, wand: wi, asp: asp, netze: [], tex: null, status: KM.hatBild(w) ? 'leer' : 'kein', pick: null };
    this.gemaelde.push(g);
    this._gemaeldeGeometrie(g);
    // Spot von der Decke
    var c = g.mitte, n = wi.n;
    var lp = [c[0] + n[0] * 2.0, H - 0.35, c[2] + n[2] * 2.0];
    var dir = V.norm(V.sub(c, lp)), dist = V.len(V.sub(c, lp));
    var halb = Math.hypot(g.hw, g.hh) + 0.45, aussen = Math.atan(halb / dist);
    z.licht.push({ pos: lp, farbe: [1.0 * 2.6, 0.94 * 2.6, 0.84 * 2.6], reichweite: dist * 2.4, richtung: dir,
      kegelInnen: Math.cos(aussen * 0.72), kegelAussen: Math.cos(Math.min(1.35, aussen * 1.1)) });
    // Werkschild
    this._werkschild(g);
  };

  Museum.prototype._gemaeldeGeometrie = function (g) {
    var self = this, w = g.werk, wi = g.wand, z = g.zone, e = this.e;
    g.netze.forEach(function (nz) { e.netzEntfernen(z, nz); }); g.netze = [];
    var h = w.anzeigeHoehe, bw = h * g.asp;
    var maxB = (w.epoche === 'realismus' && g.asp > 2) ? 6.4 : 5.6;
    maxB = Math.min(maxB, wi.laenge - 1.6);
    if (bw > maxB) { bw = maxB; h = bw / g.asp; }
    var hw = bw / 2, hh = h / 2, cy = Math.max(1.62, 0.8 + hh);
    var stil = w.rahmen, fw = { gold: 0.13, 'schmal-gold': 0.05, fresko: 0.09, holz: 0.06, schwarz: 0.035, ohne: 0, passepartout: 0.03 }[stil] || 0.05;
    var fd = { gold: 0.09, 'schmal-gold': 0.06, fresko: 0.03, holz: 0.06, schwarz: 0.05, ohne: 0.045, passepartout: 0.045 }[stil] || 0.05;
    var mp = stil === 'passepartout' ? Math.min(0.16, h * 0.14) : 0;
    var n = wi.n, r = wi.r, up = [0, 1, 0];
    var c = [wi.mitte[0] + n[0] * 0.012, cy, wi.mitte[1] + n[2] * 0.012];
    g.mitte = [c[0], cy, c[2]]; g.hw = hw; g.hh = hh;
    var d = fd * 0.55; // Bildebene vor der Wand
    var bild = new KM.Bauer();
    var p0 = V.add(c, V.add(V.mul(r, -hw), V.add(V.mul(up, -hh), V.mul(n, d))));
    var p1 = V.add(c, V.add(V.mul(r, hw), V.add(V.mul(up, -hh), V.mul(n, d))));
    var p2 = V.add(c, V.add(V.mul(r, hw), V.add(V.mul(up, hh), V.mul(n, d))));
    var p3 = V.add(c, V.add(V.mul(r, -hw), V.add(V.mul(up, hh), V.mul(n, d))));
    bild.quad(p0, p1, p2, p3, n, [0, 0, 1, 0, 1, 1, 0, 1]);
    if (!g.mat) g.mat = { farbe: [1, 1, 1], tex: KM.hatBild(w) ? this._ladeTex() : this._platzhalterTex(w, w.bild.status), minLicht: 0.22, glanz: 0.05 };
    g.netze.push(e.netz(z, bild, g.mat));
    // Rahmen
    var rb = new KM.Bauer(), hwA = hw + mp, hhA = hh + mp;
    var mName = { gold: 'gold', 'schmal-gold': 'gold', fresko: 'fresko', holz: 'holzRahmen', schwarz: 'schwarz', passepartout: 'eicheHell', ohne: 'leinwandKante' }[stil];
    if (stil === 'ohne') {
      lokaleBox(rb, c, r, up, n, -hw, hw, -hh, hh, 0, d - 0.002);
    } else {
      lokaleBox(rb, c, r, up, n, -hwA - fw, hwA + fw, hhA, hhA + fw, 0, fd);
      lokaleBox(rb, c, r, up, n, -hwA - fw, hwA + fw, -hhA - fw, -hhA, 0, fd);
      lokaleBox(rb, c, r, up, n, -hwA - fw, -hwA, -hhA, hhA, 0, fd);
      lokaleBox(rb, c, r, up, n, hwA, hwA + fw, -hhA, hhA, 0, fd);
    }
    g.netze.push(e.netz(z, rb, this.mat[mName]));
    if (stil === 'gold') { // innere Profilleiste
      var ib = new KM.Bauer(), iw = 0.035;
      lokaleBox(ib, c, r, up, n, -hw - iw, hw + iw, hh, hh + iw, 0, fd + 0.02);
      lokaleBox(ib, c, r, up, n, -hw - iw, hw + iw, -hh - iw, -hh, 0, fd + 0.02);
      lokaleBox(ib, c, r, up, n, -hw - iw, -hw, -hh, hh, 0, fd + 0.02);
      lokaleBox(ib, c, r, up, n, hw, hw + iw, -hh, hh, 0, fd + 0.02);
      g.netze.push(e.netz(z, ib, this.mat.goldDunkel));
    }
    if (mp) { // Passepartout
      var pp = new KM.Bauer();
      lokaleBox(pp, c, r, up, n, -hwA, hwA, -hhA, hhA, 0, d - 0.004);
      g.netze.push(e.netz(z, pp, this.mat.passepartout));
    }
    var pick = { typ: 'werk', id: w.id, c: V.add(c, V.mul(n, d + 0.01)), n: n, r: r, up: up, hw: hwA + fw, hh: hhA + fw, zone: z.id };
    if (g.pick) { var i = this.pickbar.indexOf(g.pick); if (i >= 0) this.pickbar.splice(i, 1); }
    g.pick = pick; this.pickbar.push(pick);
    g.netze = g.netze.filter(Boolean);
    if (g.schild) this._schildPosition(g);
  };

  /* Ein gemeinsamer, schlichter Platzhalter, solange ein Gemälde noch lädt */
  Museum.prototype._ladeTex = function () {
    if (this._ladeTexFertig) return this._ladeTexFertig;
    var c = leinwand(256, 256), x = c.getContext('2d');
    var grd = x.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, '#e9e4da'); grd.addColorStop(1, '#d8d1c3');
    x.fillStyle = grd; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#7d7262'; x.textAlign = 'center'; x.font = '600 20px ' + SANS; x.fillText('Abbildung wird geladen …', 128, 134);
    this._ladeTexFertig = this.e.textur(c, { sofort: true });
    return this._ladeTexFertig;
  };
  Museum.prototype._platzhalterTex = function (w, art) {
    var c = leinwand(512, 512), x = c.getContext('2d');
    var ep = this.epochen[w.epoche];
    var grd = x.createLinearGradient(0, 0, 0, 512); grd.addColorStop(0, '#e9e4da'); grd.addColorStop(1, '#d8d1c3');
    x.fillStyle = grd; x.fillRect(0, 0, 512, 512);
    x.fillStyle = ep ? ep.farbe : '#777'; x.fillRect(0, 0, 512, 14);
    x.textAlign = 'center'; x.fillStyle = '#3a342b';
    x.font = 'italic 34px ' + SERIF; textBlockZentriert(x, w.titel, 256, 170, 440, 40);
    x.font = '24px ' + SANS; x.fillText(w.kuenstler + ', ' + w.jahr, 256, 290);
    x.font = '600 21px ' + SANS; x.fillStyle = '#6b6152';
    var t = { laden: 'Abbildung wird geladen …', fehler: 'Abbildung konnte nicht geladen werden', geschuetzt: 'Keine Abbildung: urheberrechtlich geschützt', fehlt: 'Keine geprüfte freie Abbildung verfügbar' }[art] || '';
    textBlockZentriert(x, t, 256, 360, 430, 28);
    x.font = '19px ' + SANS; x.fillStyle = '#7d7262';
    textBlockZentriert(x, art === 'laden' ? '' : 'Antippen oder anklicken: Infos und Hinweise', 256, 430, 420, 24);
    return this.e.textur(c, {});
  };

  Museum.prototype._werkschild = function (g) {
    var w = g.werk;
    g.schildTex = this.e.textur(function () {
    var c = leinwand(512, 256), x = c.getContext('2d');
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#1f1b16'; x.font = '600 34px ' + SANS; x.fillText(w.kuenstler, 28, 60);
    x.font = 'italic 34px ' + SERIF; var y = textBlock(x, w.titel, 28, 108, 460, 38, 2);
    x.font = '28px ' + SANS; x.fillStyle = '#4a4339'; x.fillText(w.jahr, 28, y + 6);
    x.font = '22px ' + SANS; x.fillStyle = '#857a68'; x.fillText('Antippen / E: Entdecken & Infos', 28, 232);
    return c;
    }, { breite: 512, hoehe: 256 });
    g.schild = true;
    this._schildPosition(g);
  };
  Museum.prototype._schildPosition = function (g) {
    var z = g.zone, e = this.e;
    if (g.schildNetz) { e.netzEntfernen(z, g.schildNetz); var ii = this.pickbar.indexOf(g.schildPick); if (ii >= 0) this.pickbar.splice(ii, 1); }
    var wi = g.wand, n = wi.n, r = wi.r, up = [0, 1, 0];
    var off = g.hw + 0.25 + 0.21 + 0.12, seite = 1;
    if (off + 0.25 > wi.laenge / 2 - 0.2) { seite = -1; }
    if (seite === -1 && off + 0.25 > wi.laenge / 2 - 0.2) { off = 0; }
    var c = [wi.mitte[0] + n[0] * 0.02 + r[0] * off * seite, off === 0 ? 0.62 : 1.32, wi.mitte[1] + n[2] * 0.02 + r[2] * off * seite];
    if (off === 0) c[1] = Math.max(0.55, g.mitte[1] - g.hh - 0.35);
    var hw = 0.21, hh = 0.105, b = new KM.Bauer();
    var p = function (a, bb) { return V.add(c, V.add(V.mul(r, a), V.mul(up, bb))); };
    b.quad(p(-hw, -hh), p(hw, -hh), p(hw, hh), p(-hw, hh), n, [0, 0, 1, 0, 1, 1, 0, 1]);
    g.schildNetz = e.netz(z, b, { farbe: [1, 1, 1], tex: g.schildTex, minLicht: 0.55 });
    g.schildPick = { typ: 'werk', id: g.werk.id, c: V.add(c, V.mul(n, 0.005)), n: n, r: r, up: up, hw: hw, hh: hh, zone: z.id };
    this.pickbar.push(g.schildPick);
  };

  // ------------------------------------------------------------------ Bild nachladen (in Abhängigkeit von der Entfernung)
  Museum.prototype.aktualisiere = function (pos) {
    var self = this, kandidaten = [];
    this.gemaelde.forEach(function (g) {
      g.abstand = Math.hypot(g.mitte[0] - pos[0], g.mitte[2] - pos[2]);
      if (g.status === 'leer' && g.abstand < 26) kandidaten.push(g);
    });
    kandidaten.sort(function (a, b) { return a.abstand - b.abstand; });
    while (this.laufend < 3 && kandidaten.length) this._lade(kandidaten.shift());
    // Speicherbudget: weit entfernte Texturen freigeben
    if (this.texBelegt > this.texBudget) {
      var geladen = this.gemaelde.filter(function (g) { return g.status === 'fertig' && g.abstand > 30; }).sort(function (a, b) { return b.abstand - a.abstand; });
      while (this.texBelegt > this.texBudget * 0.8 && geladen.length) {
        var g = geladen.shift();
        this.texBelegt -= g.tex.bytes; this.e.texturLoeschen(g.tex); g.tex = null;
        g.mat.tex = this._ladeTex(); g.status = 'leer';
      }
    }
  };
  Museum.prototype._lade = function (g) {
    var self = this;
    g.status = 'laedt'; this.laufend++;
    KM.ladeWerkBild(g.werk, 960, function (img) {
      self.laufend--;
      if (!img) { g.status = 'fehler'; g.mat.tex = self._platzhalterTex(g.werk, 'fehler'); if (self.beiBildStatus) self.beiBildStatus(g); return; }
      try {
        var tex = self.e.textur(img, { maxGroesse: self.texMax, sofort: true });
        g.tex = tex; g.mat.tex = tex; g.status = 'fertig'; self.texBelegt += tex.bytes;
        var asp = img.naturalWidth / img.naturalHeight;
        if (Math.abs(asp - g.asp) / g.asp > 0.035) { g.asp = asp; self._gemaeldeGeometrie(g); self._spotAnpassen(g); }
      } catch (err) {
        console.warn('Textur fehlgeschlagen', g.werk.id, err);
        g.status = 'fehler'; g.mat.tex = self._platzhalterTex(g.werk, 'fehler');
      }
      if (self.beiBildStatus) self.beiBildStatus(g);
    });
  };
  Museum.prototype._spotAnpassen = function (g) {
    var z = g.zone, c = g.mitte, n = g.wand.n;
    z.licht.forEach(function (L) {
      if (!L.richtung) return;
      if (Math.abs(L.pos[0] - (c[0] + n[0] * 2.0)) < 0.01 && Math.abs(L.pos[2] - (c[2] + n[2] * 2.0)) < 0.01) {
        L.pos[1] = H - 0.35; var dist = V.len(V.sub(c, L.pos)); L.richtung = V.norm(V.sub(c, L.pos));
        var aussen = Math.atan((Math.hypot(g.hw, g.hh) + 0.45) / dist);
        L.kegelInnen = Math.cos(aussen * 0.72); L.kegelAussen = Math.cos(Math.min(1.35, aussen * 1.1));
      }
    });
  };

  // ------------------------------------------------------------------ Infotafel-Stele
  Museum.prototype._stele = function (r, z) {
    var ep = r.epoche;
    var tex = this.e.textur(function () {
    var c = leinwand(512, 1024), x = c.getContext('2d');
    x.fillStyle = '#f7f4ee'; x.fillRect(0, 0, 512, 1024);
    x.fillStyle = ep.farbe; x.fillRect(0, 0, 512, 150);
    x.fillStyle = '#fff'; x.font = '600 30px ' + SANS; x.fillText('RAUM ' + ep.nr, 36, 62);
    x.font = '22px ' + SANS; x.fillText('Informationstafel', 36, 104);
    x.fillStyle = '#1f1b16'; x.font = '600 50px ' + SERIF;
    var y = textBlock(x, ep.name, 36, 232, 440, 56);
    x.fillStyle = ep.farbe; x.font = '600 25px ' + SANS; y = textBlock(x, ep.zeitKurz, 36, y + 6, 440, 32);
    x.fillStyle = '#2d2822'; x.font = 'italic 27px ' + SERIF; y = textBlock(x, ep.kurz, 36, y + 34, 440, 36);
    x.fillStyle = '#3f392f'; x.font = '22px ' + SANS; y += 26;
    ep.merkmale.slice(0, 4).forEach(function (m) { x.fillText('•', 36, y); y = textBlock(x, m, 62, y, 414, 29, 2) + 12; });
    x.fillStyle = '#1f1b16'; x.fillRect(36, 930, 440, 2);
    x.font = '600 23px ' + SANS; x.fillText('Antippen / E: ganze Tafel öffnen', 36, 978);
    return c;
    }, { breite: 512, hoehe: 1024 });
    // Lage: links vor dem Eingang, schräg zum Eintretenden gedreht
    var ein = r.rein, li = r.links;
    var px = r.tuerX + ein[0] * 2.3 + li[0] * 2.9, pz = r.zc + ein[2] * 2.3 + li[2] * 2.9;
    var tuer = [r.tuerX + ein[0] * 0.2, r.zc];
    var nrm = V.norm([tuer[0] - px, 0, tuer[1] - pz]);
    var rr = V.cross(V.mul(nrm, -1), [0, 1, 0]), up = [0, 1, 0];
    var hw = 0.55, y0 = 0.35, y1 = 2.25, tiefe = 0.14;
    var mitte = [px, (y0 + y1) / 2, pz];
    function P(a, b, dd) { return V.add(mitte, V.add(V.mul(rr, a), V.add(V.mul(up, b), V.mul(nrm, dd)))); }
    var hh = (y1 - y0) / 2, k = this.b(z, 'stele');
    // Korpus
    k.quad(P(-hw, -hh, -tiefe), P(-hw, -hh, 0), P(-hw, hh, 0), P(-hw, hh, -tiefe), V.mul(rr, -1));
    k.quad(P(hw, -hh, 0), P(hw, -hh, -tiefe), P(hw, hh, -tiefe), P(hw, hh, 0), rr);
    k.quad(P(-hw, hh, 0), P(hw, hh, 0), P(hw, hh, -tiefe), P(-hw, hh, -tiefe), up);
    k.quad(P(hw, -hh, -tiefe), P(-hw, -hh, -tiefe), P(-hw, hh, -tiefe), P(hw, hh, -tiefe), V.mul(nrm, -1));
    // Fuß
    var fuss = [px - 0.35, 0, pz - 0.35], fussMax = [px + 0.35, y0, pz + 0.35];
    k.box(fuss, fussMax, 0, 'xXYzZ');
    var tafel = new KM.Bauer();
    tafel.quad(P(-hw + 0.03, -hh + 0.03, 0.004), P(hw - 0.03, -hh + 0.03, 0.004), P(hw - 0.03, hh - 0.03, 0.004), P(-hw + 0.03, hh - 0.03, 0.004), nrm, [0, 0, 1, 0, 1, 1, 0, 1]);
    this.e.netz(z, tafel, { farbe: [1, 1, 1], tex: tex, minLicht: 0.5 });
    this.pickbar.push({ typ: 'epoche', id: ep.id, c: P(0, 0, 0.01), n: nrm, r: rr, up: up, hw: hw, hh: hh, zone: z.id });
    this.rechteckKollision(px - 0.45, pz - 0.45, px + 0.45, pz + 0.45, y1, true);
    z.licht.push({ pos: [px + nrm[0] * 1.6, H - 0.4, pz + nrm[2] * 1.6], farbe: [1.6, 1.5, 1.35], reichweite: 9,
      richtung: V.norm(V.sub([px, 1.3, pz], [px + nrm[0] * 1.6, H - 0.4, pz + nrm[2] * 1.6])), kegelInnen: Math.cos(0.28), kegelAussen: Math.cos(0.42) });
  };

  // ------------------------------------------------------------------ Schilder
  Museum.prototype._raumschild = function (r) {
    var tex = this.e.textur(function () {
    var c = leinwand(1024, 256), x = c.getContext('2d');
    x.fillStyle = '#2a2724'; x.fillRect(0, 0, 1024, 256);
    x.fillStyle = r.farbe; x.fillRect(0, 0, 230, 256);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '600 130px ' + SERIF; x.fillText(r.kurzLabel, 115, 172);
    x.textAlign = 'left'; x.font = '600 70px ' + SERIF;
    var name = r.name, fs1 = 70; while (x.measureText(name).width > 740 && fs1 > 30) { fs1 -= 4; x.font = '600 ' + fs1 + 'px ' + SERIF; }
    x.fillText(name, 270, r.epoche ? 128 : 150);
    x.font = '34px ' + SANS; x.fillStyle = '#d8d1c3';
    x.fillText(r.epoche ? r.epoche.zeitKurz : 'Zuordnung · Auswertung · Lernzettel', 272, r.epoche ? 196 : 210);
    return c;
    }, { breite: 1024, hoehe: 256 });
    var zf = this.zonen.flur, xs = r.west ? -2.88 : 2.88, n = r.west ? [1, 0, 0] : [-1, 0, 0];
    var b = new KM.Bauer(), y0 = 3.75, y1 = 4.45, z0 = r.zc - 1.4, z1 = r.zc + 1.4;
    if (r.west) b.quad([xs, y0, z1], [xs, y0, z0], [xs, y1, z0], [xs, y1, z1], n, [0, 0, 1, 0, 1, 1, 0, 1]);
    else b.quad([xs, y0, z0], [xs, y0, z1], [xs, y1, z1], [xs, y1, z0], n, [0, 0, 1, 0, 1, 1, 0, 1]);
    this.e.netz(zf, b, { farbe: [1, 1, 1], tex: tex, emissiv: 0.55, minLicht: 0.5 });
    // Fahnenschild (senkrecht zur Wand), von beiden Flurrichtungen lesbar
    var ftex = this.e.textur(function () {
    var fc = leinwand(1024, 384), fx = fc.getContext('2d');
    fx.fillStyle = '#2a2724'; fx.fillRect(0, 0, 1024, 384);
    fx.fillStyle = r.farbe; fx.fillRect(0, 0, 1024, 26);
    fx.fillStyle = '#fff'; fx.textAlign = 'center'; fx.font = '600 120px ' + SERIF;
    fx.fillText(r.epoche ? String(r.nr) : 'L', 512, 165);
    var fs2 = 72; fx.font = '600 ' + fs2 + 'px ' + SERIF;
    while (fx.measureText(r.name).width > 960 && fs2 > 30) { fs2 -= 4; fx.font = '600 ' + fs2 + 'px ' + SERIF; }
    fx.fillText(r.name, 512, 275);
    fx.font = '38px ' + SANS; fx.fillStyle = '#d8d1c3';
    fx.fillText(r.epoche ? r.epoche.zeitKurz : 'Zuordnung & Lernzettel', 512, 345);
    return fc;
    }, { breite: 1024, hoehe: 384 });
    var xw = r.west ? -2.9 : 2.9, xa2 = xw + (r.west ? 1.25 : -1.25), zs = r.zc + TB / 2 + 0.55, fy0 = 3.95, fy1 = fy0 + 1.25 * 384 / 1024;
    var fb = new KM.Bauer(), lo = Math.min(xw, xa2), hi = Math.max(xw, xa2);
    fb.quad([lo, fy0, zs + 0.01], [hi, fy0, zs + 0.01], [hi, fy1, zs + 0.01], [lo, fy1, zs + 0.01], [0, 0, 1], [0, 0, 1, 0, 1, 1, 0, 1]);
    fb.quad([hi, fy0, zs - 0.01], [lo, fy0, zs - 0.01], [lo, fy1, zs - 0.01], [hi, fy1, zs - 0.01], [0, 0, -1], [0, 0, 1, 0, 1, 1, 0, 1]);
    this.e.netz(zf, fb, { farbe: [1, 1, 1], tex: ftex, emissiv: 0.6, minLicht: 0.5 });
    this.b(zf, 'metall').box([lo, fy1, zs - 0.02], [hi, fy1 + 0.03, zs + 0.02], 0, 'yYzZ');
  };

  Museum.prototype._tafel = function (zone, canvas, c, n, hw, hh, pickTyp, matExtra) {
    var r = V.cross(V.mul(n, -1), [0, 1, 0]), up = [0, 1, 0];
    var tex = this.e.textur(canvas, {});
    var b = new KM.Bauer(), P = function (a, bb) { return V.add(c, V.add(V.mul(r, a), V.mul(up, bb))); };
    b.quad(P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, [0, 0, 1, 0, 1, 1, 0, 1]);
    var mat = { farbe: [1, 1, 1], tex: tex, minLicht: 0.5 };
    if (matExtra) for (var k in matExtra) mat[k] = matExtra[k];
    var netz = this.e.netz(zone, b, mat);
    // Rahmenleiste
    var rb = this.b(zone, 'metall');
    lokaleBox(rb, V.sub(c, V.mul(n, 0.004)), r, up, n, -hw - 0.03, hw + 0.03, -hh - 0.03, hh + 0.03, -0.01, 0.0);
    if (pickTyp) this.pickbar.push({ typ: pickTyp, id: pickTyp, c: V.add(c, V.mul(n, 0.005)), n: n, r: r, up: up, hw: hw, hh: hh, zone: zone.id });
    return { netz: netz, mat: mat, tex: tex };
  };

  Museum.prototype._hallenTafeln = function (zH) {
    // Titel über dem Durchgang
    var c = leinwand(2048, 256), x = c.getContext('2d');
    x.fillStyle = '#e8e2d6'; x.fillRect(0, 0, 2048, 256);
    x.fillStyle = '#3a3228'; x.textAlign = 'center';
    var fs = 118; x.font = '600 ' + fs + 'px ' + SERIF;
    if ('letterSpacing' in x) x.letterSpacing = '10px';
    while (x.measureText('MUSEUM DER KUNSTEPOCHEN').width > 1880 && fs > 40) { fs -= 4; x.font = '600 ' + fs + 'px ' + SERIF; }
    x.fillText('MUSEUM DER KUNSTEPOCHEN', 1024, 150);
    if ('letterSpacing' in x) x.letterSpacing = '0px';
    x.font = '40px ' + SANS; x.fillStyle = '#6e6354'; x.fillText('Vom Mittelalter bis zur Gegenwartskunst · 11 Räume · 33 Gemälde', 1024, 222);
    this._tafel(zH, c, [0, 6.2, 0.13], [0, 0, 1], 4.96, 0.62, null);
    // Lageplan
    var lc = leinwand(1024, 1024), lx = lc.getContext('2d');
    KM.zeichneGrundriss(lx, 1024, 1024, { raeume: this.raeume, legende: true, hierMarke: { x: 0, z: 8.5 }, rand: 34, kleineNamen: false });
    this.lageplan = this._tafel(zH, lc, [-8.5, 2.05, 0.13], [0, 0, 1], 1.2, 1.2, 'karte');
    // Wegweiser rechts
    var wc = leinwand(1024, 1024), wx = wc.getContext('2d');
    wx.fillStyle = '#f7f4ee'; wx.fillRect(0, 0, 1024, 1024);
    wx.fillStyle = '#2a2724'; wx.font = '600 70px ' + SERIF; wx.fillText('Willkommen!', 70, 140);
    wx.font = '38px ' + SANS; wx.fillStyle = '#3f392f';
    var y = textBlock(wx, 'Mission: Beim Aufhängen ist etwas schiefgegangen! In jedem der elf Räume hängt ein Gemälde aus einer falschen Epoche. Finde die Irrläufer.', 70, 230, 880, 52);
    y = textBlock(wx, '1. Tür links: Raum 1 (Mittelalter). Die Räume 1–6 liegen links im Flur, die Räume 7–11 rechts – vom Flurende zurück.', 70, y + 30, 880, 52);
    y = textBlock(wx, '1. Tür rechts: Lernstation – hier hängst du die Irrläufer in die richtigen Räume und schaltest die Lernzettel frei.', 70, y + 30, 880, 52);
    wx.fillStyle = '#8a7f6e'; wx.font = '32px ' + SANS; textBlock(wx, 'Tipp: Mit M oder dem Karten-Symbol öffnest du jederzeit den Lageplan.', 70, y + 40, 880, 44);
    this._tafel(zH, wc, [8.5, 2.05, 0.13], [0, 0, 1], 1.2, 1.2, 'hilfe');
  };

  Museum.prototype._flurSchilder = function (zF) {
    var c = leinwand(1024, 512), x = c.getContext('2d');
    x.fillStyle = '#2a2724'; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = '#fff'; x.font = '600 64px ' + SERIF; x.textAlign = 'center';
    x.fillText('Ende des Flurs', 512, 150);
    x.font = '44px ' + SANS; x.fillStyle = '#e4dccd';
    x.fillText('← Raum 6 · Raum 7 →', 512, 260);
    x.font = '34px ' + SANS; x.fillStyle = '#bdb3a2';
    x.fillText('Der Rundgang geht auf der anderen Seite weiter.', 512, 360);
    this._tafel(zF, c, [0, 2.4, -65.88], [0, 0, 1], 1.4, 0.7, null, { emissiv: 0.4 });
  };

  // ------------------------------------------------------------------ Lernstation
  Museum.prototype._lernstation = function (r, z) {
    z.licht.push({ pos: [r.cx, H - 0.5, r.zc - 3], farbe: [1.1, 1.02, 0.9], reichweite: 11 }, { pos: [r.cx, H - 0.5, r.zc + 3], farbe: [1.1, 1.02, 0.9], reichweite: 11 });
    // Terminal (Pult) in der Raummitte, dem Eingang zugewandt
    var px = 7.4, pz = r.zc;
    this.b(z, 'stele').box([px - 0.25, 0, pz - 0.55], [px + 0.25, 1.0, pz + 0.55], 0, 'xXYzZ');
    this.b(z, 'metall').box([px - 0.06, 1.0, pz - 0.75], [px + 0.06, 2.05, pz + 0.75], 0, 'xXYyzZ');
    this.rechteckKollision(px - 0.4, pz - 0.8, px + 0.4, pz + 0.8, 2.1, true);
    this.terminalCanvas = leinwand(1024, 640);
    this.terminal = this._tafel(z, this.terminalCanvas, [px - 0.075, 1.52, pz], [-1, 0, 0], 0.72, 0.45, 'quiz', { emissiv: 0.85 });
    this.zeichneTerminal({ besucht: 0, gesamt: 11, freigeschaltet: false });
    // Tafeln an den Wänden
    var hc = leinwand(1024, 1024), hx = hc.getContext('2d');
    hx.fillStyle = '#f7f4ee'; hx.fillRect(0, 0, 1024, 1024);
    hx.fillStyle = '#1f1b16'; hx.font = '600 68px ' + SERIF; hx.fillText('Lernstation', 70, 140);
    hx.font = '38px ' + SANS; hx.fillStyle = '#3f392f';
    var y = 230;
    ['1  Besuche alle elf Räume, lies die Infotafeln und finde in jedem Raum das Bild, das nicht passt.', '2  Öffne es (E oder antippen) und markiere es mit „Hängt hier falsch“.',
      '3  Ordne hier am Terminal deine markierten Bilder den richtigen Räumen zu und lass auswerten.', '4  Hängen alle Bilder richtig, ist das PDF mit elf Lernzetteln freigeschaltet.'].forEach(function (t) { y = textBlock(hx, t, 70, y, 880, 52) + 28; });
    this._tafel(z, hc, [13.88, 2.05, r.zc], [-1, 0, 0], 1.2, 1.2, 'hilfe');
    this.lernzettelCanvas = leinwand(1024, 1024);
    this.lernzettelTafel = this._tafel(z, this.lernzettelCanvas, [r.cx, 2.05, r.z0 + 0.02], [0, 0, 1], 1.0, 1.0, 'lernzettel');
    this.zeichneLernzettelTafel(false);
    var bc = leinwand(1024, 1024), bx = bc.getContext('2d');
    bx.fillStyle = '#f7f4ee'; bx.fillRect(0, 0, 1024, 1024);
    bx.fillStyle = '#1f1b16'; bx.font = '600 68px ' + SERIF; bx.fillText('Bildnachweise', 70, 150);
    bx.font = '38px ' + SANS; bx.fillStyle = '#3f392f';
    y = textBlock(bx, 'Alle Abbildungen stammen von Wikimedia Commons: gemeinfreie Werke sowie Werke, die ihre Künstler*innen frei lizenziert haben.', 70, 250, 880, 52);
    textBlock(bx, 'Antippen oder E: vollständige Liste mit Lizenzen und Quellen.', 70, y + 40, 880, 52);
    this._tafel(z, bc, [r.cx, 2.05, r.z1 - 0.02], [0, 0, -1], 1.0, 1.0, 'credits');
  };

  Museum.prototype.zeichneTerminal = function (st) {
    if (!this.terminalCanvas) return;
    var c = this.terminalCanvas, x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#1c2a3a'); g.addColorStop(1, '#0f1720');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 640);
    x.fillStyle = '#ffffff'; x.font = '600 70px ' + SERIF; x.fillText('Mission: Umhängen', 64, 130);
    x.font = '36px ' + SANS; x.fillStyle = '#c9d6e3';
    x.fillText('11 Räume · 11 Irrläufer', 64, 200);
    x.fillText('Räume besucht: ' + st.besucht + ' von ' + st.gesamt, 64, 290);
    var bw = 896; x.fillStyle = '#2d3f52'; x.fillRect(64, 320, bw, 18); x.fillStyle = '#7cc4a6'; x.fillRect(64, 320, bw * st.besucht / st.gesamt, 18);
    x.fillStyle = '#f2c14e'; x.fillRect(64, 420, 600, 110);
    x.fillStyle = '#1c1a16'; x.font = '600 44px ' + SANS; x.fillText('▶  Hier starten', 104, 492);
    x.fillStyle = '#9fb3c6'; x.font = '28px ' + SANS;
    x.fillText(st.freigeschaltet ? 'Mission erfüllt ✓ Lernzettel freigeschaltet' : 'Mission erfüllt: Lernzettel-PDF', 64, 590);
    if (this.terminal) this._texNeu(this.terminal, c);
  };
  Museum.prototype.zeichneLernzettelTafel = function (frei) {
    var c = this.lernzettelCanvas, x = c.getContext('2d');
    x.fillStyle = frei ? '#eef6f0' : '#f7f4ee'; x.fillRect(0, 0, 1024, 1024);
    x.fillStyle = '#1f1b16'; x.font = '600 68px ' + SERIF; x.fillText('Lernzettel (PDF)', 70, 150);
    x.font = '130px ' + SANS; x.fillText(frei ? '🔓' : '🔒', 70, 340);
    x.font = '40px ' + SANS; x.fillStyle = '#3f392f';
    textBlock(x, frei ? 'Freigeschaltet! Antippen oder E, um die elf Lernzettel als PDF herunterzuladen.' : 'Noch gesperrt. Finde und markiere alle Irrläufer und häng sie am Terminal in die richtigen Räume.', 70, 440, 880, 56);
    if (this.lernzettelTafel) this._texNeu(this.lernzettelTafel, c);
  };
  Museum.prototype._texNeu = function (tafel, canvas) {
    var alt = tafel.tex; tafel.tex = this.e.textur(canvas, {}); tafel.mat.tex = tafel.tex; this.e.texturLoeschen(alt);
  };

  // ------------------------------------------------------------------ Abfragen
  Museum.prototype.raumAn = function (x, z) {
    for (var i = 0; i < this.raeume.length; i++) {
      var r = this.raeume[i];
      if (x > r.x0 + 0.15 && x < r.x1 - 0.15 && z > r.z0 + 0.15 && z < r.z1 - 0.15) return r;
    }
    return null;
  };
  Museum.prototype.bereichAn = function (x, z) {
    var r = this.raumAn(x, z); if (r) return { id: r.id, name: (r.epoche ? 'Raum ' + r.nr + ': ' : '') + r.name, raum: r };
    if (z > 0.1) return { id: 'halle', name: 'Eingangshalle' };
    if (x > -3.05 && x < 3.05) return { id: 'flur', name: 'Flur' };
    return { id: 'tuer', name: '' };
  };

  /* Strahl gegen anklickbare Objekte, verdeckt durch Wände */
  Museum.prototype.treffer = function (o, d, maxAbstand) {
    var best = null, bt = maxAbstand || 9;
    for (var i = 0; i < this.pickbar.length; i++) {
      var p = this.pickbar[i], t = KM.strahlRechteck(o, d, p.c, p.n, p.r, p.up, p.hw, p.hh);
      if (t < bt) { bt = t; best = p; }
    }
    if (!best) return null;
    for (i = 0; i < this.verdecker.length; i++) {
      var v = this.verdecker[i], tv = KM.strahlBox(o, d, v.min, v.max);
      if (tv < bt - 0.05) return null;
    }
    return { objekt: best, abstand: bt };
  };

  /* Kreis (Spieler) gegen Kollisionsrechtecke verschieben */
  Museum.prototype.kollidiere = function (x, z, radius) {
    for (var iter = 0; iter < 3; iter++) {
      var bewegt = false;
      for (var i = 0; i < this.kollision.length; i++) {
        var r = this.kollision[i];
        var cx = Math.max(r.x0, Math.min(x, r.x1)), cz = Math.max(r.z0, Math.min(z, r.z1));
        var dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          if (d2 < 1e-10) { // Mittelpunkt im Rechteck: zur nächsten Kante schieben
            var l = x - r.x0, rr = r.x1 - x, o = z - r.z0, u = r.z1 - z, m = Math.min(l, rr, o, u);
            if (m === l) x = r.x0 - radius; else if (m === rr) x = r.x1 + radius; else if (m === o) z = r.z0 - radius; else z = r.z1 + radius;
          } else {
            var dd = Math.sqrt(d2), push = radius - dd;
            x += dx / dd * push; z += dz / dd * push;
          }
          bewegt = true;
        }
      }
      if (!bewegt) break;
    }
    // Sicherheitsgrenze: innerhalb des Gebäudes bleiben
    x = Math.max(-13.6, Math.min(13.6, x)); z = Math.max(-65.6, Math.min(15.6, z));
    return [x, z];
  };

  KM.Museum = Museum;
})();
