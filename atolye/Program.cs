// Ekran Atölyesi: sayfadaki isteği is-analizi, kontrol-ajani ve ekran-gelistirici ajanlarına iletir.
// Ajanlar bu bilgisayardaki Claude Code ile çalışır; yalnızca bu bilgisayardan erişilir.
using System.ComponentModel;
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

const int EnUzunIstek = 8000;
const string AnalizAlanlari = """
"baslik":{"type":"string"},"ozet":{"type":"string"},
"gereksinimler":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["no","gereksinim","kriter"],"properties":{"no":{"type":"string"},"gereksinim":{"type":"string"},"kriter":{"type":"string"}}}},
"sorular":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["soru","secenekler"],"properties":{"soru":{"type":"string"},"secenekler":{"type":"array","items":{"type":"string"}}}}}
""";
const string AnalizSemasi = """{"type":"object","additionalProperties":false,"required":["baslik","ozet","gereksinimler","sorular"],"properties":{""" + AnalizAlanlari + "}}";
const string AnalizKontrolSemasi = """{"type":"object","additionalProperties":false,"required":["baslik","ozet","gereksinimler","sorular","duzeltmeler"],"properties":{"duzeltmeler":{"type":"array","items":{"type":"string"}},""" + AnalizAlanlari + "}}";
const string EkranKontrolSemasi = """
{"type":"object","additionalProperties":false,"required":["sonuclar"],"properties":{"sonuclar":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["gereksinim","durum","aciklama"],"properties":{"gereksinim":{"type":"string"},"durum":{"enum":["karşılanıyor","karşılanmıyor","anlaşılamıyor"]},"aciklama":{"type":"string"}}}}}}
""";

var Adres = $"http://127.0.0.1:{Environment.GetEnvironmentVariable("ATOLYE_PORT") ?? "5175"}";
var kok = KokuBul();
var ekranlar = Path.Combine(kok, "ekranlar");
Directory.CreateDirectory(ekranlar);

var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    ContentRootPath = Path.Combine(kok, "atolye"),
});
builder.WebHost.UseUrls(Adres);
builder.Logging.SetMinimumLevel(LogLevel.Warning);
var app = builder.Build();

// Başka sitelerin bu adrese istek göndererek ajan çalıştırmasını engeller.
app.Use(async (ctx, next) =>
{
    var yerel = ctx.Request.Host.Value == new Uri(Adres).Authority;
    var guvenli = HttpMethods.IsGet(ctx.Request.Method) || ctx.Request.Headers["X-Atolye"] == "1";
    if (!yerel || !guvenli) { ctx.Response.StatusCode = 403; return; }
    try { await next(); }
    catch (AjanHatasi e) when (!ctx.Response.HasStarted)
    {
        ctx.Response.StatusCode = 502;
        await ctx.Response.WriteAsJsonAsync(new { hata = e.Message });
    }
    catch (OperationCanceledException) when (ctx.RequestAborted.IsCancellationRequested) { }
});
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapPost("/api/analiz", async (AnalizIstegi g, CancellationToken iptal) =>
{
    if (Gecersiz(g.Istek)) return Hata("İsteğinizi yazın (en fazla 8000 karakter).");
    var girdi = $"""
    Aşağıdaki talebi analiz et. Talep, tarayıcıda çalışan tek sayfalık bir ekrana dönüştürülecek; sunucu veya dış sistem yok.
    - baslik: ekran için 2-4 kelimelik ad.
    - ozet: amaç, tek cümle.
    - gereksinimler: G-01, G-02... ve kabul kriterleri. En fazla 8.
    - sorular: yalnızca yanıtı ekranı gerçekten değiştirecek olanlar, en fazla 4, önem sırasıyla. Yazılım bilmeyen birinin anlayacağı dille sor. Her birine 2-4 kısa hazır yanıt ekle. Talep yeterince açıksa boş bırak. Renk, stil gibi görünüm sorularını sorma, onlar ayrıca soruluyor.

    <talep>
    {g.Istek}
    </talep>
    """;
    return Results.Json(await YapiliCalistir("is-analizi", girdi, AnalizSemasi, iptal));
});

// Analiz, kullanıcıya gösterilmeden önce istekle karşılaştırılıp düzeltilir.
app.MapPost("/api/analiz/kontrol", async (KontrolIstegi g, CancellationToken iptal) =>
{
    if (Gecersiz(g.Istek) || g.Analiz is null) return Hata("Önce ne istediğinizi yazın.");
    var girdi = $"""
    Analiz kontrolü yap. Ekran tarayıcıda çalışan tek sayfa olacak; sunucu veya dış sistem yok.
    Düzeltilmiş analizin tamamını ver: en fazla 8 gereksinim, en fazla 4 soru, her soruya 2-4 kısa hazır yanıt. Görünüm sorusu ekleme.
    - duzeltmeler: yaptığın her değişiklik, birer kısa cümle. Değişiklik yoksa boş.

    <istek>
    {g.Istek}
    </istek>
    <analiz>
    {Yaz(g.Analiz)}
    </analiz>
    """;
    return Results.Json(await YapiliCalistir("kontrol-ajani", girdi, AnalizKontrolSemasi, iptal));
});

app.MapPost("/api/ekran", async (EkranIstegi g, CancellationToken iptal) =>
{
    if (Gecersiz(g.Istek) || g.Analiz is null) return Hata("Önce ne istediğinizi yazın.");
    if (g.Tasarim?.Length > EnUzunIstek) return Hata("Tasarım notu çok uzun.");
    var girdi = $"""
    <istek>
    {g.Istek}
    </istek>
    <analiz>
    {Yaz(g.Analiz)}
    </analiz>
    <yanitlar>
    {(g.Yanitlar is { Count: > 0 } ? Yaz(g.Yanitlar) : "Kullanıcı soru yanıtlamadı.")}
    </yanitlar>
    <tasarim>
    {(string.IsNullOrWhiteSpace(g.Tasarim) ? "Tasarım kararı sana ait." : g.Tasarim)}
    </tasarim>
    Bu ekranı yap.
    """;
    var html = await HtmlUret(girdi, iptal);
    var baslik = (string?)g.Analiz["baslik"] ?? "Ekran";
    var id = $"{DateTime.Now:yyyyMMdd-HHmmss}-{Guid.NewGuid().ToString("N")[..4]}";
    var klasor = Directory.CreateDirectory(Path.Combine(ekranlar, id)).FullName;
    await File.WriteAllTextAsync(Path.Combine(klasor, "surum-001.html"), html);
    await File.WriteAllTextAsync(Path.Combine(klasor, "bilgi.json"),
        Yaz(new { baslik, istek = g.Istek, analiz = g.Analiz, yanitlar = g.Yanitlar, tasarim = g.Tasarim }));
    return Results.Json(new { id, baslik, surum = 1 });
});

app.MapPost("/api/ekran/{id}/degistir", async (string id, DegisiklikIstegi g, CancellationToken iptal) =>
{
    if (Surumler(id) is not { Length: > 0 } surumler) return Results.NotFound();
    if (Gecersiz(g.Degisiklik)) return Hata("Ne değişsin, yazın.");
    var girdi = $"""
    <mevcut-ekran>
    {await File.ReadAllTextAsync(surumler[^1], iptal)}
    </mevcut-ekran>
    <degisiklik-istegi>
    {g.Degisiklik}
    </degisiklik-istegi>
    Değişikliği uygula.
    """;
    var html = await HtmlUret(girdi, iptal);
    var no = surumler.Length + 1;
    await File.WriteAllTextAsync(Path.Combine(ekranlar, id, $"surum-{no:000}.html"), html);
    await File.WriteAllTextAsync(DegisiklikYolu(id, no), g.Degisiklik);
    return Results.Json(new { id, surum = no });
});

// Biten ekranı gereksinimler ve sonradan istenen değişikliklerle karşılaştırır.
app.MapPost("/api/ekran/{id}/kontrol", async (string id, CancellationToken iptal) =>
{
    if (Surumler(id) is not { Length: > 0 } surumler) return Results.NotFound();
    var degisiklikler = Enumerable.Range(2, surumler.Length - 1).Select(n => DegisiklikYolu(id, n))
        .Where(File.Exists).Select(y => "- " + File.ReadAllText(y));
    var girdi = $"""
    Sonuç kontrolü yap: her gereksinim ve her değişiklik isteği için bir satır. Çelişirlerse sonraki değişiklik isteği geçerlidir.
    Kullanıcı yazılım bilmiyor: aciklama tek kısa cümle olsun, kod terimi kullanma.
    localStorage önizlemede bilerek kapalıdır, indirilen dosyada çalışır; bunu hata sayma.

    <istek-ve-gereksinimler>
    {await File.ReadAllTextAsync(Path.Combine(ekranlar, id, "bilgi.json"), iptal)}
    </istek-ve-gereksinimler>
    <degisiklik-istekleri>
    {string.Join("\n", degisiklikler)}
    </degisiklik-istekleri>
    <ekran>
    {await File.ReadAllTextAsync(surumler[^1], iptal)}
    </ekran>
    """;
    return Results.Json(await YapiliCalistir("kontrol-ajani", girdi, EkranKontrolSemasi, iptal));
});

// Son sürümü siler; ilk sürüm her zaman kalır.
app.MapPost("/api/ekran/{id}/geri", (string id) =>
{
    if (Surumler(id) is not { Length: > 1 } surumler) return Hata("Geri alınacak değişiklik yok.");
    File.Delete(surumler[^1]);
    File.Delete(DegisiklikYolu(id, surumler.Length));
    return Results.Json(new { id, surum = surumler.Length - 1 });
});

app.MapGet("/api/ekranlar", () => Directory.GetDirectories(ekranlar)
    .Select(d => Path.GetFileName(d)!)
    .Where(id => Surumler(id) is { Length: > 0 } && File.Exists(Path.Combine(ekranlar, id, "bilgi.json")))
    .OrderDescending(StringComparer.Ordinal)
    .Select(id => new
    {
        id,
        baslik = (string?)JsonNode.Parse(File.ReadAllText(Path.Combine(ekranlar, id, "bilgi.json")))?["baslik"] ?? id,
        surum = Surumler(id)!.Length,
    }));

// Ajandam kendi dosyasından açılır: kayıtları tarayıcıda o adrese bağlıdır, buradan sunulsa boş görünürdü.
app.MapPost("/api/ajanda/ac", () =>
{
    var dosya = Path.Combine(ekranlar, "ajandam", "index.html");
    if (!File.Exists(dosya)) return Hata("Ajandam bulunamadı: ekranlar/ajandam klasörü yerinde değil.");
    Process.Start(new ProcessStartInfo(dosya) { UseShellExecute = true });
    return Results.Json(new { acildi = true });
});

app.MapGet("/ekran/{id}", (string id, bool? indir, HttpContext ctx) =>
{
    if (Surumler(id) is not { Length: > 0 } surumler) return Results.NotFound();
    // Üretilen sayfa yalıtılır: atölyeye, ağa ve öteki ekranların verisine erişemez.
    ctx.Response.Headers.ContentSecurityPolicy =
        "sandbox allow-scripts allow-forms allow-modals allow-downloads; default-src 'none'; " +
        "script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; form-action 'none'";
    ctx.Response.Headers.CacheControl = "no-store";
    return Results.File(surumler[^1], "text/html; charset=utf-8", indir == true ? $"ekran-{id}.html" : null);
});

try { await app.StartAsync(); }
catch (IOException)
{
    Console.WriteLine("Atölye zaten açık görünüyor, sayfa açılıyor.");
    SayfayiAc();
    return;
}
Console.WriteLine($"Ekran Atölyesi çalışıyor: {Adres}\nKapatmak için bu pencereyi kapatın.");
SayfayiAc();
await app.WaitForShutdownAsync();

void SayfayiAc()
{
    if (!args.Contains("--sessiz")) Process.Start(new ProcessStartInfo(Adres) { UseShellExecute = true });
}

string[]? Surumler(string id)
{
    if (!Regex.IsMatch(id, @"\A\d{8}-\d{6}-[0-9a-f]{4}\z")) return null;
    var klasor = Path.Combine(ekranlar, id);
    if (!Directory.Exists(klasor)) return null;
    return [.. Directory.GetFiles(klasor, "surum-*.html").Order(StringComparer.Ordinal)];
}

string DegisiklikYolu(string id, int no) => Path.Combine(ekranlar, id, $"degisiklik-{no:000}.txt");

async Task<JsonObject> YapiliCalistir(string ajan, string girdi, string sema, CancellationToken iptal) =>
    (await AjanCalistir(ajan, girdi, sema, iptal))["structured_output"] as JsonObject
    ?? throw new AjanHatasi("Ajanın yanıtı beklenen biçimde gelmedi. Yeniden deneyin.");

async Task<string> HtmlUret(string girdi, CancellationToken iptal)
{
    var metin = (string?)(await AjanCalistir("ekran-gelistirici", girdi, null, iptal))["result"] ?? "";
    var bas = metin.IndexOf("<!DOCTYPE html", StringComparison.OrdinalIgnoreCase);
    var son = metin.LastIndexOf("</html>", StringComparison.OrdinalIgnoreCase);
    if (bas < 0 || son < bas) throw new AjanHatasi("Ekran eksik geldi. Yeniden deneyin veya isteği sadeleştirin.");
    return metin[bas..(son + "</html>".Length)];
}

// Ajana araç verilmez: yalnızca gelen metni işler, dosyalara ve komutlara erişemez.
async Task<JsonNode> AjanCalistir(string ajan, string girdi, string? sema, CancellationToken iptal)
{
    var bilgi = new ProcessStartInfo("claude")
    {
        WorkingDirectory = kok,
        RedirectStandardInput = true,
        RedirectStandardOutput = true,
        RedirectStandardError = true,
        StandardInputEncoding = new UTF8Encoding(false),
        StandardOutputEncoding = Encoding.UTF8,
        StandardErrorEncoding = Encoding.UTF8,
        CreateNoWindow = true,
    };
    string[] secenekler = ["-p", "--agent", ajan, "--output-format", "json", "--tools", "",
        "--strict-mcp-config", "--no-session-persistence"];
    foreach (var s in secenekler) bilgi.ArgumentList.Add(s);
    if (sema is not null) { bilgi.ArgumentList.Add("--json-schema"); bilgi.ArgumentList.Add(sema); }

    using var sure = CancellationTokenSource.CreateLinkedTokenSource(iptal);
    sure.CancelAfter(TimeSpan.FromMinutes(10));
    Process surec;
    try { surec = Process.Start(bilgi)!; }
    catch (Win32Exception) { throw new AjanHatasi("Claude Code bulunamadı. Kurulu olduğunu kontrol edin."); }
    using (surec)
    {
        try
        {
            var cikti = surec.StandardOutput.ReadToEndAsync(sure.Token);
            var hata = surec.StandardError.ReadToEndAsync(sure.Token);
            await surec.StandardInput.WriteAsync(girdi.AsMemory(), sure.Token);
            surec.StandardInput.Close();
            await surec.WaitForExitAsync(sure.Token);
            JsonNode? sonuc = null;
            try { sonuc = JsonNode.Parse(await cikti); } catch (JsonException) { }
            if (sonuc is null || (bool?)sonuc["is_error"] == true)
            {
                var neden = (string?)sonuc?["result"] ?? await hata;
                Console.Error.WriteLine($"[{ajan}] {neden}");
                throw new AjanHatasi($"Ajan çalışamadı: {(neden.Length > 300 ? neden[..300] : neden)}");
            }
            return sonuc;
        }
        catch (OperationCanceledException) when (!iptal.IsCancellationRequested)
        {
            throw new AjanHatasi("İşlem 10 dakikayı aştı ve durduruldu.");
        }
        finally
        {
            if (!surec.HasExited) surec.Kill(entireProcessTree: true);
        }
    }
}

static bool Gecersiz(string? metin) => string.IsNullOrWhiteSpace(metin) || metin.Length > EnUzunIstek;
static IResult Hata(string mesaj) => Results.Json(new { hata = mesaj }, statusCode: 400);
static string Yaz(object deger) => JsonSerializer.Serialize(deger, new JsonSerializerOptions
{
    WriteIndented = true,
    Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
});

static string KokuBul()
{
    foreach (var bas in new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory })
        for (var d = new DirectoryInfo(bas); d is not null; d = d.Parent)
            if (File.Exists(Path.Combine(d.FullName, ".claude", "agents", "is-analizi.md"))) return d.FullName;
    throw new InvalidOperationException("is-analizi ajanı bulunamadı. Uygulamayı proje klasöründen başlatın.");
}

record AnalizIstegi(string? Istek);
record KontrolIstegi(string? Istek, JsonObject? Analiz);
record Yanit(string Soru, string Cevap);
record EkranIstegi(string? Istek, JsonObject? Analiz, List<Yanit>? Yanitlar, string? Tasarim);
record DegisiklikIstegi(string? Degisiklik);
class AjanHatasi(string mesaj) : Exception(mesaj);
