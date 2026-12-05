// Lehrkraft-Modus: Anmelden, Inhalte, Klassen, Galerie, Bühne
const Teacher = (() => {
  const { h, S, api, load, save, toast, overlay } = App;
  let section = "home", classId = "", draft = null, dirty = false;

  function login() {
    const input = h("input", { type: "password", inputmode: "numeric", maxlength: "12", autocomplete: "off", "aria-label": "Code" });
    const submit = async () => {
      try {
        const out = await api("login", { code: input.value });
        S.token = out.token; save("token", S.token);
        await App.refresh(); draft = null; dirty = false; S.editing = true; o.remove(); App.render();
      } catch (e) { toast(e.message); input.value = ""; }
    };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
    const o = overlay(h("h2", {}, "🔒 Nur für die Lehrkraft"), S.demo ? h("p", { class: "muted" }, "Demo-Modus: Der Code ist " + Demo.CODE + ".") : null, h("label", {}, "Code"), input,
      h("div", { class: "row", style: "margin-top:12px" }, h("button", { class: "primary", onclick: submit }, "Anmelden"), h("button", { onclick: () => o.remove() }, "Abbrechen")));
    input.focus();
  }

  const touch = () => { dirty = true; const b = document.querySelector("#saveBtn"); if (b) { b.disabled = false; b.textContent = "💾 Änderungen speichern"; } };
  const field = (label, obj, key, area) => h("label", {}, h("b", {}, label),
    h(area ? "textarea" : "input", { type: area ? null : "text", value: obj[key] ?? "", oninput: (e) => { obj[key] = e.target.value; touch(); } }));
  const lines = (label, obj, key) => h("label", {}, h("b", {}, label + " (eine Zeile je Eintrag)"),
    h("textarea", { value: obj[key].join("\n"), oninput: (e) => { obj[key] = e.target.value.split("\n").map((x) => x.trim()).filter(Boolean); touch(); } }));
  const listTools = (list, i) => h("div", { class: "row", style: "margin:8px 0" },
    h("button", { disabled: i === 0, onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; touch(); App.render(); } }, "↑"),
    h("button", { disabled: i === list.length - 1, onclick: () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; touch(); App.render(); } }, "↓"),
    h("button", { onclick: () => { if (confirm("Diesen Eintrag entfernen?")) { list.splice(i, 1); touch(); App.render(); } } }, "🗑️ Entfernen"));
  const newId = () => "x" + App.newCode().toLowerCase();

  async function saveContent() {
    try {
      await api("saveContent", { token: S.token, content: draft });
      dirty = false; await App.refresh(); draft = structuredClone(S.content); App.render(); toast("✅ Gespeichert. Auf den iPads nach neuem Laden sichtbar.");
    } catch (e) { toast(e.message); }
  }
  const saveBar = () => h("div", { class: "row", style: "position:sticky;top:8px;z-index:5;margin-bottom:12px" },
    h("button", { id: "saveBtn", class: "primary", disabled: !dirty, onclick: saveContent }, dirty ? "💾 Änderungen speichern" : "Alles gespeichert"));

  function classSelect() {
    if (!S.classes.some((c) => c.id === classId)) classId = S.classes[0]?.id || "";
    if (!classId) return h("p", {}, "Lege zuerst unter „Klassen“ eine Klasse an.");
    return h("div", { class: "choices", style: "margin-bottom:12px" }, S.classes.map((c) => h("button", { class: classId === c.id ? "on" : "", onclick: () => { classId = c.id; App.render(); } }, c.name)));
  }

  function viewHomework() {
    const pick = classSelect();
    if (!classId) return [pick];
    const hw = ((draft.homework ||= {})[classId] ||= {});
    return [pick, saveBar(), draft.steps.map((s, i) => h("div", { class: "card" }, field(`${i + 1}. ${s.title}`, hw, s.id, true)))];
  }
  function viewSteps() {
    return [saveBar(), h("div", { class: "card" }, field("Unser Ziel (steht ganz oben)", draft, "goal", true)),
      draft.steps.map((s, i) => h("div", { class: "card" },
        h("h3", {}, "Schritt " + (i + 1)), field("Symbol", s, "icon"), field("Überschrift", s, "title"), field("Thema", s, "topic"), field("Aufgabe", s, "task", true),
        h("label", {}, h("b", {}, "Knopf führt zu"), h("select", { value: String(s.tab), onchange: (e) => { s.tab = Number(e.target.value); touch(); } },
          [["0", "keiner Karte"], ["2", "Karte 2"], ["3", "Karte 3"], ["4", "Karte 4"], ["5", "Karte 5"]].map(([v, n]) => h("option", { value: v, selected: String(s.tab) === v }, n)))),
        listTools(draft.steps, i))),
      h("button", { onclick: () => { draft.steps.push({ id: newId(), icon: "⭐", title: "Neuer Schritt", topic: "", task: "", tab: 0 }); touch(); App.render(); } }, "+ Schritt hinzufügen")];
  }
  // Foto verkleinern, damit es schnell lädt
  async function usePhoto(candy, file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 360 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      candy.img = c.toDataURL("image/jpeg", .75); touch(); App.render();
    } catch { toast("Dieses Bild kann nicht gelesen werden. Bitte JPG oder PNG nehmen."); }
    finally { URL.revokeObjectURL(url); }
  }
  const photo = (c) => h("div", { class: "row", style: "margin:8px 0" },
    c.img ? h("img", { src: c.img, alt: c.name, style: "height:90px;border-radius:10px" }) : null,
    h("label", {}, h("b", {}, c.img ? "Foto ersetzen " : "📷 Foto wählen "), h("input", { type: "file", accept: "image/*", onchange: (e) => usePhoto(c, e.target.files[0]) })),
    c.img ? h("button", { onclick: () => { delete c.img; touch(); App.render(); } }, "Foto entfernen") : null);

  function viewQuestions() {
    return [saveBar(),
      h("div", { class: "card" }, field("Einleitung", draft, "groupIntro", true), h("h2", {}, "Naschereien"),
        draft.candies.map((c, i) => h("div", { class: "q" }, field("Symbol", c, "icon"), field("Name", c, "name"), photo(c), listTools(draft.candies, i))),
        h("button", { onclick: () => { draft.candies.push({ icon: "🍬", name: "Neue Nascherei" }); touch(); App.render(); } }, "+ Nascherei")),
      draft.questions.map((q, i) => h("div", { class: "card" }, h("h3", {}, "Frage " + (i + 1)), field("Frage", q, "title"), lines("Antworten zum Antippen, leer = keine", q, "options"), field("Frage zum freien Schreiben, leer = kein Textfeld", q, "text"), listTools(draft.questions, i))),
      h("button", { onclick: () => { draft.questions.push({ id: newId(), title: "Neue Frage", options: [], text: "Eure Antwort:" }); touch(); App.render(); } }, "+ Frage hinzufügen")];
  }
  function viewTasks() {
    return [saveBar(), [["invent", "Karte 3: Erfinden"], ["craft", "Karte 5: Basteln"]].map(([key, name]) => {
      const t = draft[key];
      return h("div", { class: "card" }, h("h2", {}, name), field("Überschrift", t, "title"), field("Einleitung", t, "intro", true),
        t.parts.map((p, i) => h("div", { class: "q" }, field("Abschnitt", p, "title"), field("Text", p, "text", true), listTools(t.parts, i))),
        h("button", { onclick: () => { t.parts.push({ title: "Neuer Abschnitt", text: "" }); touch(); App.render(); } }, "+ Abschnitt"),
        lines("Checkliste", t, "checks"));
    })];
  }
  function viewClasses() {
    const name = h("input", { type: "text", maxlength: "30", placeholder: "z. B. 6a", style: "width:220px" });
    const run = async (action, data) => { try { S.classes = (await api(action, { token: S.token, ...data })).classes; save("classes", S.classes); App.render(); } catch (e) { toast(e.message); } };
    return h("div", { class: "card" }, h("h2", {}, "Klassen"),
      S.classes.map((c) => h("div", { class: "row q" }, h("b", { style: "min-width:120px" }, c.name),
        h("button", { onclick: () => { if (confirm(`Klasse ${c.name} samt allen Entwürfen und Gruppenantworten endgültig löschen?`)) run("removeClass", { classId: c.id }); } }, "🗑️ Klasse und Daten löschen"))),
      h("div", { class: "row" }, name, h("button", { class: "primary", onclick: () => run("addClass", { name: name.value }) }, "+ Klasse anlegen")));
  }

  /* ---------- Abgaben ---------- */
  function viewEntries(kind) {
    const pick = classSelect();
    if (!classId) return [pick];
    const box = h("div", {}, h("p", {}, "Lade …"));
    const id = classId;
    const fill = async () => {
      try {
        const { items } = await api("list", { token: S.token, kind, classId: id });
        items.sort((a, b) => String(a.data.name || a.data.candy).localeCompare(String(b.data.name || b.data.candy), "de", { numeric: true }));
        const remove = async (item) => { if (!confirm("Diesen Eintrag endgültig löschen?")) return; try { await api("remove", { token: S.token, kind, classId: id, id: item.id }); fill(); } catch (e) { toast(e.message); } };
        const head = h("div", { class: "row", style: "margin-bottom:12px" }, h("b", {}, `${items.length} Abgabe(n)`), h("button", { onclick: fill }, "🔄 Neu laden"),
          kind === "design" && items.length ? h("button", { class: "primary", onclick: () => stage(items, 0) }, "🏆 Präsentation starten") : null);
        box.replaceChildren(...[head, kind === "design" ? gallery(items, remove) : groups(items, remove)].flat(Infinity));
      } catch (e) { box.replaceChildren(h("p", {}, e.message), h("button", { onclick: fill }, "Erneut versuchen")); }
    };
    fill();
    return [pick, box];
  }
  function gallery(items, remove) {
    const c = document.createElement("canvas"); c.width = 420; c.height = 360;
    const shot = Pack.viewer(c, { still: true });
    const cards = items.map((item, i) => {
      let img = null;
      try { img = h("img", { src: shot.snapshot(item.data.design), alt: "Verpackung" }); } catch { img = h("p", {}, "Keine Vorschau"); }
      return h("div", { class: "card" }, img, h("h3", {}, item.data.design?.title || "Ohne Namen"), h("p", { class: "muted" }, "von Nr. " + item.data.name),
        h("div", { class: "row" }, h("button", { class: "teal", onclick: () => stage(items, i) }, "Zeigen"), h("button", { onclick: () => remove(item), "aria-label": "Löschen" }, "🗑️")));
    });
    shot?.destroy();
    return h("div", { class: "gallery" }, cards);
  }
  function groups(items, remove) {
    const body = (d) => [(d.answers || []).map((a) => h("div", { class: "q" }, h("h3", {}, a.q),
      a.picks?.length ? h("p", {}, "✔️ " + a.picks.join(", ")) : null,
      a.text ? [h("p", { class: "muted" }, a.sub), h("p", { class: "pre" }, a.text)] : null))];
    return items.map((item) => h("div", { class: "card" }, h("h2", {}, item.data.candy), body(item.data),
      h("div", { class: "row" },
        h("button", { class: "teal", onclick: () => { const o = overlay(h("h1", {}, item.data.candy), h("div", { class: "big" }, body(item.data)), h("button", { onclick: () => o.remove() }, "Schließen")); o.firstChild.style.width = "min(1000px,100%)"; } }, "📽️ Groß zeigen"),
        h("button", { onclick: () => remove(item) }, "🗑️ Löschen"))));
  }

  /* ---------- Bühne ---------- */
  function stage(items, start) {
    let i = start, view = null;
    const canvas = h("canvas"), title = h("b"), maker = h("span");
    const sparks = Array.from({ length: 26 }, (_, k) => h("span", { class: "spark", style: `left:${(k * 37) % 97}%;top:${(k * 53) % 83 + 6}%;animation-delay:${(k % 9) * .3}s;font-size:${10 + (k % 4) * 6}px` }, "✦"));
    const el = h("div", { class: "stage" }, h("div", { class: "beam" }), h("div", { class: "beam b2" }), h("div", { class: "beam b3" }), sparks, canvas,
      h("div", { class: "plate" }, title, maker),
      h("div", { class: "bar" },
        items.length > 1 ? h("button", { onclick: () => show(i - 1) }, "◀ Zurück") : null,
        h("button", { onclick: () => show(i) }, "✨ Nochmal enthüllen"),
        items.length > 1 ? h("button", { onclick: () => show(i + 1) }, "Weiter ▶") : null,
        h("button", { onclick: close }, "✕ Schließen")));
    const key = (e) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") show(i + 1); if (e.key === "ArrowLeft") show(i - 1); };
    function close() { view?.destroy(); el.remove(); removeEventListener("keydown", key); }
    function show(n) {
      i = (n + items.length) % items.length;
      const d = items[i].data;
      title.textContent = d.design.title || "Wundersüßigkeit";
      maker.textContent = [d.design.slogan ? `„${d.design.slogan}“` : "", d.name ? "Design: Nr. " + d.name : ""].filter(Boolean).join("  ·  ");
      view?.set(d.design); view?.look(-.5, .32);
    }
    document.body.append(el); addEventListener("keydown", key);
    view = Pack.viewer(canvas, { pedestal: true, spin: true });
    show(i);
  }

  function view() {
    if (!draft) draft = structuredClone(S.content);
    const menu = [["home", "Übersicht"], ["homework", "🏠 Hausaufgaben"], ["design", "🏆 Entwürfe"], ["group", "🔍 Gruppenantworten"], ["classes", "👥 Klassen"], ["steps", "🗺️ Weg"], ["questions", "❓ Karte 2"], ["tasks", "📝 Karte 3 + 5"]];
    const body = {
      home: () => h("div", { class: "card" }, h("h1", {}, "Lehrkraft-Bereich"),
        h("p", {}, S.classes.length ? "Wähle oben, was du bearbeiten möchtest." : "Starte mit „Klassen“ und lege deine Klassen an."),
        h("p", { class: "muted" }, "Nach dem Unterricht bitte oben rechts abmelden. Vor dem Spiegeln zur Präsentation die richtige Klasse wählen."),
        S.demo ? h("p", {}, h("button", { onclick: () => { if (confirm("Alle Demo-Daten auf diesem Gerät löschen und die Beispiele neu laden?")) { Demo.reset(); draft = null; dirty = false; App.refresh().then(App.render); } } }, "🔄 Demo zurücksetzen")) : null),
      homework: viewHomework, steps: viewSteps, questions: viewQuestions, tasks: viewTasks, classes: viewClasses,
      design: () => viewEntries("design"), group: () => viewEntries("group")
    }[section]();
    return [h("div", { class: "choices", style: "margin-bottom:14px" }, menu.map(([k, n]) => h("button", { class: section === k ? "on" : "", onclick: () => { section = k; App.render(); } }, n))), body].flat(Infinity);
  }
  addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });
  return { view, login, stage };
})();
