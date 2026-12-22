// Offline sky: single + approximate multiple scattering atmosphere, ray-marched volumetric clouds, distant mountains.
// usage: sky mode azDeg elDeg outPrefix W H   (az from +x toward +z, y up)
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <cstring>
#include <string>
#include <vector>
#include <thread>
#include <atomic>
#include <algorithm>
#include <functional>
using namespace std; typedef float F;
struct V{F x,y,z;V(F a=0):x(a),y(a),z(a){}V(F a,F b,F c):x(a),y(b),z(c){}};
V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};}V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}V operator*(V a,F b){return{a.x*b,a.y*b,a.z*b};}V operator/(V a,V b){return{a.x/b.x,a.y/b.y,a.z/b.z};}
F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}F len(V a){return sqrtf(dot(a,a));}V nrm(V a){return a*(1/len(a));}V ex(V a){return{expf(a.x),expf(a.y),expf(a.z)};}
F cl(F x,F a=0,F b=1){return x<a?a:x>b?b:x;}F ss(F a,F b,F x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}F mix(F a,F b,F t){return a+(b-a)*t;}V mix(V a,V b,F t){return a+(b-a)*t;}
const F PI=3.14159265f,RE=6360e3f,RA=6460e3f;const V BR(5.802e-6f,13.558e-6f,33.1e-6f),BO(.65e-6f,1.881e-6f,.085e-6f);F BM=5.2e-6f,BMA=.6e-6f;
V SUN,ESUN;string mode;
F sph(V o,V d,F R){F b=dot(o,d),c=dot(o,o)-R*R,D=b*b-c;if(D<0)return -1;D=sqrtf(D);return -b+D>0?(c>0&&-b-D>0?-b-D:-b+D):-1;}
void dens(F h,F&r,F&m,F&o){r=expf(-h/8000);m=expf(-h/1200);o=max(0.f,1-fabsf(h-25000)/15000);}
V ext(F r,F m,F o){return BR*r+V(BM+BMA)*m+BO*o;}
V trans(V p,V d,F L=-1){F t=L>0?L:sph(p,d,RA);if(L<0&&sph(p,d,RE)>0&&dot(p,d)<0){F b=dot(p,d);F mn=sqrtf(max(0.f,dot(p,p)-b*b));if(mn<RE-2000)return V(0);}V od(0);int n=40;for(int i=0;i<n;i++){V q=p+d*(t*(i+.5f)/n);F r,m,o;dens(max(0.f,len(q)-RE),r,m,o);od=od+ext(r,m,o)*(t/n);}return ex(od*-1);}
F pR(F c){return 3/(16*PI)*(1+c*c);}F pM(F c,F g=.8f){return 3/(8*PI)*(1-g*g)*(1+c*c)/((2+g*g)*powf(1+g*g-2*g*c,1.5f));}F hg(F c,F g){return (1-g*g)/(4*PI*powf(1+g*g-2*g*c,1.5f));}
// sky radiance along d from eye height, up to distance L; returns transmittance too
V sky(V d,F L,V&Tr,F eye=30){V p(0,RE+eye,0);F t=sph(p,d,RA);F g=sph(p,d,RE);if(d.y<0&&g>0)t=min(t,g);if(L>0)t=min(t,L);V T(1),S(0);int n=56;F c=dot(d,SUN),a=pR(c),b=pM(c);F pt=0;
 for(int i=0;i<n;i++){F u=(i+1.f)/n;F tt=t*u*u;F dt=tt-pt;V q=p+d*(pt+dt*.5f);pt=tt;F h=max(0.f,len(q)-RE);F r,m,o;dens(h,r,m,o);V e=ext(r,m,o);V st=ex(e*-dt);V up=nrm(q);V Ts=trans(q,SUN);
  V ms=ESUN*V(.62f,.80f,1.f)*(.055f*ss(-.18f,.45f,dot(up,SUN)+.02f))*(.5f+.5f*expf(-h/9000));
  V s=(BR*(r*a)+V(BM*m*b))*Ts*ESUN+(BR*r+V(BM*m))*ms;V k=(s-s*st)/V(max(e.x,1e-9f),max(e.y,1e-9f),max(e.z,1e-9f));S=S+T*k;T=T*st;}Tr=T;return S;}
// noise
const int NS=128;vector<F>PW,DT;unsigned hsh(int x,int y,int z,int s){unsigned h=x*374761393u+y*668265263u+z*2147483647u+s*1274126177u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
F rnd(int x,int y,int z,int s){return (hsh(x,y,z,s)&0xffffff)/16777215.f;}
F worl(F x,F y,F z,int P,int s){int ix=floorf(x),iy=floorf(y),iz=floorf(z);F m=9;for(int k=-1;k<2;k++)for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int a=((ix+i)%P+P)%P,b=((iy+j)%P+P)%P,c=((iz+k)%P+P)%P;F dx=ix+i+rnd(a,b,c,s)-x,dy=iy+j+rnd(a,b,c,s+7)-y,dz=iz+k+rnd(a,b,c,s+13)-z;m=min(m,dx*dx+dy*dy+dz*dz);}return 1-cl(sqrtf(m));}
F grd(int x,int y,int z,int P,int s,F fx,F fy,F fz){unsigned h=hsh((x%P+P)%P,(y%P+P)%P,(z%P+P)%P,s);F a=(h&1023)/1023.f*2*PI,c=((h>>10)&1023)/511.5f-1,q=sqrtf(max(0.f,1-c*c));return cosf(a)*q*fx+sinf(a)*q*fy+c*fz;}
F perl(F x,F y,F z,int P,int s){int i=floorf(x),j=floorf(y),k=floorf(z);F u=x-i,v=y-j,w=z-k;auto f=[](F t){return t*t*t*(t*(t*6-15)+10);};F a=f(u),b=f(v),c=f(w);
#define G(I,J,K) grd(i+I,j+J,k+K,P,s,u-I,v-J,w-K)
 return mix(mix(mix(G(0,0,0),G(1,0,0),a),mix(G(0,1,0),G(1,1,0),a),b),mix(mix(G(0,0,1),G(1,0,1),a),mix(G(0,1,1),G(1,1,1),a),b),c);}
F pf(F x,F y,F z,int P,int o,int s){F r=0,a=1,t=0;for(int i=0;i<o;i++){r+=a*perl(x*P,y*P,z*P,P,s+i);t+=a;a*=.5f;P*=2;}return r/t;}
void par(int n,function<void(int)>f){atomic<int>k(0);vector<thread>t;for(int i=0;i<4;i++)t.emplace_back([&]{int j;while((j=k++)<n)f(j);});for(auto&x:t)x.join();}
F samp(const vector<F>&A,F x,F y,F z){x=(x-floorf(x))*NS;y=(y-floorf(y))*NS;z=(z-floorf(z))*NS;int i=x,j=y,k=z;F u=x-i,v=y-j,w=z-k;i&=NS-1;j&=NS-1;k&=NS-1;int I=(i+1)&(NS-1),J=(j+1)&(NS-1),K=(k+1)&(NS-1);
#define A3(a,b,c) A[((c)*NS+(b))*NS+(a)]
 return mix(mix(mix(A3(i,j,k),A3(I,j,k),u),mix(A3(i,J,k),A3(I,J,k),u),v),mix(mix(A3(i,j,K),A3(I,j,K),u),mix(A3(i,J,K),A3(I,J,K),u),v),w);}
F COV=.5,C0=1500,C1=4200,SIG=.045f;
F remap(F v,F a,F b){return cl((v-a)/(b-a));}
F cden(V p,F h,bool det){F x=p.x,z=p.z;F hf=(h-C0)/(C1-C0);if(hf<=0||hf>=1)return 0;
 F big=samp(PW,x/61000+.13f,.37f,z/61000+.71f);F reg=samp(PW,x/23000+.4f,.7f,z/23000+.2f);F cov=COV+(reg-.5f)*.75f+(big-.5f)*.5f;
 F typ=cl(.35f+(big-.45f)*2.2f,.18f,1.f);F prof=ss(0,.07f,hf)*ss(typ,typ*.35f,hf);
 F n=samp(PW,x/7600,h/7600,z/7600);F d=remap(n*prof,1-cl(cov,0,.97f),1.f);if(d<=0)return 0;d*=cl(.4f+cov);
 if(det){F e=samp(DT,x/1150,h/1150,z/1150)*.65f+samp(DT,x/390+.3f,h/390,z/390)*.35f;F k=mix(1-e,e,cl(hf*6));d=remap(d,k*.33f,1.f);}return d;}
V P0(0,0,0);
V clouds(V d,F&alpha,F&dist){alpha=0;dist=0;V p(0,RE+30,0);if(d.y<-.002f)return V(0);F t0=sph(p,d,RE+C0),t1=sph(p,d,RE+C1);if(t0<0||t1<0)return V(0);if(t0>95000)return V(0);t1=min(t1,t0+38000);
 int n=(int)cl((t1-t0)/70,90,420);F dt=(t1-t0)/n;F T=1;V S(0);F c=dot(d,SUN);F wd=0,ws=0;F ph[4];F aa=1;for(int k=0;k<4;k++){ph[k]=mix(hg(c,.82f*aa),hg(c,-.25f*aa),.32f);aa*=.55f;}
 F j=rnd((int)(d.x*1e5f),(int)(d.y*1e5f),(int)(d.z*1e5f),3);
 V Tr0;V amb;{V q=p+d*t0;amb=V(0);}
 V tsun=trans(p+d*(t0+dt*n*.3f)*1.f,SUN);
 V AT=ESUN*V(.42f,.60f,.95f)*(.055f*ss(-.15f,.6f,SUN.y))+tsun*ESUN*.018f;
 for(int i=0;i<n&&T>.004f;i++){F t=t0+dt*(i+j);V q=p+d*t;F h=len(q)-RE;F de=cden(q,h,true);if(de<=0)continue;F sg=de*SIG;F od=0;F ls=45;V lq=q;for(int k=0;k<9;k++){lq=lq+SUN*ls;F lh=len(lq)-RE;od+=cden(lq,lh,k<4)*SIG*ls;ls*=1.62f;}
  F e=0,a=1,b=1;for(int k=0;k<4;k++){e+=a*ph[k]*expf(-od*b);a*=.62f;b*=.42f;}F hf=cl((h-C0)/(C1-C0));F pw=1-.55f*expf(-de*9);
  V L=tsun*ESUN*(e*1.9f*pw)+AT*(.35f+.9f*hf);F st=expf(-sg*dt);S=S+L*(T*(1-st));wd+=T*(1-st)*t;ws+=T*(1-st);T*=st;}
 alpha=1-T;if(ws>0)dist=wd/ws;return alpha>1e-4f?S*(1/alpha):V(0);}
F r2(F x,F z,int o,int s){F r=0,a=1,t=0,w=1;for(int i=0;i<o;i++){F f=powf(2,i);F n=1-fabsf(perl(x*f,z*f,.37f+i,4096,s+i))*2.1f;n=cl(n);n*=n;r+=a*n*w;w=cl(n*1.5f);t+=a;a*=.5f;}return r/t;}
F mth(F az,F r,F x,F z){ // distant relief; land spreads north (z<0) plus capes east & west
 F a=az*180/PI;if(a<0)a+=360; F b=a<90?a+360:a;F land=ss(186,215,a)*ss(374,340,b);F cape=max(ss(168,192,a)*ss(212,192,a)*.42f,ss(340,362,b)*ss(384,364,b)*.4f);
 F m=max(land,cape*ss(5200,8200,r));F isl=ss(9000,12000,r)*ss(15000,13000,r)*(expf(-powf((a-118)/5.5f,2))*.42f+expf(-powf((a-97)/3.f,2))*.22f+expf(-powf((a-60)/8.f,2))*.35f);
 F n=r2((x*.8f+z*.6f)/5200+9.31f,(z*.8f-x*.6f)/5200+4.77f,7,5);F hh=(n*1500+180)*ss(2300,8200,r)*m;return max(hh,sqrtf(isl)*(1500*n*n+90)-60*(1-cl(isl*4)))-40;}
int main(int ac,char**v){mode=v[1];F az=atof(v[2])*PI/180,el=atof(v[3])*PI/180;string out=v[4];int W=atoi(v[5]),H=atoi(v[6]);SUN=V(cosf(az)*cosf(el),sinf(el),sinf(az)*cosf(el));ESUN=V(20);
 if(mode=="sunset"){COV=.555f;BM=9.5e-6f;}if(mode=="day"){COV=.50f;BM=4.0e-6f;}if(mode=="night"){COV=.47f;ESUN=V(20*.72f,20*.84f,20);}
 PW.resize(NS*NS*NS);DT.resize(NS*NS*NS);par(NS,[&](int k){for(int j=0;j<NS;j++)for(int i=0;i<NS;i++){F x=(i+.5f)/NS,y=(j+.5f)/NS,z=(k+.5f)/NS;
   F p=cl(pf(x,y,z,4,5,1)*.95f+.5f);F w=worl(x*5,y*5,z*5,5,11)*.6f+worl(x*10,y*10,z*10,10,12)*.28f+worl(x*20,y*20,z*20,20,13)*.12f;PW[(k*NS+j)*NS+i]=cl((p-(w*.55f-.62f+.35f))/(1-(w*.55f-.62f+.35f))*.62f+w*.38f);
   DT[(k*NS+j)*NS+i]=worl(x*6,y*6,z*6,6,21)*.55f+worl(x*13,y*13,z*13,13,22)*.3f+worl(x*27,y*27,z*27,27,23)*.15f;}});
 auto elev=[&](F t){return (t<0?t:powf(t,1.55f)*90)*PI/180;}; // v in [-.012..1]
 // LUT 256x192 : azimuth (relative world) x elevation  (elevation -? ) signed sqrt mapping -90..90
 int lw=256,lh=192;vector<F>lut(lw*lh*3);par(lh,[&](int j){F s=(j+.5f)/lh*2-1;F e=(s<0?-1:1)*s*s*PI/2;for(int i=0;i<lw;i++){F a=(i+.5f)/lw*2*PI-PI;V d(cosf(a)*cosf(e),sinf(e),sinf(a)*cosf(e));V T;V c;
    if(e<0){V dh=nrm(V(d.x,-.0015f,d.z));V c0=sky(dh,-1,T);c=c0;}else c=sky(d,-1,T);lut[(j*lw+i)*3]=c.x;lut[(j*lw+i)*3+1]=c.y;lut[(j*lw+i)*3+2]=c.z;}});
 FILE*f=fopen((out+"_lut.f32").c_str(),"wb");fwrite(lut.data(),4,lut.size(),f);fclose(f);
 V gT=trans(V(0,RE+30,0),SUN)*ESUN;printf("%s sun E %.4f %.4f %.4f\n",mode.c_str(),gT.x,gT.y,gT.z);
 vector<F>im(W*H*4);
 // mountains by column
 vector<F>mk(W*H,0.f);
 par(W,[&](int i){F a=(i+.5f)/W*2*PI-PI;F ca=cosf(a),sa=sinf(a);F mx=-.02f;for(F r=2300;r<24000;r+=mix(7,26,(r-2300)/21700)){F x=ca*r,z=sa*r;F h=mth(a,r,x,z)-r*r/(2*RE);F e=atan2f(h-30,r);if(e<=mx||e<-.004f){mx=max(mx,e);continue;}
    F ep=r*.0016f+4;F hx=mth(atan2f(z,x+ep),r,x+ep,z),hz=mth(atan2f(z+ep,x),r,x,z+ep),h0=h+r*r/(2*RE);V n=nrm(V(h0-hx,ep,h0-hz));F nl=max(0.f,dot(n,SUN));
    F rk=ss(.80f,.60f,n.y);F sn=ss(900,1250,h0+200*n.y)*ss(.5f,.8f,n.y);V al=mix(mix(V(.050f,.070f,.032f),V(.17f,.15f,.13f),rk),V(.6f),sn*(mode=="day"?.0f:.0f));
    V T;V d=nrm(V(ca,tanf(e),sa));V fog=sky(d,r,T);V Ts=trans(V(0,RE+h0+30,0),SUN);V amb=ESUN*V(.45f,.65f,1.f)*(.05f*ss(-.1f,.5f,SUN.y)+.006f);V c=al*(Ts*ESUN*(nl/PI)+amb*(.5f+.5f*n.y))*T+fog;
    F t0=mx,t1=e;for(int j=0;j<H;j++){F ey=elev((j+.5f)/H);if(ey>=t1)break;if(ey<t0)continue;int o=(j*W+i)*4;im[o]=c.x;im[o+1]=c.y;im[o+2]=c.z;mk[j*W+i]=1;}
    mx=e;}});
 par(H,[&](int j){F e=elev((j+.5f)/H);for(int i=0;i<W;i++){int o=(j*W+i)*4;if(mk[j*W+i]>0){im[o+3]=1;continue;}F a=(i+.5f)/W*2*PI-PI;V d(cosf(a)*cosf(e),sinf(e),sinf(a)*cosf(e));F al,ds;V c=clouds(d,al,ds);
   // cirrus
   V T;F t=sph(V(0,RE+30,0),d,RE+9000);if(t>0&&t<160000){V q=d*t;F x=q.x/26000,z=q.z/26000;F wx=pf(x*.9f+3,z*.9f,.5f,4,3,40)*.55f;F n=pf((x*.42f+z*.9f+wx)*.35f,(x*2.4f-z*1.1f+wx*2)*.35f,.21f,6,6,50);F m2=pf(x*.35f,z*.35f,.7f,4,3,60);F ci=ss(.02f,.5f,n+.12f+m2*.7f)*.42f*ss(160000,60000,t);F cc=dot(d,SUN);V tl=trans(q+V(0,RE+30,0),SUN);V L=tl*ESUN*(hg(cc,.75f)*.55f+hg(cc,.0f)*.55f)+ESUN*V(.45f,.62f,.95f)*.018f*ss(-.1f,.5f,SUN.y);V Tr;V fg=sky(d,min(t,60000.f),Tr);L=L*Tr+fg*V(1-Tr.x,1-Tr.y,1-Tr.z)*.0f+fg*.75f;F na=al+ci*(1-al);if(al>0){V Tc;V fc=sky(d,ds,Tc);c=c*Tc+fc;}if(na>1e-4f)c=(c*al+L*(ci*(1-al)))*(1/na);al=na;}
   else if(al>0){V Tc;V fc=sky(d,ds,Tc);c=c*Tc+fc;}
   F hz=ss(.2f,1.8f,e*180/PI);al*=mix(.55f,1.f,hz);im[o]=c.x;im[o+1]=c.y;im[o+2]=c.z;im[o+3]=al;}});
 f=fopen((out+"_pan.f32").c_str(),"wb");fwrite(im.data(),4,im.size(),f);fclose(f);}
