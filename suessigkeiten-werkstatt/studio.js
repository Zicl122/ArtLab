// Karte 4: das 3D-Studio
const Studio = (() => {
  const { h, S, api, load, save, toast, overlay } = App;
  const COLORS = ["#ffffff", "#1d1420", "#e5242a", "#ff7a1a", "#ffd21f", "#8ed12f", "#128a4a", "#18c3c3", "#2673e8", "#2a2d7c", "#8e44c9", "#ff6fa5", "#ffd6e5", "#6b3a1f", "#f3e2c3", "gold", "silber"];
  const STICKERS = "⭐ ✨ 💥 ⚡ 🔥 ❄️ 🌈 ☁️ 🍓 🍒 🍋 🍊 🍎 🍉 🍇 🍌 🥝 🍫 🍬 🍭 🍪 🍩 🧁 🍯 🌿 🥜 🥛 👑 💎 🚀 🪐 🌙 ☀️ 🌊 🌸 🦄 🐉 🐻 🐸 🐱 🐵 🦊 👾 🤖 👻 😎 🤩 😜 👀 👅 ❤️ 🎉 🎈 🏆".split(" ");
  const SHAPE_KINDS = [["rect", "▬"], ["circle", "●"], ["triangle", "▲"], ["star", "★"], ["burst", "✹"], ["heart", "♥"], ["cloud", "☁"], ["wave", "〰"]];
  const fresh = () => ({ shape: "box", dims: {}, faces: {}, material: "gloss", title: "", slogan: "" });

  let D = load("design", null) || fresh();
  let meta = load("designMeta", { code: "", sent: false, dirty: false });
  let tool = "move", face = "front", sel = -1, color = "#ffd21f", width = 6, panel = "";
  let history = [], future = [], snapshot = JSON.stringify(D);
  let view = null, canvas = null, root = null, texTimer = 0, syncTimer = 0;

  const faceList = () => Pack.faces(D.shape, Pack.dimsOf(D));
  const curFace = () => faceList().find((f) => f.key === face) || faceList()[0];
  function data() {
    const shape = (D.faces[D.shape] ||= {});
    return (shape[curFace().key] ||= Pack.blank());
  }
  const selected = () => (sel >= 0 ? data().items[sel] : null);

  // Änderung festhalten (für Rückgängig, Speichern, Vorschau)
  function commit() {
    const now = JSON.stringify(D);
    if (now !== snapshot) {
      history.push(snapshot); if (history.length > 40) history.shift();
      future = []; snapshot = now; persist();
    }
    updateButtons();
  }
  function persist() {
    meta.dirty = true;
    if (!save("design", D)) toast("Speicher voll: Bitte in die Galerie speichern.");
    save("designMeta", meta);
    clearTimeout(syncTimer);
    if (meta.sent) syncTimer = setTimeout(() => send(true), 20000);
  }
  function step(from, to) {
    if (!from.length) return;
    to.push(snapshot); snapshot = from.pop(); D = JSON.parse(snapshot); sel = -1; persist(); build();
  }

  function preview() { clearTimeout(texTimer); texTimer = setTimeout(() => view?.set(D), 120); }

  /* ---------- Zeichenfläche ---------- */
  let scale = 1, pad = 14;
  function paintEditor() {
    if (!canvas) return;
    const f = curFace(), ratio = Math.min(window.devicePixelRatio || 1, 2);
    const maxW = Math.max(240, canvas.parentElement.clientWidth - 16), maxH = Math.min(520, Math.max(300, innerHeight * .48));
    scale = Math.min((maxW - 2 * pad) / f.w, (maxH - 2 * pad) / f.h);
    const cw = f.w * scale + 2 * pad, ch = f.h * scale + 2 * pad;
    canvas.width = cw * ratio; canvas.height = ch * ratio; canvas.style.width = cw + "px"; canvas.style.height = ch + "px";
    const x = canvas.getContext("2d");
    x.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * cw / 2, ratio * ch / 2);
    Pack.drawFace(x, f, data());
    // Bereich außerhalb der Seite abdecken
    const outline = () => { x.beginPath(); f.poly.forEach(([u, v]) => x.lineTo((u - .5) * f.w, (v - .5) * f.h)); x.closePath(); };
    x.save(); outline(); x.rect(-cw, -ch, 2 * cw, 2 * ch); x.fillStyle = "#f4ecf1e0"; x.fill("evenodd"); x.restore();
    outline(); x.strokeStyle = "#3b1f3f"; x.lineWidth = 1.5 / scale; x.stroke();
    if (f.surf) { // Nähte der Tüte anzeigen
      x.setLineDash([5 / scale, 5 / scale]); x.strokeStyle = "#0006";
      for (const y of [-.4 * f.h, .4 * f.h]) { x.beginPath(); x.moveTo(-f.w / 2, y); x.lineTo(f.w / 2, y); x.stroke(); }
      x.setLineDash([]);
    }
    const it = selected();
    if (it) {
      const [w, hh] = Pack.size(x, it);
      x.save(); x.translate(it.x, it.y); x.rotate(it.rot * Math.PI / 180);
      x.setLineDash([6 / scale, 4 / scale]); x.lineWidth = 2 / scale; x.strokeStyle = "#fff"; x.strokeRect(-w / 2, -hh / 2, w, hh);
      x.lineDashOffset = 5 / scale; x.strokeStyle = "#1d1420"; x.strokeRect(-w / 2, -hh / 2, w, hh); x.setLineDash([]);
      x.beginPath(); x.arc(w / 2, hh / 2, 13 / scale, 0, 7); x.fillStyle = "#e5347a"; x.fill();
      x.fillStyle = "#fff"; x.font = `bold ${16 / scale}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("⤡", w / 2, hh / 2);
      x.restore();
    }
  }
  const point = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - r.width / 2) / scale, (e.clientY - r.top - r.height / 2) / scale]; };
  const local = (it, [px, py]) => { const a = -it.rot * Math.PI / 180, dx = px - it.x, dy = py - it.y; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
  function hit(p) {
    const x = canvas.getContext("2d"), items = data().items;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.type === "stroke") continue;
      const [w, hh] = Pack.size(x, it), [lx, ly] = local(it, p);
      if (Math.abs(lx) <= w / 2 + 6 && Math.abs(ly) <= hh / 2 + 6) return i;
    }
    return -1;
  }
  function erase([px, py]) {
    const items = data().items, before = items.length;
    data().items = items.filter((it) => {
      if (it.type !== "stroke") return true;
      const p = it.pts, reach = it.width / 2 + 7;
      for (let i = 0; i < p.length; i += 2) {
        const ax = p[i], ay = p[i + 1], bx = p[i + 2] ?? ax, by = p[i + 3] ?? ay, l = (bx - ax) ** 2 + (by - ay) ** 2;
        const t = l ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l)) : 0;
        if (Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay)) < reach) return false;
      }
      return true;
    });
    return before !== data().items.length;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function resize(it, start, k) {
    if (it.type === "text" || it.type === "sticker") it.size = Math.round(clamp(start.size * k, 6, 220));
    else { it.w = Math.round(clamp(start.w * k, 6, 600)); it.h = Math.round(clamp(start.h * k, 6, 600)); }
  }
  function bindCanvas() {
    const pts = new Map(); let g = null;
    canvas.onpointerdown = (e) => {
      e.preventDefault(); canvas.setPointerCapture(e.pointerId);
      const p = point(e); pts.set(e.pointerId, p);
      if (pts.size === 2) {
        if (g?.mode === "draw") { data().items.pop(); g = null; }
        const it = selected(); if (!it) return;
        const [a, b] = [...pts.values()];
        g = { mode: "pinch", start: { ...it }, d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
        return;
      }
      if (pts.size > 2) return;
      if (tool === "draw") {
        const s = { type: "stroke", color, width, pts: [Math.round(p[0]), Math.round(p[1])] };
        data().items.push(s); g = { mode: "draw", s }; sel = -1;
      } else if (tool === "erase") { g = { mode: "erase" }; erase(p); }
      else {
        const it = selected();
        if (it) {
          const [w, hh] = Pack.size(canvas.getContext("2d"), it), [lx, ly] = local(it, p);
          if (Math.hypot(lx - w / 2, ly - hh / 2) < 24 / scale) {
            g = { mode: "handle", start: { ...it }, d: Math.hypot(p[0] - it.x, p[1] - it.y), a: Math.atan2(p[1] - it.y, p[0] - it.x) };
            return;
          }
        }
        sel = hit(p);
        g = sel >= 0 ? { mode: "move", from: p, start: { ...selected() } } : null;
        showPanel();
      }
      paintEditor();
    };
    canvas.onpointermove = (e) => {
      if (!pts.has(e.pointerId)) return;
      const p = point(e); pts.set(e.pointerId, p);
      if (!g) return;
      const it = selected();
      if (g.mode === "draw") {
        const a = g.s.pts;
        if (Math.hypot(p[0] - a[a.length - 2], p[1] - a[a.length - 1]) > 2 / Math.max(1, scale / 2)) a.push(Math.round(p[0]), Math.round(p[1]));
      } else if (g.mode === "erase") erase(p);
      else if (g.mode === "move" && it) { it.x = Math.round(g.start.x + p[0] - g.from[0]); it.y = Math.round(g.start.y + p[1] - g.from[1]); }
      else if (it) {
        let d, a;
        if (g.mode === "pinch") { if (pts.size < 2) return; const [m, n] = [...pts.values()]; d = Math.hypot(m[0] - n[0], m[1] - n[1]); a = Math.atan2(n[1] - m[1], n[0] - m[0]); }
        else { d = Math.hypot(p[0] - it.x, p[1] - it.y); a = Math.atan2(p[1] - it.y, p[0] - it.x); }
        resize(it, g.start, d / (g.d || 1));
        it.rot = Math.round(g.start.rot + (a - g.a) * 180 / Math.PI);
      }
      paintEditor(); preview();
    };
    canvas.onpointerup = canvas.onpointercancel = (e) => {
      if (!pts.delete(e.pointerId) || pts.size) return;
      g = null; commit(); paintEditor(); preview(); showPanel();
    };
  }

  /* ---------- Werkzeuge ---------- */
  const swatches = (value, pick, extra) => h("div", { class: "tools" },
    extra ? h("button", { class: value ? "" : "on", onclick: () => pick("") }, extra) : null,
    COLORS.map((c) => h("button", {
      class: "swatch" + (value === c ? " on" : ""), "aria-label": "Farbe " + c,
      style: "background:" + (c === "gold" ? "linear-gradient(135deg,#8a6414,#f7dc78,#b8891f,#fff1b0)" : c === "silber" ? "linear-gradient(135deg,#7d848c,#f2f5f8,#9aa2aa,#fff)" : c),
      onclick: () => pick(c) })),
    h("input", { type: "color", "aria-label": "Eigene Farbe", value: /^#[0-9a-f]{6}$/i.test(value) ? value : "#ff0000", style: "width:48px;height:42px", onchange: (e) => pick(e.target.value) }));
  const slider = (label, min, max, value, onInput) => h("label", { class: "slider" }, label,
    h("input", { type: "range", min: String(min), max: String(max), value: String(value), oninput: (e) => { onInput(Number(e.target.value)); paintEditor(); preview(); }, onchange: () => commit() }));
  const change = () => { commit(); paintEditor(); preview(); showPanel(); };
  function add(it) {
    data().items.push({ x: 0, y: 0, rot: 0, ...it }); sel = data().items.length - 1; tool = "move"; panel = ""; markTools(); change();
  }
  const startSize = () => Math.min(curFace().w, curFace().h);

  function itemPanel(it) {
    const order = (to) => { const items = data().items; items.splice(sel, 1); to ? items.push(it) : items.unshift(it); sel = to ? items.length - 1 : 0; change(); };
    return [
      it.type === "text" ? [
        h("textarea", { maxlength: "120", style: "min-height:56px", "aria-label": "Text", value: it.text, oninput: (e) => { it.text = e.target.value; paintEditor(); preview(); }, onchange: () => commit() }),
        h("div", { class: "tools" }, Pack.FONTS.map(([n, f], i) => h("button", { class: it.font === i ? "on" : "", style: "font-family:" + f, onclick: () => { it.font = i; change(); } }, n))),
        h("b", {}, "Schriftfarbe"), swatches(it.color, (c) => { it.color = c; change(); }),
        h("b", {}, "Rand"), swatches(it.outline, (c) => { it.outline = c; change(); }, "ohne")
      ] : null,
      it.type === "shape" || it.type === "window" ? [h("b", {}, it.type === "window" ? "Farbe des Inhalts" : "Farbe"), swatches(it.color, (c) => { it.color = c; change(); })] : null,
      it.type === "shape" || it.type === "window"
        ? [slider("Breite", 6, 600, it.w, (v) => (it.w = v)), slider("Höhe", 6, 600, it.h, (v) => (it.h = v))]
        : slider("Größe", 6, 160, it.size, (v) => (it.size = v)),
      slider("Drehen", -180, 180, ((it.rot + 540) % 360) - 180, (v) => (it.rot = v)),
      h("div", { class: "tools" },
        h("button", { onclick: () => order(true) }, "Nach vorne"),
        h("button", { onclick: () => order(false) }, "Nach hinten"),
        h("button", { onclick: () => add({ ...it, x: it.x + 10, y: it.y + 10, rot: it.rot }) }, "Kopieren"),
        h("button", { onclick: () => { data().items.splice(sel, 1); sel = -1; change(); } }, "🗑️ Löschen"),
        h("button", { class: "teal", onclick: () => { sel = -1; paintEditor(); showPanel(); } }, "Fertig"))
    ];
  }
  function showPanel() {
    const box = root?.querySelector("#panel"); if (!box) return;
    const d = data(), it = selected();
    let kids;
    if (it) kids = itemPanel(it);
    else if (tool === "draw") kids = [h("b", {}, "Stiftfarbe"), swatches(color, (c) => { color = c; showPanel(); }), slider("Dicke", 1, 30, width, (v) => (width = v))];
    else if (tool === "erase") kids = [h("p", {}, "Fahre über gemalte Striche, um sie zu entfernen. Texte und Formen löschst du mit „Auswählen“ und 🗑️.")];
    else if (panel === "color") kids = [
      h("b", {}, "Farbe dieser Seite"), swatches(d.bg, (c) => { d.bg = c; change(); }),
      h("button", { onclick: () => { for (const f of faceList()) { const all = (D.faces[D.shape] ||= {}); Object.assign((all[f.key] ||= Pack.blank()), { bg: d.bg, pattern: d.pattern, patternColor: d.patternColor }); } change(); toast("Farbe und Muster auf allen Seiten."); } }, "Auf alle Seiten übertragen"),
      h("p", {}, h("b", {}, "Muster")),
      h("div", { class: "tools" }, [["", "keins"], ["dots", "Punkte"], ["stripes", "Streifen"], ["checks", "Karos"], ["rays", "Strahlen"]].map(([k, n]) => h("button", { class: d.pattern === k ? "on" : "", onclick: () => { d.pattern = k; change(); } }, n))),
      d.pattern ? [h("b", {}, "Musterfarbe"), swatches(d.patternColor, (c) => { d.patternColor = c === "gold" ? "#d9ae3c" : c === "silber" ? "#c3cad1" : c; change(); })] : null];
    else if (panel === "shape") kids = [h("div", { class: "tools" }, SHAPE_KINDS.map(([k, n]) => h("button", { style: "font-size:28px", "aria-label": "Form " + k, onclick: () => add({ type: "shape", kind: k, color, w: Math.round(startSize() * .5), h: Math.round(startSize() * (k === "wave" || k === "rect" ? .25 : .5)) }) }, n)))];
    else if (panel === "sticker") kids = [h("div", { class: "tools stickers" }, STICKERS.map((c) => h("button", { onclick: () => add({ type: "sticker", char: c, size: Math.round(startSize() * .35) }) }, c)))];
    else if (panel === "window") kids = [h("p", {}, "Ein Sichtfenster zeigt, was drinsteckt. Wähle seine Form:"), h("div", { class: "tools" }, SHAPE_KINDS.slice(0, 7).filter(([k]) => k !== "cloud").map(([k, n]) => h("button", { style: "font-size:28px", onclick: () => add({ type: "window", kind: k, color: color === "#ffffff" ? "#ff6fa5" : color, w: Math.round(startSize() * .6), h: Math.round(startSize() * .5) }) }, n)))];
    else kids = [h("p", { class: "muted" }, "Tippe ein Element an, um es zu ändern. Ziehe am pinken Punkt (oder mit zwei Fingern) zum Vergrößern und Drehen.")];
    box.replaceChildren(...kids.flat(Infinity).filter(Boolean));
  }
  function markTools() {
    root?.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === (tool !== "move" ? tool : panel || "move")));
    root?.querySelectorAll("[data-face]").forEach((b) => b.classList.toggle("on", b.dataset.face === curFace().key));
  }
  function updateButtons() {
    const u = root?.querySelector("#undo"), r = root?.querySelector("#redo");
    if (u) u.disabled = !history.length;
    if (r) r.disabled = !future.length;
  }
  function choose(id) {
    sel = -1;
    if (id === "text") {
      tool = "move"; panel = "";
      const f = curFace(), text = D.title || "Dein Text", pointed = f.poly.length === 3 && f.key !== "bottom" && f.key !== "top";
      const room = f.curve ? f.w * .26 : pointed ? f.w * .55 : f.w * .85;
      add({ type: "text", text, font: 0, color: "#ffffff", outline: "#1d1420", y: pointed ? Math.round(f.h * .22) : 0,
        size: Math.round(clamp(room / (text.length * .62), 8, startSize() * .2)) });
      return;
    }
    if (id === "draw" || id === "erase") { tool = id; panel = ""; } else { tool = "move"; panel = id === "move" ? "" : id; }
    markTools(); paintEditor(); showPanel();
  }

  /* ---------- Speichern in der Galerie ---------- */
  async function send(quiet) {
    clearTimeout(syncTimer);
    if (!App.className(S.me.classId) || !S.me.name) { if (!quiet) App.whoDialog(() => send()); return; }
    if (!quiet && !D.title.trim()) return toast("Gib deiner Süßigkeit zuerst einen Namen (oben im Studio).");
    meta.code ||= App.newCode(); save("designMeta", meta);
    const sentState = JSON.stringify(D);
    try {
      await api("submit", { kind: "design", classId: S.me.classId, code: meta.code, data: { name: S.me.name, design: D } });
      meta.sent = true; meta.dirty = JSON.stringify(D) !== sentState; save("designMeta", meta);
      if (!quiet) { toast("✅ In der Galerie gespeichert!"); codeDialog(); }
    } catch (e) { if (!quiet) toast(e.message); }
  }
  function codeDialog() {
    const input = h("input", { type: "text", maxlength: "8", placeholder: "8 Zeichen", autocapitalize: "characters", autocomplete: "off" });
    const o = overlay(
      h("h2", {}, "Mein Rückholcode"),
      meta.code && meta.sent
        ? [h("p", {}, "Schreib dir diesen Code auf. Damit holst du deinen Entwurf zurück, falls er auf dem iPad fehlt."), h("p", {}, h("span", { class: "code" }, meta.code))]
        : h("p", {}, "Deinen Code bekommst du, sobald du in der Galerie gespeichert hast."),
      h("label", {}, "Entwurf mit Code zurückholen"), input,
      h("div", { class: "row", style: "margin-top:12px" },
        h("button", { onclick: async () => {
          const code = input.value.trim().toUpperCase();
          if (!App.className(S.me.classId)) { o.remove(); return App.whoDialog(codeDialog); }
          try {
            const out = await api("restore", { kind: "design", classId: S.me.classId, code });
            if (!confirm("Der Entwurf auf diesem iPad wird ersetzt. Weiter?")) return;
            D = { ...fresh(), ...out.data.design }; meta = { code, sent: true, dirty: false };
            history = []; future = []; snapshot = JSON.stringify(D); save("design", D); save("designMeta", meta); sel = -1; o.remove(); App.render(); toast("Entwurf zurückgeholt.");
          } catch (e) { toast(e.message); }
        } }, "Zurückholen"),
        h("button", { class: "teal", onclick: () => o.remove() }, "Schließen")));
  }

  function build() {
    if (!root) return;
    view?.destroy(); view = null;
    const dm = Pack.dimsOf(D), shape = Pack.SHAPES[D.shape];
    if (!faceList().some((f) => f.key === face)) face = faceList()[0].key;
    canvas = h("canvas", { id: "edit", "aria-label": "Zeichenfläche" });
    const v3 = h("canvas", { id: "view", "aria-label": "3D-Ansicht" });
    const tools = [["move", "👆 Auswählen"], ["color", "🎨 Farbe & Muster"], ["text", "🔤 Text"], ["draw", "✏️ Malen"], ["erase", "🧽 Radierer"], ["shape", "⬛ Formen"], ["sticker", "⭐ Sticker"], ["window", "🪟 Fenster"]];
    root.replaceChildren(
      h("div", { class: "card", style: "margin-bottom:14px" },
        h("div", { class: "row" },
          h("input", { type: "text", style: "flex:1 1 220px;width:auto", maxlength: "40", placeholder: "Name deiner Süßigkeit", value: D.title, oninput: (e) => { D.title = e.target.value; }, onchange: commit }),
          h("input", { type: "text", style: "flex:1 1 220px;width:auto", maxlength: "60", placeholder: "Werbespruch (freiwillig)", value: D.slogan, oninput: (e) => { D.slogan = e.target.value; }, onchange: commit }),
          h("button", { class: "primary", onclick: () => send() }, "💾 In die Galerie"),
          h("button", { onclick: codeDialog }, "🔑 Code"))),
      h("div", { class: "studio" },
        h("div", { class: "card" },
          h("div", { class: "tools" }, faceList().map((f) => h("button", { "data-face": f.key, onclick: () => { face = f.key; sel = -1; markTools(); paintEditor(); showPanel(); } }, f.name))),
          h("div", { class: "editwrap" }, canvas),
          h("div", { class: "tools" }, tools.map(([id, n]) => h("button", { "data-tool": id, onclick: () => choose(id) }, n)),
            h("button", { id: "undo", onclick: () => step(history, future) }, "↩️ Zurück"),
            h("button", { id: "redo", onclick: () => step(future, history) }, "↪️ Vor")),
          h("div", { class: "panel", id: "panel" })),
        h("div", { class: "card" },
          v3, h("p", { class: "muted", style: "margin:4px 0" }, "Mit dem Finger drehen, mit zwei Fingern zoomen."),
          h("b", {}, "Form"),
          h("div", { class: "tools" }, Object.entries(Pack.SHAPES).map(([k, s]) => h("button", { class: D.shape === k ? "on" : "", onclick: () => { D.shape = k; sel = -1; face = "front"; commit(); build(); } }, s.name))),
          Object.entries(shape.labels).map(([k, label]) => slider(label, k === "d" ? 30 : 50, k === "h" ? 240 : 180, dm[k], (n) => { (D.dims[D.shape] ||= {})[k] = n; })),
          h("b", {}, "Oberfläche"),
          h("div", { class: "tools" }, [["matt", "Matt"], ["gloss", "Glänzend"], ["metal", "Metallisch"]].map(([k, n]) => h("button", { class: D.material === k ? "on" : "", onclick: () => { D.material = k; commit(); build(); } }, n))),
          h("div", { class: "tools" },
            h("button", { onclick: () => Teacher.stage([{ data: { name: S.me.name, design: D } }], 0) }, "🏆 Auf die Bühne"),
            h("button", { onclick: () => { if (!confirm("Wirklich alles leeren und neu anfangen?")) return; D = { ...fresh(), shape: D.shape }; sel = -1; commit(); build(); } }, "Alles leeren")))));
    bindCanvas();
    view = Pack.viewer(v3);
    if (view) view.set(D); else v3.replaceWith(h("p", {}, "Die 3D-Ansicht läuft auf diesem Gerät nicht."));
    markTools(); paintEditor(); showPanel(); updateButtons();
  }
  function mount(parent) {
    root = h("div", {}); parent.append(root); sel = -1; build();
    const onResize = () => { paintEditor(); view?.draw(); };
    addEventListener("resize", onResize);
    return () => { removeEventListener("resize", onResize); clearTimeout(texTimer); view?.destroy(); view = null; canvas = null; root = null; if (meta.sent && meta.dirty) send(true); };
  }
  return { mount };
})();
