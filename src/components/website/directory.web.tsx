import { Link, router, type Href } from 'expo-router';
import { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '@/hooks/use-app';
import directory from '../../../supabase/functions/_shared/directory.json';
import { createFinder } from '../../../supabase/functions/_shared/match-services';
import { WebBrand } from './brand.web';
import { GoogleReviews } from './google-reviews.web';
import { ClientSection } from './clients.web';
import './discovery.css';

export const findServices = createFinder(directory);
const groups = Array.from(new Set(directory.map(row=>row.group)));
const tools = ['Planning tools','Free tools','Official lookups'];
const services = groups.filter(group=>!tools.includes(group) && group!=='Resources');
const menus = { Services: services, Tools: tools, More: ['Resources'] };

function Destination({ item }: { item: typeof directory[number] }) {
  return item.path.startsWith('/') ? <Link href={item.path as Href}>{item.title}</Link> :
    <a href={item.path} target="_blank" rel="noreferrer">{item.title} ↗</a>;
}

export function ServiceFinder() {
  const id = useId();
  const [query,setQuery] = useState('');
  const [active,setActive] = useState(0);
  const [open,setOpen] = useState(false);
  const results = open ? findServices(query,7) : [];
  return <div className="rb-finder" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}>
    <input type="search" role="combobox" aria-label="Search services and tools" aria-controls={id} aria-expanded={open}
      aria-autocomplete="list" aria-activedescendant={results[active] ? id+active : undefined}
      placeholder="Search services & tools" value={query} maxLength={120} onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
      onChange={e=>{setQuery(e.target.value);setOpen(true);setActive(0);}}
      onKeyDown={e=>{
        if (e.key==='Escape') setOpen(false);
        if (e.key==='ArrowDown' || e.key==='ArrowUp') {
          e.preventDefault();setOpen(true);
          setActive((active+(e.key==='ArrowDown'?1:-1)+results.length)%(results.length||1));
        }
        if(e.key==='Enter' && results[active]) {
          e.preventDefault();
          const path=results[active].path;
          setOpen(false);
          if(path.startsWith('/')) router.push(path as Href);
          else window.location.assign(path);
        }
      }}/>
    {open && <div id={id} role="listbox" onClick={()=>setOpen(false)}>
      {results.map((item,i)=><div key={item.path} id={id+i} role="option" aria-selected={active===i} onMouseEnter={()=>setActive(i)}>
        <Destination item={item}/><small>{item.group}</small>
      </div>)}
      {!results.length && <Link href="/contact">No match. Ask our team →</Link>}
    </div>}
  </div>;
}

export function DirectoryHeader() {
  const { session } = useApp();
  const header=useRef<HTMLElement>(null);
  const [menu,setMenu] = useState<keyof typeof menus | null>(null);
  const [group,setGroup] = useState(services[0]);
  useEffect(()=>{
    if (!menu) return;
    const dismiss = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setMenu(null);
    };
    document.addEventListener('pointerdown',dismiss);
    return ()=>document.removeEventListener('pointerdown',dismiss);
  },[menu]);
  function show(key: keyof typeof menus) { setGroup(menus[key][0]);setMenu(key); }
  return <header ref={header} className="rb-directory rb-container" onKeyDown={e=>{if(e.key==='Escape')setMenu(null);}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenu(null);}}
    onPointerLeave={e=>{if(e.pointerType==='mouse') setMenu(null);}}
    onClick={e=>{if((e.target as Element).closest('a')) setMenu(null);}}>
    <WebBrand/>
    <nav aria-label="Main navigation">
      {(Object.keys(menus) as (keyof typeof menus)[]).map(key=><div key={key}>
        <button type="button" aria-expanded={menu===key} onPointerEnter={e=>{if(e.pointerType==='mouse')show(key);}}
          onClick={e=>{if(menu===key && (!e.detail || !window.matchMedia('(hover:hover)').matches))setMenu(null);else show(key);}}>{key} ⌄</button>
        {menu===key && <div className="rb-flyout">
          <div>{menus[key].map(g=><button key={g} aria-pressed={group===g} onClick={()=>setGroup(g)}
            onPointerEnter={e=>{if(e.pointerType==='mouse')setGroup(g);}}>{g}</button>)}</div>
          <section key={group}><Link href={key==='Tools'?'/tools':key==='More'?'/contact':'/services'}>{key==='More'?'Talk to our team':'All '+key.toLowerCase()} ↗</Link>
            <div>{directory.filter(item=>item.group===group).map(item=><Destination key={item.path} item={item}/>)}</div>
          </section>
        </div>}
      </div>)}
      <Link href="/blog" asChild><a onFocus={()=>setMenu(null)}>Guides</a></Link>
      <Link href="/contact" asChild><a onFocus={()=>setMenu(null)}>Contact</a></Link>
    </nav>
    <div onFocus={()=>setMenu(null)} onPointerEnter={()=>setMenu(null)}><ServiceFinder/></div>
    <Link className="rb-directory-login" href={session?'/dashboard':'/auth'}>{session?'Workspace':'Log in'}</Link>
    <Link className="rb-directory-start" href={session?'/dashboard':'/auth?next=%2Fdashboard' as Href}>Get started ↗</Link>
  </header>;
}

export function DirectoryList({query='',compact=false}:{query?:string;compact?:boolean}) {
  const items = query.trim()?findServices(query,40):directory;
  if(compact && !query.trim())return null;
  if(!items.length)return null;
  return <section className="rb-directory-list rb-container">
    <h2>{query.trim()?'Search results':'Browse all services and tools'}</h2>
    {groups.map(group=>{
      const matches=items.filter(item=>item.group===group);
      return matches.length ? <div key={group}><h3>{group}</h3><div>{matches.map(item=><Destination item={item} key={item.path}/>)}</div></div> : null;
    })}
  </section>;
}

export function SocialProof() {
  return <div className="rb-website rb-social-proof" lang="en"><GoogleReviews/><ClientSection/></div>;
}
