import { Link, type Href } from 'expo-router';
import { PDF_TOOL_ROUTES, pdfToolPath } from '@/lib/pdf-tool-routes';
import { Seo, siteUrl } from './seo.web';
import './pdf-tool-discovery.css';
export function PdfToolSeo({ id }: { id: string }) {
  const tool = PDF_TOOL_ROUTES.find(item => item.id === id)!;
  const path = pdfToolPath(id), url = siteUrl + path;
  return <Seo title={`${tool.name} — Free Online Tool | RegisterBox`} description={tool.description} path={path} schema={[
    { '@type': 'WebApplication', '@id': `${url}#tool`, name: tool.name, description: tool.description, url,
      applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web', isAccessibleForFree: true,
      browserRequirements: 'A modern browser with JavaScript enabled', offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
      publisher: { '@id': `${siteUrl}/#organization` } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Free tools', item: `${siteUrl}/tools` },
      { '@type': 'ListItem', position: 3, name: tool.name, item: url },
    ] },
  ]} />;
}
export function PdfToolGuide({ id }: { id: string }) {
  const tool = PDF_TOOL_ROUTES.find(item => item.id === id)!;
  const related = PDF_TOOL_ROUTES.filter(item => item.id !== id && item.kind === tool.kind);
  return <section className="rb-pdf-tool-guide" aria-label={`${tool.name} instructions and related tools`}>
    <h2>How do I use {tool.name}?</h2>
    <ol><li>Choose your source file using the file button or drag and drop.</li><li>{tool.instruction}</li><li>Create your result, download it and review the saved file.</li></ol>
    <h2>What should I check?</h2><p>{tool.caution}</p>
    <h2>What are the limits?</h2><p>{tool.limits}</p>
    <h2>Are my files uploaded?</h2><p>No. File contents are processed in this browser. You do not need an account to use this tool.</p>
    <nav aria-label="Related PDF tools"><h2>More PDF tools</h2><div>{related.map(item => <Link key={item.id} href={pdfToolPath(item.id) as Href}>{item.name}</Link>)}</div><Link href="/tools">Explore all RegisterBox tools →</Link></nav>
  </section>;
}
