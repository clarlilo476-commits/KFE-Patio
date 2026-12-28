import test from 'node:test';
import assert from 'node:assert/strict';
import {newCareer,applyCareerAction} from '../server/game-rules.mjs';

test('ações administrativas são recusadas sem autorização do servidor',()=>{
 const s=newCareer();
 assert.throws(()=>applyCareerAction(s,'adminAdjust',{cash:100000000}),/administrador/);
 assert.equal(s.adminModified,undefined);
 assert.equal(s.cash,500000);
});

test('administrador altera indicadores da carreira e deixa marca persistente',()=>{
 const s=newCareer(),changed=applyCareerAction(s,'adminAdjust',{cash:100000000,profit:2000000,reputation:95,sales:20},{admin:true});
 assert.equal(changed.cash,100000000);
 assert.equal(changed.profit,2000000);
 assert.equal(changed.reputation,95);
 assert.equal(changed.sales,20);
 assert.equal(changed.adminModified,true);
 assert.equal(changed.adminAdjustmentCount,1);
 assert.ok(changed.serverWorth>=changed.cash);
 assert.equal(s.cash,500000);
 const next=applyCareerAction(changed,'advance');
 assert.equal(next.adminModified,true);
});

test('limites, campos extras e lances reservados impedem ajustes',()=>{
 const s=newCareer();
 for(const p of [{cash:-1},{cash:100000001},{profit:Infinity},{reputation:101},{sales:1.5},{cash:'1000000'},{cash:1000,secret:true},{}]){
  assert.throws(()=>applyCareerAction(s,'adminAdjust',p,{admin:true}));
 }
 s.auctionHold=100;
 assert.throws(()=>applyCareerAction(s,'adminAdjust',{cash:1000000},{admin:true}),/lances/);
});
