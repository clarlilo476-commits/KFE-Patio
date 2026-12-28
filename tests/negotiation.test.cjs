const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const E=require('../engine.js'),N=require('../negotiation.js');
const scope={window:{}};
for(const f of ['catalog.js','assets-data.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),scope);
const cat=scope.window.CATALOG.map(c=>({...c,base:scope.window.ASSET_DATA[c.id]?.fipe?.value||c.base}));
function fresh(){const s=E.create(cat);s._catalog=cat;N.ensure(s,cat);return s;}

test('saves antigos recebem perfis sem mudar caixa, estoque, proposta ou sorteio',()=>{
  const s=E.create(cat),before={cash:s.cash,seed:s.seed,prices:s.offers.map(o=>o.price),stock:JSON.stringify(s.inventory)};
  N.ensure(s,cat);assert.equal(s.cash,before.cash);assert.equal(s.seed,before.seed);assert.deepEqual(s.offers.map(o=>o.price),before.prices);assert.equal(JSON.stringify(s.inventory),before.stock);
  const upgraded=JSON.stringify(s);N.ensure(s,cat);assert.equal(JSON.stringify(s),upgraded);assert.ok(s.offers.every(N.validOffer));
});
test('perguntas prontas revelam informação, não gastam rodadas e não se repetem',()=>{
  const s=fresh(),o=s.offers[0],seed=s.seed;assert.equal(N.ask(s,o.id,'budget'),null);assert.equal(o.rounds,0);assert.equal(o.history.length,3);assert.equal(s.seed,seed);assert.ok(N.ask(s,o.id,'budget'));assert.equal(o.history.length,3);
});
test('prévia e ajustes de rascunho não alteram a proposta nem o estado',()=>{
  const s=fresh(),o=s.offers[0],before=JSON.stringify(s),d=N.current(o);d.price+=1000;d.extras.revision=true;N.review(s,cat,o,d);N.review(s,cat,o,d);assert.equal(JSON.stringify(s),before);
});
test('orçamento inviável não mostra falsa chance de aceitação',()=>{
  const s=fresh(),o=s.offers[0];const review=N.review(s,cat,o,{...N.current(o),price:o.maxPrice*2});assert.equal(review.chance,0);
});
test('revisão e vendedor melhoram chance para cliente cuidadoso',()=>{
  const s=fresh(),o=s.offers[0];o.profile.focus='revision';const draft={...N.current(o),price:o.initialPrice*1.07};o.maxPrice=draft.price*1.3;
  const before=N.review(s,cat,o,draft).chance;draft.extras.revision=true;s.staff.push('seller');assert.ok(N.review(s,cat,o,draft).chance>before);
});
test('contraproposta inválida não consome rodada nem altera acordo',()=>{
  const s=fresh(),o=s.offers[0],before=JSON.stringify(s);const r=N.counter(s,cat,o.id,{...N.current(o),price:NaN});assert.ok(r.error);assert.equal(JSON.stringify(s),before);
});
test('cliente responde com contraproposta sem remover a negociação',()=>{
  const s=fresh(),o=s.offers[0];o.maxPrice=o.price*1.1;const cash=s.cash,r=N.counter(s,cat,o.id,{...N.current(o),price:o.maxPrice*1.1});assert.equal(r.status,'counter');assert.equal(s.offers[0],o);assert.equal(o.rounds,1);assert.equal(o.history.length,3);assert.equal(s.cash,cash);
});
test('quatro rodadas limitam a insistência e ainda permitem oferta vigente',()=>{
  const s=fresh(),o=s.offers[0];o.rounds=4;const before=JSON.stringify(s);assert.ok(N.counter(s,cat,o.id,N.current(o)).error);assert.equal(JSON.stringify(s),before);assert.equal(E.accept(s,cat,o.id),null);
});
test('cliente encerrado ou expirado não pode ser vendido',()=>{
  const s=fresh(),o=s.offers[0];o.closed=true;const cash=s.cash;assert.ok(E.accept(s,cat,o.id));assert.equal(s.cash,cash);o.closed=false;o.expires=0;assert.ok(N.counter(s,cat,o.id,N.current(o)).error);assert.ok(E.accept(s,cat,o.id));
});
test('entrada, prazo e benefícios negociados são usados uma vez na venda',()=>{
  const s=fresh(),o=s.offers[0],it=s.inventory.find(i=>i.uid===o.uid),c=cat.find(c=>c.id===it.carId),cash=s.cash,profit=s.profit;
  Object.assign(o,{type:'installment',price:50000,entryPercent:30,installments:9,payment:'Pix',extras:{revision:true,ipva:true}});
  const fees=E.round(c.base*.04);assert.equal(E.accept(s,cat,o.id),null);assert.equal(s.cash,E.round(cash+15000-fees));assert.equal(s.profit,E.round(profit+50000-it.cost-fees));assert.equal(s.receivables[0].remaining,35000);assert.equal(s.receivables[0].paymentsLeft,9);assert.equal(s.receivables[0].payment,'Pix');assert.equal(s.receivables[0].installment,E.round(35000/9));const snapshot=JSON.stringify(s);assert.ok(E.accept(s,cat,o.id));assert.equal(JSON.stringify(s),snapshot);
});
test('avaliação negociada da troca vira custo do carro recebido',()=>{
  const s=fresh(),o=s.offers[0],cash=s.cash;Object.assign(o,{type:'trade',tradeId:2,tradeValue:19000,price:50000,extras:{revision:false,ipva:false}});E.accept(s,cat,o.id);assert.equal(s.cash,cash+31000);assert.equal(s.inventory.at(-1).cost,19000);
});
test('prazo maior e entrada menor aumentam o risco estimado de parcelas',()=>{
  const s=fresh(),o=s.offers[0],c=cat[0];const short=E.saleTerms({...o,type:'installment',entryPercent:60,installments:3},c);const long=E.saleTerms({...o,type:'installment',entryPercent:20,installments:12},c);assert.ok(long.risk>short.risk);
});
test('variações de abertura acompanham cliente, carro e tipo de proposta',()=>{
  const s=fresh();for(let i=0;i<12;i++)s.offers.push({...s.offers[0],id:'variation-'+i,name:'Cliente '+i,negotiationVersion:undefined,type:['cash','installment','trade'][i%3],tradeId:2,tradeValue:18000});N.ensure(s,cat);const lines=s.offers.slice(3).map(o=>o.history[0].text);assert.ok(new Set(lines).size>=8);assert.ok(lines.every(line=>line.includes('Gol')));
});
test('abertura da troca identifica o veículo oferecido',()=>{
  const s=fresh(),template=s.offers[0];let found=false;
  for(let i=0;i<100;i++){
    const o={...template,id:'trade-name-'+i,type:'trade',tradeId:39,tradeValue:18000,negotiationVersion:undefined};
    s.offers.push(o);N.ensure(s,cat);
    if(o.type==='trade'){assert.match(o.history[0].text,new RegExp(cat.find(c=>c.id===39).brand+' '+cat.find(c=>c.id===39).name));assert.doesNotMatch(o.history[0].text,/Uno/);found=true;break;}
  }
  assert.ok(found,'ao menos um comprador manteve a troca');
});
test('perfil importado malformado é rejeitado',()=>{
  const s=fresh();assert.equal(N.validOffer(null),false);s.offers[0].history=[{speaker:'script',text:'invalid'}];assert.equal(N.validOffer(s.offers[0]),false);
});
