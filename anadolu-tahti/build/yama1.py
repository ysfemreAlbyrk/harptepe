import re
p='oyun.html'; s=open(p).read()
def R(old,new,cnt=1):
    global s
    n=s.count(old)
    assert n==cnt, (n, old[:80])
    s=s.replace(old,new)

# --- CSS
R("#harita-kutu{position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,var(--deniz1),var(--deniz2))}",
  "#harita-kutu{position:relative;overflow:hidden;background:#a9cbe2}")
R(".bolge{stroke:#3b2f1c;stroke-width:1.1;transition:fill .5s;cursor:pointer}",
  ".bolge{stroke:rgba(52,34,14,.55);stroke-width:.8;transition:fill .5s,fill-opacity .5s;cursor:pointer;mix-blend-mode:multiply}\n.bolge.sahipli{stroke:rgba(30,18,6,.8);stroke-width:1.1}\n.sprite{pointer-events:none;filter:drop-shadow(0 2px 1.5px rgba(0,0,0,.55))}\n.arma-k{display:inline-block;vertical-align:middle}")
R(".etiket{font:600 8.5px Inter,sans-serif;fill:#2a2012;",".etiket{font:700 8.5px Inter,sans-serif;fill:#2a2012;")
R(".deniz-ad{font:italic 600 16px Cinzel,Georgia,serif;fill:#8fb7d1;opacity:.55;",".deniz-ad{font:italic 600 16px Cinzel,Georgia,serif;fill:#3f6f93;opacity:.7;")

# --- assets const
R("const MAP = /*__MAP__*/null;","const MAP = /*__MAP__*/null;\nconst A = /*__ASSETS__*/null;")

# --- names
R("const AD_ONERI = ['Kızıl Ejder','Mavi Kartal','Yeşil Sancak','Altın Arslan','Mor Kule','Turuncu Şahin','Turkuaz Dalga','Pembe Gül','Kahve Ayı','Gece Kurdu','Zeytin Dalı','Kara Kale'];",
  "const AD_ONERI = ['Kızıl Ejder','Mavi Kartal','Yeşil Geyik','Altın Arslan','Mor Baykuş','Turuncu Şahin','Turkuaz Yunus','Pembe Gül','Boz Ayı','Gece Kurdu','Zeytin Koç','Kara At'];\n"
  "function armaSVG(i,boy=28){const t=S?.takimlar?.[i];const renk=t?t.renk:RENK[i][1];return `<svg class=\"arma-k\" width=\"${boy}\" height=\"${boy*1.18}\" viewBox=\"0 0 100 118\"><path d=\"M6 6h88v46c0 34-22 52-44 62C28 104 6 86 6 52z\" fill=\"${renk}\" stroke=\"#e8c66a\" stroke-width=\"6\"/><path d=\"M6 6h88v46c0 34-22 52-44 62C28 104 6 86 6 52z\" fill=\"url(#parlak)\" opacity=\".0\"/><g transform=\"translate(20,18) scale(.117)\"><path d=\"${A.arma[i%A.arma.length]}\" fill=\"#fff\" stroke=\"#1a1206\" stroke-width=\"10\" paint-order=\"stroke\"/></g></svg>`}")

# --- harita kurulumu (komple değiştir)
i0=s.index("function haritaKur(){"); i1=s.index("function saray(g,renk,yeni){")
s=s[:i0]+r'''function haritaKur(){
  svg.innerHTML='';
  const Rm=MAP.resim; svg.setAttribute('viewBox',`${Rm.x} ${Rm.y} ${Rm.w} ${Rm.h}`);
  const defs=el('defs',{},svg);
  defs.innerHTML=`
   <pattern id="tarama" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#5a4a32" stroke-width="1.6" opacity=".45"/></pattern>
   <mask id="disMaske"><rect x="-50" y="-50" width="1300" height="650" fill="#fff"/><path d="${MAP.outline}" fill="#000"/></mask>
   <marker id="okucu" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ffdf6b"/></marker>`;
  el('image',{href:A.relief,x:Rm.x,y:Rm.y,width:Rm.w,height:Rm.h,preserveAspectRatio:'none'},svg);
  el('rect',{x:Rm.x,y:Rm.y,width:Rm.w,height:Rm.h,fill:'#f3eee2',opacity:.5,mask:'url(#disMaske)','pointer-events':'none'},svg);
  [['K A R A D E N İ Z',300,40,0],['A K D E N İ Z',430,512,0],['E G E',14,300,-90],['Marmara',150,123,0]].forEach(([t,x,y,r])=>{const e=el('text',{x,y,class:'deniz-ad'},svg);e.textContent=t;if(t==='Marmara')e.style.fontSize='9px';if(r)e.setAttribute('transform',`rotate(${r} ${x} ${y})`)});
  const g1=el('g',{transform:'translate(700,14)'},svg);el('text',{class:'gemi',style:'font-size:20px'},g1).textContent='⛵';
  const g2=el('g',{transform:'translate(280,505)'},svg);el('text',{class:'gemi',style:'font-size:18px;animation-delay:-2s'},g2).textContent='⛵';
  pusula(36,470);
  katman.bolge=el('g',{},svg);
  REG.forEach((r,i)=>{const p=el('path',{d:r.d,class:'bolge','data-i':i},katman.bolge);p.addEventListener('click',()=>bolgeTik(i));
    const tt=el('title',{},p);tt.textContent=`${r.ad}${r.iller.length?' (+'+r.iller.join(', ')+')':''} · ${ARAZI[r.arazi].ad} · ${GRUP[r.grup]}`;});
  el('path',{d:MAP.outline,fill:'none',stroke:'#3b2a14','stroke-width':1.4,'pointer-events':'none'},svg);
  katman.arazi=el('g',{},svg);
  REG.forEach(r=>araziSus(r));
  katman.ittifak=el('g',{},svg);
  katman.ust=el('g',{},svg);
  katman.ok=el('g',{},svg);
}
function pusula(x,y){const g=el('g',{transform:`translate(${x},${y})`,opacity:.8},svg);el('circle',{r:22,fill:'rgba(255,255,255,.35)',stroke:'#6b5320','stroke-width':1.5},g);el('path',{d:'M0-26L5 0L0 26L-5 0Z',fill:'#7a5c22'},g);el('path',{d:'M-26 0L0 4L26 0L0-4Z',fill:'#a8884a'},g);const t=el('text',{y:-29,'text-anchor':'middle',fill:'#6b5320',style:'font:800 10px Cinzel'},g);t.textContent='K'}
function img(ust,href,x,y,w,cls='sprite'){return el('image',{href,x:x-w/2,y:y-w/2,width:w,height:w,class:cls},ust)}
function araziSus(r){
  const ad={dag:A.kaya,orman:A.agac,tepe:A.tepe}[r.arazi]; if(!ad) return;
  img(katman.arazi,ad,r.x+17,r.y+11,r.arazi==='orman'?13:12);
}
'''+s[i1:]

# --- saray: Kenney kalesi + bayrak + arma
i0=s.index("function saray(g,renk,yeni){"); i1=s.index("const yeniler=new Set();")
s=s[:i0]+r'''function saray(g,tid,yeni){
  const renk=takim(tid).renk;
  const s=el('g',{class:yeni?'pop':''},g);
  el('ellipse',{cx:0,cy:9,rx:16,ry:4,fill:'rgba(0,0,0,.25)'},s);
  img(s,A.saray,0,-2,34);
  el('line',{x1:0,y1:-14,x2:0,y2:-32,stroke:'#2a1a08','stroke-width':1.3},s);
  const b=el('g',{transform:'translate(0,-32)'},s);el('path',{class:'bayrak',d:'M0 0h14l-3.5 4l3.5 4h-14z',fill:renk,stroke:'#1a1206','stroke-width':.8},b);
  const a=el('g',{transform:'translate(-24,-12) scale(.13)'},s);
  el('path',{d:'M6 6h88v46c0 34-22 52-44 62C28 104 6 86 6 52z',fill:renk,stroke:'#e8c66a','stroke-width':7},a);
  const e=el('g',{transform:'translate(20,18) scale(.117)'},a);el('path',{d:A.arma[tid%A.arma.length],fill:'#fff'},e);
}
'''+s[i1:]

# --- cizHarita içi
R("p.style.fill=fill; p.style.fillOpacity=b.sahip!=null?.78:1;","p.style.fill=fill; p.style.fillOpacity=b.sahip!=null?.62:1; p.classList.toggle('sahipli',b.sahip!=null);")
R("if(b.sahip!=null) fill=takim(b.sahip).renk; else if(S.faz==='oyun'||S.faz==='bitti') fill='url(#tarama)'; else fill='transparent';",
  "if(b.sahip!=null) fill=takim(b.sahip).renk; else if(S.faz==='oyun'||S.faz==='bitti') fill='url(#tarama)'; else fill='rgba(255,255,255,0.01)';")
R("if(isB){const g=el('g',{transform:`translate(${r.x},${r.y-12})`},u);saray(g,takim(baskentler[i]).renk,yeniler.has('s'+i))}",
  "if(isB){const g=el('g',{transform:`translate(${r.x},${r.y-12})`},u);saray(g,baskentler[i],yeniler.has('s'+i))}\n    else if(b.sahip==null&&(S.faz==='oyun'||S.faz==='bitti')) img(u,A.kule,r.x-15,r.y+3,16);")
R("""    const binalar=[b.kale&&'🏰',b.pazar&&'🪙',b.ciftlik&&'🌾',b.kisla&&'⚔️'].filter(Boolean);
    binalar.forEach((ik,j)=>{const t=el('text',{x:r.x-((binalar.length-1)*6)+j*12,y:r.y+(isB?31:21),class:'ikon'+(yeniler.has('b'+i)?' pop':'')},u);t.textContent=ik});""",
"""    const binalar=[b.kale&&A.kale,b.pazar&&A.pazar,b.ciftlik&&A.ciftlik,b.kisla&&A.kisla].filter(Boolean);
    binalar.forEach((ik,j)=>img(u,ik,r.x-((binalar.length-1)*7.5)+j*15,r.y+(isB?33:23),15,'sprite'+(yeniler.has('b'+i)?' pop':'')));""")
open(p,'w').write(s); print('ok')
