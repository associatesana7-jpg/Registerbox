import { ServiceExample } from './service-illustration.web';
import './fssai-service.css';
import { Enquiry } from './enquiry.web';
import { AfterPayment, supportSummary } from './after-payment.web';
import { SiteFooter } from './footer.web';
import FssaiServicePage from './fssai-service-page.web';
import { Link, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { getServicePackage } from '@/lib/service-catalog';
import { useApp } from '@/hooks/use-app';
import { DirectoryHeader, SocialProof } from '@/components/website/directory.web';
import { BlogServiceLinks } from './blog-service-links.web';
import { contact } from './content';
import { contentReview, serviceDetails } from './service-details';
import { publicServices, publicServiceStartPath, servicePackagesForCategory } from './service-pages';
import { ServicePackages, packagePrice } from './service-packages.web';
import { serviceActionLabels, servicePresentation } from './service-presentation';
import { Seo, siteUrl } from './seo.web';
import { BranchDetails, CustomerFeedback } from './local-support.web';
import { serviceAnswerContent } from './service-answer-content';
import './service-experience.css';
import './service-answer-content.css';

export function ServiceIcon({ name }: { name: 'check' | 'file' | 'arrow' | 'phone' | 'spark' }) {
  const paths = { check: 'm5 12 4 4L19 6', file: 'M14 3H6a1 1 0 0 0-1 1v16h14V8l-5-5Zm0 0v6h5M8 13h8M8 17h5', arrow: 'M5 12h14m-6-6 6 6-6 6', phone: 'M8 3H4v4c0 7.2 5.8 13 13 13h3v-5l-5-1-2 2a12 12 0 0 1-5-5l2-2-2-6Z', spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z' };
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

function DetailList({ items }: { items: string[] }) {
  return <ul className="rb-sx-detail-list">{items.map(item => <li key={item}>{item}</li>)}</ul>;
}

function ServiceDetail({ title, children, id }: { title: string; children: ReactNode; id: string }) {
  return <section className="rb-answer-detail" id={id} aria-labelledby={`${id}-title`}><h3 id={`${id}-title`}>{title}</h3><div className="rb-answer-detail-body">{children}</div></section>;
}

const readiness = [
  { label: 'Just starting', description: 'Start with your business activity and location. We’ll help you organise the questions and documents for review.' },
  { label: 'Documents ready', description: 'Tell us what you have. We’ll discuss the checklist, agreed scope and charges before any work begins.' },
  { label: 'Not sure yet', description: 'You don’t need to know every requirement. Tell us your goal and ask the team about your options.' },
];

const localSearchContent: Record<string, { title: string; description: string }> = {
  llp: {
    title: 'LLP Registration in Bangalore | Fees & Documents | RegisterBox',
    description: 'Request a Bengaluru LLP registration quote. Check partner documents, office proof, FiLLiP filing and whether agreement costs and stamp duty are included.',
  },
  gst_registration: {
    title: 'GST Registration in Bangalore & Online Across India | RegisterBox',
    description: 'Get GST registration help in Bengaluru or online across India. Check address proof, compare the service fee with self-filing and track your application.',
  },
};

export default function ServicePage({ slug }: { slug: string }) {
  const { session } = useApp();
  const service = publicServices.find(item => item.slug === slug)!;
  const details = serviceDetails[service.category];
  const ui = servicePresentation[service.category];
  const answer = serviceAnswerContent[service.category];
  const [stage, setStage] = useState(0);
  const localSearch = localSearchContent[service.category];
  const review = localSearch ? { ...contentReview, date: '26 October 2026', isoDate: '2026-10-26' } : service.category === 'trademark' ? { ...contentReview, date: '16 October 2026', isoDate: '2026-10-16' } : contentReview;
  const path = `/services/${service.slug}`;
  const packages = servicePackagesForCategory(service.category);
  const startingPackage = packages.reduce<(typeof packages)[number] | undefined>((lowest, item) => !lowest || item.amountPaise < lowest.amountPaise ? item : lowest, undefined);
  const destination = publicServiceStartPath(service.category);
  const startHref: Href = !session && destination.startsWith('/onboarding/') ? { pathname: '/auth', params: { next: destination } } : packages.length || session ? destination as Href : { pathname: '/auth', params: { next: destination } };
  const priceActionHref: Href = packages.length > 1 ? `${path}#packages` as Href : startHref;
  const introductoryGst = getServicePackage('gst-registration-monthly');
  const freeUdyam = service.category === 'udyam';
  const registration = ['gst_registration', 'food', 'retail', 'udyam'].includes(service.category);
  const actionLabel = registration || service.category === 'gst' ? serviceActionLabels[service.category] : packages.length > 1 ? 'Choose a package' : packages.length ? 'Continue to checkout' : serviceActionLabels[service.category];
  const price = packages.length ? `${packages.length > 1 ? 'From ' : ''}${packagePrice(Math.min(...packages.map(item => item.amountPaise)))}` : ['company', 'llp'].includes(service.category) ? details.pricing?.value || 'Ask for a quote' : 'Ask for a quote';
  const isQuoted = /quotation|quote/.test(price);
  const nationwide = ['gst', 'gst_registration', 'proprietorship'].includes(service.category);
  const whatsapp = `${contact.whatsapp}?text=${encodeURIComponent(`Hi RegisterBox, I need help with ${ui.title}${nationwide ? '' : ' in Bengaluru'}. ${readiness[stage].label}. My business type and area are: `)}`;
  const searchSummary: Record<string, [string, string]> = {
    proprietorship: ['GST for Proprietorships in India | Filing Plans | RegisterBox', 'Compare online GST registration and return filing plans for proprietors across India, from the introductory month to annual assistance.'],
    gst: ['GST Return Filing Online in India | GSTR-1 & GSTR-3B | RegisterBox', 'Compare GST return filing support across India. Get a quote for monthly or quarterly filing, compare annual support or check eligibility for free nil filing.'],
    company: ['Private Limited Company Registration Cost in Bangalore | RegisterBox', 'Compare incorporation costs in Bangalore. See which director and registered office records to prepare and request a quote separate from Karnataka stamp duty.'],
    retail: ['Shop & Establishment Registration in Bangalore | RegisterBox', `Get help with Karnataka shop registration for ${price}. Prepare premises and employee details for e-Karmika. Government fees are separate.`],
    new: ['Starting a Business in Bengaluru | Registration Checklist | RegisterBox', 'Compare proprietorship, LLP and company options. Check GST, food and shop registrations for your activity and premises in Bengaluru.'],
    udyam: ['Free Udyam Registration Assistance | RegisterBox', 'Prepare your MSME details for free with RegisterBox. Complete verification yourself on the official Udyam portal. Both steps cost ₹0.'],
  };
  const summary = searchSummary[service.category];
  const serviceSchema = {
    '@type': 'Service', '@id': `${siteUrl}${path}#service`, name: service.title, description: (summary ? answer.answer : details.intro) + (packages.length && !freeUdyam ? " " + supportSummary : ""), url: `${siteUrl}${path}`,
    provider: { '@id': `${siteUrl}/#organization` }, areaServed: nationwide ? { '@type': 'Country', name: 'India' } : { '@type': 'City', name: 'Bengaluru' },
    dateModified: nationwide || (packages.length && !freeUdyam) ? '2026-12-22' : review.isoDate,
    ...(packages.length ? { offers: packages.map(item => ({
      '@type': 'Offer', '@id': `${siteUrl}${path}#package-${item.id}`, name: item.title,
      description: `${item.description} ${item.feeNote}`, price: item.amountPaise / 100,
      priceCurrency: item.currency, url: `${siteUrl}${path}#package-${item.id}`,
      seller: { '@id': `${siteUrl}/#organization` },
      priceSpecification: { '@type': 'UnitPriceSpecification', price: item.amountPaise / 100, priceCurrency: item.currency, description: `${item.billingLabel}. No GST added to the RegisterBox service fee.` },
    })) } : {}),
  };
  const breadcrumbs = { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
    { '@type': 'ListItem', position: 2, name: 'Services', item: `${siteUrl}/services` },
    { '@type': 'ListItem', position: 3, name: service.title, item: `${siteUrl}${path}` },
  ] };
  if (service.category === 'food') return <FssaiServicePage/>;
  return <div className={`rb-public-page rb-sx-page rb-answer-page rb-sx-${ui.tone}${packages.length ? ' rb-sx-priced' : ''}`}>
    <Seo title={summary?.[0] || localSearch?.title || `${ui.title} in Bengaluru | RegisterBox`} description={summary?.[1] || localSearch?.description || `${ui.title} support in Bengaluru.${packages.length ? ` Packages ${price.toLowerCase()}. No GST added to the RegisterBox service fee.` : ' See what to prepare and how RegisterBox helps.'} New Thippasandra and Marathahalli.`} path={path} schema={[serviceSchema, breadcrumbs, ...(localSearch ? [{ '@type': 'WebPage', '@id': `${siteUrl}${path}#webpage`, url: `${siteUrl}${path}`, name: localSearch.title, description: localSearch.description, dateModified: nationwide ? '2026-12-22' : review.isoDate, about: { '@id': `${siteUrl}${path}#service` }, reviewedBy: { '@id': `${siteUrl}/#organization` } }] : [])]}/>
    <DirectoryHeader/>
    <main className="rb-container rb-sx-main">
      <nav className="rb-sx-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/services">Services</Link><span>/</span><span>{ui.title}</span></nav>
      <section className="rb-sx-hero" aria-labelledby="service-title">
        <div className="rb-sx-intro">
          <div className="rb-sx-kicker"><span/> {nationwide ? 'ALL INDIA' : 'BENGALURU'} · {service.group.toUpperCase()}</div>
          <h1 id="service-title">{answer.question}</h1>
          {startingPackage && <div className="rb-sx-quick-price" aria-label="Service price and next step"><div className="rb-sx-quick-price-line"><span><small>{packages.length > 1 ? 'PACKAGES FROM' : 'REGISTERBOX SERVICE FEE'}</small><strong>{price.replace(/^From /, '')}</strong><small className="rb-sx-quick-billing">{startingPackage.billingLabel}</small></span><Link href={priceActionHref} asChild><a className="rb-button">{packages.length > 1 ? 'See packages' : registration ? 'Start application' : 'Choose package'} <ServiceIcon name="arrow"/></a></Link></div><p>{startingPackage.feeNote}</p>{!freeUdyam && <a href="#after-payment">Tracking and support after payment ↓</a>}<a href={contact.telephoneHref}>Questions? Call our team <span aria-hidden="true">↗</span></a></div>}
          <p className="rb-answer-direct">{answer.answer}</p>
          {localSearch && <p className="rb-sx-audience">Talk to our Bengaluru team{nationwide ? ' from anywhere in India' : ''}. <a href="#bengaluru-branches">See our New Thippasandra and Marathahalli branches</a>; call before visiting. Share private documents only through your secure application.</p>}
          <div className="rb-service-actions"><Link className="rb-button" href={startHref}>{actionLabel} <ServiceIcon name="arrow"/></Link><a className="rb-secondary-button" href={`tel:${contact.phone.replace(/[^+0-9]/g, '')}`}>Talk to our team</a></div>
          <p className="rb-sx-audience">{freeUdyam ? 'Free preparation and review. No payment is required. After submitting, track your application, see your coordinator once assigned and request a follow-up in your workspace. Email updates go to your verified address unless you turn them off.' : registration ? 'Complete your registration details and send them to RegisterBox. Your package and secure payment step follow submission.' : packages.length ? 'Choose your package, review your details and pay securely with Razorpay.' : session ? 'Continue directly to your selected service.' : 'One email sign-in, then straight to this service. Save and continue later.'}</p>
          {service.category === 'udyam' && <p className="rb-sx-audience">RegisterBox is an independent assistance provider. Complete registration for free on the <a href="https://udyamregistration.gov.in/">official Udyam portal</a>. You complete government identity verification and declarations yourself; never share an OTP. Existing Udyam or GST certificates are optional supporting records.</p>}
          <p className="rb-sx-audience">{ui.audience}</p>
          <ul className="rb-sx-benefits">{ui.benefits.map(item => <li key={item}><span><ServiceIcon name="check"/></span>{item}</li>)}</ul>
          <a className="rb-sx-doc-link" href="#documents">See what to prepare <span aria-hidden="true">↓</span></a>
          {service.category === 'gst' && <a className="rb-sx-doc-link" href="#filing-options">Already have a GSTIN? Check your filing options ↓</a>}
          {service.category === 'gst_registration' && <Link className="rb-sx-doc-link" href="/blog/gst-registration-documents-and-address-proof">GST address proof for owned, rented or shared premises <span aria-hidden="true">↗</span></Link>}
          {service.category === 'company' && <Link className="rb-sx-doc-link" href="/blog/company-registration-cost-bengaluru">Compare incorporation costs and digital signature fees ↗</Link>}
          {service.category === 'gst_registration' && <a className="rb-sx-doc-link" href="#gst-options">Compare self-filing, assistance and urgent requests ↓</a>}
          {service.category === 'llp' && <Link className="rb-sx-doc-link" href="/blog/llp-registration-partner-agreement">LLP registration and partner-agreement guide <span aria-hidden="true">↗</span></Link>}
        </div>
        <div className="rb-offer-stack"><aside className="rb-sx-start-card" aria-label="Your next step">
          <div className="rb-sx-card-visual"><div className="rb-sx-visual-ring"/><img src={`/images/${ui.icon}-v1-136.webp`} width="112" height="112" alt={`${ui.title} service illustration`} fetchPriority="high"/><span className="rb-sx-visual-label"><ServiceIcon name="spark"/> YOUR NEXT CHAPTER</span></div>
          <div className="rb-sx-card-body">
            <div className="rb-sx-price-label">{isQuoted ? 'LET’S UNDERSTAND YOUR REQUIREMENT' : 'REGISTERBOX ASSISTANCE FEE'}</div>
            <div className="rb-sx-price">{isQuoted ? 'A quote for your business.' : price}</div>
            {startingPackage && <div className="rb-sx-card-billing">{startingPackage.billingLabel}</div>}
            <Link className="rb-button rb-sx-primary" href={startHref}>{actionLabel} <ServiceIcon name="arrow"/></Link>
            <small>{freeUdyam ? 'Free Udyam preparation' : packages.length ? 'Secure Razorpay checkout · Clear service scope' : 'Secure workspace · Save and continue later'}</small>
            <p>{isQuoted ? 'Start your details online. Scope and fees are confirmed before paid work begins.' : startingPackage ? startingPackage.feeNote : 'Government charges, where applicable, are separate. Confirm scope before proceeding.'}</p>
            <a className="rb-sx-call" href={contact.telephoneHref}><ServiceIcon name="phone"/> Questions? Call our team ↗</a>
            <a className="rb-sx-message" href={whatsapp} target="_blank" rel="noopener noreferrer">Or chat on WhatsApp ↗</a>
          </div>
        </aside><Enquiry key={service.category} category={service.category} title={ui.title}/></div>
      </section>

      <nav className="rb-food-jump" aria-label="On this page">
        <a href="#fees">Fees</a><a href="#eligibility">Eligibility</a><a href="#request-call">Ask us</a><a href="#documents">Documents</a><a href="#application-start">Process</a>
        <a href="#our-recommendation">Our recommendation</a><a href="#official-sources">Sources</a><a href="#customer-feedback">Reviews</a>
      </nav>
      <ServicePackages category={service.category}/>
      <ServiceExample category={service.category}/>
      {!!packages.length && !freeUdyam && <AfterPayment/>}

      {service.category === 'gst' && (
        <section id="filing-options" className="rb-answer-recommendation" aria-labelledby="filing-options-title">
          <h2 id="filing-options-title">Already have a GSTIN?</h2>
          <div className="rb-answer-detail-body">
            <p><strong>Monthly or quarterly filing</strong> · Tell us your filing frequency, periods due and approximate invoice count. We’ll confirm the scope and fee before work begins. <a href={`${contact.whatsapp}?text=${encodeURIComponent('I already have a GSTIN. Please quote for GST return filing. My state, filing frequency, periods and approximate invoice count are: ')}`}>Request a filing quote</a>.</p>
            <p><strong>New registration</strong> · The <a href="#package-gst-registration-monthly">{introductoryGst && packagePrice(introductoryGst.amountPaise)} introductory offer</a> includes registration and one agreed month of filing support. It is not a recurring monthly price.</p>
            <p><strong>Full-year support</strong> · <a href="#package-gst-annual-itr">Review the annual GST and ITR plan</a> for filing and income tax help together. Proprietors can also <Link href="/services/proprietorship">compare the GST and Udyam plan</Link>.</p>
            <p><strong>Nothing to report?</strong> <Link href="/services/free-nil-gst-filing">Check eligibility for free nil filing</Link>. For overdue periods, <Link href="/tools/gst-late-fee-calculator">estimate late fees</Link> separately.</p>
            <p><strong>Preparing records?</strong> <Link href="/tools/gstr-2b-reconciler">Compare GSTR-2B with your purchase register</Link> or <Link href="/tools/hsn-sac-gst-rate-finder">look up HSN and SAC codes</Link>.</p>
          </div>
        </section>
      )}
      {service.category === 'gst_registration' && (
        <section id="gst-options" className="rb-answer-recommendation" aria-labelledby="gst-options-title">
          <h2 id="gst-options-title">Which GST route fits my business?</h2>
          <div className="rb-answer-detail-body">
            <p><strong>Online seller or proprietor?</strong> Prepare your operating address and the states you dispatch from. <Link href="/blog/gst-registration-small-ecommerce-sellers-november-2026">Review the marketplace seller guide</Link> or <Link href="/services/proprietorship">compare proprietorship support</Link>.</p>
            <p><strong>Checking turnover?</strong> Freelancers, including those in Bengaluru with clients outside Karnataka, should check annual aggregate turnover, the type of work and any compulsory registration rules before applying. <Link href="/blog/gst-registration-for-freelancers-small-business">Check freelancer and small business examples</Link>.</p>
            <p><strong>Filing yourself?</strong> You can apply directly on the <a href="https://www.gst.gov.in/">GST portal</a> without hiring a CA. Ordinary registration has no government application fee. The {price} one-time RegisterBox service includes eligibility review, preparation and query coordination. It excludes return filing.</p>
            {introductoryGst && <p><strong>Also need your first returns?</strong> Compare the <Link href={`/services/gst-returns#package-${introductoryGst.id}` as Href}>{packagePrice(introductoryGst.amountPaise)} introductory package</Link> before choosing. It covers registration assistance and GSTR-1 and GSTR-3B support for one agreed month. Later months require a separate agreement. There is no automatic renewal.</p>}
            <p><strong>Need a GSTIN urgently?</strong> Check that the lease or consent letter matches your business address and the signatory is available for verification. Paying for help cannot guarantee faster approval. <Link href="/blog/fast-gst-registration-three-hours">Read about Tatkal GST fees and timing</Link>.</p>
          </div>
        </section>
      )}
      {service.category === 'retail' && <section className="rb-answer-recommendation">
        <h2>New registration or an existing shop certificate?</h2>
        <p>For a new Bengaluru premises, check the <Link href="/blog/shop-and-establishment-registration-process">Form A checklist and application steps</Link>. The RegisterBox fee covers preparation and coordination. Confirm the government fee on e-Karmika using your employee count.</p>
        <p>Already applied? <Link href="/blog/shop-establishment-registration-karnataka">Check your application status or review renewal requirements</Link> before starting again.</p>
      </section>}
      {service.category === 'gst_registration' && <section className="rb-answer-recommendation">
        <h2>What does GST registration cost in Bangalore?</h2>
        <p>The RegisterBox preparation fee is {price}. The ordinary government application fee is ₹0. Compare <Link href="/blog/gst-registration-fees-bengaluru">what the Bengaluru quote includes</Link> or <Link href="/contact#bengaluru-branches">find our New Thippasandra and Marathahalli offices</Link>. Online support is available across India.</p>
      </section>}
      {['llp','company'].includes(service.category) && <section className="rb-answer-recommendation">
        <h2>What should my {service.category === 'llp' ? 'LLP' : 'company'} registration quote include?</h2>
        <p>Ask for separate amounts for preparation, digital signatures, MCA charges and Karnataka stamp duty. {service.category === 'llp' ? 'Check whether the quote covers drafting and filing your LLP agreement.' : 'Share your proposed capital and the number of directors who need new signatures.'} <Link href="/blog/llp-vs-private-limited-company-startup">Compare an LLP with a private limited company</Link>.</p>
      </section>}
      <section className="rb-answer-recommendation" id="our-recommendation" aria-labelledby="recommendation-title"><h2 id="recommendation-title">Our recommendation</h2><p>{answer.recommendation}</p></section>

      <div className="rb-sx-confidence"><span><ServiceIcon name="check"/> {nationwide ? 'Online across India' : 'Bengaluru team'}</span><span><ServiceIcon name="check"/> Clear scope before work</span><span><ServiceIcon name="check"/> No guaranteed approvals</span></div>

      <section className="rb-sx-journey" id="application-start" aria-labelledby="journey-title">
        <div className="rb-sx-section-heading"><div><div className="rb-sx-kicker">THREE SIMPLE STEPS</div><h2 id="journey-title">How does the RegisterBox process work?</h2></div><p>{freeUdyam ? 'Prepare your information for free.' : packages.length ? 'Clear prices, secure payment and an agreed scope.' : 'Start in your existing RegisterBox workspace.'}</p></div>
        <ol className="rb-sx-step-grid">{(registration ? [
          ['Share your business details', 'Sign in, choose your business and complete the guided registration questions.'],
          ['Review & send to RegisterBox', 'Check your answers and add the requested documents. For Udyam, existing certificates are optional. Sending creates your preparation case.'],
          freeUdyam ? ['Complete official verification', 'Use the official Udyam portal yourself. Never share an OTP. No fee is due.'] : ['Review your package & pay', 'The payment step follows submission. Pay securely with Razorpay; government filing and approval remain separate.'],
        ] : service.category === 'gst' ? [
          ['Choose your business', 'Sign in and select your business in the GST workspace.'],
          ['Prepare & review', 'Organise records and review the relevant return draft.'],
          ['Track the real status', 'A draft is not filed. Check the actual acknowledgement.'],
        ] : packages.length ? [
          ['Choose your package', 'Compare the service fee, agreed period and included support.'],
          ['Review & pay securely', 'Share your service details and complete Razorpay checkout.'],
          ['Prepare & review', 'Our team confirms documents and scope before any authorised filing. Payment does not mean a government approval.'],
        ] : [
          ['Choose your business', 'Sign in, then select or add your business profile.'],
          ['Answer simple questions', 'The existing application gathers your business details.'],
          ['Upload & save your draft', 'Add supporting documents and continue when you’re ready.'],
        ]).map(([title, text], i) => <li key={title}><span className="rb-sx-step-no">0{i + 1}</span><div><h3>{title}</h3><p>{text}</p></div>{i < 2 && <span className="rb-sx-step-arrow" aria-hidden="true">→</span>}</li>)}</ol>
      </section>

      <section className="rb-sx-documents" id="documents" aria-labelledby="documents-title">
        <div className="rb-sx-section-heading"><div><div className="rb-sx-kicker">A HEAD START, NOT HOMEWORK</div><h2 id="documents-title">Which documents should you prepare?</h2></div><span className="rb-sx-soft-tag">Exact checklist after review</span></div>
        <div className="rb-sx-document-grid">{ui.documents.map((item, i) => <div className="rb-sx-document" key={item}><span className="rb-sx-file-icon"><ServiceIcon name="file"/></span><span><small>0{i + 1}</small><h3>{item}</h3></span></div>)}</div>
        <ServiceDetail title="Full document checklist" id="full-document-checklist"><DetailList items={details.documents}/><p>Send private documents only through an agreed secure channel—not a general enquiry.</p></ServiceDetail>
      </section>

      <section className="rb-sx-readiness" aria-labelledby="readiness-title">
        <div><div className="rb-sx-kicker">START WHERE YOU ARE</div><h2 id="readiness-title">Where are you right now?</h2><div className="rb-sx-stage-options" role="group" aria-label="Your preparation stage">{readiness.map((item, i) => <button type="button" key={item.label} aria-pressed={stage === i} onClick={() => setStage(i)}>{stage === i && <ServiceIcon name="check"/>}{item.label}</button>)}</div></div>
        <div className="rb-sx-stage-answer" aria-live="polite"><span className="rb-sx-step-no"><ServiceIcon name="spark"/></span><p>{freeUdyam ? ['Share your enterprise activity and location for free guidance.', 'Check your business details against your records. Never share your OTP.', 'Check for an existing Udyam number before starting a new application.'][stage] : readiness[stage].description}</p><Link href={startHref}>Continue to {registration ? 'my application' : service.category === 'gst' ? 'my GST workspace' : packages.length ? 'packages & checkout' : 'my workspace'} <span aria-hidden="true">↗</span></Link></div>
      </section>

      <section className="rb-sx-finer-details" aria-labelledby="details-title">
        <div className="rb-sx-section-heading"><div><div className="rb-sx-kicker">PREPARE WITH THE FULL PICTURE</div><h2 id="details-title">What should you know before you start?</h2></div><p>Read the eligibility, fees, process and official sources before deciding.</p></div>
        <ServiceDetail title="Is this service right for my business?" id="eligibility"><p>{details.intro}</p><DetailList items={details.eligibility}/></ServiceDetail>
        <ServiceDetail title="What’s included in RegisterBox support?" id="registerbox-help"><DetailList items={details.registerBoxHelp}/><p>Work is limited to the scope agreed with you. A saved draft is not a filed or approved application.</p></ServiceDetail>
        <ServiceDetail title="Fees, charges & what’s separate" id="fees">{details.pricing && <p><strong>{details.pricing.label}: {details.pricing.value}.</strong> {details.pricing.note}</p>}<DetailList items={details.governmentFees}/></ServiceDetail>
        <ServiceDetail title="How long does it take?" id="timeline"><DetailList items={details.timeline}/></ServiceDetail>
        <ServiceDetail title="Full process & common delays" id="process"><ol className="rb-sx-detail-list">{details.process.map(item => <li key={item}>{item}</li>)}</ol><h4>What can slow things down?</h4><DetailList items={details.rejectionReasons}/></ServiceDetail>
        <ServiceDetail title="Local requirements & a common question" id="states"><DetailList items={details.stateNotes}/><h4>{details.question}</h4><p>{details.answer}</p></ServiceDetail>
        <ServiceDetail title="Official sources & content review" id="official-sources"><ul className="rb-source-list">{details.sources.map(source => <li key={source.href}><a href={source.href} target="_blank" rel="noopener noreferrer">{source.label} ↗</a><span>{source.note}</span></li>)}</ul><p>Source-reviewed {review.date}. {review.author}. {review.note} Requirements can change; check the authority at the time of filing.</p></ServiceDetail>
      </section>

      <section className="rb-sx-bottom" aria-labelledby="next-title"><div><div className="rb-sx-kicker">ONE CLEAR NEXT STEP</div><h2 id="next-title">Ready for your next chapter?</h2><p>{freeUdyam ? 'Send your details for free preparation assistance.' : registration ? 'Submit your business details, then review your package and secure payment.' : service.category === 'gst' ? 'Review your return in the GST workspace. Eligible nil filing has a ₹0 service fee.' : packages.length ? 'Choose your package and review everything before secure payment.' : 'Start online. Save your progress. Pick up where you left off.'}</p></div><div><Link className="rb-button" href={startHref}>{actionLabel} <ServiceIcon name="arrow"/></Link><a href={contact.callback} target="_blank" rel="noopener noreferrer">Need a hand? Request a callback ↗</a></div></section>

      <div className="rb-answer-branches"><BranchDetails/></div>
      <CustomerFeedback/>
      <BlogServiceLinks category={service.category}/>
      <section className="rb-sx-related"><h2>Looking for something else?</h2><div>{publicServices.filter(item => item.category !== service.category && item.group === service.group).slice(0, 4).map(item => <Link key={item.slug} href={`/services/${item.slug}` as Href}>{servicePresentation[item.category].title}<ServiceIcon name="arrow"/></Link>)}</div></section>
    </main>
    <SocialProof/><SiteFooter/>
    <div className="rb-sx-mobile-action"><span><small>{ui.title}</small><b>{isQuoted ? 'Scope & quote first' : price}</b></span><a className="rb-sx-mobile-call" href={contact.telephoneHref} aria-label="Call RegisterBox"><ServiceIcon name="phone"/></a><Link className="rb-button" href={priceActionHref}>{packages.length > 1 ? 'See packages' : registration ? 'Apply now' : packages.length ? 'Get started' : actionLabel} ↗</Link></div>
  </div>;
}
