// Zeichnet Verpackungen: flache Seiten (Canvas) und 3D-Ansicht (WebGL), ohne fremde Bibliotheken.
const Pack = (() => {
  const SHAPES = {
    box: { name: "Quader", dims: { w: 100, h: 150, d: 60 }, labels: { w: "Breite", h: "Höhe", d: "Tiefe" } },
    cube: { name: "Würfel", dims: { w: 110 }, labels: { w: "Kante" } },
    tube: { name: "Röhre", dims: { w: 80, h: 180 }, labels: { w: "Dicke", h: "Höhe" } },
    prism: { name: "Dreieck", dims: { w: 100, h: 170 }, labels: { w: "Breite", h: "Höhe" } },
    pyramid: { name: "Pyramide", dims: { w: 130, h: 140 }, labels: { w: "Breite", h: "Höhe" } },
    bag: { name: "Tüte", dims: { w: 120, h: 160, d: 50 }, labels: { w: "Breite", h: "Höhe", d: "Füllung" } }
  };
  const FONTS = [
    ["Rund", '"Arial Rounded MT Bold",ui-rounded,sans-serif'], ["Fett", 'Impact,"Arial Black",sans-serif'],
    ["Edel", 'Didot,Georgia,serif'], ["Schnörkel", '"Snell Roundhand","Savoye LET",cursive'],
    ["Comic", '"Chalkboard SE","Comic Sans MS",cursive'], ["Filzstift", '"Marker Felt","Bradley Hand",cursive'],
    ["Modern", 'Futura,"Century Gothic",sans-serif'], ["Maschine", '"American Typewriter",Courier,monospace']
  ];

  const full = (n) => [[0, 0], [1, 0], [1, 1], [0, 1]];
  const tri = [[.5, 0], [1, 1], [0, 1]];
  const circle = Array.from({ length: 64 }, (_, i) => [.5 + .5 * Math.cos(i / 32 * Math.PI), .5 + .5 * Math.sin(i / 32 * Math.PI)]);

  // Alle Seiten einer Form: Größe, Umriss (0..1) und Eckpunkte im Raum
  function faces(shape, dm) {
    const W = dm.w / 2;
    const quad = (key, name, w, h, p) => ({ key, name, w, h, poly: full(), pos: p });
    if (shape === "box" || shape === "cube") {
      const w = W, h = shape === "cube" ? W : dm.h / 2, d = shape === "cube" ? W : dm.d / 2;
      return [
        quad("front", "Vorne", 2 * w, 2 * h, [[-w, h, d], [w, h, d], [w, -h, d], [-w, -h, d]]),
        quad("right", "Rechts", 2 * d, 2 * h, [[w, h, d], [w, h, -d], [w, -h, -d], [w, -h, d]]),
        quad("back", "Hinten", 2 * w, 2 * h, [[w, h, -d], [-w, h, -d], [-w, -h, -d], [w, -h, -d]]),
        quad("left", "Links", 2 * d, 2 * h, [[-w, h, -d], [-w, h, d], [-w, -h, d], [-w, -h, -d]]),
        quad("top", "Oben", 2 * w, 2 * d, [[-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d]]),
        quad("bottom", "Unten", 2 * w, 2 * d, [[-w, -h, d], [w, -h, d], [w, -h, -d], [-w, -h, -d]])
      ];
    }
    const h = dm.h / 2;
    if (shape === "bag") {
      // Kissenform: oben und unten flach verschweißt mit Zackenrand, in der Mitte bauchig
      const surf = (side) => (u, v) => {
        const t = Math.max(0, Math.min(1, (v - .1) / .8));
        const full = Math.pow(Math.max(0, Math.sin(Math.PI * t)), .55) * Math.pow(Math.max(0, Math.sin(Math.PI * u)), .6);
        const pinch = 1 - .07 * Math.sin(Math.PI * t);
        const zig = (v === 0 || v === 1) && Math.round(u * 32) % 2 ? (v === 0 ? -3 : 3) : 0;
        return [side * (u - .5) * dm.w * pinch, (.5 - v) * dm.h + zig, side * (.6 + dm.d / 2 * full)];
      };
      const bag = (key, name, side) => ({ key, name, w: dm.w, h: dm.h, poly: full(), surf: surf(side), side });
      return [bag("front", "Vorne", 1), bag("back", "Hinten", -1)];
    }
    if (shape === "tube") {
      const cap = (key, name, y, flip) => ({ key, name, w: dm.w, h: dm.w, poly: circle, pos: circle.map(([u, v]) => [(u - .5) * dm.w, y, (v - .5) * dm.w * flip]) });
      return [{ key: "side", name: "Rundherum", w: Math.PI * dm.w, h: dm.h, poly: full(), curve: { r: W, h } },
        cap("top", "Deckel", h, 1), cap("bottom", "Boden", -h, -1)];
    }
    if (shape === "prism") {
      const k = dm.w / Math.sqrt(3), A = [-W, k / 2], B = [W, k / 2], C = [0, -k];
      const side = (key, name, p, q) => quad(key, name, dm.w, dm.h, [[p[0], h, p[1]], [q[0], h, q[1]], [q[0], -h, q[1]], [p[0], -h, p[1]]]);
      const th = dm.w * Math.sqrt(3) / 2;
      return [side("front", "Vorne", A, B), side("right", "Rechts", B, C), side("left", "Links", C, A),
        { key: "top", name: "Oben", w: dm.w, h: th, poly: tri, pos: [[C[0], h, C[1]], [B[0], h, B[1]], [A[0], h, A[1]]] },
        { key: "bottom", name: "Unten", w: dm.w, h: th, poly: [[0, 0], [1, 0], [.5, 1]], pos: [[A[0], -h, A[1]], [B[0], -h, B[1]], [C[0], -h, C[1]]] }];
    }
    const slant = Math.hypot(dm.h, W);
    const side = (key, name, br, bl) => ({ key, name, w: dm.w, h: slant, poly: tri, pos: [[0, h, 0], [br[0], -h, br[1]], [bl[0], -h, bl[1]]] });
    return [side("front", "Vorne", [W, W], [-W, W]), side("right", "Rechts", [W, -W], [W, W]),
      side("back", "Hinten", [-W, -W], [W, -W]), side("left", "Links", [-W, W], [-W, -W]),
      quad("bottom", "Unten", dm.w, dm.w, [[-W, -h, W], [W, -h, W], [W, -h, -W], [-W, -h, -W]])];
  }

  /* ---------- Seite flach zeichnen ---------- */
  const METAL = { gold: ["#8a6414", "#f7dc78", "#b8891f", "#fff1b0", "#a87c19"], silber: ["#7d848c", "#f2f5f8", "#9aa2aa", "#ffffff", "#8b939b"] };
  function paint(ctx, color, x, y, w, h) {
    if (!METAL[color]) return color;
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    METAL[color].forEach((c, i) => g.addColorStop(i / 4, c));
    return g;
  }
  function path(ctx, kind, w, h) {
    ctx.beginPath();
    const x = w / 2, y = h / 2;
    if (kind === "circle") ctx.ellipse(0, 0, x, y, 0, 0, 7);
    else if (kind === "triangle") { ctx.moveTo(0, -y); ctx.lineTo(x, y); ctx.lineTo(-x, y); }
    else if (kind === "star" || kind === "burst") {
      const n = kind === "star" ? 10 : 28, inner = kind === "star" ? .46 : .78;
      for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI - Math.PI / 2, r = i % 2 ? inner : 1; ctx.lineTo(Math.cos(a) * x * r, Math.sin(a) * y * r); }
    } else if (kind === "heart") {
      ctx.moveTo(0, y); ctx.bezierCurveTo(-w * .9, -y * .3, -x * .6, -h * .8, 0, -y * .45);
      ctx.bezierCurveTo(x * .6, -h * .8, w * .9, -y * .3, 0, y);
    } else if (kind === "cloud") {
      for (const [cx, cy, r] of [[-.25, .08, .24], [0, -.12, .32], [.26, .06, .24], [0, .16, .26]]) { ctx.moveTo(cx * w + r * w, cy * h); ctx.ellipse(cx * w, cy * h, r * w, r * h, 0, 0, 7); }
    } else if (kind === "wave") {
      ctx.moveTo(-x, y); for (let i = 0; i <= 40; i++) ctx.lineTo(-x + w * i / 40, -y * .5 + Math.sin(i / 40 * Math.PI * 4) * y * .5); ctx.lineTo(x, y);
    } else { const r = Math.min(w, h) * .15; ctx.moveTo(-x + r, -y); ctx.arcTo(x, -y, x, y, r); ctx.arcTo(x, y, -x, y, r); ctx.arcTo(-x, y, -x, -y, r); ctx.arcTo(-x, -y, x, -y, r); }
    ctx.closePath();
  }
  function textLines(it) { return String(it.text || "").split("\n"); }
  function size(ctx, it) {
    if (it.type === "text") {
      ctx.font = `bold ${it.size}px ${(FONTS[it.font] || FONTS[0])[1]}`;
      const l = textLines(it);
      return [Math.max(10, ...l.map((t) => ctx.measureText(t).width)), l.length * it.size * 1.15];
    }
    if (it.type === "sticker") return [it.size * 1.15, it.size * 1.15];
    return [it.w, it.h];
  }
  function item(ctx, it) {
    if (it.type === "stroke") {
      ctx.strokeStyle = paint(ctx, it.color, -60, -60, 120, 120);
      ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = it.width; ctx.lineCap = ctx.lineJoin = "round";
      const p = it.pts || [];
      if (p.length === 2) { ctx.beginPath(); ctx.arc(p[0], p[1], it.width / 2, 0, 7); ctx.fill(); return; }
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.stroke(); return;
    }
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate((it.rot || 0) * Math.PI / 180);
    const [w, h] = size(ctx, it);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (it.type === "text") {
      ctx.font = `bold ${it.size}px ${(FONTS[it.font] || FONTS[0])[1]}`;
      textLines(it).forEach((t, i, a) => {
        const y = (i - (a.length - 1) / 2) * it.size * 1.15;
        if (it.outline) { ctx.strokeStyle = paint(ctx, it.outline, -w / 2, -h / 2, w, h); ctx.lineWidth = it.size * .2; ctx.lineJoin = "round"; ctx.strokeText(t, 0, y); }
        ctx.fillStyle = paint(ctx, it.color, -w / 2, -h / 2, w, h); ctx.fillText(t, 0, y);
      });
    } else if (it.type === "sticker") {
      ctx.font = `${it.size}px "Apple Color Emoji","Noto Color Emoji",sans-serif`; ctx.fillStyle = "#000"; ctx.fillText(it.char, 0, 0);
    } else if (it.type === "window") {
      path(ctx, it.kind, w, h); ctx.save(); ctx.clip();
      ctx.fillStyle = "#2b1c2e"; ctx.fillRect(-w / 2, -h / 2, w, h);
      for (let i = 0; i < 90; i++) { // Inhalt hinter der Folie
        const a = Math.sin(i * 91.7) * 43758.5, b = Math.sin(i * 47.3) * 24634.6;
        ctx.fillStyle = paint(ctx, it.color, -w / 2, -h / 2, w, h);
        ctx.beginPath(); ctx.arc((a - Math.floor(a) - .5) * w, (b - Math.floor(b) - .5) * h, Math.min(w, h) * .09, 0, 7); ctx.fill();
        ctx.strokeStyle = "#0004"; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.fillStyle = "#ffffff40"; ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, -h / 2); ctx.lineTo(-w / 2, h / 4); ctx.fill();
      ctx.restore(); path(ctx, it.kind, w, h); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
    } else {
      path(ctx, it.kind, w, h); ctx.fillStyle = paint(ctx, it.color, -w / 2, -h / 2, w, h); ctx.fill();
    }
    ctx.restore();
  }
  // Zeichnet eine Seite; Ursprung des ctx ist die Seitenmitte
  function drawFace(ctx, face, data) {
    const { w, h } = face;
    ctx.fillStyle = paint(ctx, data.bg, -w / 2, -h / 2, w, h); ctx.fillRect(-w / 2, -h / 2, w, h);
    if (data.pattern) {
      ctx.fillStyle = ctx.strokeStyle = data.patternColor || "#ffffff"; ctx.lineWidth = 8;
      const R = Math.ceil(Math.hypot(w, h) / 2 / 24) * 24;
      if (data.pattern === "dots") for (let y = -R; y <= R; y += 24) for (let x = -R; x <= R; x += 24) { ctx.beginPath(); ctx.arc(x + (y / 24 % 2 ? 12 : 0), y, 5, 0, 7); ctx.fill(); }
      if (data.pattern === "stripes") for (let x = -2 * R; x <= 2 * R; x += 24) { ctx.beginPath(); ctx.moveTo(x - R, R); ctx.lineTo(x + R, -R); ctx.stroke(); }
      if (data.pattern === "checks") for (let y = -R; y < R; y += 24) for (let x = -R; x < R; x += 24) if ((x + y) / 24 % 2 === 0) ctx.fillRect(x, y, 24, 24);
      if (data.pattern === "rays") for (let i = 0; i < 24; i += 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 1.5, i / 12 * Math.PI, (i + 1) / 12 * Math.PI); ctx.fill(); }
    }
    for (const it of data.items || []) item(ctx, it);
  }
  const blank = () => ({ bg: "#ff6fa5", pattern: "", patternColor: "#ffffff", items: [] });
  const dimsOf = (design) => ({ ...SHAPES[design.shape].dims, ...(design.dims?.[design.shape] || {}) });
  const faceData = (design, key) => design.faces?.[design.shape]?.[key] || blank();
  function texture(face, data) {
    const c = document.createElement("canvas"), s = Math.min(1024 / Math.max(face.w, face.h), 5);
    c.width = Math.max(2, Math.round(face.w * s)); c.height = Math.max(2, Math.round(face.h * s));
    const x = c.getContext("2d"); x.setTransform(c.width / face.w, 0, 0, c.height / face.h, c.width / 2, c.height / 2);
    drawFace(x, face, data); return c;
  }

  /* ---------- 3D ---------- */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  function mesh(face) {
    const out = [], push = (p, n, uv) => out.push(...p, ...n, ...uv);
    if (face.surf) {
      const NU = 32, NV = 40, f = face.surf;
      const at = (i, j) => {
        const u = i / NU, v = j / NV, e = .004;
        const a = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), b = sub(f(u, Math.min(.996, v + e)), f(u, Math.max(.004, v - e)));
        let n = norm(cross(b, a));
        if (n[2] * face.side < 0) n = n.map((x) => -x);
        push(f(u, v), n, [u, v]);
      };
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at(i + a, j + b);
    } else if (face.curve) {
      const { r, h } = face.curve, N = 64;
      for (let i = 0; i < N; i++) {
        const c = [i, i + 1].map((k) => { const t = (k / N - .5) * 2 * Math.PI; return { u: k / N, n: [Math.sin(t), 0, Math.cos(t)] }; });
        const v = (e, top) => push([e.n[0] * r, top ? h : -h, e.n[2] * r], e.n, [e.u, top ? 0 : 1]);
        v(c[0], 1); v(c[1], 1); v(c[1], 0); v(c[0], 1); v(c[1], 0); v(c[0], 0);
      }
    } else {
      const p = face.pos;
      let n = norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
      const mid = p.reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0]);
      if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) n = n.map((v) => -v);
      for (let i = 1; i < p.length - 1; i++) for (const k of [0, i, i + 1]) push(p[k], n, face.poly[k]);
    }
    return new Float32Array(out);
  }
  const VS = `attribute vec3 p,n;attribute vec2 t;uniform mat4 mvp;uniform mat3 rot;uniform float lift;varying vec3 vn;varying vec2 vt;
    void main(){vn=rot*n;vt=t;vec4 q=mvp*vec4(p,1.);q.y+=lift*q.w;gl_Position=q;}`;
  const FS = `precision mediump float;uniform sampler2D s;uniform float gloss,metal;varying vec3 vn;varying vec2 vt;
    void main(){vec3 n=normalize(vn),l=normalize(vec3(-.4,.7,.65));vec3 c=texture2D(s,vt).rgb;
    float d=.62+.45*max(dot(n,l),0.);float sp=pow(max(dot(n,normalize(l+vec3(0,0,1))),0.),28.)*gloss;
    float band=metal*(.22*sin((n.x*2.2+n.y*1.6+(vt.x+vt.y)*.8)*3.4));
    gl_FragColor=vec4(c*(d+band)+sp+metal*.5*sp*c,1.);}`;

  function viewer(canvas, opts = {}) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, preserveDrawingBuffer: !!opts.still });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const loc = (n) => gl.getUniformLocation(pr, n);
    const U = { mvp: loc("mvp"), rot: loc("rot"), gloss: loc("gloss"), metal: loc("metal"), lift: loc("lift") };
    const A = ["p", "n", "t"].map((n) => gl.getAttribLocation(pr, n));
    let parts = [], stand = [], radius = 100, half = 80, mat = "gloss";
    let yaw = -.55, pitch = .32, zoom = 1, born = 0, raf = 0, dragging = false, dead = false;

    function upload(face, image) {
      const data = mesh(face), buf = gl.createBuffer(), tex = gl.createTexture();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return { buf, tex, count: data.length / 8 };
    }
    const free = (list) => list.forEach((p) => { gl.deleteBuffer(p.buf); gl.deleteTexture(p.tex); });
    function set(design) {
      const dm = dimsOf(design), list = faces(design.shape, dm);
      free(parts); free(stand); stand = [];
      parts = list.map((f) => upload(f, texture(f, faceData(design, f.key))));
      mat = design.material || "gloss";
      const hy = (design.shape === "cube" ? dm.w : dm.h) / 2;
      const hx = design.shape === "box" ? Math.hypot(dm.w, dm.d) / 2 : design.shape === "tube" || design.shape === "bag" ? dm.w / 2 : design.shape === "prism" ? dm.w / Math.sqrt(3) : dm.w * .71;
      half = hy; radius = Math.hypot(hx, hy);
      if (opts.pedestal) {
        const r = hx * 1.25, h = Math.max(18, radius * .2), y = -hy - h / 2;
        const solid = (c1, c2) => { const c = document.createElement("canvas"); c.width = 64; c.height = 64; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; };
        const side = { curve: { r, h: h / 2 }, poly: full() };
        const move = (f, img) => { const d = mesh(f); for (let i = 1; i < d.length; i += 8) d[i] += y; const p = upload(f, img); gl.bindBuffer(gl.ARRAY_BUFFER, p.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return p; };
        const top = { poly: circle, pos: circle.map(([u, v]) => [(u - .5) * 2 * r, h / 2 - .5, (v - .5) * 2 * r]) };
        // Deckel liegt knapp unter der Verpackung
        const tp = upload(top, solid("#fff0b8", "#d6a62c"));
        const d = mesh(top); for (let i = 0; i < d.length; i += 8) { d[i + 1] = -hy - .5; d[i + 3] = 0; d[i + 4] = 1; d[i + 5] = 0; }
        gl.bindBuffer(gl.ARRAY_BUFFER, tp.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        stand = [move(side, solid("#f2cd5c", "#6d4c0c")), tp];
        radius = Math.hypot(Math.max(hx, r), hy + h);
      }
      born = performance.now(); draw();
    }
    function frame(now) {
      const ratio = opts.still ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round((canvas.clientWidth || canvas.width) * ratio), ch = Math.round((canvas.clientHeight || canvas.height) * ratio);
      if (!opts.still && (canvas.width !== cw || canvas.height !== ch)) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      const aspect = canvas.width / canvas.height, fov = .6;
      const fit = radius / Math.sin(fov / 2) / Math.min(1, aspect);
      const dist = fit * (opts.pedestal ? 1.28 : 1.02) / zoom;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
      const R = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]; // spaltenweise
      const f = 1 / Math.tan(fov / 2), near = 5, far = dist + 2000, a = (far + near) / (near - far), b = 2 * far * near / (near - far);
      const mvp = [];
      for (let c = 0; c < 4; c++) {
        const m = c < 3 ? [R[c * 3], R[c * 3 + 1], R[c * 3 + 2], 0] : [0, 0, -dist, 1];
        mvp.push(m[0] * f / aspect, m[1] * f, m[2] * a + m[3] * b, -m[2]);
      }
      const t = opts.pedestal ? Math.min(1, (now - born) / 2200) : 1;
      gl.uniformMatrix4fv(U.mvp, false, mvp); gl.uniformMatrix3fv(U.rot, false, R);
      gl.uniform1f(U.lift, opts.pedestal ? -1.9 * Math.pow(1 - t, 3) - .04 : 0);
      const drawList = (list, gloss, metal) => {
        gl.uniform1f(U.gloss, gloss); gl.uniform1f(U.metal, metal);
        for (const p of list) {
          gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
          [[A[0], 3, 0], [A[1], 3, 12], [A[2], 2, 24]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 32, o); });
          gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.drawArrays(gl.TRIANGLES, 0, p.count);
        }
      };
      drawList(parts, mat === "matt" ? 0 : mat === "metal" ? .55 : .32, mat === "metal" ? 1 : 0);
      drawList(stand, .4, 1);
    }
    function draw() { if (!raf && !dead && !opts.spin) raf = requestAnimationFrame((n) => { raf = 0; frame(n); }); }
    if (opts.spin) { let last = 0; const loop = (n) => { if (dead) return; if (!dragging && last) yaw += (n - last) * .00045; last = n; frame(n); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); }

    const pts = new Map(); let pinch = 0;
    canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); dragging = true; pinch = 0; };
    canvas.onpointermove = (e) => {
      const old = pts.get(e.pointerId); if (!old) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [p, q] = [...pts.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) zoom = Math.max(.6, Math.min(2, zoom * d / pinch)); pinch = d; }
      else { yaw += (e.clientX - old[0]) * .01; pitch = Math.max(-1.45, Math.min(1.45, pitch + (e.clientY - old[1]) * .01)); }
      draw();
    };
    canvas.onpointerup = canvas.onpointercancel = (e) => { pts.delete(e.pointerId); dragging = pts.size > 0; };
    return {
      set, draw,
      look(y, p) { yaw = y; pitch = p; draw(); },
      snapshot(design) { set(design); frame(performance.now()); return canvas.toDataURL("image/png"); },
      destroy() { dead = true; cancelAnimationFrame(raf); free(parts); free(stand); gl.getExtension("WEBGL_lose_context")?.loseContext(); }
    };
  }
  return { SHAPES, FONTS, faces, drawFace, size, path, dimsOf, faceData, blank, viewer };
})();
