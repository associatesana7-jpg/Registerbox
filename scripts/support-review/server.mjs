// Standalone, loopback-only test fixture. No external requests, keys or real accounts.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fixture} from './fixture.mjs';
import {supportHandler} from '../../supabase/functions/_shared/paid-support.ts';
const {build}=createRequire(import.meta.url)('esbuild');
const result=await build({entryPoints:['scripts/support-review/review.jsx'],bundle:true,write:false,
 outdir:'out',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"','__DEV__':'false'},
 alias:{'react-native':'react-native-web'},plugins:[{name:'fixture',setup(b){
 b.onLoad({filter:/control-center\.tsx$/},({path})=>({loader:'tsx',contents:readFileSync(path,'utf8')+'\nexport {DirectoryPanel};'}));
 b.onResolve({filter:/^(expo-|@\/hooks\/|@\/lib\/(supabase|control-center-api)|@\/components\/(admin-|application-payment-card)|@\/data\/application-categories|\.\/(business-profile-picker|app-icon|registerbox-ui)$)/},()=>({path:process.cwd()+'/scripts/support-review/mocks.jsx'}));
 }}]});
const js=result.outputFiles.find(f=>f.path.endsWith('.js')).contents;
const css=result.outputFiles.find(f=>f.path.endsWith('.css')).contents;
const {db,exec,query,uid,scalar}=await fixture();
const inbox=[];
let revision=0;
async function reset(){
 await exec(`truncate notification_runs,private.support_actions,private.support_history,private.support_cases;
 delete from private.support_preferences;
 delete from service_checkout_orders where id<>'${uid(6)}';
 update applications set status='READY_FOR_REVIEW',certificate_document_id=null;
 update private.support_settings set email_ready=true,whatsapp_number=null;
 insert into private.support_roster values('${uid(3)}','Demo coordinator',true) on conflict(staff) do update set available=true;
 update service_checkout_orders set status='authorized',paid_at=null,package_title='GST registration' where id='${uid(6)}';`);
 inbox.length=0;
 revision++;
}
async function pay(){
 await exec("update service_checkout_orders set status='paid',paid_at=coalesce(paid_at,now()) where status='authorized'");
 revision++;
}
await reset();await pay();
const worker=supportHandler({SUPPORT_CRON_SECRET:'fixture',SUPPORT_DISPATCH:'enabled',SUPABASE_URL:'https://db.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture',RESEND_API_KEY:'fixture',RESEND_FROM_EMAIL:'demo@example.test'},async (url,options)=>{
 if(url.endsWith('rpc/claim_paid_update'))return Response.json(await scalar('claim_paid_update()'));
 const body=JSON.parse(options.body);
 if(url==='https://api.resend.com/emails'){
   inbox.unshift({...body,time:new Date().toLocaleTimeString()});revision++;
   return Response.json({id:'captured-'+inbox.length});
 }
 if(url.includes('/notification_runs?')){
   const id=new URL(url).searchParams.get('id').slice(3);
   await db.query('update notification_runs set status=$1,provider_message_id=$2,sent_at=$3 where id=$4',[body.status,body.provider_message_id,body.sent_at,id]);
   return new Response(null,{status:204});
 }
 throw new Error('External calls blocked');
});
const run=()=>worker(new Request('http://localhost',{method:'POST',headers:{authorization:'Bearer fixture'}}));
async function api({op,action,target,operation}){
 if(op==='snapshot')return {revision,inbox,paid:await scalar("status='paid' from service_checkout_orders limit 1"),status:await scalar('status from applications'),rows:await query('select * from paid_support_queue(0)'),ratings:await query('select satisfaction from private.support_cases where satisfaction is not null')};
 if(op==='customer'){
   const data=(await db.query('select my_paid_support($1,$2) result',[action,target||null])).rows[0].result;
   if(action!=='read')revision++;
   return {data};
 }
 if(op==='reply'){
   if(!(await db.query('select handle_paid_support($1,$2,$3) ok',[uid(3),target,operation])).rows[0].ok)throw Error('Not allowed');
 }else if(op==='stage'&&['SUBMITTED','UNDER_REVIEW','APPROVED','NEEDS_CUSTOMER_INFO'].includes(action)){
   await db.query('update applications set status=$1',[action]);
 }else if(op==='reset')await reset();
 else if(op==='pay')await pay();
 else if(op==='roster')await exec("update private.support_roster set available=not available");
 else if(op==='order')await exec(`insert into service_checkout_orders values('${uid(8)}','${uid(1)}',null,null,'paid','live',now(),'Standalone service') on conflict do nothing`);
 else throw Error('Unknown operation');
 revision++;
 return {ok:true};
}
let chain=Promise.resolve();
const serial=fn=>{const task=chain.then(fn);chain=task.catch(()=>{});return task};
setInterval(()=>serial(run),3000);
const host='127.0.0.1:4177';
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; form-action 'none'");
 if(req.headers.host!==host){res.writeHead(403);return res.end();}
 const send=(type,body)=>{res.setHeader('content-type',type);res.end(body)};
 if(req.url==='/api'&&req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json'){
  try{let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4096)throw Error();}
    return send('application/json',JSON.stringify(await serial(()=>api(JSON.parse(raw)))));
  }catch{res.writeHead(400);return res.end('{}')}
 }
 if(req.url==='/review.js')return send('application/javascript',js);
 if(req.url==='/review.css')return send('text/css',css);
 if(['/','/admin','/application','/inbox'].includes(req.url))return send('text/html; charset=utf-8','<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>RegisterBox · Local support review</title><link rel="stylesheet" href="/review.css"><div id="root"></div><script src="/review.js"></script>');
 res.writeHead(404);res.end();
}).listen(4177,'127.0.0.1',()=>console.log('Support review at http://'+host));
