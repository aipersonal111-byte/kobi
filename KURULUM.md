# Poise v4.2 – Bulut kurulumu (Google E-Tablolar + Apps Script)

## 1) Veritabanı (bir kez, ~5 dk)
1. Google Drive'da **yeni bir E-Tablo** açın (adı: Poise Veri).
2. **Uzantılar → Apps Script**. Açılan editörde varsayılan kodu silip `Code.gs` dosyasının tamamını yapıştırın.
3. En üstteki `var ANAHTAR = '...'` satırına **uzun, tahmin edilmesi zor bir parola** yazın (bunu Poise'a da gireceksiniz).
4. Üstteki fonksiyon listesinden **kurulum** seçip **▶ Çalıştır**. İzin isteyecek: Gelişmiş → (güvenli olmayan) projeye git → İzin ver.
   E-Tabloda 17 veri sekmesi + `_ayar` + `_Meta` otomatik açılır.
5. **Dağıt → Yeni dağıtım → ⚙ Web uygulaması**
   - Şu kullanıcı olarak çalıştır: **Ben**
   - Erişimi olanlar: **Herkes**
   - **Dağıt** → çıkan **Web uygulaması URL'sini** (`https://script.google.com/macros/s/…/exec`) kopyalayın.
   - Kodu sonradan değiştirirseniz: Dağıt → Dağıtımları yönet → kalem → Sürüm: *Yeni sürüm* (URL aynı kalır).

## 2) Poise'a bağlama
- `index.html`'i (çevrimiçi barındırma ya da dosya olarak) açın. İlk ekranda **URL** ve **Anahtar**'ı yapıştırıp *Bağlan*'a basın. Bu, her bilgisayarda bir kez yapılır.
- İsterseniz `index.html` içinde en üstteki `BULUT_URL` ve `BULUT_ANAHTAR` sabitlerine yazarsanız soru sorulmaz (dosya herkese açık barındırılıyorsa anahtarı dosyaya YAZMAYIN).
- Eski yerel veriniz bu bilgisayarda varsa ilk açılışta *"buluta aktarılsın mı?"* diye sorulur.

## 3) Günlük kullanım
Sağ üstte durum: *Veriler yükleniyor... → Kaydediliyor... → Güncel ✓ / Bağlantı Hatası!*  
Diğer kullanıcının kayıtları 30 sn'de bir otomatik gelir; hemen görmek için **↻ Listeyi Yenile**.
Bağlantı koparsa değişiklikler bekletilir ve otomatik yeniden denenir; sekmeyi kapatmaya çalışırsanız uyarır.

## 4) Otomatik gece yedeği (önerilir)
Apps Script'te fonksiyon listesinden **yedekKur**'u seçip ▶ Çalıştırın (Drive izni isteyecek, onaylayın).
Her gece 03:00'te Drive › **Poise Yedekleri** klasörüne `poise-yedek-TARİH.json` yazılır (son 30 tutulur).
Geri dönmek için: Poise → Ayarlar → Bulut & Veri → **Yedek dosyasından yükle** (dosyayı Drive'dan indirip seçin).
Code.gs'i güncellediyseniz: Dağıt → Dağıtımları yönet → kalem → Yeni sürüm.
