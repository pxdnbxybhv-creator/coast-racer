# Bakes the island: heightfield, masks, sun visibility, AO, normal map. Outputs .npy in work dir, PNG in ../assets
import numpy as np, sys, subprocess, json, os
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt, zoom
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw
import track
W=os.environ.get('WORK','/tmp/coast-work'); OUT='../assets/'
N=1024; HALFW=1536.0; cs=2*HALFW/N
ax=(np.arange(N)+.5)*cs-HALFW; X,Z=np.meshgrid(ax,ax)   # row=z, col=x
rng=np.random.default_rng(11)
def noise(freq,seed):
    g=np.random.default_rng(seed).standard_normal((256,256)); u=X*freq; v=Z*freq
    return map_coordinates(g,[v%256,u%256],order=3,mode='grid-wrap')
def fbm(freq,oct,seed,gain=.5):
    s=0;a=1;t=0
    for o in range(oct): s=s+a*noise(freq*2**o,seed+o);t+=a;a*=gain
    return s/t
def ridged(freq,oct,seed):
    s=0;a=1;t=0;w=1
    for o in range(oct):
        n=1-np.abs(noise(freq*2**o*.8,seed+o))*.9; n=np.clip(n,0,1)**2; s=s+a*n*w; w=np.clip(n*1.6,0,1); t+=a; a*=.5
    return s/t
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
LAND=[(-1900,-1900),(1900,-1900),(1900,-230),(1400,-190),(1150,-150),(980,-128),(860,-108),(760,-92),(672,-56),(632,10),(668,72),(740,104),(830,128),(930,150),(1010,196),(1062,262),(1040,322),(960,350),(900,336),(840,372),(700,384),(520,378),(300,386),(100,392),(-20,384),(-100,346),(-160,300),(-220,290),(-290,322),(-370,368),(-450,402),(-540,414),(-630,392),(-694,330),(-706,240),(-690,150),(-700,60),(-724,-60),(-790,-160),(-900,-240),(-1100,-290),(-1900,-330)]
im=Image.new('L',(N*2,N*2),0); ImageDraw.Draw(im).polygon([((x+HALFW)/cs*2,(z+HALFW)/cs*2) for x,z in LAND],fill=255)
m=np.asarray(im.resize((N,N),Image.BILINEAR),float)/255
# smooth + noisy coast
sd=(distance_transform_edt(m>.5)-distance_transform_edt(m<=.5))*cs
sd=gaussian_filter(sd,2.2)+fbm(1/46,4,21)*9
# islets
for (ix,iz,r) in [(-930,300,34),(-1010,360,20),(-860,470,16),(1240,470,60),(260,900,26)]:
    sd=np.maximum(sd, r-np.hypot(X-ix,Z-iz)+fbm(1/22,3,31)*8)
cliff=np.clip(ss(-170,-300,X)*ss(-420,-250,Z)+ss(620,700,X)*ss(-260,-160,Z)*ss(190,120,Z)*.9+ss(940,1010,X)*.8+ss(600,700,Z),0,1)
beach=np.clip(sd/9,0,1)*1.3+ss(8,42,sd)*2.6+ss(40,260,sd)*10
cl=ss(-1,16,sd+fbm(1/14,3,41)*7)*15+ss(12,58,sd)*20+ss(40,200,sd)*12
shore=beach*(1-cliff)+cl*cliff
inland=ss(60,420,sd)
hills=(fbm(1/170,5,51)*13+8)*inland
mt=ss(-330,-980,Z)*(.55+.45*ss(-1500,-700,X))
mount=mt*(ridged(1/430,6,61)*430+40)*ss(0,300,sd)
westr=np.exp(-((Z+40+.12*(X+560))/88)**2)*ss(-790,-700,X)*ss(-300,-470,X)*62*ss(0,60,sd)
H=shore+hills+mount+westr*(.85+.3*fbm(1/60,4,71))
H=np.where(sd<0,np.maximum(-26,sd*.16-.4),H)
H+=fbm(1/26,4,81)*1.1*ss(4,50,sd)
H.astype('<f4').tofile(W+'/h0.f32')
subprocess.check_call([W+'/erode',W+'/h0.f32',W+'/h1.f32',str(N),'420000',str(cs)])
E=np.fromfile(W+'/h1.f32','<f4').reshape(N,N).astype(float)
k=ss(14,60,sd); H=H*(1-k)+np.maximum(E,H-14)*k; H=np.where(sd>12,np.maximum(H,2.2),H); H=gaussian_filter(H,.6)
# road corridor: clamp to cut / fill slopes
p,cur,L,ds=track.build(); n=len(p); S=np.arange(n)*ds
TUN=(1480,1740); BR=(3556,3952)
tun=(S>TUN[0])&(S<TUN[1]); br=(S>BR[0])&(S<BR[1])
def bound(sel,k=10):
    tr=cKDTree(p[sel][:,:2]); d,i=tr.query(np.c_[X.ravel(),Z.ravel()],k=k,distance_upper_bound=170)
    return d,i,p[sel][:,2]
def g(d): e=np.maximum(d-10.5,0); return .06+e*.62+(e/16)**2*3.2
sel=np.arange(n)%4==0
d,i,y=bound(sel&~tun); y=np.r_[y,0]; up=(y[i]+g(d)); up[~np.isfinite(d)]=1e9
bad=br[sel&~tun]; bad=np.r_[bad,False]; up=np.where(bad[i],y[i]-3.4+np.maximum(d-13,0)*.8,up); up=up.min(1).reshape(N,N)
d,i,y=bound(sel&~tun&~br); y=np.r_[y,0]; lo=(y[i]-g(d)*1.25); lo[~np.isfinite(d)]=-1e9; lo=lo.max(1).reshape(N,N)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
rough=fbm(1/9,3,91)*.5
Hn=H.copy()
H=np.where(up<1e8,smin(H,up+0*rough,1.2),H); H=np.where(lo>-1e8,-smin(-H,-lo,.8),H)
dist,idx=cKDTree(p[:,:2]).query(np.c_[X.ravel(),Z.ravel()]); dist=dist.reshape(N,N); idx=idx.reshape(N,N)
ry=p[idx,2]; core=ss(11.5,9.5,dist)*(~tun[idx])*(~br[idx]); H=H*(1-core)+(ry-.05)*core
np.save(W+'/H.npy',H); np.save(W+'/dist.npy',dist); np.save(W+'/idx.npy',idx); np.save(W+'/sd.npy',sd)
# height png (16 bit split)  range -30..470
q=np.clip((H+30)/500*65535,0,65535).astype(np.uint16)
Image.fromarray(np.dstack([q>>8,q&255,np.zeros_like(q)]).astype(np.uint8)).save(OUT+'height.png')
# normals from height + micro detail at 2048
H2=zoom(H,2,order=3)
gy,gx=np.gradient(H2,cs/2); nx=-gx; nz=-gy; l=np.sqrt(nx*nx+nz*nz+1); nx/=l; nz/=l
# AO (horizon, 12 dirs)
def samp(A,dx,dz): return map_coordinates(A,[np.clip(R+dz/cs,0,N-1),np.clip(C+dx/cs,0,N-1)],order=1)
R,C=np.mgrid[0:N,0:N].astype(float)
ao=0
Hs=np.maximum(H,0)
for a in np.arange(12)/12*2*np.pi:
    h=np.zeros((N,N))
    for r in [3,6,10,16,26,42,70,110]: h=np.maximum(h,(samp(Hs,np.cos(a)*r,np.sin(a)*r)-Hs)/r)
    ao=ao+1-h/np.sqrt(1+h*h)
ao=ao/12; ao=np.clip(ao,0,1)**1.2
Image.fromarray((np.dstack([nx*.5+.5,nz*.5+.5,zoom(ao,2,order=1)]).clip(0,1)*255+.5).astype(np.uint8)).save(W+'/terrain_n.png')
SUNS=json.load(open('suns.json')); chans=[]
for k in ['sunset','day','night']:
    az,el=SUNS[k]; az,el=np.radians(az),np.radians(el); dx,dz=np.cos(az),np.sin(az); te=np.tan(el)
    mx=np.full((N,N),-9.)
    r=4.0
    while r<2200 and r*te<460: mx=np.maximum(mx,(samp(Hs,dx*r,dz*r)-Hs-1.0)/r); r*=1.045; r+=1
    sh=ss(1,-1,(np.arctan(mx)-el)/np.radians(.9)); chans.append(gaussian_filter(sh,.6))
Image.fromarray((np.dstack(chans).clip(0,1)*255+.5).astype(np.uint8)).save(W+'/sunvis.png')
# masks: R sand, G vegetation density, B wet/road dust
slope=np.sqrt(gx**2+gy**2)[::2,::2]
sand=(1-cliff)*ss(3.4,2.0,H+fbm(1/12,3,101)*.7)*ss(-9,2,sd)*ss(.55,.3,slope)
veg=np.clip(.62+fbm(1/55,4,111)*.55,0,1)*ss(.95,.5,slope)*(1-sand)
np.save(W+'/veg.npy',veg); np.save(W+'/slope.npy',slope); np.save(W+'/sand.npy',sand)
Image.fromarray((np.dstack([sand,veg,ss(26,9,dist)]).clip(0,1)*255).astype(np.uint8)).save(W+'/mask.png')
json.dump(dict(L=L,ds=ds,n=n,tunnel=TUN,bridge=BR,half=track.HALF,pts=[[round(float(v),3) for v in (a[0],a[2],a[1])] for a in p],cur=[round(float(v),6) for v in cur]),open(OUT+'track.json','w'),separators=(',',':'))
# preview
sun=np.array([np.cos(np.radians(SUNS['day'][0])),.9,np.sin(np.radians(SUNS['day'][0]))]);sun/=np.linalg.norm(sun)
ny=np.sqrt(1-nx**2-nz**2); lam=np.clip(nx*sun[0]+ny*sun[1]+nz*sun[2],0,1)[::2,::2]
col=np.dstack([.35+.3*sand+.25*ss(.6,1.,slope),.45+.2*sand+.1*ss(.6,1.,slope),.2+.2*sand+.25*ss(.6,1,slope)])*(lam*chans[1]*.9+.25*ao)[...,None]
col=np.where((H<0)[...,None],np.array([.05,.2,.3])*(1+H[...,None]/40),col)
col[(dist<6.4)&~tun[idx]]=.5
Image.fromarray((col.clip(0,1)**.6*255).astype(np.uint8)).save(W+'/preview.png')
print('H',H.min(),H.max(),'tunnel cover',[(round(float(S[k])),round(float(Hn[int((p[k,1]+HALFW)/cs),int((p[k,0]+HALFW)/cs)]-p[k,2]),1)) for k in np.where((S>1400)&(S<1760))[0][::10]])
print('bridge clearance',[(round(float(S[k])),round(float(p[k,2]-H[int((p[k,1]+HALFW)/cs),int((p[k,0]+HALFW)/cs)]),1)) for k in np.where((S>3520)&(S<3990))[0][::20]])
