import sys
from PIL import Image, ImageDraw, ImageFont
d,size,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
rows=[("conventional-deadlift","bot"),("conventional-deadlift","top"),("wide-lat-pulldown","bot"),("wide-lat-pulldown","top"),("farmer-carry","0.3")]
import os
cols=[tuple(x.split("=")) for x in os.environ["COLS"].split("|")]
pad,head=12,40
W=pad+len(cols)*(size+pad); H=head+len(rows)*(size+pad)+pad
im=Image.new("RGB",(W,H),"#0B0C0E"); dr=ImageDraw.Draw(im)
try: f=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",max(14,size//22))
except: f=ImageFont.load_default()
for j,(t,lab) in enumerate(cols): dr.text((pad+j*(size+pad)+6,10),lab,fill="#F5A524",font=f)
for i,(m,k) in enumerate(rows):
  for j,(t,_) in enumerate(cols):
    im.paste(Image.open(f"{d}/{m}_{k}_{t}.png").convert("RGB"),(pad+j*(size+pad),head+i*(size+pad)))
im.save(out); print(out,im.size)
