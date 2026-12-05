import fs from 'node:fs';
import routes from '../src/data/pdf-routes.json' with { type: 'json' };
const site = 'https://www.registerbox.in';
const knownPaths = new Set(routes.map(tool => `/tools/${tool.slug}`));
const original = fs.readFileSync('public/sitemap.xml', 'utf8');
const cleaned = original.replace(/\s*<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (entry, url) => {
  const path = new URL(url).pathname;
  return knownPaths.has(path) || path === '/tools/pdf-tools' ? '' : entry;
});
const entries = routes.map(tool => `  <url><loc>${site}/tools/${tool.slug}</loc><lastmod>2026-12-05</lastmod></url>`).join('\n');
fs.writeFileSync('public/sitemap.xml', cleaned.replace('</urlset>', `${entries}\n</urlset>`));
fs.writeFileSync('public/pdf-tool-urls.txt', routes.map(tool => `${site}/tools/${tool.slug}`).join('\n') + '\n');
fs.writeFileSync('public/pdf-tools.json', JSON.stringify({ tools: routes.map(tool => ({ name: tool.name, url: `${site}/tools/${tool.slug}`, description: tool.description })) }, null, 2) + '\n');
const llms = fs.readFileSync('public/llms.txt', 'utf8').replace(/\n## PDF tool URLs\n[\s\S]*?(?=\n## |$)/, '');
const links = routes.map(tool => `- [${tool.name}](${site}/tools/${tool.slug}): ${tool.description}`).join('\n');
const marker = '\n## Business questions and guides';
const section = `\n## PDF tool URLs\n\n${links}\n`;
fs.writeFileSync('public/llms.txt', llms.includes(marker) ? llms.replace(marker, `${section}${marker}`) : llms + section);
console.log(`Prepared ${routes.length} canonical PDF tool URLs and sitemap entries.`);
