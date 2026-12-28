'use strict';
// Shared with app.js. Drafts stay separate from the last offer accepted by the client.
const dealDrafts = new Map();
function priceControl(it,c) {
  const maximum=Math.min(100000000,Math.ceil(Math.max(E.market(state,c,it)*2,it.price*1.2)/1000)*1000);
  return `<div class="price-controller"><div class="range-heading"><label for="listing-price">Preço do anúncio</label><output id="listing-price-value" for="listing-price">${money(it.price)}</output></div>
    <input class="price-range" id="listing-price" name="price" type="range" min="1" max="${maximum}" step="1" value="${Math.round(it.price)}" aria-valuetext="${money(it.price)}">
    <div class="range-scale"><span>Mais competitivo</span><span>Maior margem</span></div>
    <div class="range-tools"><button type="button" class="button" data-action="price-nudge" data-id="-100" aria-label="Diminuir preço em 100 reais">− R$ 100</button><button type="button" class="button" data-action="price-nudge" data-id="100" aria-label="Aumentar preço em 100 reais">+ R$ 100</button><button type="button" class="button text" data-action="price-expand">Ampliar faixa</button></div>
    <p class="hint">Arraste a barra. Use as setas do teclado para ajustar de R$ 1 em R$ 1. Limite atual: <span id="listing-limit">${money(maximum)}</span>.</p></div>`;
}
function paintRanges(container=document) {
  container.querySelectorAll('input[type="range"]').forEach(range=>{
    const percent=(Number(range.value)-Number(range.min))/(Number(range.max)-Number(range.min)||1)*100;
    range.style.setProperty('--range-fill',percent+'%');
  });
}
function paymentLabel(o) {
  return o.type==='installment'?`${o.entryPercent??40}% de entrada + ${o.installments??6} parcelas`:o.type==='trade'?'Troca + diferença':'À vista · '+(o.payment||'Pix');
}
function carMini(c,it) {
  return `<a class="proposal-car" href="#car/owned:${esc(it.uid)}">${photo(c)}<span><b>${esc(c.brand+' '+c.name)}</b><small>${c.year} · ${c.engine} L · ${num(it.km)} km</small><small>Ver veículo ↗</small></span></a>`;
}
function clientInitials(o) {return esc(o.name.split(' ').map(x=>x[0]).join(''));}
function offerSummary(o,c,it) {
  const t=E.saleTerms(o,c),margin=E.round(o.price-it.cost-t.costs);
  return `<small class="muted">Oferta vigente do cliente</small><div class="offer">${money(o.price)}</div><p class="${margin>=0?'green':'red'}">Margem: ${money(margin)}</p>
    <p>${o.type==='installment'?`${money(t.grossCash)} de entrada<br>${o.installments??6} × ${money(t.installment)}`:o.type==='trade'?`${esc(car(o.tradeId).brand+' '+car(o.tradeId).name)} avaliado em ${money(o.tradeValue)}<br>Diferença: ${money(t.grossCash)}`:`Pagamento no ${esc(o.payment||'Pix')}`}</p>
    ${t.costs?`<small>Benefícios: ${money(t.costs)} de custo</small>`:''}`;
}
let inboxTab='proposals';
document.addEventListener('click',e=>{const tab=e.target.closest('[data-inbox-tab]');if(!tab)return;inboxTab=tab.dataset.inboxTab;render();});
function inboxTabs(){return `<div class="segments inbox-tabs" role="group" aria-label="Tipo de atendimento"><button data-inbox-tab="proposals" class="${inboxTab==='proposals'?'active':''}" aria-pressed="${inboxTab==='proposals'}">Propostas <span class="badge">${state.offers.length}</span></button><button data-inbox-tab="orders" class="${inboxTab==='orders'?'active':''}" aria-pressed="${inboxTab==='orders'}">Encomendas <span class="badge">${(state.orders||[]).filter(o=>o.status==='searching').length}</span></button></div>`;}
function proposalsView() {
  if(inboxTab==='orders')return `${heading('Encomendas.','Pedidos de modelos específicos e entregas em andamento.')}${inboxTabs()}${leadPanel()}`;
  return `${heading('Propostas.','Negocie com clientes interessados nos seus veículos.')}${inboxTabs()}<div class="notice warning">${icon('mail')} Você pode negociar preço, pagamento, troca e benefícios. A venda só acontece ao aceitar a oferta vigente.</div>
    ${state.offers.length?state.offers.map(o=>{
      const it=item(o.uid),c=car(it.carId),latest=[...o.history].reverse().find(m=>m.speaker==='client');
      return `<article class="proposal proposal-rich"><div class="proposal-main"><div class="client-line"><span class="avatar">${clientInitials(o)}</span><div><h2>${esc(o.name)}</h2><small>${esc(o.profile.buyerLabel||o.profile.label)} · ${esc(o.profile.city)}</small></div><span class="badge ${o.closed?'red':o.lastResponse==='accepted'?'':'blue'}">${o.closed?'Conversa encerrada':o.lastResponse==='accepted'?'Acordo aprovado':paymentLabel(o)}</span></div>
        ${carMini(c,it)}<div class="quote">“${esc(latest?.text||'Vamos conversar sobre esse carro?')}”</div><div class="proposal-meta">${o.received===state.day?'<span class="badge">Chegou hoje</span>':''}<span>Prioridade: ${esc(o.profile.priority)}</span><span>Válida até o dia ${o.expires}</span></div>
        <div class="flow-actions"><button class="button primary" data-action="counter" data-id="${esc(o.id)}">${o.closed?'Ver conversa':'Negociação'} ${icon('arrow')}</button><button class="button" data-action="accept" data-id="${esc(o.id)}" ${o.closed?'disabled':''}>Aceitar oferta</button><button class="button text" data-action="client-profile" data-id="${esc(o.id)}">Ver perfil</button><button class="button text" data-action="reject" data-id="${esc(o.id)}">${o.closed?'Arquivar':'Recusar'}</button></div></div><div class="proposal-summary">${offerSummary(o,c,it)}</div></article>`;
    }).join(''):empty('Caixa de entrada em dia.','Anuncie um veículo e avance o dia para receber novas propostas.','#inventory','Ver meus veículos')}`;
}
function draftFor(o){if(!dealDrafts.has(o.id))dealDrafts.set(o.id,structuredClone(N.current(o)));return dealDrafts.get(o.id);}
function negotiationFeedback(o){if(!['declined','counter'].includes(o.lastResponse))return '';return `<p class="deal-response" role="status">${o.lastResponse==='declined'?'O cliente recusou sua última proposta.':'O cliente enviou uma contraproposta.'} A barra mostra agora a oferta vigente de ${money(o.price)}. Ajuste as condições para tentar novamente.</p>`;}
function dealView(id) {
  const o=state.offers.find(o=>o.id===id),it=o&&item(o.uid),c=it&&car(it.carId);
  if(!o||!it)return empty('Esta negociação já terminou.','Encontre sua próxima oportunidade na caixa de propostas.','#inbox','Ver propostas');
  const d=draftFor(o),t=E.saleTerms(o,c),p=o.profile,disabled=o.closed||o.rounds>=4||o.expires<state.day;
  const seller=E.STAFF.filter(e=>state.staff.includes(e.id)&&e.category==='Vendedor').sort((a,b)=>EmployeeSystem.current(b,state).skills.negotiation-EmployeeSystem.current(a,state).skills.negotiation)[0],sellerName=seller?seller.name:'Você';
  const max=Math.min(100000000,Math.ceil(Math.max(E.market(state,c,it)*1.8,d.price*1.2,o.price*1.4)/1000)*1000);
  return `${heading('Vamos fechar um bom negócio.',`Negociação com ${esc(o.name)} · ${o.rounds} de 4 contrapropostas enviadas`,false)}<div class="deal-nav"><a href="#inbox" class="button text">← Voltar às propostas</a><span class="badge ${o.closed?'red':''}">${o.closed?'Cliente encerrou a conversa':o.lastResponse==='accepted'?'Acordo aprovado · pronto para fechar':'Proposta válida até o dia '+o.expires}</span></div>
    <div class="deal-layout"><div class="deal-context">${carMini(c,it)}
      <section class="panel client-profile" id="customer-profile" tabindex="-1"><div class="client-line"><span class="avatar">${clientInitials(o)}</span><div><h2>${esc(o.name)}</h2><small>${esc(p.city)} · Cliente fictício</small></div><span class="badge neutral">${esc(p.buyerLabel||p.label)}</span></div>
        ${loyaltyPanel(o.name)}<p class="client-motive">“${esc(p.motive)}”</p><div class="client-facts"><div><small>Perfil de compra</small><b>${esc(p.buyerLabel||p.label)}</b></div><div><small>Conhecimento de carros</small><b>${esc(p.knowledge||'Intermediário')}</b></div><div><small>Prioridade</small><b>${esc(p.priority)}</b></div><div><small>Faixa de pesquisa</small><b>${o.asked.includes('budget')?`${money(p.budgetLow)} – ${money(p.budgetHigh)}`:'Pergunte ao cliente'}</b></div><div><small>Preferência</small><b>${o.preferredType==='cash'?'Pagamento à vista':o.preferredType==='trade'?'Usar '+car(o.tradeId).brand+' '+car(o.tradeId).name+' na troca':'Facilidade nas parcelas'}</b></div><div><small>Disposição para negociar</small><b>${o.closed?'Encerrada':o.rounds>=4?'Oferta final':o.rounds>2?'Pouca paciência':o.rounds>0?'Ouvindo propostas':'Conversa aberta'}</b></div></div>
        <div class="client-tip">${icon('shield')}<p><b>Como este comprador decide</b><br>${esc(p.characteristic||p.tip)} A faixa de pesquisa não garante aceitação.</p></div>
        <div class="credit-strip">${o.checked?`<span>Risco-base consultado: <b>${Math.round(o.risk*100)}%</b> por parcela. Prazos e entrada alteram esse risco.</span>`:`<span>Histórico de pagamento ainda não consultado.</span><button class="button text" data-action="credit-check" data-id="${esc(o.id)}" ${o.closed?'disabled':''}>Consultar · ${E.hasRole(state,'analyst')?'grátis':money(180)}</button>`}</div>
      </section>
      <section class="panel conversation"><div class="panel-title"><h2>A conversa até aqui</h2><small>Respostas prontas</small></div><div class="message-list" aria-label="Histórico da negociação">${o.history.map(m=>`<div class="message ${m.speaker==='seller'?'from-seller':'from-client'}"><small>${m.speaker==='seller'?esc(sellerName):esc(o.name.split(' ')[0])}</small><p>${esc(m.text)}</p></div>`).join('')}</div>
        <div class="conversation-prompts">${[['budget','Perguntar orçamento'],['priority','Entender prioridade'],['payment','Conversar sobre pagamento'],['car','Conversar sobre o carro'],['details','Explicar características']].map(([topic,label])=>`<button class="button" data-action="ask-client" data-id="${esc(o.id)}" data-topic="${topic}" ${o.asked.includes(topic)||o.closed?'disabled':''}>${label}</button>`).join('')}</div><div class="conversation-prompts document-replies"><button class="button" data-action="answer-docs" data-choice="truth" data-id="${esc(o.id)}" ${o.documentAnswered||o.closed?'disabled':''}>Explicar documentação</button>${!it.documents?`<button class="button" data-action="answer-docs" data-choice="regularize" data-id="${esc(o.id)}" ${o.documentAnswered||o.closed?'disabled':''}>Oferecer regularização</button><button class="button" data-action="answer-docs" data-choice="claim-clear" data-id="${esc(o.id)}" ${o.documentAnswered||o.closed?'disabled':''}>Dizer que está em dia</button>`:''}</div>${o.testDriveRequested?`<div class="test-drive-request"><b>Pedido de test-drive</b><p>${o.testDriveResolved?'Teste já respondido.':'O cliente quer dirigir antes de decidir. Há um pequeno risco de avaria.'}</p>${o.testDriveResolved?'':`<button class="button primary" data-action="test-drive" data-id="${esc(o.id)}" data-choice="accept">Permitir teste</button> <button class="button" data-action="test-drive" data-id="${esc(o.id)}" data-choice="reject">Recusar teste</button>`}</div>`:''}<p class="hint">Perguntas e respostas claras não gastam rodadas. Informações incorretas prejudicam sua reputação.</p>
      </section>
      <section class="panel current-agreement"><div class="panel-title"><h2>Oferta vigente</h2><span class="badge">Confirmada pelo cliente</span></div><p>${esc(N.termsText(N.current(o)))}.</p><div class="info-row"><span>Entrada líquida no caixa</span><b>${money(t.netCash)}</b></div><div class="info-row"><span>A receber depois</span><b>${money(t.remaining)}</b></div>${o.paymentRequest?`<div class="payment-request"><b>Pagamento ainda não confirmado</b><p>O cliente promete pagar o valor total em até três dias. Entregar agora pode resultar em atraso ou perda do carro. A análise de crédito reduz o risco.</p><button class="button danger" data-action="payment-decision" data-id="${esc(o.id)}" data-choice="accept">Entregar a crédito</button> <button class="button" data-action="payment-decision" data-id="${esc(o.id)}" data-choice="reject">Exigir pagamento</button></div>`:''}<button class="button primary full" data-action="accept" data-id="${esc(o.id)}" ${o.paymentRequest||o.closed||o.expires<state.day?'disabled':''}>Aceitar oferta e vender · ${money(o.price)}</button><p class="hint">Alterar a barra à direita prepara uma negociação. Esta oferta só muda quando o cliente responde.</p></section>
    </div><section class="panel negotiation-panel"><div class="panel-title"><h2>Sua negociação</h2><span class="badge blue">${4-o.rounds} rodadas restantes</span></div>${negotiationFeedback(o)}<form id="negotiation-form" data-id="${esc(o.id)}"><fieldset ${disabled?'disabled':''} class="deal-fields"><legend class="sr-only">Condições da negociação</legend>
      <div class="range-heading"><label for="deal-price">Valor do veículo</label><output id="deal-price-value" for="deal-price">${money(d.price)}</output></div><input class="price-range" id="deal-price" name="deal-price" type="range" min="${Math.max(1,Math.floor(c.base*.4))}" max="${max}" step="1" value="${Math.round(d.price)}" aria-valuetext="${money(d.price)}"><div class="range-scale"><span>Mais chance de fechar</span><span>Maior margem</span></div>
      <div class="deal-reference"><span>Mercado do jogo <b>${money(E.market(state,c,it))}</b></span><span>Seu custo <b>${money(it.cost)}</b></span></div>
      <div class="form-row"><label>Condição de pagamento<select name="deal-type" id="deal-type"><option value="cash" ${d.type==='cash'?'selected':''}>À vista</option><option value="installment" ${d.type==='installment'?'selected':''}>Entrada + parcelas</option>${o.tradeId?`<option value="trade" ${d.type==='trade'?'selected':''}>Troca + diferença</option>`:''}</select></label><label>Forma de pagamento<select name="deal-payment" id="deal-payment"><option ${d.payment==='Pix'?'selected':''}>Pix</option><option ${d.payment==='Boleto'?'selected':''}>Boleto</option></select></label></div>
      <div id="installment-controls" ${d.type!=='installment'?'hidden':''}><div class="range-heading"><label for="deal-entry">Entrada</label><output id="deal-entry-value" for="deal-entry">${d.entryPercent}%</output></div><input class="price-range" id="deal-entry" name="deal-entry" type="range" min="20" max="80" step="5" value="${d.entryPercent}"><label>Número de parcelas<select id="deal-installments" name="deal-installments">${[3,6,9,12].map(n=>`<option value="${n}" ${n===d.installments?'selected':''}>${n} parcelas · uma a cada 7 dias</option>`).join('')}</select></label></div>
      ${o.tradeId?`<div id="trade-controls" ${d.type!=='trade'?'hidden':''}><div class="range-heading"><label for="deal-trade">Avaliação do ${esc(car(o.tradeId).brand+' '+car(o.tradeId).name)} na troca</label><output id="deal-trade-value" for="deal-trade">${money(d.tradeValue)}</output></div><input class="price-range" id="deal-trade" name="deal-trade" type="range" min="${Math.ceil(o.initialTradeValue*.7)}" max="${Math.floor(o.initialTradeValue*1.15)}" step="1" value="${Math.round(d.tradeValue)}"><p class="hint">${esc(car(o.tradeId).brand+' '+car(o.tradeId).name)} ${car(o.tradeId).year} · Estado e quilometragem são confirmados quando o carro entra no pátio. A avaliação vira custo da troca.</p></div>`:''}
      <div class="deal-benefits"><h3>Um motivo a mais para fechar</h3><label class="check-option"><input type="checkbox" id="deal-revision" name="deal-revision" ${d.extras.revision?'checked':''}><span><b>Entregar com revisão</b><small>Custo de ${money(c.base*.015)} na venda</small></span></label><label class="check-option"><input type="checkbox" id="deal-ipva" name="deal-ipva" ${d.extras.ipva?'checked':''}><span><b>Próximo IPVA por nossa conta</b><small>Custo de ${money(c.base*.025)} na venda</small></span></label></div>
      <div id="deal-preview" class="deal-preview"></div><button type="submit" class="button primary full">Enviar negociação ${icon('arrow')}</button></fieldset></form>${disabled?`<p class="hint">${o.closed?'O cliente encerrou a conversa. Outras oportunidades chegam a cada dia.':'Você usou as quatro rodadas. Ainda pode aceitar a oferta vigente.'}</p>`:'<p class="hint">Os benefícios só são cobrados se a venda for concluída.</p>'}</section></div>`;
}
function readDealDraft(){
  const form=$('#negotiation-form');if(!form)return null;
  const o=state.offers.find(o=>o.id===form.dataset.id);if(!o)return null;
  const draft={price:Number($('#deal-price').value),type:$('#deal-type').value,payment:$('#deal-payment').value,entryPercent:Number($('#deal-entry').value),installments:Number($('#deal-installments').value),tradeValue:$('#deal-trade')?Number($('#deal-trade').value):0,extras:{revision:$('#deal-revision').checked,ipva:$('#deal-ipva').checked}};
  dealDrafts.set(o.id,draft);return {o,draft};
}
function refreshDealPreview(){
  const data=readDealDraft();if(!data)return;const {o,draft:d}=data,r=N.review(state,catalog,o,d);
  $('#deal-price-value').textContent=money(d.price);$('#deal-price').setAttribute('aria-valuetext',money(d.price));$('#deal-entry-value').textContent=d.entryPercent+'%';$('#deal-entry').setAttribute('aria-valuetext',d.entryPercent+' por cento');
  $('#installment-controls').hidden=d.type!=='installment';if($('#trade-controls')){$('#trade-controls').hidden=d.type!=='trade';$('#deal-trade-value').textContent=money(d.tradeValue);$('#deal-trade').setAttribute('aria-valuetext',money(d.tradeValue));}
  const box=$('#deal-preview');if(r.error){box.innerHTML=`<p class="red">${esc(r.error)}</p>`;return;}
  box.innerHTML=`<div class="info-row"><span>Chance estimada de aceitação direta</span><strong class="${!o.asked.includes('budget')||!o.asked.includes('payment')?'muted':(r.acceptChance??r.chance)<35?'red':'green'}">${o.asked.includes('budget')&&o.asked.includes('payment')?(r.acceptChance??r.chance)+'%':'?'}</strong></div>${o.asked.includes('budget')&&o.asked.includes('payment')?`<div class="chance"><div style="width:${r.acceptChance??r.chance}%"></div></div>`:'<p class="hint">Pergunte sobre orçamento e pagamento para revelar a estimativa.</p>'}<div class="info-row"><span>Margem após benefícios</span><b class="${r.margin<0?'red':'green'}">${money(r.margin)}</b></div><div class="info-row"><span>Entra no caixa agora</span><b>${money(r.netCash)}</b></div>${d.type==='installment'?`<div class="info-row"><span>Cliente paga depois</span><b>${d.installments} × ${money(r.installment)}</b></div><small class="muted">Risco por parcela: ${o.checked?Math.round(r.risk*100)+'%':'consulte o perfil para estimar'}</small>`:''}${r.discountPossible?'<p class="hint">Este perfil pode pedir desconto antes de fechar.</p>':''}<ul>${r.reasons.map(reason=>`<li>${esc(reason)}</li>`).join('')}</ul>`;
  paintRanges($('#negotiation-form'));
}
function soundSettings(){return `<section class="panel"><h2>O som de um bom negócio</h2><p>Efeitos curtos para compras, vendas, respostas e novas propostas. Funcionam offline.</p><label class="check-option"><input id="sound-enabled" type="checkbox" ${state.soundEnabled?'checked':''}><span><b>Ativar efeitos sonoros</b><small>Sem música de fundo</small></span></label><div class="range-heading"><label for="sound-volume">Volume dos efeitos</label><output id="sound-volume-value" for="sound-volume">${Math.round(state.soundVolume*100)}%</output></div><input class="price-range" id="sound-volume" type="range" min="0" max="100" value="${Math.round(state.soundVolume*100)}" aria-valuetext="${Math.round(state.soundVolume*100)} por cento"><div class="flow-actions"><button class="button" data-action="test-sound" data-id="sale">Ouvir venda</button><button class="button" data-action="test-sound" data-id="buy">Ouvir compra</button><button class="button" data-action="test-sound" data-id="proposal">Ouvir proposta</button></div><p class="hint" id="sound-status" role="status">O navegador libera o áudio após uma interação sua.</p></section>`;}
function playSound(name){window.GameSounds.configure(state.soundEnabled,state.soundVolume);return window.GameSounds.play(name);}
function finishSale(id){
  const o=state.offers.find(o=>o.id===id),it=o&&item(o.uid);if(!o||!it)return toast('Esta proposta não está mais disponível.');
  const c=car(it.carId),terms=E.saleTerms(o,c),receipt={name:o.name,c,price:o.price,netCash:terms.netCash,remaining:terms.remaining,margin:E.round(o.price-it.cost-terms.costs),type:o.type,tradeValue:o.tradeValue};
  const error=E.accept(state,catalog,id);if(error)return toast(error);
  dealDrafts.delete(id);complete();if(state.offers.some(o=>o.id===id&&o.paymentRequest))toast('O cliente pediu para pagar depois. Decida se entrega o carro.');else{playSound('sale');showSale(receipt);}
}
function showSale(receipt){
  const previous=document.activeElement,d=document.createElement('dialog');d.className='sale-success';d.setAttribute('aria-labelledby','sale-success-title');
  d.innerHTML=`<button class="icon-button sale-close" aria-label="Fechar confirmação de venda">×</button><div class="sale-check" aria-hidden="true"><svg viewBox="0 0 120 120"><circle class="check-halo" cx="60" cy="60" r="58"/><circle class="check-disc" cx="60" cy="60" r="48"/><g class="check-short"><rect x="30" y="52" width="12" height="32" rx="6" transform="rotate(-42 36 58)"/></g><g class="check-long"><rect x="51" y="30" width="12" height="54" rx="6" transform="rotate(35 57 78)"/></g></svg></div><span class="badge">Mais uma conquista para o seu pátio</span><h2 id="sale-success-title">Negócio fechado!</h2><p>${esc(receipt.name)} acaba de comprar seu ${esc(receipt.c.brand+' '+receipt.c.name)}.</p><div class="sale-vehicle">${photo(receipt.c)}<div><small>Valor da venda</small><strong>${money(receipt.price)}</strong></div></div><div class="sale-receipt"><div><small>No caixa, após benefícios</small><strong>${money(receipt.netCash)}</strong></div><div><small>Margem deste negócio</small><strong class="${receipt.margin<0?'red':'green'}">${money(receipt.margin)}</strong></div></div>${receipt.remaining?`<p class="hint">${money(receipt.remaining)} ainda serão recebidos em parcelas, sujeitos ao risco do cliente.</p>`:receipt.type==='trade'?`<p class="hint">O carro da troca entrou no estoque pelo custo de ${money(receipt.tradeValue)}.</p>`:''}<button class="button primary full sale-continue">Continuar negociando</button>`;
  function close(){d.close();d.remove();if(route.startsWith('deal/'))location.hash='inbox';else if(previous?.isConnected)previous.focus();else $('#main').focus();}
  d.addEventListener('cancel',event=>{event.preventDefault();close();});d.querySelector('.sale-close').addEventListener('click',close);d.querySelector('.sale-continue').addEventListener('click',close);
  document.body.append(d);d.showModal();d.querySelector('.sale-continue').focus();
}
const seenDealMessages=new Map();
function afterSalesRender(){N.ensure(state,catalog);window.GameSounds.configure(state.soundEnabled,state.soundVolume);paintRanges();refreshDealPreview();const list=$('.message-list');if(list){const id=route.startsWith('deal/')?route.slice(5):'',count=list.children.length,seen=seenDealMessages.get(id);if(id&&seen!==undefined&&count>seen)list.lastElementChild?.classList.add('message-arrived');if(id)seenDealMessages.set(id,count);requestAnimationFrame(()=>{if(list.isConnected)list.scrollTo({top:1000000,behavior:'instant'});});}}
document.addEventListener('pointerdown',()=>{window.GameSounds.configure(state.soundEnabled,state.soundVolume);window.GameSounds.unlock();},{passive:true});
document.addEventListener('keydown',()=>{window.GameSounds.configure(state.soundEnabled,state.soundVolume);window.GameSounds.unlock();});
document.addEventListener('click',async event=>{
  const b=event.target.closest('[data-action]');if(!b||b.disabled)return;const {action,id}=b.dataset;
  if(action==='client-profile'){location.hash='deal/'+id;return;}
  if(action==='answer-docs'){const err=N.answerDocuments(state,id,b.dataset.choice);if(err)return toast(err);complete();playSound('reply');return;}if(action==='ask-client'){const error=N.ask(state,id,b.dataset.topic);if(error)return toast(error);complete();playSound('reply');return;}
  if(action==='test-sound'){const ok=await playSound(id);if($('#sound-status'))$('#sound-status').textContent=ok?'Efeito reproduzido.':!state.soundEnabled||!state.soundVolume?'Ative os efeitos e aumente o volume do jogo para ouvir.':'O navegador não liberou o áudio. Tente clicar novamente.';return;}
  if(action==='price-nudge'||action==='price-expand'){
    const range=$('#listing-price');if(!range)return;
    if(action==='price-expand'){range.max=Math.min(100000000,Number(range.max)*2);$('#listing-limit').textContent=money(Number(range.max));}
    else range.value=String(E.clamp(Number(range.value)+Number(id),Number(range.min),Number(range.max)));
    range.dispatchEvent(new Event('input',{bubbles:true}));
  }
});
document.addEventListener('input',event=>{
  if(event.target.id==='listing-price'){
    const range=event.target,it=item(range.form.dataset.uid);$('#listing-price-value').textContent=money(Number(range.value));range.setAttribute('aria-valuetext',money(Number(range.value)));if($('#listing-margin'))$('#listing-margin').textContent=money(Number(range.value)-it.cost);paintRanges(range.form);
  }
  if(event.target.closest('#negotiation-form'))refreshDealPreview();
  if(event.target.id==='sound-volume'){state.soundVolume=Number(event.target.value)/100;$('#sound-volume-value').textContent=event.target.value+'%';event.target.setAttribute('aria-valuetext',event.target.value+' por cento');window.GameSounds.configure(state.soundEnabled,state.soundVolume);paintRanges();save();}
});
document.addEventListener('change',event=>{if(event.target.closest('#negotiation-form'))refreshDealPreview();if(event.target.id==='sound-enabled'){state.soundEnabled=event.target.checked;window.GameSounds.configure(state.soundEnabled,state.soundVolume);save();$('#sound-status').textContent=state.soundEnabled?'Efeitos ativados.':'Efeitos silenciados.';}});
document.addEventListener('submit',event=>{if(event.target.id!=='negotiation-form')return;event.preventDefault();const data=readDealDraft();if(!data)return;const result=N.counter(state,catalog,data.o.id,data.draft);if(result.error)return toast(result.error);dealDrafts.delete(data.o.id);complete(result.message);playSound('reply');});

function loyaltyPanel(name){
  const r=CustomerSystem.record(state,name);
  return `<details class="loyalty-panel"><summary>Fidelidade e histórico de compras</summary><div class="client-facts"><div><small>Na sua loja</small><b>${r.own} compras</b></div><div><small>Concorrentes</small><b>${r.rival} compras</b></div></div><p class="hint">${r.own>r.rival?'Cliente prefere sua loja.':r.own===r.rival?'Cliente compra em ambas as lojas.':'Cliente ainda compra mais dos concorrentes.'}</p><ul>${[...r.visits.map(v=>({day:v.day,detail:'Sua loja · '+v.detail})),...r.rivalHistory].sort((a,b)=>b.day-a.day).map(v=>`<li>Dia ${v.day} · ${esc(v.detail)}</li>`).join('')}</ul><small>Histórico fictício do jogo.</small></details>`;
}
function leadPanel(){
  const leads=(state.leads||[]).filter(l=>!l.closed&&l.expires>=state.day);
  if(!leads.length)return '';
  const available=state.inventory.filter(i=>i.listed&&!state.offers.some(o=>o.uid===i.uid));
  return `<section class="panel lead-panel"><h2>Clientes procurando outro modelo</h2><p>Veja o carro desejado e ofereça uma opção do seu pátio.</p>${leads.map(l=>{
    const c=car(l.carId);if(!c)return '';
    const owned=state.inventory.some(i=>i.carId===c.id);
    return `<article class="lead-card">
      <div class="client-line"><span class="avatar">${clientInitials(l)}</span><div><b>${esc(l.name)}</b><small>Cliente interessado</small></div><span class="badge neutral">${l.attempts}/3 tentativas</span></div>
      <div class="lead-layout">
        <div class="wanted-car">
          <div class="wanted-image">${photo(c)}</div>
          <div class="wanted-info"><span class="wanted-label">Carro que o cliente procura</span><h3>${esc(c.brand+' '+c.name)}</h3>
          <p>${c.year} · Motor ${esc(c.engine)} · ${esc(c.gear)}</p>
          <small>${owned?'Modelo no seu pátio':'Modelo fora do seu pátio'}</small></div>
        </div>
        <div class="lead-conversation"><p class="lead-quote">“${esc(l.reply||'Estou procurando esse modelo. Você tem alguma opção parecida?')}”</p>
          ${available.length?`<form class="lead-form" data-id="${esc(l.id)}"><label>Escolha o carro para oferecer<select name="uid">${available.map(i=>{const v=car(i.carId);return `<option value="${esc(i.uid)}">${esc(v.brand+' '+v.name)} · ${v.year} · ${money(i.price)}</option>`;}).join('')}</select></label><div class="alternative-preview">${alternativePreview(available[0].uid)}</div><button class="button primary">Oferecer alternativa</button></form>`:`<p class="hint">Anuncie um carro sem proposta aberta para oferecer uma alternativa.</p><a class="button" href="#inventory">Ver meu pátio</a>`}
        </div>
      </div>
      ${loyaltyPanel(l.name)}
    </article>`;
  }).join('')}</section>`;
}
function alternativePreview(uid){
  const it=item(uid),c=it&&car(it.carId);if(!c)return '';
  return `<div class="alternative-car">${photo(c)}<div><b>${esc(c.brand+' '+c.name)}</b><small>${c.year} · ${money(it.price)}</small></div></div>`;
}
document.addEventListener('change',event=>{
  const select=event.target;if(!select.matches('.lead-form select[name="uid"]'))return;
  select.closest('.lead-form').querySelector('.alternative-preview').innerHTML=alternativePreview(select.value);
});
document.addEventListener('submit',event=>{
  if(!event.target.matches('.lead-form'))return;
  event.preventDefault();const f=event.target,result=CustomerSystem.suggest(state,catalog,f.dataset.id,new FormData(f).get('uid'),E);
  if(result.error)return toast(result.error);
  if(result.accepted)N.ensure(state,catalog);
  complete(result.message);playSound('reply');
});

function showPurchase(c){
  const d=document.createElement('dialog');d.className='sale-success';
  d.setAttribute('aria-label','Compra concluída');
  d.innerHTML=`<div class="purchase-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-11"/></svg></div><h2>Compra concluída!</h2><p>${esc(c.brand+' '+c.name)} já está no seu pátio.</p><div class="sale-vehicle">${photo(c)}<b>${c.year} · ${esc(c.engine)}</b></div><button class="button primary full" style="margin-top:16px">Continuar</button>`;
  document.body.append(d);d.showModal();d.querySelector('button').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});
}




