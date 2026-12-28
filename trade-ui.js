'use strict';
let tradeBoard=[],tradeOwn=[],tradeInbox=[],tradeBusy=false,tradeError='',tradePlayerSearch='',tradeModelSearch='';
const onlineGarageCars=()=>window.PATIO_ONLINE_V2?state.inventory.map(x=>({id:x.uid,car_id:x.carId,status:x.tradeListed?'listed':'owned'})):onlineEconomy?.cars||[];
const onlineOwnedCars=()=>onlineGarageCars().filter(x=>x.status==='owned');
function onlineCarName(row){const c=car(row.car_id);return c?c.brand+' '+c.name+' '+c.year:'Veículo indisponível';}
function tradeCard(t){
 const c=car(t.car_id);if(!c)return '';
 const own=onlineSession?.user.id===t.seller_id;
 return `<article class="car-card trade-card">${photo(c)}<div class="car-body"><small>${esc(t.company)} · ${esc(t.seller_name)}</small><h3>${esc(c.brand+' '+c.name)}</h3><p>${c.year} · ${esc(c.body||c.category)}</p><strong>${money(Number(t.asking_price))}</strong><p class="hint">Anúncio até ${esc(new Date(t.ends_at).toLocaleDateString('pt-BR'))}</p>
 ${own?'<span class="badge">Seu anúncio</span>':onlineSession?`<form class="trade-offer-form" data-listing="${esc(t.id)}"><label>Valor à vista · ${window.PATIO_ONLINE_V2?'saldo da concessionária':'carteira online'}<input name="amount" type="number" min="1" max="100000000" step="1" value="${Math.round(Number(t.asking_price))}" required></label><label>Pagamento<select name="payment"><option value="pix">Pix do jogo</option><option value="boleto">Boleto à vista do jogo</option></select></label><label>Carro na troca · ${window.PATIO_ONLINE_V2?'seu pátio':'garagem online'}<select name="trade_uid"><option value="">Nenhum</option>${onlineOwnedCars().map(x=>`<option value="${esc(x.id)}">${esc(onlineCarName(x))}</option>`).join('')}</select></label><label>Mensagem opcional<textarea name="message" maxlength="500" placeholder="Explique sua proposta…"></textarea></label><button class="button primary full">Enviar proposta</button></form><button class="button" data-trade-chat="${esc(t.seller_id)}">Conversar com vendedor</button>`:'<a class="button" href="#account">Entrar para negociar</a>'}</div></article>`;
}
function tradeView(){
 if(!cloudReady())return `${heading('Trocas entre jogadores.','O servidor online não está disponível nesta configuração.')}<section class="panel empty"><h2>Conexão indisponível</h2><p>Abra a versão hospedada e conectada ao Supabase para anunciar e negociar com outros jogadores.</p></section>`;
 const shown=tradeBoard.filter(t=>{const c=car(t.car_id);return c&&(!tradeModelSearch||`${c.brand} ${c.name} ${c.year}`.toLowerCase().includes(tradeModelSearch.toLowerCase()));});
 return `${heading('Trocas entre jogadores.',window.PATIO_ONLINE_V2?'Anuncie um carro do seu pátio e negocie à vista com outros jogadores.':'Anuncie um veículo da garagem online, faça propostas à vista e converse antes de fechar.')}
 <section class="panel"><h2>Pesquisar anúncios</h2>${onlineBalancePanel()}<form id="trade-search-form" class="trade-search"><label>Jogador ou concessionária<input name="player" maxlength="40" value="${esc(tradePlayerSearch)}" placeholder="Ex.: Horizonte Motors…"></label><label>Marca ou modelo<input id="trade-model-search" value="${esc(tradeModelSearch)}" placeholder="Ex.: Volkswagen Gol…"></label><button class="button">Buscar</button></form><p role="status">${tradeBusy?'Consultando…':tradeError?esc(tradeError):tradeBoard.length+' anúncios encontrados'}</p></section>
 ${onlineSession?`<section class="panel"><h2>${window.PATIO_ONLINE_V2?'Meu pátio':'Minha garagem online'}</h2><p>${window.PATIO_ONLINE_V2?'Anuncie aqui um carro da sua concessionária. Ele sai das propostas de clientes enquanto estiver à venda entre jogadores.':'Esta garagem é separada do pátio da carreira. Seus carros aqui vieram de leilões ou trocas validadas no servidor.'}</p><div class="online-garage">${onlineGarageCars().map(x=>{const c=car(x.car_id);return c?`<div class="info-row"><span>${esc(onlineCarName(x))}</span><b>${x.status==='listed'?'Anunciado':'Disponível'}</b></div>`:'';}).join('')||'<p>Você ainda não tem veículos. Compre um para começar.</p>'}</div><form id="trade-list-form" class="trade-search"><label>Veículo do pátio<select name="uid" required>${onlineOwnedCars().map(x=>`<option value="${esc(x.id)}">${esc(onlineCarName(x))}</option>`).join('')}</select></label><label>Preço à vista<input name="price" type="number" min="1" max="100000000" required placeholder="Valor pedido…"></label><button class="button primary" ${onlineOwnedCars().length?'':'disabled'}>Publicar anúncio</button></form>${tradeOwn.map(t=>`<div class="info-row"><span>${esc(onlineCarName(t))} · ${money(Number(t.asking_price))}</span><button class="button" data-trade-cancel="${esc(t.id)}">Cancelar anúncio</button></div>`).join('')}</section><section class="panel"><h2>Propostas recebidas</h2>${tradeInbox.map(o=>`<div class="trade-inbox-row"><div><b>${esc(o.buyer_name)} · ${esc(o.company)}</b><p>${esc(onlineCarName(o))} · ${money(Number(o.amount))} à vista${o.trade_car_id?' + '+esc(onlineCarName({car_id:o.trade_car_id}))+' na troca':o.trade_uid?' + carro online na troca':''}</p><p>${esc(o.message||'Sem mensagem inicial.')}</p></div><div class="flow-actions"><button class="button" data-trade-chat="${esc(o.buyer_id)}">Conversar</button><button class="button primary" data-trade-accept="${esc(o.id)}">Aceitar</button><button class="button" data-trade-decline="${esc(o.id)}">Recusar</button></div></div>`).join('')||'<p>Nenhuma proposta pendente.</p>'}</section>`:'<section class="panel"><h2>Participe das trocas</h2><p>Você pode ver os anúncios sem conta. Entre para negociar e concluir negócios com outros jogadores.</p><a class="button primary" href="#account">Entrar na conta</a></section>'}
 <div id="trade-results" class="car-grid">${tradeBusy&&!shown.length?'<div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div>':shown.map(tradeCard).join('')||'<p>Nenhum carro corresponde à busca.</p>'}</div>`;
}
nav.splice(nav.findIndex(x=>x[0]==='ranking'),0,['trades','Trocas entre jogadores','car']);views.trades=tradeView;renderNav();
async function loadTrades(){
 if(tradeBusy||!cloudReady())return;tradeBusy=true;tradeError='';
 try{
  tradeBoard=await cloudRequest(window.PATIO_ONLINE_V2?'/rest/v1/rpc/patio_trade_board_v2_game':'/rest/v1/rpc/patio_trade_board_v3',{p_search:tradePlayerSearch},window.PATIO_ONLINE_V2?await token():undefined);
  if(onlineSession){const t=await token(),uid=encodeURIComponent(onlineSession.user.id);[tradeOwn,tradeInbox]=await Promise.all([
   window.PATIO_ONLINE_V2?cloudRequest('/rest/v1/rpc/patio_trade_own_v2',{},t):cloudRequest('/rest/v1/patio_trades?select=id,car_id,asking_price,inventory_uid&seller_id=eq.'+uid+'&status=eq.open',undefined,t,'GET'),
   cloudRequest(window.PATIO_ONLINE_V2?'/rest/v1/rpc/patio_trade_inbox_v2_game':'/rest/v1/rpc/patio_trade_inbox_v2',{},t)]);await refreshOnlineEconomy();}
 }catch(e){tradeError=e.message||'Falha ao carregar trocas.';}
 finally{tradeBusy=false;if(route==='trades')render();}
}
async function tradeAction(path,body){
 if(!onlineSession)throw Error('Entre na conta para negociar.');
 const mapping={patio_trade_list:'patio_trade_list_v2',patio_trade_offer_create:'patio_trade_offer_v2',patio_trade_cancel:'patio_trade_cancel_v2',patio_trade_accept:'patio_trade_accept_v2',patio_trade_decline:'patio_trade_decline_v2'};
 const result=await cloudRequest('/rest/v1/rpc/'+(window.PATIO_ONLINE_V2?mapping[path]:path),body,await token());
 if(window.PATIO_ONLINE_V2&&result?.state){cloudVersion=result.revision;replaceCareerState(result.state);}
 await refreshOnlineEconomy();await loadTrades();return result;
}
document.addEventListener('submit',async e=>{
 const form=e.target;if(!['trade-search-form','trade-list-form'].includes(form.id)&&!form.matches('.trade-offer-form'))return;e.preventDefault();
 if(form.id==='trade-search-form'){tradePlayerSearch=String(new FormData(form).get('player')||'').trim();await loadTrades();return;}
 const button=form.querySelector('button[type=submit],button:not([type])');if(button)button.disabled=true;
 try{const d=new FormData(form);
  if(form.id==='trade-list-form'){await tradeAction('patio_trade_list',{p_uid:d.get('uid'),p_price:Number(d.get('price'))});toast('Carro anunciado para outros jogadores.');}
  else{const message=String(d.get('message')||'').trim();if(message&&!PatioModeration.check(message,{max:500}).ok)throw Error(PatioModeration.GENERIC);await tradeAction('patio_trade_offer_create',{p_listing:form.dataset.listing,p_amount:Number(d.get('amount')),p_payment:d.get('payment'),p_trade_uid:d.get('trade_uid')||null,p_message:message});toast('Proposta enviada ao vendedor.');}
 }catch(err){toast(err.message||'Não foi possível concluir.');if(button)button.disabled=false;}
});
document.addEventListener('input',e=>{if(e.target.id!=='trade-model-search')return;tradeModelSearch=e.target.value;const box=document.querySelector('#trade-results');if(box)box.innerHTML=tradeBoard.filter(t=>{const c=car(t.car_id);return c&&`${c.brand} ${c.name} ${c.year}`.toLowerCase().includes(tradeModelSearch.toLowerCase());}).map(tradeCard).join('')||'<p>Nenhum carro corresponde à busca.</p>';});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-trade-cancel],[data-trade-accept],[data-trade-decline],[data-trade-chat]');if(!b)return;b.disabled=true;
 try{
  if(b.dataset.tradeCancel){await tradeAction('patio_trade_cancel',{p_listing:b.dataset.tradeCancel});toast('Anúncio cancelado; carro devolvido à garagem online.');}
  else if(b.dataset.tradeAccept){await tradeAction('patio_trade_accept',{p_offer:b.dataset.tradeAccept});toast('Troca concluída. Os carros e o saldo online foram transferidos.');}
  else if(b.dataset.tradeDecline){await tradeAction('patio_trade_decline',{p_offer:b.dataset.tradeDecline});toast('Proposta recusada.');}
  else if(b.dataset.tradeChat){chatActive=await cloudRequest('/rest/v1/rpc/patio_chat_start',{p_recipient:b.dataset.tradeChat},await token());location.hash='chat';await loadChat();}
 }catch(err){toast(err.message||'Não foi possível concluir.');b.disabled=false;}
});
window.addEventListener('hashchange',()=>{if(location.hash==='#trades')loadTrades();});
setInterval(()=>{if(route==='trades')loadTrades();},30000);
if(route==='trades')loadTrades();render();
