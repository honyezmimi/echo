'use strict';
const $=id=>document.getElementById(id);
const hours=h=>Number(h.toFixed(2))+' h';
const percent=x=>Math.round(x*100)+'%';
function node(tag,text,cls=''){
  const n=document.createElement(tag);
  n.textContent=text;
  n.className=cls;
  return n;
}
let data,edge,variant,selected,page,visible,expanded,source;
const labels=new Map(),history=[];
function start(text,name){
  if(text.length>3000000) throw Error('Use a CSV up to 3 MB.');
  data=mine(text);
  source=name;
  edge=data.edges[0]; variant=data.variants[0]; expanded=false;
  labels.clear();history.length=0;
  $('dashboard').hidden=false;
  $('importer').close();
  $('cut').value=25;
  $('source').textContent=source;
  $('title').textContent=name.startsWith('Synthetic')?'Purchase approvals':'Process overview';
  const repeated=data.cases.filter(c=>c.repeats).length;
  $('metrics').replaceChildren();
  for(const [title,value] of [['Cases',data.cases.length],['Median duration',hours(data.median)],
    ['Distinct routes',data.variants.length],['With repeated steps',repeated]]){
    const metric=node('div',title);
    metric.append(node('strong',value));$('metrics').append(metric);
  }
  $('note').textContent='';
  routes();handovers();filter(0,false);
}
function routes(){
  $('paths').replaceChildren();
  for(const v of data.variants.slice(0,expanded?undefined:5)){
    const line=node('button','','route'+(v===variant?' chosen':''));
    const trail=node('div','','trail');
    const seen=new Set();
    for(const name of v.names){
      if(trail.childNodes.length)trail.append(' → ');
      trail.append(node('span',name,seen.has(name)?'repeat':''));
      seen.add(name);
    }
    line.append(node('b',percent(v.count/data.cases.length)),trail);
    line.onclick=()=>{variant=v;routes();filter(1,true)};
    $('paths').append(line);
  }
  $('more').hidden=data.variants.length<=5;
  $('more').textContent=expanded?'Show top five':'Show all routes';
}
function handovers(){
  $('edges').replaceChildren();
  for(const e of data.edges){
    const row=node('button','','edge'+(edge===e?' chosen':''));
    const track=node('div','','track'),bar=node('div','');
    bar.style.width=percent(e.total/data.edges[0].total);track.append(bar);
    row.append(node('b',e.from+' → '+e.to),track,node('span',e.hours.length+' events'),node('span',hours(e.total)+' total'));
    row.onclick=()=>{edge=e;handovers();if($('filter').selectedIndex===2)filter(2,false);$('focus').scrollIntoView({block:'center'})};
    $('edges').append(row);
  }
  $('focus').textContent=edge.from+' → '+edge.to;
  $('explain').textContent=hours(edge.typical)+' median gap across '+edge.hours.length+' transitions. '+
    percent(edge.total/sum(data.edges.map(e=>e.total)))+' of all recorded time.';
  $('pilot').textContent='Pilot idea for '+edge.from+' → '+edge.to+
    ' — Review the longest gaps with the process owner. Test a reminder after '+hours(edge.typical)+
    ' and compare median duration and repeat rates with a similar group before expanding.';
  simulate();
}
function simulate(){
  $('pct').textContent=$('cut').value+'%';
  $('impact').textContent=hours(data.median)+' → '+hours(scenario(data,edge.key,$('cut').value/100));
}
function filter(index,scroll){
  $('filter').selectedIndex=index;
  $('query').value='';
  page=0;queue();
  if(scroll)$('review').scrollIntoView();
}
function queue(){
  const mode=$('filter').selectedIndex,search=$('query').value.trim().toLowerCase();
  const route=JSON.stringify(variant.names);
  visible=rank(data.cases,labels).filter(c=>c.id.toLowerCase().includes(search) &&
    (mode===0 || (mode===1?c.path===route:c.steps.some(s=>s.key===edge.key))));
  page=Math.min(page,Math.max(0,Math.ceil(visible.length/6)-1));
  $('learn').textContent=labels.size+' reviewed · '+visible.length+' matches. Higher scores get reviewed first. '+
    (mode===2?edge.from+' → '+edge.to:mode===1?variant.names.join(' → '):'');
  $('page').textContent=visible.length?(page+1)+' / '+Math.ceil(visible.length/6):'No matches';
  $('back').disabled=!page;$('next').disabled=(page+1)*6>=visible.length;
  choose(visible[page*6]);
}
function choose(c){
  selected=c;
  $('queue').replaceChildren();
  for(const item of visible.slice(page*6,page*6+6)){
    const btn=node('button','','ticket'+(item===c?' chosen':''));
    btn.append(node('b',item.id),node('span',hours(item.hours)),node('span','Priority '+Math.round(item.priority*100)));
    btn.onclick=()=>choose(item);
    $('queue').append(btn);
  }
  $('undo').disabled=!history.length;
  $('normal').disabled=$('flag').disabled=!c;
  const panel=$('case');
  panel.replaceChildren();
  if(!c){panel.append(node('p','No unreviewed cases match. Change filters or undo a review.'));return}
  panel.append(node('h2',c.id),node('p',hours(c.hours)+' elapsed · '+c.repeats+' repeated steps · Longest gap '+hours(c.features[1])),
    node('p','Peer distance index '+Math.round(c.base*100)+' → Review priority '+Math.round(c.priority*100)));
  c.events.forEach((e,i)=>{
    const row=node('div',e.name,'step');
    row.append(node('span',new Date(e.t).toISOString().slice(0,19).replace('T',' ')+(i?' · +'+hours(c.steps[i-1].h):'')));
    panel.append(row);
  });
  panel.scrollTop=0;
}
function feedback(value){
  const id=selected.id;
  labels.set(id,value);history.push(id);
  $('note').textContent=id+(value>0?' marked for investigation.':' marked expected.')+' Similar cases moved '+(value>0?'up':'down')+' in score.';
  page=0;queue();
}
$('flag').onclick=()=>feedback(1);
$('normal').onclick=()=>feedback(-1);
$('undo').onclick=()=>{labels.delete(history.pop());$('note').textContent='Last review undone.';queue()};
$('clear').onclick=()=>{labels.clear();history.length=0;page=0;$('note').textContent='Original ranking restored.';queue()};
$('query').oninput=()=>{page=0;queue()};
$('filter').onchange=()=>filter($('filter').selectedIndex,false);
$('inspect').onclick=()=>filter(2,true);
$('back').onclick=()=>{page--;queue()};
$('next').onclick=()=>{page++;queue()};
$('more').onclick=()=>{expanded=!expanded;routes()};
$('cut').oninput=simulate;
$('open').onclick=()=>{$('warning').textContent='';$('file').value='';$('paste').value='';$('importer').showModal()};
function read(text){
  try{start(text,'Imported CSV · Local session');$('paste').value='';$('file').value=''}
  catch(e){$('warning').textContent=e.message}
}
$('load').onclick=()=>read($('paste').value);
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file)return;
  if(file.size>3000000){$('warning').textContent='Use a file up to 3 MB.';return}
  try{read(await file.text())}catch{$('warning').textContent='Cannot read that file.'}
};
$('report').onclick=()=>{
  const summary={source,cases:data.cases.length,medianHours:data.median,routes:data.variants,
    transitions:data.edges.map(({from,to,typical,total,hours})=>({from,to,medianHours:typical,totalHours:total,count:hours.length})),
    hypothetical:{from:edge.from,to:edge.to,reductionPercent:Number($('cut').value),
      medianHours:scenario(data,edge.key,$('cut').value/100)},
    reviews:Array.from(labels,([id,label])=>({id,label:label>0?'investigate':'expected'}))};
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(summary,null,2)],{type:'application/json'}));
  a.download='echo-findings.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
async function demo(){
  try{
    const response=await fetch('approvals.csv');
    if(!response.ok)throw Error();
    start(await response.text(),'Synthetic example · Procurement');
    $('error').textContent='';
  }catch{$('error').textContent='Sample unavailable. Serve this folder over HTTP or import a CSV.'}
}
$('sample').onclick=demo;
demo();
