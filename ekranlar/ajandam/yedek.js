// Her değişiklikte kayıtları kullanıcının seçtiği klasöre yazar (gün başına bir dosya).
// Klasör izni tarayıcıda (IndexedDB) saklanır; File System Access API gerekir (Edge, Chrome).
(function (root) {
  const FOLDER_KEY = "gunluk-ajanda-yedek-klasor"; // Klasör değişimini öteki sekmelere duyurur.
  const supported = "showDirectoryPicker" in root;
  let folder = null;
  let getData, onStatus;
  let dirty = false;
  let running = false;
  let paused = false; // İzin reddedildiyse her tuşta yeniden sorma.

  function store(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("gunluk-ajanda-yedek", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("ayar");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction("ayar", mode);
        const req = fn(tx.objectStore("ayar"));
        tx.oncomplete = () => { open.result.close(); resolve(req.result); };
        tx.onabort = () => { open.result.close(); reject(tx.error); };
      };
    });
  }

  async function read(dir, name) {
    try {
      return await (await (await dir.getFileHandle(name)).getFile()).text();
    } catch (e) {
      if (e.name === "NotFoundError") return null;
      throw e;
    }
  }

  async function write(dir, name, text) {
    const out = await (await dir.getFileHandle(name, { create: true })).createWritable();
    await out.write(text);
    await out.close();
  }

  const fileName = (suffix = "") => `ajanda-yedek-${Mantik.dayKey(new Date())}${suffix}.json`;

  async function allowed(ask) {
    const mode = { mode: "readwrite" };
    if ((await folder.queryPermission(mode)) === "granted") return true;
    if (!ask) return false;
    try {
      return (await folder.requestPermission(mode)) === "granted";
    } catch {
      return false; // Kullanıcı etkileşimi olmadan izin istenemez.
    }
  }

  // Yazma sürerken gelen değişiklikler tek seferde, en güncel haliyle yazılır.
  async function flush(ask) {
    if (!folder || running || paused) return;
    running = true;
    try {
      while (dirty) {
        if (!(await allowed(ask))) {
          paused = ask;
          onStatus("izin", folder.name);
          return;
        }
        dirty = false;
        const data = getData();
        if (data) await write(folder, fileName(), data);
      }
      onStatus("tamam", folder.name);
    } catch (e) {
      dirty = true;
      onStatus("hata", folder.name);
    } finally {
      running = false;
    }
  }

  function changed() {
    dirty = true;
    return flush(true);
  }

  // İzin bekleniyorsa izni ister, aksi halde klasör seçtirir.
  async function choose(needsPermission) {
    if (needsPermission && folder) {
      paused = false;
      return changed();
    }
    let picked;
    try {
      picked = await root.showDirectoryPicker({ id: "ajanda-yedek", mode: "readwrite" });
    } catch (e) {
      if (e.name !== "AbortError") onStatus("hata", "");
      return;
    }
    try {
      // Klasörde bugünün farklı bir yedeği varsa ezmeden önce kopyasını sakla.
      const old = await read(picked, fileName());
      if (old && old !== getData()) await write(picked, fileName(`-onceki-${Date.now()}`), old);
      await store("readwrite", (s) => s.put(picked, "klasor"));
    } catch {
      onStatus("hata", picked.name);
      return;
    }
    folder = picked;
    paused = false;
    try { localStorage.setItem(FOLDER_KEY, String(Date.now())); } catch {}
    return changed();
  }

  // Başka sekmede seçilen klasöre geçer. İlk yedeği seçimi yapan sekme yazar.
  async function folderChanged() {
    try {
      const saved = await store("readonly", (s) => s.get("klasor"));
      if (!saved) return;
      folder = saved;
      paused = false;
      onStatus((await allowed(false)) ? "tamam" : "izin", folder.name);
    } catch {
      onStatus("hata", "");
    }
  }

  async function init(options) {
    ({ getData, onStatus } = options);
    if (!supported) return onStatus("desteklenmiyor", "");
    root.addEventListener("storage", (e) => { if (e.key === FOLDER_KEY) folderChanged(); });
    try {
      const saved = await store("readonly", (s) => s.get("klasor"));
      if (!folder) folder = saved || null;
    } catch {}
    if (!folder) return onStatus("kapali", "");
    dirty = true;
    return flush(false);
  }

  root.Yedek = { init, changed, choose };
})(this);
