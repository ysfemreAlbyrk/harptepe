# Arşiv — oyun dışı belgeler

Oyunun kodu dışında, geliştirme sırasında üretilen belgeler. Videolar burada yok.

| Klasör | İçerik |
|---|---|
| `sunum/sunum.html` + `img/` | Oyunun ekran görüntüleriyle anlatıldığı sunum (tarayıcıda aç) |
| `sunum/Harptepe-Kilavuz/kilavuz.html` | Aşama aşama, makam makam oyun kılavuzu (oyun içindeki `/kilavuz.html`'in masaüstü kopyası) |
| `belgeler/Anadolu-Tahti-Divan-Fermanlari.pdf` | Basılı rol kartları / fermanlar (oyunun eski adıyla) |
| `belgeler/Canlı Krallık Simülasyonu — 2 Saatlik Oyun Planı.pdf` / `.md` | İlk oyun planı |
| `testler/` | Geliştirmede kullanılan uçtan uca kural testleri (`test-yeni-kurallar2.mjs`: 31 adım), bot denge simülasyonları ve Puppeteer ekran kontrolleri. İçlerindeki mutlak yollar geliştiricinin Mac'ine göre; çalıştırmadan önce `ws`/`puppeteer-core` yollarını düzelt, sunucuyu `PORT=8096 YONETIM=123456` ile aç |
| `baslatici/Anadolu-Tahti-Canli-Baslat.command` | Mac'te çift tıklayınca sunucuyu açan başlatıcı (içindeki klasör yolunu kendi bilgisayarına göre değiştir) |

İlk tek dosyalık sürüm (`Anadolu-Tahti.html` ve onu üreten `build/` betikleri) `arifsezer111/anadolu-tahti` deposunun `main` dalında duruyor.
