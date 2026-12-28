import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const entries=folder=>readdirSync(new URL('../'+folder,import.meta.url),{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>folder+'/'+d.name+'/index.html');
const spa=['index.html','shop/index.html','brand/index.html','brands/index.html','bundles/index.html',...entries('category')];
const info=['about','contact','faq','privacy-policy','refund-policy','shipping-policy','terms','guides','snack-boxes','product'].map(d=>d+'/index.html').concat(entries('guides'));
const dock=html=>html.match(/<nav class="cb-mobile-dock"[^>]*>[\s\S]*?<\/nav>/)?.[0];
test('public entry shells share all six app icons and install controls',()=>{
 const canonical=read('index.html');
 const icons=dock(canonical).match(/<svg class="cb-icon"[\s\S]*?<\/svg>/g);
 const css=canonical.match(/<style id="cb-app-ui">[\s\S]*?<\/style>/)[0];
 for(const path of [...spa,...info]){
  const html=read(path),nav=dock(html);
  assert.ok(nav,path);
  assert.deepEqual(nav.match(/<svg class="cb-icon"[\s\S]*?<\/svg>/g),icons,path);
  assert.match(html,/rel="manifest" href="\/chaskabox.webmanifest"/,path);
  assert.match(html,/data-cb-install-button/,path);
  assert.match(html,/\/reference-ui\.js\?v=20261228-publicdock1/,path);
  assert.ok(html.includes(css),path);
  if(info.includes(path)){
   assert.match(nav,/href="#cbMobileSearch"/,path);
   assert.match(html,/id="cbMobileSearch"/,path);
   assert.match(nav,/<a href="\/cart\/" class="cb-dock-bag"/,path);
   assert.doesNotMatch(nav,/onclick=|cb-dock-count/,path);
  }else{
   assert.match(nav,/onclick="focusShopSearch\(\);return false"/,path);
   assert.match(nav,/onclick="openDrawer\(\)"/,path);
  }
 }
});
test('dock marks only the route-appropriate item, including bag and static search',()=>{
 const source=read('reference-ui.js');
 for(const [path,shell,label] of [['/','spa','Home'],['/shop/','spa','Categories'],['/product/174/','spa','Categories'],['/brand/mayfair/','spa','Categories'],['/brands/','spa','Categories'],['/category/snacks-and-nimco/','spa','Categories'],['/bundles/','spa','Categories'],['/snack-boxes/bachpan/','info','Categories'],['/wishlist/','spa','Wishlist'],['/cart/','spa','Bag'],['/bag/','spa','Bag'],['/about/','info',null],['/faq/','info',null]]){
  const links=[['Home','/'],['Categories','/shop/'],['Search',shell==='spa'?'/shop/':'#cbMobileSearch',shell==='spa'],['Wishlist','/wishlist/'],['Bag',shell==='spa'?null:'/cart/',shell==='spa'],['Account','/account/']].map(([name,href,onclick])=>({name,attrs:{},getAttribute:key=>key==='href'?href:null,hasAttribute:key=>key==='onclick'&&!!onclick,classList:{contains:key=>name==='Bag'&&key==='cb-dock-bag'},setAttribute(key,value){this.attrs[key]=value},removeAttribute(key){delete this.attrs[key]}}));
  const location=new URL('https://chaskabox.online'+path);
  const document={querySelectorAll:sel=>sel.startsWith('.cb-mobile-dock')?links:[],addEventListener(){}};
  vm.runInNewContext(source,{document,location,window:{addEventListener(){}},URL});
  assert.deepEqual(links.filter(l=>l.attrs['aria-current']==='page').map(l=>l.name),label?[label]:[],path);
 }
});
