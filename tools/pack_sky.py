# float panoramas -> log-encoded WebP (top: colour, bottom: coverage) + half-float LUT
import numpy as np,sys,json
from PIL import Image
W,H=6144,1152; WORK=sys.argv[1]; K=.02; LM=np.log2(1+64/K)
for m in sys.argv[2:]:
    im=np.fromfile(f'{WORK}/fin_{m}_pan.f32','<f4').reshape(H,W,4)[::-1]
    a=np.clip(im[...,3:],0,1); c=np.where(a>1e-3,im[...,:3],np.nan)
    # fill empty texels with local mean colour so filtering never pulls in black
    from scipy.ndimage import uniform_filter
    v=np.where(np.isnan(c),0,c); w=(a>1e-3).astype(float)[...,0]
    num=np.dstack([uniform_filter(v[...,k]*w,61,mode='wrap') for k in range(3)]); den=uniform_filter(w,61,mode='wrap')[...,None]
    glob=(v*w[...,None]).sum((0,1))/max(w.sum(),1); fill=np.where(den>1e-3,num/np.maximum(den,1e-3),glob)
    c=np.where(np.isnan(c),fill,c); e=np.log2(1+np.maximum(c,0)/K)/LM
    rng=np.random.default_rng(1); q=lambda x:np.clip(x*255+rng.random(x.shape[:2]+(1,)),0,255).astype(np.uint8)
    out=np.vstack([q(e),np.repeat(q(a),3,2)]); Image.fromarray(out).save(f'../assets/sky_{m}.webp',quality=86,method=6)
    np.fromfile(f'{WORK}/fin_{m}_lut.f32','<f4').astype('<f2').tofile(f'../assets/sky_{m}.bin')
    print(m,'ok')
