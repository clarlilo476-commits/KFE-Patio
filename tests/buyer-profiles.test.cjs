const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../engine.js'),N=require('../negotiation.js');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('catalog.js','utf8'),ctx);
const cat=ctx.window.CATALOG;
function fresh(){const s=E.create(cat);s._catalog=cat;N.ensure(s,cat);return s;}
test('perfis antigos recebem conhecimento e perguntas sem perder propostas',()=>{
  const s=fresh(),o=s.offers[0],price=o.price;delete o.profile.buyerLabel;delete o.profile.knowledge;delete o.profile.behavior;
  N.ensure(s,cat);assert.ok(o.profile.buyerLabel);assert.ok(o.profile.knowledge);assert.equal(o.price,price);
  assert.equal(N.ask(s,o.id,'details'),null);assert.ok(N.validOffer(o));assert.equal(o.rounds,0);
});
test('cliente cuidadoso pode pedir desconto com alta aceitação',()=>{
  const s=fresh(),o=s.offers[0];o.profile.behavior='careful';o.maxPrice=o.price*1.3;
  const original=o.price;let found=false;
  for(let seed=1;seed<100&&!found;seed++){
    s.seed=seed;const snapshot=JSON.stringify(o);
    const result=N.counter(s,cat,o.id,N.current(o));
    if(o.discountAsked){assert.equal(result.status,'counter');assert.ok(o.price<original);found=true;}
    else Object.assign(o,JSON.parse(snapshot));
  }
  assert.ok(found);
});
test('perguntas sobre carros variam entre compradores',()=>{
  const s=fresh(),answers=new Set();
  for(let i=0;i<15;i++){const o={...s.offers[0],id:'test-'+i,asked:[],history:[],profile:{...s.offers[0].profile,knowledge:'Avançado'}};s.offers=[o];N.ask(s,o.id,'car');answers.add(o.history.at(-1).text);}
  assert.ok(answers.size>=5);
});
test('colecionadores valorizam clássicos conservados e entusiastas valorizam esportivos',()=>{
  const s=fresh(),o=s.offers[0],it=s.inventory.find(i=>i.uid===o.uid);
  const classic=cat.find(c=>c.category==='classic'),sport=cat.find(c=>c.category==='sport');
  it.carId=classic.id;it.condition=95;o.profile.behavior='collector';
  const terms=N.current(o),collector=N.review(s,cat,o,terms).ceiling;
  o.profile.behavior='practical';assert.ok(collector>N.review(s,cat,o,terms).ceiling);
  it.carId=sport.id;o.profile.behavior='enthusiast';
  const enthusiast=N.review(s,cat,o,terms).ceiling;
  it.condition=65;assert.ok(enthusiast>N.review(s,cat,o,terms).ceiling);
  it.carId=classic.id;it.condition=95;assert.equal(N.review(s,cat,o,terms).ceiling,o.maxPrice);
});
