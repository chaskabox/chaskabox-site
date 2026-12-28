import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
test('PWA manifest and approved icon dimensions', async()=>{
 const manifest=JSON.parse(await readFile('chaskabox.webmanifest','utf8'));
 assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.display,'standalone');
 for(const icon of manifest.icons){const b=await readFile('.'+icon.src); const size=Number(icon.sizes.split('x')[0]);assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);}
 for(const name of ['index.html','shop/index.html']){const html=await readFile(name,'utf8');assert.match(html,/rel="manifest" href="\/chaskabox.webmanifest"/);assert.match(html,/data-cb-install-button/);assert.match(html,/cb-dock-bag/);assert.match(html,/href="\/wishlist\/"/);assert.match(html,/href="\/account\/"/);}
});
test('service worker never caches private pages or intercepts transactional requests',async()=>{
 const handlers={};const calls=[];
 const self={location:new URL('https://chaskabox.online'),addEventListener:(name,fn)=>handlers[name]=fn,clients:{claim:async()=>{}}};
 const caches={open:async()=>({add:async req=>calls.push(req.url)}),keys:async()=>[],match:async()=>new Response('Offline fixture')};
 const fetch=async()=>{throw Error('offline')};
 // Relative Request in the browser resolves against the service worker origin.
 function req(url,init){return new Request(new URL(url,self.location),init);}
 vm.runInNewContext(await readFile('chaskabox-sw.js','utf8'),{self,caches,fetch,URL,Request:req,Response});
 let installed;handlers.install({waitUntil:p=>installed=p}); await installed;
 assert.deepEqual(calls,['https://chaskabox.online/app-offline.html']);
 const dispatch=(path,method='GET',mode='navigate')=>{let dispatched;handlers.fetch({request:{method,mode,url:'https://chaskabox.online'+path},respondWith:p=>dispatched=p});return dispatched;};
 for(const path of ['/checkout.html','/checkout/','/account/','/wishlist/','/admin.html','/api/orders','/track-order.html'])assert.equal(dispatch(path),undefined,path);
 assert.equal(dispatch('/shop/','POST'),undefined);assert.equal(dispatch('/shop/','GET','cors'),undefined);assert.equal(await (await dispatch('/shop/')).text(),'Offline fixture');
});
