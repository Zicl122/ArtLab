// Demo-Modus: ersetzt den Online-Speicher, wenn kein Server da ist (z. B. GitHub Pages).
// Alles bleibt nur im Browser dieses Geräts. Gleiche Regeln wie netlify/functions/api.mjs.
const Demo = (() => {
  const KEY = "sw_demo_db", CODE = "1234", MAX_PER_CLASS = 200;
  const fail = (msg, status = 400) => { const e = new Error(msg); e.status = status; throw e; };

  const box = (bg, pattern, patternColor, items = []) => ({ bg, pattern, patternColor, items });
  const SAMPLES = [
    { name: "12", design: { shape: "box", dims: { box: { w: 110, h: 160, d: 60 } }, material: "gloss", title: "Wolkenknaller", slogan: "Schmeckt wie ein Gewitter",
      faces: { box: {
        front: box("#ff6fa5", "dots", "#ffd6e5", [
          { type: "shape", kind: "burst", color: "#ffd21f", x: 0, y: -40, w: 95, h: 95, rot: 0 },
          { type: "text", text: "Wolken-\nknaller", font: 1, color: "#ffffff", outline: "#1d1420", size: 20, x: 0, y: -40, rot: -8 },
          { type: "window", kind: "heart", color: "#18c3c3", x: 0, y: 35, w: 60, h: 55, rot: 0 },
          { type: "sticker", char: "⚡", size: 26, x: -35, y: 62, rot: -15 }, { type: "sticker", char: "☁️", size: 26, x: 36, y: 60, rot: 10 }]),
        right: box("#2673e8", "stripes", "#18c3c3", [{ type: "text", text: "knistert!", font: 4, color: "#ffd21f", outline: "#1d1420", size: 14, x: 0, y: 0, rot: -90 }]),
        left: box("#2673e8", "stripes", "#18c3c3"), back: box("#ff6fa5", "dots", "#ffd6e5"), top: box("#ffd21f", "", "#ffffff") } } } },
    { name: "5", design: { shape: "tube", dims: {}, material: "metal", title: "Mondstaub", slogan: "Leuchtet im Dunkeln",
      faces: { tube: {
        side: box("#2a2d7c", "dots", "#8e44c9", [
          { type: "text", text: "Mondstaub", font: 3, color: "gold", outline: "", size: 26, x: 0, y: -20, rot: 0 },
          { type: "sticker", char: "🌙", size: 40, x: 0, y: 40, rot: 0 }, { type: "sticker", char: "✨", size: 22, x: -60, y: 60, rot: 0 }]),
        top: box("silber", "", "#ffffff"), bottom: box("silber", "", "#ffffff") } } } },
    { name: "21", design: { shape: "bag", dims: {}, material: "gloss", title: "Drachenfeuer", slogan: "Scharf. Süß. Gefährlich.",
      faces: { bag: {
        front: box("#e5242a", "rays", "#ff7a1a", [
          { type: "sticker", char: "🐉", size: 52, x: 0, y: -15, rot: -10 },
          { type: "text", text: "DRACHEN\nFEUER", font: 1, color: "#ffd21f", outline: "#1d1420", size: 20, x: 0, y: 40, rot: 0 }]),
        back: box("#e5242a", "", "#ffffff") } } } }
  ];

  function fresh() {
    const a = "k" + "a1b2c3d4e5", b = "k" + "f6a7b8c9d0";
    const db = { classes: [{ id: a, name: "6a (Beispiel)" }, { id: b, name: "6b (Beispiel)" }], content: null, entries: {} };
    SAMPLES.forEach((s, i) => { db.entries[`design/${a}/BEISPIL${i + 2}`] = { id: "BEISPIL" + (i + 2), updated: Date.now(), data: s }; });
    db.entries[`group/${a}/BEISPIL9`] = { id: "BEISPIL9", updated: Date.now(), data: { candy: "Beispiel-Gruppe", answers: [{ q: "So sieht eine Gruppenantwort aus", sub: "Eure Antwort:", picks: ["bunt", "lustig"], text: "Diese Antwort ist nur ein Beispiel für den Demo-Modus." }] } };
    return db;
  }
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); } };
  const write = (db) => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { fail("Der Speicher dieses Geräts ist voll. Bitte Einträge löschen.", 507); } };
  const isTeacher = (t) => /^demo\.\d+$/.test(String(t || "")) && Number(String(t).split(".")[1]) > Date.now();
  const list = (db, prefix) => Object.keys(db.entries).filter((k) => k.startsWith(prefix));

  async function api(action, body = {}) {
    const db = read();
    if (action === "state") return { content: db.content, classes: db.classes };
    if (action === "login") {
      if (String(body.code) !== CODE) fail("Falscher Code (im Demo-Modus: " + CODE + ")", 401);
      return { token: "demo." + (Date.now() + 12 * 3600_000) };
    }
    if (action === "submit" || action === "restore") {
      const { kind, classId, code, data } = body;
      if (!["design", "group"].includes(kind)) fail("Unbekannte Art");
      if (!db.classes.some((c) => c.id === classId)) fail("Diese Klasse gibt es nicht (mehr).");
      if (!/^[A-Z2-9]{8}$/.test(String(code))) fail("Der Code hat 8 Zeichen.");
      const key = `${kind}/${classId}/${code}`, old = db.entries[key];
      if (action === "restore") return old ? { data: structuredClone(old.data) } : fail("Zu diesem Code wurde nichts gefunden.", 404);
      if (!data || typeof data !== "object") fail("Keine Daten");
      const copy = structuredClone(data);
      if (kind === "group") { delete copy.members; delete copy.name; }
      else if (!/^\d{1,2}$/.test(String(copy.name))) fail("Bitte mit deiner Klassenbuchnummer anmelden.");
      if (!old && list(db, `${kind}/${classId}/`).length >= MAX_PER_CLASS) fail("Der Speicher dieser Klasse ist voll.");
      db.entries[key] = { id: code, updated: Date.now(), data: copy }; write(db);
      return { ok: true };
    }
    if (!isTeacher(body.token)) fail("Bitte neu als Lehrkraft anmelden.", 401);
    if (action === "saveContent") {
      if (!body.content || !Array.isArray(body.content.steps)) fail("Inhalt unvollständig");
      db.content = structuredClone(body.content); write(db); return { ok: true };
    }
    if (action === "addClass") {
      const name = String(body.name || "").trim().slice(0, 30);
      if (!name) fail("Name fehlt");
      const id = "k" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => n.toString(16).padStart(2, "0")).join("");
      db.classes.push({ id, name }); write(db); return { classes: db.classes };
    }
    const { classId } = body;
    if (!/^k[0-9a-f]{10}$/.test(String(classId))) fail("Klasse fehlt");
    if (action === "removeClass") {
      for (const k of [...list(db, `design/${classId}/`), ...list(db, `group/${classId}/`)]) delete db.entries[k];
      db.classes = db.classes.filter((c) => c.id !== classId); write(db); return { classes: db.classes };
    }
    if (!["design", "group"].includes(body.kind)) fail("Unbekannte Art");
    if (action === "list") return { items: list(db, `${body.kind}/${classId}/`).map((k) => structuredClone(db.entries[k])) };
    if (action === "remove") { delete db.entries[`${body.kind}/${classId}/${body.id}`]; write(db); return { ok: true }; }
    fail("Unbekannte Aktion");
  }
  function reset() { try { localStorage.removeItem(KEY); } catch {} }
  return { api, reset, CODE };
})();
