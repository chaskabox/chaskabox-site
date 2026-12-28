import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet} from '../functions/product/[[slug]].js';

test('legacy product query redirects only visible catalogue products to their clean URL', async t => {
  const catalogue = new Map([[174, {id:174,visibility:'visible'}],[189,{id:189,visibility:'visible'}],[130,{id:130,visibility:'hidden'}]]);
  let reads = 0;
  t.mock.method(globalThis,'fetch',async url => {
    reads++;
    const query = new URL(url).searchParams;
    assert.equal(query.get('visibility'),'eq.visible');
    const row = catalogue.get(Number(query.get('id').replace('eq.','')));
    return Response.json(row && row.visibility==='visible' ? [row] : []);
  });
  const env = {SUPABASE_URL:'https://fixture.example.invalid',SUPABASE_SERVICE_ROLE_KEY:'synthetic-only',ASSETS:{fetch:async()=>new Response('')}};
  for(const [path,status,location] of [
    ['/product/?id=174',301,'https://chaskabox.online/product/174/'],
    ['/product?id=189',301,'https://chaskabox.online/product/189/'],
    ['/product/?id=130',404,null],
    ['/product/?id=999',404,null],
    ['/product/?id=174&id=189',404,null],
    ['/product/?id=abc',404,null],
    ['/product/',404,null],
    ['/product/?id=https://evil.example',404,null],
    ['/product/?id=0',404,null]
  ]) {
    const res=await onRequestGet({params:{},request:new Request('https://chaskabox.online'+path),env});
    assert.equal(res.status,status,path);
    assert.equal(res.headers.get('Location'),location,path);
  }
  assert.equal(reads,4,'invalid IDs must not query the database');
});
