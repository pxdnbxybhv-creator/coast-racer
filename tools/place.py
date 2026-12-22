# Scatters vegetation, rocks and village houses. Output: work/place.json
import numpy as np, json, os
from scipy.ndimage import map_coordinates
import track
W=os.environ.get('WORK','/tmp/coast-work')
H=np.load(W+'/H.npy');dist=np.load(W+'/dist.npy');idx=np.load(W+'/idx.npy');veg=np.load(W+'/veg.npy');slope=np.load(W+'/slope.npy');sand=np.load(W+'/sand.npy');sd=np.load(W+'/sd.npy')
N=1024;HW=1536.;cs=2*HW/N;p,cur,L,ds=track.build();S=np.arange(len(p))*ds
tan=(np.roll(p,-1,0)-np.roll(p,1,0))[:,:2];tan/=np.linalg.norm(tan,axis=1)[:,None]
R=np.random.default_rng(5)
def at(A,x,z):
    u=min(max((float(x)+HW)/cs-.5,0),N-1.001);v=min(max((float(z)+HW)/cs-.5,0),N-1.001);i=int(u);j=int(v);u-=i;v-=j
    return float((A[j,i]*(1-u)+A[j,i+1]*u)*(1-v)+(A[j+1,i]*(1-u)+A[j+1,i+1]*u)*v)
def on(s,l): i=int((s%L)/ds)%len(p);x,z,y=p[i];t=tan[i];return x-t[1]*l,z+t[0]*l,y,np.arctan2(t[1],t[0])  # l>0 = right-hand side
out=[] # x,y,z,scale,rot,type
houses=[]
grid={}
def free(x,z,r):
    a,b=int(x//10),int(z//10)
    for i in range(a-2,a+3):
        for j in range(b-2,b+3):
            for (u,v,q) in grid.get((i,j),()):
                if (u-x)**2+(v-z)**2<((r+q)*.5)**2:return False
    return True
def put(x,z,t,sc,r,y=None):
    y=float(at(H,x,z)) if y is None else y
    grid.setdefault((int(x//10),int(z//10)),[]).append((x,z,r)); out.append([round(float(x),2),round(y,2),round(float(z),2),round(float(sc),3),round(float(R.uniform(0,6.283)),2),t])
# --- houses
tries=0
while len(houses)<120 and tries<60000:
    tries+=1;x=R.uniform(400,905);z=R.uniform(30,345)
    d=at(dist,x,z);h=at(H,x,z);sl=at(slope,x,z);w=R.uniform(8,13);dd=R.uniform(7,10)
    if d<24 or d>185 or h<3.2 or sl>.42 or at(sd,x,z)<16:continue
    if any((a[0]-x)**2+(a[2]-z)**2<(15.5)**2 for a in houses):continue
    k=int(at(idx,x,z));k=int(idx[int((z+HW)/cs),int((x+HW)/cs)]);s=S[k]
    if s<330 and z<324 and d<52: continue     # grandstand / paddock strip
    ang=np.arctan2(tan[k,1],tan[k,0])+R.choice([0,np.pi/2])+R.normal(0,.08)
    lows=min(at(H,x+a*6,z+b*6) for a in(-1,1) for b in(-1,1))
    houses.append([round(float(x),2),round(float(lows),2),round(float(z),2),round(float(ang),3),round(w,2),round(dd,2),int(R.choice([1,2,2,3,3,4])),int(R.integers(0,8))]);grid.setdefault((int(x//10),int(z//10)),[]).append((x,z,17))
# --- palms on the coast straight
for s in np.arange(3985,L+560,21):
    for side in (-1,1):
        q=s%L
        if side>0 and (q<330 or q>L-60): continue
        x,z,y,a=on(s,side*(12.6+R.uniform(-.3,.3)));put(x,z,4,R.uniform(.85,1.15),4)
# --- cypress avenue
for s in np.arange(1800,2260,13):
    for side in(-1,1):
        x,z,y,a=on(s,side*(13.2+R.uniform(-.4,.4)))
        if at(slope,x,z)<.7: put(x,z,1,R.uniform(.8,1.2),4)
for s in np.arange(2700,2860,12):
    x,z,y,a=on(s,13.5);put(x,z,1,R.uniform(.75,1.1),4)
def scatter(n,t,f,dens,r,sc,bounds=(-1500,1500,-1500,420)):
    c=0;k=0
    while c<n and k<n*60:
        k+=1;x=R.uniform(bounds[0],bounds[1]);z=R.uniform(bounds[2],bounds[3])
        if R.random()>dens(x,z):continue
        if not f(x,z) or not free(x,z,r):continue
        put(x,z,t,R.uniform(*sc),r);c+=1
    return c
ok=lambda dmin,smax,hmin:(lambda x,z: at(dist,x,z)>dmin and at(slope,x,z)<smax and at(H,x,z)>hmin and at(sand,x,z)<.3)
cl=lambda seed,f:(lambda x,z:.5+.5*np.sin(x*f+seed)*np.sin(z*f*1.3+seed*2)+.25*np.sin(x*f*2.7-z*f*2.1+seed))
vg=lambda x,z:float(at(veg,x,z))
near=(-760,900,-520,420)
c1=cl(1.3,.021);c2=cl(4.1,.017);c3=cl(2.2,.03)
n=[scatter(620,0,ok(14,.8,3.5),lambda x,z:vg(x,z)*c1(x,z)**2,8,(.75,1.25),near),
 scatter(230,1,ok(14,.8,4),lambda x,z:c3(x,z)**3,5,(.6,1.15),near),
 scatter(780,2,ok(14.5,.9,4),lambda x,z:vg(x,z)*c2(x,z)**1.5,8,(.7,1.3),near),
 scatter(2400,3,ok(11.8,1.2,2.6),lambda x,z:(.25+vg(x,z))*(1.0 if at(dist,x,z)<45 else .22),2.6,(.5,1.5),near),
 scatter(1500,0,ok(60,.85,8),lambda x,z:vg(x,z)*c1(x,z)**1.5,11,(.8,1.35)),
 scatter(2600,2,ok(60,.95,8),lambda x,z:vg(x,z)*c2(x,z),10,(.8,1.5)),
 scatter(520,5,lambda x,z:at(dist,x,z)>12.5 and at(H,x,z)>-1.2 and (at(slope,x,z)>.55 or abs(at(sd,x,z))<7),lambda x,z:1. if at(dist,x,z)<140 else .25,3,(.5,2.6),near)]
print('houses',len(houses),'scatter',n,'total',len(out))
json.dump(dict(plants=out,houses=houses),open(W+'/place.json','w'))
