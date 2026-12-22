// Droplet hydraulic erosion on a square float32 heightfield. usage: erode in.f32 out.f32 N droplets cellsize
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <random>
#include <algorithm>
using namespace std;
int main(int c,char**v){int N=atoi(v[3]);long D=atol(v[4]);float cs=atof(v[5]);
 vector<float>h(N*N);FILE*f=fopen(v[1],"rb");if(fread(h.data(),4,N*N,f)!=(size_t)N*N)return 1;fclose(f);
 for(auto&x:h)x/=cs; mt19937 r(7);uniform_real_distribution<float>u(0,1);
 const int R=3;vector<pair<int,int>>br;vector<float>bw;float sw=0;
 for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){float w=max(0.f,R-sqrtf(x*x+y*y));if(w>0){br.push_back({x,y});bw.push_back(w);sw+=w;}}
 for(auto&w:bw)w/=sw;
 for(long d=0;d<D;d++){float px=4+u(r)*(N-9),py=4+u(r)*(N-9),dx=0,dy=0,sp=1,wa=1,se=0;
  for(int l=0;l<70;l++){int ix=px,iy=py;float fx=px-ix,fy=py-iy;int i=iy*N+ix;
   float a=h[i],b=h[i+1],cc=h[i+N],e=h[i+N+1];
   float gx=(b-a)*(1-fy)+(e-cc)*fy,gy=(cc-a)*(1-fx)+(e-b)*fx,H=a*(1-fx)*(1-fy)+b*fx*(1-fy)+cc*(1-fx)*fy+e*fx*fy;
   dx=dx*.06f-gx*.94f;dy=dy*.06f-gy*.94f;float L=sqrtf(dx*dx+dy*dy);if(L<1e-5)break;dx/=L;dy/=L;px+=dx;py+=dy;
   if(px<4||py<4||px>=N-5||py>=N-5)break;
   int jx=px,jy=py;float gxx=px-jx,gyy=py-jy;int j=jy*N+jx;
   float nh=h[j]*(1-gxx)*(1-gyy)+h[j+1]*gxx*(1-gyy)+h[j+N]*(1-gxx)*gyy+h[j+N+1]*gxx*gyy;float dh=nh-H;
   float cap=max(-dh,.01f)*sp*wa*4.f;
   if(se>cap||dh>0){float dep=dh>0?min(dh,se):(se-cap)*.3f;se-=dep;h[i]+=dep*(1-fx)*(1-fy);h[i+1]+=dep*fx*(1-fy);h[i+N]+=dep*(1-fx)*fy;h[i+N+1]+=dep*fx*fy;}
   else{float er=min((cap-se)*.3f,-dh);for(size_t k=0;k<br.size();k++)h[i+br[k].second*N+br[k].first]-=er*bw[k];se+=er;}
   sp=sqrtf(max(0.f,sp*sp-dh*4.f));wa*=.985f;if(h[i]*cs<-2)break;}}
 for(auto&x:h)x*=cs;f=fopen(v[2],"wb");fwrite(h.data(),4,N*N,f);fclose(f);}
