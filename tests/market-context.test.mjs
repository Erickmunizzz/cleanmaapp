import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/market-context.js';

function send(method,country) {
  const headers={};
  const response={setHeader(k,v){headers[k]=v;},end(body){this.body=body;}};
  handler({method,headers:{'x-vercel-ip-country':country}},response);
  return {...response,headers};
}
test('market endpoint returns just a supported country or null and is never cached',()=>{
  for (const code of ['GB','US','ES','IT','FR','DE','PL','CH','DK','NL']) {
    const result=send('GET',code);
    assert.equal(result.statusCode,200);assert.deepEqual(JSON.parse(result.body),{country:code});
    assert.equal(result.headers['Cache-Control'],'private, no-store');
    assert.equal(result.headers['Vercel-CDN-Cache-Control'],'no-store');
  }
  for(const bad of [undefined,'US, GB','BR','<img>',['FR','DE']]) assert.deepEqual(JSON.parse(send('GET',bad).body),{country:null});
  assert.equal(send('POST','ES').statusCode,405);
  assert.equal(send('HEAD','US').body,undefined);
});
test('automatic country updates the UI, while a manual override wins a slow network response',async t=>{
  const d=new EventTarget(),w=new EventTarget(),storage=new Map();let reply;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'/api/market-context');assert.equal(options.credentials,'omit');
    return new Promise(resolve=>{reply=resolve;});
  });
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  globalThis.document=d;globalThis.window=w;
  try{
    const m=await import('../cleaner/src/market-hint.js?fixture');
    const updates=[];const stop=m.watchAppMarketPreference(()=>updates.push(m.readAppMarketPreference()));
    assert.equal(m.readAppMarketPreference(),undefined);
    m.recordAppMarketPreference('ES');
    reply(Response.json({country:'FR'}));
    await new Promise(resolve=>setTimeout(resolve,20));
    assert.equal(m.readAppMarketPreference(),'ES');
    assert.deepEqual(updates,['ES','ES']);
    assert.equal(storage.get('cleanma-market'),'ES');
    storage.clear();
    const e=new Event('storage');Object.defineProperty(e,'key',{value:'cleanma-market'});w.dispatchEvent(e);
    assert.equal(m.readAppMarketPreference(),'FR');
    assert.equal(updates.at(-1),'FR');
    stop();m.recordAppMarketPreference('GB');assert.equal(updates.at(-1),'FR');
  }finally{
    delete globalThis.localStorage;delete globalThis.document;delete globalThis.window;
  }
});

test('Cleaner respects language preference within Switzerland without changing its country',async()=>{
  const {cleanerLocaleForMarket}=await import('../cleaner/src/i18n.js');
  assert.equal(cleanerLocaleForMarket('CH',['en-GB','fr-CH']),'fr-CH');
  assert.equal(cleanerLocaleForMarket('CH',['it-IT']),'it-CH');
  assert.equal(cleanerLocaleForMarket('CH',['not valid','es-ES']),'de-CH');
  assert.equal(cleanerLocaleForMarket('PL',['fr-CH']),'pl-PL');
});
