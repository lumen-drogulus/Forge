import sys
from PIL import Image
pre, n = sys.argv[1], int(sys.argv[2])
ims=[Image.open(f'shots/{pre}{i}.png') for i in range(n)]
w,h=ims[0].size; o=Image.new('RGB',(w*n,h))
for i,im in enumerate(ims): o.paste(im,(i*w,0))
o.save(f'shots/{pre}.png')
