'use strict';
// Strict CSV reader supports quoted commas and escaped quotes.
function parseCSV(text) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (lines.length > 20001) throw Error('Limit the file to 20,000 events.');
  function fields(line) {
    const out = [];
    let m;
    const part = /(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/y;
    do {
      m = part.exec(line);
      if (!m) throw Error('Check CSV quotes. Each event must fit on one line.');
      out.push((m[1] ?? m[2]).replaceAll('""','"').trim());
    } while (m[3]);
    return out;
  }
  const head = fields(lines.shift()).map(x=>x.toLowerCase());
  const cols = ['case_id','activity','timestamp'].map(x=>head.indexOf(x));
  if (cols.includes(-1) || new Set(head).size !== head.length)
    throw Error('Use unique headings including case_id, activity and timestamp.');
  const groups = new Map();
  lines.forEach((line,i)=>{
    if (!line.trim()) return;
    const data = fields(line);
    const [id,name,stamp] = cols.map(j=>data[j]);
    if (data.length !== head.length || !id || !name || name.length>80 || id.length>80)
      throw Error('Check ID, activity and column count on row '+(i+2));
    const t = Date.parse(stamp);
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(stamp) ||
        !Number.isFinite(t) || new Date(t).toISOString().slice(0,19)!==stamp.slice(0,19))
      throw Error('Use UTC times like 2026-01-05T08:00:00Z on row '+(i+2));
    if (!groups.has(id)) groups.set(id,[]);
    groups.get(id).push({name,t});
  });
  if (groups.size<2 || groups.size>1500) throw Error('Provide 2 to 1,500 cases.');
  return groups;
}

const sum = a=>a.reduce((s,x)=>s+x,0);
function median(a) {
  const b=[...a].sort((x,y)=>x-y);
  return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;
}
function mine(text) {
  const cases=[], links=new Map(), paths=new Map();
  for (const [id,events] of parseCSV(text)) {
    events.sort((a,b)=>a.t-b.t);
    if (events.length<2) throw Error('Every case needs at least two events.');
    const names=events.map(e=>e.name);
    const path=JSON.stringify(names);
    if (!paths.has(path)) paths.set(path,{names,count:0});
    paths.get(path).count++;
    const steps=events.slice(1).map((event,i)=>{
      const from=events[i].name, to=event.name;
      const h=(event.t-events[i].t)/3600000;
      if (!h) throw Error('Events in the same case must have distinct timestamps.');
      const key=JSON.stringify([from,to]);
      if (!links.has(key)) links.set(key,{key,from,to,hours:[]});
      links.get(key).hours.push(h);
      return {key,h};
    });
    const hours=sum(steps.map(s=>s.h));
    const repeats=names.length-new Set(names).size;
    cases.push({id,events,steps,hours,repeats,path,
      features:[hours,Math.max(...steps.map(s=>s.h)),repeats,names.length,0]});
  }
  for (const c of cases) c.features[4]=-Math.log(paths.get(c.path).count/cases.length);
  const edges=[...links.values()].map(e=>({...e,total:sum(e.hours),typical:median(e.hours)}))
    .sort((a,b)=>b.total-a.total);
  const variants=[...paths.values()].sort((a,b)=>b.count-a.count);
  fit(cases);
  return {cases,edges,variants,median:median(cases.map(c=>c.hours))};
}

// Standardised case features, then mean distance to the five nearest peers.
function fit(cases) {
  const n=cases.length;
  const scales=cases[0].features.map((_,j)=>{
    const col=cases.map(c=>c.features[j]), mean=sum(col)/n;
    return Math.sqrt(sum(col.map(x=>(x-mean)**2))/n)||1;
  });
  for (const c of cases) c.x=c.features.map((v,j)=>v/scales[j]);
  const k=Math.min(5,n-1);
  for (const c of cases) {
    const near=[];
    for (const p of cases) {
      if (p===c) continue;
      const d=distance(c,p);
      if (near.length<k || d<near[k-1]) {
        near.push(d);
        near.sort((a,b)=>a-b);
        if (near.length>k) near.pop();
      }
    }
    c.raw=sum(near)/k;
  }
  const largest=Math.max(...cases.map(c=>c.raw))||1;
  for (const c of cases) c.base=c.raw/largest;
}
function distance(a,b) {
  let d=0;
  for (let i=0;i<a.x.length;i++) d+=(a.x[i]-b.x[i])**2;
  return Math.sqrt(d);
}

// Kernel-weighted feedback changes the priority of similar unreviewed cases.
function rank(cases,labels) {
  const known=cases.filter(c=>labels.has(c.id));
  return cases.filter(c=>!labels.has(c.id)).map(c=>{
    let votes=0,weight=1;
    for (const p of known) {
      const w=Math.exp(-(distance(c,p)**2) / 8);
      votes+=w*labels.get(p.id);
      weight+=w;
    }
    return {...c,priority:c.base+votes/weight};
  }).sort((a,b)=>b.priority-a.priority);
}
function scenario(data,key,fraction) {
  return median(data.cases.map(c=>c.hours-fraction*sum(c.steps.filter(s=>s.key===key).map(s=>s.h))));
}
if(typeof module!=='undefined') module.exports={mine,rank,scenario,median};
