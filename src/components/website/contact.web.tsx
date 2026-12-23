import { useSyncExternalStore } from 'react';
import { Enquiry } from './enquiry.web';
import { SiteFooter } from './footer.web';
import { Seo } from './seo.web';
import { publicServices } from './service-pages';
import { DirectoryHeader, SocialProof } from '@/components/website/directory.web';
import { contact } from './content';
import { useLocalSearchParams } from 'expo-router';
const subscribe = () => () => {};
export default function ContactPage(){
  // The static HTML has no query string. Apply the optional service once hydrated.
  const params=useLocalSearchParams<{topic?:string;service?:string}>();
  const mounted=useSyncExternalStore(subscribe,()=>true,()=>false);
  const {topic,service}=mounted?params:{};
  const subject = topic==='careers'?'Careers enquiry':topic==='partnerships'?'Partnership enquiry':topic==='media'?'Media enquiry':publicServices.find(item=>item.category===service)?.title || 'General enquiry';
  return <div className="rb-public-page"><Seo title="Contact RegisterBox | Business Support in Bengaluru" description="Contact RegisterBox in Bengaluru for business registration and compliance support. Email registerboxindia@gmail.com or WhatsApp +91 81477 77843." path="/contact"/><DirectoryHeader/><main className="rb-container"><div className="rb-contact-hero"><div className="rb-eyebrow">REAL PEOPLE. A MESSAGE AWAY.</div><h1>Let’s talk business.</h1><p>A new idea, an application question, or help with your workspace. Tell us what you have in mind.</p></div><div className="rb-contact-grid"><div className="rb-contact-details"><div><h2>Chat on WhatsApp</h2><a href={contact.whatsapp} target="_blank" rel="noopener noreferrer">{contact.phone} ↗</a></div><div><h2>Write to us</h2><a href={`mailto:${contact.email}`}>{contact.email} ↗</a></div><div><h2>Find us in Bengaluru</h2><address>{contact.address}</address><a style={{fontSize:12,display:'inline-block',marginTop:12}} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`} target="_blank" rel="noopener noreferrer">Open in Maps ↗</a></div><p className="rb-form-help">Please keep PAN, Aadhaar, passwords, OTPs and private documents out of general enquiries. Use your signed-in document wallet for application evidence.</p></div><Enquiry key={subject} title={subject} contactPage/></div></main><SocialProof/><SiteFooter/></div>;
}
