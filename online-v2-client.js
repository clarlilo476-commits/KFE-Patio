'use strict';
if(window.PATIO_ONLINE_V2){
 document.documentElement.classList.add('online-v2');
 const welcomeBalance=document.querySelector('#welcome-balance');if(welcomeBalance)welcomeBalance.textContent='Sua carreira online começa com R$ 500 mil e três carros no pátio.';
 const welcomeLocal=document.querySelector('#welcome-form>small:last-child');if(welcomeLocal)welcomeLocal.textContent='Seu progresso e saldo ficam na sua conta online.';
 const welcomeOnline=document.querySelector('#welcome-online');if(welcomeOnline)welcomeOnline.hidden=true;
 views.profile=()=>`${heading('Seu perfil de jogador.','Identidade vinculada à sua conta online.',false)}<section class="panel account-panel"><h2>Nome público</h2><p>Seu nome e a concessionária aparecem no ranking.</p><form id="player-profile-form"><label>Nome no ranking<input name="player" minlength="2" maxlength="32" required value="${esc(state.playerName||'')}"></label><button class="button primary">Salvar nome</button></form><p>Concessionária: <b>${esc(state.company)}</b></p></section>`;
 const originalSettingsV2=views.settings;views.settings=()=>originalSettingsV2().replace(/<section class="panel"><h2>Seu progresso<\/h2>[\s\S]*?<\/section>/,'<section class="panel"><h2>Seu progresso</h2><p>A carreira é salva automaticamente na sua conta. Compras, vendas e dias são confirmados pelo servidor.</p></section>');
 const originalInventoryV2=views.inventory;views.inventory=()=>originalInventoryV2().replace(/<button class="button" data-action="expand">[\s\S]*?<\/button>/,'<a class="button" href="#facilities">Ampliar pátio</a>');
 let actionBusy=false;
 const requireAccount=()=>{if(onlineSession)return true;location.hash='account';toast('Entre na conta para jogar.');return false;};
 async function sendCareerAction(action,payload={},after){
  if(!requireAccount()||actionBusy)return;
  actionBusy=true;
  const before=state.day;
  try{
   const result=await careerV2Request({action,actionId:crypto.randomUUID(),revision:cloudVersion,payload});
   if(action==='counter')dealDrafts.delete(payload.offerId);
   cloudVersion=result.revision;replaceCareerState(result.state);render();
   if(action==='start'){if($('#welcome').open)$('#welcome').close();location.hash='dashboard';maybeTutorial();}
   if(action==='advance'&&state.day>before&&typeof showDayTransition==='function')showDayTransition(before,state.day);
   if(after)after();else toast(action==='adminAdjust'?'Ajustes administrativos salvos na sua carreira.':'Mudança salva no servidor.');
  }catch(error){toast(error.message||'Não foi possível concluir a operação.');
   try{const fresh=await careerV2Request({action:'snapshot'});cloudVersion=fresh.revision;replaceCareerState(fresh.state);render();}catch{}
  }finally{actionBusy=false;}
 }
 function lockRoute(){
  document.documentElement.classList.toggle('online-v2-locked',!onlineSession);
  if(!onlineSession&&!['account','settings','patches'].includes(location.hash.replace(/^#/,''))){location.hash='account';}
  if(!onlineSession&&$('#welcome').open)$('#welcome').close();
 }
 window.addEventListener('hashchange',lockRoute);
 document.addEventListener('patio:account-ready',lockRoute);
 queueMicrotask(lockRoute);
 document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action],[data-facility],[data-tuning],[data-facility-floor-set],#theme-toggle');
  if(!button||button.disabled)return;
  const a=button.dataset.action,id=button.dataset.id;
  let action,payload={};
  if(button.id==='theme-toggle'){action='preference';payload={theme:state.theme==='light'?'dark':'light'};}
  else if(a==='theme'){action='preference';payload={theme:id};}
  else if(a==='next-day')action='advance';
  else if(a==='buy'){action='buy';payload={carId:Number(id),plan:$('#buy-plan')?.value};}
  else if(a==='market-buy'){action='marketBuy';payload={carId:Number(id),source:visibleLot?.source,plan:$('#market-plan')?.value,shipping:$('#shipping')?.value||'sea',key:visibleLot?.key};}
  else if(a==='inspect-car'){action='inspect';payload={carId:Number(id)};}
  else if(a==='repair'){action='repairOwned';payload={uid:id};}
  else if(a==='documents'){action='documents';payload={uid:id};}
  else if(a==='unlist'){action='unlist';payload={uid:id};}
  else if(a==='accept'){action='accept';payload={offerId:id};}
  else if(a==='test-drive'){action='testDrive';payload={offerId:id,accept:button.dataset.choice==='accept'};}
  else if(a==='payment-decision'){action='paymentDecision';payload={offerId:id,accept:button.dataset.choice==='accept'};}
  else if(a==='reject'){action='reject';payload={offerId:id};}
  else if(a==='credit-check'){action='creditCheck';payload={offerId:id};}
  else if(a==='hire'){action='hire';payload={employeeId:id};}
  else if(a==='fire'){action='fire';payload={employeeId:id};}
  else if(a==='commission'){action='commission';payload={leadId:id};}
  else if(a==='ask-client'){action='askClient';payload={offerId:id,topic:button.dataset.topic};}
  else if(a==='answer-docs'){action='answerDocuments';payload={offerId:id,choice:button.dataset.choice};}
  else if(a==='employee-train'){action='train';payload={employeeId:id};}
  else if(a==='employee-raise'){action='raise';payload={employeeId:id};}
  else if(a==='employee-goal'){action='goal';payload={employeeId:id};}
  else if(a==='marketing'){action='marketing';payload={tier:id};}
  else if(button.dataset.tuning){action='tune';payload={uid:button.dataset.uid,part:button.dataset.tuning};}
  else if(button.dataset.facility){action={expand:'facilityExpand',workshop:'workshop',tuning:'tuningBay',review:'service',repair:'service'}[button.dataset.facility];payload={uid:button.dataset.uid,kind:button.dataset.facility};}
  else if(button.dataset.facilityFloorSet){action='floor';payload={uid:button.dataset.facilityFloorSet,floor:Number(button.dataset.floor)};}
  else if(['bid','reset','expand'].includes(a)){event.preventDefault();event.stopImmediatePropagation();toast('Use a estrutura da concessionária para esta ação.');return;}
  if(!action)return;
  event.preventDefault();event.stopImmediatePropagation();
  const receipt=a==='accept'?(()=>{const o=state.offers.find(o=>o.id===id),i=o&&item(o.uid),c=i&&car(i.carId);if(!o||!c)return null;const t=E.saleTerms(o,c);return{name:o.name,c,price:o.price,netCash:t.netCash,remaining:t.remaining,margin:E.round(o.price-i.cost-t.costs),type:o.type,tradeValue:o.tradeValue};})():null;
  sendCareerAction(action,payload,()=>{
   if(['buy','market-buy'].includes(a)){playSound('buy');const c=car(id);if(c&&a==='buy')showPurchase(c);}
   else if(a==='accept'&&receipt){if(state.offers.some(o=>o.id===id&&o.paymentRequest))toast('O cliente pediu para pagar depois. Decida se entrega o carro.');else{playSound('sale');showSale(receipt);}}
   else if(a==='payment-decision'&&payload.accept){playSound('sale');toast('Veículo entregue a crédito. Acompanhe o pagamento nos próximos dias.');}
   else if(a==='advance'&&state.offers.length)playSound('proposal');
   else if(action==='facilityExpand'&&state.facility?.expansions===3)toast('Segundo andar liberado! Organize os veículos nos dois pisos da concessionária.');
   else if(a==='ask-client'||a==='answer-docs')playSound('reply');
  });
 },true);
 document.addEventListener('submit',event=>{
  const form=event.target;let action,payload={};
  if(form.id==='welcome-form'){
   action='start';const d=new FormData(form);payload={player:d.get('player'),company:d.get('company'),logo:d.get('logo')};
  }else if(form.id==='price-form'){
   action='list';const d=new FormData(form);payload={uid:form.dataset.uid,price:Number(d.get('price'))};
  }else if(form.id==='negotiation-form'){
   const d=readDealDraft();if(!d)return;action='counter';payload={offerId:d.o.id,terms:d.draft};
  }else if(form.matches('.order-deliver')){
   const d=new FormData(form);action='deliver';payload={orderId:form.dataset.id,uid:d.get('uid'),price:Number(d.get('price'))};
  }else if(form.id==='part-order-form'){
   const d=new FormData(form);action='orderPart';payload={uid:d.get('uid'),part:d.get('part')};
  }else if(form.matches('.lead-form')){
   action='suggest';payload={leadId:form.dataset.id,uid:new FormData(form).get('uid')};
  }else if(form.id==='player-profile-form'){
   action='renameProfile';payload={player:new FormData(form).get('player')};
  }else if(form.id==='identity-form'){
   const d=new FormData(form);action='identity';payload={company:d.get('company'),logo:d.get('logo')};
  }else if(form.id==='admin-adjust-form'){
   const d=new FormData(form);action='adminAdjust';payload={cash:Number(d.get('cash')),profit:Number(d.get('profit')),reputation:Number(d.get('reputation')),sales:Number(d.get('sales'))};
  }
  if(!action)return;
  event.preventDefault();event.stopImmediatePropagation();sendCareerAction(action,payload);
 },true);
 document.addEventListener('change',event=>{
  if(event.target.id==='sound-enabled'||event.target.id==='sound-volume'){
   event.preventDefault();event.stopImmediatePropagation();const element=event.target;
   sendCareerAction('preference',element.id==='sound-enabled'?{soundEnabled:element.checked}:{soundVolume:Number(element.value)/100});return;
  }
  if(event.target.id==='import-save'){event.preventDefault();event.stopImmediatePropagation();event.target.value='';toast('A carreira online não importa saves locais.');}
 },true);
}
