# Fictional sponsor boards + spectators atlas
import numpy as np, os
from PIL import Image, ImageDraw, ImageFont
O='../assets/'; I='/usr/share/fonts/opentype/inter/'; Z='/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
B=[('VELARO','轮胎 · TYRES',(196,32,28),(255,255,255)),('海岸环道','COASTA CIRCUIT 4.33 KM',(244,242,236),(18,42,74)),('NORDVIND','能源 ENERGY',(18,58,104),(250,214,70)),('LUMEN','高动态影像 HDR',(16,18,22),(250,250,250)),
   ('TIDEWATER','PORTO COASTA',(0,112,118),(240,250,248)),('KESTREL','航空仪表',(250,196,34),(24,24,26)),('OROLUX','CHRONOGRAPH',(28,60,46),(236,220,176)),('ARCO ROSSO','赛车学校',(240,240,240),(200,30,36))]
W,H=1024,128; im=Image.new('RGB',(W,H*8))
for i,(a,b,bg,fg) in enumerate(B):
    d=ImageDraw.Draw(im); y=i*H; d.rectangle([0,y,W,y+H],fill=bg); cjk=ord(a[0])>999
    f=ImageFont.truetype(Z,92) if cjk else ImageFont.truetype(I+'InterDisplay-BlackItalic.otf',100); g=ImageFont.truetype(Z,40)
    w=f.getlength(a); w2=g.getlength(b); x=(W-w-w2-40)/2; d.text((x,y+H/2),a,font=f,fill=fg,anchor='lm'); d.text((x+w+40,y+H/2+6),b,font=g,fill=fg,anchor='lm'); d.rectangle([0,y+H-7,W,y+H],fill=tuple(int(v*.7) for v in fg)); 
im.save(O+'ads.webp',quality=90,method=6)
R=np.random.default_rng(4); C=Image.new('RGBA',(1024,128),(90,80,75,0)); d=ImageDraw.Draw(C)
for k in range(16):
    x=k*64+32; sk=[(224,178,146),(198,146,110),(142,96,68),(236,196,168)][R.integers(4)]; sh=tuple(int(v) for v in [(208,52,44),(240,240,236),(34,74,140),(246,196,52),(36,38,42),(56,140,110),(230,120,60),(150,170,200)][k%8]); hr=[(36,28,24),(84,56,34),(20,18,18),(170,130,80)][R.integers(4)]
    d.rounded_rectangle([x-15,50,x+15,96],7,fill=sh+(255,)); d.rounded_rectangle([x-14,88,x+14,128],5,fill=(46,54,76,255) if k%3 else (150,140,120,255))
    up=k%3==0
    if up:
        d.line([(x-14,56),(x-24,22)],fill=sk+(255,),width=7); d.line([(x+14,56),(x+25,20)],fill=sk+(255,),width=7)
    else: d.line([(x-15,56),(x-19,86)],fill=sk+(255,),width=7); d.line([(x+15,56),(x+19,86)],fill=sk+(255,),width=7)
    d.ellipse([x-10,24,x+10,50],fill=sk+(255,)); d.pieslice([x-11,21,x+11,48],180,360,fill=hr+(255,)); 
    if k%4==1: d.rectangle([x-12,22,x+12,30],fill=sh+(255,))
    d.rectangle([x+6,52,x+15,96],fill=tuple(int(v*.72) for v in sh)+(255,))
C.save(O+'crowd.webp',quality=90,method=6,exact=True)
