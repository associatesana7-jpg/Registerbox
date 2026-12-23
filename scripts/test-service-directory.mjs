import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import directory from '../supabase/functions/_shared/directory.json' with {type:'json'};
import { createFinder } from '../supabase/functions/_shared/match-services.ts';
import { websiteLeads } from '../supabase/functions/control-center/website-leads.ts';

test('Each service and tool resolves directly with common intent modifiers',()=>{
  const find = createFinder(directory);
  const cases=new Map();
  for(const item of directory){
    const prefixes=item.group==='Free tools'||item.group==='Planning tools' ?
      ['','how to use ','free online ','find '] : item.path.startsWith('/services/') ?
      ['','fees for ','help with ','documents required for ','online ','how do i apply for '] : [''];
    for(const prefix of prefixes) cases.set(prefix+item.title,item.path);
  }
  for(const [phrase,slug] of Object.entries({
    'msme registration':'udyam-registration','udhyam':'udyam-registration','gst registration for freelancer':'gst-registration',
    'gstr-3b':'gst-returns','tatkal gst registration':'gst-registration','food license bengaluru':'fssai-food-business',
    'gst registration fees':'gst-registration','dsc':'digital-signature','opc':'one-person-company-registration',
  }))cases.set(phrase,'/services/'+slug);
  assert(cases.size>=1000);
  for(const [query,path] of cases)assert.equal(find(query)[0]?.path,path,query);
  console.log(cases.size+' distinct queries');
});

test('Callback reaches authorised staff with subject, source, and contact information',async()=>{
  const rows=[];
  const db={from(table){
    const match={};
    return {
      select(){return this},gte(){return this},order(){return this},limit(){return this},
      eq(k,v){match[k]=v;return this},is(k,v){return this.eq(k,v)},
      maybeSingle(){return {data:rows.find(row=>Object.entries(match).every(([k,v])=>row[k]===v))}},
      insert(row){if(table==='website_callback_leads')rows.push(row);return {}},
      get data(){return rows},
    };
  }};
  const source=readFileSync('supabase/functions/public-lead-intake/index.ts','utf8').replace(/^import .*;$/gm,'');
  let handler;
  Function('Deno','createClient','corsHeaders',stripTypeScriptTypes(source))({serve:fn=>handler=fn,env:{get:()=>''}},()=>db,{});
  const payload={startedAt:Date.now()-5000,serviceKey:'other',packageName:'OPC',message:'Which records?',formVersion:'service-enquiry-v1',sourcePath:'/services/one-person-company-registration',fullName:'Test Customer',phone:'9000000000',email:'USER@example.com',callbackConsent:true};
  const submit=patch=>handler(new Request('http://localhost:4199',{method:'POST',headers:{Origin:'http://localhost:4199'},body:JSON.stringify({...payload,...patch})}));
  assert.equal((await submit({callbackConsent:false})).status,400);
  assert.equal((await submit({email:''})).status,400);
  assert.equal((await submit({startedAt:Date.now()})).status,400);
  assert.equal((await submit({})).status,200);
  assert.equal((await (await submit({})).json()).duplicate,true);
  assert.equal(rows.length,1);
  const list=permissions=>websiteLeads(db,{permissions:new Set(permissions)},{action:'lead_list'},(body,status)=>status||body);
  assert.equal(await list([]),403);
  const [lead]=(await list(['customer.read'])).leads;
  assert.equal(lead.email,'user@example.com');
  for(const key of ['phone','sourcePath','packageName','message','fullName'])assert.equal(lead[key],payload[key]);
});

test('Every guide has its own explanation, example, comparison and crawlable images',async()=>{
  const guides=JSON.parse(readFileSync('src/data/service-guides.json','utf8'));
  const sitemap=readFileSync('public/sitemap.xml','utf8');
  for(const key of ['slug','definition','question','example','tip']){
    assert.equal(new Set(guides.map(g=>g[key])).size,guides.length,key);
  }
  for(const guide of guides){
    const path='/services/'+guide.slug;
    assert.equal(directory.filter(entry=>entry.path===path).length,1,path);
    assert(guide.source.startsWith('https://'));
    assert.equal(guide.compare.length,2);
    assert.equal(guide.prepare.length,3);
    const image='/images/service-guides/'+guide.slug+'.svg';
    assert(sitemap.includes(path+'</loc>') && sitemap.includes(image+'</image:loc>'),path);
    assert(readFileSync('public'+image,'utf8').includes('<title>'));
  }
});
