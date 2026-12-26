// Ekrandan bağımsız kurallar. Tarihler yerel saate göre "YYYY-AA-GG" biçimindedir.
(function (root) {
  function dayKey(d) {
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function toDate(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  function shiftDay(key, n) {
    const d = toDate(key);
    d.setDate(d.getDate() + n);
    return dayKey(d);
  }
  // Çizilmemiş eski işleri bugüne taşır; değişiklik olduysa true döner.
  function rollover(state, today) {
    let changed = false;
    for (const item of state.items) {
      if (!item.done && item.day < today) {
        item.from = item.from || item.day;
        item.day = today;
        changed = true;
      }
    }
    return changed;
  }
  // Gerçek bir gün mü? Yedekten yüklenebilen tarihler bunlarla sınırlıdır.
  function isDay(k) {
    return /^\d{4}-\d{2}-\d{2}$/.test(k) && dayKey(toDate(k)) === k;
  }
  // Yedek metnini doğrular; geçersizse null döner, tanınmayan alanları atar.
  function parseBackup(raw) {
    const isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
    let s;
    try { s = JSON.parse(raw); } catch { return null; }
    if (!isObject(s) || !Array.isArray(s.items) || !isObject(s.dayNotes)) return null;
    const ids = new Set();
    const items = [];
    for (const i of s.items) {
      if (!isObject(i) || typeof i.id !== "string" || ids.has(i.id)) return null;
      if (typeof i.text !== "string" || !i.text.trim() || typeof i.note !== "string") return null;
      if (typeof i.done !== "boolean" || !isDay(i.day) || (i.from !== undefined && !isDay(i.from))) return null;
      ids.add(i.id);
      items.push({ id: i.id, text: i.text, day: i.day, done: i.done, note: i.note, from: i.from });
    }
    for (const [k, v] of Object.entries(s.dayNotes)) if (!isDay(k) || typeof v !== "string") return null;
    return { items, dayNotes: { ...s.dayNotes } };
  }
  root.Mantik = { dayKey, toDate, shiftDay, rollover, isDay, parseBackup };
})(this);
