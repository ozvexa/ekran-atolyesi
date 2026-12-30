# Ekran Atölyem

İhtiyacınızı yazın, çalışan bir web ekranına dönüşsün. Atölye bu bilgisayarda, kendi Claude hesabınızla çalışır.

![Giriş sayfası: istek kutusunda bir kuaför salonu için randevu ekranı isteği yazıyor](gorseller/giris.png)

Atölye, belirsiz kalan noktaları size sorar:

![Sorular sayfası: randevuların günü, çalışan sayısı ve çakışan saatler soruluyor](gorseller/sorular.png)

Yukarıdaki istekten çıkan ekran, örnek kayıtlarla:

![Oluşan randevu defteri: günün dört randevusu saat sırasıyla listeleniyor](gorseller/kullan.png)

## Kurulum

Windows gerekir. Claude Code ücretsiz Claude planında yoktur; Pro, Max, Team gibi ücretli bir plan veya Console hesabı gerekir. Ekran oluşturmak bu hesabın kullanımından harcar.

1. PowerShell'i açıp gerekli programları kurun:

   ```powershell
   winget install Microsoft.DotNet.SDK.9
   winget install Git.Git
   winget install Anthropic.ClaudeCode
   ```

2. PowerShell'i kapatıp yeniden açın, `claude` yazın ve tarayıcıda hesabınızla oturum açın. Oturum açılınca `/exit` yazıp çıkın.

3. Projeyi indirin:

   ```powershell
   git clone https://github.com/ozvexa/ekran-atolyesi.git
   ```

4. İnen `ekran-atolyesi` klasöründeki `atolye-baslat.cmd` dosyasına çift tıklayın. İlk açılış biraz daha uzun sürer.

"GitHub'a gönder" düğmesi yalnızca yazma izniniz olan depoda çalışır. Kullanmak isterseniz önce projeyi GitHub'da kendi hesabınıza kopyalayın (Fork) ve 3. adımda kendi kopyanızın adresini yazın. Herkese açık bir depoya gönderdiğiniz ekranları, isteğinizi ve yanıtlarınızı herkes görebilir.

## Açmak

`atolye-baslat.cmd` dosyasına çift tıklayın. Sayfa tarayıcıda açılır; kullanırken siyah pencereyi kapatmayın.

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
| `gorseller/` | Bu sayfadaki ekran görüntüleri |

Ekranlar GitHub'a, atölyedeki "GitHub'a gönder" düğmesiyle gider. Ekranlara girilen veriler tarayıcıda kalır, bu depoya gelmez.

`acilista-baslat.ps1`, Ajandam'ı Windows açılışına ekler; `-Kaldir` ile geri alınır.

## Lisans

[MIT](LICENSE)
