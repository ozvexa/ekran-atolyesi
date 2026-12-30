# Ekran Atölyem

İhtiyacınızı yazın, çalışan bir web ekranına dönüşsün. Atölye bu bilgisayarda, kendi Claude hesabınızla çalışır.

## Açmak

`atolye-baslat.cmd` dosyasına çift tıklayın. Sayfa tarayıcıda açılır; kullanırken siyah pencereyi kapatmayın.

Gerekenler: Windows, .NET 9 SDK ve oturum açılmış Claude Code.

Yaptığınız ekranı "Kullan" ile açın: verileri saklanır. Atölyenin içindeki görüntü yalnızca önizlemedir. "Kullan" ile açılan sayfa için de atölye penceresi açık olmalıdır.

## Nasıl çalışır

1. `is-analizi` isteğinizden gereksinimleri ve soruları çıkarır. "İnternetten araştır" işaretliyse önce arama yapar, bulduklarını kaynaklarıyla yazar.
2. `kontrol-ajani` analizi isteğinizle karşılaştırıp düzeltir.
3. `ekran-gelistirici` yanıtlarınıza göre ekranı yapar.
4. `kontrol-ajani` biten ekranı gereksinimlerle karşılaştırır. Kodu okur, ekranı çalıştırmaz.

## Klasörler

| Klasör | İçinde ne var |
|---|---|
| `atolye/` | Ekran Atölyesi uygulaması |
| `.claude/agents/` | Üç ajan |
| `ekranlar/` | Oluşturulan ekranlar: istek, analiz ve sürümler |
| `ekranlar/ajandam/` | Ajandam, günlük ajanda |

Ekranlar GitHub'a, atölyedeki "GitHub'a gönder" düğmesiyle gider. Ekranlara girilen veriler tarayıcıda kalır, bu depoya gelmez.

`acilista-baslat.ps1`, Ajandam'ı Windows açılışına ekler; `-Kaldir` ile geri alınır.

## Lisans

[MIT](LICENSE)
