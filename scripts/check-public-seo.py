"""Validate exported public HTML, metadata, headings, schema and local links."""
import json, sys, xml.etree.ElementTree as ET
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse, unquote, parse_qs
root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
class Page(HTMLParser):
 def __init__(self):
  super().__init__();self.h=[];self.links=[];self.canonical=[];self.meta={};self.ids=set();self.title=0;self.schema=[];self.script=False;self.buffer=''
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag in ['h1','h2','h3','h4','h5','h6']:self.h.append(int(tag[1]))
  if tag=='title':self.title+=1
  if 'id' in a:self.ids.add(a['id'])
  if tag=='a' and 'href' in a:self.links.append(a['href'])
  if tag=='link' and a.get('rel')=='canonical':self.canonical.append(a['href'])
  if tag=='meta':self.meta.setdefault(a.get('name',a.get('property')),[]).append(a.get('content',''))
  if tag=='script' and a.get('type')=='application/ld+json':self.script=True;self.buffer=''
 def handle_data(self,data):
  if self.script:self.buffer+=data
 def handle_endtag(self,tag):
  if tag=='script' and self.script:self.schema.append(json.loads(self.buffer));self.script=False

def file_for(path):
 path=unquote(path).strip('/')
 candidate = root/'index.html' if not path else root/(path if Path(path).suffix else path+'.html')
 return candidate if candidate.exists() else root/path/'index.html'
errors=[];count=0
for loc in ET.parse(root/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc'):
 url=loc.text;path=urlparse(url).path;file=file_for(path);count+=1
 if not file.exists():errors.append(f'{path}: missing HTML');continue
 page=Page();page.feed(file.read_text())
 if page.h.count(1)!=1:errors.append(f'{path}: expected one H1: {page.h}')
 if any(b>a+1 for a,b in zip(page.h,page.h[1:])):errors.append(f'{path}: heading level skipped: {page.h}')
 if page.title!=1:errors.append(f'{path}: title count {page.title}')
 if page.canonical!=[url]:errors.append(f'{path}: canonical {page.canonical}')
 if len(page.meta.get('description',[]))!=1:errors.append(f'{path}: missing/duplicate description')
 if any('noindex' in v for v in page.meta.get('robots',[])):errors.append(f'{path}: noindex')
 if not page.schema:errors.append(f'{path}: missing schema')
 for key in ['og:image','og:title','og:description','og:url','twitter:card']:
  if key not in page.meta:errors.append(f'{path}: missing {key}')
 for href in page.links:
  u=urlparse(href)
  if u.scheme or u.netloc:continue
  if not u.path:
   if u.fragment and u.fragment not in page.ids:errors.append(f'{path}: broken anchor {href}')
  elif u.path.startswith('/') and not file_for(u.path).exists():errors.append(f'{path}: broken link {href}')
for path in ['/checkout','/auth','/auth/otp','/dashboard','/control-center','/documents']:
 page=Page();page.feed(file_for(path).read_text())
 if not any('noindex' in v for v in page.meta.get('robots',[])):errors.append(f'{path}: missing private noindex')
# The public licence checker must remain discoverable without sign-in, in every
# published language. Check exported pages rather than client-side navigation.
licence_paths=['/tools/business-licence-checker','/tools/business-licence-checker/hi','/tools/business-licence-checker/kn']
sitemap_paths={urlparse(loc.text).path for loc in ET.parse(root/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')}
for path in licence_paths:
 if path not in sitemap_paths:errors.append(f'{path}: missing from sitemap')
 if not file_for(path).exists():errors.append(f'{path}: missing public locale HTML')
for path in ['/','/tools']:
 page=Page();page.feed(file_for(path).read_text())
 if licence_paths[0] not in page.links:errors.append(f'{path}: missing direct licence-checker link')
hub=Page();hub.feed(file_for('/tools').read_text())
tool_lists=[node for graph in hub.schema for node in graph.get('@graph',[]) if node.get('@type')=='ItemList']
if not any(node.get('numberOfItems')==len(node.get('itemListElement',[])) and any(item.get('url')=='https://www.registerbox.in'+licence_paths[0] for item in node.get('itemListElement',[])) for node in tool_lists):errors.append('/tools: licence checker missing or inconsistent ItemList count')
# Package offers must be visible in static HTML and agree with the public feed.
feed=json.loads((root/'service-feed.json').read_text())
if len(feed.get('services',[]))!=14:errors.append('service-feed: expected 14 public packages')
for item in feed.get('services',[]):
 path=urlparse(item['canonical_url']).path
 file=file_for(path)
 if not file.exists():errors.append(f'{path}: missing package landing page');continue
 page=Page();raw=file.read_text();page.feed(raw)
 offers=[]
 for graph in page.schema:
  for node in graph.get('@graph',[]):
   if node.get('@type')!='Service':continue
   values=node.get('offers',[])
   offers.extend(values if isinstance(values,list) else [values])
 offer=next((offer for offer in offers if offer.get('@id','').endswith('#package-'+item['id'])),None)
 if not offer:errors.append(f'{path}: missing Service/Offer for {item["id"]}')
 elif offer.get('price')!=item['price'] or offer.get('priceCurrency')!='INR':errors.append(f'{path}: offer price mismatch for {item["id"]}')
 if item['id'] not in page.ids and 'package-'+item['id'] not in page.ids:errors.append(f'{path}: package anchor missing for {item["id"]}')
 if item['category'] in ('food','udyam'):
  def is_application_entry(href):
   destination=urlparse(href)
   if destination.path=='/auth':
    next_path=parse_qs(destination.query).get('next',[])
    if len(next_path)!=1:return False
    destination=urlparse(next_path[0])
   return not destination.scheme and not destination.netloc and destination.path=='/onboarding/application' and parse_qs(destination.query).get('category')==[item['category']]
  if not any(is_application_entry(href) for href in page.links):errors.append(f'{path}: application entry missing')
 elif '/checkout?package='+item['id'] not in page.links:errors.append(f'{path}: checkout link missing for {item["id"]}')
 if item['id']=='udyam-registration':
  if item['price']!=0 or item.get('checkout_url') or '/checkout?package=udyam-registration' in raw or '₹499' in raw:errors.append('Udyam must be free without checkout')
 elif item['price']<1:errors.append(f'{path}: paid package below minimum amount')
 if 'No GST' not in raw:errors.append(f'{path}: service fee GST disclosure missing')
if feed.get('free_service',{}).get('price')!=0:errors.append('service-feed: missing free nil GST offer')
robots=(root/'robots.txt').read_text()
if 'Sitemap: https://www.registerbox.in/sitemap.xml' not in robots:errors.append('robots: missing sitemap')
if 'Disallow: /services' in robots:errors.append('robots: public service pages blocked')
if 'Disallow: /tools' in robots:errors.append('robots: public tools blocked')
assert (root/'images/registerbox-og.jpg').exists()
print(f'Checked {count} public pages and 6 excluded routes.');print('\n'.join(errors) if errors else 'All SEO and internal-link checks pass.')
sys.exit(bool(errors))
