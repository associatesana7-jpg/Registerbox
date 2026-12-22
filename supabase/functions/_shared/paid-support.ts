type Env = Record<string,string | undefined>;
type Job = {id:string;channel:'email'|'whatsapp';recipient:string;ref:string;label:string;attempt:number;udyam?:boolean;coordinator?:string|null};
const reply = (status:number) => new Response(null,{status});

async function signed(raw: ArrayBuffer, signature:string, secret:string) {
  if (!secret || !/^sha256=[a-f0-9]{64}$/.test(signature)) return false;
  const key = await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const bytes = Uint8Array.from(signature.slice(7).match(/../g)!, pair=>parseInt(pair,16));
  return crypto.subtle.verify('HMAC',key,bytes,raw);
}

async function deliver(job:Job, env:Env, send:typeof fetch) {
  const email = job.channel==='email';
  const token = email ? (env.RESEND_API_KEY ?? env.Resend_api_key) : env.WA_TOKEN;
  if (!token || (email ? !env.RESEND_FROM_EMAIL :
    !env.WA_TEMPLATE || !env.WA_PHONE_ID || !env.WA_GRAPH_VERSION || !env.WA_LANGUAGE)) {
    return {status:'failed',error_code:'configuration'};
  }
  const endpoint = email ? 'https://api.resend.com/emails' :
    `https://graph.facebook.com/${env.WA_GRAPH_VERSION}/${env.WA_PHONE_ID}/messages`;
  const acknowledgement=job.udyam && job.label==='Udyam application received';
  const udyamText=acknowledgement
    ? 'We received your Udyam application for preparation review. RegisterBox assistance is free (₹0). No payment is required. This is not a government submission or approval.'
    : job.label==='Certificate linked' ? 'Your Udyam certificate is available in your Document Wallet.' : job.label;
  const body = email ? {
    from:env.RESEND_FROM_EMAIL, to:[job.recipient], subject:job.udyam
      ? (acknowledgement?'RegisterBox received your Udyam application · ':'RegisterBox · Udyam update · ')+job.ref
      : 'RegisterBox · Service update ' + job.ref,
    text:job.udyam
      ? `${udyamText}\n\nApplication reference: ${job.ref}\nSupport: ${job.coordinator || 'RegisterBox team'}\n\nSign in to track progress or request a follow-up: https://www.registerbox.in/dashboard\n\nComplete any official identity verification yourself on https://udyamregistration.gov.in/. Never share an OTP, password or Aadhaar copy by email.`
      : `Your RegisterBox order ${job.ref} has an update.\n\n${job.label}\n\nSign in to check progress, request a follow-up or manage updates at https://www.registerbox.in/dashboard\nNever share passwords or OTPs.`,
  } : {
    messaging_product:'whatsapp',to:job.recipient,type:'template',
    template:{name:env.WA_TEMPLATE,language:{code:env.WA_LANGUAGE},components:[
      {type:'body',parameters:[job.ref,job.label].map(text=>({type:'text',text}))},
    ]},
  };
  try {
    const result = await send(endpoint,{method:'POST',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(email?{'Idempotency-Key':'support/'+job.id}:{})},
      body:JSON.stringify(body)});
    if (result.status===429 && job.attempt<4) return {status:'queued',scheduled_for:new Date(Date.now()+60000*2**job.attempt).toISOString()};
    if (!result.ok) return {status:'failed',error_code:'provider_'+result.status};
    const receipt = await result.json();
    const id = email ? receipt.id : receipt.messages?.[0]?.id;
    if (id) return {status:'sent',provider_message_id:id,sent_at:new Date().toISOString()};
  } catch { /* provider may have accepted the request */ }
  return {status:'failed',error_code:'check_provider'};
}

export function supportHandler(env:Env, send:typeof fetch=fetch) {
  async function db(path:string,body:object,method='POST') {
    const key=env.SUPABASE_SERVICE_ROLE_KEY!;
    const result=await send(env.SUPABASE_URL+'/rest/v1/'+path,{method,
      headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
    if (!result.ok) throw new Error('Storage error');
    return result;
  }
  return async (req:Request) => {
    const q=new URL(req.url).searchParams;
    if(req.method==='GET') {
      if(!env.WA_VERIFY_TOKEN || q.get('hub.mode')!=='subscribe' || q.get('hub.verify_token')!==env.WA_VERIFY_TOKEN) return reply(403);
      return new Response(q.get('hub.challenge'),{headers:{'Content-Type':'text/plain'}});
    }
    if(req.method!=='POST') return reply(405);
    try {
      const ticket=req.headers.get('x-support-ticket');
      const scheduled=ticket && /^[a-f0-9-]{36}$/.test(ticket)
        ? await (await db('rpc/consume_support_ticket',{request_ticket:ticket})).json() : null;
      if(ticket && !scheduled) return reply(403);
      if(scheduled==='probe') {
        if(!env.RESEND_API_KEY && !env.Resend_api_key) return Response.json({error:'missing_key'},{status:503});
        if(!env.RESEND_FROM_EMAIL || /@resend\.dev/i.test(env.RESEND_FROM_EMAIL)) return Response.json({error:'sender_needed'},{status:503});
        const outcome=await deliver({id:'probe-'+crypto.randomUUID(),recipient:'delivered@resend.dev',
          channel:'email',ref:'test',label:'Delivery check',attempt:1},env,send);
        return Response.json({status:outcome.status,error:outcome.error_code},{status:outcome.status==='sent'?200:502});
      }
      if(scheduled==='dispatch' || (env.SUPPORT_CRON_SECRET && req.headers.get('authorization')==='Bearer '+env.SUPPORT_CRON_SECRET)) {
        if(!scheduled && env.SUPPORT_DISPATCH!=='enabled') return reply(503);
        if(scheduled && (!env.RESEND_FROM_EMAIL || !(env.RESEND_API_KEY || env.Resend_api_key))) return reply(503);
        for(let i=0;i<10;i++) {
          const job=await (await db('rpc/claim_paid_update',{})).json();
          if(!job) break;
          if(job.skip) continue;
          const outcome=await deliver(job,env,send);
          await db('notification_runs?id=eq.'+job.id+'&status=eq.processing&template_key=eq.paid_support_v1',outcome,'PATCH');
        }
        return reply(204);
      }
      const raw=await req.arrayBuffer();
      if(!env.WA_PHONE_ID || !await signed(raw,req.headers.get('x-hub-signature-256')||'',env.WA_APP_SECRET||'')) return reply(403);
      const payload=JSON.parse(new TextDecoder().decode(raw));
      for(const entry of payload.entry??[]) for(const change of entry.changes??[]) {
        if(change.value?.metadata?.phone_number_id!==env.WA_PHONE_ID) continue;
        for(const msg of change.value.messages??[]) {
          const command=msg.text?.body?.trim();
          if(command && /^(STOP|START [a-f0-9-]{36})$/i.test(command))
            await db('rpc/support_inbound',{sender:msg.from,command});
        }
      }
      return reply(200);
    } catch { return reply(500); }
  };
}
