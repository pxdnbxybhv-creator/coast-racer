# composite preview of a sky bake:  skyview.py prefix W H out.png [exposure]
import numpy as np,sys
from PIL import Image
from scipy.ndimage import map_coordinates
pre,W,H,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; ex=float(sys.argv[5]) if len(sys.argv)>5 else 1
im=np.fromfile(pre+'_pan.f32','<f4').reshape(H,W,4); lut=np.fromfile(pre+'_lut.f32','<f4').reshape(192,256,3)
t=(np.arange(H)+.5)/H; e=t**1.55*np.pi/2; r=np.sqrt(e/(np.pi/2))*.5+.5
yy=np.repeat((r*192-.5)[:,None],W,1); xx=np.repeat(((np.arange(W)+.5)/W*256-.5)[None],H,0)
bg=np.dstack([map_coordinates(lut[...,k],[yy,xx],order=1,mode='nearest') for k in range(3)])
c=bg*(1-im[...,3:])+im[...,:3]*im[...,3:]; c=c*ex; c=c*(1+c/16)/(1+c); 
Image.fromarray((np.clip(c[::-1],0,1)**(1/2.2)*255).astype(np.uint8)).save(out)
print('lut max',lut.max((0,1)),'pan max',im[...,:3].max(),'zenith',lut[-1].mean(0),'horizon',lut[100].mean(0),'alpha mean',im[...,3].mean())
