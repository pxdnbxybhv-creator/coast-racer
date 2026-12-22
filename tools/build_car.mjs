// CarConcept.glb (CC-BY 4.0) -> compact LOD pack without logos: car.bin / car.json. Forward = +Z, metres.
import fs from 'fs';import {createRequire} from 'module';
const S=process.env.WORK||'/tmp/coast-work';const rq=createRequire(S+'/npm/');
const {NodeIO}=await import(rq.resolve('@gltf-transform/core'));const {ALL_EXTENSIONS}=await import(rq.resolve('@gltf-transform/extensions'));const {MeshoptSimplifier:M}=await import(rq.resolve('meshoptimizer'));const sharp=rq('sharp');await M.ready;
const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(S+'/assets/CarConcept.glb');const root=doc.getRoot();
const aoT=root.listMaterials().find(m=>m.getName()=='Mechanical').getOcclusionTexture();const {data:AO,info}=await sharp(aoT.getImage()).removeAlpha().raw().toBuffer({resolveWithObject:true});
const ID={'Paint 1 Carmine':0,'Paint 2 Carmine':1,'':2,'Interior 1':3,'Interior 2':3,'Panel Sides':3,'Floormat':3,'Interior 3 Carmine':4,'Hardware':5,'Headlight':6,'Brakelight':7,'Signallight':8,'Mirror':9,'Mechanical':10,'Rim1':11,'Rim2':12,'Brake':13,'Disc':14,'Dashboard':15,'License':16,'Glass':17,'Tireside':18,'Tiretread':19};
const groups={};const walkSkip=/Emblem/;
const mul=(m,v,w)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]*w,m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]*w,m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]*w];
function groupOf(n){const a=n.getName();let p=n,w=null;while(p){if(/^Wheel(Front|Rear)[LR]$/.test(p.getName()))w=p.getName();p=p.getParentNode?.()}
 if(w){if(w!='WheelRearL')return null;return a.includes('BrakePad')?'caliper':a.includes('Rim')||a.includes('Disc')?'wheel':'tire'}
 if(/InteriorSteeringWheel/.test(a))return 'steer';if(a=='InteriorSteeringDash')return 'dash';if(/^Interior|^Engine$/.test(a))return 'interior';return 'body'}
for(const n of root.listNodes()){const me=n.getMesh();if(!me||walkSkip.test(n.getName()))continue;const g=groupOf(n);if(!g)continue;
 for(const pr of me.listPrimitives()){const mt=pr.getMaterial().getName();let id=ID[mt];const P=pr.getAttribute('POSITION').getArray(),Nn=pr.getAttribute('NORMAL').getArray(),uv=pr.getAttribute('TEXCOORD_0')?.getArray(),uvA=pr.getAttribute('TEXCOORD_1')?.getArray()||uv;
  const local=g=='wheel'||g=='tire'||g=='caliper';const W=n.getWorldMatrix();const p=new Float32Array(P.length),q=new Float32Array(P.length),ao=new Float32Array(P.length/3);
  for(let i=0;i<P.length;i+=3){const a=local?[P[i],P[i+1],P[i+2]]:mul(W,[P[i],P[i+1],P[i+2]],1),b=local?[Nn[i],Nn[i+1],Nn[i+2]]:mul(W,[Nn[i],Nn[i+1],Nn[i+2]],0);const l=Math.hypot(...b)||1;p.set(a,i);q.set(b.map(x=>x/l),i);
   if(uvA&&mt!='Glass'){const k=i/3*2;let u=uvA[k]%1,v=uvA[k+1]%1;u<0&&u++;v<0&&v++;ao[i/3]=AO[(Math.min(info.height-1,v*info.height|0)*info.width+Math.min(info.width-1,u*info.width|0))*3]/255}else ao[i/3]=1}
  const gg=(id==17)?'glass':g;(groups[gg]??=[]).push({p,q,ao,uv,ix:new Uint32Array(pr.getIndices().getArray()),id,name:n.getName()});}}
function simp(o,err,ratio){const panel=o.id<2&&/Panels|Hood|Door|Pillars|Roof/.test(o.name);if(panel&&err<=.0005)return o.ix;const f=/Wipers$/.test(o.name)?.06:1;const at=new Float32Array(o.p.length);at.set(o.q);const [r]=M.simplifyWithAttributes(o.ix,o.p,3,at,3,[.02,.02,.02].map(x=>x*err/.0006*.6),null,Math.max(3,Math.floor(o.ix.length/3*ratio*f)*3),err*(f<1?6:1),panel&&err<.01?['ErrorAbsolute','LockBorder']:['ErrorAbsolute']);return r}
const buf=[];let off=0;const meta={};const put=b=>{buf.push(b);off+=b.length};
function emit(name,list,err,ratio,withUv){const pos=[],nor=[],ex=[],uv=[],ix=[];for(const o of list){const r=err?simp(o,err,ratio):o.ix;const m=new Map();for(const v of r){let k=m.get(v);if(k===undefined){k=pos.length/3;m.set(v,k);pos.push(o.p[v*3],o.p[v*3+1],o.p[v*3+2]);nor.push(...[0,1,2].map(a=>Math.round(o.q[v*3+a]*127)),0);ex.push(o.id,Math.round(o.ao[v]*255),0,0);uv.push(o.uv?o.uv[v*2]:0,o.uv?o.uv[v*2+1]:0);}ix.push(k);}}
 const n=pos.length/3;const big=n>65535,cnt=ix.length;while(!big&&ix.length%2)ix.push(ix[ix.length-1]);meta[name]={o:off,v:n,i:cnt,pad:ix.length,big,uv:!!withUv};put(Buffer.from(new Float32Array(pos).buffer));put(Buffer.from(new Int8Array(nor).buffer));put(Buffer.from(new Uint8Array(ex).buffer));if(withUv)put(Buffer.from(new Float32Array(uv).buffer));put(Buffer.from(big?new Uint32Array(ix).buffer:new Uint16Array(ix).buffer));console.log(name,'v',n,'tris',ix.length/3)}
const G=groups;const ext=x=>x.map(o=>({...o,id:17}));
emit('body0',G.body,.0005,.62);emit('interior0',G.interior,.0012,.5);emit('glass0',G.glass,.0006,.5);emit('steer0',G.steer);emit('dash0',G.dash,0,1,true);emit('wheel0',G.wheel,.0006,.55);emit('caliper0',G.caliper,.001,.4);emit('tire0',G.tire,0,1,true);
const noInside=G.body.filter(o=>!/InteriorHood|Pillar$|WindshieldWipers$/.test(o.name)||/BodyPillars/.test(o.name));
emit('body1',[...noInside,...ext(G.glass)],.005,.16);emit('wheel1',[...G.wheel],.005,.10);emit('tire1',G.tire,.002,.8,true);
emit('body2',[...noInside.filter(o=>!/Interior|Hood0|HoodInterior|HoodUnder|Handle|Wiper/.test(o.name)),...ext(G.glass)],.022,.035);emit('wheel2',[...G.wheel.filter(o=>o.id!=14),...G.tire],.02,.02);
let mn=[9,9,9],mx=[-9,-9,-9];for(const o of G.body)for(let i=0;i<o.p.length;i++){const a=i%3;mn[a]=Math.min(mn[a],o.p[i]);mx[a]=Math.max(mx[a],o.p[i])}console.log('bbox',mn,mx);
const t=G.tire[0];console.log('steer centre',(()=>{const c=[0,0,0];let n=0;for(const o of G.steer)for(let i=0;i<o.p.length;i+=3){c[0]+=o.p[i];c[1]+=o.p[i+1];c[2]+=o.p[i+2];n++}return c.map(x=>x/n)})());
for(const o of G.tire){let a=[9,9],b=[-9,-9];for(let i=0;i<o.uv.length;i++){a[i%2]=Math.min(a[i%2],o.uv[i]);b[i%2]=Math.max(b[i%2],o.uv[i])}console.log('tire uv',o.id,a,b)}
for(const o of G.dash){let a=[9,9],b=[-9,-9];for(let i=0;i<o.uv.length;i++){a[i%2]=Math.min(a[i%2],o.uv[i]);b[i%2]=Math.max(b[i%2],o.uv[i])}console.log('dash uv',o.id,a,b)}
fs.writeFileSync('../assets/car.bin',Buffer.concat(buf));fs.writeFileSync('../assets/car.json',JSON.stringify(meta));console.log('bytes',off);
