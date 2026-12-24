import { Link, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { blogArticleDate, blogArticleModifiedDate, blogImage, blogReadMinutes, type BlogArticle } from '@/data/blog';
import { blogAlternates, blogLocale, blogPath, blogUi, localizedArticle, type BlogLocale } from '@/data/blog/localized';
import { BlogActions } from './blog-actions.web';
import { getServicePackage } from '@/lib/service-catalog';
import { blogPackagePrice } from './blog-offers.ts';
import { BlogOffers } from './blog-offers.web';
import { BlogPricingLead, BlogPricingDock } from './blog-pricing-lead.web';
import { BlogVideoPlayer } from './blog-video.web';
import { blogVideos } from '@/data/blog-video';
import { BlogCard, BlogFooter, BlogHeader, blogCategoryLabel } from './blog-chrome.web';
import { Seo, siteUrl } from './seo.web';
import { publicServices } from './service-pages';
import './blog.css';
import './blog-answer-first.css';
import './blog-watch.css';

const udyamActions: Record<string, string[]> = {
  en: ['Official MSME portal', 'Print or save PDF', 'Verify registration', 'Recover number', 'Register for free'],
  hi: ['आधिकारिक MSME पोर्टल', 'प्रिंट या PDF सेव करें', 'पंजीकरण जाँचें', 'नंबर खोजें', 'मुफ्त पंजीकरण'],
  kn: ['ಅಧಿಕೃತ MSME ಪೋರ್ಟಲ್', 'ಮುದ್ರಿಸಿ ಅಥವಾ PDF ಉಳಿಸಿ', 'ನೋಂದಣಿ ಪರಿಶೀಲಿಸಿ', 'ಸಂಖ್ಯೆ ಹುಡುಕಿ', 'ಉಚಿತ ನೋಂದಣಿ'],
  ta: ['அதிகாரப்பூர்வ MSME தளம்', 'அச்சிட அல்லது PDF சேமிக்க', 'பதிவைச் சரிபார்க்க', 'எண்ணை மீட்க', 'இலவசப் பதிவு'],
};
const udyamPages = ['Udyam_Login.aspx', 'Udyam_Verify.aspx', 'ForgotRegNo.aspx', ''];

export default function BlogArticlePage({ slug, locale = 'en' }: { slug: string; locale?: BlogLocale }) {
  const article = localizedArticle(slug, locale);
  const language = blogLocale(locale);
  if (!article) return <div className="rbg-page" lang={language.code} dir={language.direction}>
    <Head><title>{blogUi(locale, 'notFoundTitle')} | RegisterBox</title><meta name="robots" content="noindex"/></Head>
    <BlogHeader locale={locale}/>
    <main id="blog-main" className="rbg-main"><h1>{blogUi(locale, 'notFound')}</h1><Link href={blogPath(locale) as Href}>{blogUi(locale, 'browseGuides')}</Link></main>
    <BlogFooter locale={locale}/>
  </div>;

  const path = blogPath(locale, article.slug);
  const serviceLink = publicServices.find(item => item.category === article.serviceCategory);
  const publishedAt = blogArticleDate(article);
  const modifiedAt = blogArticleModifiedDate(article);
  const dateLabel = new Intl.DateTimeFormat(language.hreflang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${publishedAt}T00:00:00Z`));
  const modifiedLabel = new Intl.DateTimeFormat(language.hreflang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${modifiedAt}T00:00:00Z`));
  const reviewedLabel = new Intl.DateTimeFormat(language.hreflang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${article.reviewedAt || publishedAt}T00:00:00Z`));
  const related = article.relatedSlugs.map(slug => localizedArticle(slug, locale)).filter((item): item is BlogArticle => Boolean(item)).slice(0, 3);
  const video = blogVideos[article.slug];
  const watchPage = Boolean(video && video.watchPath === path);
  const signature = locale === 'en' && slug === 'company-registration-cost-bengaluru' && getServicePackage('digital-signature-individual');
  const gst = locale === 'en' && slug === 'fast-gst-registration-three-hours' && getServicePackage('gst-registration');
  const answerFirst = ['gstr-1-vs-gstr-3b', 'gst-registration-documents-and-address-proof', 'shop-establishment-registration-karnataka', 'shop-and-establishment-registration-process'].includes(slug);
  const schema: Record<string, unknown>[] = [
    {
      '@type': 'BlogPosting', '@id': `${siteUrl}${path}#article`, headline: article.title,
      description: article.description, image: [`${siteUrl}${blogImage(article)}`],
      datePublished: publishedAt, dateModified: modifiedAt, inLanguage: language.hreflang,
      author: { '@type': 'Organization', name: 'RegisterBox', url: `${siteUrl}/blog/editorial-policy` },
      publisher: { '@id': `${siteUrl}/#organization` },
      mainEntityOfPage: { '@type': 'WebPage', '@id': `${siteUrl}${path}` },
      articleSection: blogCategoryLabel(article.category, locale), citation: article.sources.map(source => source.url),
    },
    {
      '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: blogUi(locale, 'home'), item: `${siteUrl}/` },
        { '@type': 'ListItem', position: 2, name: blogUi(locale, 'guides'), item: `${siteUrl}${blogPath(locale)}` },
        { '@type': 'ListItem', position: 3, name: article.title, item: `${siteUrl}${path}` },
      ],
    },
  ];

  if (video) schema.push({
    '@type': 'VideoObject', '@id': `${siteUrl}${path}#video`, name: video.title,
    description: video.description, thumbnailUrl: [`${siteUrl}${video.poster}`],
    contentUrl: `${siteUrl}${video.src}`, uploadDate: video.uploadDate,
    duration: video.duration, inLanguage: video.language, transcript: video.transcript,
    publisher: { '@id': `${siteUrl}/#organization` },
    isPartOf: { '@id': `${siteUrl}${path}${watchPage ? '' : '#article'}` },
    ...(watchPage ? { mainEntityOfPage: { '@id': `${siteUrl}${path}` } } : {}),
  });
  if (watchPage) schema.push({ '@type': 'WebPage', '@id': `${siteUrl}${path}`, name: article.title, url: `${siteUrl}${path}`, mainEntity: { '@id': `${siteUrl}${path}#video` } });

  return <div className="rbg-page" lang={language.code} dir={language.direction}>
    <Seo title={article.slug === 'gst-registration-small-ecommerce-sellers-november-2026' && locale === 'en' ? 'GST for Small E-commerce Sellers: November 2026 | RegisterBox' : `${article.title} | RegisterBox`} description={article.description} path={path} alternates={blogAlternates(slug)} language={language.hreflang} schema={schema} image={blogImage(article)} imageAlt={article.imageAlt} type="article" publishedTime={publishedAt} modifiedTime={modifiedAt}/>
    <BlogHeader locale={locale} slug={slug}/>
    <main id="blog-main" className="rbg-main">
      <nav aria-label={blogUi(locale, 'guidesNavigation')} className="rbg-breadcrumb"><Link href="/">{blogUi(locale, 'home')}</Link><span>/</span><Link href={blogPath(locale) as Href}>{blogUi(locale, 'guides')}</Link><span>/</span><span>{blogCategoryLabel(article.category, locale)}</span></nav>
      <div className={`rbg-article-opening${watchPage ? ' rbg-watch-opening' : ''}`}>
      {watchPage && video && <div className="rbg-watch-video"><BlogVideoPlayer video={video} prominent/></div>}
      <header className="rbg-article-heading">
        <div className="rbg-kicker">{blogCategoryLabel(article.category, locale)}</div>
        <h1>{article.title}</h1><p className="rbg-deck">{article.description}</p>
        <p className="rbg-byline">{blogUi(locale, 'by')} <Link href={'/blog/editorial-policy' as Href}>RegisterBox</Link> <span>·</span> <time dateTime={publishedAt}>{dateLabel}</time> <span>·</span> {blogReadMinutes(article)} {blogUi(locale, 'readMinutes')}</p>
        {modifiedAt !== publishedAt && <p className="rbg-byline">{blogUi(locale, 'updated')} <time dateTime={modifiedAt}>{modifiedLabel}</time></p>}
        {slug === 'udyam-registration-fees-certificate-download' && <div className="rbg-answer rbg-quick-answer">
          <strong>{udyamActions[locale][0]} · udyamregistration.gov.in</strong>
          <nav className="rbg-quick-links" aria-label={udyamActions[locale][0]}>
            {udyamPages.map((page, i) => <a key={page} href={`https://udyamregistration.gov.in/${page}`} target="_blank" rel="noopener noreferrer">{udyamActions[locale][i+1]} ↗</a>)}
          </nav>
          {locale === 'en' && <p>Have your number? Choose Print, verify the OTP on the government portal and select Save as PDF. <a href="#download">Get help with a missing OTP</a>. For a new application, <Link href="/services/udyam-registration">RegisterBox offers free preparation</Link>.</p>}
        </div>}
        {signature && <div className="rbg-answer rbg-quick-answer">
          <p><strong>What can you price before getting a quote?</strong> If two directors each need a new <Link href="/services/digital-signature">individual signing certificate and token</Link>, the RegisterBox example is 2 × {blogPackagePrice(signature.amountPaise)} = {blogPackagePrice(2 * signature.amountPaise)} for signatures alone. Skip that cost if both already have suitable certificates.</p>
          <p>For the full setup cost, add applicable MCA charges, Karnataka stamp duty and the <Link href="/services/private-limited-company-registration">incorporation assistance quote</Link>. Check whether the quote already includes signatures before adding them.</p>
        </div>}
        {gst && <div className="rbg-answer rbg-quick-answer">
          <p><strong>What does Tatkal GST registration cost?</strong> The ordinary government application fee is ₹0. RegisterBox lists {blogPackagePrice(gst.amountPaise)} for <Link href="/services/gst-registration">GST registration assistance</Link>. This pays for preparation. It buys no priority with the tax authority. <Link href="/services/gst-registration#after-payment">See how to track your application and request a follow-up.</Link></p>
          <p>Instant GST registration is not guaranteed. Rules 9A and 14A provide faster routes for qualifying applications. The three-working-day period is separate from RegisterBox preparation time. Only the GST authority can issue your GSTIN. <a href="#official-fast-route">Check the official fast-track rules</a>.</p>
        </div>}
        {answerFirst && <div className="rbg-answer rbg-quick-answer" id="quick-answer"><p>{article.intro[0]}</p><nav aria-label={blogUi(locale, 'onPage')} className="rbg-quick-links">{locale === 'en' && slug === 'shop-establishment-registration-karnataka' && <Link href="/blog/shop-and-establishment-registration-process">New registration guide →</Link>}
            {locale === 'en' && slug === 'shop-and-establishment-registration-process' && <Link href="/blog/shop-establishment-registration-karnataka">Already applied? Login and certificate help →</Link>}
            {article.sections.slice(0, 3).map(section => <a key={section.id} href={`#${section.id}`}>{section.heading}</a>)}</nav></div>}
        {serviceLink && ['gst-registration-documents-and-address-proof', 'fssai-home-kitchen-cloud-kitchen', 'fssai-licence-cost-government-fees', 'shop-and-establishment-registration-process', 'shop-establishment-registration-karnataka', 'llp-vs-private-limited-company-startup', 'gstr-1-vs-gstr-3b'].includes(slug) &&
          <nav className="rbg-quick-links" aria-label={blogUi(locale, 'serviceDetails')}>
            <Link href={`/services/${serviceLink.slug}` as Href}>{locale === 'en' ? `${serviceLink.title} · fees and documents` : blogUi(locale, 'serviceDetails')} →</Link>
          </nav>}
        {article.availabilityNote && <p className="rbg-availability" role="note"><strong>{blogUi(locale, 'available')}</strong> {article.availabilityNote}</p>}
        {!watchPage && <BlogActions article={article} compact locale={locale}/>}
      </header><BlogPricingLead article={article}/></div>
      <div className="rbg-answer rbg-article-summary">{article.intro.slice(answerFirst ? 1 : 0).map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
      {!watchPage && <figure className="rbg-cover"><img src={blogImage(article)} srcSet={`${blogImage(article, true)} 640w, ${blogImage(article)} 1200w`} sizes="(max-width: 1000px) 100vw, 1100px" width="1200" height="800" fetchPriority="high" alt={article.imageAlt}/><figcaption>{blogUi(locale, 'illustration')}</figcaption></figure>}
      <div className="rbg-reading-layout">
        <aside className="rbg-toc"><h2>{blogUi(locale, 'inGuide')}</h2><nav aria-label={blogUi(locale, 'onPage')}>{video && <a href="#video-explainer">हिंदी वीडियो</a>}{article.sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.heading}</a>)}<a href="#common-questions">{blogUi(locale, 'commonQuestions')}</a><a href="#sources">{blogUi(locale, 'officialSources')}</a></nav></aside>
        <article className="rbg-prose">
          {video && !watchPage && <BlogVideoPlayer video={video}/>}
          {article.sections.map(section => <section id={section.id} key={section.id}>
            <h2>{section.heading}</h2>{section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            {section.bullets && <ul>{section.bullets.map(item => <li key={item}>{item}</li>)}</ul>}
            {section.relatedSlugs?.map(target => {
              const guide = localizedArticle(target, locale);
              return guide ? <p className="rbg-context-link" key={target}><Link href={blogPath(locale, target) as Href}>{guide.title} →</Link></p> : null;
            })}
            {section.internalLinks?.length ? <ul className="rbg-internal-links">{section.internalLinks.map(destination => {
              const linked = destination.startsWith('/blog/') ? localizedArticle(destination.slice(6), locale) : undefined;
              const href = linked ? blogPath(locale, linked.slug) : destination;
              const serviceTitle = locale === 'en' ? publicServices.find(service => `/services/${service.slug}` === destination)?.title : undefined;
              const label = linked?.title || serviceTitle || blogUi(locale, destination === '/contact' ? 'askUs' : destination === '/gst' ? 'openGst' : 'serviceDetails');
              return <li key={destination}><Link href={href as Href}>{label} ↗</Link></li>;
            })}</ul> : null}
            {section.sourceIds?.length ? <p className="rbg-citations">{blogUi(locale, 'sources')} {section.sourceIds.map(id => {
              const source = article.sources.find(item => item.id === id);
              return source ? <a key={id} href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a> : null;
            })}</p> : null}
          </section>)}
          <section id="common-questions"><h2>{blogUi(locale, 'commonQuestions')}</h2>{article.faqs.map(faq => <div className="rbg-faq" key={faq.question}><h3>{faq.question}</h3><p>{faq.answer}</p></div>)}</section>
          <section id="sources" className="rbg-sources">
            <h2>{blogUi(locale, 'furtherReading')}</h2><p>{blogUi(locale, 'sourcesChecked').replace('{date}', reviewedLabel)}</p>
            <ul>{article.sources.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a></li>)}</ul>
            <p>{blogUi(locale, 'correction')} <Link href="/contact">{blogUi(locale, 'tellUs')}</Link> {blogUi(locale, 'correctionDetails')}</p>
          </section>
          <BlogActions article={article} locale={locale}/><BlogOffers article={article}/><p className="rbg-editorial-note">{blogUi(locale, 'editorialNote')}</p>
        </article>
      </div>
      {related.length > 0 && <section className="rbg-related"><h2>{blogUi(locale, 'keepReading')}</h2><div className="rbg-grid">{related.map(item => <BlogCard key={item.slug} article={item} locale={locale}/>)}</div></section>}
    </main>
    <BlogFooter locale={locale}/>
    <BlogPricingDock article={article}/>
  </div>;
}
