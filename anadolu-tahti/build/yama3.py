p='oyun.html'; s=open(p).read()
def R(old,new,cnt=1):
    global s
    n=s.count(old); assert n==cnt,(n,old[:90]); s=s.replace(old,new)
R("${'${S.hazine.length}'}","${S.hazine.length}")
R("S.ui.goster=false;return true}","S.ui.goster=false;S.hazine=S.hazine||hazineUret(12);S.turnuvaNo=S.turnuvaNo||0;return true}")
R("function yedekAl(){",r'''const ROLLER=[
  {ad:'Hükümdar',ikon:'👑',kisi:'1 kişi',is:['Krallığın son sözü sende: saldırı, ittifak, birleşme kararlarını verirsin.','Sıra krallığına gelince Oyun Yöneticisi masasına gelip hamleleri sen söylersin.','İttifak fermanını sen imzalarsın; ferman ancak iki hükümdar birlikte gelirse geçerlidir.']},
  {ad:'Vezir · Hazinedar',ikon:'💰',kisi:'1 kişi',is:['Altın ve gıdanın hesabını tutarsın (ekranda görünür, sen planlarsın).','Dükkândan ne alınacağını (asker, kale, pazar, çiftlik, kışla) hesaplar, hükümdara önerirsin.','Başka krallıkla altın/gıda ticaretini ve haraç pazarlığını yaparsın.']},
  {ad:'Komutan',ikon:'⚔️',kisi:'1 kişi',is:['Askerlerin hangi bölgede duracağını planlarsın.','Savaşlarda fiziksel düelloya sen çıkarsın: kazanırsan ordunun gücü ×1,25 olur.','Krallar turnuvasında krallığını temsil edebilirsin.']},
  {ad:'Elçi',ikon:'🕊️',kisi:'1–2 kişi',is:['Diğer krallıkların odasına/masasına gidip yüz yüze pazarlık yaparsın.','İttifak, saldırmazlık, ortak saldırı, birleşme tekliflerini götürür getirirsin.','Söz bağlayıcı değildir; sadece imzalı ve tescilli ferman bağlayıcıdır.']},
  {ad:'Casus',ikon:'🕵️',kisi:'1 kişi',is:['Koridorda kulak misafiri ol, kim kiminle anlaşıyor öğren.','Sahte mektup yazabilirsin (mühürsüz mektuba güvenilmez!).','Dükkândaki casus, sabotaj ve isyan hamlelerini planlayıp hükümdara önerirsin.']},
  {ad:'Kâşif',ikon:'🧭',kisi:'1–2 kişi',is:['Binaya saklanmış hazine sandığı kartlarını ararsın.','Bulduğun kartı hemen Oyun Yöneticisi masasına getir: koddaki ödül krallığına yazılır.','Her kart bir kez kullanılır; ilk getiren alır. Kartı başkasına satmak serbest!']},
];
function basilacaklar(){
  const w=window.open('','_blank');if(!w) return bildir('Açılır pencere engellendi, izin ver');
  const ts=S.takimlar;
  const kart=(t,icerik,ek='')=>`<div class="kart" style="border-color:${t.renk};${ek}">${icerik}</div>`;
  const rolKart=(t,r)=>kart(t,`<div class="kb" style="background:${t.renk}">${armaSVG(t.id,30)}<span>${t.ad}</span></div><h2>${r.ikon} ${r.ad}</h2><div class="kisi">${r.kisi}</div><ul>${r.is.map(x=>`<li>${x}</li>`).join('')}</ul>`);
  const sayfa=html=>`<section class="sayfa">${html}</section>`;
  let h='';
  h+=sayfa(`<h1>⚜ Anadolu Tahtı · Kurallar (Krallık kopyası)</h1>
   <ol class="kural">
   <li><b>Başkent:</b> İsteyen krallık önce seçer. Başkent düşerse altınının yarısı yağmalanır.</li>
   <li><b>Toprak yarışması:</b> Doğru 1 bölge, en hızlı 2 bölge, yanlış 15 altın. Bölge 50 altına da alınır. Yeni bölge kendi sınırına komşu olmalı.</li>
   <li><b>Asker yarışması:</b> Doğru 40, en hızlı 50, yanlış 30 asker. Askerleri kendi bölgelerine dağıtırsınız. Sayılar gizlidir.</li>
   <li><b>Kaynak yarışması:</b> Altın ve gıda. Boş kalan bölgeler bağımsız beylik olur (60–150 gizli asker).</li>
   <li><b>Savaş turları:</b> Sıra krallığınıza gelince hükümdar masaya gelir: saldırı (tur başına 2), keşif, asker taşıma, sandık, dükkân, entrika.</li>
   <li><b>Arazi:</b> Ova 1:1 · Orman 5 saldıran = 4 savunan · Tepelik 7 = 5 · Dağlık 5 = 3. Kale savunmayı ×1,5 yapar. Boğaz geçişinde saldıran ×0,8.</li>
   <li><b>Erzak:</b> Her 10 asker sefere 1 gıda yer. Gıdasız ordu yürümez.</li>
   <li><b>Keşif:</b> 10 asker + 50 altın. Kesin sayı değil, aralık öğrenirsiniz. Risk sizin!</li>
   <li><b>Düello:</b> Saldırıda komutanlar fiziksel düelloya çıkabilir. Kazanan taraf ×1,25.</li>
   <li><b>Hazine sandıkları:</b> Binada ${S.hazine.length} sandık kartı saklı. Kâşif bulup masaya getirir; ilk getiren alır.</li>
   <li><b>Diplomasi:</b> Söz bağlamaz. Sadece iki hükümdarın imzaladığı ve masada tescil edilen ferman bağlar. İttifaklar birbirine saldıramaz. İki krallık birleşebilir.</li>
   <li><b>Entrika:</b> Sahte mektup serbest. Casus, sabotaj ve isyan gizlidir.</li>
   <li><b>Yasaklar:</b> Koşmak, odalara izinsiz girmek, başkasının kartını zorla almak, gerçek kırgınlık. Oyunda yalan serbest, oyun dışında yok.</li>
   <li><b>Kazanan:</b> Bölge ×10 · başkent +30 · bina +5 · her 20 altın +1 · her 10 asker +1.</li></ol>`);
  ts.forEach(t=>{h+=sayfa(`<div class="bayrak" style="background:${t.renk}">${armaSVG(t.id,330)}<div class="bad">${t.ad}</div><div class="balt">Krallık Sancağı · Kapınıza asın</div></div>`)});
  ts.forEach(t=>{h+=sayfa(`<div class="grid">${ROLLER.map(r=>rolKart(t,r)).join('')}</div>`)});
  const hk=S.hazine.map(x=>`<div class="kart sandik"><div style="font-size:40px">🗝</div><h2>Kayıp Hazine</h2><div class="kod">${x.kod}</div><p>Bu kartı bulan Kâşif hemen <b>Oyun Yöneticisi</b> masasına getirsin. İlk getiren alır. Satmak serbest.</p><div class="kucuk">Ödül: ${HAZINE_ODUL[x.odul].ad} (bu satırı kesip atın)</div></div>`);
  for(let i=0;i<hk.length;i+=6) h+=sayfa(`<div class="grid">${hk.slice(i,i+6).join('')}</div>`);
  const ferman=`<div class="kart ferman"><h2>📜 Ferman</h2><p>Biz, aşağıda mühürleri bulunan krallıklar, işbu fermanla</p><p>☐ İttifak &nbsp; ☐ Saldırmazlık &nbsp; ☐ Birleşme &nbsp; ☐ Ticaret: ____________</p><p>Şartlar: ____________________________________<br>____________________________________________</p><div class="imza"><div>1. Krallık: __________<br>Hükümdar imzası</div><div>2. Krallık: __________<br>Hükümdar imzası</div></div><div class="kucuk">Masada tescil edilmeyen ferman geçersizdir.</div></div>`;
  for(let i=0;i<2;i++) h+=sayfa(`<div class="grid g4">${ferman.repeat(4)}</div>`);
  const mektup=`<div class="kart mektup"><h2>✉ Mektup</h2><p>Kimden: ______________ &nbsp; Kime: ______________</p><div class="cizgi"></div><div class="cizgi"></div><div class="cizgi"></div><div class="cizgi"></div><div class="cizgi"></div><div class="kucuk">Mühürsüz mektup sahte olabilir!</div></div>`;
  for(let i=0;i<3;i++) h+=sayfa(`<div class="grid g4">${mektup.repeat(4)}</div>`);
  h+=sayfa(`<h1>Moderatör için: Turnuva ve düello listesi</h1><h2>Turnuva (her tur 1 tane)</h2><ul>${TURNUVA.map(t=>`<li><b>${t.ad}:</b> ${t.acik}</li>`).join('')}</ul><h2>Komutan düelloları</h2><ul>${DUELLO.map(d=>`<li>${d}</li>`).join('')}</ul><h2>Malzeme</h2><ul><li>Projeksiyon + bu bilgisayar</li><li>Her krallığa A4 yazı tahtası + kalem (yarışma)</li><li>~60 plastik bardak, 15 küçük nesne, kâğıt (turnuva)</li><li>Hazine kartları (yukarıda) — oyundan önce binaya saklanır</li><li>Rol kartları için boyun kordonu</li></ul>`);
  w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Anadolu Tahtı · Basılacaklar</title><style>
   body{font-family:Georgia,serif;margin:0;color:#1a1206;background:#ddd}
   .sayfa{width:210mm;min-height:297mm;padding:12mm;margin:8mm auto;background:#fffaf0;box-sizing:border-box;page-break-after:always}
   h1{font-size:24px;border-bottom:3px double #8a6d2b;padding-bottom:6px}
   .kural li{margin:7px 0;font-size:15px;line-height:1.4}
   .grid{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.g4{grid-template-columns:1fr 1fr}
   .kart{border:3px solid;padding:5mm;min-height:85mm;box-sizing:border-box;position:relative;background:#fff}
   .kb{display:flex;align-items:center;gap:6px;color:#fff;font-weight:bold;margin:-5mm -5mm 4mm;padding:3mm 5mm;text-shadow:0 1px 2px #000}
   .kart h2{margin:2mm 0;font-size:20px}.kisi{color:#7a5c22;font-style:italic;margin-bottom:2mm}.kart li{margin:2mm 0;font-size:13px}
   .sandik{text-align:center;border:3px dashed #8a6d2b}.kod{font:bold 46px monospace;letter-spacing:10px;margin:4mm 0;color:#7a1f12}
   .kucuk{font-size:10px;color:#777;position:absolute;bottom:3mm;left:5mm;right:5mm}
   .ferman p,.mektup p{font-size:13px}.imza{display:flex;justify-content:space-between;margin-top:10mm;font-size:12px;text-align:center}
   .cizgi{border-bottom:1px solid #aaa;height:9mm}
   .bayrak{height:270mm;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-shadow:0 3px 6px #000}
   .bad{font-size:60px;font-weight:bold;margin-top:10mm;text-align:center}.balt{font-size:18px;margin-top:4mm}
   @media print{body{background:#fff}.sayfa{margin:0}.kucuk{display:none}}
   @page{size:A4;margin:0}
  </style></head><body>${h}<script>setTimeout(()=>print(),600)<\/script></body></html>`);
  w.document.close();
}
function yedekAl(){''')
open(p,'w').write(s);print('ok')
