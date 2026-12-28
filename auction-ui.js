'use strict';
let liveLots=null,auctionLoading=false,auctionError='',auctionFetched=0;
function auctionLiveView(){
 if(!cloudReady())return `${heading('Leilões ao vivo.','O servidor online não está disponível nesta configuração.')}<section class="panel empty"><h2>Conexão indisponível</h2><p>Abra a versão hospedada e conectada ao Supabase para acompanhar os lotes e dar lances.</p></section>`;
 const rows=liveLots||[];
 return `${heading('Leilões ao vivo.','Lances feitos por jogadores conectados. Os horários seguem o relógio real.')}
 <section class="panel"><div class="panel-title"><h2>Eventos de carros raros</h2><button class="button" data-auction-refresh ${auctionLoading?'disabled':''}>Atualizar lotes</button></div>
 <p>Modelos raros surgem três vezes por semana; quatro eventos especiais acontecem a cada mês. O lance inicial é 75% do preço-base do modelo. Eventos duram de 30 a 60 minutos.</p>
 ${onlineBalancePanel()}<p role="status">${auctionLoading?'Consultando leilões…':auctionError?esc(auctionError):auctionFetched?'Atualizado às '+new Date(auctionFetched).toLocaleTimeString('pt-BR'):''}</p></section>
 ${rows.length?`<div class="car-grid">${rows.map(l=>{const c=car(l.car_id),minimum=Number(l.top_bid||0)?Number(l.top_bid)+Number(l.bid_increment):Number(l.opening_bid);return `<article class="car-card auction-live-card">${c?photo(c):''}<div class="car-body"><span class="badge ${l.rarity==='mythic'?'yellow':'blue'}">${l.rarity==='mythic'?'Evento especial · modelo raro':'Modelo raro'}</span><h3>${c?esc(c.brand+' '+c.name+' '+c.year):'Modelo indisponível'}</h3><p>Maior lance: <b>${money(Number(l.top_bid||0))}</b></p><p>Próximo lance mínimo: <b>${money(minimum)}</b></p><p>Encerra: ${esc(new Date(l.ends_at).toLocaleString('pt-BR'))}</p>${onlineSession?`<form class="auction-bid-form" data-lot="${esc(l.id)}"><label>Seu lance · caixa da concessionária<input type="number" name="amount" min="${minimum}" max="100000000" step="${Number(l.bid_increment)}" value="${minimum}" required></label><button class="button primary" ${(window.PATIO_ONLINE_V2?state.cash<minimum:onlineEconomy&&Number(onlineEconomy.balance)<minimum)?'disabled':''}>Dar lance</button></form>`:'<a class="button" href="#account">Entrar para dar lance</a>'}</div></article>`;}).join('')}</div>`:auctionLoading?'<div class="car-grid"><div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div></div>':'<section class="panel empty"><h2>Nenhum leilão aberto agora</h2><p>Os lotes aparecem nos horários programados. Atualize esta tela quando voltar.</p></section>'}`;
}
views.auctions=auctionLiveView;
mountOnlineAuctions=function(){};
async function loadLiveAuctions(){
 if(auctionLoading||!cloudReady())return;
 auctionLoading=true;auctionError='';
 try{liveLots=await cloudRequest(window.PATIO_ONLINE_V2?'/rest/v1/rpc/patio_auction_board_v2':'/rest/v1/rpc/patio_auction_board',{},window.PATIO_ONLINE_V2?await token():undefined);if(onlineSession)await refreshOnlineEconomy();auctionFetched=Date.now();}
 catch(e){auctionError=e.message||'Não foi possível consultar os lotes.';}
 finally{auctionLoading=false;if(route==='auctions')render();}
}
document.addEventListener('click',e=>{if(e.target.closest('[data-auction-refresh]'))loadLiveAuctions();});
document.addEventListener('submit',async e=>{
 const form=e.target;if(!form.matches('.auction-bid-form'))return;e.preventDefault();
 if(!onlineSession)return toast('Entre na conta para participar.');
 const amount=Number(new FormData(form).get('amount'));if(!Number.isFinite(amount))return;
 const button=form.querySelector('button');button.disabled=true;
 try{
  if(window.PATIO_ONLINE_V2){const result=await cloudRequest('/rest/v1/rpc/patio_auction_place_bid_v2',{p_lot:form.dataset.lot,p_amount:amount},await token());cloudVersion=result.revision;replaceCareerState(result.state);toast('Lance registrado. O valor ficou reservado no caixa da concessionária.');await loadLiveAuctions();return;}
  const snapshot=await cloudRequest('/rest/v1/rpc/patio_auction_place_bid',{p_lot:form.dataset.lot,p_amount:amount},await token());
  if(!Number.isFinite(Number(snapshot.balance)))throw Error('O lance foi enviado. Atualize para consultar o saldo online.');
  onlineEconomy=snapshot;toast('Lance registrado. O valor ficou reservado na carteira online.');await loadLiveAuctions();
 }catch(err){toast(err.message||'Não foi possível registrar o lance.');button.disabled=false;}
});
window.addEventListener('hashchange',()=>{if(location.hash==='#auctions')loadLiveAuctions();});
setInterval(()=>{if(route==='auctions')loadLiveAuctions();},30000);
if(route==='auctions')loadLiveAuctions();
render();
