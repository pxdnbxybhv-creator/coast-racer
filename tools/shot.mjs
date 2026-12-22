// node shot.mjs "<query>" name:js [name:js ...]   renders dev.html views to scratch pngs
import {createRequire} from 'module';const {chromium}=createRequire('/')('playwright');const S='/tmp/coast-work/';
const [,,query,...views]=process.argv;const page0=process.env.PAGE||'tools/dev.html';
const b=await chromium.launch({args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--disable-gpu-watchdog','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface'].concat((process.env.ARGS||'').split(' ').filter(Boolean))});
const p=await b.newPage({viewport:{width:+(process.env.VW||1200),height:+(process.env.VH||900)}});const seen=new Set();p.on('console',m=>{const t=m.text().slice(0,+(process.env.LOG||900));if(!seen.has(t)){seen.add(t);console.log('>',t)}});p.on('pageerror',e=>console.log('ERR',e.stack?.slice(0,1200)));
const t0=Date.now();await p.goto('http://localhost:8124/'+page0+'?'+query);try{await p.waitForFunction('window.ready',null,{timeout:+(process.env.T||90000)});}catch(e){console.log('not ready');await p.screenshot({path:S+'fail.png'});await b.close();process.exit(1)}
console.log('ready in',Date.now()-t0);for(const v of views){const i=v.indexOf(':');const t=Date.now();try{const r=await p.evaluate(v.slice(i+1));if(r!==undefined)console.log(v.slice(0,i),JSON.stringify(r))}catch(e){console.log('EVAL',String(e).slice(0,1500))}await p.waitForTimeout(300);await p.screenshot({path:S+v.slice(0,i)+'.png'});console.log(v.slice(0,i),Date.now()-t,'ms')}
await b.close();
