p='oyun.html'; s=open(p).read()
def R(old,new,cnt=1):
    global s
    n=s.count(old); assert n==cnt,(n,old[:90]); s=s.replace(old,new)

R(".pop{animation:pop .7s cubic-bezier(.3,1.6,.5,1)}",".pop{animation:pop .7s cubic-bezier(.3,1.6,.5,1);transform-box:fill-box;transform-origin:center}")

# hazine kodları durumda
R("    baskent:{}, quiz:null,","    baskent:{}, quiz:null, hazine:hazineUret(12), turnuvaNo:0,")
R("function kaydet(){",r'''const KOD_HARF='ACDEFHKLMNPRTUVYZ234679';
const HAZINE_ODUL=[
  {ad:'150 Altın',ikon:'💰',f:t=>{t.altin+=150}},{ad:'100 Altın',ikon:'💰',f:t=>{t.altin+=100}},{ad:'100 Altın',ikon:'💰',f:t=>{t.altin+=100}},
  {ad:'40 Asker başkente katıldı',ikon:'🛡️',f:t=>{const r=S.baskent[t.id]??topraklar(t.id)[0];if(r!=null)S.b[r].asker+=40;else t.askerHak+=40}},
  {ad:'40 Asker',ikon:'🛡️',f:t=>{const r=S.baskent[t.id]??topraklar(t.id)[0];if(r!=null)S.b[r].asker+=40;else t.askerHak+=40}},
  {ad:'Bedava Kale (başkente)',ikon:'🏰',f:t=>{const r=S.baskent[t.id]??topraklar(t.id)[0];if(r!=null)S.b[r].kale=true;else t.altin+=100}},
  {ad:'30 Gıda',ikon:'🍞',f:t=>{t.gida+=30}},{ad:'30 Gıda',ikon:'🍞',f:t=>{t.gida+=30}},
  {ad:'Ekstra saldırı hakkı (bu tur)',ikon:'⚔️',f:t=>{S.saldiri[t.id]=(S.saldiri[t.id]||0)-1}},
  {ad:'Sahte hazine! Sadece 1 altın',ikon:'🫙',f:t=>{t.altin+=1}},
  {ad:'Ejderha altını: 250 Altın!',ikon:'🐉',f:t=>{t.altin+=250}},
  {ad:'60 Altın + 20 Gıda',ikon:'🎁',f:t=>{t.altin+=60;t.gida+=20}},
];
function hazineUret(n){const kullanilan=new Set();return Array.from({length:n},(_,i)=>{let k;do{k=Array.from({length:4},()=>KOD_HARF[Math.floor(Math.random()*KOD_HARF.length)]).join('')}while(kullanilan.has(k));kullanilan.add(k);return {kod:k,odul:i%HAZINE_ODUL.length,kim:null}})}
function hazinePerde(){
  if(S.ui.takim==null) return bildir('Önce kodu getiren krallığı seç');
  const T=takim(S.ui.takim);
  perde(`<button class="kapat" onclick="perdeKapat()">✕</button><h2 style="color:var(--altin)">🗝 Fiziksel hazine kodu</h2>
   <p class="ipucu">Kâşifin binada bulduğu sandık kartındaki 4 haneli kodu yaz. Her kod bir kez kullanılır.</p>
   <p>Kodu getiren: ${armaSVG(T.id,22)} <b>${T.ad}</b></p>
   <div class="satir"><input id="hkod" maxlength="4" style="font:800 40px Cinzel;width:200px;text-transform:uppercase;letter-spacing:8px;text-align:center" autofocus onkeydown="if(event.key==='Enter')hazineAc()"><button class="ana" onclick="hazineAc()">Sandığı aç</button></div>
   <p class="ipucu" style="margin-top:10px">Kalan sandık: ${S.hazine.filter(h=>h.kim==null).length} / ${S.hazine.length}</p>`);
  setTimeout(()=>$('#hkod')?.focus(),50);
}
function hazineAc(){
  const kod=($('#hkod').value||'').trim().toUpperCase();const T=takim(S.ui.takim);
  const h=S.hazine.find(x=>x.kod===kod);
  if(!h) return bildir('Böyle bir kod yok');
  if(h.kim!=null) return bildir('Bu sandık daha önce '+takim(h.kim).ad+' tarafından açıldı');
  const od=HAZINE_ODUL[h.odul];
  islem(()=>{h.kim=T.id;od.f(T);gunluk('🗝 '+T.ad+' fiziksel hazine buldu: '+od.ad)});
  perde(`<h2 style="color:var(--altin);text-align:center">🗝 ${T.ad} hazineyi buldu!</h2><div class="sandik" id="sandik">🧰</div><div id="sandik-sonuc"></div>`);
  ses('davul');
  setTimeout(()=>{$('#sandik').outerHTML=`<div class="sandik" style="animation:pop .5s">${od.ikon}</div>`;$('#sandik-sonuc').innerHTML=`<div class="odul">${od.ad}</div><div class="satir" style="justify-content:center;margin-top:14px"><button class="ana" onclick="perdeKapat()">Tamam</button></div>`;ses('para')},1500);
}
const TURNUVA=[
  {ad:'Bardak Kulesi',acik:'Her krallıktan 1 kişi. 60 saniyede en yüksek bardak kulesini kuran kazanır.'},
  {ad:'Hafıza Ustası',acik:'15 nesne 30 saniye gösterilir, sonra kapatılır. En çok nesneyi yazan kazanır.'},
  {ad:'Sessiz Sinema',acik:'Krallık temsilcisi bir kelimeyi sessizce anlatır; kendi takımı en hızlı bulan kazanır.'},
  {ad:'Bilmece Düellosu',acik:'Moderatör bilmeceyi okur, ilk doğru cevabı yüksek sesle veren kazanır.'},
  {ad:'Kâğıt Uçak Seferi',acik:'Her krallık 1 kâğıt uçak katlar (1 dk). En uzağa uçan kazanır.'},
  {ad:'Tek Ayak Nöbeti',acik:'Temsilciler tek ayak üstünde, gözler kapalı durur. En son düşen kazanır.'},
  {ad:'Kelime Zinciri',acik:'"Krallık" ile başla; son harften kelime söyle, 5 saniyede bulamayan elenir.'},
];
function turnuvaPerde(){
  const tr=TURNUVA[S.turnuvaNo%TURNUVA.length];const ts=aktifTakimlar();
  perde(`<button class="kapat" onclick="perdeKapat()">✕</button><h2 style="color:var(--altin)">🏆 Krallar Turnuvası · ${tr.ad}</h2>
   <p style="font-size:22px">${tr.acik}</p>
   <p class="ipucu">Ödül: 1. → 100 altın + 20 asker (başkente) · 2. → 50 altın</p>
   <div class="satir" style="margin:12px 0">1. <select id="tu1">${ts.map(t=>`<option value="${t.id}">${t.ad}</option>`).join('')}</select> 2. <select id="tu2"><option value="-1">—</option>${ts.map(t=>`<option value="${t.id}">${t.ad}</option>`).join('')}</select></div>
   <div class="satir" style="justify-content:space-between"><button onclick="S.turnuvaNo++;kaydet();turnuvaPerde()">Başka oyun ↻</button><button class="ana" onclick="turnuvaOdul(+$('#tu1').value,+$('#tu2').value)">Ödülleri ver ▶</button></div>`);
}
function turnuvaOdul(a,b){
  islem(()=>{const A1=takim(a);A1.altin+=100;const r=S.baskent[a]??topraklar(a)[0];if(r!=null)S.b[r].asker+=20;if(b>=0&&b!==a)takim(b).altin+=50;gunluk('🏆 Turnuva ('+TURNUVA[S.turnuvaNo%TURNUVA.length].ad+'): '+A1.ad+' kazandı');S.turnuvaNo++});
  ses('zafer');perde(`<div style="text-align:center">${armaSVG(a,90)}<div class="odul">${takim(a).ad} turnuvayı kazandı!</div><button class="ana" onclick="perdeKapat()">Tamam</button></div>`);
}
function kaydet(){''')

# düello: saldırı perdesine seçim + saldir parametresi
R("""   <div class="satir" style="justify-content:flex-end"><button onclick="perdeKapat()">Vazgeç</button><button class="ana" onclick="saldir(${k},${h},+$('#n').value)">SALDIR!</button></div>`);""",
"""   <div class="carpan"><b>⚔ Fiziksel komutan düellosu</b> (isteğe bağlı): iki komutan ortaya çıkar, kazanan tarafın gücü ×1,25.<br>
   <select id="duello"><option value="">Düello yok</option>${DUELLO.map((d,j)=>`<option value="${j}">${d}</option>`).join('')}</select></div>
   <div class="satir" style="justify-content:flex-end;margin-top:12px"><button onclick="perdeKapat()">Vazgeç</button><button class="ana" onclick="saldirHazirla(${k},${h},+$('#n').value,$('#duello').value)">SALDIR!</button></div>`);
}
const DUELLO=['Taş-kâğıt-makas (3\\'te 2)','Bilek güreşi','Refleks: ilk alkışlayan','Bilmece: ilk bilen','Göz göze: ilk gülen kaybeder'];
function saldirHazirla(k,h,n,d){
  const T=takim(S.ui.takim);if(T.gida<gidaMaliyet(n)) return bildir('Yeterli gıda yok! ('+gidaMaliyet(n)+' gerekli)');
  if(d==='') return saldir(k,h,n,null);
  const hb=S.b[h];const savAd=hb.sahip!=null?takim(hb.sahip).ad:'Bağımsız Beylik (moderatör seçer)';
  perde(`<div style="text-align:center"><h2 style="color:var(--altin);font-size:34px">⚔ Komutanlar ortaya!</h2><p style="font-size:26px;margin:10px 0 20px">${DUELLO[+d]}</p>
   <div class="savas"><div class="taraf" style="border-color:${T.renk}">${armaSVG(T.id,70)}<div style="font-weight:800;margin-top:6px">${T.ad}</div><div class="alt">saldıran komutan</div></div><div class="kilic">🤺</div>
   <div class="taraf" style="border-color:${hb.sahip!=null?takim(hb.sahip).renk:'#6b6253'}">${hb.sahip!=null?armaSVG(hb.sahip,70):'<img src="'+A.kule+'" width="70">'}<div style="font-weight:800;margin-top:6px">${savAd}</div><div class="alt">savunan komutan</div></div></div>
   <p class="ipucu" style="margin-top:14px">Düello bitince kazananı seç:</p>
   <div class="satir" style="justify-content:center"><button class="ana" onclick="saldir(${k},${h},${n},'a')">Saldıran kazandı</button><button class="ana" onclick="saldir(${k},${h},${n},'d')">Savunan kazandı</button><button onclick="saldir(${k},${h},${n},null)">Berabere / iptal</button></div></div>`);
  ses('gong');""")
R("function saldir(k,h,n){","function saldir(k,h,n,duel){")
R("  const savK=ar.k*(hb.kale?1.5:1), salK=bogazMi(k,h)?0.8:1;","  const savK=ar.k*(hb.kale?1.5:1)*(duel==='d'?1.25:1), salK=(bogazMi(k,h)?0.8:1)*(duel==='a'?1.25:1);")
R("""${salK<1?'<br>⚓ Boğaz geçişi: saldıran ×0,8':''}""","""${bogazMi(k,h)?'<br>⚓ Boğaz geçişi: saldıran ×0,8':''}${duel?'<br>🤺 Düello galibi: '+(duel==='a'?'saldıran':'savunan')+' ×1,25':''}""")
R("""<b>${n} × ${salK}</b></div>""","""<b>${n} × ${salK.toFixed(2)}</b></div>""")
R("""<div class="taraf" style="border-color:${T.renk}"><div style="font-weight:800">${T.ad}</div><div class="sayi">${n}</div>""","""<div class="taraf" style="border-color:${T.renk}">${armaSVG(T.id,46)}<div style="font-weight:800">${T.ad}</div><div class="sayi">${n}</div>""")
R("""<div class="taraf" style="border-color:${savRenk}"><div style="font-weight:800">${savAd}</div>""","""<div class="taraf" style="border-color:${savRenk}">${savunan!=null?armaSVG(savunan,46):'<img src="'+A.kule+'" width="46">'}<div style="font-weight:800">${savAd}</div>""")
R("""<div class="kilic">⚔️</div>""","""<div><img src="${A.sovalye}" width="54" class="kilic" style="display:inline-block"><img src="${A.sovalye2}" width="54" class="kilic" style="display:inline-block;transform:scaleX(-1)"></div>""")

# panel: oyun aşamasına fiziksel butonlar
R("""        <button onclick="diplomasiPerde()">🤝 İttifak / Birleşme<b>ticaret, haraç</b></button>
       </div></div>`;""","""        <button onclick="diplomasiPerde()">🤝 İttifak / Birleşme<b>ticaret, haraç</b></button>
       </div></div>`;
    }
    h+=`<div class="kutu"><h3>Fiziksel bölüm</h3><div class="dukkan">
       <button onclick="hazinePerde()">🗝 Hazine kodu gir<b>kâşifin bulduğu kart</b></button>
       <button onclick="turnuvaPerde()">🏆 Turnuva<b>mini oyun · 100 altın</b></button></div></div>`;
    if(false){""")
# hazine kodu tüm yarışma aşamalarında da
R("""    if(kat==='kaynak') h+=""","""    h+=`<div class="kutu"><div class="satir"><button onclick="hazinePerde()">🗝 Hazine kodu gir</button><span class="ipucu">Kâşifler binadaki sandıkları her aşamada getirebilir.</span></div></div>`;
    if(kat==='kaynak') h+=""")
# kurulum: basılacaklar
R("""     <button style="margin-top:8px" onclick="soruDuzen()">✎ Soruları düzenle</button></div>""","""     <button style="margin-top:8px" onclick="soruDuzen()">✎ Soruları düzenle</button></div>
     <div class="kutu"><h3>Fiziksel hazırlık</h3><p class="ipucu">Oyunun bir kısmı salonda oynanır: her oyuncunun rol kartı var, ${'${S.hazine.length}'} hazine sandığı binaya saklanır, ittifaklar imzalı fermanla gelir, savaşlarda komutanlar düelloya çıkar, her tur turnuva yapılır.</p>
     <button onclick="basilacaklar()">🖨 Basılacakları aç (rol kartı, sandık kodları, ferman, bayrak)</button></div>""")
R("""<button onclick="yedekAl()">💾 Yedek</button>""","""<button onclick="yedekAl()">💾 Yedek</button><button onclick="basilacaklar()">🖨</button>""")
# takım listesinde arma
R("""     <span class="ren" style="background:${x.renk}"></span><span class="ad">""","""     <span>${armaSVG(x.id,14)}</span><span class="ad">""")
# üst barda arma
R("""$('#sira').innerHTML=t?`<span class="renk" style="background:${t.renk}"></span>${t.ad}""","""$('#sira').innerHTML=t?`${armaSVG(t.id,22)}${t.ad}""")
# final podyumu arma
R("""🥈<br>${b.t.ad}""","""${armaSVG(b.t.id,40)}<br>🥈 ${b.t.ad}""")
R("""👑<br>${a.t.ad}""","""${armaSVG(a.t.id,56)}<br>👑 ${a.t.ad}""")
R("""🥉<br>${c.t.ad}""","""${armaSVG(c.t.id,32)}<br>🥉 ${c.t.ad}""")
# kaynak gösterimi
R("""  h+=`<div class="kutu ipucu"><b>Arazi:</b>""","""  h+=`<div class="kutu ipucu" style="font-size:11px">Harita: Uwe Dedering / NordNordWest, Wikimedia Commons (CC BY-SA 3.0) · Görseller: Kenney.nl (CC0) · Armalar: game-icons.net (CC BY 3.0)</div>`;
  h+=`<div class="kutu ipucu"><b>Arazi:</b>""")
open(p,'w').write(s);print('ok')
