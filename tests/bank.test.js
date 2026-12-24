'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {terms,solve}=require('./solve'),B=require('../src/bank');
function blanks(en){return en.replace(/(\d+) (?:d\.p\.|decimal places)/g,'').replace('2+ ion','positive ion').replace('2 million','200 ten-thousands')}
test('1000 unique bilingual prompts, four distinct choices, skill tags and scope',()=>{
 const en=new Set(),zh=new Set(),codes=new Set(),seen=new Set();
 for(let i=0;i<1000;i++){
  const q=B.get(i);
  assert.equal(i,q.id);assert.equal(q.unit,Math.floor(i/100));assert.equal(q.advanced,i%100>=80);
  assert.ok(q.en&&q.zh&&q.why&&q.topic&&q.revision&&q.syllabus);
  assert.match(q.code,/^W[A-Z]{2}1[12]-\d{3}$/);
  assert.doesNotMatch(JSON.stringify(q),/undefined|null|"Infinity"|\bNaN\b|\+\s*[-−]\s*\d|□|<img|shown below|refer to.*figure/i);
  assert.doesNotMatch(q.zh,/正确答案|正确选项|答案为|正确的是 [ABCD]/);
  assert.deepEqual(terms(blanks(q.en)).sort(),terms(q.zh).sort(),'numerical inputs '+i);
  assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options.every(s=>typeof s==='string'&&s.length));
  assert.ok(q.correct>=0&&q.correct<4);
  assert.equal([0,1,2,3].filter(p=>B.validAnswer(i,p)).length,1);
  assert(!B.validAnswer(i,-1));assert(!B.validAnswer(i,'0'));
  en.add(q.en);zh.add(q.zh);codes.add(q.code);seen.add(q.unit+'-'+q.family)
 }
 assert.equal(seen.size,140);
 for(const s of [en,zh,codes])assert.equal(s.size,1000);
 assert.throws(()=>B.get(-1));assert.throws(()=>B.get(1000));
});
for(let unit=0;unit<10;unit++)test('Independent solution from the English stem of '+B.UNITS[unit].paper+' · 80+20',()=>{
 let n=0,alternatives=0;
 for(let i=unit*100;i<(unit+1)*100;i++){
  const q=B.get(i);
  const result=solve(q.en,q.unit,q.family);
  const places=q.en.match(/(\d) (?:d\.p\.|decimal places)/);
  const ans=q.options[q.correct],desc=q.code+' '+q.en;
  if(typeof result==='number'){
   assert.ok(Number.isFinite(result));
   const num=v=>parseFloat(v),candidate=places?Number(result.toFixed(+places[1])):result;
   assert.ok(Math.abs(candidate-num(ans))<.0000501,desc+'  expected '+candidate+' got '+ans);
   assert.equal(q.options.filter(s=>Math.abs(num(s)-candidate)<.0000501).length,1,desc);
   if(places)for(const option of q.options)assert.equal(num(option).toFixed(+places[1]),option.split(' ')[0]);
   assert.equal(new Set(q.options.map(z=>z.replace(/^-?\d+(\.\d+)?/,''))).size,1);
   n++
  }else{assert.equal(result,ans);alternatives++}
 }
 assert.equal(n+alternatives,100);
});
test('Single unit, mixed unit, and two-player draws are reproducible and distinct',()=>{
 for(let i=0;i<1000;i++){
  const units=i%2?[i%10]:[0,1,2,5,8];
  const ids=B.queue(units,i);
  assert.deepEqual(ids,B.queue(units,i));
  assert.equal(new Set(ids.map(id=>{let q=B.get(id);return typeof id==='number'?q.topic:id})).size,4);
  assert.ok(ids.every(id=>units.includes(B.get(id).unit)&&!B.get(id).advanced));
  const item=B.get(B.draw(units,i,true,ids));
  assert.ok(item.advanced&&units.includes(item.unit))
 }
 assert.deepEqual(B.clean([-1]),B.ALL);assert(!B.validUnits([1,1]));assert(!B.validUnits(['1']));
});
test('6 subjects, 33 stable AS/A2 unit IDs; every imported row can be drawn and checked in its unit',()=>{
 assert.equal(B.subjects.length,6);assert.equal(B.ALL.length,33);
 assert.deepEqual(B.UNITS.slice(0,10).map(u=>u.tag),['math-P1','math-P2','physics-U1','physics-U2','chem-U1','chem-U2','acc-U1','acc-U2','econ-U1','econ-U2']);
 const rows=require('../src/ial-extra.json');
 for(const u of B.UNITS){
  const pending=new Set(rows.filter(row=>row.unit===u.tag).map(row=>'ial:'+row.id));
  for(let seed=0;seed<10000&&pending.size;seed++)pending.delete(B.draw([u.id],seed,false));
  assert.equal(pending.size,0,u.tag+' unreachable questions');
  if(u.normal.length){
   const ids=B.queue([u.id],1);
   assert.equal(new Set(ids).size,Math.min(4,u.normal.length));
   assert.equal(B.unitOf(B.draw([u.id],1,true)),u.id);
  }
 }
 for(const row of rows){
  const id='ial:'+row.id,q=B.get(id);
  assert.equal(B.UNITS[q.unit].tag,row.unit);
  assert.equal(q.options[q.correct],row.options[0]);
  assert.deepEqual(q.options.slice().sort(),row.options.slice().sort());
  assert.equal([0,1,2,3].filter(i=>B.validAnswer(id,i)).length,1);
 }
});
