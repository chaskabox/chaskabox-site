import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../account.js',import.meta.url),'utf8');
function setup({owner,local=[],server=[],rows=[{id:5,visibility:'visible'},{id:8,visibility:'visible'},{id:9,visibility:'hidden'}]}={}){
 const values=new Map([['chaskabox-wishlist',JSON.stringify(local)]]);
 if(owner)values.set('chaskabox-wishlist-owner',owner);
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
 const calls=[];let failure=null,hook=null;
 const DB={wishlists:server.map(product_id=>({user_id:'A',product_id})),products:rows};
 const SB={from(table){
  const args={table,op:'select',filters:[]};
  const chain={select:()=>chain,eq:(key,value)=>{args.filters.push([key,value]);return chain;},in:(key,value)=>{args.filters.push([key,value]);return chain;},upsert:payload=>{args.op='upsert';args.payload=payload;return chain;},delete:()=>{args.op='delete';return chain;}};
  chain.then=(ok,bad)=>Promise.resolve().then(async()=>{
   calls.push(structuredClone(args));if(hook)await hook(args);
   if(failure===args.op)return {data:null,error:Error('Synthetic failure')};
   const filtered=DB[table].filter(row=>args.filters.every(([k,v])=>Array.isArray(v)?v.includes(row[k]):row[k]===v));
   if(args.op==='upsert'){for(const row of [args.payload].flat())if(!DB[table].some(x=>x.user_id===row.user_id&&x.product_id===row.product_id))DB[table].push({...row});}
   if(args.op==='delete')DB[table]=DB[table].filter(row=>!filtered.includes(row));
   return {data:filtered,error:null};
  }).then(ok,bad);
  return chain;
 }};
 const context=vm.createContext({localStorage:storage,sessionStorage:storage,location:{hash:'',pathname:'/account/'},document:{addEventListener(){}},URLSearchParams,SB,console});
 vm.runInContext(source,context);
 const session=id=>vm.runInContext('ACCOUNT_SESSION='+JSON.stringify(id?{user:{id}}:null),context);
 session('A');
 return {calls,DB,storage,session,fail:v=>failure=v,hook:v=>hook=v,
  read:()=>vm.runInContext("syncAccountWishlist('A')",context),
  change:(id,add)=>vm.runInContext("changeAccountWishlist('A',"+id+","+add+")",context),
  cache:()=>JSON.parse(storage.getItem('chaskabox-wishlist')||'[]')
 };
}
test('owned stale snapshot cannot resurrect a removed favourite',async()=>{
 const t=setup({owner:'A',local:[5,8],server:[8]});
 assert.deepEqual(Array.from(await t.read()),[8]);assert.deepEqual(t.cache(),[8]);assert.equal(t.calls.some(c=>c.op==='upsert'),false);
});
test('new unowned guest favourites import once, only visible and valid IDs',async()=>{
 const t=setup({local:[5,8,9,0,'garbage',5],server:[5]});
 assert.deepEqual(Array.from(await t.read()),[5,8]);assert.equal(t.storage.getItem('chaskabox-wishlist-owner'),'A');
 assert.deepEqual(t.DB.wishlists.map(row=>row.product_id),[5,8]);
 t.DB.wishlists=t.DB.wishlists.filter(row=>row.product_id!==8);
 assert.deepEqual(Array.from(await t.read()),[5]);assert.equal(t.calls.filter(c=>c.op==='upsert').length,1);
});
test('other account’s local cache never gets imported',async()=>{
 const t=setup({owner:'B',local:[5],server:[8]});
 assert.deepEqual(Array.from(await t.read()),[8]);assert.equal(t.calls.some(c=>c.op==='upsert'),false);
});
test('account mutation reflects confirmed server write and preserves old cache on failure',async()=>{
 const t=setup({owner:'A',server:[5]});
 await t.change(8,true);assert.deepEqual(t.cache(),[5,8]);await t.change(5,false);assert.deepEqual(t.cache(),[8]);
 t.fail('upsert');await assert.rejects(t.change(5,true),/Synthetic failure/);assert.deepEqual(t.cache(),[8]);
 assert.equal(t.calls.find(c=>c.op==='delete').filters.some(([k,v])=>k==='user_id'&&v==='A'),true);
 t.fail(null);await t.change(5,true);assert.deepEqual(t.cache(),[8,5]);
});
test('late read after account switch does not overwrite new account cache or import guest items',async()=>{
 const t=setup({local:[5]});
 t.hook(args=>{if(args.table==='wishlists'){t.session('B');t.storage.setItem('chaskabox-wishlist','[8]');t.storage.setItem('chaskabox-wishlist-owner','B');}});
 await assert.rejects(t.read(),/account changed/);assert.deepEqual(t.cache(),[8]);assert.equal(t.calls.some(c=>c.op==='upsert'),false);
});