import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {supportHandler} from '../supabase/functions/_shared/paid-support.ts';

const env={SUPABASE_URL:'https://db.test',SUPABASE_SERVICE_ROLE_KEY:'fixture',SUPPORT_CRON_SECRET:'cron',
  SUPPORT_DISPATCH:'enabled',RESEND_API_KEY:'email',RESEND_FROM_EMAIL:'sender@example.test',
  WA_TOKEN:'wa',WA_TEMPLATE:'support',WA_LANGUAGE:'en',WA_PHONE_ID:'123',WA_GRAPH_VERSION:'vTEST',WA_APP_SECRET:'fixture'};
const cron=()=>new Request('https://worker.test',{method:'POST',headers:{authorization:'Bearer cron'}});
function mock(jobs=[],status=200) {
  const calls=[];
  const handler=supportHandler(env,async(url,options)=>{
    calls.push({url,...options,body:JSON.parse(options.body)});
    if(url.endsWith('claim_paid_update'))return Response.json(jobs.shift()||null);
    if(url.startsWith(env.SUPABASE_URL))return new Response(null,{status:204});
    if(status===0) throw new Error('timeout');
    return Response.json({id:'email-receipt',messages:[{id:'wa-receipt'}]},{status});
  });
  return {handler,calls};
}
const job={id:'fixture',recipient:'buyer@example.test',channel:'email',attempt:1,ref:'abc12345',label:'Payment confirmed'};
test('dispatch is gated and never accepts anonymous POSTs',async()=>{
  const {handler,calls}=mock();
  assert.equal((await handler(new Request('https://worker.test',{method:'POST'}))).status,403);
  assert.equal((await supportHandler({...env,SUPPORT_DISPATCH:''})(cron())).status,503);
  assert.equal(calls.length,0);
});
test('approved WhatsApp template and transactional email use only the claimed destinations',async()=>{
  const {handler,calls}=mock([job,{...job,channel:'whatsapp',recipient:'919999999999'}]);
  assert.equal((await handler(cron())).status,204);
  assert.deepEqual(calls[1].body.to,[job.recipient]);
  assert.equal(calls[1].headers['Idempotency-Key'],'support/fixture');
  assert.match(calls[1].body.text,/registerbox.in\/dashboard/);
  assert.equal(calls[2].body.provider_message_id,'email-receipt');
  assert.equal(calls[4].body.to,'919999999999');
  assert.deepEqual(calls[4].body.template.components[0].parameters.map(x=>x.text),[job.ref,job.label]);
  assert.equal(calls[5].body.provider_message_id,'wa-receipt');
});
test('retry rate limits only within bounds and hold uncertain outcomes',async()=>{
  for(const [status,attempt,outcome] of [[429,1,'queued'],[429,4,'failed'],[0,1,'failed'],[400,1,'failed']]){
    const {handler,calls}=mock([{...job,attempt}],status);
    await handler(cron());
    assert.equal(calls[2].body.status,outcome);
    assert.ok(!JSON.stringify(calls[2].body).includes(job.recipient));
  }
});
test('reject altered webhook signatures and ignore other business numbers',async()=>{
  const {handler,calls}=mock();
  for(const [id,sign] of [['123',false],['456',true],['123',true]]){
    const body=JSON.stringify({entry:[{changes:[{value:{metadata:{phone_number_id:id},messages:[{from:'919999999999',text:{body:'STOP'}}]}}]}]});
    const signature=createHmac('sha256',sign?env.WA_APP_SECRET:'wrong').update(body).digest('hex');
    const result=await handler(new Request('https://worker.test',{method:'POST',body,headers:{'x-hub-signature-256':'sha256='+signature}}));
    assert.equal(result.status,sign?200:403);
  }
  assert.equal(calls.length,1);
  assert.deepEqual(calls[0].body,{sender:'919999999999',command:'STOP'});
});

test('scheduled dispatch needs a single-use database ticket and the probe is limited to the Resend test mailbox',async()=>{
  let purpose='probe';
  const recipients=[];
  const handler=supportHandler({...env,SUPPORT_CRON_SECRET:undefined},async(url,options)=>{
    if(url.endsWith('consume_support_ticket')){
      const result=purpose;
      purpose=null;
      return Response.json(result);
    }
    if(url.endsWith('claim_paid_update'))return Response.json(null);
    assert.equal(url,'https://api.resend.com/emails');
    recipients.push(JSON.parse(options.body).to);
    return Response.json({id:'accepted'});
  });
  const call=()=>handler(new Request('https://worker.test',{method:'POST',headers:{'x-support-ticket':'00000000-0000-0000-0000-000000000001'}}));
  assert.equal((await call()).status,200);
  assert.equal((await call()).status,403);
  purpose='dispatch';
  assert.equal((await call()).status,204);
  assert.deepEqual(recipients,[['delivered@resend.dev']]);
});
test('free Udyam email distinguishes review from filing and certificate delivery',async()=>{
 const {handler,calls}=mock(['Udyam application received','Certificate linked'].map((label,i)=>({...job,id:'free-'+i,udyam:true,coordinator:'RegisterBox coordinator',label})));
 await handler(cron());
 const emails=calls.filter(c=>c.url.includes('api.resend.com')).map(c=>c.body);
 assert.match(emails[0].subject,/received your Udyam application/);
 assert.match(emails[0].text,/₹0/);
 assert.match(emails[0].text,/not a government submission/);
 assert.match(emails[0].text,/RegisterBox coordinator/);
 assert.match(emails[1].text,/Document Wallet/);
 for(const message of emails)assert.doesNotMatch(message.text,/Your RegisterBox order|Payment confirmed/);
});
