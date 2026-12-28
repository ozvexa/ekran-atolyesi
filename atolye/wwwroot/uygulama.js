(function () {
  const $ = (id) => document.getElementById(id);
  const adimlar = ["adimIstek", "adimBekle", "adimSoru", "adimEkran"];
  let analiz = null;
  let ekran = null; // { id, baslik, surum }
  let ekranlar = [];
  let istek = null; // Süren isteğin AbortController'ı
  let sayac;

  function goster(adim) {
    for (const a of adimlar) $(a).hidden = a !== adim;
    $("gecmisAlan").hidden = adim !== "adimEkran"; // Girişte galeri var.
    document.querySelector("header").classList.toggle("banner", adim === "adimIstek"); // Öteki adımlarda ince başlık kalır.
    window.scrollTo(0, 0);
  }

  async function cagir(yol, govde, sinyal) {
    let r;
    try {
      r = await fetch(yol, govde === undefined ? { signal: sinyal } : {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Atolye": "1" },
        body: JSON.stringify(govde),
        signal: sinyal,
      });
    } catch (e) {
      if (e.name === "AbortError") throw e;
      throw new Error("Atölyeye ulaşılamadı. atolye-baslat.cmd penceresinin açık olduğunu kontrol edin.");
    }
    const veri = await r.json().catch(() => null);
    if (!r.ok) throw new Error((veri && veri.hata) || "Beklenmeyen bir hata oluştu. Yeniden deneyin.");
    return veri;
  }

  // Çalışan ajanın talimat dosyasını bekleme ekranında gösterir. Gösterilemezse iş sürer.
  async function ajanGoster(ad) {
    const kutu = $("ajanMd");
    kutu.hidden = true;
    try {
      const { metin } = await cagir(`/api/ajan/${ad}`);
      kutu.querySelector("summary").textContent = `${ad}.md: çalışan ajanın talimatı`;
      kutu.querySelector("pre").textContent = metin;
      kutu.hidden = false;
    } catch { /* yalnızca bilgi amaçlı */ }
  }

  async function gereksinimGoster(yanitlar, tasarim) {
    try {
      const { metin } = await cagir("/api/md", { istek: $("istek").value, analiz, yanitlar, tasarim });
      $("bekleMd").querySelector("pre").textContent = metin;
      $("bekleMd").hidden = false;
    } catch { /* yalnızca bilgi amaçlı */ }
  }

  // Uzun işi bekleme ekranıyla çalıştırır; hata veya iptalde önceki adıma döner.
  async function bekleyerek(baslik, metin, donus, is) {
    $("hata").textContent = "";
    $("bekleBaslik").textContent = baslik;
    $("bekleMetin").textContent = metin;
    $("bekleMd").hidden = $("ajanMd").hidden = true;
    const basla = Date.now();
    const yaz = () => { $("saniye").textContent = `${Math.round((Date.now() - basla) / 1000)} sn`; };
    yaz();
    clearInterval(sayac);
    sayac = setInterval(yaz, 1000);
    goster("adimBekle");
    istek = new AbortController();
    try {
      await is(istek.signal);
    } catch (e) {
      goster(donus);
      if (e.name !== "AbortError") $("hata").textContent = e.message;
    } finally {
      clearInterval(sayac);
      istek = null;
    }
  }

  function sorulariCiz() {
    $("soruBaslik").textContent = analiz.sorular.length ? "Birkaç sorum var" : "İsteğiniz yeterince açık";
    $("ozet").textContent = analiz.sorular.length
      ? `${analiz.ozet} Boş bıraktıklarınız için en sade seçenek kullanılır.`
      : analiz.ozet;
    $("sorular").replaceChildren(...analiz.sorular.map((s, n) => {
      const alan = document.createElement("fieldset");
      const baslik = document.createElement("legend");
      baslik.textContent = s.soru;
      if (s.coklu) {
        const ipucu = document.createElement("small");
        ipucu.textContent = " Birden fazla seçebilirsiniz";
        baslik.append(ipucu);
      }
      const kutu = document.createElement("div");
      kutu.className = "secenekler";
      const diger = document.createElement("input");
      diger.type = "text";
      diger.placeholder = s.coklu ? "Eklemek istediğiniz" : "Başka bir yanıt yazın";
      diger.setAttribute("aria-label", `Başka yanıt: ${s.soru}`);
      for (const secenek of s.secenekler) {
        const etiket = document.createElement("label");
        const radyo = document.createElement("input");
        radyo.type = s.coklu ? "checkbox" : "radio";
        radyo.name = `soru${n}`;
        radyo.value = secenek;
        if (!s.coklu) radyo.onchange = () => { diger.value = ""; };
        etiket.append(radyo, secenek);
        kutu.append(etiket);
      }
      if (!s.coklu) diger.oninput = () => { for (const r of kutu.querySelectorAll("[type=radio]")) r.checked = false; };
      kutu.append(diger);
      alan.append(baslik, kutu);
      return alan;
    }));
    $("gereksinimler").replaceChildren(...analiz.gereksinimler.map((g) => {
      const li = document.createElement("li");
      const kriter = document.createElement("small");
      kriter.textContent = g.kriter;
      li.append(g.gereksinim, kriter);
      return li;
    }));
    const kaynaklar = analiz.kaynaklar;
    $("kaynakAlan").hidden = !kaynaklar;
    if (kaynaklar) {
      $("kaynakOzet").textContent = kaynaklar.length ? `İnternetten bulunanlar (${kaynaklar.length} kaynak)` : "İnternette işe yarar bir bilgi bulunamadı";
      $("kaynakAlan").open = kaynaklar.length > 0;
      $("kaynaklar").replaceChildren(...kaynaklar.map((k) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = k.adres; // Sunucu yalnızca http ve https adreslerini geçirir.
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = `${k.baslik} (${new URL(k.adres).hostname})`;
        li.append(k.bilgi, a);
        return li;
      }));
    }
    $("duzeltmeAlan").hidden = !analiz.duzeltmeler.length;
    $("duzeltmeler").replaceChildren(...analiz.duzeltmeler.map((d) => {
      const li = document.createElement("li");
      li.textContent = d;
      return li;
    }));
  }

  function tasarim() {
    if (!$("adimSoru").querySelector("[name=karar][value=ben]").checked) return "";
    const stil = $("adimSoru").querySelector("[name=stil]:checked").value;
    return `Stil: ${stil}\nAna renk: ${$("renk").value}\nNot: ${$("tasarimNotu").value.trim() || "yok"}`;
  }

  function yanitlar() {
    return [...$("sorular").children].map((alan, n) => {
      // Tek seçimli soruda seçenek ile yazılan yanıt zaten birbirini siler.
      const cevap = [...alan.querySelectorAll(":checked"), alan.querySelector("[type=text]")]
        .map((x) => x.value.trim()).filter(Boolean).join("; ");
      return { soru: analiz.sorular[n].soru, cevap };
    }).filter((y) => y.cevap);
  }

  const kullanAdresi = (e) => `http://${e.id}.localhost:${location.port}/`;

  function ekraniAc(e) {
    ekran = e;
    $("ekranBaslik").textContent = e.baslik;
    $("geri").hidden = e.surum < 2;
    $("kullan").href = kullanAdresi(e);
    $("indir").href = `/ekran/${e.id}?indir=true`;
    $("onizleme").src = `/ekran/${e.id}?s=${e.surum}-${Date.now()}`;
    location.hash = e.id; // Sayfa yenilenince aynı ekran açılır, geri tuşu girişe döner.
    goster("adimEkran");
    gecmisiYenile();
    $("ekranMd").open = false;
    $("ekranMd").querySelector("pre").textContent = "";
    $("kontrol").open = false;
    $("kontrolListe").replaceChildren();
    $("duzelt").hidden = true;
    $("kontrolEt").hidden = false;
    $("kontrolOzet").textContent = "Bu ekran henüz kontrol edilmedi";
  }

  // Ekran kullanılırken arkada çalışır; bu sırada ekran değişirse sonuç gösterilmez.
  async function kontrolEt() {
    const bu = ekran;
    $("kontrolEt").hidden = true;
    $("kontrolOzet").textContent = "Kontrol ajanı ekranı inceliyor…";
    try {
      const { sonuclar } = await cagir(`/api/ekran/${bu.id}/kontrol`, {});
      if (ekran !== bu) return;
      const eksik = sonuclar.filter((s) => s.durum === "karşılanmıyor");
      const tamam = sonuclar.filter((s) => s.durum === "karşılanıyor").length;
      $("kontrolOzet").textContent = `Kontrol: ${sonuclar.length} maddeden ${tamam} tanesi karşılanıyor` + (eksik.length ? `, ${eksik.length} eksik var` : "");
      $("kontrolListe").replaceChildren(...sonuclar.map((s) => {
        const li = document.createElement("li");
        const aciklama = document.createElement("small");
        aciklama.textContent = s.aciklama;
        const durum = document.createElement("strong");
        durum.textContent = ` (${s.durum})`;
        if (s.durum === "karşılanmıyor") durum.className = "kotu";
        li.append(s.gereksinim, durum, aciklama);
        return li;
      }));
      $("duzelt").hidden = !eksik.length;
      $("duzelt").onclick = () => degistir("Kontrolde bulunan şu eksikleri gider:\n" + eksik.map((s) => `- ${s.gereksinim}: ${s.aciklama}`).join("\n"));
      $("kontrol").open = eksik.length > 0;
    } catch (e) {
      if (ekran !== bu) return;
      $("kontrolOzet").textContent = `Kontrol tamamlanamadı: ${e.message}`;
      $("kontrolEt").hidden = false;
      $("kontrol").open = true;
    }
  }

  async function gecmisiYenile() {
    try {
      ekranlar = await cagir("/api/ekranlar");
      $("gecmis").replaceChildren(new Option("Yeni ekran oluştur", ""), new Option("Ajandam", "ajanda"),
        ...ekranlar.map((e) => new Option(e.baslik, e.id)));
      $("gecmis").value = ekran ? ekran.id : "";
      galeriyiCiz();
    } catch (e) {
      $("hata").textContent = e.message;
    }
    githubDurumu();
  }

  async function githubDurumu() {
    try {
      const { bekleyen, gonderilecek } = await cagir("/api/github");
      $("github").hidden = !bekleyen && !gonderilecek;
      $("githubDurum").textContent = bekleyen ? `${bekleyen} ekranda gönderilmemiş değişiklik var`
        : gonderilecek ? "Gönderilmeyi bekleyen kayıt var" : "Hepsi GitHub'da";
    } catch (e) {
      $("github").hidden = true;
      $("githubDurum").textContent = e.message;
    }
  }

  async function adlandir(e) {
    const ad = prompt("Ekranın yeni adı:", e.baslik);
    if (ad === null || !ad.trim() || ad.trim() === e.baslik) return;
    try {
      const { baslik } = await cagir(`/api/ekran/${e.id}/ad`, { ad });
      $("hata").textContent = "";
      if (ekran && ekran.id === e.id) {
        ekran.baslik = baslik; // Aynı nesne kalır: süren kontrolün sonucu kaybolmaz.
        $("ekranBaslik").textContent = baslik;
        $("ekranMd").open = false;
      }
      await gecmisiYenile();
    } catch (h) {
      $("hata").textContent = h.message;
    }
  }

  async function sil(e) {
    if (!confirm(`"${e.baslik}" silinsin mi? Bilgisayarınızın Geri Dönüşüm Kutusu'na taşınır.`)) return;
    try {
      await cagir(`/api/ekran/${e.id}/sil`, {});
      $("hata").textContent = "";
      if (ekran && ekran.id === e.id) giriseDon();
      await gecmisiYenile();
    } catch (h) {
      $("hata").textContent = h.message;
    }
  }

  function kart(baslik, aciklama, gorsel, tikla) {
    const k = document.createElement("button");
    k.className = "kart";
    const ad = document.createElement("strong");
    ad.textContent = baslik;
    const alt = document.createElement("span");
    alt.textContent = aciklama;
    k.append(gorsel, ad, alt);
    k.onclick = tikla;
    return k;
  }

  function galeriyiCiz() {
    const kapak = document.createElement("span");
    kapak.className = "gorsel kapak";
    kapak.textContent = "Ajandam";
    kapak.setAttribute("aria-hidden", "true");
    $("galeri").replaceChildren(
      kart("Ajandam", "Günlük işler ve notlar, ayrı sekmede açılır", kapak, ajandayiAc),
      ...ekranlar.map((e) => {
        const gorsel = document.createElement("span");
        gorsel.className = "gorsel";
        gorsel.inert = true;
        const f = document.createElement("iframe");
        f.loading = "lazy";
        f.tabIndex = -1;
        f.title = "";
        f.setAttribute("sandbox", "allow-scripts");
        f.src = `/ekran/${e.id}?s=${e.surum}`;
        gorsel.append(f);
        const [, y, a, g] = e.id.match(/^(\d{4})(\d\d)(\d\d)/);
        const tarih = new Date(y, a - 1, g).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
        const kutu = document.createElement("div");
        const isler = document.createElement("div");
        isler.className = "kartIsleri";
        const kullan = document.createElement("a");
        kullan.textContent = "Kullan";
        kullan.href = kullanAdresi(e);
        kullan.target = "_blank";
        kullan.rel = "noopener";
        kullan.setAttribute("aria-label", `Kullan: ${e.baslik}`);
        isler.append(kullan);
        for (const [yazi, is] of [["Yeniden adlandır", adlandir], ["Sil", sil]]) {
          const b = document.createElement("button");
          b.textContent = yazi;
          b.setAttribute("aria-label", `${yazi}: ${e.baslik}`);
          b.onclick = () => is(e);
          isler.append(b);
        }
        kutu.append(kart(e.baslik, tarih, gorsel, () => ekraniAc(e)), isler);
        return kutu;
      }));
  }

  async function ajandayiAc() {
    $("hata").textContent = "";
    try {
      await cagir("/api/ajanda/ac", {});
    } catch (e) {
      $("hata").textContent = e.message;
    }
  }

  function giriseDon() {
    ekran = null;
    $("hata").textContent = "";
    if (location.hash) history.pushState(null, "", location.pathname);
    goster("adimIstek");
  }

  // Adres çubuğundaki ekranı açar; ekran yoksa girişe döner.
  function adreseGit() {
    if (istek) return;
    const id = location.hash.slice(1);
    if (ekran && ekran.id === id) return;
    const e = ekranlar.find((x) => x.id === id);
    if (e) ekraniAc(e); else giriseDon();
  }

  async function analizEt(sinyal) {
    const arastir = $("arastir").checked;
    if (arastir) {
      $("bekleBaslik").textContent = "İnternetten araştırılıyor";
      $("bekleMetin").textContent = "İş analizi ajanı arama yapıp sayfaları okuyor, sonra gereksinimleri çıkaracak. Birkaç dakika sürebilir.";
    }
    ajanGoster("is-analizi");
    analiz = await cagir("/api/analiz", { istek: $("istek").value, arastir }, sinyal);
    $("bekleBaslik").textContent = "Analiz kontrol ediliyor";
    $("bekleMetin").textContent = "Kontrol ajanı, gereksinimlerin isteğinizi tam karşıladığına bakıyor.";
    ajanGoster("kontrol-ajani");
    gereksinimGoster([], "");
    analiz = await cagir("/api/analiz/kontrol", { istek: $("istek").value, analiz }, sinyal);
  }

  async function olustur(cevaplar, tasarimKarari, sinyal) {
    $("bekleBaslik").textContent = "Ekranınız hazırlanıyor";
    $("bekleMetin").textContent = "Ekran geliştirici ajan çalışıyor. Bu adım birkaç dakika sürebilir, sayfayı kapatmayın.";
    ajanGoster("ekran-gelistirici");
    gereksinimGoster(cevaplar, tasarimKarari);
    ekraniAc(await cagir("/api/ekran", { istek: $("istek").value, analiz, yanitlar: cevaplar, tasarim: tasarimKarari }, sinyal));
    $("ekranBaslik").focus();
    kontrolEt();
  }

  const analizMetni = ["İsteğiniz inceleniyor", "İş analizi ajanı gereksinimleri ve soruları çıkarıyor."];

  $("istekForm").onsubmit = (e) => {
    e.preventDefault();
    bekleyerek(...analizMetni, "adimIstek", async (sinyal) => {
      await analizEt(sinyal);
      sorulariCiz();
      goster("adimSoru");
      $("soruBaslik").focus();
    });
  };
  $("sorusuz").onclick = () => {
    if (!$("istekForm").reportValidity()) return;
    bekleyerek(...analizMetni, "adimIstek", async (sinyal) => {
      await analizEt(sinyal);
      await olustur([], "", sinyal);
    });
  };
  $("adimSoru").onsubmit = (e) => {
    e.preventDefault();
    const cevaplar = yanitlar();
    const tasarimKarari = tasarim();
    bekleyerek("", "", "adimSoru", (sinyal) => olustur(cevaplar, tasarimKarari, sinyal));
  };
  $("istegeDon").onclick = () => { goster("adimIstek"); $("istek").focus(); };
  $("iptal").onclick = () => { if (istek) istek.abort(); };

  for (const r of document.querySelectorAll("[name=karar]")) {
    r.onchange = () => { $("tasarimSecim").hidden = r.value !== "ben"; };
  }
  $("kontrolEt").onclick = kontrolEt;
  $("adlandir").onclick = () => adlandir(ekran);
  $("sil").onclick = () => sil(ekran);
  $("ekranMd").ontoggle = async () => {
    if (!$("ekranMd").open) return;
    const bu = ekran;
    const pre = $("ekranMd").querySelector("pre");
    try {
      const { metin } = await cagir(`/api/ekran/${bu.id}/md`);
      if (ekran === bu) pre.textContent = metin;
    } catch (e) {
      if (ekran === bu) pre.textContent = e.message;
    }
  };
  $("github").onclick = async () => {
    $("hata").textContent = "";
    $("github").disabled = true;
    $("githubDurum").textContent = "Gönderiliyor…";
    try {
      await cagir("/api/github/gonder", {});
    } catch (e) {
      $("hata").textContent = e.message;
    }
    $("github").disabled = false;
    githubDurumu();
  };

  function degistir(degisiklik) {
    return bekleyerek("Değişiklik uygulanıyor", "Bu adım birkaç dakika sürebilir. Sayfayı kapatmayın.", "adimEkran", async (sinyal) => {
      ajanGoster("ekran-gelistirici");
      const sonuc = await cagir(`/api/ekran/${ekran.id}/degistir`, { degisiklik }, sinyal);
      $("degisiklik").value = "";
      ekraniAc({ ...ekran, surum: sonuc.surum });
      kontrolEt();
    });
  }
  $("degistir").onsubmit = (e) => { e.preventDefault(); degistir($("degisiklik").value); };
  $("geri").onclick = async () => {
    try {
      const sonuc = await cagir(`/api/ekran/${ekran.id}/geri`, {});
      $("hata").textContent = "";
      ekraniAc({ ...ekran, surum: sonuc.surum });
    } catch (e) {
      $("hata").textContent = e.message;
    }
  };
  $("yeni").onclick = () => {
    if (istek) return; // Süren iş önce "Vazgeç" ile durdurulur.
    giriseDon();
  };
  // Girişteki örnekler: ilk üçü açılışta görünür, "Değiştir" rastgele üç tane daha getirir.
  const ORNEKLER = [
    ["Randevu defteri", "Kuaför salonum için randevu ekranı. Müşterinin adını, saatini ve yapılacak işlemi yazayım, günün randevularını sırayla göreyim."],
    ["Stok takibi", "Küçük dükkanım için stok ekranı. Ürünleri ve adetlerini gireyim, azalan ürünler dikkat çeksin."],
    ["Gider defteri", "Aylık ev giderlerimi yazacağım bir ekran. Gideri türüyle gireyim, ay sonunda nereye ne kadar gittiğini göreyim."],
    ["Sipariş takibi", "Evden yaptığım pastalar için sipariş ekranı. Müşteriyi, ürünü ve teslim gününü yazayım, yaklaşan teslimler üstte dursun."],
    ["Veresiye defteri", "Bakkalım için veresiye ekranı. Müşterinin borcunu ve ödemesini yazayım, kimin ne kadar borcu kaldığını göreyim."],
    ["Alışveriş listesi", "Ev için alışveriş listesi. Alınacakları reyonlara göre ekleyeyim, aldıklarımı işaretleyeyim."],
    ["Aidat takibi", "Apartman yöneticisiyim, aidat ekranı istiyorum. Daireleri gireyim, bu ay kimin ödeyip kimin ödemediğini göreyim."],
    ["Servis kayıtları", "Tamir atölyem için servis ekranı. Gelen cihazı, arızasını ve sahibini yazayım, durumunu bekliyor, onarıldı, teslim edildi diye değiştireyim."],
    ["Öğrenci yoklaması", "Kursum için yoklama ekranı. Öğrencileri bir kez gireyim, her ders gelenleri işaretleyeyim, devamsızlığı çok olanları göreyim."],
    ["Araç bakımı", "Arabamın bakım ekranı. Yapılan işlemi, kilometreyi ve ücreti yazayım, sıradaki bakımın ne zaman olduğunu göreyim."],
    ["İzin takibi", "Küçük ekibim için izin ekranı. Çalışanların izin günlerini gireyim, kimin kaç gün izni kaldığını göreyim."],
    ["Kitap listesi", "Okuduğum kitaplar için bir ekran. Kitabı, yazarını ve puanımı yazayım, okuyacaklarımı ayrı listede tutayım."],
    ["Teklif hazırlama", "Boya badana işim için teklif ekranı. Yapılacak işleri, miktarı ve birim fiyatı gireyim, toplamı hesaplasın, yazdırabileyim."],
    ["Alışkanlık takibi", "Günlük alışkanlıklarım için bir ekran. Su içmek, yürümek gibi hedefler ekleyeyim, her gün işaretleyeyim, kaç gün aksatmadığımı göreyim."],
    ["Etkinlik davetlileri", "Düğünümüz için davetli ekranı. Davetlileri ve kişi sayısını gireyim, gelecekleri işaretleyeyim, toplam kişi sayısını göreyim."],
  ];
  function karistir(dizi) {
    for (let i = dizi.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [dizi[i], dizi[k]] = [dizi[k], dizi[i]];
    }
    return dizi;
  }
  let gorunenOrnekler = ORNEKLER.slice(0, 3);
  let kalanOrnekler = karistir(ORNEKLER.slice(3));
  function ornekleriGoster() {
    $("ornekler").replaceChildren(...gorunenOrnekler.map(([ad, metin]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = ad;
      b.onclick = () => { $("istek").value = metin; $("istek").focus(); };
      return b;
    }));
  }
  $("ornekDegistir").onclick = () => {
    // Hepsi görülmeden örnek tekrarlanmaz; yeni turda da ekrandakiler hemen geri gelmez.
    if (kalanOrnekler.length < 3) {
      kalanOrnekler = karistir(ORNEKLER.filter((o) => !gorunenOrnekler.includes(o))).concat(gorunenOrnekler);
    }
    gorunenOrnekler = kalanOrnekler.splice(0, 3);
    ornekleriGoster();
  };
  ornekleriGoster();
  $("gecmis").onchange = () => {
    const id = $("gecmis").value;
    if (id === "ajanda") {
      $("gecmis").value = ekran.id;
      ajandayiAc();
    } else if (id) {
      $("hata").textContent = "";
      ekraniAc(ekranlar.find((e) => e.id === id));
    } else {
      $("istek").value = "";
      $("arastir").checked = false;
      giriseDon();
    }
  };
  window.addEventListener("hashchange", adreseGit);
  window.addEventListener("popstate", adreseGit);

  gecmisiYenile().then(() => { if (location.hash) adreseGit(); });
})();
