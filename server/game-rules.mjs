// Shared rules for the future server-authoritative career. This file is not
// loaded by the public page until every economic action is routed through it.
globalThis.window ??= globalThis;
const moduleRoot=typeof Deno==='undefined'?'../':'./';
for (const file of [
  'catalog.js','catalog-extra.js','catalog-expansion.js',
  'assets-data.js','moderation.js','customers.js','engine.js','employees.js',
  'market.js','facilities.js','reputation.js','negotiation.js','anti-gustavo.js'
]) await import(moduleRoot+file);

const E=globalThis.GameEngine;
const M=globalThis.VehicleMarket;
const F=globalThis.FacilitySystem;
const Employees=globalThis.EmployeeSystem;
const Reputation=globalThis.PatioReputation;
const N=globalThis.Negotiation;
const Anti=globalThis.AntiGustavo;
const assets={...(globalThis.ASSET_DATA||{}),...(globalThis.EXPANSION_ASSETS||{})};
export const catalog=globalThis.CATALOG.concat(globalThis.EXTRA_CATALOG||[],globalThis.EXPANSION_CATALOG||[]).map(c=>{
  const f=assets[c.id]?.fipe;
  return {...c,base:f?.value||c.base,fipe:f,gear:f?(/Aut\.|Tiptronic|PDK|DCT|S-tronic/i.test(f.model)?'Automático':/Mec\./i.test(f.model)?'Manual':c.gear):c.gear,fuel:f?.fuel||c.fuel};
});

const fail=message=>{throw new Error(message);};
const car=id=>catalog.find(c=>c.id===Number(id));
const owned=(s,uid)=>s.inventory.find(i=>i.uid===uid);
export function newCareer(){
  const s=E.create(catalog);
  s.seed=crypto.getRandomValues(new Uint32Array(1))[0];
  s.offers=[];E.generateOffers(s,catalog);
  s.cash=500000;
  s.initialWorth=E.worth(s,catalog);
  s.history=[{day:1,value:s.initialWorth}];
  s.serverWorth=s.initialWorth;
  M.ensure(s);F.ensure(s);N.ensure(s,catalog);
  return s;
}
export function applyCareerAction(original,action,p={},context={}){
  const s=structuredClone(original);
  M.ensure(s);F.ensure(s);N.ensure(s,catalog);
  const err=value=>{if(value)fail(value);};
  const cost=value=>{if(!Number.isFinite(value)||value<0)fail('Custo inválido.');if(s.cash<value)fail('Saldo insuficiente.');s.cash=E.round(s.cash-value);};
  switch(action){
    case 'adminAdjust':{
      if(context.admin!==true)fail('Acesso de administrador necessário.');
      if((s.auctionHold||0)>0)fail('Aguarde ou encerre os lances com saldo reservado antes do ajuste.');
      const keys=Object.keys(p);
      if(!keys.length||keys.some(k=>!['cash','profit','reputation','sales'].includes(k)))fail('Escolha apenas indicadores permitidos.');
      const limits={cash:[0,100000000],profit:[-100000000,100000000],reputation:[0,100],sales:[0,10000]};
      for(const key of keys){const value=p[key],range=limits[key];if(typeof value!=='number'||!Number.isFinite(value)||value<range[0]||value>range[1]||(key==='sales'&&!Number.isInteger(value))||(key!=='sales'&&Math.abs(Math.round(value*100)-value*100)>1e-6))fail('Valor administrativo inválido: '+key+'.');s[key]=value;}
      s.adminModified=true;s.adminAdjustmentCount=(s.adminAdjustmentCount||0)+1;
      E.log(s,'Ajuste administrativo de '+keys.join(', '),0);
      break;
    }
    case 'start':{
      if(s.started)fail('Concessionária já criada.');
      const name=String(p.company||'').trim();
      if(name.length<2||name.length>32||/[\u0000-\u001f\u007f]/.test(name))fail('Nome da concessionária inválido.');
      const player=String(p.player||'').trim();
      if(player.length<2||player.length>32||/[\u0000-\u001f\u007f]/.test(player))fail('Nome do jogador inválido.');
      const moderation=globalThis.PatioModeration;
      if(!moderation.check(name,{max:32,kind:'company'}).ok||!moderation.check(player,{max:32,kind:'profile'}).ok)fail(moderation.GENERIC);
      const logo=String(p.logo||'atlas');
      if(!['atlas','apice','falcao','orbita','vintage','pulso','via','hex','raio','coroa','P','◆','↗','◎'].includes(logo))fail('Escolha um emblema válido.');
      s.company=name;s.playerName=player;s.logo=logo;s.started=true;break;
    }
    case 'renameProfile':{
      if(!s.started)fail('Crie sua concessionária primeiro.');
      const player=String(p.player||'').trim();
      if(player.length<2||player.length>32||!globalThis.PatioModeration.check(player,{max:32,kind:'profile'}).ok)fail('Nome inválido.');
      s.playerName=player;break;
    }
    case 'identity':{
      if(!s.started)fail('Crie sua concessionária primeiro.');
      const name=String(p.company||'').trim(),logo=String(p.logo||'');
      if(name.length<2||name.length>32||!globalThis.PatioModeration.check(name,{max:32,kind:'company'}).ok)fail('Nome inválido.');
      if(!['atlas','apice','falcao','orbita','vintage','pulso','via','hex','raio','coroa','P','◆','↗','◎'].includes(logo))fail('Escolha um emblema válido.');
      s.company=name;s.logo=logo;break;
    }
    case 'preference':{
      if(p.theme!==undefined){if(!['light','dark'].includes(p.theme))fail('Tema inválido.');s.theme=p.theme;}
      if(p.soundEnabled!==undefined){if(typeof p.soundEnabled!=='boolean')fail('Som inválido.');s.soundEnabled=p.soundEnabled;}
      if(p.soundVolume!==undefined){if(!Number.isFinite(p.soundVolume)||p.soundVolume<0||p.soundVolume>1)fail('Volume inválido.');s.soundVolume=p.soundVolume;}
      break;
    }
    case 'advance':err(E.advance(s,catalog));break;
    case 'buy':err(E.buy(s,catalog,Number(p.carId),p.plan));break;
    case 'marketBuy':err(M.purchase(s,catalog,Number(p.carId),p.source,p.plan,p.shipping,p.key));break;
    case 'accept':err(E.accept(s,catalog,String(p.offerId)));break;
    case 'paymentDecision':err(Anti.paymentDecision(s,catalog,String(p.offerId),p.accept===true));break;
    case 'testDrive':err(Anti.testDrive(s,catalog,String(p.offerId),p.accept===true));break;
    case 'commission':err(M.commission(s,catalog,String(p.leadId)));break;
    case 'suggest':{
      const result=globalThis.CustomerSystem.suggest(s,catalog,String(p.leadId),String(p.uid),E);
      err(result?.error);break;
    }
    case 'deliver':err(M.deliver(s,catalog,String(p.orderId),String(p.uid),Number(p.price)));break;
    case 'askClient':err(N.ask(s,String(p.offerId),p.topic));break;
    case 'answerDocuments':err(N.answerDocuments(s,String(p.offerId),p.choice));break;
    case 'counter':{
      const result=N.counter(s,catalog,String(p.offerId),p.terms||{});
      err(result.error);break;
    }
    case 'reject':{
      const o=s.offers.find(o=>o.id===String(p.offerId));
      if(!o)fail('Proposta indisponível.');
      globalThis.CustomerSystem.refused(s,o);
      Reputation.apply(s,-.3,'Proposta recusada sem concluir o atendimento');
      s.offers=s.offers.filter(x=>x.id!==o.id);break;
    }
    case 'creditCheck':{
      const o=s.offers.find(o=>o.id===String(p.offerId));
      if(!o||o.checked||o.closed)fail('Proposta indisponível.');
      const fee=E.hasRole(s,'analyst')?0:180;cost(fee);o.checked=true;
      s.profit=E.round(s.profit-fee);E.log(s,'Análise de crédito de '+o.name,-fee);break;
    }
    case 'inspect':{
      const c=car(p.carId);if(!c)fail('Veículo indisponível.');
      const lot=E.listing(s,c);if(lot.inspected)fail('Lote já inspecionado.');
      const fee=E.hasRole(s,'Mecânico')?175:350;cost(fee);s.profit=E.round(s.profit-fee);
      s.inspected.push(lot.inspectionKey);E.log(s,'Inspeção de veículo',-fee);break;
    }
    case 'repairOwned':{
      const i=owned(s,String(p.uid)),c=i&&car(i.carId);
      if(!i||!c)fail('Veículo indisponível.');
      const fee=Math.round(c.base*.025*(E.hasRole(s,'Mecânico')?.75:1));
      cost(fee);i.condition=100;i.problem=false;i.findings=['Revisão concluída'];i.repaired=true;i.cost+=fee;
      E.log(s,'Preparação de '+c.name,-fee);break;
    }
    case 'documents':{
      const i=owned(s,String(p.uid)),c=i&&car(i.carId);
      if(!i||!c||i.documents)fail('Veículo indisponível.');
      const fee=E.round(c.base*.025);cost(fee);i.documents=true;i.cost+=fee;
      E.log(s,'Regularização de documentos',-fee);break;
    }
    case 'list':{
      const i=owned(s,String(p.uid)),price=Number(p.price);
      if(!i||i.tradeListed||!Number.isFinite(price)||price<1||price>100000000)fail('Anúncio inválido.');
      i.price=price;i.listed=true;break;
    }
    case 'unlist':{
      const i=owned(s,String(p.uid));if(!i)fail('Veículo indisponível.');
      i.listed=false;s.offers=s.offers.filter(o=>o.uid!==i.uid);break;
    }
    case 'facilityExpand':err(F.expand(s));break;
    case 'workshop':err(F.workshop(s));break;
    case 'tuningBay':err(F.tuningBay(s));break;
    case 'service':err(F.service(s,catalog,String(p.uid),p.kind));break;
    case 'tune':err(F.tune(s,catalog,String(p.uid),p.part));break;
    case 'orderPart':err(F.orderPart(s,catalog,String(p.uid),p.part));break;
    case 'floor':err(F.floor(s,String(p.uid),Number(p.floor)));break;
    case 'train':err(Employees.train(s,String(p.employeeId)));break;
    case 'raise':err(Employees.raise(s,String(p.employeeId)));break;
    case 'goal':err(Employees.setGoal(s,String(p.employeeId)));break;
    case 'marketing':err(Reputation.marketing(s,p.tier));break;
    case 'hire':{
      const e=Employees.byId(String(p.employeeId));
      if(!e||s.staff.includes(e.id))fail('Profissional indisponível.');
      cost(e.cost);s.staff.push(e.id);s.profit=E.round(s.profit-e.cost);
      E.log(s,'Contratação de '+e.name,-e.cost);break;
    }
    case 'fire':{
      if(!s.staff.includes(String(p.employeeId)))fail('Profissional não contratado.');
      s.staff=s.staff.filter(id=>id!==p.employeeId);break;
    }
    default:fail('Ação não reconhecida pelo servidor.');
  }
  if(!Number.isFinite(s.cash)||s.cash>100000000000)fail('Saldo inválido.');
  s.serverWorth=E.worth(s,catalog);
  return s;
}
