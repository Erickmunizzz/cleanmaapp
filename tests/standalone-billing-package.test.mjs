import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const base = new URL('../.vercel/output/', import.meta.url);
async function functions(directory) {
  const result=[];
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    if (!entry.isDirectory()) continue;
    const child=new URL(encodeURIComponent(entry.name)+'/',directory);
    if (entry.name.endsWith('.func')) result.push(fileURLToPath(child));
    else result.push(...await functions(child));
  }
  return result;
}

test('prebuilt Vercel deployment stays within Hobby functions and shares the billing entry', async () => {
  const config = JSON.parse(await readFile(new URL('config.json',base),'utf8'));
  const entries = await functions(new URL('functions/',base));
  assert.ok(entries.length <= 12, 'Vercel Hobby cannot deploy more than twelve functions');
  assert.ok(entries.some(x=>dirname(x.replace(/\/$/,'' )).endsWith('/api')&&x.endsWith('/standalone-billing.func/')));
  assert.equal(entries.some(x=>x.endsWith('/standalone-trial.func/')),false);
  assert.ok(config.routes.some(x=>x.src==='^/api/standalone-billing$'));
  assert.equal(config.routes.some(x=>x.src==='^/api/standalone-trial$'),false);
  const output=new URL('functions/api/standalone-billing.func/',base);
  assert.ok((await stat(new URL('standalone-trial.mjs',output))).isFile());
  assert.equal(typeof (await import(new URL('index.js',output))).default,'function');
  console.log('Vercel functions:',entries.length);
});
