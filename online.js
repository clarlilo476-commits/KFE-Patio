'use strict';
let onlineSession=null,cloudVersion=0,onlineBusy=false,adminAvailable=false;
const cloudConfig=window.PATIO_SUPABASE||{};
const cloudReady=()=>/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cloudConfig.url||'')&&!!cloudConfig.key&&!/^sb_secret_/i.test(cloudConfig.key);
window.PATIO_TEST_MODE=false;
window.PATIO_ONLINE_V2=true;
const localCareerKey=window.PATIO_TEST_MODE?'patio-test-100m-v1':'patio-save-v1';
function careerKey(){return onlineSession?'patio-account-'+onlineSession.user.id:localCareerKey;}
async function cloudRequest(path,body,token,method='POST'){
  const response=await fetch(cloudConfig.url.replace(/\/$/,'')+path,{signal:AbortSignal.timeout(20000),method,headers:{apikey:cloudConfig.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const raw=await response.text();const data=raw?JSON.parse(raw):{};if(!response.ok)throw Error(data.msg||data.message||data.error_description||'Falha na conexão.');return data;
}
function storeSession(){try{if(onlineSession)sessionStorage.setItem('patio-session',JSON.stringify(onlineSession));else sessionStorage.removeItem('patio-session');}catch{}}
async function token(){
  if(!onlineSession)throw Error('Entre na conta primeiro.');
  if(Date.now()/1000>onlineSession.expires_at-60){onlineSession=await cloudRequest('/auth/v1/token?grant_type=refresh_token',{refresh_token:onlineSession.refresh_token});storeSession();}
  return onlineSession.access_token;
}
function loadLocal(key){try{const s=JSON.parse(localStorage.getItem(key)||'null');if(s&&validSave(s))return s;}catch{}return null;}
function activateCareer(s){state=s;Object.defineProperty(state,'_catalog',{value:catalog,enumerable:false,configurable:true});openTabs=[];dealDrafts.clear();}
function replaceCareerState(s){state=s;Object.defineProperty(state,'_catalog',{value:catalog,enumerable:false,configurable:true});}
async function careerV2Request(body){
 const response=await fetch(cloudConfig.url.replace(/\/$/,'')+'/functions/v1/patio-career-v2',{
  method:'POST',headers:{apikey:cloudConfig.key,Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)
 });
 const data=await response.json();if(!response.ok)throw Error(data.error||'Falha ao consultar a carreira online.');return data;
}
async function activateAccount(session){
  if(window.PATIO_TEST_MODE)throw Error('O modo de teste não conecta contas. Abra o jogo normal para entrar.');
  onlineSession=session;storeSession();
  if(window.PATIO_ONLINE_V2){
    try{const result=await careerV2Request({action:'snapshot'});cloudVersion=result.revision;adminAvailable=result.adminAvailable===true;activateCareer(result.state);cloudError='';render();
      if(state.started){$('#welcome').close();maybeTutorial();}else if(!$('#welcome').open)$('#welcome').showModal();
      document.dispatchEvent(new Event('patio:account-ready'));return;
    }catch(e){onlineSession=null;adminAvailable=false;storeSession();throw e;}
  }
  const access=await token(),rows=await cloudRequest('/rest/v1/patio_careers?select=state,revision&user_id=eq.'+encodeURIComponent(session.user.id),undefined,access,'GET');
  const row=rows[0],pending=readSync(session.user.id);cloudVersion=row?.revision||0;
  const cached=loadLocal(careerKey());
  let next=pending?.dirty&&cached?cached:row?.state&&validSave(row.state)?row.state:cached;
  if(pending?.dirty&&cached&&JSON.stringify(cached)!==JSON.stringify(row?.state))cloudVersion=pending.revision;
  lastCloudSnapshot=row?.state?JSON.stringify(row.state):'';cloudError='';
  if(!next){next=E.create(catalog);next.cash=500000;next.initialWorth=E.worth(next,catalog);next.history=[{day:1,value:next.initialWorth}];}
  activateCareer(next);const welcomeText=$('#welcome-balance');if(welcomeText)welcomeText.textContent='Sua conta começa com R$ 500 mil e três carros no pátio. Escolha o nome da concessionária.';save();if($('#welcome').open&&state.started)$('#welcome').close();
}
async function initializeOnline(){
  if(window.PATIO_TEST_MODE)return;
  if(!cloudReady())return;
  try{const stored=JSON.parse(sessionStorage.getItem('patio-session')||'null');if(stored?.user?.id){await activateAccount(stored);render();if(!state.started&&!$('#welcome').open)$('#welcome').showModal();else if(state.started)maybeTutorial();}}catch{onlineSession=null;adminAvailable=false;storeSession();if(window.PATIO_ONLINE_V2){location.hash='account';toast('Não foi possível carregar a carreira online. Entre novamente.');}else{const local=loadLocal(localCareerKey);if(local)activateCareer(local);}render();}
}
function onlinePanel(){
  const configured=cloudReady();
  return `<section class="panel online-panel"><h2>Conta online</h2>${onlineSession?`<p>Conectado como ${esc(onlineSession.user.email||'jogador')}. ${window.PATIO_ONLINE_V2?'Sua carreira tem um caixa único no servidor.':'Saldo inicial da conta de R$ 500 mil.'}</p><div class="flow-actions">${window.PATIO_ONLINE_V2?'':'<button class="button primary" data-online="sync">Salvar na nuvem</button>'}<button class="button" data-online="rank">Consultar ranking online</button><button class="button" data-online="logout">Sair da conta</button></div>`:
    `<p>${configured?'Entre ou crie uma conta para começar com R$ 500 mil e salvar na nuvem.':'Configure a URL e a chave pública em supabase-config.js para habilitar contas.'}</p><form id="online-form"><label>E-mail<input name="email" type="email" autocomplete="email" required></label><label>Senha<input name="password" type="password" autocomplete="current-password" minlength="8" required></label><div class="flow-actions"><button class="button primary" name="mode" value="login" ${configured?'':'disabled'}>Entrar</button><button class="button" name="mode" value="signup" ${configured?'':'disabled'}>Criar conta</button></div></form>`}<p id="online-status" role="status"></p><div id="online-ranking"></div></section>`;
}
function onlineStatus(message){const el=$('#online-status');if(el)el.textContent=message;else toast(message);}
function mountOnlineAuctions(){
  if(route!=='auctions'||!onlineSession)return;
  const panel=document.createElement('section');panel.className='panel';
  panel.innerHTML='<h2>Leilões do servidor</h2><p>Consulte os lotes publicados no Supabase. Lances reais aguardam a validação financeira no servidor.</p><button class="button" data-online="lots" '+(cloudReady()?'':'disabled')+'>Consultar lotes</button><div id="online-lots" role="status"></div>';
  $('#main').append(panel);
}
document.addEventListener('submit',async event=>{
  if(event.target.id!=='online-form')return;event.preventDefault();if(onlineBusy)return;
  const form=event.target,d=new FormData(form),mode=event.submitter?.value||'login';onlineBusy=true;
  try{
    const session=await cloudRequest('/auth/v1/token?grant_type=password',{email:d.get('email'),password:d.get('password')});
    form.reset();
    if(!session.access_token){onlineStatus('Confira seu e-mail para confirmar a conta. Depois entre aqui.');return;}
    await activateAccount(session);complete('Conta conectada.');location.hash=state.started?'dashboard':'account';if(!state.started&&!$('#welcome').open)$('#welcome').showModal();
  }catch(e){onlineSession=null;storeSession();onlineStatus(e.message);}finally{onlineBusy=false;}
});
document.addEventListener('click',async event=>{
  const b=event.target.closest('[data-online]');if(!b||onlineBusy)return;onlineBusy=true;
  try{
    if(b.dataset.online==='lots'){
      const box=$('#online-lots');box.textContent='Consultando…';
      try{
        const rows=await cloudRequest('/rest/v1/patio_auction_lots?select=id,car_id,opening_bid,bid_increment,ends_at,status&status=eq.open&order=ends_at.asc',undefined,onlineSession?await token():undefined,'GET');
        box.innerHTML=rows.length?rows.map(r=>{const c=car(r.car_id);return '<p><b>'+esc(c?c.brand+' '+c.name:'Veículo '+r.car_id)+'</b> · Lance inicial '+money(Number(r.opening_bid))+' · Encerra '+esc(new Date(r.ends_at).toLocaleString('pt-BR'))+'</p>';}).join(''):'Nenhum lote publicado.';
      }catch(e){box.textContent=e.message;}
    }else if(b.dataset.online==='sync'){
      await saveCloud(true);
    }else if(b.dataset.online==='rank'){
      const rows=await cloudRequest('/rest/v1/rpc/patio_ranking',{},await token());
      $('#online-ranking').innerHTML='<h3>Top 50 online · demonstrativo</h3><p>Valores informados pelo navegador.</p><ol>'+rows.map(r=>`<li>${esc(r.company)} · ${money(r.worth)}</li>`).join('')+'</ol>';
    }else if(b.dataset.online==='logout'){
      if(window.PATIO_ONLINE_V2){await cloudRequest('/auth/v1/logout',{},await token());onlineSession=null;cloudVersion=0;adminAvailable=false;storeSession();activateCareer(E.create(catalog));location.hash='account';render();return;}
      save();
      if(!await saveCloud(true)){onlineStatus('Não foi possível enviar tudo à nuvem. Sua cópia continua neste navegador. Reconecte-se e tente sair novamente.');return;}
      await cloudRequest('/auth/v1/logout',{},await token());onlineSession=null;cloudVersion=0;storeSession();activateCareer(loadLocal(localCareerKey)||E.create(catalog));complete('Você saiu da conta.');location.hash='dashboard';if(!state.started&&!$('#welcome').open)$('#welcome').showModal();
    }
  }catch(e){onlineStatus(e.message);}finally{onlineBusy=false;}
});
document.querySelector('#welcome-online').addEventListener('click',()=>{$('#welcome').close();resetAuthFlow('signup');location.hash='account';});
document.addEventListener('click',()=>{const p=$('#welcome-balance');if(p&&onlineSession)p.textContent='Sua conta começa com R$ 500 mil e três carros no pátio. Escolha o nome da concessionária.';});

