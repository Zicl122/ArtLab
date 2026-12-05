// Grundgerüst, Karten 1, 2, 3 und 5
const App = (() => {
  const $ = (s) => document.querySelector(s);
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k in el && typeof v !== "string") el[k] = v;
      else if (k === "value") el.value = v;
      else el.setAttribute(k, v);
    }
    el.append(...kids.flat(Infinity).filter((c) => c != null && c !== false));
    return el;
  }
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem("sw_" + k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem("sw_" + k, JSON.stringify(v)); return true; } catch { return false; } };

  const S = {
    tab: load("tab", 1), open: null, online: true, classes: load("classes", []),
    content: merge(load("content", null)), me: cleanMe(load("me", { classId: "", name: "" })),
    group: load("group", { candy: "", answers: {}, code: "" }), checks: load("checks", {}),
    token: load("token", ""), editing: false, demo: false
  };
  function cleanMe(m) { return { classId: m.classId || "", name: /^\d{1,2}$/.test(m.name) ? m.name : "" }; }
  function merge(c) {
    const out = { ...structuredClone(DEFAULT_CONTENT), ...(c || {}) };
    if (c && !(c.v >= 2)) { // ältere gespeicherte Texte anpassen
      const i = out.questions.findIndex((q) => q.id === "q6");
      if (i >= 0) out.questions[i] = structuredClone(DEFAULT_CONTENT.questions.find((q) => q.id === "q6"));
      out.craft.checks[out.craft.checks.length - 1] = DEFAULT_CONTENT.craft.checks.at(-1);
      out.v = 2;
    }
    if (c && !(c.v >= 3)) { // Fotos in bereits gespeicherten Listen ergänzen
      out.candies = out.candies.map((k) => ({ ...k, img: k.img || DEFAULT_CONTENT.candies.find((d) => d.name === k.name)?.img }));
      out.v = 3;
    }
    return out;
  }

  // Ohne Server (GitHub Pages, Vorschau) läuft alles im Demo-Modus nur auf diesem Gerät
  const onNetlify = /netlify\.app$/.test(location.hostname);
  async function api(action, data = {}) {
    if (S.demo) {
      try { return await Demo.api(action, data); }
      catch (e) {
        if (e.status === 401 && data.token) { S.token = ""; save("token", ""); S.editing = false; render(); }
        throw e;
      }
    }
    let res, out;
    try {
      res = await fetch("/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
      if (!onNetlify && (res.status === 404 || res.status === 405 || !(res.headers.get("content-type") || "").includes("json"))) throw new Error("kein Server");
      out = await res.json();
    } catch (e) {
      if (!onNetlify && action === "state") { S.demo = true; return api(action, data); }
      throw new Error("Keine Verbindung zum Online-Speicher.");
    }
    if (!res.ok) {
      if (res.status === 401 && data.token) { S.token = ""; save("token", ""); S.editing = false; render(); }
      throw new Error(out.error || "Das hat nicht geklappt.");
    }
    return out;
  }
  async function refresh() {
    try {
      const out = await api("state");
      S.online = true; S.classes = out.classes; save("classes", S.classes);
      S.content = merge(out.content); save("content", out.content);
    } catch { S.online = false; }
  }
  let toastTimer;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.className = "show";
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = ""), 3200);
  }
  function overlay(...kids) {
    const o = h("div", { class: "overlay" }, h("div", { class: "dialog" }, kids));
    o.addEventListener("click", (e) => { if (e.target === o) o.remove(); });
    document.body.append(o); return o;
  }
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("");
  const className = (id) => S.classes.find((c) => c.id === id)?.name;
  function whoDialog(then) {
    const sel = h("select", {}, h("option", { value: "" }, "– Klasse wählen –"), S.classes.map((c) => h("option", { value: c.id }, c.name)));
    sel.value = className(S.me.classId) ? S.me.classId : "";
    const num = h("input", { type: "text", inputmode: "numeric", maxlength: "2", value: S.me.name, placeholder: "z. B. 17", autocomplete: "off", oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, ""); } });
    const o = overlay(
      h("h2", {}, "Anmelden"),
      h("label", {}, "Deine Klasse"), sel,
      S.classes.length ? null : h("p", { class: "muted" }, "Noch keine Klasse da. Deine Lehrkraft muss sie zuerst anlegen."),
      h("label", {}, "Deine Nummer im Klassenbuch"), num,
      h("div", { class: "row", style: "margin-top:12px" },
        h("button", { class: "primary", onclick: () => {
          S.me = cleanMe({ classId: sel.value, name: num.value }); save("me", S.me); o.remove(); render();
          if (then && S.me.classId) then();
        } }, "Speichern"),
        h("button", { onclick: () => o.remove() }, "Abbrechen")));
  }

  /* ---------- Karte 1 ---------- */
  function viewWay() {
    const c = S.content;
    return [
      h("div", { class: "goal" }, h("b", {}, "🏆 Unser Ziel"), c.goal),
      h("div", { class: "card" },
        h("h1", {}, "Unser Weg zur eigenen Verpackung"),
        h("p", { class: "muted" }, "Tippe auf einen Schritt. Dort stehen Thema, Aufgabe und Hausaufgabe."),
        S.me.classId && className(S.me.classId) ? null : h("button", { onclick: () => whoDialog() }, "Klasse wählen, um Hausaufgaben zu sehen"),
        h("ol", { class: "flow" }, c.steps.map((s, i) => {
          const open = S.open === s.id, hw = c.homework?.[S.me.classId]?.[s.id];
          return h("li", {},
            h("button", { class: "step" + (open ? " open" : "") + (i === c.steps.length - 1 ? " final" : ""), "aria-expanded": String(open), onclick: () => { S.open = open ? null : s.id; render(); } },
              h("span", { class: "ico" }, s.icon), h("span", { class: "t" }, `${i + 1}. ${s.title}`), hw ? h("span", { title: "Hausaufgabe" }, "🏠") : null, h("span", {}, open ? "▲" : "▼")),
            open ? h("div", { class: "detail" },
              h("h3", {}, "Thema: " + s.topic), h("p", { class: "pre" }, s.task),
              s.tab ? h("button", { class: "primary", onclick: () => go(s.tab) }, `Zu Karte ${s.tab} →`) : null,
              h("div", { class: "hw" }, h("b", {}, "🏠 Hausaufgabe: "), !S.me.classId ? "Wähle zuerst deine Klasse." : hw || "Zurzeit keine.")) : null);
        })))
    ];
  }

  // Für Gruppen: nur die Klasse, keine Angaben zur Person
  function classDialog(then) {
    const o = overlay(h("h2", {}, "In welcher Klasse seid ihr?"),
      h("div", { class: "choices" }, S.classes.map((c) => h("button", { onclick: () => { S.me.classId = c.id; save("me", S.me); o.remove(); render(); then(); } }, c.name))),
      S.classes.length ? null : h("p", {}, "Noch keine Klasse da. Eure Lehrkraft muss sie zuerst anlegen."),
      h("p", {}, h("button", { onclick: () => o.remove() }, "Abbrechen")));
  }

  /* ---------- Karte 2 ---------- */
  function viewGroup() {
    const c = S.content, g = S.group, keep = () => save("group", g);
    const answer = (id) => (g.answers[id] ||= { picks: [], text: "" });
    return h("div", { class: "card" },
      h("h1", {}, "🔍 Verpackungen unter der Lupe"), h("p", { class: "pre" }, c.groupIntro),
      h("h2", {}, "Welche Nascherei habt ihr vor euch?"),
      h("div", { class: "candies" }, c.candies.map((k) => h("button", { class: g.candy === k.name ? "on" : "", onclick: () => { g.candy = k.name; keep(); render(); } }, k.img?.startsWith("data:image/") ? h("img", { src: k.img, alt: "" }) : h("span", {}, k.icon), k.name))),
      c.questions.map((q, i) => h("div", { class: "q" },
        h("h3", {}, `${i + 1}. ${q.title}`),
        q.options.length ? h("div", { class: "choices" }, q.options.map((o) => h("button", {
          class: answer(q.id).picks.includes(o) ? "on" : "", onclick: (e) => {
            const p = answer(q.id).picks, at = p.indexOf(o);
            at < 0 ? p.push(o) : p.splice(at, 1); e.currentTarget.classList.toggle("on"); keep();
          } }, o))) : null,
        q.text ? h("label", {}, h("p", {}, q.text), h("textarea", { maxlength: "600", value: answer(q.id).text, oninput: (e) => { answer(q.id).text = e.target.value; keep(); } })) : null)),
      h("div", { class: "row" },
        h("button", { class: "primary", onclick: sendGroup }, "📨 Antworten abschicken"),
        h("button", { onclick: () => { if (confirm("Alle Antworten auf diesem iPad leeren? (Für eine neue Gruppe oder Verpackung)")) { S.group = { candy: "", answers: {}, code: "" }; save("group", S.group); render(); scrollTo(0, 0); } } }, "Neu anfangen")));
  }
  async function sendGroup() {
    const g = S.group;
    if (!g.candy) return toast("Bitte wählt zuerst eure Nascherei.");
    if (!className(S.me.classId)) return classDialog(sendGroup);
    g.code ||= newCode(); save("group", g);
    const answers = S.content.questions.map((q) => ({ q: q.title, sub: q.text, picks: g.answers[q.id]?.picks || [], text: g.answers[q.id]?.text || "" }));
    try {
      await api("submit", { kind: "group", classId: S.me.classId, code: g.code, data: { candy: g.candy, answers } });
      toast("✅ Abgeschickt! Ihr könnt noch ändern und erneut schicken.");
    } catch (e) { toast(e.message); }
  }

  /* ---------- Karten 3 und 5 ---------- */
  function viewTask(key, icon) {
    const t = S.content[key];
    return [h("div", { class: "card" },
      h("h1", {}, `${icon} ${t.title}`), h("p", { class: "pre big" }, t.intro),
      t.parts.map((p) => [h("h2", {}, p.title), h("p", { class: "pre" }, p.text)]),
      h("h2", {}, "✅ Check"),
      t.checks.map((text) => h("label", { class: "check" },
        h("input", { type: "checkbox", checked: !!S.checks[key + text], onchange: (e) => { S.checks[key + text] = e.target.checked; save("checks", S.checks); } }), text)),
      key === "invent" ? h("p", {}, h("button", { class: "primary", onclick: () => go(4) }, "Weiter ins 3D-Studio →")) : null)];
  }

  const TABS = [[1, "🗺️ Unser Weg"], [2, "🔍 Untersuchen"], [3, "💡 Erfinden"], [4, "🧊 3D-Studio"], [5, "✂️ Basteln"]];
  function go(tab) { S.tab = tab; save("tab", tab); render(); scrollTo(0, 0); }
  let cleanup = null;
  function render() {
    cleanup?.(); cleanup = null;
    $("#tabs").replaceChildren(...TABS.map(([n, label]) => h("button", { class: !S.editing && S.tab === n ? "on" : "", onclick: () => { S.editing = false; go(n); } }, `${n} · ${label}`)),
      ...(S.token ? [h("button", { class: S.editing ? "on" : "teal", onclick: () => { S.editing = true; render(); } }, "🧑‍🏫 Verwalten")] : []));
    $("#whoBtn").textContent = S.me.name ? `🙂 Nr. ${S.me.name}${className(S.me.classId) ? " · " + className(S.me.classId) : ""}` : "🙂 Anmelden";
    $("#teacherBtn").textContent = S.token ? "🔓 Abmelden" : "🔒 Lehrkraft";
    $("#notice").hidden = S.online && !S.demo;
    $("#notice").textContent = S.demo
      ? "Demo-Modus: Alles wird nur auf diesem Gerät gespeichert. Code für den Lehrkraft-Bereich: " + Demo.CODE
      : "Kein Online-Speicher erreichbar. Du kannst weiterarbeiten, aber noch nichts abschicken.";
    const main = $("#main"); main.replaceChildren();
    const put = (v) => main.append(...[v].flat());
    if (S.editing && S.token) put(Teacher.view());
    else if (S.tab === 2) put(viewGroup());
    else if (S.tab === 3) put(viewTask("invent", "💡"));
    else if (S.tab === 4) cleanup = Studio.mount(main);
    else if (S.tab === 5) put(viewTask("craft", "✂️"));
    else put(viewWay());
  }
  async function start() {
    $("#whoBtn").onclick = () => whoDialog();
    $("#teacherBtn").onclick = () => {
      if (S.token) { S.token = ""; S.editing = false; save("token", ""); render(); return toast("Abgemeldet."); }
      Teacher.login();
    };
    render();
    await refresh(); render();
    // neue Inhalte holen, wenn die App wieder in den Vordergrund kommt
    document.addEventListener("visibilitychange", async () => {
      if (document.hidden || S.editing || document.querySelector(".overlay,.stage")) return;
      await refresh();
      if (S.tab === 1 || S.tab === 3 || S.tab === 5) render();
    });
  }
  return { S, h, $, api, load, save, toast, overlay, render, refresh, start, whoDialog, newCode, className, go };
})();
