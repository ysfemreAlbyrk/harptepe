import json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
C='k3d/castle-kit/Models/GLB format/';F='k3d/fantasy-town-kit/Models/GLB format/';P='k3d/pirate-kit/Models/GLB format/'
ad={}
for n in ['tower-square','tower-hexagon-base','tower-base','tower-top','gate','wall','wall-corner','tower-square-top-roof-high','tower-square-mid-windows','tower-hexagon-roof','flag','flag-banner-long','siege-catapult','siege-trebuchet','siege-ram','siege-tower','metal-gate','wall-doorway']: ad['c_'+n]={'parcalar':[{'dosya':C+n+'.glb'}],'boy':256}
for n in ['tower-complete-large','tower-complete-small','castle-wall','castle-gate','cannon','cannon-mobile','tower-watch','flag-high','barrel','crate']: ad['p_'+n]={'parcalar':[{'dosya':P+n+'.glb'}],'boy':256}
for n in ['windmill','watermill','stall-red','stall-green','cart','fountain-round','banner-red','tree','hedge','stall-bench']: ad['f_'+n]={'parcalar':[{'dosya':F+n+'.glb'}],'boy':256}
ad['asker']={'parcalar':[{'dosya':'asker.stl','yukseklik':1}],'boy':256}
ad['asker_duz']={'parcalar':[{'dosya':'asker.stl','yukseklik':1,'duzelt':True}],'boy':256}
json.dump(ad,open('katalog.json','w'))
print(len(ad))
