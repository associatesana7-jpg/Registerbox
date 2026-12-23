import { ServiceIllustration } from '@/components/website/service-illustration.web';
import { preparation } from '@/data/service-preparation';
import { Link, useLocalSearchParams, type Href } from 'expo-router';
import guides from '@/data/service-guides.json';
import { serviceRoutes } from '@/data/service-routes';
import { DirectoryHeader, SocialProof } from '@/components/website/directory.web';
import { Enquiry } from '@/components/website/enquiry.web';
import { Seo,siteUrl } from '@/components/website/seo.web';
import { SiteFooter } from '@/components/website/footer.web';
import { PlanningTool } from '@/components/website/planning-tool.web';
import { PublicAnswers } from '@/components/website/public-answers.web';
import { publicServices } from '@/components/website/service-pages';
import '@/components/website/fssai-service.css';

export function generateStaticParams() {
  return guides.map(({slug})=>({topic:slug}));
}

const sections = [
  ['meaning','Overview'],['fees','Fees'],['compare','Eligibility & options'],['documents','Checklist'],['process','Process'],
  ['support','How we help'],['questions','FAQs'],['source','Sources'],['customer-feedback','Reviews'],
];

export default function Guide() {
  const {topic}=useLocalSearchParams<{topic:string}>();
  const guide=guides.find(g=>g.slug===topic);
  if(!guide)return <Link href="/services">Browse available services</Link>;
  const {title,answer,compare,prepare,source,group,question,response}=guide;
  const {definition,example,tip}=guide;
  const [importance,records,assistance]=preparation[group];
  const path='/services/'+topic;
  const tool=group==='Planning tools';
  const food=title.startsWith('FSSAI');
  const [icon,audience,first,second,cost,service]=serviceRoutes[group];
  const primary=publicServices.find(s=>s.slug===(food?'fssai-food-business':service));
  const illustration=topic==='one-person-company-registration' || topic==='sole-proprietor-compliance'?'solo':
    group==='Nonprofits'||/^(ngo|society|trust|section-8)/.test(topic)?'ngo':
    /^(gst-e-invoicing|icegate|dir-3|payment-gateway)/.test(topic)?'digital':food?'food':group==='Environment'?'environment':
    group==='Intellectual property'||topic==='logo-maker'||topic==='business-name-generator'?'rights':
    group==='International setup'||/export|rcmc|icegate|safta|apeda|texprocil|ad-code/.test(topic)?'trade':
    group==='Agreements and property'||group==='Company changes'?'agreements':
    group==='Product standards'||group==='Licences'?'standards':
    ['Business formation','Nonprofits','Advisory','Food and local trade'].includes(group)?'formation':'accounts';
  const subject=title.replace(/^[A-Z][a-z]/,match=>match.toLowerCase());
  const heading=tool?'How do I use the '+subject+'?':title.startsWith('Close ')?'How do I close a private limited company?':
    title.startsWith('Add ')||title.startsWith('Convert ')||title.startsWith('Increase ')?'How do I '+subject+'?':
    'What do I need for '+subject+'?';
  const related=guides.filter(g=>g.group===group && g.slug!==topic).slice(0,4);
  const help=food?'We can review your Bengaluru food activity and premises. Central and State licences need separate quotes.':
    'Tell us what you want to do. We’ll check availability for your location, the records needed and whether the work requires a specialist.';
  const faq=[
    {question:'What does this involve?',answer:definition},
    {question,answer:response},
    {question:'What should I include in my first enquiry?',answer:'Tell us your location, what you need to achieve and whether you have an existing record. Mention any deadline for '+subject+' so we can check availability before you make plans.'},
    {question:'How long should I allow?',answer:tool?'The preview updates as you enter values. Any official verification is separate.':
      'Share any deadline and the status of your records. Ask for a preparation estimate separately from any external review or approval time.'},
    {question:'Does a callback start an application?',answer:'No. The form sends your request to RegisterBox. You decide whether to proceed after reviewing the scope.'},
  ];
  const steps=[
    ['Define the request',first],['Check the route',second],
    ['Confirm the work',cost],['Review the outcome','Agree what you should receive and when. Save the final document or reference and note any follow-up date.'],
  ];
  const image='/images/service-guides/'+topic+'.svg';
  const description=title+' checklist covering '+prepare.join(', ')+'.';
  return <div className="rb-public-page rb-food-page rb-guide">
    <Seo title={title+' | Options & checklist | RegisterBox'} description={answer} image={'/images/service-editorial/'+illustration+'.webp'} imageAlt={title+' illustration'} imageWidth={1000} imageHeight={667} path={path} schema={[
      {'@type':'WebPage',name:title,url:siteUrl+path,citation:source,image:siteUrl+image},
      {'@type':'BreadcrumbList',itemListElement:['Home','Services',title].map((name,i)=>({'@type':'ListItem',position:i+1,name,item:siteUrl+['/','/services',path][i]}))},
      {'@type':'FAQPage',mainEntity:faq.map(({question:name,answer:text})=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
    ]}/>
    <DirectoryHeader/>
    <main className="rb-container rb-food-main">
      <nav className="rb-food-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/services">Services</Link> / {group}</nav>
      <section className="rb-food-hero">
        <div><p className="rb-food-kicker">{group.toUpperCase()}{food?' · BENGALURU ONLY':group==='GST'?' · INDIA':''}</p>
          <h1>{heading}</h1><p className="rb-guide-lead">{answer}</p>
          {tool ? <PlanningTool key={topic} slug={topic}/> : <div className="rb-guide-summary">
            <img src={'/images/'+icon+'-v1-136.webp'} width="90" height="90" alt=""/>
            <div><strong>How can RegisterBox help?</strong><p>{help}</p></div>
          </div>}
          <div className="rb-food-actions"><a href="#request-call" className="rb-secondary-button">Request a call ↗</a><a href="#documents">See checklist ↓</a></div>
        </div>
        <Enquiry key={topic} title={title} category={food?'food':'other'}/>
      </section>
      <nav className="rb-food-jump" aria-label="On this page">{sections.map(([id,label])=><a key={id} href={'#'+id}>{label}</a>)}</nav>
      <section className="rb-case" id="meaning">
        <div><p className="rb-food-kicker">{title.toUpperCase()}</p>
          <h2>What does this involve?</h2><p>{definition}</p>
          <h3>Why does it matter?</h3><p>{importance}</p></div>
        <ServiceIllustration image={illustration} caption={tip}/>
      </section>
      <section className="rb-answer-detail" id="fees">
        <p className="rb-food-kicker">BEFORE YOU PROCEED</p><h2>{tool?'What does it cost to use this tool?':'How should I budget for '+subject+'?'}</h2>
        <p>{tool?'Use the tool without payment.':'Request a quote for your case. There is no payment to enquire.'} {cost}</p>
        {primary && <Link href={('/services/'+primary.slug) as Href}>Related service · {primary.title} →</Link>}
      </section>
      <section className="rb-answer-detail" id="compare">
        <p className="rb-food-kicker">CHOOSE THE RIGHT ROUTE</p><h2>Who is this for?</h2>
        <p>{audience}. Compare the situations below before deciding which route to check.</p>
        <div className="rb-food-two-cards">{compare.map((option,i)=>{
          const [label,action]=option.split(': ');
          return <article key={label}><span className="rb-food-label">0{i+1}</span><h3>{label}</h3><p>{action[0].toUpperCase()+action.slice(1)}.</p></article>;
        })}</div>
      </section>
      <section className="rb-answer-detail">
        <p className="rb-food-kicker">A PRACTICAL EXAMPLE</p>
        <h2>How does this work in practice?</h2>
        <div className="rb-reading"><p>{example}</p><a href="#request-call">Ask RegisterBox about a similar case →</a></div>
      </section>
      <section className="rb-answer-detail rb-guide-docs" id="documents">
        <div><p className="rb-food-kicker">YOUR STARTING CHECKLIST</p><h2>What should I prepare?</h2>
          <ol>{prepare.map(item=><li key={item}>{item}</li>)}</ol>
          <p>Keep these ready for discussion. The final checklist depends on your case. Never enter an OTP or private document number in the callback form.</p></div>
        <img src={image} alt={description} width="600" height="308" loading="lazy"/>
      </section>
      <section className="rb-answer-detail rb-columns">
        <div className="rb-reading"><h3>How should I organise the information?</h3><p>{records}</p></div>
        <div className="rb-reading"><h3>What if my records disagree?</h3>
          <p>Compare the latest version of each record with the original. Who provided it, when did it take effect and what changed? Review the three items together, especially if different people supplied the information.</p>
          <p>When asking for a review, explain which detail is uncertain. Avoid signing a declaration with an estimated figure or an unverified date.</p>
        </div>
      </section>
      <section className="rb-answer-detail" id="process">
        <p className="rb-food-kicker">STEP BY STEP</p><h2>How do I get started?</h2>
        <ol className="rb-food-process">{steps.map(([label,text],i)=><li key={label}><span>0{i+1}</span><div><h3>{label}</h3><p>{text}</p></div></li>)}</ol>
      </section>
      <section className="rb-answer-detail" id="support">
        <p className="rb-food-kicker">WORKING WITH REGISTERBOX</p><h2>How can RegisterBox help me?</h2>
        <div className="rb-columns">
          <div className="rb-reading"><p>{assistance}</p><a href="#request-call">Discuss {subject} with us ↑</a></div>
          <div className="rb-reading"><h3>What should I ask before paying?</h3><ul>
            <li>Which checks can I complete myself, and which parts will your team handle?</li>
            <li>What will I receive, and how will I know that each agreed step is complete?</li>
            <li>If the scope changes, who will explain the extra work and get my approval?</li>
          </ul></div>
        </div>
      </section>
      <section className="rb-answer-detail rb-food-note">
        <strong>Our recommendation</strong><h2>{question}</h2><p>{response}</p>
      </section>
      <section className="rb-answer-detail" id="questions">
        <p className="rb-food-kicker">QUESTIONS, ANSWERED</p><h2>What should I know before I proceed?</h2>
        <PublicAnswers answers={faq.slice(2)} idPrefix="guide-answer"/>
      </section>
      <section className="rb-answer-detail">
        <h2>What happens after the review?</h2>
        <div className="rb-reading"><p>{tool?'Keep your inputs with the result and check the assumptions again whenever the underlying information changes. A saved estimate or design does not create an official record.':'Keep the agreed scope alongside the final record. For a filing, save the submission reference, check the status with the issuing authority and retain any request for clarification. An acknowledgement records receipt. Look for the final decision separately.'}</p>
        <p>If someone else will rely on the result, confirm what evidence they need, who will send it and whether they need an updated copy when your circumstances change.</p></div>
      </section>
      <section className="rb-answer-detail" id="source"><h2>Where can I check the current rules?</h2>
        <a href={source} target="_blank" rel="noreferrer">{title} reference · {new URL(source).hostname} ↗</a>
        {group==='Business formation' && <p><a href="https://www.mca.gov.in/content/mca/global/en/help-faq/faqs/company-services/incorporation.html" target="_blank" rel="noreferrer">MCA · Company incorporation and SPICe+ questions ↗</a></p>}
        {food && <p><a href="https://foscos.fssai.gov.in/" target="_blank" rel="noreferrer">FoSCoS · Application and status portal ↗</a></p>}
        {group==='GST' && <p><a href="https://www.gst.gov.in/" target="_blank" rel="noreferrer">GST portal · Registrations, notices and returns ↗</a></p>}
        <p>{tool?'Use this reference to check the underlying rules or registry. The tool is an independent RegisterBox worksheet.':'Start with the relevant authority or standards body. Check the latest form, notice or guidance for the activity. If a third party asks you for a certificate, confirm which document and period they will accept before applying.'}</p>
        <p>Verify the current requirements for your location and reporting period. Seek qualified advice before making legal or tax decisions.</p>
      </section>
      <section className="rb-answer-detail"><h2>What else can I explore?</h2>
        <ul>{related.map(item=><li key={item.slug}><Link href={('/services/'+item.slug) as Href}>{item.title} →</Link></li>)}</ul>
        <a href="#request-call" className="rb-button">Request a callback ↑</a>
      </section>
    </main>
    <SocialProof/><SiteFooter/>
  </div>;
}
