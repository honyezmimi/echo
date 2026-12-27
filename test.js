const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mine,rank,scenario}=require('./docs/engine');
const sample=require('fs').readFileSync('docs/approvals.csv','utf8');
const d=mine(sample);
const csv='case_id,activity,timestamp\na,End,2026-01-01T02:00:00Z\na,"Start, here",2026-01-01T01:00:00Z\nb,End,2026-01-01T02:00:00Z\nb,"Start, here",2026-01-01T01:00:00Z';
test('reconstructs the fictional routes and repeats',()=>{
  assert.deepEqual(d.variants.map(x=>x.count),[82,20,14,4]);
  assert.equal(d.cases.filter(x=>x.repeats).length,24);
  assert.equal(d.median,26);
});
test('edge time totals reconcile',()=>{
  assert.equal(d.edges.reduce((a,e)=>a+e.total,0),d.cases.reduce((a,c)=>a+c.hours,0));
  assert.equal(d.edges[0].total,2213);
});
test('scenario changes only matching gaps',()=>{
  assert.equal(scenario(d,d.edges[0].key,.25),20.875);
  assert.equal(scenario(d,'unknown',1),26);
});
test('CSV handles quoted commas, unordered timestamps and identical traces',()=>{
  const m=mine(csv);
  assert.equal(m.edges[0].from,'Start, here');
  assert.equal(m.median,1);
  assert.equal(m.cases[0].base,0);
});
test('rejects invalid timestamps, missing columns and collisions',()=>{
  for(const text of [csv.replace('01-01','02-30'),csv.replace('case_id','x'),csv.replace('02:','01:')])
    assert.throws(()=>mine(text));
});
test('feedback changes similar cases without corrupting evidence',()=>{
  const labels=new Map([['PO-1066',-1]]);
  const next=rank(d.cases,labels);
  assert.equal(next.length,119);
  assert.ok(next.find(c=>c.id==='PO-1001').priority<d.cases[0].base);
  assert.equal(rank(d.cases,new Map())[0].id,'PO-1066');
});
