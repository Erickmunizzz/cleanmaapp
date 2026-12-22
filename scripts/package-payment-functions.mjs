import fs from 'node:fs/promises';
const base='.vercel/output';
const config=JSON.parse(await fs.readFile(base+'/config.json','utf8'));
const core=await fs.readFile('server/payments.mjs','utf8');
const standaloneCore=await fs.readFile('server/standalone-billing.mjs','utf8');
const standaloneTrial=await fs.readFile('server/standalone-trial.mjs','utf8');
const professionalServices=await fs.readFile('server/professional-services.mjs','utf8');
const invoicePayments=await fs.readFile('server/portal-invoice-payments.mjs','utf8');
const publicServices=await fs.readFile('server/public-professional-services.mjs','utf8');
const routes = ['market-context', 'payments', 'employee-invite', 'cleaner-activate', 'payment-oauth', 'xero/callback', 'stripe/connect/callback', 'stripe-webhook','standalone-billing','standalone-stripe-webhook'];
for(const name of routes){
 const dir=base+'/functions/api/'+name+'.func';await fs.mkdir(dir,{recursive:true});
 const entry=(await fs.readFile('api/'+(name === 'xero/callback' ? 'payment-oauth' : name)+'.js','utf8')).replace(/(?:\.\.\/)+server\/(payments|standalone-billing|standalone-trial|professional-services|portal-invoice-payments|public-professional-services)\.mjs/g,'./$1.mjs');
 await fs.writeFile(dir+'/index.js',entry);await fs.writeFile(dir+'/payments.mjs',core);
 if(name==='standalone-billing'||name==='standalone-stripe-webhook')await fs.writeFile(dir+'/standalone-billing.mjs',standaloneCore);
 if(name==='standalone-billing'||name==='standalone-stripe-webhook')await fs.writeFile(dir+'/professional-services.mjs',professionalServices);
 if(name==='standalone-billing'||name==='standalone-stripe-webhook')await fs.writeFile(dir+'/portal-invoice-payments.mjs',invoicePayments);
 if(name==='standalone-billing'||name==='standalone-stripe-webhook')await fs.writeFile(dir+'/public-professional-services.mjs',publicServices);
 if(name==='standalone-billing')await fs.writeFile(dir+'/standalone-trial.mjs',standaloneTrial);
 await fs.writeFile(dir+'/package.json',JSON.stringify({type:'module'}));
 await fs.writeFile(dir+'/.vc-config.json',JSON.stringify({runtime:'nodejs24.x',handler:'index.js',launcherType:'Nodejs',shouldAddHelpers:false}));
}
config.routes.unshift(...routes.map(n=>({src:'^/api/'+n+'$',dest:'/api/'+n})));
await fs.writeFile(base+'/config.json',JSON.stringify(config,null,2));
console.log('Packaged authenticated payment APIs and raw-body webhook for Vercel.');
