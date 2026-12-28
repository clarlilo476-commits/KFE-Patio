(function(root){
'use strict';
const E=root.GameEngine||(typeof require==='function'?require('./engine.js'):null);
const C=root.CustomerSystem||(typeof require==='function'?require('./customers.js'):null);
const PERIOD=30*60*1000;
const brands=['Volkswagen','Chevrolet','Fiat','Ford','Toyota','Honda','Renault','Nissan','Peugeot','BMW','Audi','Porsche','Mercedes-Benz','Ferrari','Lamborghini'];
const bodies={hatch:'Hatch',sedan:'Sedã',wagon:'Perua',convertible:'Conversível',coupe:'Cupê',pickup:'Picape',suv:'SUV',van:'Van'};
const drives={fwd:'Dianteira · 4×2',rwd:'Traseira · 4×2',awd:'Integral · AWD', '4wd':'4×4 selecionável'};
function hash(t){let h=2166136261;for(const c of String(t))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;}
function ensure(s){s.marketVersion=1;s.marketSeed??=hash(s.company+':'+s.seed);s.marketSource??='popular';s.marketBought??={};s.shipments??=[];s.orders??=[];}
function epoch(now=Date.now()){return Math.floor(now/PERIOD);}
function allowed(c,source){return source==='manufacturer'?brands.includes(c.brand):source==='imported'?!!c.imported:c.category===source;}
function listing(s,c,source=s.marketSource||c.category,now=Date.now()){
 ensure(s);const cycle=epoch(now),key=source+':'+c.id+':'+cycle;
 const rand=n=>(hash(s.marketSeed+':'+key+':'+n)%1000000)/1000000;
 const certified=source==='imported'||source==='manufacturer';
 const age=Math.max(0,new Date(now).getFullYear()-c.year);
 const km=Math.round((certified?age*(1200+rand(1)*5000):age*(3500+rand(1)*13000)+rand(2)*12000)/100)*100;
 const condition=E.clamp(Math.round(certified?92+rand(3)*7:98-Math.min(28,km/10500)-rand(3)*(c.category==='classic'?35:24)),32,99);
 const problem=rand(4)<(certified?.035:E.clamp((100-condition)/(c.category==='classic'?85:135),.04,.8));
 const docs=rand(5)<(certified?.98:c.category==='sport'?.87:c.category==='classic'?.38:.48);
 const reviewed=certified||(!problem&&rand(8)<(c.category==='sport'?.8:.24));
 const findings=problem?[[condition<70?'Vazamento de óleo':'Desgaste nos freios','Folga na suspensão','Pneus próximos da troca'][Math.floor(rand(6)*3)]]:['Nenhuma falha mecânica identificada'];
 const issue=(c.issues||[])[Math.floor(rand(9)*(c.issues||[]).length)];
 if(problem&&issue&&rand(10)<.5)findings.push(issue.label);
 let price=E.market({day:cycle%365},c,{condition})*(certified?1.1+rand(7)*.06:.89+rand(7)*.13)*(problem?.9:1)*(docs?1:.97);
 if((s.reputation||65)>=95&&source==='manufacturer')price*=.92;
 else if((s.reputation||65)>=80&&rand(11)<.06)price*=.95;
 if((s.reputation||65)<40&&certified)price*=1.08;
 price=E.round(price);
 return {key,inspectionKey:key,inspected:s.inspected.includes(key),cycle,source,price,km,condition,problem,docs,reviewed,findings,
 available:allowed(c,source)&&!s.marketBought[key]&&rand(0)>(source==='imported'?.025:source==='manufacturer'?.12:source==='sport'?.70:.27)&&!((s.reputation||65)<20&&certified&&rand(12)<.45)&&!((s.reputation||65)<40&&certified&&rand(13)<.22),expires:(cycle+1)*PERIOD};
}
function quote(s,c,source,shipping='sea',now=Date.now()){
 const lot=listing(s,c,source,now),imported=source==='imported';
 const duty=(s.reputation||65)>=95?.7:1;
 const freight=imported?E.round(Math.max(shipping==='express'?6500:2500,c.base*(shipping==='express'?.045:.022))*duty):0;
 const regularization=imported?E.round(c.base*.035*duty):0;
 return {...lot,shipping,freight,regularization,total:E.round(lot.price+freight+regularization),days:imported?(shipping==='express'?3:5+hash(lot.key)%3):0};
}
function purchase(s,cat,id,source,plan,shipping,key,now=Date.now()){
 ensure(s);const c=cat.find(c=>c.id===Number(id));if(!c)return 'Veículo não encontrado.';
 if(!['cash','installment'].includes(plan)||!['sea','express'].includes(shipping))return 'Condição de compra inválida.';
 const q=quote(s,c,source,shipping,now);
 if(q.key!==key)return 'O estoque foi renovado. Confira o novo lote antes de comprar.';
 if(!q.available)return 'Este lote está indisponível. Procure em outro fornecedor ou aguarde a renovação.';
 if(s.inventory.length+s.shipments.length+(s.auction?.reserved?1:0)>=s.capacity)return 'Todas as vagas estão ocupadas ou reservadas para entregas.';
 const financed=plan==='installment',entry=E.round(q.total*(financed?.4:1));
 if(s.cash<entry)return 'Saldo insuficiente para a entrada desta compra.';
 const uid='car-'+(++s.seq),it={uid,carId:c.id,cost:q.total,price:E.round(E.market(s,c)*1.09),condition:q.condition,km:q.km,documents:q.docs,problem:q.problem,findings:q.findings,repaired:q.reviewed,listed:true,acquired:s.day,supplier:source};
 s.cash=E.round(s.cash-entry);s.marketBought[q.key]=true;
 // Keep only the current real-time stock window; older purchases can never be bought again.
 for(const k of Object.keys(s.marketBought))if(!k.endsWith(':'+q.cycle))delete s.marketBought[k];
 if(financed){const principal=E.round(q.total-entry),total=E.round(principal*1.08);s.loans.push({id:uid,remaining:total,installment:E.round(total/6),paymentsLeft:6,next:s.day+7});s.profit=E.round(s.profit-total+principal);}
 if(q.days)s.shipments.push({id:uid,item:it,ordered:s.day,due:s.day+q.days,shipping,freight:q.freight,regularization:q.regularization});else s.inventory.push(it);
 E.log(s,(q.days?'Importação de ':'Compra de ')+c.brand+' '+c.name,-entry);
 return null;
}
function requirements(c,strict=false){return {carId:strict?c.id:null,body:c.body||null,drive:strict?c.drive||null:null,category:c.category};}
function compare(req,c){const misses=[];if(req.carId&&req.carId!==c.id)misses.push('Modelo e ano diferentes');if(req.body&&c.body!==req.body)misses.push('Carroceria diferente');if(req.drive&&c.drive!==req.drive)misses.push('Tração diferente');if(req.category&&c.category!==req.category)misses.push('Categoria diferente');return {ok:!misses.length,misses};}
function prepareLeads(s,cat){ensure(s);for(const l of s.leads||[]){const c=cat.find(c=>c.id===l.carId);if(!c)continue;l.behavior??=hash(l.name)%4===0?'demanding':hash(l.name)%3===0?'collector':'practical';l.requirements??=requirements(c,l.behavior==='demanding'||l.behavior==='collector');l.budget??=E.round(c.base*(1.15+(hash(l.id)%12)/100));}}
function commission(s,cat,id){prepareLeads(s,cat);const l=s.leads.find(l=>l.id===id);if(!l||l.closed||l.expires<s.day)return 'Este pedido não está mais disponível.';if(s.orders.some(o=>o.leadId===id))return 'Você já assumiu este pedido.';
 s.orders.push({id:'order-'+(++s.seq),leadId:id,name:l.name,carId:l.carId,requirements:{...l.requirements,carId:l.carId},budget:l.budget,created:s.day,due:s.day+10,status:'searching'});l.closed=true;l.reply='Combinado. Aguardo esse modelo por até dez dias, dentro do orçamento.';E.log(s,'Encomenda de '+l.name+' aceita');return null;}
function deliver(s,cat,id,uid,price){ensure(s);const order=s.orders.find(o=>o.id===id),it=s.inventory.find(i=>i.uid===uid),c=cat.find(c=>c.id===it?.carId);
 if(!order||order.status!=='searching'||order.due<s.day||!it||!c)return 'Encomenda ou veículo indisponível.';
 if(!compare(order.requirements,c).ok)return 'Este carro não atende ao modelo e ano combinados.';
 if(!Number.isFinite(price)||price<1||price>order.budget)return 'O valor deve respeitar o orçamento combinado.';
 if(it.problem||!it.documents)return 'Regularize os documentos e repare o veículo para cumprir o acordo.';
 const offer={id:'order-sale-'+(++s.seq),uid,name:order.name,price,type:'cash',risk:0,checked:true,received:s.day,expires:order.due,countered:false};s.offers.push(offer);
 const error=baseAccept(s,cat,offer.id);if(error){s.offers=s.offers.filter(o=>o.id!==offer.id);return error;}
 order.status='completed';order.completed=s.day;return null;
}
function processDay(s,cat){ensure(s);for(const sh of s.shipments.filter(sh=>sh.due<=s.day)){sh.item.acquired=s.day;s.inventory.push(sh.item);E.log(s,'Entrega recebida: '+cat.find(c=>c.id===sh.item.carId).name);}s.shipments=s.shipments.filter(sh=>sh.due>s.day);
 for(const o of s.orders)if(o.status==='searching'&&s.day>o.due){o.status='expired';s.reputation=Math.max(0,s.reputation-2);E.log(s,'Prazo da encomenda de '+o.name+' encerrado');}
 s.orders=s.orders.filter(o=>o.status==='searching'||s.day-(o.completed||o.due)<30);
}
function valid(s,cat){const finite=n=>Number.isFinite(n)&&Math.abs(n)<1e12;const vehicle=i=>i&&typeof i.uid==='string'&&cat.some(c=>c.id===i.carId)&&['cost','price','condition','km','acquired'].every(k=>finite(i[k]));
 if(s.shipments!==undefined&&(!Array.isArray(s.shipments)||s.shipments.length>40||s.shipments.some(x=>!x||!vehicle(x.item)||!finite(x.due)||!finite(x.ordered)||x.due<x.ordered||x.due-x.ordered>7||!['sea','express'].includes(x.shipping))))return false;
 if(s.orders!==undefined&&(!Array.isArray(s.orders)||s.orders.length>200||s.orders.some(o=>!o||typeof o.id!=='string'||typeof o.name!=='string'||!cat.some(c=>c.id===o.carId)||!finite(o.budget)||o.budget<=0||!finite(o.due)||!finite(o.created)||o.due-o.created!==10||!['searching','completed','expired'].includes(o.status)||!o.requirements||o.requirements.carId!==o.carId)))return false;
 if(s.marketBought!==undefined&&(!s.marketBought||typeof s.marketBought!=='object'||Array.isArray(s.marketBought)||Object.keys(s.marketBought).length>1000))return false;
 return true;
}
const baseWorth=E.worth,baseAdvance=E.advance,baseAccept=E.accept,baseCustomerEnsure=C.ensure,baseSuggest=C.suggest;
E.worth=(s,cat)=>E.round(baseWorth(s,cat)+(s.shipments||[]).reduce((n,x)=>n+x.item.cost,0));
E.listing=(s,c)=>listing(s,c,allowed(c,s.marketSource)?s.marketSource:c.category);
E.advance=(s,cat)=>{const result=baseAdvance(s,cat);processDay(s,cat);s.history[s.history.length-1].value=E.worth(s,cat);return result;};
C.ensure=(s,cat)=>{baseCustomerEnsure(s,cat);prepareLeads(s,cat);};
C.suggest=(s,cat,id,uid,engine)=>{prepareLeads(s,cat);const l=s.leads.find(l=>l.id===id),it=s.inventory.find(i=>i.uid===uid),c=cat.find(c=>c.id===it?.carId);if(l&&c){const fit=compare(l.requirements,c);if(!fit.ok)return {error:'Não atende ao pedido: '+fit.misses.join(', ').toLowerCase()+'.'};if(it.price>l.budget)return {error:'O anúncio excede o orçamento do cliente. Ajuste o preço antes de oferecer.'};}return baseSuggest(s,cat,id,uid,engine);};
root.VehicleMarket={PERIOD,brands,bodies,drives,ensure,epoch,allowed,listing,quote,purchase,requirements,compare,prepareLeads,commission,deliver,processDay,valid};
if(typeof module!=='undefined')module.exports=root.VehicleMarket;
})(typeof window!=='undefined'?window:globalThis);
