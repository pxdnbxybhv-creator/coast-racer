# Leaf/bark atlas and tree meshes (stone pine, cypress, broadleaf, bush, palm). -> flora.webp-ready PNG + flora.bin/json
import numpy as np, json, os
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
W=os.environ.get('WORK','/tmp/coast-work'); A=W+'/npm/node_modules/@dgreenheck/ez-tree/src/lib/assets/'
R=np.random.default_rng(3); AT=2048; C=512
src={k:Image.open(A+f'leaves/{k}_color.png').convert('RGBA').resize((640,640),Image.LANCZOS) for k in ['pine','aspen','ash','oak']}
def grade(im,mul,sat,shade=1):
    a=np.asarray(im,float)/255; g=a[...,:3].mean(2,keepdims=True); a[...,:3]=np.clip((g+(a[...,:3]-g)*sat)*np.array(mul)*shade,0,1); return Image.fromarray((a*255).astype(np.uint8))
def cluster(kind,mul,sat,n,scale,spread,up=0):
    S=1024; im=Image.new('RGBA',(S,S),(0,0,0,0))
    for i in range(n):
        f=i/(n-1); sh=.42+.72*f; b=grade(src[kind],np.array(mul)*(1+R.normal(0,.07,3)),sat,sh); sc=scale*(1.05-.35*f)*R.uniform(.85,1.12)
        b=b.resize((int(640*sc),)*2,Image.LANCZOS); w=b.size[0]
        cv=Image.new('RGBA',(w*2,w*2),(0,0,0,0)); cv.paste(b,(w//2 ,0)); ang=(R.normal(0,38) if up else i*137.5+R.uniform(-20,20)); cv=cv.rotate(ang,Image.BICUBIC)
        r=spread*np.sqrt(R.random())*(1-.4*f); t=R.uniform(0,6.28); cx=S/2+r*np.cos(t)*S; cy=S/2+r*np.sin(t)*S+(S*.36 if up else 0)*(1-.75*R.random() if up else 1)
        im.alpha_composite(cv,(int(np.clip(cx-w,-0,S)) if cx-w>=0 else 0,int(max(0,cy-w))),(max(0,int(w-cx)),max(0,int(w-cy)))) if True else 0
    return im
def bleed(im):
    a=np.asarray(im,float)/255; al=a[...,3:]; c=a[...,:3]*al; w=al.copy(); out=a[...,:3].copy(); 
    acc=c.copy(); aw=w.copy(); cur=Image.fromarray((np.dstack([c,al])*255).astype(np.uint8))
    fill=np.zeros_like(c); have=np.zeros_like(al)
    for r in [1,2,4,8,16,40,90]:
        from scipy.ndimage import uniform_filter
        k=2*r+1; cc=np.dstack([uniform_filter(c[...,i],k) for i in range(3)]); ww=uniform_filter(al[...,0],k)[...,None]
        m=(have<.5)&(ww>.002); fill=np.where(m,cc/np.maximum(ww,1e-4),fill); have=np.where(m,1,have)
    mean=c.sum((0,1))/max(al.sum(),1e-3); fill=np.where(have>.5,fill,mean); out=a[...,:3]*(al>.6)+fill*(al<=.6)
    return Image.fromarray((np.dstack([out,al]).clip(0,1)*255).astype(np.uint8))
def frond():
    im=Image.new('RGBA',(2048,1024),(0,0,0,0)); d=ImageDraw.Draw(im)
    for lay in range(2):
        for i in range(120):
            f=i/119; x=60+f*1880; ln=(470*np.sin(np.pi*min(1,.16+f*.86))**.7)*(1 if lay else .92)
            for sgn in(-1,1):
                a=np.radians(62-34*f+R.normal(0,4)); ex=x+np.cos(a)*ln; ey=512+sgn*np.sin(a)*ln+R.normal(0,8); w=9+5*np.sin(np.pi*f)
                g=(.55+.45*lay)*R.uniform(.82,1.12); col=tuple(int(v*g) for v in(92,118,52))+(255,)
                nx,ny=-np.sin(a)*w,np.cos(a)*w*sgn; mx,my=(x+ex)/2+nx*.2,(512+ey)/2
                d.polygon([(x-nx*.7,512-ny*.7),(mx-nx,my-ny),(ex,ey),(mx+nx,my+ny),(x+nx*.7,512+ny*.7)],fill=col); d.line([(x,512),(ex,ey)],fill=tuple(int(v*1.18) for v in col[:3])+(255,),width=2)
    d.line([(0,512),(1990,512)],fill=(136,128,74,255),width=13); return im.resize((1024,512),Image.LANCZOS)
atlas=Image.new('RGBA',(AT,AT),(60,70,40,0))
def place(im,cx,cy,w=1,h=1):
    pad=6; im=im.resize((C*w-2*pad,C*h-2*pad),Image.LANCZOS); cell=Image.new('RGBA',(C*w,C*h),(0,0,0,0)); cell.paste(im,(pad,pad)); atlas.paste(bleed(cell),(cx*C,cy*C))
place(cluster('pine',(.62,.70,.50),.75,20,.62,.17),0,0)
place(cluster('oak',(.55,.60,.42),.72,24,.58,.20),1,0)
place(cluster('ash',(.72,.74,.58),.55,30,.56,.20),2,0)
place(cluster('pine',(.40,.50,.36),.7,22,.60,.13,1),3,0)
place(frond(),0,1,2,1)
place(cluster('oak',(.62,.66,.40),.6,30,.46,.23),2,1)
place(cluster('ash',(.50,.62,.36),.7,26,.60,.18),3,1)
def bark(f,mul,cx):
    b=Image.open(A+f'bark/{f}_color_1k.jpg').convert('RGB').resize((512,1024),Image.LANCZOS); b=np.asarray(b,float)*np.array(mul); atlas.paste(Image.fromarray(np.dstack([b.clip(0,255),np.full(b.shape[:2],255)]).astype(np.uint8)),(cx*C,2*C))
bark('pine',(1.05,1.05,1.05),0);bark('oak',(1.0,.95,.9),1);bark('willow',(.9,.88,.85),2)
y=np.arange(1024)[:,None]; x=np.arange(512)[None]; ring=np.abs(((y+10*np.sin(x/512*2*np.pi*3)+22*np.abs(((x/64)%2)-1))/46)%1-.5)*2; n=R.random((1024,512))
pb=(np.array([128,108,84])[None,None]*(.45+.5*ring+.22*n)[...,None]).clip(0,255); atlas.paste(Image.fromarray(np.dstack([pb,np.full((1024,512),255)]).astype(np.uint8)),(3*C,2*C))
atlas.save(W+'/flora.png'); 
# ---- meshes
class M:
    def __init__(s): s.p=[];s.n=[];s.u=[];s.c=[];s.i=[]
    def quad(s,ps,ns,uv,cs):
        b=len(s.p); s.p+=ps; s.n+=ns; s.u+=uv; s.c+=cs; s.i+=[b,b+1,b+2,b,b+2,b+3]
nz=lambda v:v/max(1e-9,np.linalg.norm(v))
def cell(cx,cy,w=1,h=1): e=.012; return ((cx+e)/4,(cy+e)/4,(cx+w-e)/4,(cy+h-e)/4)
def tube(m,path,rad,seg,cellid,vlen=7.,wind0=0.,H=10.):
    path=np.array(path,float); n=len(path); u0,v0,u1,v1=cell(cellid,2,1,2); b=len(m.p); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
    for k in range(n):
        t=nz(path[min(k+1,n-1)]-path[max(k-1,0)]); a=nz(np.cross(t,[.3,.1,1.])); c=np.cross(t,a)
        for q in range(seg+1):
            th=q/seg*2*np.pi; d=a*np.cos(th)+c*np.sin(th); m.p.append(path[k]+d*rad[k]); m.n.append(d); vv=(L[k]/vlen)%1.0001
            m.u.append((u0+(u1-u0)*q/seg,v0+(v1-v0)*min(1,L[k]/vlen))); m.c.append((.55+.45*min(1,path[k][1]/1.2),(path[k][1]/H)**2*.35,0))
    for k in range(n-1):
        for q in range(seg): a=b+k*(seg+1)+q; m.i+=[a,a+seg+1,a+1,a+1,a+seg+1,a+seg+2]
def card(m,c,nrm,size,cellbox,shade,wind,roll=None,upv=None,asp=1.):
    nrm=nz(nrm); up=np.array([0,1.,0]) if upv is None else upv; r=np.cross(up,nrm); r=nz(r if np.linalg.norm(r)>1e-3 else np.array([1.,0,0])); u=np.cross(nrm,r); a=R.uniform(0,6.28) if roll is None else roll
    r,u=r*np.cos(a)+u*np.sin(a),u*np.cos(a)-r*np.sin(a); r=r*size*asp; u=u*size; u0,v0,u1,v1=cellbox
    # normals fan out slightly over the card for soft volume shading
    q=[c-r-u,c+r-u,c+r+u,c-r+u]; ns=[nz(nrm*1.0+shade[1]*1.6+(x-c)/size*.35) for x in q]
    m.quad(q,ns,[(u0,v1),(u1,v1),(u1,v0),(u0,v0)],[(shade[0],wind,1)]*4)
def crown(m,blobs,n,size,cb,H,jit=.35,flat=0,vup=0,keep=.0):
    vol=np.array([b[1][0]*b[1][2]+b[1][0]*b[1][1] for b in blobs]); vol=vol/vol.sum()
    ctr=np.array([b[0] for b in blobs]).mean(0); ext=max(np.linalg.norm(np.array(b[0])-ctr)+max(b[1]) for b in blobs)
    for k in range(n):
        b=blobs[R.choice(len(blobs),p=vol)]; d=nz(R.normal(0,1,3)); 
        if d[1]<-.35 and R.random()<.6: d[1]*=-1
        r=R.uniform(.62,1.02) if R.random()>.18 else R.uniform(.25,.6); c=np.array(b[0])+d*np.array(b[1])*r
        out=nz((c-ctr)/ext+d*.7+np.array([0,.25,0])); inside=any(np.sum(((c-np.array(o[0]))/np.array(o[1]))**2)<.45 for o in blobs)
        ao=(.42 if inside else 1)*np.clip(.45+.55*r,0,1)*np.clip(.66+.42*(c[1]-ctr[1])/ext+.12,.35,1.08)
        nn=nz(d+R.normal(0,jit,3)+np.array([0,flat,0])); card(m,c,nn,size*R.uniform(.8,1.2),cb if not isinstance(cb,list) else cb[R.integers(len(cb))],(min(1,ao),out),(max(0,c[1])/H)**1.3,roll=(R.normal(0,.3) if vup else None))
def pine(seed,q):
    global R; R=np.random.default_rng(seed); m=M(); H=10.5; bend=R.normal(0,.5,2); top=6.6
    path=[np.array([bend[0]*(t**2),top*t,bend[1]*(t**2)]) for t in np.linspace(0,1,7 if q==0 else 4)]; tube(m,path,np.linspace(.30,.17,len(path)),9 if q==0 else 5,0,7,H=H)
    bl=[]; ap=path[-1]; k=6
    for i in range(k):
        a=i/k*6.28+R.uniform(-.3,.3); r=R.uniform(2.0,2.9); e=np.array([ap[0]+np.cos(a)*r,R.uniform(8.0,8.7),ap[2]+np.sin(a)*r]); mid=ap*.45+e*.55-np.array([0,.45,0]); 
        if q==0: tube(m,[ap-np.array([0,.5+.15*i,0]),mid,e],[.12,.08,.035],5,0,7,H=H)
        bl.append((e+np.array([0,.45,0]),(2.0,.95,2.0)))
    bl.append((np.array([ap[0],9.3,ap[2]]),(2.6,1.15,2.6))); crown(m,bl,[430,150][q],[.78,1.22][q],cell(0,0),H,flat=.7); return m
def cypress(seed,q):
    global R; R=np.random.default_rng(seed); m=M(); H=11.; tube(m,[(0,0,0),(0,1.2,0),(0,6,0)],[.2,.16,.05],7 if q==0 else 4,1,7,H=H); n=[430,140][q]
    for k in range(n):
        t=(k+R.random())/n; y=.5+t*(H-.6); r=1.15*np.sin(np.pi*min(1,.16+.84*t)**.8)**.8*(1+.12*np.sin(k*.7)); a=k*2.399; d=np.array([np.cos(a),.18,np.sin(a)]); rr=r*R.uniform(.55,.9)
        c=np.array([np.cos(a)*rr,y,np.sin(a)*rr]); card(m,c,nz(d+R.normal(0,.28,3)*np.array([1,.4,1])),[.62,1.0][q]*R.uniform(.8,1.15),cell(3,0),(np.clip(.4+.6*rr/r,0,1)*np.clip(.6+.5*t,0,1),d),(y/H)**1.6*.7,roll=R.normal(0,.16))
    return m
def broad(seed,q):
    global R; R=np.random.default_rng(seed); m=M(); H=8.5; ap=np.array([R.normal(0,.25),2.6,R.normal(0,.25)]); tube(m,[(0,0,0),(ap[0]*.4,1.2,ap[2]*.4),ap],[.34,.25,.2],8 if q==0 else 5,1,6,H=H); bl=[]
    for i in range(7):
        a=i*2.4+R.uniform(-.4,.4); r=R.uniform(1.3,2.3)*(i>0); e=np.array([ap[0]+np.cos(a)*r,R.uniform(4.2,6.6)+(i==0)*.8,ap[2]+np.sin(a)*r])
        if q==0: tube(m,[ap-np.array([0,.2,0]),ap*.4+e*.6-np.array([0,.3,0]),e],[.13,.08,.03],5,1,6,H=H)
        bl.append((e,tuple(R.uniform(1.4,2.0)*np.array([1,.82,1]))))
    crown(m,bl,[560,190][q],[.72,1.12][q],[cell(1,0),cell(1,0),cell(3,1)] if seed%2 else cell(2,0),H); return m
def bush(seed,q):
    global R; R=np.random.default_rng(seed); m=M(); bl=[(np.array([R.normal(0,.35),.5,R.normal(0,.35)]),(R.uniform(.6,.9),R.uniform(.5,.8),R.uniform(.6,.9))) for _ in range(3)]; crown(m,bl,[110,38][q],[.40,.62][q],[cell(2,1),cell(2,0)],1.6); return m
def palm(seed,q):
    global R; R=np.random.default_rng(seed); m=M(); H=9.; b=R.normal(0,.7,2); path=[np.array([b[0]*t*t,7.4*t,b[1]*t*t]) for t in np.linspace(0,1,9 if q==0 else 5)]; rad=.17+.13*np.exp(-np.linspace(0,1,len(path))*7); tube(m,path,rad,10 if q==0 else 6,3,7.4,H=H); ap=path[-1]; n=[34,20][q]; sg=[8,4][q]; u0,v0,u1,v1=cell(0,1,2,1)
    for k in range(n):
        a=k*2.399; el=np.radians(78-112*(k/n)+R.normal(0,5)); L=R.uniform(2.9,3.5); dirh=np.array([np.cos(a),0,np.sin(a)]); side=np.array([-np.sin(a),0,np.cos(a)]); p=ap.copy(); e=el; pts=[p]; ang=[e]
        for s in range(sg): p=p+(dirh*np.cos(e)+np.array([0,1,0])*np.sin(e))*L/sg; e-=(.95+.35*(el<.4))/sg*1.15; pts.append(p); ang.append(e)
        for sd in(-1,1):
            for s in range(sg):
                def V(j,edge):
                    t=j/sg; up=np.array([0,1,0])*np.cos(ang[j])-dirh*np.sin(ang[j]); wd=.62*(1 if edge else 0); pp=pts[j]+side*sd*wd*.86-up*wd*(.28+.5*t); nn=nz(up+side*sd*.45); return pp,nn,(u0+(u1-u0)*t,(v0+v1)/2+sd*(v1-v0)/2*(1 if edge else 0)),(np.clip(.45+.6*t,0,1)*np.clip(.7+.4*np.sin(el),.4,1),.35+.65*t,1)
                q4=[V(s,0),V(s+1,0),V(s+1,1),V(s,1)]; m.quad([x[0] for x in q4],[x[1] for x in q4],[x[2] for x in q4],[x[3] for x in q4])
    return m
SP=[('pine',[pine,(1,2)]),('cypress',[cypress,(3,)]),('broad',[broad,(5,6)]),('bush',[bush,(7,8)]),('palm',[palm,(9,10)])]
buf=bytearray(); meta={}
for name,(fn,seeds) in SP:
    for vi,sd in enumerate(seeds):
        for q in(0,1):
            m=fn(sd,q); P=np.array(m.p,'<f4');Nn=np.array(m.n);Nn/=np.linalg.norm(Nn,axis=1)[:,None];U=np.array(m.u);Cc=np.array(m.c);I=np.array(m.i,'<u2'); 
            if len(I)%2: I=np.r_[I,0]
            parts=[P.tobytes(),np.c_[(Nn*127).round().astype('i1'),np.zeros(len(P),'i1')].tobytes(),(U*65535).round().astype('<u2').tobytes(),np.c_[(Cc.clip(0,1)*255).round().astype('u1'),np.zeros(len(P),'u1')].tobytes(),I.astype('<u2').tobytes()]
            meta[f'{name}{vi}_{q}']=dict(o=len(buf),v=len(P),i=len(I)); [buf.extend(x) for x in parts]; print(name,vi,q,'tris',len(I)//3)
open('../assets/flora.bin','wb').write(buf); json.dump(meta,open('../assets/flora.json','w'))
