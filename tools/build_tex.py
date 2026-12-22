import numpy as np, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
W=os.environ.get('WORK','/tmp/coast-work'); A=W+'/assets/'; O='../assets/'
R=np.random.default_rng(8)
g=lambda a,s:gaussian_filter(a,s,mode='wrap')
def U8(a): return (np.clip(a,0,1)*255+.5).astype(np.uint8)
def jpg(a,n,q=90): Image.fromarray(U8(a)).save(O+n,quality=q,subsampling=0,optimize=True); print(n,os.path.getsize(O+n)//1024,'KB')
def webp(a,n,q=88): Image.fromarray(U8(a)).save(O+n,quality=q,method=6); print(n,os.path.getsize(O+n)//1024,'KB')
def nrm(h,k): gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; l=1/np.sqrt(gx*gx+gy*gy+1); return -gx*l*.5+.5,-gy*l*.5+.5
def tnoise(n,cells,seed,o=1):
    r=np.random.default_rng(seed); s=0;a=1;t=0
    for k in range(o):
        c=cells*2**k; q=r.standard_normal((c,c)); y,x=np.mgrid[0:n,0:n]/n*c; s=s+a*map_coordinates(q,[y,x],order=3,mode='grid-wrap'); t+=a*a; a*=.5
    return s/np.sqrt(t)
# --- asphalt: histogram-preserving resynthesis from the crack-free part of asphalt_02
al=np.asarray(Image.open(A+'b/asphalt_02_diff_1k.jpg').convert('RGB'),float)/255; ro=np.asarray(Image.open(A+'b/asphalt_02_rough_1k.jpg').convert('L'),float)/255
src=np.dstack([al,ro])[:,170:590]; mean=src.mean((0,1)); src=src-np.dstack([gaussian_filter(src[...,k],50) for k in range(4)])+mean
lum=src[...,:3].mean(2); chroma=src[...,:3]/np.maximum(lum[...,None],1e-3); order=np.argsort(lum.ravel()); from scipy.stats import norm
gs=np.empty(lum.size); gs[order]=norm.ppf((np.arange(lum.size)+.5)/lum.size); gs=gs.reshape(lum.shape); srt=np.sort(lum.ravel())
n=1024; acc=np.zeros((n,n));w2=np.zeros((n,n)); P=192; win=np.outer(np.hanning(P),np.hanning(P))
for cy in range(0,n,64):
    for cx in range(0,n,64):
        y0=R.integers(0,src.shape[0]-P);x0=R.integers(0,src.shape[1]-P); ys=(np.arange(P)+cy+R.integers(-12,12))%n; xs=(np.arange(P)+cx+R.integers(-12,12))%n
        ix=np.ix_(ys,xs); ww=win**2.5; acc[ix]+=gs[y0:y0+P,x0:x0+P]*ww; w2[ix]+=ww**2
v=acc/np.sqrt(w2+1e-9); L=srt[np.clip((norm.cdf(v)*lum.size).astype(int),0,lum.size-1)]
hgt=g(L,.7)-g(L,9); nx,ny=nrm(hgt,5.5); spark=np.clip((L-.34)*4,0,1)
jpg(np.dstack([np.clip(L*1.0,0,1),nx,ny]),'road.jpg',88)
# --- unwrapped road wear: x across (13 m), y along (104 m). R dark rubber/tar, G puddle depth, B patch / crack
hW,hH=512,4096; y,x=np.mgrid[0:hH,0:hW]; u=(x+.5)/hW*2-1
def lnoise(cx,cy,seed,o=3):
    r=np.random.default_rng(seed);s=0;a=1
    for k in range(o): c1,c2=cy*2**k,cx*2**k; q=r.standard_normal((c1,c2+3)); s=s+a*map_coordinates(q,[y/hH*c1,x/hW*c2+1],order=3,mode='grid-wrap');a*=.5
    return s
lane=sum(np.exp(-((u-c+.05*lnoise(1,6,40+i,2))/w)**2)*a for i,(c,w,a) in enumerate([(-.36,.10,.75),(-.08,.10,.8),(.14,.09,.55),(.44,.09,.5)]))
rub=lane*(.5+.35*np.clip(lnoise(24,20,3)*.5+.5,0,1)); im=Image.new('L',(hW*2,hH*2),0);d=ImageDraw.Draw(im)
for k in range(26):
    x0=R.uniform(.2,.8)*hW*2;y0=R.uniform(0,hH*2-700);l=R.uniform(150,650);dx=R.normal(0,40);w=int(R.uniform(5,9));al_=int(R.uniform(50,130))
    for off in(0,R.uniform(120,150)): d.line([(x0+off+dx*t*t,y0+l*t) for t in np.linspace(0,1,14)],fill=al_,width=w)
sk=np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)).resize((hW,hH)),float)/255; rub=np.clip(rub*.62+sk,0,1)
pud=np.clip(g(lnoise(3,22,7,4),2)*.55-.42+.28*np.abs(u)**3*1.6-.5*lane*0,0,1); pud=np.clip(pud*2.2,0,1)*(np.abs(u)<.99)
im=Image.new('L',(hW*2,hH*2),0);d=ImageDraw.Draw(im); pat=Image.new('L',(hW*2,hH*2),0);dp=ImageDraw.Draw(pat)
for k in range(9):
    px=R.uniform(.08,.62)*hW*2;py=R.uniform(0,hH*2-600);w_=R.uniform(180,420);h_=R.uniform(160,560);dp.rectangle([px,py,px+w_,py+h_],fill=int(R.uniform(90,200)));d.rectangle([px,py,px+w_,py+h_],outline=255,width=5)
for k in range(34):
    px,py=R.uniform(0,hW*2),R.uniform(0,hH*2);a=R.choice([np.pi/2,0])+R.normal(0,.3);pts=[(px,py)]
    for s in range(int(R.uniform(12,60))): a+=R.normal(0,.35);px+=np.cos(a)*12;py+=np.sin(a)*12;pts.append((px,py))
    d.line(pts,fill=int(R.uniform(90,220)),width=int(R.uniform(2,4)))
d.line([(hW,0),(hW,hH*2)],fill=200,width=4)
cr=np.asarray(im.filter(ImageFilter.GaussianBlur(1)).resize((hW,hH)),float)/255; pa=np.asarray(pat.resize((hW,hH)),float)/255
jpg(np.dstack([rub,pud,np.clip(cr*.5+.5*(cr>0)*cr+0,0,1)*.6+pa*.4]),'roadwear.jpg',86)
# --- ground & rock
T=A+'t3d/project/demo/assets/textures/'
for s,o in(('ground037','ground'),('rock023','rock')):
    a=np.asarray(Image.open(T+s+'_alb_ht.png'),float)/255; b=np.asarray(Image.open(T+s+'_nrm_rgh.png'),float)/255; webp(a[...,:3],o+'.webp',86); jpg(np.dstack([b[...,0],b[...,1],a[...,3]]),o+'_n.jpg',86)
# --- ocean normals from a directional wave spectrum
def ocean(N,Lm,wind,seed,exp=4):
    r=np.random.default_rng(seed);k=np.fft.fftfreq(N,1/N)*2*np.pi/Lm;KX,KZ=np.meshgrid(k,k);K=np.hypot(KX,KZ);K[0,0]=1;Lw=wind**2/9.81
    P=np.exp(-1/(K*Lw)**2)/K**exp*(.25+np.abs((KX*.8+KZ*.6)/K)**2)*np.exp(-(K*Lm/N*.55)**2);P[0,0]=0;h=np.fft.ifft2((r.standard_normal((N,N))+1j*r.standard_normal((N,N)))*np.sqrt(P)).real;return h/h.std()
h1=ocean(512,48,6.5,1);h2=ocean(512,11,3.0,2,3.6); a=nrm(h1,.62);b=nrm(h2,.62); webp(np.dstack([a[0],a[1],np.clip(h1*.16+.5,0,1)]),'water1.webp',92); webp(np.dstack([b[0],b[1],np.clip(h2*.16+.5,0,1)]),'water2.webp',92)
# --- generic tiling noise
Image.fromarray(U8(np.dstack([tnoise(256,4,20,5)*.16+.5,tnoise(256,8,21,4)*.18+.5,tnoise(256,32,22,3)*.2+.5]))).save(O+'noise.png')
# --- roof tiles
N=512;y,x=np.mgrid[0:N,0:N]/N; c=(x*10)%1; r=(y*7)%1; row=(y*7).astype(int); colr=(x*10).astype(int); bar=np.sqrt(np.clip(1-((c-.5)*2.05)**2,0,1)); hh=bar*.8+(1-r)*.35; rv=np.random.default_rng(2).random((7,10)); tone=rv[row,colr]
al=np.array([.60,.29,.17])*(.62+.5*tone[...,None])*(.35+.65*bar[...,None])*(.7+.3*np.clip((1-r)*6,0,1)[...,None])+tnoise(N,16,5,3)[...,None]*.018+np.where(tone>.85,.05,0)[...,None]
nx,ny=nrm(g(hh,.8),6); webp(al,'roof.webp',84); 
rn=np.dstack([nx,ny,np.full_like(nx,.8)])
# --- facades: 4x2 cells 512px
F=Image.new('RGB',(2048,1024)); E=np.zeros((1024,2048)); HT=Image.new('L',(2048,1024),128)
pl=.86+tnoise(512,6,31,5)*.022+tnoise(512,64,33,2)*.012
for i in range(8):
    y,x=np.mgrid[0:512,0:512]/512; base=np.dstack([pl]*3)*(1-.10*np.clip(1-(1-y)*7,0,1)[...,None]*0); cell=Image.fromarray(U8(base)); d=ImageDraw.Draw(cell); h=Image.new('L',(512,512),128); dh=ImageDraw.Draw(h); em=Image.new('L',(512,512),0); de=ImageDraw.Draw(em)
    def win(x0,y0,x1,y1,sh=None,arch=False,lit=0,door=False):
        tr=16; d.rectangle([x0-tr,y0-tr,x1+tr,y1+(0 if door else tr+4)],fill=(232,226,212)); dh.rectangle([x0-tr,y0-tr,x1+tr,y1+tr],fill=165); dh.rectangle([x0,y0,x1,y1],fill=40)
        for q in range(y0,y1): t=(q-y0)/(y1-y0); d.line([(x0,q),(x1,q)],fill=(int(24+30*(1-t)),int(34+38*(1-t)),int(44+48*(1-t))))
        if lit: d.rectangle([x0+6,y0+6,x1-6,y1-6],fill=(120,92,52)); de.rectangle([x0+6,y0+6,x1-6,y1-6],fill=lit)
        fr=(236,232,222); mx=(x0+x1)//2
        for bx in [(x0,y0,x0+7,y1),(x1-7,y0,x1,y1),(x0,y0,x1,y0+7),(x0,y1-7,x1,y1),(mx-4,y0,mx+4,y1)]+[(x0,int(y0+(y1-y0)*t)-3,x1,int(y0+(y1-y0)*t)+3) for t in((.34,.67) if not door else(.5,))]: d.rectangle(bx,fill=fr); de.rectangle(bx,fill=0); dh.rectangle(bx,fill=80)
        d.rectangle([x0,y0,x1,y0+10],fill=(20,24,28))
        if not door: d.rectangle([x0-26,y1+14,x1+26,y1+30],fill=(214,206,190)); dh.rectangle([x0-26,y1+14,x1+26,y1+30],fill=215); d.rectangle([x0-22,y1+31,x1+22,y1+38],fill=(150,145,135))
        if sh:
            w=(x1-x0)//2+6
            for sx in(x0-w-12,x1+12):
                d.rectangle([sx,y0-4,sx+w,y1+4],fill=sh); dh.rectangle([sx,y0-4,sx+w,y1+4],fill=195)
                for q in range(y0+10,y1-8,11): d.line([(sx+7,q),(sx+w-7,q)],fill=tuple(int(v*.62) for v in sh),width=4); dh.line([(sx+7,q),(sx+w-7,q)],fill=170,width=4)
                d.line([(sx+w,y0-2),(sx+w,y1+6)],fill=(110,106,98),width=3)
    if i==0: win(180,120,332,380,(74,110,96))
    if i==1: win(180,120,332,380,(66,98,128),lit=255)
    if i==2: win(176,96,336,500,(80,112,94),door=True); [d.line([(x_,330),(x_,500)],fill=(34,36,38),width=5) for x_ in range(120,400,16)]; d.rectangle([112,324,400,334],fill=(34,36,38)); d.rectangle([100,494,412,511],fill=(200,194,182)); dh.rectangle([100,494,412,511],fill=230)
    if i==3: d.rectangle([158,112,354,511],fill=(214,206,190)); dh.rectangle([158,112,354,511],fill=170); d.pieslice([172,60,340,230],180,360,fill=(214,206,190)); d.rectangle([178,150,334,511],fill=(92,62,40)); dh.rectangle([178,150,334,511],fill=60); [d.rectangle([a,b,a+56,b+92],outline=(58,38,24),width=5) for a in(192,264) for b in(176,286,396)]
    if i==4:
        d.rectangle([40,150,472,500],fill=(40,48,54)); de.rectangle([52,196,460,488],fill=170); d.rectangle([52,196,460,488],fill=(128,104,70)); dh.rectangle([40,150,472,500],fill=60)
        for a in(148,256,364): d.rectangle([a-5,190,a+5,500],fill=(46,52,58)); de.rectangle([a-5,190,a+5,500],fill=0)
        for k,a in enumerate(range(20,492,34)): d.polygon([(a,110),(a+34,110),(a+38,190),(a-2,190)],fill=(196,60,48) if k%2 else (240,234,222)); 
        dh.rectangle([20,110,492,190],fill=235)
    if i==5: win(96,130,208,350,None,lit=0); win(304,130,416,350,None,lit=200)
    if i==6: win(180,150,332,340,(150,92,60))
    if i==7:
        for q in range(0,512,64):
            for a in range(-64,512,128): o=(q//64%2)*64; c_=int(R.uniform(168,205)); d.rectangle([a+o+3,q+3,a+o+124,q+60],fill=(c_,int(c_*.95),int(c_*.86))); dh.rectangle([a+o+3,q+3,a+o+124,q+60],fill=170)
    arr=np.asarray(cell,float)*(1+tnoise(512,24,60+i,3)[...,None]*.02); 
    if i<7: arr*=(1-.16*np.clip(tnoise(512,5,80+i,4)*.5,0,1)[...,None])
    F.paste(Image.fromarray(arr.clip(0,255).astype(np.uint8)),((i%4)*512,(i//4)*512)); HT.paste(h,((i%4)*512,(i//4)*512)); E[(i//4)*512:(i//4+1)*512,(i%4)*512:(i%4+1)*512]=np.asarray(em.filter(ImageFilter.GaussianBlur(1)),float)/255
F.save(O+'facade.webp',quality=86,method=6); h=np.asarray(HT,float)/255; nx,ny=nrm(gaussian_filter(h,1.1),7); jpg(np.dstack([nx,ny,E]),'facade_n.jpg',84); jpg(rn,'roof_n.jpg',84)
# --- tyre: sidewall normal map with own lettering (no third-party marks) and tread normal
S=1024; im=Image.new('L',(S*2,S*2),0); d=ImageDraw.Draw(im); c=S
FB=[f for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'] if os.path.exists(f)]
def ring(r,w,v): d.ellipse([c-r,c-r,c+r,c+r],outline=v,width=w)
for r,w,v in[(1015,16,150),(960,8,90),(935,5,70),(720,10,120),(700,6,80),(980,6,60)]: ring(r,w,v)
def arctext(t,rad,start,size,v):
    f=ImageFont.truetype(FB[0],size) if FB else ImageFont.load_default(); a=start
    for ch in t:
        w=f.getlength(ch)+size*.06; tile=Image.new('L',(size*2,size*2),0); ImageDraw.Draw(tile).text((size-w/2,size*.35),ch,font=f,fill=v); th=a+w/2/rad; tile=tile.rotate(-np.degrees(th),Image.BICUBIC); im.paste(Image.new('L',tile.size,v),(int(c+rad*np.sin(th)-size),int(c-rad*np.cos(th)-size)),tile); a+=w/rad
for s0 in(-.55,np.pi-.55): arctext('VELARO  CORSA',820,s0,120,200)
for s0 in(np.pi/2-.32,-np.pi/2-.32): arctext('255/35 ZR20  97Y',838,s0,62,150)
h=np.asarray(im.resize((S,S),Image.LANCZOS),float)/255; nx,ny=nrm(gaussian_filter(h,.8),3.2); jpg(np.dstack([nx,ny,h]),'tire_side.jpg',84)
t=np.asarray(Image.open(A+'ct12.png').convert('RGB').resize((512,128)),float)/255; jpg(np.dstack([t[...,0],t[...,1],t[...,2]]),'tire_tread.jpg',88)
