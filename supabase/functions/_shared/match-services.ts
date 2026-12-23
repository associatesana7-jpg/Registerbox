type Entry = { group: string; path: string; title: string; alias: string };

export function normalize(value: string) {
  return value.toLowerCase().replace(/bengaluru/g, 'bangalore').replace(/licence/g,'license')
    .replace(/trade mark/g,'trademark').replace(/regist(?:eration|artion|raton|ration)/g,'registration')
    .replace(/[^a-z0-9]+/g,' ').trim();
}

// Build once per browser session or warm edge worker. Short acronyms need exact spelling.
export function createFinder(items: Entry[]) {
  const index = items.map(item => {
    const terms = [item.title, ...item.alias.split(',')].map(normalize).filter(Boolean);
    const text = terms.join(' ');
    return {item,terms,text,compact:text.replaceAll(' ','')};
  });
  return (input: string, limit = 10) => {
    const query = normalize(input.slice(0,120));
    if (!query) return index.slice(0,limit).map(row=>row.item);
    const intent = query.replace(/^(how do i apply for |help with |documents required for |fees for |online |how to use |free online |find )/,'');
    const compact = query.replaceAll(' ','');
    const words = query.split(' ').filter(word=>!noise.has(word));
    return index.map(({item,terms,text,compact:flat}) => {
      const score = terms[0] === query ? 8 : terms[0]===intent ? 7.8 : terms.includes(query) || terms.includes(intent) ? 7 :
        terms[0].startsWith(query) ? 6 : terms.some(t=>t.startsWith(query)) ? 5 :
        flat.includes(compact) ? 4 : words.length && words.every(w=>text.includes(w)) ?
          (words.every(w=>terms[0].includes(w)) ? 3 : 2) : 0;
      return {item,score};
    }).filter(r=>r.score).sort((a,b)=>b.score-a.score).slice(0,limit).map(r=>r.item);
  };
}
const noise = new Set('how do i get a an the to apply for online in india near me help with cost fees price documents required process service services consultant bangalore delhi mumbai hyderabad chennai pune'.split(' '));
