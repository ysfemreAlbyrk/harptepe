import os, sys
d = sys.argv[1]; fs = sorted(f for f in os.listdir(d) if f.endswith('.png'))
h = '<body style="margin:0;background:#b9cfa0;display:flex;flex-wrap:wrap;font:11px sans-serif">' + ''.join(f'<div style="width:150px;height:160px;text-align:center"><img src="{f}" style="max-width:140px;max-height:140px"><br>{f[:-4]}</div>' for f in fs)
open(os.path.join(d, 'index.html'), 'w').write(h); print(len(fs))
