# Anadolu Tahtı — Devir Notları (Yusuf Emre için)

> Bu klasör, Arif'in Claude ile geliştirdiği **gerçek zamanlı, telefonla oynanan** krallık oyununun tamamıdır.
> `web/` altındaki Harptepe uygulamasından **bağımsızdır**; ona hiçbir dosya dokunmaz. İstersen fikirleri (harita, gerçek zaman motoru, roller) oraya taşıyabilirsin.

Tanıtım videosu (4,5 dk, açıklamalı) depoda değil; Arif'ten iste.
Oyunculara dağıtılan kitapçık: **`medya/Anadolu-Tahti-Divan-Fermanlari.pdf`**.

---

## 1. Ne var bu klasörde?

| Yol | Ne |
|---|---|
| `canli/` | **Asıl oyun (v2, gerçek zamanlı).** Node sunucu + projeksiyon + telefon + yönetim ekranları |
| `canli/server.mjs` | Oyunun beyni: bütün kurallar, zamanlayıcı, savaş motoru, botlar, websocket |
| `canli/public/ekran.html` | Projeksiyon ekranı (harita, kronik, karekod, soru) |
| `canli/public/oyna.html` | Oyuncu telefonu (giriş, harita, hamleler, dükkân, ordu, diplomasi, görev fermanı) |
| `canli/public/yonetim.html` | Moderatör paneli (aşamalar, sorular, olaylar, takım şifreleri, botlar) |
| `canli/public/harita.js` | Ortak harita çizici (SVG): kabartma, iller, ordular, kuşatmalar, kamera |
| `canli/public/roller.js` | 7 Osmanlı rolünün görev tarifleri (telefon + basılı ferman bunu kullanır) |
| `canli/public/ferman.html` | Basılı ferman kitapçığı (PDF'e `canli/pdf.mjs` ile basılır) |
| `canli/public/map.json` | 60 bölgelik Türkiye haritası (gerçek il sınırları, komşuluklar, arazi) |
| `canli/public/img/3d/` | 3D'den çizilmiş görseller (12 renk yeniçeri, kale, sur, top, pazar, kışla, çiftlik, beylik, mancınık) |
| `canli/baslat.mjs` | Tek tıkla başlat: sunucu + ücretsiz Cloudflare tüneli + ekranları açar |
| `canli/test-oyna.mjs` | Botlarla uçtan uca test (puppeteer ile ekran+telefon görüntüsü alır) |
| `canli/tanitim2.mjs` + `tanitim-senaryo.js` | Açıklamalı tanıtım videosunu çeken betik |
| `build/` | v1 (tek dosya, sıralı oyun) kaynakları + harita üretici `build-map.mjs` |
| `Anadolu-Tahti.html` | v1'in tek dosyalık hâli (internetsiz, tek ekran, moderatör sırayla oynatır) |
| `3d-kaynak/` | Görselleri üreten 3D betikleri + kullanılan Kenney modelleri + **yeniçeri STL modelleri** (`yeniceri-modelleri.tar.xz`) |
| `render.yaml` | Render.com kurulum dosyası (henüz kurulmadı, bkz. §8) |
| `medya/` | Ferman kitapçığı PDF'i |

---

## 2. Çalıştırma

```bash
cd anadolu-tahti/canli
npm install
node baslat.mjs          # sunucu + internet tüneli + ekranlar (macOS'ta tarayıcı açar)
# ya da sadece sunucu:
PORT=8080 YONETIM=123456 node server.mjs
```

- Projeksiyon: `http://localhost:8080/ekran` · Yönetim: `/yonetim` (şifre: `YONETIM` ortam değişkeni, yoksa rastgele üretilir ve konsola yazılır) · Oyuncu: `/`
- Takım şifreleri sunucu açılışında konsola yazılır; yönetim panelinden "🖨 Şifre kartları" ile basılır.
- `baslat.mjs`, `cloudflared` kuruluysa ücretsiz bir `*.trycloudflare.com` adresi alır, karekod o adresi gösterir. Port doluysa sıradaki boş portu seçer; her port kendi `.adres-PORT` dosyasını kullanır.
- Oyun durumu her 3 sn'de `canli/oyun-kayit.json`'a yazılır; sunucu kapanıp açılınca kaldığı yerden devam eder. Sıfırdan başlamak için `YENI=10` (krallık sayısı) ver.

**Hızlı test modu:** `HIZLI=1` → çağlar 1 / 4 / 2 dakika, olaylar 50 sn'de bir.

```bash
PORT=8088 HIZLI=1 YENI=10 YONETIM=123456 node server.mjs
OUT=/tmp/test node test-oyna.mjs      # 10 krallığı botlar oynar, ekran görüntüsü alır
```
`test-oyna.mjs` ve diğer puppeteer betikleri `puppeteer-core`'u Arif'in makinesindeki bir yoldan import ediyor; sende çalıştırmak için `npm i -D puppeteer-core` kurup import satırını `puppeteer-core` yap ve Chrome yolunu düzelt.

---

## 3. Mimari (v2)

- **Tek yetkili sunucu** (`server.mjs`): bütün durum bellekte (`S` nesnesi). 250 ms'de bir `tik()` çalışır: ordu varışları, 10 sn'lik savaş turları, dakikalık gelir/gıda/yerli, olaylar, haraç süreleri, çağ süresi, botlar.
- **Websocket protokolü** (`ws` paketi):
  - Bağlanma: `{t:'ekran'}` · `{t:'yonetim', sifre}` · `{t:'giris', sifre, ad, rol}`
  - Oyuncu hamlesi: `{t:'eylem', e:{tur:'ordu'|'satin'|'harac'|..., ...}}`
  - Moderatör: `{t:'komut', komut:'faz'|'soru'|'odul'|'olay'|'bot'|...}`
  - Sunucu her saniye ve her değişiklikte `{t:'durum', ...}` yollar. **Herkes farklı görür:** `gorunum(kim)` fonksiyonu kimin neyi görebileceğini süzer (diğer krallıkların asker sayısı gizli; kendi ordun, casus raporun görünür).
  - Ayrıca `{t:'alarm'}` (telefon titreşimi + siren), `{t:'olay'}` (projeksiyonda büyük duyuru).
- **Yetki:** `YETKI` tablosu hangi rolün hangi hamleyi yapacağını belirler. Padişah ve Sadrazam her şeyi yapar.
- **Botlar:** `botlar()` boş takımları oynar (test ve gösterim için); yönetim panelinden açılıp kapanır. Gerçek oyuncu takıma girince o takımın botu kapanır.

---

## 4. Kurallar ve bütün sayılar

Hepsi `server.mjs` başındaki **`K` nesnesinde**. Denge ayarı = orayı değiştirmek.

- **Akış:** lobi → başkent seçimi → toprak / asker / kaynak yarışmaları → 🕊 Barış (10 dk, saldırı yok) → ⚔ Savaş (25 dk) → 👑 Taht Kavgası (10 dk, İstanbul+Ankara ek puan) → bitiş.
- **Yarışma:** soru projeksiyonda, cevap telefondan; en hızlı doğru otomatik bulunur. Toprak: doğru 1 il, en hızlı 2, yanlış 15 altın. Asker: 40 / 50 / 30. Kaynak: altın 100/150/50 + gıda 30/40/15. Altın soru (savaşta rastgele): ilk doğru 100 altın.
- **Para:** her il dakikada +5 altın; değerli iller İstanbul 15, Ankara/İzmir/Bursa/Zonguldak/Mersin 10; pazar +10.
- **Gıda:** üretim ova 4 / orman 2 / tepe 2 / dağ 1, çiftlik +6 (dakikada). Her 10 asker 1 gıda yer, yoldaki ordu 2 kat. Ambar boşsa her dakika askerin %10'u kaçar. Kuşatılan il üretmez.
- **Yerli asker:** her il dakikada +2 toplar; tavan ova 15, orman/tepe 20, dağ 25 (+20 başkent, +10 sur). İlden çıkmaz, gıda yemez, savunur. Fetihte sıfırlanır. Bağımsız beylikler 60–150 yerli.
- **Ordu:** asker ve top başkentte (ya da kışlada) doğar. Yürüyüş: il başına ova 30 sn, orman/tepe 40, dağ 50, boğaz +20; top orduyu %50 yavaşlatır. Yol kendi topraklarından geçer. Aynı anda en fazla 3 cephe.
- **Savaş:** süre = 2 dk + (toplam asker/100)×30 sn, en fazla 5 dk. 10 sn'de bir tur. Arazi çarpanı (savunan): ova 1, orman 1,25, tepe 1,4, dağ 5/3. Sur ×1,5 (top varsa iptal), top saldırıya ×1,25, boğaz saldırana ×0,8, "hodri meydan" savunana ×1,1. Kayıplar tur başına en fazla %10 (zayıf saldırı bile ~2 dk sürer; takviyenin yetişme dramı buradan gelir). Süre biterse savunan kazanır. Fetih sonrası il 30 sn kilitli. Başkent düşerse hazinenin yarısı yağmalanır.
- **Haraç:** Reisülküttap ister → karşı taraf "Öde" (5 dk saldırmazlık; bozan İHANET: −100 altın, −10 puan) ya da "HODRİ MEYDAN" (cevapsız kalırsa da hodri sayılır). Hodri sonrası 5 dk'da saldırı gelmezse isteyen "korkak" damgası yer, karşı taraf +30 altın.
- **Diğer:** ittifak (iki taraf onaylar, birbirine saldıramaz, savunmaya yardım edebilir), altın/gıda gönderme, casus (40 altın, gerçek sayı), hazine kodları (binaya saklanan 12 kart, ilk giren alır), olaylar (bereket, kuraklık, veba, kara pazar, isyan, altın soru).
- **Puan:** il 10, değerli il +10, İstanbul/Ankara +20, başkent 30, bina 5, her 20 altın 1, her 20 gıda 1, her 10 asker 1, ihanet −10.

---

## 5. Roller (Osmanlı divanı)

Padişah · Sadrazam (vekil, 7 kişilik takım) · Serasker (ordular) · Defterdar (hazine, asker/top/gıda alımı, ödemeler) · Kazasker (iç işleri: sur, çiftlik, pazar, kışla, ambar, yerli asker) · Reisülküttap (haraç, ittifak, odalar arası elçilik) · Hafiye Başı (casus + binadaki hazine kartları).
5 kişi: Padişah elçiliği de yapar · 6: + Reisülküttap · 7: + Sadrazam. Ayrıntılı görevler `canli/public/roller.js`.

---

## 6. Görseller ve 3D

- `img/3d/*.png` görselleri `3d-kaynak/` içindeki betiklerle **three.js** ile çizildi (şeffaf zemin, gölgeli, izometrik).
- Asker = **yeniçeri figürü** (Arif'in verdiği model), 12 takım rengine boyandı. Modeller boyut için sıkıştırıldı: `cd 3d-kaynak && tar -xJf yeniceri-modelleri.tar.xz && cp witout_base.stl asker.stl` (kaidesiz figür `witout_base.stl`, kaideli `mini_janissary_figure.stl`, kaide `base.stl`, lisans PDF'i).
- Binalar Kenney'in CC0 3D kitlerinden birleştirildi (`3d-kaynak/k3d/` içinde yalnız kullanılan modeller + dokular).
- Yeniden üretmek: önce modelleri çıkar (yukarıda), sonra `cd 3d-kaynak && npm install && python3 sahneler.py && node ciz.mjs sahneler.json sprite` (ciz.mjs içindeki puppeteer import yolunu ve Chrome yolunu kendi makinene göre düzelt). Çıkan PNG'leri `sips -Z 256` ile küçültüp `canli/public/img/3d/`'ye koy.
- Kabartma harita: `canli/public/img/relief.jpg` (Wikimedia, Uwe Dedering / NordNordWest, CC BY-SA 3.0). İl sınırları `build/assets/tr.json` → `build/build-map.mjs` ile 60 bölgeye birleştirildi.

---

## 7. Bilinen eksikler / oynamadan önce yapılacaklar

1. **Gerçek insanlarla hiç denenmedi.** Bütün testler bot + taklit telefonla. Önce 6–8 kişiyle 30 dk deneme şart (iPhone'da titreşim yok, ses için dokunmak gerek; ekran kapanınca bağlantı kopup otomatik yeniden bağlanıyor).
2. **Sorular yer tutucu** (`SORULAR` nesnesi, server.mjs) ve **soru düzenleme ekranı yok** — yönetim paneline eklenmeli (şimdilik "✎ Kendi sorun" düğmesiyle tek tek soru açılabiliyor).
3. **Denge ayarlanmadı:** bot oyunlarında krallıklar 2–6 ilde kalıyor; beylikler (60–150 yerli) fazla güçlü olabilir.
4. **v2'de turnuva ve komutan düellosu yok** (v1'de vardı). Fiziksel bölüm için yönetim paneline "turnuva ödülü" ve "düello kazananı ×1,25" eklenmeli.
5. **Hazine kartları basılamıyor** (kodlar yönetim panelinde listeleniyor; v1'deki basılı kart sayfası taşınmalı).
6. Video çekerken (headless Chrome ekran akışı) donma görüldü; normal tarayıcıda yapılan testlerde donma yok. Gerçek denemede projeksiyon donarsa sayfayı yenilemek yeter, oyun sunucuda sürer.

---

## 8. Yayın (internete koyma) durumu

- **Vercel uygun değil:** oyun, bellekte duran tek bir sürekli sunucu (websocket + 250 ms zamanlayıcı). Vercel Functions bağlantıyı ≤5 dk'da koparır ve örnekler arası ortak bellek yok; Daemons dışarıdan trafik almaz. Vercel'de çalışması için durumu Redis'e taşıyan bir yeniden yazım gerekir.
- **Render.com planlandı:** `render.yaml` hazır (Node, `npm install`, `node server.mjs`, sağlık kontrolü `/adres`, `rootDir: anadolu-tahti/canli`). `YONETIM` ortam değişkeni panelden girilmeli. Sunucu `RENDER_EXTERNAL_URL`'i karekod için kullanır; sayfalar 4 dk'da bir `/adres` çağırıp ücretsiz sunucuyu uyanık tutar. Render ücretsiz planda **kart istedi**, kurulum o noktada durdu.
- **Şu an çalışan yol:** bir bilgisayarda `node baslat.mjs` + Cloudflare hızlı tüneli. Telefonlar mobil veriyle de bağlanır; oyun boyunca bilgisayar açık ve internette kalmalı.

---

## 9. Lisanslar

- Kenney 3D/2D modeller: **CC0** (`3d-kaynak/k3d/*/License.txt`).
- Kabartma harita: **CC BY-SA 3.0** (Uwe Dedering / NordNordWest, Wikimedia Commons) — atıf ekranın altında.
- Armalar: game-icons.net, **CC BY 3.0** (atıf ekranda).
- **Yeniçeri figürü (`3d-kaynak/yeniceri-modelleri.tar.xz`):** dış kaynaklı bir 3D baskı modeli; lisansı arşivdeki PDF'te. **Depo herkese açık** olduğu için yeniden dağıtıma izin verip vermediğini kontrol et; izin vermiyorsa arşivi depodan kaldırıp yalnız çizilmiş PNG'leri tut.

---

## 10. Sıradaki adımlar (öneri)

1. Soru düzenleme ekranı + basılı hazine kartları + turnuva/düello düğmeleri (§7.2, 7.4, 7.5).
2. 6–8 kişilik deneme → `K` sayılarını dengele.
3. Yayın kararı: bilgisayar+tünel ile oyna, ya da Render'a kart ekle / kart istemeyen bir sunucuya taşı.
4. İstenirse `web/` uygulamasıyla birleştirme: bu sunucunun gerçek zaman motoru + kabartma harita fikri, Phaser haritasına taşınabilir.

İletişim/karar: Arif. Bu notları yazan: Claude (Arif'in oturumu), 2026-12-01.
