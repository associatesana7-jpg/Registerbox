import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { contact } from './content';
import directory from '../../../supabase/functions/_shared/directory.json';
import './discovery.css';

export function Enquiry({ title, category = 'other', contactPage=false }: { title: string; category?: string; contactPage?: boolean }) {
  const [request,setRequest] = useState(title);
  const [draft,setDraft] = useState('');
  const [startedAt] = useState(Date.now);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'saving') return;
    const fields = new FormData(event.currentTarget);
    if (fields.get('website')) return;
    const body = {
      fullName: fields.get('fullName'), email: fields.get('email'), phone: fields.get('phone'),
      website: fields.get('website'), callbackConsent: fields.has('consent'),
      startedAt, sourcePath: window.location.pathname, formVersion: 'service-enquiry-v1',
      serviceKey: category, packageName: request,
      ...(contactPage ? {message:fields.get('message')} : {}),
    };
    if(contactPage)setDraft(['Hi RegisterBox,',body.fullName,body.email,request,fields.get('message')].join('\n'));
    setStatus('saving');
    try {
      const remaining = startedAt + 4100 - Date.now();
      if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
      const { data, error } = await supabase.functions.invoke('public-lead-intake', { body });
      if(contactPage && data?.ok && !error && data.messageAccepted !== true && body.message) {
        setStatus('error');
        return;
      }
      setStatus(!error && data?.ok === true ? 'saved' : 'error');
    } catch {
      setStatus('error');
    }
  }
  return <form id="request-call" className="rb-ask" onSubmit={submit} aria-label="Request a callback">
    <div className="rb-ask-band">✓ No payment now <span>✓ You decide whether to proceed</span></div>
    {status === 'saved' ? <div role="status"><h2>We received your enquiry</h2><p>Our team has your callback request for {request}. No order has been placed.</p></div> :
    <fieldset disabled={status === 'saving'}>
      <legend>{category === 'udyam' || category === 'gst_nil' ? 'Need help getting started?' : 'Request a call and quote'}</legend>
      {contactPage ? <label>What can we help with?
        <select name="subject" value={request} onChange={e=>setRequest(e.target.value)}>
          <option>{title}</option><option>Documents or existing application</option>
          {directory.filter(item=>item.path.startsWith('/services/') && item.title!==title).map(item=><option key={item.path}>{item.title}</option>)}
        </select></label> : <small>{title}</small>}
      <label>Full name<input name="fullName" autoComplete="name" placeholder="Your name" required minLength={2} maxLength={80} pattern=".*\S.*\S.*"/></label>
      <label>Mobile number (+91)<input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" placeholder="10-digit mobile number" required/></label>
      <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required pattern=".+@.+\..+"/></label>
      {contactPage && <label>Message (optional)<textarea name="message" rows={4} maxLength={700} placeholder="Describe the question without private identifiers"/></label>}
      <input name="website" hidden tabIndex={-1} autoComplete="off"/>
      <label className="rb-ask-consent"><input type="checkbox" required name="consent"/><span>I agree to a call about this request. <a href="/privacy" target="_blank" rel="noreferrer">Privacy notice</a></span></label>
      {status === 'error' && <p role="alert">We couldn’t confirm receipt. Check your details and retry or <a href={contact.telephoneHref}>call us</a>.</p>}
      <button type="submit">{status === 'saving' ? 'Sending…' : 'Request my callback →'}</button>
    </fieldset>}
    {draft && (status==='saved'||status==='error') && <div className="rb-copy-request">
      <a href={contact.whatsapp+'?text='+encodeURIComponent(draft)} target="_blank" rel="noreferrer">Share a copy by WhatsApp ↗</a>
      <a href={'mailto:'+contact.email+'?body='+encodeURIComponent(draft)}>Send a copy by email ↗</a>
    </div>}
  </form>;
}
