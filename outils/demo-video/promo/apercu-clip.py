# Planche de contrôle d'un clip : N images régulièrement espacées dans le temps.
import json,sys
from PIL import Image
d=sys.argv[1]; n=int(sys.argv[2]) if len(sys.argv)>2 else 8
ix=json.load(open(f'captures/clips/{d}/index.json'))
im=ix['images']; t0=ix['debut']; t1=ix['fin']
sel=[]
for k in range(n):
    t=t0+(t1-t0)*(k+.5)/n
    f=[x for x in im if x['t']<=t]; f=f[-1] if f else im[0]; sel.append((t-t0,f['f']))
a=[Image.open(f'captures/clips/{d}/{f}').convert('RGB') for _,f in sel]
h=600 if ix['role']!='web' else 360; a=[x.resize((int(x.width*h/x.height),h)) for x in a]
cols=min(n, 8 if ix['role']!='web' else 4); rows=(n+cols-1)//cols
W=a[0].width
s=Image.new('RGB',(cols*(W+6),rows*(h+6)),'black')
for i,x in enumerate(a): s.paste(x,((i%cols)*(W+6),(i//cols)*(h+6)))
s.save('captures/tmp.jpg',quality=80); print([round(t,1) for t,_ in sel])
