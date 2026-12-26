# Günlük Ajanda: Gereksinimler

Tarih: 2026-12-24

**Amaç:** Kullanıcının, bilgisayarı açılınca karşısına gelen kişisel bir web ajandasında günlük işlerini unutmadan takip etmesi.

| No | Gereksinim | Kabul kriterleri |
|---|---|---|
| G-01 | İş girişi | Kaydedilen iş listede görünür ve sayfa yeniden açıldığında korunur. Boş metin kaydedilmez, kullanıcı uyarılır. |
| G-02 | Günlük görünüm | Sayfa bugünün tarihiyle açılır. O güne ait ve o güne devreden işler listelenir. |
| G-03 | Üzerini çizme | Tamamlanan iş üstü çizili ve okunabilir görünür, listeden kaybolmaz. Durumu korunur. |
| G-04 | İşe not | Çizilmiş veya çizilmemiş her işe not eklenebilir. Notlu işler listede ayırt edilir. |
| G-05 | Güne not | Herhangi bir işe bağlı olmadan günün geneline not eklenebilir. Not o günle birlikte görünür. |
| G-06 | Kişisel kullanım | İş atama ve yönetici görünümü yoktur. Veriler sunucuya gönderilmez; tarayıcıda ve kullanıcının seçtiği yedek klasöründe tutulur. |
| G-07 | Otomatik devir | Gün değiştiğinde çizilmemiş işler notlarıyla birlikte bugüne taşınır. Çizilenler kendi gününde kalır. Bilgisayar günlerce kapalı kalsa da iş kaybolmaz. |
| G-08 | Açılışta gösterim | Kullanıcı Windows oturumu açtığında ajanda kendiliğinden açılır (bilgisayar başına bir kez kurulum gerekir). |
| G-09 | Web uygulaması | Uygulama tarayıcıda çalışır. |
| G-10 | Düzeltme | İş ve notlar düzenlenip silinebilir, çizgi geri alınabilir. |
| G-11 | Diğer günler | Geçmiş günler görüntülenebilir, ileri tarihe iş girilebilir. Geçmiş güne yeni iş eklenemez. |
| G-12 | Yedekleme | Tüm iş ve notlar tek dosyaya indirilebilir. Yedekten yükleme onay ister, mevcut kayıtların yerine geçer ve hemen ardından geri alınabilir. Geçersiz dosya kayıtları değiştirmez. |
| G-13 | Otomatik yedek | Klasör bir kez seçildikten sonra her değişiklik o klasöre, gün başına bir dosya olarak yazılır. Bu dosya, G-12'deki yedekten yükleme ile geri yüklenebilir. İzin yoksa veya yazılamazsa ekranda belirtilir. |

## Kararlar

- Tek bilgisayardan kullanılacak; giriş ekranı ve sunucu yok.
- Geçmişteki bir işin çizgisi kaldırılırsa iş, G-07 gereği bugüne taşınır.
