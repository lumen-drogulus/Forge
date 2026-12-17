import sys, glob
from PIL import Image
pre=sys.argv[1]; cols=int(sys.argv[2]) if len(sys.argv)>2 else 4
fs=sorted(glob.glob(f'shots/{pre}*.png'), key=lambda f:int(f[len('shots/'+pre):-4]))
ims=[Image.open(f).resize((348,348)) for f in fs]
rows=(len(ims)+cols-1)//cols
S=Image.new('RGB',(cols*350,rows*350),(40,40,40))
for i,im in enumerate(ims): S.paste(im,((i%cols)*350,(i//cols)*350))
S.save(f'shots/_{pre}.png'); print(len(ims))
