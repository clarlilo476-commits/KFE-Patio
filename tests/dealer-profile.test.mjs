import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('perfil mostra carros anunciados e não anunciados e abre conversa sem enviar mensagem',()=>{
 const events={},opened=[];
 const ctx=vm.createContext({
  window:{PATIO_ONLINE_V2:true,openPurchaseConversation:(...args)=>opened.push(args)},
  document:{addEventListener:(name,fn)=>events[name]=fn},
  route:'ranking',onlineSession:{user:{id:'mine'}},
  heading:title=>`<h1>${title}</h1>`,empty:()=>'',esc:String,
  money:n=>`R$ ${n}`,stat:()=>'',photo:c=>`<img alt="${c.name}">`,
  DealerLogos:{logo:()=>'<svg></svg>'},M:{bodies:{hatch:'Hatch'}},
  car:id=>({id,name:id===1?'Gol':'Civic',brand:id===1?'Volkswagen':'Honda',year:2020,body:'hatch'}),
  render:()=>{},token:async()=>'',cloudRequest:async()=>{}
 });
 vm.runInContext(fs.readFileSync(new URL('../dealer-ui.js',import.meta.url),'utf8'),ctx);
 const id='11111111-1111-4111-8111-111111111111';
 vm.runInContext(`publicDealers.set('account/${id}',{name:'Jogador',company:'Loja',cars:[{carId:1,listed:true,price:50000},{carId:2,listed:false,price:null}]})`,ctx);
 const html=vm.runInContext(`publicDealerView('account/${id}')`,ctx);
 assert.match(html,/Gol/);assert.match(html,/Civic/);
 assert.match(html,/Anunciado/);assert.match(html,/No pátio/);
 assert.equal((html.match(/Conversar sobre compra/g)||[]).length,2);
 events.click({target:{closest:()=>({dataset:{dealerMessage:id,carId:'2',dealerName:'Jogador',dealerCompany:'Loja'}})}});
 assert.deepEqual(opened,[[id,'Honda Civic 2020','Jogador','Loja']]);
});
