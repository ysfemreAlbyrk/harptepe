p='oyun.html'; s=open(p).read()
def R(old,new,cnt=1):
    global s
    n=s.count(old); assert n==cnt,(n,old[:90]); s=s.replace(old,new)

# saldir: önce harita animasyonu
i=s.index("function saldir(k,h,n,duel){")
j=s.index("  perde(`<h2 style=\"text-align:center;color:var(--altin);margin-bottom:16px\">⚔",i)
s=s[:j]+"  perdeKapat(); S.ui.kaynak=null; ciz();\n  haritaSavas(k,h,n,D,kazandi,savunan).then(()=>{\n"+s[j:]
e=s.index("},2600);\n}",j)
s=s[:e]+"},2600);\n  });\n}"+s[e+len("},2600);\n}"):]

# CSS
R("#bildirim{position:fixed;","""#altyazi{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);background:rgba(20,14,6,.88);border:2px solid var(--altin);color:#f6e2a8;padding:12px 22px;font:700 clamp(16px,1.7vw,24px) Inter,sans-serif;display:none;align-items:center;gap:16px;max-width:90%;box-shadow:0 8px 30px #000a;z-index:5}
#altyazi.acik{display:flex;animation:pop .3s}
#altyazi button{font-size:14px}
#simKart{position:absolute;left:18px;top:18px;background:linear-gradient(#232a3d,#191e2c);border:2px solid #5a4a2a;padding:14px 18px;max-width:380px;display:none;z-index:5;box-shadow:0 8px 30px #000a}
#simKart.acik{display:block;animation:pop .35s}
.kivilcim{fill:#ffd23f}
.savas-ikon{font-size:22px;text-anchor:middle;dominant-baseline:central;pointer-events:none}
#bildirim{position:fixed;""")
R('<main id="harita-kutu"><svg id="harita" viewBox="0 0 1160 520" preserveAspectRatio="xMidYMid meet"></svg></main>',
  '<main id="harita-kutu"><svg id="harita" viewBox="0 0 1160 520" preserveAspectRatio="xMidYMid meet"></svg><div id="altyazi"></div><div id="simKart"></div></main>')

# kaydet / islem simde kapalı
R("function kaydet(){try{","function kaydet(){if(SIM)return;try{")
R("function islem(fn){GECMIS.push(JSON.stringify(S));","function islem(fn){if(!SIM)GECMIS.push(JSON.stringify(S));")

# butonlar
R("""     <button class="ana" onclick="fazGec('baskent')">Oyunu başlat ▶</button>`;""","""     <button onclick="simulasyon()" style="border-color:var(--altin)">🎬 Simülasyonu izle (oyun nasıl oynanır?)</button>
     <button class="ana" onclick="fazGec('baskent')">Oyunu başlat ▶</button>`;""")
R("""<button onclick="basilacaklar()">🖨</button>""","""<button onclick="basilacaklar()">🖨</button><button onclick="simulasyon()" title="Simülasyon">🎬</button>""")

# yeni kod: harita savaşı + simülasyon
R("/* ---------------- SEÇİM / TIKLAMA ---------------- */",r'''/* ---------------- HARİTA ÜSTÜ SAVAŞ ANİMASYONU ---------------- */
let SIM=false, simDur=false, simHiz=1;
const sb=ms=>new Promise((r,j)=>setTimeout(()=>simDur&&SIM?j('dur'):r(),ms/simHiz));
function tween(sure,f){return new Promise(r=>{const t0=performance.now();const ad=n=>{const p=Math.min(1,(n-t0)/(sure/simHiz));f(p);p<1?requestAnimationFrame(ad):r()};requestAnimationFrame(ad)})}
const yumusak=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
function sinirNoktasi(k,h){const a=REG[k],b=REG[h];return [a.x+(b.x-a.x)*.55,a.y+(b.y-a.y)*.55]}
function birlik(ust,href,x,y,w,ayna){const g=el('g',{transform:`translate(${x},${y})`},ust);const im=el('image',{href,x:-w/2,y:-w/2,width:w,height:w,class:'sprite'},g);if(ayna)im.setAttribute('transform','scale(-1,1)');return {g,x,y,im}}
function konum(b,x,y,j=0){b.x=x;b.y=y;b.g.setAttribute('transform',`translate(${x+(Math.random()-.5)*j},${y+(Math.random()-.5)*j})`)}
async function haritaSavas(k,h,nA,nD,kazandi,savunan){
  const L=katman.ok; L.innerHTML='';
  const a=REG[k],b=REG[h],[mx,my]=sinirNoktasi(k,h);
  const ux=(b.x-a.x),uy=(b.y-a.y),ul=Math.hypot(ux,uy)||1,nx=ux/ul,ny=uy/ul;
  const sayA=Math.max(3,Math.min(9,Math.round(nA/14))), sayD=Math.max(2,Math.min(9,Math.round(nD/14)));
  const renkA=takim(S.b[k].sahip).renk, renkD=savunan!=null?takim(savunan).renk:'#6b6253';
  // savaş sancakları
  const halka=el('circle',{cx:mx,cy:my,r:4,fill:'none',stroke:'#ffdf6b','stroke-width':2,opacity:.9},L);
  const sA=[],sD=[];
  for(let i=0;i<sayA;i++){const ox=(Math.random()-.5)*18,oy=(Math.random()-.5)*18;const u=birlik(L,i%3===2?A.sovalye2:A.sovalye,a.x+ox,a.y+oy,13,nx<0);u.hx=mx-nx*(6+Math.random()*8)-ny*((i-sayA/2)*3.2);u.hy=my-ny*(6+Math.random()*8)+nx*((i-sayA/2)*3.2);u.sx=u.x;u.sy=u.y;sA.push(u)}
  for(let i=0;i<sayD;i++){const ox=(Math.random()-.5)*18,oy=(Math.random()-.5)*18;const u=birlik(L,savunan==null?A.sovalye2:A.sovalye,b.x+ox,b.y+oy,13,nx>0);u.hx=mx+nx*(6+Math.random()*8)-ny*((i-sayD/2)*3.2);u.hy=my+ny*(6+Math.random()*8)+nx*((i-sayD/2)*3.2);u.sx=u.x;u.sy=u.y;sD.push(u)}
  const etk=el('text',{x:mx,y:my-26,class:'etiket',style:'font-size:12px'},L);etk.textContent=`${nA} ⚔ ${nD}`;
  okCizKatman(L,k,h,renkA);
  ses('davul');
  await tween(1000,p=>{const q=yumusak(p);sA.forEach(u=>konum(u,u.sx+(u.hx-u.sx)*q,u.sy+(u.hy-u.sy)*q,1.2));sD.forEach(u=>konum(u,u.sx+(u.hx-u.sx)*q*.9,u.sy+(u.hy-u.sy)*q*.9,1.2));halka.setAttribute('r',4+q*10)});
  // çarpışma
  const ikon=el('text',{x:mx,y:my,class:'savas-ikon'},L);ikon.textContent='⚔️';
  const kaybeden=kazandi?sD:sA, kazanan=kazandi?sA:sD;
  const olecekK=kaybeden.slice(), olecekW=kazanan.slice(0,Math.floor(kazanan.length*.35));
  let son=0;
  await tween(1700,p=>{
    ikon.setAttribute('font-size',22+Math.sin(p*40)*5);ikon.setAttribute('transform',`rotate(${Math.sin(p*30)*12} ${mx} ${my})`);
    halka.setAttribute('r',14+Math.sin(p*25)*3);
    [...sA,...sD].forEach(u=>u.g.style.opacity!=='0'&&konum(u,u.x,u.y,3.5));
    if(p-son>.045){son=p;
      for(let i=0;i<3;i++){const c=el('circle',{cx:mx+(Math.random()-.5)*16,cy:my+(Math.random()-.5)*14,r:1.4+Math.random()*1.6,class:'kivilcim'},L);const vx=(Math.random()-.5)*30,vy=(Math.random()-.5)*30;tween(380,q=>{c.setAttribute('cx',+c.getAttribute('cx')+vx*.04);c.setAttribute('cy',+c.getAttribute('cy')+vy*.04);c.setAttribute('opacity',1-q)}).then(()=>c.remove())}
      const d=el('circle',{cx:mx+(Math.random()-.5)*22,cy:my+(Math.random()-.5)*16,r:3,fill:'#c9b48a',opacity:.6},L);tween(700,q=>{d.setAttribute('r',3+q*8);d.setAttribute('opacity',.55*(1-q))}).then(()=>d.remove());
      if(Math.random()<.5)ses('tik');
    }
    const olK=Math.floor(p*olecekK.length*1.05), olW=Math.floor(p*olecekW.length);
    olecekK.slice(0,olK).forEach(u=>{u.g.style.transition='opacity .4s';u.g.style.opacity='0'});
    olecekW.slice(0,olW).forEach(u=>{u.g.style.transition='opacity .4s';u.g.style.opacity='0'});
    const azA=Math.round(nA-(kazandi?nA*.3:nA)*p), azD=Math.round(nD-(kazandi?nD:nD*.4)*p);etk.textContent=`${Math.max(0,azA)} ⚔ ${Math.max(0,azD)}`;
  });
  ikon.remove();
  ses(kazandi?'zafer':'yenilgi');
  const yasayan=kazanan.filter(u=>u.g.style.opacity!=='0');
  if(kazandi){
    await tween(800,p=>{const q=yumusak(p);yasayan.forEach((u,i)=>konum(u,u.x+(b.x+(i-yasayan.length/2)*4-u.x)*q*.25,u.y+(b.y-u.y)*q*.25))});
    const fb=el('g',{transform:`translate(${b.x},${b.y-6})`,class:'pop'},L);el('line',{x1:0,y1:0,x2:0,y2:-22,stroke:'#2a1a08','stroke-width':1.4},fb);el('path',{class:'bayrak',d:'M0 -22h13l-3 4l3 4h-13z',fill:renkA,stroke:'#1a1206','stroke-width':.8},fb);
    etk.textContent='🏆 '+b.ad+' düştü!';
  } else {
    await tween(800,p=>{yasayan.forEach(u=>{u.g.style.opacity=String(1-p)})});
    etk.textContent='🛡 '+b.ad+' direndi!';
  }
  await sb(SIM?700:500);
  L.innerHTML='';
}
function okCizKatman(L,a,b,renk){const A1=REG[a],B1=REG[b];el('path',{class:'ok',d:`M${A1.x},${A1.y}Q${(A1.x+B1.x)/2},${(A1.y+B1.y)/2-24} ${B1.x},${B1.y}`,style:`stroke:${renk};opacity:.7`},L)}
async function yuruyus(from,to,renk){
  const L=katman.ok;const a=REG[from],b=REG[to];if(from===to)return;
  const u=birlik(L,A.sovalye,a.x,a.y,11,b.x<a.x);
  await tween(650,p=>{const q=yumusak(p);konum(u,a.x+(b.x-a.x)*q,a.y+(b.y-a.y)*q-Math.sin(p*Math.PI)*8)});
  u.g.remove();
}

/* ---------------- SİMÜLASYON ---------------- */
function altyazi(m){const d=$('#altyazi');d.innerHTML=`<span>🎬 ${m}</span><button onclick="simDur=true">⏹ Durdur</button><button onclick="simHiz=simHiz===1?2:1;this.textContent=simHiz===1?'⏩ Hızlı':'▶ Normal'">${simHiz===1?'⏩ Hızlı':'▶ Normal'}</button>`;d.classList.add('acik')}
function simKart(html){const d=$('#simKart');if(!html){d.classList.remove('acik');return}d.innerHTML=html;d.classList.remove('acik');void d.offsetWidth;d.classList.add('acik')}
function simSaldiri(t,k,h,n,duel){
  const hb=S.b[h],ar=ARAZI[REG[h].arazi],D=mevcutAsker(h),savunan=hb.sahip;
  const savK=ar.k*(hb.kale?1.5:1)*(duel==='d'?1.25:1),salK=(bogazMi(k,h)?.8:1)*(duel==='a'?1.25:1);
  const gA=n*salK*(0.85+Math.random()*.3),gD=D*savK*(0.85+Math.random()*.3),kazandi=gA>gD;
  return {D,savunan,kazandi,uygula(){const T=takim(t);T.gida-=gidaMaliyet(n);S.b[k].asker-=n;
    if(kazandi){const kal=Math.max(1,Math.round(n*(1-Math.pow(gD/gA,1.5))));if(savunan!=null&&S.baskent[savunan]===h){const y=Math.floor(takim(savunan).altin/2);takim(savunan).altin-=y;T.altin+=y;S.baskent[savunan]=null}hb.sahip=t;hb.asker=kal;hb.notr=null;yeniler.add('k'+h)}
    else{const kal=Math.max(1,Math.round(D*(1-Math.pow(gA/gD,1.5))));savunan==null?hb.notr=kal:hb.asker=kal}}};
}
async function simulasyon(){
  if(SIM) return; SIM=true; simDur=false;
  const yedek=JSON.stringify(S), yedekG=GECMIS.slice(), yedekUI=JSON.stringify(S.ui);
  perdeKapat();
  const id=n=>REG.findIndex(r=>r.ad===n);
  try{
    S=yeniDurum(8); S.faz='baskent'; S.ui.hepsi=true; ciz();
    altyazi('Simülasyon başlıyor: 8 krallık, 60 bölge. Her adımda ne olduğunu burada okuyacaksın.');
    await sb(2600);
    // 1 BAŞKENT
    altyazi('1 · Başkent seçimi: isteyen krallık önce seçer. Haritada kale ve sancak belirir.');
    const caps=['İstanbul','Ankara','İzmir','Antalya','Trabzon','Erzurum','Diyarbakır','Adana'];
    for(let t=0;t<8;t++){const i=id(caps[t]);S.b[i].sahip=t;S.baskent[t]=i;S.ui.takim=t;yeniler.add('s'+i);ses('gong');ciz();flas(i);await sb(800)}
    // 2 TOPRAK
    S.faz='toprak';S.ui.takim=null;ciz();
    simKart(`<h3 style="color:var(--altin)">Toprak Yarışması · Soru 1</h3><p style="font-size:20px;font-weight:800">İstanbul hangi yıl fethedildi?</p><p class="ipucu">30 saniye… takımlar tahtalarını kaldırıyor</p>`);
    altyazi('2 · Toprak yarışması: doğru bilen 1 bölge, en hızlı bilen 2 bölge alır, yanlış bilen 15 altın.');
    await sb(2600);
    simKart(`<h3 style="color:var(--altin)">Cevap: 1453</h3><p>⚡ En hızlı: <b>${takim(1).ad}</b> → 2 bölge</p><p>✔ Doğru: 5 krallık → 1’er bölge</p><p>✘ Yanlış: 2 krallık → 15 altın</p>`);
    await sb(2600); simKart(null);
    altyazi('Krallıklar kendi sınırlarına komşu boş bölgeleri seçiyor…');
    let tur=0;
    while(bosBolgeler().length>8&&tur<12){tur++;
      for(let t=0;t<8;t++){S.ui.takim=t;S.ui.mod='toprak';const c=secilebilir();S.ui.mod=null;if(!c.length||bosBolgeler().length<=8)continue;const i=c[Math.floor(Math.random()*c.length)];S.b[i].sahip=t;yeniler.add('k'+i);ciz();flas(i);ses('tik');await sb(170)}}
    S.ui.takim=null;ciz();
    altyazi('Son 8 bölge boş kaldı: savaş başlayınca bunlar bağımsız beylik olacak (çizgili alanlar).');
    await sb(2600);
    // 3 ASKER
    S.faz='asker';ciz();
    altyazi('3 · Asker yarışması: doğru 40, en hızlı 50, yanlış 30 asker. Askerler başkentten bölgelere yürür.');
    await sb(1400);
    for(let t=0;t<8;t++){
      const ts=topraklar(t), bk=S.baskent[t]; let kalan=140+Math.round(Math.random()*4)*10;
      const paylar=ts.map(()=>Math.random()+.5);const top=paylar.reduce((a,b)=>a+b,0);
      const yur=ts.map((i,j)=>{const n=j===ts.length-1?kalan:Math.round(140*paylar[j]/top/5)*5;kalan-=n;return yuruyus(bk,i).then(()=>{S.b[i].asker+=Math.max(5,n);yeniler.add('k'+i);cizHarita()})});
      S.ui.takim=t;cizUst();await Promise.all(yur);await sb(250);
    }
    S.ui.takim=null;
    altyazi('Normal oyunda bu sayılar GİZLİDİR (?). Simülasyonda anlaşılsın diye açık gösteriyoruz.');
    await sb(2800);
    // 4 KAYNAK
    S.faz='kaynak';aktifTakimlar().forEach(t=>{t.altin+=250+Math.round(Math.random()*10)*10;t.gida+=40});ciz();
    altyazi('4 · Kaynak yarışması: altın ve gıda dağıtıldı. Altınla dükkândan asker, kale, pazar alınır; gıda ordunun erzakıdır.');
    await sb(3000);
    // 5 SAVAŞ
    S.faz='oyun';S.tur=1;bosBolgeler().forEach(i=>{S.b[i].notr=Math.round((60+Math.random()*90)/10)*10});ciz();
    simKart(`<div style="text-align:center"><div style="font-size:64px">🐪</div><h3 style="color:var(--altin);font-size:22px">1. Tur · Gezgin Tüccar</h3><p>Bu tur asker fiyatı yarı yarıya!</p></div>`);
    altyazi('5 · Savaş Çağı başladı. Her tur başında gelir dağıtılır ve bir olay kartı çekilir.');
    await sb(3000); simKart(null);
    // dükkan
    const t0=0, kaleYer=topraklar(t0).find(i=>i!==S.baskent[t0])??S.baskent[t0];
    altyazi(`${takim(t0).ad} dükkândan alışveriş yapıyor: sınır bölgesine kale, başkente pazar.`);
    S.b[kaleYer].kale=true;S.b[S.baskent[t0]].pazar=true;takim(t0).altin-=180;yeniler.add('b'+kaleYer);yeniler.add('b'+S.baskent[t0]);S.ui.takim=t0;ciz();flas(kaleYer);ses('para');
    await sb(2600);
    // keşif
    const kesifT=2;const kc=REG.map((r,i)=>i).filter(i=>S.b[i].sahip==null&&REG[i].komsu.some(k=>S.b[k].sahip===kesifT));
    if(kc.length){const i=kc[0];S.ui.takim=kesifT;ciz();
      altyazi(`${takim(kesifT).ad} ${REG[i].ad} bölgesine keşif gönderiyor (10 asker + 50 altın). Kesin sayı değil, aralık öğrenir.`);
      const g=S.b[i].notr,alt=Math.max(0,Math.round((g-Math.random()*40)/10)*10);
      await yuruyus(REG[i].komsu.find(k=>S.b[k].sahip===kesifT),i);
      simKart(`<h3 style="color:var(--altin)">🔍 Keşif raporu · ${REG[i].ad}</h3><p style="font-size:26px;font-weight:800">${alt} – ${alt+50} asker</p><p class="ipucu">${ARAZI[REG[i].arazi].not}. Az askerle risk mi, çok askerle garanti mi?</p>`);
      await sb(3200);simKart(null);}
    // sandık
    altyazi(`${takim(4).ad} kendi toprağında gizli sandık açıyor (20 altın)…`);
    S.ui.takim=4;ciz();const sd=topraklar(4)[1]??topraklar(4)[0];flas(sd);
    simKart(`<div style="text-align:center"><div style="font-size:70px">🧰</div><p>${REG[sd].ad} topraklarında sandık…</p></div>`);await sb(1500);
    simKart(`<div style="text-align:center"><div style="font-size:70px">💰</div><h3 style="color:var(--altin);font-size:26px">100 Altın!</h3></div>`);takim(4).altin+=80;ses('para');await sb(2200);simKart(null);
    // ittifak
    altyazi(`🤝 ${takim(5).ad} ile ${takim(6).ad} imzalı fermanla ittifak kurdu: artık birbirlerine saldıramazlar.`);
    S.ittifak.push([5,6]);ciz();ses('zafer');await sb(2800);
    // savaşlar
    const seferler=[];
    for(let t=0;t<8&&seferler.length<5;t++){
      const own=topraklar(t).sort((a,b)=>S.b[b].asker-S.b[a].asker);
      for(const k of own){const hs=REG[k].komsu.filter(j=>S.b[j].sahip!==t&&!(S.b[j].sahip!=null&&muttefik(t,S.b[j].sahip)));if(hs.length&&S.b[k].asker>10){const h=hs.sort((x,y)=>(S.b[y].sahip==null)-(S.b[x].sahip==null))[seferler.length%2?0:hs.length-1];if(!seferler.some(s=>s.h===h||s.k===h||s.h===k)){seferler.push({t,k,h});break}}}
    }
    for(let si=0;si<seferler.length;si++){
      const {t,k,h}=seferler[si];const T=takim(t),hb=S.b[h];
      if(S.b[k].sahip!==t||S.b[k].asker<4) continue;
      S.ui.takim=t;S.ui.mod='saldir';S.ui.kaynak=k;ciz();
      const n=S.b[k].asker-2;const hedefAd=hb.sahip!=null?takim(hb.sahip).ad:'bağımsız beylik';
      const ar=ARAZI[REG[h].arazi];
      altyazi(`⚔ ${T.ad}, ${REG[k].ad} → ${REG[h].ad} (${hedefAd}) seferine ${n} asker gönderiyor. Arazi: ${ar.ad}${ar.k>1?' — '+ar.not:''}.`);
      await sb(2400);
      let duel=null;
      if(si===1){duel=Math.random()<.5?'a':'d';
        simKart(`<div style="text-align:center"><div style="font-size:54px">🤺</div><h3 style="color:var(--altin)">Komutan düellosu!</h3><p>Taş-kâğıt-makas, 3'te 2</p><p style="font-size:20px;font-weight:800">Kazanan: ${duel==='a'?'saldıran':'savunan'} komutan → güç ×1,25</p></div>`);
        altyazi('Fiziksel düello: iki takımın komutanı salonda ortaya çıkar, kazanan tarafın ordusu güçlenir.');
        await sb(3200);simKart(null);}
      S.ui.mod=null;S.ui.kaynak=null;
      const sv=simSaldiri(t,k,h,n,duel);
      await haritaSavas(k,h,n,sv.D,sv.kazandi,sv.savunan);
      sv.uygula();ciz();flas(h);
      altyazi(sv.kazandi?`🏆 ${REG[h].ad} artık ${T.ad} toprağı!`:`🛡 ${REG[h].ad} savunmayı tuttu, ${T.ad} geri çekildi.`);
      await sb(2200);
    }
    // turnuva
    simKart(`<div style="text-align:center"><div style="font-size:60px">🏆</div><h3 style="color:var(--altin)">Krallar Turnuvası · Bardak Kulesi</h3><p>Her krallıktan 1 kişi, 60 saniye. Kazanan: <b>${takim(3).ad}</b> → 100 altın + 20 asker</p></div>`);
    altyazi('Her tur salonda bir mini oyun oynanır; fiziksel kazanan oyunda ödül alır.');
    takim(3).altin+=100;await sb(3400);simKart(null);
    // tur sonu
    S.ui.takim=null;ciz();
    const sira=aktifTakimlar().map(t=>({t,p:puan(t)})).sort((a,b)=>b.p-a.p).slice(0,3);
    simKart(`<h3 style="color:var(--altin)">1. Tur sonu · Sıralama</h3>${sira.map((x,i)=>`<p style="font-size:18px">${['🥇','🥈','🥉'][i]} ${armaSVG(x.t.id,18)} <b>${x.t.ad}</b> — ${x.p} puan</p>`).join('')}<p class="ipucu">Oyun 6 tur sürer. En çok puanı toplayan Anadolu’nun hükümdarı olur.</p>`);
    altyazi('Bir tur böyle geçer. Simülasyon bitti; oyunun kaldığın yere dönülüyor.');
    await sb(5200);
  }catch(e){ if(e!=='dur') console.error(e); }
  finally{ SIM=false; simKart(null); $('#altyazi').classList.remove('acik'); katman.ok.innerHTML=''; S=JSON.parse(yedek); GECMIS=yedekG; S.ui=JSON.parse(yedekUI); ciz(); }
}

/* ---------------- SEÇİM / TIKLAMA ---------------- */''')
open(p,'w').write(s);print('ok')
