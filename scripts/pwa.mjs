import {readdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const B=process.env.NEXT_PUBLIC_BASE_PATH||'';
const assets=(await readdir('out/_next/static',{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>B+'/'+e.parentPath.replace(/^out\//,'')+'/'+e.name);
const key='nb-smart-'+createHash('sha256').update(await readFile('out/index.html')).update(assets.join('|')).digest('hex').slice(0,12);
const shell=[B+'/',B+'/manifest.webmanifest',B+'/icon-192.png',B+'/icon-512.png',...assets];
await writeFile('out/sw.js',`
const key=${JSON.stringify(key)};
const B=${JSON.stringify(B)};
const shell=${JSON.stringify(shell)};
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(shell)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nb-smart-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);
 if(url.origin!==self.location.origin)return;
 if(e.request.mode==='navigate'&&url.pathname===B+'/'){
   e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(B+'/'))));
 } else if(shell.includes(url.pathname)&&url.pathname!==B+'/'){
   e.respondWith(caches.open(key).then(c=>c.match(e.request)).then(hit=>hit||fetch(e.request)));
 }
});
`);
