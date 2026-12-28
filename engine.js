(function(root){
'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const round=n=>Math.round(n*100)/100;
const STAFF=[{id:'seller',name:'Marina Costa',role:'Vendedora',skill:8,salary:180,cost:1800,description:'Persuasão 8/10. Melhora a chance de aceitar suas contrapropostas.'},{id:'mechanic',name:'Rafael Lima',role:'Mecânico',skill:7,salary:150,cost:1500,description:'Diagnóstico 7/10. Inspeções pela metade do preço e reparos 25% mais baratos.'},{id:'analyst',name:'Clara Mendes',role:'Analista',skill:9,salary:160,cost:1600,description:'Análise 9/10. Consultas de crédito gratuitas para avaliar propostas.'}];
function create(catalog){const s={version:1,listingVersion:1,company:'Horizonte Motors',logo:'P',started:false,theme:'light',day:1,cash:150000,profit:0,sales:0,capacity:6,reputation:65,seq:10,inventory:[],offers:[],receivables:[],loans:[],staff:[],logs:[],history:[],inspected:[],purchased:{},auction:null,seed:73942};[1,2,3].forEach((id,i)=>{const c=catalog.find(x=>x.id===id);s.inventory.push({uid:'starter-'+id,carId:id,cost:round(c.base*.81),price:round(c.base*1.09),condition:88+i*3,km:45000+i*17000,documents:true,repaired:false,listed:true,acquired:1});});s.initialWorth=worth(s,catalog);s.history.push({day:1,value:s.initialWorth});generateOffers(s,catalog);return s;}
function random(s){s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;return s.seed/4294967296;}
function factor(s,c){const cycle=Math.sin((s.day+c.id*2)/9)*.035;return 1+cycle+(c.category==='popular'?.025:c.category==='classic'?.01:-.012);}
function market(s,c,item){return round(c.base*factor(s,c)*(item?(.76+item.condition*.0024):1));}
function trend(s,c){const previous={day:Math.max(1,s.day-7)};return round((factor(s,c)/factor(previous,c)-1)*100);}
function receivable(s){return round(s.receivables.reduce((n,r)=>n+r.remaining,0));}
function debt(s){return round(s.loans.reduce((n,r)=>n+r.remaining,0));}
function worth(s,cat){return round(s.cash+s.inventory.reduce((n,i)=>n+market(s,cat.find(c=>c.id===i.carId),i),0)+s.receivables.reduce((n,r)=>n+r.remaining*(1-r.risk),0)+(s.auction?.reserved||0)+(s.auctionHold||0)-debt(s));}
function log(s,text,amount=0){s.logs.unshift({day:s.day,text,amount:round(amount)});s.logs=s.logs.slice(0,200);}
// Cada lote mantém os mesmos dados durante o dia, inclusive após recarregar.
function lotNumber(id,day,salt){let n=(Math.imul(id+17,374761393)^Math.imul(day+31,668265263)^Math.imul(salt,1274126177))>>>0;n=Math.imul(n^(n>>>13),1274126177)>>>0;return ((n^(n>>>16))>>>0)/4294967296;}
function listing(s,c){
  const rand=n=>lotNumber(c.id,s.day,n),age=Math.max(0,2026-c.year);
  const km=Math.round(Math.max(800,age*(3200+rand(1)*12500)+rand(2)*18000)/100)*100;
  const wear=Math.min(25,km/13000),condition=clamp(Math.round(98-wear-rand(3)*22),42,98);
  const problem=rand(4)<clamp((100-condition)/90,.08,.7),docs=rand(5)>.19;
  const findings=problem?[
    ['Suspensão dianteira com folga','Desgaste nos freios','Vazamento de óleo','Pneus próximos da troca'][Math.floor(rand(6)*4)]
  ]:[];
  if(km>80000&&!findings.includes('Pneus próximos da troca'))findings.push('Pneus com desgaste de uso');
  if(!findings.length)findings.push('Nenhuma falha mecânica identificada');
  const inspectionKey='lot:'+c.id+':'+s.day,inspected=s.inspected.includes(inspectionKey);
  const price=round(market(s,c,{condition})*(.94+rand(7)*.10)*(problem?.92:1)*(docs?1:.96));
  return {condition,problem,docs,price,inspected,km,findings,inspectionKey};
}
function chance(s,item,price,bonus=item.documents){const c=s._catalog?.find(x=>x.id===item.carId);const base=c?market(s,c,item):item.cost/0.81;const sellers=root.GameEngine.STAFF.filter(p=>s.staff.includes(p.id)&&p.category==='Vendedor'),persuasion=sellers.length?Math.max(...sellers.map(p=>(root.EmployeeSystem?.current(p,s)||p).skills.negotiation))*.12:0;return clamp(Math.round(78-(price/base-1)*210+persuasion+(bonus?5:0)+(s.reputation-65)*.15),5,97);}
function buy(s,cat,id,plan){const c=cat.find(x=>x.id===id);if(!c)return 'Veículo não encontrado.';if(s.inventory.length>=s.capacity)return 'Pátio cheio. Venda um carro ou amplie sua capacidade.';if(s.purchased[id]===s.day)return 'Este lote já foi comprado. Novas unidades chegam amanhã.';const l=listing(s,c);const installment=plan==='installment',entry=round(l.price*(installment?.4:1));if(s.cash<entry)return 'Saldo insuficiente para esta compra.';s.cash=round(s.cash-entry);const uid='car-'+(++s.seq);s.inventory.push({uid,carId:id,cost:l.price,price:round(market(s,c)*1.08),condition:l.condition,km:l.km,documents:l.docs,problem:l.problem,findings:l.findings,repaired:false,listed:true,acquired:s.day});s.purchased[id]=s.day;if(installment){const principal=round(l.price*.6),total=round(principal*1.08);s.loans.push({id:uid,remaining:total,installment:round(total/6),paymentsLeft:6,next:s.day+7});s.profit=round(s.profit-(total-principal));}log(s,'Compra de '+c.brand+' '+c.name,-entry);return null;}
function customerName(s){const system=root.CustomerSystem||require('./customers.js');const known=Object.keys(s.customers||{}).filter(n=>!s.offers.some(o=>o.name===n));const n=random(s);return known.length&&n<.25?known[Math.min(known.length-1,Math.floor(n/.25*known.length))]:system.name(n);}
function generateOffers(s,cat){
  s.offers=s.offers.filter(o=>!o.closed&&o.expires>=s.day&&s.inventory.some(i=>i.uid===o.uid));
  let arrivals=0;
  // Alterna a ordem para que os primeiros carros do pátio não recebam toda a procura.
  const listed=s.inventory.filter(i=>i.listed);
  if(!listed.length)return;
  const offset=(s.day-1)%listed.length,ordered=[...listed.slice(offset),...listed.slice(0,offset)];
  for(const item of ordered){
    const c=cat.find(c=>c.id===item.carId);if(!c)continue;
    const active=s.offers.filter(o=>o.uid===item.uid).length;
    const fair=market(s,c,item),rep=(s.reputation??65),promotion=root.PatioReputation?.campaignBonus(s,c.category)||0,demand=clamp((.78-(item.price/fair-1)*2.2)*(rep>=80?1.12:rep<40?.72:1)*(1+promotion),.03,.95);
    const slots=s.day===1?Math.max(0,1-active):Math.min(2,4-active);
    for(let j=0;j<slots&&arrivals<8;j++){
      if(s.day>1&&random(s)>demand*(j===0?1:.55))continue;
      let name=customerName(s);
      for(let attempt=0;attempt<12&&s.offers.some(o=>o.name===name);attempt++)name=customerName(s);
      if(s.offers.some(o=>o.name===name))continue;
      const r=random(s),type=r<(rep>=80?.58:rep<40?.34:.44)?'cash':r<(rep>=80?.88:rep<40?.78:.81)?'installment':'trade';
      const offer={id:'offer-'+(++s.seq),uid:item.uid,name,price:round(Math.min(item.price,fair*(.96+random(s)*.11))),type,risk:round(clamp(.03+random(s)*.24+(rep<20?.14:rep<40?.08:rep>=80?-.03:0),.01,.6)),checked:false,received:s.day,expires:s.day+3,countered:false};
      if(type==='trade'){const choices=cat.filter(c=>c.id!==item.carId&&c.base<offer.price*.62&&c.base>offer.price*.08);const chosen=choices.length?choices[Math.floor(random(s)*choices.length)]:null;if(chosen){offer.tradeId=chosen.id;offer.tradeValue=round(chosen.base*(.62+random(s)*.18));if(offer.price<offer.tradeValue*1.2)offer.type='cash';}else offer.type='cash';}
      s.offers.push(offer);arrivals++;
    }
  }
}
// Recupera carreiras antigas em que compras entravam no pátio sem anúncio.
function prepareListings(s,cat){
  if(s.listingVersion===1)return false;
  for(const it of s.inventory)it.listed=true;
  s.listingVersion=1;
  generateOffers(s,cat);
  return true;
}
function saleTerms(o,c){
  const entryPercent=o.entryPercent??40,installments=o.installments??6;
  const grossCash=round(o.type==='installment'?o.price*entryPercent/100:o.type==='trade'?o.price-o.tradeValue:o.price);
  const remaining=o.type==='installment'?round(o.price-grossCash):0;
  const costs=round((o.extras?.revision?c.base*.015:0)+(o.extras?.ipva?c.base*.025:0));
  const risk=clamp(round(o.risk*Math.pow(installments/6,.35)*(1-(entryPercent/100-.4)*.6)),.01,.6);
  return {grossCash,remaining,costs,netCash:round(grossCash-costs),installment:remaining?round(remaining/installments):0,risk};
}
function accept(s,cat,id){
  const o=s.offers.find(x=>x.id===id);if(!o)return 'Proposta indisponível.';
  const item=s.inventory.find(x=>x.uid===o.uid);if(!item)return 'Este carro já foi vendido.';
  if(o.closed)return 'Este cliente encerrou a negociação.';
  if(o.expires<s.day)return 'Esta proposta expirou.';
  if(!Number.isFinite(o.price)||o.price<=0||!['cash','installment','trade'].includes(o.type))return 'Condições inválidas.';
  const c=cat.find(c=>c.id===item.carId),entry=o.entryPercent??40,months=o.installments??6;
  if(o.type==='installment'&&(!Number.isInteger(entry)||entry<20||entry>80||![3,6,9,12].includes(months)))return 'Parcelamento inválido.';
  if(o.type==='trade'&&(!cat.some(c=>c.id===o.tradeId)||!Number.isFinite(o.tradeValue)||o.tradeValue<=0||o.tradeValue>=o.price))return 'Troca inválida.';
  const terms=saleTerms(o,c);if(!Number.isFinite(terms.netCash)||s.cash+terms.netCash<0)return 'Saldo insuficiente para cobrir os benefícios desta venda.';
  if(o.type==='installment')s.receivables.push({id:o.id,name:o.name,remaining:terms.remaining,installment:terms.installment,paymentsLeft:months,next:s.day+7,risk:terms.risk,payment:o.payment||'Boleto'});
  if(o.type==='trade'){const condition=clamp(Math.round(65+random(s)*31-(s.reputation<40?12:0)),40,100),documents=random(s)>(s.reputation<40?.35:.12),problem=condition<70&&random(s)<.4;s.inventory.push({uid:'trade-'+(++s.seq),carId:o.tradeId,cost:o.tradeValue,price:round(o.tradeValue*1.25),condition,km:Math.round(40000+random(s)*130000),documents,problem,findings:problem?['Revisão mecânica recomendada']:[],listed:true,acquired:s.day});}
  s.inventory=s.inventory.filter(x=>x.uid!==item.uid);s.offers=s.offers.filter(x=>x.uid!==item.uid);
  s.cash=round(s.cash+terms.netCash);s.profit=round(s.profit+o.price-item.cost-terms.costs);s.sales++;
  (root.CustomerSystem||require('./customers.js')).sold(s,o,c);log(s,'Venda para '+o.name,terms.grossCash);if(terms.costs)log(s,'Benefícios incluídos na venda de '+c.name,-terms.costs);
  return null;
}
function advance(s,cat){s.day++;let daily=round(s.inventory.length*35+s.staff.reduce((n,id)=>n+(root.EmployeeSystem?.dailySalary(s,id)??root.GameEngine.STAFF.find(x=>x.id===id)?.salary??0),0));s.cash=round(s.cash-daily);s.profit=round(s.profit-daily);log(s,'Custos do pátio e equipe',-daily);for(const r of s.receivables){if(r.next>s.day)continue;const payment=r.paymentsLeft===1?r.remaining:Math.min(r.installment,r.remaining);r.paymentsLeft=Math.max(0,(r.paymentsLeft||6)-1);r.remaining=round(r.remaining-payment);r.next+=7;if(random(s)<r.risk){s.profit=round(s.profit-payment);log(s,'Parcela não recebida de '+r.name,0);}else{s.cash=round(s.cash+payment);log(s,'Parcela recebida de '+r.name,payment);}}s.receivables=s.receivables.filter(r=>r.remaining>.01);for(const l of s.loans){if(l.next>s.day)continue;const payment=l.paymentsLeft===1?l.remaining:Math.min(l.installment,l.remaining);l.paymentsLeft=Math.max(0,(l.paymentsLeft||6)-1);s.cash=round(s.cash-payment);l.remaining=round(l.remaining-payment);l.next+=7;log(s,'Pagamento de financiamento',-payment);}s.loans=s.loans.filter(l=>l.remaining>.01);for(const i of s.inventory)i.condition=clamp(i.condition-.15,40,100);if(s.auction&&s.day>=s.auction.end){const a=s.auction;if(a.reserved){if(s.inventory.length<s.capacity){const c=cat.find(x=>x.id===a.carId);s.inventory.push({uid:'auction-'+(++s.seq),carId:c.id,cost:a.reserved,price:round(market(s,c)*1.1),condition:80,km:65000,documents:true,listed:false,acquired:s.day});log(s,'Arremate no leilão demonstrativo',0);}else{s.cash=round(s.cash+a.reserved);log(s,'Reserva devolvida: pátio cheio',a.reserved);}}s.auction=null;}generateOffers(s,cat);s.history.push({day:s.day,value:worth(s,cat)});s.history=s.history.slice(-30);return null;}
const api={prepareListings,STAFF,clamp,round,create,random,factor,market,trend,receivable,debt,worth,log,listing,chance,buy,generateOffers,saleTerms,accept,advance};root.GameEngine=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

