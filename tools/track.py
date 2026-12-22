# Circuit definition: control points (x, z, y) in metres. +x east, +z south, sea level y=0. Driven clockwise.
import numpy as np
from scipy.interpolate import splprep, splev, CubicSpline
CP=np.array([
 [520,322,6.5],[400,324,6.2],[270,328,6.2],[140,330,6.8],[20,318,7.6],[-60,276,9.5],[-120,226,11.5],[-200,214,14],
 [-300,250,19],[-400,318,26],[-500,356,32],[-585,342,36.5],[-630,280,40],[-640,200,43],[-616,112,45],[-585,20,46.5],[-552,-80,46.8],
 [-522,-180,46],[-490,-262,45],[-440,-316,43.8],[-370,-330,42.5],[-290,-318,41],[-205,-330,39.5],[-120,-352,38],[-46,-334,36.5],[-8,-272,34.8],
 [0,-190,32.4],[3,-110,30],[20,-66,29],[56,-52,28.4],[88,-74,27.8],[98,-120,27],[100,-190,25.6],[118,-250,24.6],[166,-286,24],[235,-288,24.2],
 [305,-300,25],[375,-350,26],[455,-388,26.5],[545,-384,26],[620,-342,24.8],[668,-280,23.2],[712,-210,21.5],[762,-140,19.5],[792,-50,17],
 [800,60,13.5],[796,160,10],[786,226,8.4],[760,276,7.6],[708,304,7],[620,318,6.6]],float)
STEP=2.0; HALF=6.4
def build():
    P=np.vstack([CP,CP[:1]])
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:2],axis=0),axis=1)**0.5)]
    cs=[CubicSpline(d,P[:,k],bc_type='periodic') for k in range(3)]
    t=np.linspace(0,d[-1],40001); f=np.stack([c(t) for c in cs],1)
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(f[:,:2],axis=0),axis=1))]
    L=s[-1]; n=int(round(L/STEP)); q=np.arange(n)*L/n
    p=np.stack([np.interp(q,s,f[:,k]) for k in range(3)],1)
    # smooth elevation
    k=np.hanning(61);k/=k.sum()
    y=p[:,2]; y=np.convolve(np.r_[y[-60:],y,y[:60]],k,'same')[60:-60]; p[:,2]=y
    ds=L/n
    tg=(np.roll(p,-1,0)-np.roll(p,1,0))/(2*ds)
    th=np.unwrap(np.arctan2(tg[:,1],tg[:,0])); cur=(np.roll(th,-1)-np.roll(th,1)); cur=(cur+np.pi)%(2*np.pi)-np.pi; cur/=2*ds
    kk=np.hanning(31);kk/=kk.sum(); cur=np.convolve(np.r_[cur[-30:],cur,cur[:30]],kk,'same')[30:-30]
    return p,cur,L,ds   # p: x,z,y ; cur>0 turns right (clockwise, +z south)
def sfind(p,ds,x,z): return int(np.argmin((p[:,0]-x)**2+(p[:,1]-z)**2))
if __name__=='__main__':
    p,c,L,ds=build(); print('len',L,'n',len(p),'min radius',1/np.abs(c).max(),'slope',np.abs(np.gradient(p[:,2],ds)).max())
    i=np.where(np.abs(c)>1/70)[0]; print([(int(a*ds),round(1/c[a])) for a in i[::12]])
