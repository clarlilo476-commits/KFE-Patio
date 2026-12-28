'use strict';
function adminBlockedView(title){
 return `${heading(title,'Esta carreira recebeu ajustes administrativos.',false)}<section class="panel admin-notice"><h2>Operação indisponível nesta carreira</h2><p>Os valores ajustados servem para testar compras e negociações com clientes do jogo. Leilões e trocas entre jogadores ficam desativados para preservar o mercado online.</p><a class="button primary" href="#admin">Voltar ao painel do administrador</a></section>`;
}
const originalAdminAuctions=views.auctions,originalAdminTrades=views.trades,originalAdminRanking=views.ranking;
views.auctions=()=>state.adminModified?adminBlockedView('Leilões ao vivo.'):originalAdminAuctions();
views.trades=()=>state.adminModified?adminBlockedView('Trocas entre jogadores.'):originalAdminTrades();
views.ranking=()=>`${state.adminModified?'<section class="panel admin-notice"><b>Conta do criador</b><p>Sua concessionária continua no ranking com os valores ajustados.</p></section>':''}${originalAdminRanking()}`;
views.admin=()=>{
 if(!onlineSession||!adminAvailable)return empty('Painel indisponível.','Entre com a conta autorizada para abrir a administração.','#account','Ver conta');
 const reserved=(state.auctionHold||0)>0,tradeListed=state.inventory.some(i=>i.tradeListed),blocked=reserved||tradeListed;
 return `${heading('Administração.','Ajuste os indicadores da sua carreira principal para testar o jogo.',false)}
 <section class="panel admin-notice"><div class="panel-title"><h2>Carreira principal</h2><span class="badge ${state.adminModified?'yellow':'blue'}">${state.adminModified?'Conta do criador':'Ainda sem ajustes'}</span></div>
 <p>Sua conta de criador permanece no ranking mesmo após ajustes. Leilões e trocas entre jogadores continuam desativados para esta carreira após o primeiro ajuste. Compras, vendas e propostas de clientes continuam disponíveis.</p>
 ${reserved?'<p class="red">Há dinheiro reservado em leilão. Aguarde a liberação antes de ajustar.</p>':''}${tradeListed?'<p class="red">Você tem um anúncio ativo entre jogadores. <a href="#trades">Abra Trocas e cancele o anúncio</a> para liberar os ajustes.</p>':''}<p class="hint">Encerre também propostas pendentes entre jogadores antes do primeiro ajuste.</p></section>
 <section class="panel admin-controls"><h2>Ajustar indicadores</h2><p>Os valores são validados e salvos pelo servidor. Limite de caixa e lucro: R$ 100 milhões.</p>
 <form id="admin-adjust-form"><div class="admin-fields"><label>Dinheiro no caixa<input name="cash" type="number" min="0" max="100000000" step="0.01" value="${state.cash}" required></label>
 <label>Lucro acumulado<input name="profit" type="number" min="-100000000" max="100000000" step="0.01" value="${state.profit}" required></label>
 <label>Reputação<input name="reputation" type="number" min="0" max="100" step="0.1" value="${state.reputation}" required></label>
 <label>Vendas concluídas<input name="sales" type="number" min="0" max="10000" step="1" value="${state.sales}" required></label></div>
 <button class="button primary" ${blocked||!state.started?'disabled':''}>Salvar ajustes na carreira</button></form>
 <p class="hint">Patrimônio estimado após o ajuste: ${money(E.worth(state,catalog))}. Ampliações e oficina continuam disponíveis na estrutura da concessionária.</p></section>`;
};
const originalAdminRender=render;
render=function(){
 for(const id of ['facilities','profile','account','support','admin','settings']){const index=nav.findIndex(entry=>entry[0]===id);if(index>=0)nav.splice(index,1);}
 const chatIndex=nav.findIndex(entry=>entry[0]==='chat'),rankIndex=nav.findIndex(entry=>entry[0]==='ranking');
 if(chatIndex>=0&&rankIndex>=0&&chatIndex>rankIndex){const [chatEntry]=nav.splice(chatIndex,1);nav.splice(nav.findIndex(entry=>entry[0]==='ranking'),0,chatEntry);}
 originalAdminRender();
 const settingsButton=document.querySelector('.settings-button');
 if(settingsButton){if(['settings','patches','account','profile','support','admin'].includes(route))settingsButton.setAttribute('aria-current','page');else settingsButton.removeAttribute('aria-current');}
 if(state.adminModified){
  if(route!=='admin')document.querySelector('#main')?.insertAdjacentHTML('afterbegin','<div class="admin-banner" role="status"><b>Conta do criador</b><span>Sua concessionária participa do ranking. Trocas e lances ficam desativados após ajustes.</span><a href="#admin">Abrir painel</a></div>');
 }
};
const adminSettingsView=views.settings;
views.settings=()=>adminSettingsView()+`<section class="panel"><h2>Conta e suporte</h2><div class="flow-actions"><a class="button" href="#account">Minha conta</a><a class="button" href="#profile">Meu perfil</a><a class="button" href="#support">Ajuda e denúncias</a>${adminAvailable?'<a class="button primary" href="#admin">Administração</a>':''}</div></section>`;
const dealershipInventoryView=views.inventory,dealershipFacilityView=views.facilities;
const dealershipPages=active=>`<div class="settings-tabs dealership-pages" aria-label="Páginas da concessionária"><a class="button ${active==='inventory'?'primary':''}" href="#inventory" ${active==='inventory'?'aria-current="page"':''}>Veículos do pátio</a><a class="button ${active==='facilities'?'primary':''}" href="#facilities" ${active==='facilities'?'aria-current="page"':''}>Estrutura e oficina</a></div>`;
views.inventory=()=>dealershipPages('inventory')+dealershipInventoryView();
views.facilities=()=>dealershipPages('facilities')+dealershipFacilityView();
render();
