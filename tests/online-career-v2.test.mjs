import test from 'node:test';
import assert from 'node:assert/strict';
import {newCareer,applyCareerAction,catalog} from '../server/game-rules.mjs';

test('carreira online começa uma vez com caixa único de 500 mil',()=>{
  const career=newCareer();
  assert.equal(career.cash,500000);
  assert.equal(career.inventory.length,3);
  assert.equal(career.day,1);
  assert.ok(catalog.length>=190);
});

test('compra e avanço alteram somente a cópia confirmada pelo servidor',()=>{
  const original=newCareer();
  const next=applyCareerAction(original,'buy',{carId:4,plan:'cash'});
  assert.equal(original.cash,500000);
  assert.equal(original.inventory.length,3);
  assert.ok(next.cash<500000);
  assert.equal(next.inventory.length,4);
  const day=applyCareerAction(next,'advance');
  assert.equal(day.day,2);
  assert.ok(day.cash<next.cash);
});

test('ação desconhecida e compra sem saldo são rejeitadas',()=>{
  const s=newCareer();
  assert.throws(()=>applyCareerAction(s,'setCash',{cash:9999999}),/não reconhecida/);
  s.cash=0;
  assert.throws(()=>applyCareerAction(s,'buy',{carId:4,plan:'cash'}),/Saldo insuficiente/);
});

test('cadastro e negociação aplicam as regras do servidor',()=>{
  const s=newCareer();
  assert.throws(()=>applyCareerAction(s,'start',{company:'contato@teste.com',player:'Teste',logo:'atlas'}));
  const started=applyCareerAction(s,'start',{company:'Aurora Motors',player:'Jogador Teste',logo:'atlas'});
  assert.equal(started.playerName,'Jogador Teste');
  assert.equal(started.company,'Aurora Motors');
  const offer=started.offers[0];
  const asked=applyCareerAction(started,'askClient',{offerId:offer.id,topic:'budget'});
  assert.ok(asked.offers.find(o=>o.id===offer.id).asked.includes('budget'));
});

test('fornecedor, equipe e oficina usam o mesmo caixa',()=>{
  let s=newCareer();
  const employee=globalThis.EmployeeSystem.available()[0];
  s=applyCareerAction(s,'hire',{employeeId:employee.id});
  assert.ok(s.staff.includes(employee.id));
  s=applyCareerAction(s,'workshop');
  assert.equal(s.facility.workshop,true);
  const market=globalThis.VehicleMarket;
  const available=catalog.filter(c=>c.category==='popular').map(c=>({c,q:market.quote(s,c,'popular','sea')})).find(x=>x.q.available&&x.q.total<s.cash);
  assert.ok(available,'deve existir um lote popular acessível');
  const cash=s.cash;
  s=applyCareerAction(s,'marketBuy',{carId:available.c.id,source:'popular',plan:'cash',shipping:'sea',key:available.q.key});
  assert.ok(s.cash<cash);
  assert.equal(s.inventory.length,4);
});
