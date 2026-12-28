'use strict';
const PROFILE_KEY=window.PATIO_TEST_MODE?'patio-test-profile-v1':'patio-player-profile-v1';
let playerProfile=null,profileTimer,profileSyncPromise=null,lastProfileSnapshot='';
try{
  const saved=window.PATIO_ONLINE_V2?null:JSON.parse(localStorage.getItem(PROFILE_KEY)||'null');
  if(saved&&/^[0-9a-f]{64}$/.test(saved.token)&&typeof saved.name==='string')playerProfile=saved;
}catch{}
function storePlayerProfile(){
  try{localStorage.setItem(PROFILE_KEY,JSON.stringify(playerProfile));return true;}catch{return false;}
}
function setPlayerProfile(name){
  name=String(name||'').trim();
  if(name.length<2||name.length>32||/[\u0000-\u001f\u007f]/.test(name))throw Error('Use um nome de 2 a 32 caracteres.');
  if(window.PatioModeration&&!PatioModeration.check(name,{max:32,kind:'profile'}).ok)throw Error(PatioModeration.GENERIC);
  if(!playerProfile){
    const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
    playerProfile={name,token:Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(''),linkedUser:null};
  }else playerProfile.name=name;
  if(!storePlayerProfile())throw Error('Não foi possível guardar o perfil neste navegador.');
  const welcome=document.querySelector('#welcome-player');if(welcome)welcome.value=name;
  lastProfileSnapshot='';
}
function profileCareer(){
  return onlineSession?(loadLocal(localCareerKey)||state):state;
}
function profilePayload(){
  const career=profileCareer();
  return {p_token:playerProfile.token,p_name:playerProfile.name,p_company:career.company,p_worth:Math.max(0,E.worth(career,catalog)),p_profit:Number(career.profit)||0,p_reputation:Number(career.reputation)||0};
}
async function syncPlayerProfile(force=false){
  if(window.PATIO_TEST_MODE)return false;
  if(!playerProfile||!cloudReady()||(!force&&(onlineSession||!state.started)))return false;
  if(profileSyncPromise)return profileSyncPromise;
  const payload=profilePayload(),snapshot=JSON.stringify(payload);
  if(!force&&snapshot===lastProfileSnapshot)return true;
  profileSyncPromise=(async()=>{
    try{
      await cloudRequest('/rest/v1/rpc/patio_profile_save',payload);
      lastProfileSnapshot=snapshot;rankFetched=0;rankError='';return true;
    }catch(e){if(route==='profile')onlineStatus(e.message);return false;}
    finally{profileSyncPromise=null;}
  })();
  return profileSyncPromise;
}
function queuePlayerProfile(){
  if(window.PATIO_TEST_MODE)return;
  if(!playerProfile||playerProfile.linkedUser||onlineSession||!state?.started)return;
  clearTimeout(profileTimer);profileTimer=setTimeout(()=>syncPlayerProfile(),15000);
}
async function linkPlayerProfile(){
  if(!onlineSession||!playerProfile)return;
  if(playerProfile.linkedUser&&playerProfile.linkedUser!==onlineSession.user.id){
    onlineStatus('Este perfil já está vinculado a outra conta.');return;
  }
  if(!await syncPlayerProfile(true)){onlineStatus('Não foi possível sincronizar o perfil. Tente novamente.');return;}
  try{
    await cloudRequest('/rest/v1/rpc/patio_profile_link',{p_token:playerProfile.token},await token());
    playerProfile.linkedUser=onlineSession.user.id;storePlayerProfile();rankFetched=0;
    render();onlineStatus('Perfil vinculado à conta.');
  }catch(e){onlineStatus(e.message);}
}
function playerProfileView(){
  return `${heading('Seu perfil de jogador.','Participe do ranking com um nome público, sem criar conta.',false)}
  <section class="panel account-panel"><h2>${playerProfile?'Seu nome público':'Criar perfil'}</h2>
  <p>Seu nome e o nome da concessionária aparecem no ranking. O perfil sem conta fica neste navegador.</p>
  <form id="player-profile-form"><label>Nome no ranking<input name="player" minlength="2" maxlength="32" autocomplete="nickname" required value="${esc(playerProfile?.name||'')}" placeholder="Ex.: Rafa Motors…"></label>
  <button class="button primary">${playerProfile?'Salvar nome':'Criar perfil'}</button></form>
  ${playerProfile?`<div class="flow-actions"><button class="button" data-profile-sync>Sincronizar perfil</button>
  ${onlineSession?(playerProfile.linkedUser===onlineSession.user.id?'<span class="badge">Vinculado à conta</span>':'<button class="button" data-profile-link>Vincular perfil à conta</button>'):'<a class="button" href="#account">Criar ou entrar na conta</a>'}</div>`:
  '<p>Uma conta é opcional para o ranking. Ela libera os leilões e começa com R$ 500 mil.</p>'}
  ${playerProfile?.linkedUser&&!onlineSession?'<p>Perfil vinculado. Entre na conta para atualizar o patrimônio no ranking.</p>':''}
  <p id="online-status" role="status" aria-live="polite"></p></section>`;
}
function accountAuctions(){
  if(onlineSession){
    const c=car(18),a=state.auction;
    return `${heading('Leilões da concessionária.','Sua conta está conectada aos leilões.')}
      <section class="panel"><h2>Leilões publicados</h2><p>Consulte os lotes disponíveis na área do servidor abaixo.</p></section>
      <section class="panel"><h2>Treino de leilão local</h2><p>O lance deste treino fica apenas no seu jogo.</p>
      <div class="detail-grid"><article class="car-card auction-card">${photo(c,true)}<div class="car-body">
      <h3>${esc(c.brand+' '+c.name)}</h3><p>Lance atual · ${money(a?.bid||Math.round(c.base*.72))}</p>
      <button class="button primary" data-action="bid" ${a?.reserved?'disabled':''}>${a?.reserved?'Valor reservado':'Simular lance'}</button>
      </div></article></div></section>`;
  }
  return `${heading('Leilões da concessionária.','Entre com uma conta para acessar os leilões.',false)}
  <section class="panel"><h2>Leilões com conta</h2><p>Crie uma conta ou entre para desbloquear esta área. Novas contas começam com R$ 500 mil.</p>
  <a class="button primary" href="#account">Acessar minha conta</a></section>`;
}
document.addEventListener('submit',e=>{
  if(window.PATIO_ONLINE_V2)return;
  if(e.target.id!=='player-profile-form'&&e.target.id!=='welcome-form')return;
  const name=new FormData(e.target).get('player');if(name===null)return;
  try{
    setPlayerProfile(name);
    if(e.target.id==='player-profile-form'){
      e.preventDefault();render();onlineStatus('Perfil salvo neste navegador.');
      if(onlineSession&&!playerProfile.linkedUser){onlineStatus('Nome salvo. Vincule o perfil à conta para publicá-lo.');}
      else syncPlayerProfile(true).then(ok=>{if(ok&&route==='profile')onlineStatus('Perfil sincronizado.');});
    }else if(onlineSession&&!playerProfile.linkedUser){
      setTimeout(()=>linkPlayerProfile(),0);
    }
  }catch(error){e.preventDefault();e.stopImmediatePropagation();toast(error.message);}
},true);
document.addEventListener('click',e=>{
  if(e.target.closest('[data-profile-sync]'))syncPlayerProfile(true).then(ok=>{if(ok)onlineStatus('Perfil sincronizado.');});
  if(e.target.closest('[data-profile-link]'))linkPlayerProfile();
});
window.addEventListener('online',()=>queuePlayerProfile());
setInterval(()=>{if(!onlineSession&&!playerProfile?.linkedUser)syncPlayerProfile();},30*60*1000);
const welcomePlayer=document.querySelector('#welcome-player');
if(welcomePlayer&&playerProfile)welcomePlayer.value=playerProfile.name;
