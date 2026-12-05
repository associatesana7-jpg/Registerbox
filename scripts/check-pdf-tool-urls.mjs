import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import routes from '../src/data/pdf-routes.json' with { type: 'json' };
const root=process.argv[2]||'dist', site='https://www.registerbox.in';
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
const index=fs.readFileSync(path.join(root,'tools/index.html'),'utf8');
const redirects=JSON.parse(fs.readFileSync('vercel.json','utf8')).redirects;
const titles=new Set(),canonicals=new Set();
for(const tool of routes){
 const pathname=`/tools/${tool.slug}`,url=site+pathname;
 const html=fs.readFileSync(path.join(root,pathname+'.html'),'utf8');
 const title=html.match(/<title[^>]*>(.*?)<\/title>/s)?.[1];
 assert(title?.includes(tool.name),`${pathname}: unique tool title`);
 assert(!titles.has(title),`${pathname}: duplicate title`);titles.add(title);
 const canonical=[...html.matchAll(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(canonical,[url],`${pathname}: exactly one self canonical`);canonicals.add(url);
 assert.match(html,/<meta[^>]*name="robots" content="index,follow,max-image-preview:large"/);
 assert.match(html,/<h1[^>]*>/);assert(html.includes(tool.name),`${pathname}: server-rendered tool name`);
 assert(html.includes('How do I use '),`${pathname}: server-rendered instructions`);
 assert(index.includes(`href="${pathname}"`),`${pathname}: linked from tools index`);
 assert.equal(sitemap.split(`<loc>${url}</loc>`).length-1,1,`${pathname}: one sitemap entry`);
 const graph=[...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].flatMap(m=>JSON.parse(m[1])['@graph']||[]);
 assert(graph.some(n=>n['@type']==='WebApplication'&&n.url===url&&n.name===tool.name),`${pathname}: matching application schema`);
 if(tool.kind==='pdf') assert(redirects.some(r=>r.source==='/tools/pdf-tools'&&r.has?.some(h=>h.key==='tool'&&h.value===tool.id)&&r.destination===pathname&&r.permanent),`${pathname}: legacy redirect`);
}
assert.equal(canonicals.size,40);
assert.equal(fs.readFileSync(path.join(root,'pdf-tool-urls.txt'),'utf8').trim().split('\n').length,40);
console.log('PASS: 40 dedicated tool pages with unique metadata, static instructions, self canonicals, application schema, index links and sitemap entries; legacy PDF query redirects covered.');
