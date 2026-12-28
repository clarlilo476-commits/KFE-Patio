'use strict';
let onlineEconomy=null,onlineEconomyError='';
async function refreshOnlineEconomy(){
 if(!onlineSession){onlineEconomy=null;return null;}
 if(window.PATIO_ONLINE_V2){const result=await careerV2Request({action:'snapshot'});if(result.revision!==cloudVersion){cloudVersion=result.revision;replaceCareerState(result.state);}onlineEconomy={balance:state.cash,cars:state.inventory};onlineEconomyError='';return onlineEconomy;}
 try{
  const snapshot=await cloudRequest('/rest/v1/rpc/patio_online_snapshot',{},await token());
  if(!snapshot||!Number.isFinite(Number(snapshot.balance))||!Array.isArray(snapshot.cars))throw Error('Resposta inválida da garagem online.');
  onlineEconomy=snapshot;onlineEconomyError='';return snapshot;
 }catch(e){onlineEconomyError=e.message||'Falha ao consultar o saldo online.';throw e;}
}
function onlineBalancePanel(){
 if(!onlineSession)return '<p class="hint">Entre na conta para receber uma carteira online e participar.</p>';
 if(window.PATIO_ONLINE_V2)return `<div class="online-balance"><div><small>Saldo da concessionária · caixa único</small><strong>${money(state.cash)}</strong></div><span>${state.inventory.length} veículos no pátio</span></div><p class="hint">Lances e trocas usam este mesmo saldo. O Supabase confirma cada operação.</p>`;
 return `<div class="online-balance"><div><small>Saldo online · leilões e trocas</small><strong>${onlineEconomy?money(Number(onlineEconomy.balance)):'Consultando…'}</strong></div><span>${onlineEconomy?.cars?.length||0} veículos na garagem online</span></div>${onlineEconomyError?`<p class="red">${esc(onlineEconomyError)}</p>`:''}<p class="hint">A carteira e os carros online são controlados pelo Supabase. O saldo desta tela é separado da carreira local.</p>`;
}
