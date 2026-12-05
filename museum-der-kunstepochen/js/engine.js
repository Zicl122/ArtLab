/* Museum der Kunstepochen – engine.js
   Schlanker WebGL-Renderer (WebGL 2 oder 1): Geometrie, Texturen, Licht je Raumzone, Kamera, Strahltests.
   Keine externen Bibliotheken – funktioniert offline und lokal (file://). */
(function () {
  'use strict';
  var KM = window.KM = window.KM || {};

  // ------------------------------------------------------------------ Mathematik
  var V = {
    sub: function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
    mul: function (a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
    dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross: function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; },
    len: function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
    norm: function (a) { var l = V.len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };
  KM.V = V;

  function perspektive(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }
  function lookAt(eye, ziel, up) {
    var f = V.norm(V.sub(ziel, eye)), s = V.norm(V.cross(f, up)), u = V.cross(s, f);
    return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0,
      -V.dot(s, eye), -V.dot(u, eye), V.dot(f, eye), 1]);
  }
  function mat4mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function frustumEbenen(m) {
    var p = [], i, row = function (r) { return [m[r], m[4 + r], m[8 + r], m[12 + r]]; };
    var r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
    var e = [[r3[0] + r0[0], r3[1] + r0[1], r3[2] + r0[2], r3[3] + r0[3]], [r3[0] - r0[0], r3[1] - r0[1], r3[2] - r0[2], r3[3] - r0[3]],
      [r3[0] + r1[0], r3[1] + r1[1], r3[2] + r1[2], r3[3] + r1[3]], [r3[0] - r1[0], r3[1] - r1[1], r3[2] - r1[2], r3[3] - r1[3]],
      [r3[0] + r2[0], r3[1] + r2[1], r3[2] + r2[2], r3[3] + r2[3]], [r3[0] - r2[0], r3[1] - r2[1], r3[2] - r2[2], r3[3] - r2[3]]];
    for (i = 0; i < 6; i++) { var l = Math.hypot(e[i][0], e[i][1], e[i][2]) || 1; p.push([e[i][0] / l, e[i][1] / l, e[i][2] / l, e[i][3] / l]); }
    return p;
  }
  function boxImFrustum(ebenen, min, max) {
    for (var i = 0; i < 6; i++) {
      var e = ebenen[i];
      var x = e[0] >= 0 ? max[0] : min[0], y = e[1] >= 0 ? max[1] : min[1], z = e[2] >= 0 ? max[2] : min[2];
      if (e[0] * x + e[1] * y + e[2] * z + e[3] < 0) return false;
    }
    return true;
  }

  // ------------------------------------------------------------------ Geometrie-Baukasten
  function Bauer() { this.d = []; }
  /* Viereck aus Eckpunkten a,b,c,d (Reihenfolge um das Viereck), Normale n, UV-Koordinaten (4 Paare). */
  Bauer.prototype.quad = function (a, b, c, d, n, uv) {
    uv = uv || [0, 0, 1, 0, 1, 1, 0, 1];
    var cr = V.cross(V.sub(b, a), V.sub(c, a));
    var pts = [a, b, c, d], uvs = [[uv[0], uv[1]], [uv[2], uv[3]], [uv[4], uv[5]], [uv[6], uv[7]]];
    if (V.dot(cr, n) < 0) { pts = [a, d, c, b]; uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]; }
    var idx = [0, 1, 2, 0, 2, 3];
    for (var i = 0; i < 6; i++) {
      var p = pts[idx[i]], t = uvs[idx[i]];
      this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], t[0], t[1]);
    }
    return this;
  };
  /* Achsenparalleler Quader. uvMass: Weltmaßstab für Kachel-UVs (0 = 0..1 je Fläche). seiten: Maske 'xXyYzZ' */
  Bauer.prototype.box = function (min, max, uvMass, seiten) {
    seiten = seiten || 'xXyYzZ';
    var x0 = min[0], y0 = min[1], z0 = min[2], x1 = max[0], y1 = max[1], z1 = max[2], s = uvMass || 0;
    function uvq(w, h) { return s ? [0, 0, w / s, 0, w / s, h / s, 0, h / s] : null; }
    if (seiten.indexOf('X') >= 0) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uvq(z1 - z0, y1 - y0));
    if (seiten.indexOf('x') >= 0) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uvq(z1 - z0, y1 - y0));
    if (seiten.indexOf('Y') >= 0) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], uvq(x1 - x0, z1 - z0));
    if (seiten.indexOf('y') >= 0) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], uvq(x1 - x0, z1 - z0));
    if (seiten.indexOf('Z') >= 0) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uvq(x1 - x0, y1 - y0));
    if (seiten.indexOf('z') >= 0) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uvq(x1 - x0, y1 - y0));
    return this;
  };
  /* Senkrechter Zylinder (Säule) mit n Segmenten */
  Bauer.prototype.zylinder = function (cx, cz, r, y0, y1, n) {
    n = n || 16;
    for (var i = 0; i < n; i++) {
      var a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
      var p0 = [cx + Math.cos(a0) * r, cz + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cz + Math.sin(a1) * r];
      this.quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [Math.cos(am), 0, Math.sin(am)],
        [i / n, 0, (i + 1) / n, 0, (i + 1) / n, 1, i / n, 1]);
    }
    return this;
  };
  Bauer.prototype.leer = function () { return this.d.length === 0; };
  KM.Bauer = Bauer;

  // ------------------------------------------------------------------ Shader
  var VS = [
    'attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;',
    'uniform mat4 uVP; uniform vec4 uUvT;',
    'varying vec3 vPos; varying vec3 vNor; varying vec2 vUv;',
    'void main(){ vPos=aPos; vNor=aNor; vUv=aUv*uUvT.xy+uUvT.zw; gl_Position=uVP*vec4(aPos,1.0); }'
  ].join('\n');
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'uniform sampler2D uTex; uniform float uHatTex; uniform vec3 uFarbe; uniform float uEmissiv; uniform float uGlanz;',
    'uniform float uWandAO; uniform float uMinLicht; uniform float uDeckenH;',
    'uniform vec3 uAmb; uniform vec3 uHimmel; uniform vec3 uBoden; uniform vec3 uCam; uniform float uBelichtung;',
    'uniform vec3 uLPos[8]; uniform vec3 uLCol[8]; uniform vec4 uLDir[8]; uniform vec2 uLKegel[8]; uniform float uLRange[8]; uniform int uLN;',
    'varying vec3 vPos; varying vec3 vNor; varying vec2 vUv;',
    'void main(){',
    '  vec3 base=uFarbe; if(uHatTex>0.5){ base*=texture2D(uTex,vUv).rgb; }',
    '  base=pow(base,vec3(2.2));',
    '  vec3 N=normalize(vNor); vec3 Vv=normalize(uCam-vPos);',
    '  vec3 licht=uAmb+mix(uBoden,uHimmel,N.y*0.5+0.5); vec3 spec=vec3(0.0);',
    '  for(int i=0;i<8;i++){ if(i>=uLN) break;',
    '    vec3 L=uLPos[i]-vPos; float d=length(L); L/=max(d,0.0001);',
    '    float att=clamp(1.0-d/uLRange[i],0.0,1.0); att*=att;',
    '    float sp=1.0; if(uLDir[i].w>0.5){ sp=smoothstep(uLKegel[i].y,uLKegel[i].x,dot(-L,uLDir[i].xyz)); }',
    '    float ndl=max(dot(N,L),0.0); vec3 c=uLCol[i]*att*sp; licht+=c*ndl;',
    '    vec3 H=normalize(L+Vv); spec+=c*pow(max(dot(N,H),0.0),40.0)*uGlanz*ndl; }',
    '  float ao=1.0; if(uWandAO>0.5){ ao=mix(0.70,1.0,smoothstep(0.0,1.0,vPos.y))*mix(1.0,0.84,smoothstep(uDeckenH-1.4,uDeckenH,vPos.y)); }',
    '  licht=max(licht,vec3(uMinLicht));',
    '  vec3 c=(base*licht*ao+spec)*uBelichtung;',
    '  c=(c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);',
    '  c=mix(c,base,uEmissiv);',
    '  gl_FragColor=vec4(pow(clamp(c,0.0,1.0),vec3(1.0/2.2)),1.0);',
    '}'
  ].join('\n');

  // ------------------------------------------------------------------ Engine
  function Engine(canvas) {
    this.canvas = canvas;
    var opt = { antialias: true, alpha: false, depth: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    var gl = canvas.getContext('webgl2', opt);
    this.webgl2 = !!gl;
    if (!gl) gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt);
    if (!gl) throw new Error('WebGL wird von diesem Browser oder Gerät nicht unterstützt.');
    this.gl = gl;
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    this.anisoMax = this.aniso ? Math.min(8, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.prog = this._programm(VS, FS);
    var p = this.prog, u = {};
    ['uVP', 'uUvT', 'uTex', 'uHatTex', 'uFarbe', 'uEmissiv', 'uGlanz', 'uWandAO', 'uMinLicht', 'uDeckenH', 'uAmb', 'uHimmel', 'uBoden',
      'uCam', 'uBelichtung', 'uLPos', 'uLCol', 'uLDir', 'uLKegel', 'uLRange', 'uLN'].forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
    this.u = u;
    this.a = { pos: gl.getAttribLocation(p, 'aPos'), nor: gl.getAttribLocation(p, 'aNor'), uv: gl.getAttribLocation(p, 'aUv') };
    this.zonen = [];
    this.kamera = { pos: [0, 1.65, 8], yaw: 0, pitch: 0, fov: 70 * Math.PI / 180 };
    this.belichtung = 1.0;
    this.pixelFaktor = 1;
    this.weiss = this.texturAusFarbe([255, 255, 255]);
    this.statistik = { draws: 0, tris: 0 };
    this.verloren = false;
    var self = this;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.verloren = true; }, false);
  }

  Engine.prototype._programm = function (vs, fs) {
    var gl = this.gl;
    function sh(t, src) {
      var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader: ' + gl.getShaderInfoLog(s));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Programm: ' + gl.getProgramInfoLog(p));
    return p;
  };

  /* Zone = Raumabschnitt mit eigener Lichtliste und Begrenzungsbox (für Sichtbarkeitstest). */
  Engine.prototype.zone = function (id, min, max, licht) {
    var z = { id: id, min: min, max: max, netze: [], licht: licht || [], amb: [0.05, 0.05, 0.05], himmel: [0.10, 0.10, 0.10], boden: [0.04, 0.035, 0.03], deckenH: 5.5, sichtbar: true };
    this.zonen.push(z);
    return z;
  };

  /* Netz aus Bauer erzeugen und Zone hinzufügen. mat: {farbe, tex, emissiv, glanz, wandAO, minLicht, uvT} */
  Engine.prototype.netz = function (zone, bauer, mat) {
    if (bauer.leer()) return null;
    var gl = this.gl, arr = new Float32Array(bauer.d);
    var vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    var n = { vbo: vbo, anzahl: arr.length / 8, mat: mat, aktiv: true };
    zone.netze.push(n);
    return n;
  };
  Engine.prototype.netzEntfernen = function (zone, n) {
    if (!n) return;
    var i = zone.netze.indexOf(n);
    if (i >= 0) zone.netze.splice(i, 1);
    this.gl.deleteBuffer(n.vbo);
  };

  // ------------------------------------------------------------------ Texturen
  function istPot(v) { return (v & (v - 1)) === 0; }
  function naechstePot(v) { var p = 1; while (p < v) p *= 2; return p; }

  Engine.prototype.texturAusFarbe = function (rgb) {
    var gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([rgb[0], rgb[1], rgb[2], 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };

  /* Textur aus Bild/Canvas. opt.wiederholen: Kachelung; opt.maxGroesse: maximale Kantenlänge (Speicher sparen). */
  /* Mit engine.spaeter = true wird nur eine leere Textur angelegt und das Hochladen in eine Warteschlange gestellt
     (abarbeiten() erledigt sie Bild für Bild). So ist das Museum sofort bereit; opt.sofort erzwingt das direkte Hochladen. */
  Engine.prototype.textur = function (quelle, opt) {
    opt = opt || {};
    var gl = this.gl;
    if (this.spaeter && !opt.sofort) {
      var tt = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tt);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([236, 231, 220, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      tt.breite = 1; tt.hoehe = 1; tt.bytes = 4;
      (this.warteschlange || (this.warteschlange = [])).push({ t: tt, quelle: quelle, opt: opt });
      return tt;
    }
    return this._hochladen(gl.createTexture(), typeof quelle === 'function' ? quelle() : quelle, opt);
  };
  Engine.prototype.leereTextur = function (rgb) {
    var gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([rgb[0], rgb[1], rgb[2], 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    t.breite = 1; t.hoehe = 1; t.bytes = 4;
    return t;
  };
  Engine.prototype.abarbeiten = function (budgetMs) {
    var q = this.warteschlange, t0 = performance.now();
    while (q && q.length && performance.now() - t0 < budgetMs) {
      var j = q.shift();
      try { this._hochladen(j.t, typeof j.quelle === 'function' ? j.quelle() : j.quelle, j.opt); } catch (err) { console.warn('Textur', err); }
    }
    return q ? q.length : 0;
  };
  Engine.prototype._hochladen = function (t, quelle, opt) {
    var gl = this.gl, w = quelle.naturalWidth || quelle.width, h = quelle.naturalHeight || quelle.height;
    var max = Math.min(opt.maxGroesse || 2048, this.maxTex);
    var zielW = w, zielH = h, s = Math.min(1, max / Math.max(w, h));
    zielW = Math.max(1, Math.round(w * s)); zielH = Math.max(1, Math.round(h * s));
    if (!this.webgl2 && (!istPot(zielW) || !istPot(zielH))) {
      zielW = Math.min(max, naechstePot(zielW)); zielH = Math.min(max, naechstePot(zielH));
    }
    var src = quelle;
    if (zielW !== w || zielH !== h) {
      var c = document.createElement('canvas'); c.width = zielW; c.height = zielH;
      var cx = c.getContext('2d'); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
      cx.drawImage(quelle, 0, 0, zielW, zielH);
      src = c;
    }
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    var wrap = opt.wiederholen ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, this.anisoMax);
    t.breite = zielW; t.hoehe = zielH; t.bytes = zielW * zielH * 4 * 1.33;
    return t;
  };
  Engine.prototype.texturLoeschen = function (t) {
    if (!t || t === this.weiss) return;
    if (this.warteschlange) this.warteschlange = this.warteschlange.filter(function (j) { return j.t !== t; });
    this.gl.deleteTexture(t);
  };

  // ------------------------------------------------------------------ Kamera & Rendern
  Engine.prototype.groesse = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2) * this.pixelFaktor;
    var w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  };
  Engine.prototype.blickrichtung = function () {
    var k = this.kamera, cp = Math.cos(k.pitch);
    return [-Math.sin(k.yaw) * cp, Math.sin(k.pitch), -Math.cos(k.yaw) * cp];
  };
  Engine.prototype.matrizen = function () {
    var k = this.kamera, asp = this.canvas.width / this.canvas.height;
    var fov = asp < 1 ? Math.min(1.45, 2 * Math.atan(Math.tan(k.fov / 2) / asp * 0.8)) : k.fov; // Hochformat: weiter
    var P = perspektive(fov, asp, 0.05, 150);
    var Vm = lookAt(k.pos, V.add(k.pos, this.blickrichtung()), [0, 1, 0]);
    this.P = P; this.Vm = Vm; this.VP = mat4mul(P, Vm); this.fovAktuell = fov;
    return this.VP;
  };

  Engine.prototype.rendern = function () {
    if (this.verloren) return;
    var gl = this.gl, u = this.u, a = this.a;
    this.groesse();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.93, 0.91, 0.87, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.useProgram(this.prog);
    var VP = this.matrizen(), ebenen = frustumEbenen(VP);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform3fv(u.uCam, this.kamera.pos);
    gl.uniform1f(u.uBelichtung, this.belichtung);
    gl.uniform1i(u.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.enableVertexAttribArray(a.pos); gl.enableVertexAttribArray(a.nor); gl.enableVertexAttribArray(a.uv);
    var lp = new Float32Array(24), lc = new Float32Array(24), ld = new Float32Array(32), lk = new Float32Array(16), lr = new Float32Array(8);
    var draws = 0, tris = 0, letzteTex = null;
    for (var zi = 0; zi < this.zonen.length; zi++) {
      var z = this.zonen[zi];
      z.sichtbar = boxImFrustum(ebenen, z.min, z.max);
      if (!z.sichtbar) continue;
      var n = Math.min(8, z.licht.length);
      lp.fill(0); lc.fill(0); ld.fill(0); lk.fill(0); lr.fill(1);
      for (var i = 0; i < n; i++) {
        var L = z.licht[i];
        lp.set(L.pos, i * 3); lc.set(L.farbe, i * 3); lr[i] = L.reichweite;
        if (L.richtung) { ld.set([L.richtung[0], L.richtung[1], L.richtung[2], 1], i * 4); lk[i * 2] = L.kegelInnen; lk[i * 2 + 1] = L.kegelAussen; }
      }
      gl.uniform3fv(u.uLPos, lp); gl.uniform3fv(u.uLCol, lc); gl.uniform4fv(u.uLDir, ld); gl.uniform2fv(u.uLKegel, lk);
      gl.uniform1fv(u.uLRange, lr); gl.uniform1i(u.uLN, n);
      gl.uniform3fv(u.uAmb, z.amb); gl.uniform3fv(u.uHimmel, z.himmel); gl.uniform3fv(u.uBoden, z.boden);
      gl.uniform1f(u.uDeckenH, z.deckenH);
      for (var ni = 0; ni < z.netze.length; ni++) {
        var nz = z.netze[ni]; if (!nz.aktiv) continue;
        var m = nz.mat;
        gl.uniform3fv(u.uFarbe, m.farbe || [1, 1, 1]);
        gl.uniform1f(u.uEmissiv, m.emissiv || 0);
        gl.uniform1f(u.uGlanz, m.glanz || 0);
        gl.uniform1f(u.uWandAO, m.wandAO ? 1 : 0);
        gl.uniform1f(u.uMinLicht, m.minLicht || 0);
        gl.uniform4fv(u.uUvT, m.uvT || [1, 1, 0, 0]);
        var tex = m.tex || null;
        gl.uniform1f(u.uHatTex, tex ? 1 : 0);
        var t = tex || this.weiss;
        if (t !== letzteTex) { gl.bindTexture(gl.TEXTURE_2D, t); letzteTex = t; }
        gl.bindBuffer(gl.ARRAY_BUFFER, nz.vbo);
        gl.vertexAttribPointer(a.pos, 3, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(a.nor, 3, gl.FLOAT, false, 32, 12);
        gl.vertexAttribPointer(a.uv, 2, gl.FLOAT, false, 32, 24);
        gl.drawArrays(gl.TRIANGLES, 0, nz.anzahl);
        draws++; tris += nz.anzahl / 3;
      }
    }
    this.statistik.draws = draws; this.statistik.tris = tris;
  };

  /* Strahl durch Bildschirmpunkt (Pixel relativ zum Canvas, CSS-Pixel) */
  Engine.prototype.strahl = function (sx, sy) {
    var k = this.kamera, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    var nx = (sx / w) * 2 - 1, ny = 1 - (sy / h) * 2;
    var asp = w / h, t = Math.tan((this.fovAktuell || k.fov) / 2);
    var f = this.blickrichtung(), r = V.norm(V.cross(f, [0, 1, 0])), up = V.cross(r, f);
    var d = V.norm(V.add(f, V.add(V.mul(r, nx * t * asp), V.mul(up, ny * t))));
    return { o: k.pos.slice(), d: d };
  };

  /* Schnitt Strahl – achsenparallele Box; gibt Abstand oder Infinity zurück */
  KM.strahlBox = function (o, d, min, max) {
    var tmin = -Infinity, tmax = Infinity;
    for (var i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < min[i] || o[i] > max[i]) return Infinity; }
      else {
        var t1 = (min[i] - o[i]) / d[i], t2 = (max[i] - o[i]) / d[i];
        if (t1 > t2) { var tt = t1; t1 = t2; t2 = tt; }
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        if (tmin > tmax) return Infinity;
      }
    }
    if (tmax < 0) return Infinity;
    return tmin >= 0 ? tmin : Infinity;
  };
  /* Schnitt Strahl – Rechteck (Mitte c, Normale n, Achsen r,u, halbe Breite hw, halbe Höhe hh) */
  KM.strahlRechteck = function (o, d, c, n, r, up, hw, hh) {
    var den = V.dot(d, n);
    if (den > -1e-6) return Infinity; // nur Vorderseite
    var t = V.dot(V.sub(c, o), n) / den;
    if (t < 0) return Infinity;
    var p = V.add(o, V.mul(d, t)), q = V.sub(p, c);
    if (Math.abs(V.dot(q, r)) > hw || Math.abs(V.dot(q, up)) > hh) return Infinity;
    return t;
  };

  KM.Engine = Engine;
})();
