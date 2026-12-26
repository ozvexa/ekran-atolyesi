(function () {
  const { dayKey, toDate, shiftDay, rollover, isDay, parseBackup } = Mantik;
  const KEY = "gunluk-ajanda";
  const $ = (id) => document.getElementById(id);
  const longDate = (key) => toDate(key).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long" });
  const shortDate = (key) => toDate(key).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });

  let state = load();
  let today = dayKey(new Date());
  let view = today;
  let editor = null; // { id, field, draft }
  let toastTimer;

  function load() {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { items: [], dayNotes: {} };
    try {
      const s = JSON.parse(raw);
      if (Array.isArray(s.items) && s.dayNotes) return s;
    } catch {}
    // Okunamayan veriyi ezmemek için yedeğini sakla.
    localStorage.setItem(`${KEY}-bozuk-${Date.now()}`, raw);
    return { items: [], dayNotes: {} };
  }

  // Başka sekmede yapılan değişiklikleri ezmemek için her yazmadan önce yeniden okur.
  function change(fn) {
    state = load();
    fn(state);
    rollover(state, dayKey(new Date()));
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      $("warn").textContent = "";
      Yedek.changed();
      return true;
    } catch {
      $("warn").textContent = "Kaydedilemedi. Tarayıcının depolama izinlerini ve boş alanını kontrol edin.";
      return false;
    }
  }

  function commitEditor() {
    if (!editor) return;
    const { id, field, draft } = editor;
    const value = draft.trim();
    editor = null;
    if (field === "text" && !value) return; // Boş iş metni kaydedilmez, eskisi kalır.
    change((s) => {
      const item = s.items.find((i) => i.id === id);
      if (item) item[field] = value;
    });
  }

  function show(day) {
    if (!isDay(day)) return; // Geçersiz tarihli tek kayıt bütün yedeği yüklenemez yapar.
    commitEditor();
    view = day;
    render();
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function button(text, onClick, cls) {
    const b = el("button", cls, text);
    b.type = "button";
    b.onclick = onClick;
    return b;
  }

  function openEditor(item, field) {
    commitEditor();
    const fresh = state.items.find((i) => i.id === item.id);
    if (!fresh) return render();
    editor = { id: item.id, field, draft: fresh[field] || "" };
    render();
    document.querySelector(".editor textarea").focus();
  }

  function toast(text, onUndo) {
    $("toast").hidden = false;
    $("toast").firstElementChild.textContent = text;
    $("undo").onclick = () => {
      commitEditor();
      onUndo();
      $("toast").hidden = true;
      render();
    };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $("toast").hidden = true; }, 8000);
  }

  function backup() {
    commitEditor();
    state = load();
    render();
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    const a = el("a");
    a.href = url;
    a.download = `ajanda-yedek-${dayKey(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    $("backupMsg").textContent = `${a.download} indiriliyor. Dosyayı güvenli bir yerde saklayın.`;
  }

  async function restore(file) {
    let data = null;
    try { data = parseBackup(await file.text()); } catch {}
    if (!data) {
      $("backupMsg").textContent = "Bu dosya geçerli bir ajanda yedeği değil. Mevcut kayıtlar değişmedi.";
      return;
    }
    const count = `${data.items.length} iş, ${Object.keys(data.dayNotes).length} gün notu`;
    if (!confirm(`Yedekte ${count} var. Mevcut işlerin ve notların tümü yedektekilerle değiştirilecek. Devam edilsin mi?`)) return;
    commitEditor();
    let old;
    const saved = change((s) => {
      old = { items: s.items, dayNotes: s.dayNotes };
      Object.assign(s, data);
    });
    if (!saved) {
      state = load();
      render();
      $("backupMsg").textContent = "Yedek yüklenemedi. Mevcut kayıtlar değişmedi.";
      return;
    }
    $("backupMsg").textContent = `Yedek yüklendi: ${count}.`;
    render();
    toast("Yedek yüklendi.", () => {
      change((s) => Object.assign(s, old));
      $("backupMsg").textContent = "Yükleme geri alındı.";
    });
  }

  function remove(item) {

    commitEditor();
    let removed;
    change((s) => {
      const i = s.items.findIndex((x) => x.id === item.id);
      if (i >= 0) removed = { item: s.items.splice(i, 1)[0], i };
    });
    render();
    if (!removed) return;
    toast("İş silindi.", () => change((s) => s.items.splice(removed.i, 0, removed.item)));
  }

  function row(item) {
    const li = el("li", item.done ? "done" : "");
    const box = el("input");
    box.type = "checkbox";
    box.checked = item.done;
    box.setAttribute("aria-label", `Tamamlandı: ${item.text}`);
    box.onchange = () => {
      const done = box.checked;
      commitEditor();
      change((s) => {
        const x = s.items.find((i) => i.id === item.id);
        if (x) x.done = done;
      });
      render();
    };
    const actions = el("span", "actions");
    actions.append(
      button(item.note ? "Notu düzenle" : "Not ekle", () => openEditor(item, "note")),
      button("Düzenle", () => openEditor(item, "text")),
      button("Sil", () => remove(item))
    );
    li.append(box, el("span", "text", item.text), actions);
    if (item.from && item.from !== item.day) li.append(el("span", "from", `${shortDate(item.from)} gününden devretti`));
    const editing = editor && editor.id === item.id ? editor : null;
    if (item.note && !(editing && editing.field === "note")) li.append(el("div", "note", item.note));
    if (editing) {
      const wrap = el("div", "editor");
      const area = el("textarea");
      area.rows = editing.field === "note" ? 3 : 1;
      area.value = editing.draft;
      area.setAttribute("aria-label", editing.field === "note" ? "İşin notu" : "İş metni");
      area.oninput = () => { editing.draft = area.value; };
      const save = () => {
        if (editing.field === "text" && !area.value.trim()) {
          $("warn").textContent = "İş metni boş olamaz.";
          return;
        }
        commitEditor();
        render();
      };
      const cancel = () => { editor = null; $("warn").textContent = ""; render(); };
      area.onkeydown = (e) => {
        if (e.key === "Escape") cancel();
        if (e.key === "Enter" && (editing.field === "text" || e.ctrlKey)) { e.preventDefault(); save(); }
      };
      wrap.append(area, button("Kaydet", save, "primary"), button("Vazgeç", cancel));
      li.append(wrap);
    }
    return li;
  }

  function render() {
    const items = state.items.filter((i) => i.day === view);
    $("title").textContent = longDate(view);
    $("leafMonth").textContent = toDate(view).toLocaleDateString("tr-TR", { month: "long" });
    $("leafDay").textContent = toDate(view).getDate();
    $("date").value = view;
    $("today").disabled = view === today;
    $("add").hidden = view < today;
    $("list").replaceChildren(...items.map(row));
    $("empty").hidden = items.length > 0;
    if ($("dayNote").value !== (state.dayNotes[view] || "")) $("dayNote").value = state.dayNotes[view] || "";
  }

  // Sayfa gece boyunca açık kalsa da gün değişimini yakalar.
  function checkDay() {
    const now = dayKey(new Date());
    if (now === today) return;
    commitEditor();
    if (view === today) view = now;
    today = now;
    change(() => {});
    render();
  }

  $("add").onsubmit = (e) => {
    e.preventDefault();
    checkDay();
    const text = $("text").value.trim();
    if (!text) {
      $("warn").textContent = "Boş iş eklenemez. Yapılacak işi yazın.";
      return;
    }
    commitEditor();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    if (change((s) => s.items.push({ id, text, day: view, done: false, note: "" }))) $("text").value = "";
    render();
  };
  $("text").oninput = () => { $("warn").textContent = ""; };
  $("dayNote").oninput = () => {
    const value = $("dayNote").value;
    change((s) => { if (value.trim()) s.dayNotes[view] = value; else delete s.dayNotes[view]; });
  };
  $("backup").onclick = backup;
  $("restore").onclick = () => $("file").click();
  $("file").onchange = async () => {
    const file = $("file").files[0];
    if (file) await restore(file);
    $("file").value = ""; // Aynı dosya yeniden seçilebilsin.
  };
  $("prev").onclick = () => show(shiftDay(view, -1));
  $("next").onclick = () => show(shiftDay(view, 1));
  $("today").onclick = () => show(today);
  $("date").onchange = () => show($("date").value);
  $("date").onblur = () => { $("date").value = view; };
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    state = load();
    if (!editor) render();
  });
  window.addEventListener("pagehide", commitEditor);
  document.addEventListener("visibilitychange", checkDay);
  setInterval(checkDay, 30000);

  let autoState = "";
  function autoStatus(status, folder) {
    autoState = status;
    const [text, label] = {
      kapali: ["Otomatik yedek kapalı.", "Yedek klasörünü seç"],
      tamam: [`Otomatik yedek açık: her değişiklik "${folder}" klasörüne kaydediliyor.`, "Klasörü değiştir"],
      izin: [`Otomatik yedek "${folder}" klasörü için izin bekliyor.`, "İzin ver"],
      hata: ["Otomatik yedek yazılamadı. Klasörün yerinde olduğunu kontrol edin.", "Klasör seç"],
      desteklenmiyor: ["Otomatik yedek bu tarayıcıda çalışmaz. Edge veya Chrome kullanın.", ""],
    }[status];
    $("autoMsg").textContent = text;
    $("autoBtn").textContent = label;
    $("autoBtn").hidden = !label;
  }
  $("autoBtn").onclick = () => Yedek.choose(autoState === "izin");

  if (rollover(state, today)) change(() => {});
  render();
  Yedek.init({
    onStatus: autoStatus,
    getData: () => {
      const raw = localStorage.getItem(KEY);
      return raw && JSON.stringify(JSON.parse(raw), null, 2);
    },
  });
})();

