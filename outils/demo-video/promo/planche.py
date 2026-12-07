import sys
from PIL import Image
fs=sys.argv[2:]; out=sys.argv[1]
a=[Image.open(f).convert('RGB') for f in fs]
h=900; a=[x.resize((int(x.width*h/x.height),h)) for x in a]
s=Image.new('RGB',(sum(x.width for x in a)+10*len(a),h),'black'); X=0
for x in a: s.paste(x,(X,0)); X+=x.width+10
s.save(out,quality=85)
