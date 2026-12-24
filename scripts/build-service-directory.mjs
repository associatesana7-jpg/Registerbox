import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = file => readFileSync(file, 'utf8');
const guides = JSON.parse(read('src/data/service-guides.json'));
const origin = 'https://www.registerbox.in';
const entries = [];
function add(group,title,path,alias='') { entries.push({group,title,path,alias}); }
for (const row of [
  'GST registration|gst-registration|gstin,new gst number,tatkal gst registration,instant gst registration,gst apply online,gst registration in bangalore,gst registration india,gst consultant,gst registration for freelancer,gst registration for ecommerce,gst registration for small business,gst registration for amazon seller,gst registration for flipkart,gst registration for proprietorship,gst registration for startup,gst no,gst certificate,gst reg',
  'GST return filing|gst-returns|gst filing,gstr 1,gstr 3b,monthly gst,quarterly gst',
  'Free nil GST filing|free-nil-gst-filing|nil return,zero gst',
  'FSSAI registration in Bangalore|fssai-food-business|food licence,food license,fssai,foscos,cloud kitchen,restaurant licence,bakery,food registration bengaluru',
  'Udyam registration|udyam-registration|msme,udhyam,udyog aadhaar,udyam certificate,free msme registration',
  'Private limited company registration|private-limited-company-registration|pvt ltd,private company incorporation,pvt limited',
  'LLP registration|llp-registration|limited liability partnership',
  'Sole proprietorship|proprietorship|sole trader,proprietor registration',
  'Shop and establishment registration|shop-establishment-registration|shop act,shops licence,karnataka labour licence',
  'Trademark registration|trademark-registration|tm registration,brand protection,trade mark,logo registration',
  'Digital signature certificate|digital-signature|dsc,e signature',
  'Income tax filing|income-tax-filing|itr,income tax return',
  'Private company annual compliance|mca-compliance|roc filing,mca compliance',
  'Start a business|start-a-business|startup registration',
  'Ecommerce business|online-ecommerce-business|online seller,amazon,flipkart',
  'Manufacturing business|manufacturing-business|factory',
  'Open a branch|business-branch|second outlet',
  'Business compliance check|business-compliance-check|compliance review'
]) {
  const [title,slug,alias]=row.split('|');
  add('Popular services',title,'/services/'+slug,alias);
}
for(const guide of guides) add(guide.group,guide.title,'/services/'+guide.slug,guide.alias);
const sitemap = read('public/sitemap.xml').replace(/ *<!-- service directory -->[\s\S]*?<!-- end service directory -->\n?/,'');
for(const [,path] of sitemap.matchAll(/<loc>https:\/\/www\.registerbox\.in(\/tools\/[^<]+)<\/loc>/g)){
  if (path === '/tools/e-way-bill-calculator') {
    add('Free tools','PIN to PIN distance & e-way bill validity',path,'pincode,pin code,gst distance calculator,ewaybill distance,expiry');
    continue;
  }
  const title=path.slice(7).replace(/-/g,' ').replace(/\b(gst|pdf|tds|hsn|sac|jpg|png|gstin|ocr|emi)\b/g,m=>m.toUpperCase());
  add('Free tools',title[0].toUpperCase()+title.slice(1),path);
}
add('Official lookups','NIC code finder','https://www.mospi.gov.in/nic-2025-codefinder','industry code');
add('Official lookups','Trademark search','https://tmsearch.ipindia.gov.in/','trademark details');
add('Official lookups','Company name check and registered company details','https://www.mca.gov.in/content/mca/global/en/mca/master-data/MDS.html','cin,mca master data');
add('Resources','Business guides and blog','/blog');
add('Resources','About RegisterBox','/#how-it-works');
add('Resources','Your workspace','/#workspace');
add('Resources','Client reviews','/#customer-feedback');
add('Resources','Client brands','/#our-clients');
add('Resources','Contact RegisterBox','/contact');
add('Resources','Careers enquiry','/contact?topic=careers');
add('Resources','Explore partnerships','/contact?topic=partnerships');
add('Resources','Media enquiries','/contact?topic=media');
writeFileSync('supabase/functions/_shared/directory.json','[\n'+entries.map(e=>'  '+JSON.stringify(e)).join(',\n')+'\n]\n');
const lines=guides.map(g=>'  <url><loc>'+origin+'/services/'+g.slug+'</loc><image:image><image:loc>'+origin+'/images/service-guides/'+g.slug+'.svg</image:loc></image:image></url>').join('\n');
writeFileSync('public/sitemap.xml',sitemap.replace('</urlset>','  <!-- service directory -->\n'+lines+'\n  <!-- end service directory -->\n</urlset>'));

// Original vector checklists. Keep the same information available in HTML.
const escapeXml = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
mkdirSync('public/images/service-guides',{recursive:true});
for(const {title,slug,prepare,group} of guides){
  const accent = ['GST','Tax and payroll','Annual compliance'].includes(group)?'#06765f':'#225adc';
  const rows=prepare.map((label,i)=>`<g transform="translate(40 ${104+i*62})">
    <circle cx="12" cy="0" r="14" fill="${accent}"/><path d="M6 0l4 4 8-9" fill="none" stroke="white" stroke-width="3"/>
    <text x="45" y="7" font-size="22">${escapeXml(label)}</text></g>`).join('\n');
  writeFileSync('public/images/service-guides/'+slug+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 308" font-family="Arial,sans-serif" fill="#11294b">
  <title>${escapeXml(title)} checklist</title>
  <rect width="600" height="308" rx="24" fill="#f0f5ff"/>
  <circle cx="488" cy="158" r="98" fill="#deebff"/>
  <g transform="rotate(10 490 148)">
    <rect x="426" y="73" width="136" height="170" rx="14" fill="${accent}"/>
    <rect x="436" y="83" width="116" height="150" rx="8" fill="white"/>
    <rect x="465" y="64" width="58" height="30" rx="8" fill="#ffb831"/>
    <path d="M458 122h72m-72 23h53m-53 23h67" stroke="#b5cefa" stroke-width="7" stroke-linecap="round"/>
    <path d="M487 199l12 12 26-27" stroke="${accent}" stroke-width="7" fill="none"/>
  </g>
  <text x="40" y="48" font-size="16" font-weight="700" fill="${accent}">REGISTERBOX  /  CHECKLIST</text>
  ${rows}
  <text x="40" y="284" font-size="17" font-weight="700">${escapeXml(title)}</text>
</svg>\n`);
}
const llms = read('public/llms.txt').replace(/\n## Service preparation guides\n[\s\S]*?(?=\n## |$)/,'');
const guideLinks = guides.map(({title,slug})=>'- ['+title+']('+origin+'/services/'+slug+')').join('\n');
writeFileSync('public/llms.txt',llms.trimEnd()+'\n\n## Service preparation guides\n\nThese explain options and questions to check. Confirm availability, jurisdiction and any fee with RegisterBox.\n\n'+guideLinks+'\n');
