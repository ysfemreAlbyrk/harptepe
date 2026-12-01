import json, os, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
C='k3d/castle-kit/Models/GLB format/';F='k3d/fantasy-town-kit/Models/GLB format/';P='k3d/pirate-kit/Models/GLB format/'
def c(n,**k): return {'dosya':C+n+'.glb',**k}
def f(n,**k): return {'dosya':F+n+'.glb',**k}
def p(n,**k): return {'dosya':P+n+'.glb',**k}
TAKIM='#c9a227'
S={}
# Başkent kalesi: ortada 3 katlı burç, dört köşe kule, sur duvarları, kapı, sancak
S['saray']={'boy':512,'parcalar':[
  c('tower-square'), c('tower-square-mid-windows',konum=[0,1,0]), c('tower-square-top-roof-high',konum=[0,2,0]),
  c('flag',konum=[0,3.05,0],boya='#b32020'),
  c('tower-base',konum=[-1.5,0,-1.5]), c('tower-base',konum=[1.5,0,-1.5]), c('tower-base',konum=[-1.5,0,1.5]), c('tower-base',konum=[1.5,0,1.5]),
  c('tower-top',konum=[-1.5,1,-1.5]), c('tower-top',konum=[1.5,1,-1.5]), c('tower-top',konum=[-1.5,1,1.5]), c('tower-top',konum=[1.5,1,1.5]),
  c('wall',konum=[-0.5,0,-1.5]), c('wall',konum=[0.5,0,-1.5]),
  c('wall',konum=[-1.5,0,-0.5],don=90), c('wall',konum=[-1.5,0,0.5],don=90), c('wall',konum=[1.5,0,-0.5],don=90), c('wall',konum=[1.5,0,0.5],don=90),
  c('wall-doorway',konum=[0,0,1.5]), c('wall',konum=[-1,0,1.5],olcek=1), c('wall',konum=[1,0,1.5]),
  c('flag-banner-long',konum=[-0.5,0.2,1.62],boya='#b32020'), c('flag-banner-long',konum=[0.5,0.2,1.62],boya='#b32020'),
]}
# Sur: kapılı duvar + iki burç
S['sur']={'boy':384,'parcalar':[c('wall-doorway'),c('wall',konum=[-1,0,0]),c('wall',konum=[1,0,0]),c('tower-hexagon-base',konum=[-2,0,0]),c('tower-hexagon-base',konum=[2,0,0]),c('tower-top',konum=[-2,1,0]),c('tower-top',konum=[2,1,0])]}
S['top']={'boy':320,'parcalar':[p('cannon-mobile'),p('cannon-ball',konum=[0.55,0,0.45]),p('cannon-ball',konum=[0.7,0,0.25]),p('barrel',konum=[-0.6,0,0.4],olcek=.7)]}
S['pazar']={'boy':384,'parcalar':[f('stall-red'),f('stall-green',konum=[1.15,0,0.2]),f('cart',konum=[-0.4,0,1.1],don=30),p('barrel',konum=[0.6,0,1],olcek=.5),p('crate',konum=[1.3,0,1.1],olcek=.5)]}
S['kisla']={'boy':384,'parcalar':[c('tower-square'),c('tower-square-top-roof-high',konum=[0,1,0]),c('tower-square',konum=[1,0,0]),c('tower-square-top-roof-high',konum=[1,1,0]),c('wall-doorway',konum=[0.5,0,0.9]),c('flag-banner-long',konum=[0.1,0.3,0.55],boya='#b32020'),c('siege-catapult',konum=[-1.1,0,0.9],olcek=.8)]}
S['ciftlik']={'boy':384,'parcalar':[f('watermill'),f('cart',konum=[-1,0,0.9],don=-20),p('barrel',konum=[0.9,0,0.8],olcek=.55),p('barrel',konum=[1.25,0,0.5],olcek=.55),p('crate',konum=[0.95,0,1.25],olcek=.5),f('tree',konum=[1.1,0,-1]),f('tree',konum=[-1.1,0,-0.8],olcek=.8)]}
S['beylik']={'boy':320,'parcalar':[p('tower-complete-small'),c('flag',konum=[0,1.7,0],boya='#5d564b')]}
S['mancinik']={'boy':320,'parcalar':[c('siege-catapult')]}
S['asker']={'boy':320,'yon':25,'parcalar':[{'dosya':'asker.stl','yukseklik':1,'duzelt':True,'renk':'#a9adb3'}]}
RENK=['#d64545', '#3a6fd8', '#3f9b4f', '#e0b030', '#8a4fc8', '#e07a2e', '#1fa5a5', '#d6559a', '#8b5a2b', '#2b3a8f', '#7a8c2e', '#4a4a4a']
for i,r in enumerate(RENK): S[f'asker{i}']={'boy':160,'yon':25,'parcalar':[{'dosya':'asker.stl','yukseklik':1,'duzelt':True,'renk':r,'metal':.35,'puruz':.45}]}
json.dump(S,open('sahneler.json','w')); print(len(S))
