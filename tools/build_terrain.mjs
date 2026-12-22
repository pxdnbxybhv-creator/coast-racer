// Heightfield -> adaptive mesh in chunks (meshoptimizer), written as terrain.bin/json
import fs from 'fs';import {createRequire} from 'module';
const S=process.env.WORK||'/tmp/coast-work';const require=createRequire(S+'/npm/');const {MeshoptSimplifier:M}=await import(require.resolve('meshoptimizer'));await M.ready;
const npy=f=>{const b=fs.readFileSync(S+'/'+f),h=b.readUInt16LE(8);const u=new Uint8Array(b.subarray(10+h));const hd=b.subarray(10,10+h).toString();return hd.includes('i8')?Float64Array.from(new BigInt64Array(u.buffer),Number):new Float64Array(u.buffer)};
const H=npy('H.npy'),D=npy('dist.npy'),I=npy('idx.npy');const N=1024,HW=1536,cs=3;const T=JSON.parse(fs.readFileSync('../assets/track.json'));
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const pos=new Float32Array(N*N*3);const drop=new Uint8Array(N*N);
for(let i=0;i<N*N;i++){const s=I[i]*T.ds;let h=H[i];const tun=s>T.tunnel[0]&&s<T.tunnel[1],br=s>T.bridge[0]&&s<T.bridge[1];
 if(!tun&&!br)h-=.75*ss(13.4,11.2,D[i]);
 const st=s>T.tunnel[0]-16&&s<T.tunnel[1]+16;const ry=T.pts[I[i]][1];
 if(st&&D[i]<9.4&&h<ry+8.2&&h>ry-1.5){drop[i]=1;}
 pos[i*3]=(i%N+.5)*cs-HW;pos[i*3+1]=h;pos[i*3+2]=((i/N|0)+.5)*cs-HW;}
const near=[],far=[];
for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const a=j*N+i,b=a+1,c=a+N,d=c+1;if(Math.max(H[a],H[b],H[c],H[d])<-7)continue;if(drop[a]|drop[b]|drop[c]|drop[d])continue;
 const q=Math.abs(pos[a*3+1]-pos[d*3+1])<Math.abs(pos[b*3+1]-pos[c*3+1])?[a,c,d,a,d,b]:[a,c,b,b,c,d];const m=Math.min(D[a],D[d]);(m<130?near:far).push(...q);}
const simp=(ix,err,tgt)=>{const [r,e]=M.simplify(new Uint32Array(ix),pos,3,Math.floor(tgt/1)*3,err,['LockBorder','ErrorAbsolute']);console.log(ix.length/3,'->',r.length/3,'err',e);return r};
const A=simp(near,.11,60000),B=simp(far,1.1,70000);
const all=[...A,...B];const G=12,W=3072/G;const bins=Array.from({length:G*G},()=>[]);
for(let k=0;k<all.length;k+=3){const x=(pos[all[k]*3]+pos[all[k+1]*3]+pos[all[k+2]*3])/3,z=(pos[all[k]*3+2]+pos[all[k+1]*3+2]+pos[all[k+2]*3+2])/3;bins[Math.min(G-1,(z+HW)/W|0)*G+Math.min(G-1,(x+HW)/W|0)].push(all[k],all[k+1],all[k+2]);}
const P=[],Ix=[],ch=[];
for(const b of bins){if(!b.length)continue;const m=new Map(),bi=Ix.length,bv=P.length/3;for(const v of b){let q=m.get(v);if(q===undefined){q=m.size;m.set(v,q);P.push(pos[v*3],pos[v*3+1],pos[v*3+2]);}Ix.push(q);}ch.push([bv,m.size,bi,b.length]);}
const q=new Uint16Array(P.length);for(let i=0;i<P.length;i++)q[i]=Math.round(i%3==1?(P[i]+30)/500*65535:(P[i]+HW)/3072*65535);
const Q=new Uint16Array(Ix);console.log('verts',P.length/3,'tris',Ix.length/3,'chunks',ch.length,'maxchunk',Math.max(...ch.map(c=>c[1])));
fs.writeFileSync('../assets/terrain.bin',Buffer.concat([Buffer.from(q.buffer),Buffer.from(Q.buffer)]));
fs.writeFileSync('../assets/terrain.json',JSON.stringify({verts:P.length/3,idx:Ix.length,chunks:ch}));
// height raster for runtime (0.. 65535 => -30..470), 1024^2
const hh=new Uint16Array(N*N);for(let i=0;i<N*N;i++)hh[i]=Math.max(0,Math.min(65535,Math.round((H[i]+30)/500*65535)));fs.writeFileSync('../assets/height.bin',Buffer.from(hh.buffer));
