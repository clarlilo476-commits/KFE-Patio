(function(root){
'use strict';
const E=root.GameEngine,M=root.VehicleMarket;
const supercars=new Set([32,33,34,35,79,80,81,107,108,110,111,113,115,116]);
const rareClassics=new Set([61,86,97,98,99,103,104,105,243,248]);
function tier(c){if(c.brand==='Ferrari')return 'ferrari';if(supercars.has(c.id))return 'super';if(rareClassics.has(c.id))return 'rare';return c.category==='sport'?'sport':'standard';}
function label(c){return {ferrari:'Ferrari',super:'Superesportivo',rare:'Clássico raro',sport:'Esportivo',standard:'Livre'}[tier(c)];}
function access(s,c,price,source='popular',plan='cash',catalog){
 const kind=tier(c),reputation=s.reputation??65,sales=s.sales||0;
 if(kind==='rare'&&(reputation<80||sales<6))return 'Clássico raro: exige reputação 80 e 6 vendas concluídas.';
 if(kind==='super'||kind==='ferrari'){
  const rep=kind==='ferrari'?95:90,minimum=kind==='ferrari'?20:12;
  if(reputation<rep||sales<minimum)return `${label(c)}: exige reputação ${rep} e ${minimum} vendas concluídas.`;
  if((s.facility?.expansions||0)<3||!s.facility?.workshop)return 'Superesportivo: exige 3 ampliações da concessionária e oficina própria.';
 }
 if(kind==='sport'&&source==='sport'&&(reputation<70||sales<3))return 'Loja de esportivos: exige reputação 70 e 3 vendas. Tente importados ou montadoras.';
 if(c.category==='sport'){
  const collection=catalog||[...(root.CATALOG||[]),...(root.EXTRA_CATALOG||[]),...(root.EXPANSION_CATALOG||[])];
  const worth=E.worth(s,collection),profit=Math.max(0,s.profit||0);
  if(price>worth||price>2.5*profit)return 'Comprove capacidade: preço até seu patrimônio líquido e até 2,5 vezes seu lucro acumulado positivo.';
 }
 if(plan==='installment'){
  const collection=catalog||[...(root.CATALOG||[]),...(root.EXTRA_CATALOG||[]),...(root.EXPANSION_CATALOG||[])];
  if(E.debt(s)+price*.6*1.08>E.worth(s,collection)*.35)return 'Limite de financiamento: dívidas após a compra não podem passar de 35% do patrimônio.';
 }
 return null;
}
const originalBuy=E.buy;
E.buy=function(s,cat,id,plan){const c=cat.find(x=>x.id===id);if(!c)return 'Veículo não encontrado.';const reason=access(s,c,E.listing(s,c).price,c.category,plan,cat);return reason||originalBuy(s,cat,id,plan);};
const originalListing=M.listing;
M.listing=function(s,c,source,now){const lot=originalListing(s,c,source,now);const reason=access(s,c,lot.price,source,'cash');return {...lot,available:lot.available&&!reason,lockReason:reason};};
const originalQuote=M.quote;
M.quote=function(s,c,source,shipping,now){const quote=originalQuote(s,c,source,shipping,now);const reason=access(s,c,quote.total,source,'cash');return {...quote,available:quote.available&&!reason,lockReason:reason};};
const originalPurchase=M.purchase;
M.purchase=function(s,cat,id,source,plan,shipping,key,now){const c=cat.find(x=>x.id===Number(id));if(!c)return 'Veículo não encontrado.';const quote=M.quote(s,c,source,shipping,now);const reason=access(s,c,quote.total,source,plan,cat);return reason||originalPurchase(s,cat,id,source,plan,shipping,key,now);};
function hash(value){let n=2166136261;for(const char of String(value))n=Math.imul(n^char.charCodeAt(0),16777619)>>>0;return n;}
const N=root.Negotiation,oldEnsure=N.ensure;
N.ensure=function(s,cat){oldEnsure(s,cat);for(const o of s.offers){if(o.testDriveRequested===undefined)o.testDriveRequested=hash(o.id+':drive:'+s.seed)%5===0;}}
function testDrive(s,cat,id,accept){N.ensure(s,cat);const o=s.offers.find(x=>x.id===id),it=o&&s.inventory.find(x=>x.uid===o.uid);
 if(!o||!it||!o.testDriveRequested||o.testDriveResolved||o.closed)return 'Este test-drive não está disponível.';
 o.testDriveResolved=true;o.history.push({speaker:'seller',text:accept?'Pode fazer um test-drive acompanhado.':'Prefiro não liberar o test-drive.'});
 if(!accept){o.trust=Math.max(-5,(o.trust||0)-1);o.history.push({speaker:'client',text:'Entendo, mas preciso pensar melhor sem dirigir o carro.'});return null;}
 if(E.random(s)>=.15){o.trust=Math.min(5,(o.trust||0)+1);o.history.push({speaker:'client',text:'Obrigado pelo teste. O carro voltou como saiu.'});return null;}
 const c=cat.find(x=>x.id===it.carId),damage=E.round(Math.max(600,c.base*(.008+E.random(s)*.014)));it.condition=Math.max(35,it.condition-8-Math.round(E.random(s)*14));it.problem=true;it.findings=[...(it.findings||[]),'Avaria após test-drive'];
 const paid=E.round(damage*(.25+E.random(s)*.35));s.cash=E.round(s.cash+paid);s.profit=E.round(s.profit+paid-damage);o.history.push({speaker:'client',text:`Houve uma avaria no teste. Pago R$ ${paid.toLocaleString('pt-BR')} agora e o restante do conserto depois.`});
 s.testDriveClaims??=[];s.testDriveClaims.push({name:o.name,amount:E.round(damage-paid),due:s.day+3,checked:o.checked,delayed:false});E.log(s,'Avaria no test-drive de '+o.name,-damage);return null;
}
const originalAccept=E.accept;
E.accept=function(s,cat,id){const o=s.offers.find(x=>x.id===id);if(!o)return 'Proposta indisponível.';
 if(o.closed||o.expires<s.day||!s.inventory.some(i=>i.uid===o.uid))return originalAccept(s,cat,id);
 if(o.paymentRequest)return 'O cliente pediu para pagar depois. Decida se entrega o carro a crédito.';
 if(o.type!=='trade'&&!o.paymentRequestResolved&&E.random(s)<.125){o.paymentRequest=true;o.history.push({speaker:'client',text:'Quero muito fechar, mas o pagamento no Pix ou das parcelas não caiu agora. Posso levar o carro e acertar depois?'});return null;}
 return originalAccept(s,cat,id);
};
function paymentDecision(s,cat,id,accept){const o=s.offers.find(x=>x.id===id),it=o&&s.inventory.find(x=>x.uid===o.uid);if(!o||!it||!o.paymentRequest||o.closed||o.expires<s.day)return 'Pedido de pagamento indisponível.';
 o.paymentRequest=false;o.paymentRequestResolved=true;
 if(!accept){o.history.push({speaker:'seller',text:'Entrego o veículo apenas com pagamento confirmado.'});o.history.push({speaker:'client',text:'Tudo bem. Vou tentar regularizar o pagamento.'});o.trust=Math.max(-5,(o.trust||0)-1);return null;}
 const c=cat.find(x=>x.id===it.carId);s.inventory=s.inventory.filter(x=>x.uid!==it.uid);s.offers=s.offers.filter(x=>x.uid!==it.uid);s.profit=E.round(s.profit-it.cost);s.paymentPromises??=[];s.paymentPromises.push({name:o.name,car:c.brand+' '+c.name,amount:o.price,due:s.day+3,checked:o.checked,delayed:false});
 E.log(s,'Veículo entregue com pagamento prometido por '+o.name,0);return null;
}
const oldAdvance=E.advance;
E.advance=function(s,cat){const result=oldAdvance(s,cat);for(const [field,kind] of [['paymentPromises','venda'],['testDriveClaims','conserto']]){
  s[field]??=[];for(const claim of s[field]){if(claim.due>s.day||claim.done)continue;const roll=E.random(s),loss=claim.checked?.2:1/3;
   if(roll<loss){claim.done=true;E.log(s,'Calote no '+kind+' de '+claim.name,0);root.PatioReputation?.apply(s,-.8,'Pagamento prometido não recebido');}
   else if(!claim.delayed&&roll<loss+.3){claim.delayed=true;claim.due=s.day+3;E.log(s,'Pagamento de '+kind+' atrasado por '+claim.name,0);}
   else {claim.done=true;s.cash=E.round(s.cash+claim.amount);s.profit=E.round(s.profit+claim.amount);if(kind==='venda')s.sales++;E.log(s,'Pagamento de '+kind+' recebido de '+claim.name,claim.amount);}
  }s[field]=s[field].filter(x=>!x.done);
 }if(s.history?.length)s.history[s.history.length-1].value=E.worth(s,cat);return result;};
root.AntiGustavo={tier,label,access,testDrive,paymentDecision};
if(typeof module!=='undefined')module.exports=root.AntiGustavo;
})(typeof window!=='undefined'?window:globalThis);
