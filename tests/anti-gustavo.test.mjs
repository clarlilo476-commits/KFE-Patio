import test from 'node:test';
import assert from 'node:assert/strict';
import {newCareer,applyCareerAction,catalog} from '../server/game-rules.mjs';

const E=globalThis.GameEngine;
const M=globalThis.VehicleMarket;
const R=globalThis.PatioReputation;
const A=globalThis.AntiGustavo;
const car=id=>catalog.find(c=>c.id===id);

test('esportivos, raros e Ferrari exigem reputação, vendas, estrutura e capacidade financeira',()=>{
 const s=newCareer();s.cash=10_000_000;s.profit=2_000_000;
 assert.match(A.access(s,car(26),200_000,'sport'),/reputação 70/);
 assert.equal(A.access(s,car(26),200_000,'imported'),null);
 s.reputation=70;s.sales=3;
 assert.equal(A.access(s,car(26),200_000,'sport'),null);
 assert.match(A.access(s,car(61),100_000,'classic'),/reputação 80/);
 assert.match(A.access(s,car(34),500_000,'imported'),/reputação 90/);
 s.reputation=90;s.sales=12;
 assert.match(A.access(s,car(34),500_000,'imported'),/ampliações/);
 s.facility={expansions:3,workshop:true,tuningBay:false};
 assert.equal(A.access(s,car(34),500_000,'imported'),null);
 assert.match(A.access(s,car(33),500_000,'imported'),/reputação 95/);
 s.reputation=95;s.sales=20;
 assert.equal(A.access(s,car(33),500_000,'imported'),null);
 s.profit=0;
 assert.match(A.access(s,car(26),200_000,'imported'),/lucro acumulado/);
 s.profit=2_000_000;s.cash=100_000;
 assert.match(A.access(s,car(26),10_000_000,'imported'),/patrimônio líquido/);
});

test('o limite de dívidas financiadas vale também para carros populares',()=>{
 const s=newCareer();s.loans=[{remaining:200_000}];
 assert.match(A.access(s,car(4),100_000,'popular','installment',catalog),/35%/);
});

test('loja esportiva renova com estoque escasso; campanha custa dinheiro e atrai por sete dias',()=>{
 const s=newCareer();s.reputation=95;s.sales=25;s.cash=10_000_000;s.profit=10_000_000;s.facility={expansions:3,workshop:true,tuningBay:false};
 const sports=catalog.filter(c=>c.category==='sport');
 const available=sports.filter(c=>M.listing(s,c,'sport',0).available).length;
 assert.ok(available>=5&&available<=28,`${available} de ${sports.length} disponíveis`);
 const before=s.cash,rep=s.reputation;
 const advertised=applyCareerAction(s,'marketing',{tier:'premium'});
 assert.equal(advertised.cash,before-150_000);
 assert.equal(advertised.reputation,rep);
 assert.ok(R.campaignBonus(advertised,'sport')>0);
 assert.equal(R.campaignBonus(advertised,'popular'),0);
 assert.throws(()=>applyCareerAction(advertised,'marketing',{tier:'regional'}),/Aguarde/);
 advertised.day+=7;
 assert.equal(R.campaignBonus(advertised,'sport'),0);
});

test('test-drive recusado preserva o carro; uma avaria cria prejuízo e cobrança',()=>{
 const start=newCareer(),offer=start.offers[0];offer.testDriveRequested=true;
 const denied=applyCareerAction(start,'testDrive',{offerId:offer.id,accept:false});
 assert.equal(denied.inventory[0].condition,start.inventory[0].condition);
 assert.equal(denied.offers[0].testDriveResolved,true);
 assert.throws(()=>applyCareerAction(denied,'testDrive',{offerId:offer.id,accept:true}),/não está disponível/);
 const damaged=newCareer(),request=damaged.offers[0];request.testDriveRequested=true;
 let seed=0;while(E.random({seed})>=.15)seed++;
 damaged.seed=seed;
 const after=applyCareerAction(damaged,'testDrive',{offerId:request.id,accept:true});
 assert.equal(after.inventory.find(i=>i.uid===request.uid).problem,true);
 assert.equal(after.testDriveClaims.length,1);
 assert.ok(after.profit<damaged.profit);
});

test('pedido para pagar depois exige decisão; entregar retira o carro sem crédito imediato',()=>{
 const s=newCareer(),o=s.offers.find(o=>o.type!=='trade');
 let seed=0;while(E.random({seed})>=.125)seed++;
 s.seed=seed;
 const pending=applyCareerAction(s,'accept',{offerId:o.id});
 assert.equal(pending.offers.find(x=>x.id===o.id).paymentRequest,true);
 assert.equal(pending.inventory.length,s.inventory.length);
 assert.equal(pending.cash,s.cash);
 const delivered=applyCareerAction(pending,'paymentDecision',{offerId:o.id,accept:true});
 assert.equal(delivered.inventory.length,s.inventory.length-1);
 assert.equal(delivered.cash,s.cash);
 assert.equal(delivered.paymentPromises.length,1);
 assert.throws(()=>applyCareerAction(delivered,'paymentDecision',{offerId:o.id,accept:true}),/indisponível/);
 let later=delivered;for(let day=0;day<7;day++)later=applyCareerAction(later,'advance');
 assert.equal(later.paymentPromises.length,0);
 assert.ok(later.sales===s.sales||later.sales===s.sales+1);
});

test('proposta encerrada não pode gerar pedido de crédito',()=>{
 const s=newCareer(),o=s.offers[0];o.closed=true;
 assert.throws(()=>applyCareerAction(s,'accept',{offerId:o.id}),/encerrou/);
 assert.equal(o.paymentRequest,undefined);
});
