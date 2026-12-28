const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../engine.js');
require('../customers.js');
require('../employees.js');
require('../market.js');
const F=require('../facilities.js');
const cat=[1,2,3].map(id=>({id,brand:'Marca',name:'Modelo '+id,year:2020,engine:'1.0',base:100000,category:'sport',fuel:'Gasolina'}));
function fresh(){const s=E.create(cat);s.cash=1000000;return s;}
test('ampliações aumentam seis vagas e o segundo andar abre na terceira',()=>{
 const s=fresh();assert.equal(s.capacity,6);assert.equal(F.expand(s),null);assert.equal(s.capacity,12);assert.match(F.floor(s,s.inventory[0].uid,2),/terceira/);F.expand(s);F.expand(s);assert.equal(F.floor(s,s.inventory[0].uid,2),null);assert.equal(s.inventory[0].floor,2);
});
test('oficina, reparo e revisão cobram e alteram o veículo',()=>{
 const s=fresh(),it=s.inventory[0];it.condition=58;it.problem=true;it.findings=['Desgaste'];assert.equal(F.workshop(s),null);const before=s.cash;assert.equal(F.service(s,cat,it.uid,'repair'),null);assert.equal(it.condition,100);assert.equal(it.problem,false);assert.ok(s.cash<before);assert.equal(F.service(s,cat,it.uid,'review'),null);assert.ok(it.serviceDay===s.day);
});
test('tuning exige área própria, soma valor ao patrimônio e agrada entusiasta',()=>{
 const s=fresh(),it=s.inventory[0];assert.match(F.tune(s,cat,it.uid,'engine'),/Adquira/);F.workshop(s);F.tuningBay(s);const w=E.worth(s,cat),cost=E.round(cat[0].base*F.tuneParts.engine.cost);assert.equal(F.tune(s,cat,it.uid,'engine'),null);assert.equal(E.worth(s,cat),E.round(w-cost+it.tuningValue));assert.equal(it.tuning.engine,true);assert.ok(it.tuningEnthusiasm>0);assert.match(F.tune(s,cat,it.uid,'engine'),/já foi instalada/);
});
test('encomenda de peça chega após dois dias e instala sem segunda cobrança',()=>{
 const s=fresh(),it=s.inventory[0];F.workshop(s);F.tuningBay(s);
 const before=s.cash;assert.equal(F.orderPart(s,cat,it.uid,'wheels'),null);assert.ok(s.cash<before);
 assert.match(F.tune(s,cat,it.uid,'wheels'),/Aguarde/);E.advance(s,cat);assert.equal(s.partOrders[0].status,'shipping');
 E.advance(s,cat);assert.equal(s.partOrders[0].status,'ready');const cash=s.cash;
 assert.equal(F.tune(s,cat,it.uid,'wheels'),null);assert.equal(s.cash,cash);assert.equal(it.tuning.wheels,true);
});
