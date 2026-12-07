# Couleur du haut de chaque image mobile (barre d'état de la maquette iPhone).
import json,glob
from PIL import Image
for f in glob.glob('captures/clips/*/index.json'):
    d=json.load(open(f,encoding='utf8'))
    if d['role']=='web': continue
    import os; dossier=os.path.dirname(f)
    for im in d['images']:
        x=Image.open(f"{dossier}/{im['f']}").convert('RGB')
        bande=x.crop((0,0,x.width,8)).resize((1,1),Image.BILINEAR).getpixel((0,0))
        im['c']='#%02x%02x%02x'%bande
    json.dump(d,open(f,'w',encoding='utf8'))
    print(f, len(d['images']))
