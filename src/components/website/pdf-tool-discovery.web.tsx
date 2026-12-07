import { Link, type Href } from 'expo-router';
import { PDF_TOOL_ROUTES, pdfToolPath } from '@/lib/pdf-tool-routes';
import guides from '@/data/pdf-tool-guides.json';
import exampleData from '@/data/pdf-example-results.json';
import { Seo, siteUrl } from './seo.web';
import './pdf-tool-discovery.css';
type Example = { slug: string; input: string; output: string; inputBytes: number; outputBytes: number; resultSummary: string; settings: string[]; appendix?: string; samplePassword?: string; resultPassword?: string; inputSummary?: string };
const examples = exampleData.tools as Record<string, Example>;
const guideMap = guides as Record<string, typeof guides.editor>;
const sources = {
  'pdf-lib': { title: 'PDF-LIB: PDF creation, page copying and form APIs', url: 'https://pdf-lib.js.org/' },
  pdfjs: { title: 'Mozilla PDF.js: parsing and rendering PDF pages', url: 'https://mozilla.github.io/pdf.js/' },
  qpdf: { title: 'QPDF: PDF transformations, encryption and permissions', url: 'https://qpdf.readthedocs.io/en/stable/cli.html' },
  tesseract: { title: 'Tesseract.js: OCR in the browser', url: 'https://github.com/naptha/tesseract.js' },
};
export const pdfToolHeading = (id: string) => guideMap[id].h1;
export const pdfToolAnswer = (id: string) => guideMap[id].answer;
export function PdfToolSeo({ id }: { id: string }) {
  const tool = PDF_TOOL_ROUTES.find(item => item.id === id)!;
  const guide = guideMap[id], path = pdfToolPath(id), url = siteUrl + path;
  const example = examples[id];
  const images = example ? ['before', 'processing', 'after'].map(phase => `${siteUrl}/examples/pdf-tools/${tool.slug}/${phase}-v1.webp`) : [];
  return <Seo title={`${tool.name} — Free Online Tool | RegisterBox`} description={guide.answer} path={path}
    image={example ? `/examples/pdf-tools/${tool.slug}/after-v1.webp` : undefined}
    imageAlt={`${tool.name}: fictional sample processed with the actual tool`}
    imageWidth={1200} imageHeight={900}
    schema={[
      { '@type': 'WebApplication', '@id': `${url}#tool`, name: tool.name, description: guide.answer, url,
        applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web', isAccessibleForFree: true,
        browserRequirements: 'A modern browser with JavaScript enabled', offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
        publisher: { '@id': `${siteUrl}/#organization` }, featureList: guide.steps },
      { '@type': 'TechArticle', '@id': `${url}#guide`, headline: guide.h1, description: guide.answer,
        url: `${url}#guide`, mainEntityOfPage: url, inLanguage: 'en-IN', dateModified: guide.reviewedAt,
        author: { '@id': `${siteUrl}/#organization` }, publisher: { '@id': `${siteUrl}/#organization` }, image: images,
        about: { '@id': `${url}#tool` } },
      { '@type': 'HowTo', '@id': `${url}#instructions`, name: `How to use ${tool.name}`, description: guide.answer,
        step: guide.steps.map((text, index) => ({ '@type': 'HowToStep', position: index + 1, text, url: `${url}#step-${index + 1}` })) },
      { '@type': 'FAQPage', '@id': `${url}#questions`, mainEntity: guide.faqs.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) },
      ...images.map((image, index) => ({ '@type': 'ImageObject', contentUrl: image, width: 1200, height: 900,
        caption: [`${tool.name}: fictional input example`, `${tool.name}: settings used in the example`, `${tool.name}: actual processed result`][index], creditText: 'RegisterBox — generated sample data' })),
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
        { '@type': 'ListItem', position: 2, name: 'Free tools', item: `${siteUrl}/tools` },
        { '@type': 'ListItem', position: 3, name: tool.name, item: url },
      ] },
    ]} />;
}
export function PdfToolGuide({ id }: { id: string }) {
  const tool = PDF_TOOL_ROUTES.find(item => item.id === id)!;
  const guide = guideMap[id], example = examples[id];
  const related = guide.related.map(key => PDF_TOOL_ROUTES.find(item => item.id === key)!).filter(Boolean);
  const base = `/examples/pdf-tools/${tool.slug}/`;
  const phases = [
    { key: 'before', label: '1 · Before', caption: example?.inputSummary || (tool.kind === 'converter' && !id.startsWith('pdf-') ? 'The fictional source data used for this conversion.' : 'The actual fictional source PDF, rendered for this example.') },
    { key: 'processing', label: '2 · What the tool does', caption: example?.settings.join('. ') || tool.instruction },
    { key: 'after', label: '3 · Result', caption: example?.resultSummary || '' },
  ];
  return <article className="rb-pdf-tool-guide" id="guide" aria-label={`${tool.name} complete guide`}>
    <header className="rb-pdf-guide-header"><p className="rb-pdf-eyebrow">THE PRACTICAL GUIDE</p><h2>What is {tool.name}?</h2><p className="rb-pdf-direct-answer">{guide.answer}</p>
      <p className="rb-pdf-reviewed">Maintained by <Link href="/contact">RegisterBox</Link> · Updated <time dateTime={guide.reviewedAt}>7 December 2026</time></p>
    </header>
    <nav className="rb-pdf-guide-toc" aria-label="On this page"><a href="#uses">When to use it</a><a href="#example">See an example</a><a href="#instructions">Instructions</a><a href="#how-it-works">How it works</a><a href="#questions">Questions</a></nav>
    <section id="uses"><h2>When would I use this tool?</h2>{guide.uses.map(text => <p key={text}>{text}</p>)}</section>
    {example && <section id="example" className="rb-pdf-example"><div className="rb-pdf-section-heading"><p className="rb-pdf-eyebrow">SEE THE CHANGE</p><h2>{guide.exampleHeading}</h2></div>
      <p>The documents below use fictional sample data. The result was created with the actual tool engine. Open an image for a closer look, or download the sample files and try it yourself.</p>
      <div className="rb-pdf-example-flow">{phases.map((phase, index) => <div className="rb-pdf-example-stage" key={phase.key}>
        <figure><div className="rb-pdf-phase-label">{phase.label}</div><a href={`${base}${phase.key}-v1.webp`} target="_blank" rel="noopener noreferrer" aria-label={`View larger ${phase.key} image for ${tool.name}`}><img src={`${base}${phase.key}-v1.webp`} width={1200} height={900} loading="lazy" decoding="async" alt={`${tool.name} ${phase.key === 'before' ? 'sample input' : phase.key === 'processing' ? 'example settings and processing steps' : 'actual output'}: ${phase.caption}`} /></a><figcaption>{phase.caption}</figcaption></figure>
        {index < 2 && <span className="rb-pdf-flow-arrow" aria-hidden="true">→</span>}
      </div>)}</div>
      <p className="rb-pdf-example-note">The centre panel explains the settings used; it is not a speed benchmark. Office and text source images are data previews, not screenshots of an Office application. Output page previews come from the generated files.</p>
      <div className="rb-pdf-example-downloads"><a href={base + example.input} download>Download sample input</a>{example.appendix && <a href={base + example.appendix} download>Download second input</a>}<a href={base + example.output} download>Download actual sample result</a></div>
      {example.samplePassword && <p className="rb-pdf-example-note">Public demonstration password: <code>{example.samplePassword}</code>.{example.resultPassword && example.resultPassword !== example.samplePassword ? <> Replacement demonstration password: <code>{example.resultPassword}</code>.</> : null} These passwords belong only to the fictional examples; do not reuse them for private files.</p>}
    </section>}
    <section id="instructions"><h2>How do I use {tool.name}?</h2><ol className="rb-pdf-steps">{guide.steps.map((text, index) => <li id={`step-${index + 1}`} key={text}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><p>{text}</p></li>)}</ol></section>
    <section id="how-it-works"><h2>How does it work?</h2><p>{guide.how}</p></section>
    <div className="rb-pdf-guide-columns"><section><h2>What should I check in the download?</h2><ul>{guide.checks.map(text => <li key={text}>{text}</li>)}</ul></section>
      <section><h2>What are the limits?</h2><p>{tool.limits.replace(' The comparison tool requires exactly two PDFs.', id === 'compare' ? ' The comparison tool requires exactly two PDFs.' : '')}</p><p>{tool.caution}</p></section></div>
    <section><h2>Are my files uploaded?</h2><p>File contents are processed in this browser. You do not need an account to use the tool, and the source file on your device stays unchanged. Save the result before leaving or refreshing the page. Your browser, extensions and downloaded files remain under your device’s control.</p></section>
    <section id="questions"><h2>Common questions about {tool.name}</h2><div className="rb-pdf-faqs">{guide.faqs.map(([question, answer]) => <details key={question} open><summary>{question}</summary><p>{answer}</p></details>)}</div></section>
    <section className="rb-pdf-sources"><h2>Technical references and how this guide was checked</h2><p>The examples use generated source files and the same processing engines used by these tools. The references below explain the underlying PDF or OCR technology; the instructions and limits on this page describe RegisterBox’s implementation.</p><ul>{guide.sourceIds.map(key => { const source = sources[key as keyof typeof sources]; return <li key={key}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a></li>; })}</ul></section>
    <nav className="rb-pdf-related" aria-label="Related PDF tools"><h2>Choose the right next tool</h2><div>{related.map(item => <Link key={item.id} href={pdfToolPath(item.id) as Href}>{item.name} <span aria-hidden="true">↗</span></Link>)}</div><Link href="/tools">Explore all RegisterBox tools →</Link></nav>
    <footer className="rb-pdf-guide-help"><h2>Need help beyond the document?</h2><p>These are self-service tools. For business registration or compliance assistance, explore <Link href="/services">RegisterBox services</Link> or <Link href="/contact">contact the team</Link> to agree the scope of support.</p></footer>
  </article>;
}
