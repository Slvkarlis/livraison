import sys
from PIL import Image
film=sys.argv[1]; ts=sys.argv[2].split(','); cols=int(sys.argv[3]) if len(sys.argv)>3 else 4
a=[Image.open(f'captures/apercu/{film}-{t}.png').convert('RGB') for t in ts]
w=640 if a[0].width>a[0].height else 300
a=[x.resize((w,int(x.height*w/x.width))) for x in a]
rows=(len(a)+cols-1)//cols
s=Image.new('RGB',(cols*(w+4),rows*(a[0].height+4)),'white')
for i,x in enumerate(a): s.paste(x,((i%cols)*(w+4),(i//cols)*(a[0].height+4)))
s.save('captures/tmp.jpg',quality=85)
