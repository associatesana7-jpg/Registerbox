import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { palette } from '@/constants/design';
import { useApp } from '@/hooks/use-app';
import { supabase } from '@/lib/supabase';
import { contact } from './website/content';

type SupportCase = {
  id:string; title:string; mode:string; ref:string; owner:string|null; pending:string|null; responded?:string|null; rating?:number|null;
  app:string|null; status:string|null; stage:string;
  history:{id:number; label:string; recorded_at:string}[];
};
type Snapshot = {
  cases:SupportCase[]; emailReady:boolean; email:boolean; waReady:boolean; phone:string|null; connect:string|null;
};

function Action({title,run,disabled=false}:{title:string;run:()=>void;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={run}
    style={{minHeight:44,minWidth:44,justifyContent:'center',opacity:disabled?0.5:1}}>
    <Text style={{color:palette.blue,fontWeight:'600',fontSize:14}}>{title}</Text>
  </Pressable>;
}
const detail = {color:palette.navy2,fontSize:14,lineHeight:21};
const heading = {color:palette.navy,fontSize:18,fontWeight:'600' as const};
const actions = {flexDirection:'row' as const,flexWrap:'wrap' as const,columnGap:18};

export function PaidSupport(props:{application?:string;order?:string;preferencesOnly?:boolean}) {
  const user=useApp().session?.user.id;
  return user ? <SupportPanel key={[user,props.order,props.application,props.preferencesOnly].join(':')} {...props}/> : null;
}

function SupportPanel({application,order,preferencesOnly}:{application?:string;order?:string;preferencesOnly?:boolean}) {
  const [data,setData]=useState<Snapshot>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [expanded,setExpanded]=useState('');
  const sequence=useRef(0);
  async function update(action='read',target?:string) {
    const call=++sequence.current;
    setBusy(true);
    setError('');
    try {
      const result=await supabase.rpc('my_paid_support',{action,target});
      if(call!==sequence.current) return;
      if(result.error || !result.data) throw new Error();
      setData(result.data as unknown as Snapshot);
    } catch {
      if(call===sequence.current) setError('Couldn’t refresh support. Try again or contact the team.');
    } finally { if(call===sequence.current) setBusy(false); }
  }
  useEffect(()=>{
    let active=true;
    void Promise.resolve().then(()=>{if(active) void update();});
    return ()=>{active=false;};
  },[]);
  const cases=data?.cases.filter(c=>(!application||c.app===application)&&(!order||c.id===order))??[];
  if(!error && !preferencesOnly && !cases.length && !order && (application || !data?.phone && !data?.connect && !data?.waReady && !data?.emailReady)) return null;
  if(!error && preferencesOnly && !data?.emailReady && !data?.waReady && !data?.phone) return null;
  const open=(url:string)=>void Linking.openURL(url).catch(()=>setError('Couldn’t open the link. Try again or use email.'));
  return <View style={{backgroundColor:palette.white,borderWidth:1,borderColor:palette.line,borderRadius:20,padding:19,gap:10,marginVertical:12}}>
    <View style={{...actions,alignItems:'center',justifyContent:'space-between'}}>
      <Text style={heading}>{preferencesOnly?'Service notifications':'Application and order support'}</Text>
      <Action title={busy?'Updating…':'Refresh'} disabled={busy} run={()=>update()}/>
    </View>
    {error ? <Text accessibilityRole="alert" style={detail}>{error}</Text> : null}
    {order&&!cases.length&&!busy&&!error?<Text style={detail}>Refresh to check for your order. Your receipt stays available.</Text>:null}
    {!preferencesOnly&&cases.map(c=>{
      const message=encodeURIComponent('Please connect me with the team handling RegisterBox case '+c.ref+'.');
      return <View key={c.id} style={{backgroundColor:palette.sky,padding:15,borderRadius:14,gap:6}}>
        <Text style={{...detail,color:palette.blue,fontWeight:'600'}}>{c.mode==='test'?'TEST · ':''}{c.title} · {c.ref}</Text>
        <Text style={heading}>{c.status?'Application · '+c.status.toLowerCase().replaceAll('_',' '):c.stage}</Text>
        <Text style={detail}>{c.owner?'Your coordinator · '+c.owner:'RegisterBox team · No individual coordinator assigned yet.'}</Text>
        {c.pending?<Text style={detail}>Follow-up requested. Refresh here to check for a reply.</Text>:null}
        <View style={actions}>
          {!c.pending&&<Action title="Request a follow-up" disabled={busy} run={()=>update('follow',c.id)}/>}
          {c.app&&!application&&<Action title="Track application" run={()=>router.push({pathname:'/application-details',params:{id:c.app!}})}/>}
          <Action title="WhatsApp team ↗" run={()=>open(contact.whatsapp+'?text='+message)}/>
          <Action title="Email team ↗" run={()=>open('mailto:'+contact.email+'?subject='+message)}/>
        </View>
        {c.history.slice(0,expanded===c.id?10:1).map(h=><Text key={h.id} style={detail}>
          {new Date(h.recorded_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})} · {h.label}
        </Text>)}
        {c.responded&&!c.pending?<View style={{gap:4}}>
          <Text style={detail}>How satisfied are you with our support? (Optional)</Text>
          <View style={actions}>{[1,2,3,4,5].map(score=><Action key={score} title={String(score)+(c.rating===score?' ✓':'')} disabled={busy} run={()=>update('rate_'+score,c.id)}/>)}</View>
          <Text accessibilityLiveRegion="polite" style={detail}>{c.rating?'Thank you. Your rating is '+c.rating+'/5.':'1 = very dissatisfied · 5 = very satisfied'}</Text>
        </View>:null}
        {c.history.length>1&&<Action title={expanded===c.id?'Show latest only':'See recent updates'} run={()=>setExpanded(expanded===c.id?'':c.id)}/>}
      </View>;
    })}
    {data&&(data.emailReady||data.waReady||data.phone)?<>
      <Text style={detail}>Automatic updates apply to future activity on your paid orders and free Udyam applications. Email uses your verified account address.</Text>
      {data.emailReady&&<Action disabled={busy} title={data.email?'Email updates on · Turn off':'Turn on updates to verified email'} run={()=>update(data.email?'email_off':'email_on')}/>}
      {data.phone?<Action disabled={busy} title={'Stop WhatsApp updates to •••• '+data.phone} run={()=>update('disconnect')}/>:
        data.waReady?<View>
          <Text style={detail}>To receive service updates from RegisterBox, send the prepared START message from your own WhatsApp within 10 minutes. Refresh here to confirm. If no number appears, check the message or contact support. Reply STOP anytime.</Text>
          {data.connect?<Action title="Send START in WhatsApp ↗" run={()=>open(data.connect!)}/>:null}
          <Action disabled={busy} title={data.connect?'Get a new link':'Set up WhatsApp updates'} run={()=>update('connect')}/>
        </View>:null}
    </>:null}
    {error?<Action title="Contact support ↗" run={()=>open(contact.whatsapp)}/>:null}
  </View>;
}
