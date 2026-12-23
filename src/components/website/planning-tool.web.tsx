import { useState } from 'react';

export function PlanningTool({slug}:{slug:string}) {
  const [word,setWord]=useState('');
  const [values,setValues]=useState<string[]>([]);
  if(slug==='business-name-generator'||slug==='logo-maker'){
    const logo=slug==='logo-maker';
    const initials=word.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3);
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" rx="56" fill="#164fd7"/><text x="120" y="149" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="74" fill="white">'+initials+'</text></svg>';
    const image='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    return <section className="rb-plan"><label>{logo?'Initials (A–Z, 0–9)':'Root word'}<input maxLength={logo?3:32} value={word} onChange={e=>setWord(e.target.value)}/></label>
      {logo ? initials && <a download="monogram.svg" href={image}><img width={120} height={120} alt={initials+' monogram'} src={image}/> Download SVG</a> :
      word.trim() && <ul>{['Works','Studio','Collective','Labs','House'].map(end=><li key={end}>{word.trim()} {end}</li>)}</ul>}</section>;
  }
  const models:Record<string,[string[],string,(a:number,b:number,c:number)=>number]>={
    'gst-interest-calculator':[['Outstanding tax (₹)','Annual rate (%)','Days late'],'Tax × rate ÷ 100 × days ÷ 365',(a,b,c)=>a*b*c/36500],
    'tds-interest-calculator':[['TDS (₹)','Monthly rate (%)','Chargeable months'],'TDS × rate ÷ 100 × months',(a,b,c)=>a*b*c/100],
    'ppf-calculator':[['Yearly deposit (₹)','Annual rate (%)','Years (1–100)'],'Add each deposit before compounding annually',(a,b,c)=>{
      let balance=0;
      for(let i=0;i<c;i++)balance=(balance+a)*(1+b/100);
      return balance;
    }],
    'authorised-share-capital-calculator':[['Number of shares','Face value (₹)'],'Shares × face value',(a,b)=>a*b],
    'mca-and-roc-fee-calculator':[['MCA fee (₹)','Stamp duty (₹)','Other costs (₹)'],'Sum of your supplied costs',(a,b,c)=>a+b+c]
  };
  const [labels,formula,compute]=models[slug];
  const [a,b,c]=values.map(Number);
  const valid=labels.every((label,i)=>values[i]?.trim() && Number(values[i])>=0 &&
    (!/Days|months|Years|shares/.test(label)||Number.isInteger(Number(values[i])))) &&
    (slug!=='ppf-calculator'||(c>0&&c<=100));
  const result=valid?compute(a,b,c):NaN;
  return <section className="rb-plan">{labels.map((label,i)=><label key={label}>{label}
    <input type="number" min="0" step="any" value={values[i]||''} onChange={event=>{
      const next=values.slice();next[i]=event.target.value;setValues(next);
    }}/></label>)}<p>{formula}</p>
    <output>{Number.isFinite(result)?'Illustrative total ₹'+result.toLocaleString('en-IN',{maximumFractionDigits:2}):'Enter valid amounts and whole period or share counts.'}</output>
    <p>Uses your inputs only. Check applicable rates and limits with the authority before relying on this estimate.</p>
  </section>;
}
