import {createRoot} from 'react-dom/client';
import {useEffect,useState} from 'react';
import Home from '../../src/components/customer-home.web';
import Progress from '../../src/components/website/application-progress.web';
import {DirectoryPanel} from '../../src/components/control-center';
import {api,store} from './mocks';
import './review.css';
const page=location.pathname;
function Review(){
 const [state,set]=useState(null);
 async function refresh(){const next=await api({op:'snapshot'});Object.assign(store,next);set(next)}
 useEffect(()=>{refresh();const timer=setInterval(refresh,1500);return ()=>clearInterval(timer)},[]);
 if(!state)return <p>Loading local orders…</p>;
 const act=async (op,action)=>{await api({op,action});await refresh()};
 const rows=state.rows.map(r=>({id:r.id,title:r.package+' · '+r.ref,subtitle:r.owner_name||'Unassigned',kind:'Support',
 status:r.requested?'Follow-up requested':r.linked?'Application linked':r.stage,
 fields:[{label:'Coordinator',value:r.owner_name||'Unassigned'},{label:'Requested',value:r.requested||'None'},{label:'Tracking',value:r.linked?'Application':'Order'},{label:'Payment',value:'Simulated'}]}));
 return <>
 <nav className="lab"><strong>RegisterBox · Local test</strong>
 {Object.entries({'/':'Customer','/admin':'Admin','/application':'Application','/inbox':'Email ('+state.inbox.length+')'}).map(([url,name])=><a key={url} aria-current={page===url?'page':undefined} href={url}>{name}</a>)}
 <small>No payments or external messages</small></nav>
 <div className="tools">
 <strong>{state.paid?'Simulated payment confirmed':'Awaiting capture'}</strong>
 {state.paid?<button onClick={()=>act('reset')}>Reset sample orders</button>:<button onClick={()=>act('pay')}>Simulate payment</button>}
 {page==='/admin'&&<>
 <button onClick={()=>act('order')}>Add standalone order</button>
 <button onClick={()=>act('roster')}>Toggle coordinator duty</button>
 {state.paid&&<select aria-label="Sample GST stage" value={state.status} onChange={e=>act('stage',e.target.value)}>
 {['READY_FOR_REVIEW','NEEDS_CUSTOMER_INFO','SUBMITTED','UNDER_REVIEW','APPROVED'].map(v=><option key={v} disabled={v==='READY_FOR_REVIEW'} value={v}>{v.replaceAll('_',' ')}</option>)}</select>}
 <span>Ratings: {state.ratings.map(r=>r.satisfaction+'/5').join(', ')||'None'}</span>
 </>}
 </div>
 {page==='/admin'?<DirectoryPanel section="support" loading={false} query="" data={{rows,count:rows.length,page:0,hasMore:false}} onRetry={refresh} onPage={refresh}/>:
 page==='/inbox'?<main className="mail"><h1>Captured emails</h1><p>Resend request preview · Local scheduler every 3 seconds · No email leaves this computer.</p>
 {state.inbox.map((m,i)=><article key={i}><small>{m.time} · To {m.to[0]}</small><h2>{m.subject}</h2><p>{m.text}</p></article>)}</main>:
 <div key={[state.paid,state.status,state.rows.length,state.rows.map(r=>r.owner_name+String(r.requested))].join(':')} onClickCapture={e=>{if(e.target.closest('a[href^="http"],a[href^="mailto"],a[href^="tel"]'))e.preventDefault()}}>
 {page==='/application'?<Progress/>:<Home/>}</div>}
 </>
}
createRoot(document.getElementById('root')).render(<Review/>);
