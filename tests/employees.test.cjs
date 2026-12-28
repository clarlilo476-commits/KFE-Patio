const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../engine.js');
require('../customers.js');
const S=require('../employees.js');
test('catálogo tem 256 profissionais, cinco habilidades e 32 vagas a cada seis horas',()=>{
 assert.equal(S.employees.length,256);
 for(const p of S.employees){assert.ok(['Vendedor','Secretário','Mecânico'].includes(p.category));assert.equal(Object.keys(p.skills).length,5);for(const n of Object.values(p.skills))assert.ok(n>=0&&n<=100);}
 assert.equal(S.available(0).length,32);assert.equal(S.available(6*60*60*1000).length,32);assert.notDeepEqual(S.available(0).map(x=>x.id),S.available(6*60*60*1000).map(x=>x.id));
});
test('treinamento exige contratação e cobra uma única vez',()=>{
 const cat=[1,2,3].map(id=>({id,brand:'Marca',name:'Modelo '+id,year:2020,engine:'1.0',base:10000,category:'popular',fuel:'Flex'}));const s=E.create(cat),p=S.employees[10];s.staff=[p.id];const before=s.cash;assert.equal(S.train(s,p.id),null);assert.ok(s.cash<before);assert.equal(s.employeeGrowth[p.id],2);assert.equal(S.current(p,s).overall,p.level+2);
});
test('novos funcionários recebem salário atualizado e meta paga bônus uma vez',()=>{
 const cat=[1,2,3].map(id=>({id,brand:'Marca',name:'Modelo '+id,year:2020,engine:'1.0',base:10000,category:'popular',fuel:'Flex'}));
 const s=E.create(cat),p=S.employees.find(x=>x.id.startsWith('employee-')&&x.category==='Vendedor');s.staff=[p.id];
 assert.equal(S.raise(s,p.id),null);assert.ok(S.dailySalary(s,p.id)>p.salary);
 const cash=s.cash;E.advance(s,cat);assert.equal(s.cash,E.round(cash-s.inventory.length*35-S.dailySalary(s,p.id)));
 assert.equal(S.setGoal(s,p.id),null);s.staffStats={[p.id]:{deals:3,margin:3000}};const before=s.cash;S.recordSale(s,p.id);
 assert.equal(s.cash,E.round(before-S.dailySalary(s,p.id)*3));assert.equal(s.employeeGoals[p.id],undefined);
});
