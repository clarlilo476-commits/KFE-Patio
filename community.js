'use strict';
let accountMode='signup',rankCache=null,rankFetched=0,rankLoading=false,rankError='';
const RANK_INTERVAL=30*60*1000;
let cloudTimer,cloudSaving=false,lastCloudSnapshot='',cloudPromise=null,cloudError='';
function syncKey(uid=onlineSession?.user.id){return 'patio-sync-'+uid;}
function readSync(uid){try{return JSON.parse(localStorage.getItem(syncKey(uid))||'null');}catch{return null;}}
function writeSync(dirty){
  if(!onlineSession)return;
  try{localStorage.setItem(syncKey(),JSON.stringify({revision:cloudVersion,dirty}));}catch{}
}
function cloudPending(){return !!onlineSession&&!!state?.started&&JSON.stringify(state)!==lastCloudSnapshot;}
function showCloudStatus(){
  const label=document.querySelector('#save-state');
  if(label&&onlineSession)label.textContent=cloudSaving?'Salvando na nuvem…':cloudError?'Cópia neste navegador · '+cloudError:cloudPending()?'Salvo neste navegador · Sincronização pendente':'Progresso salvo na nuvem';
  const career=document.querySelector('.career');
  if(career)career.innerHTML=onlineSession?'<span class="status-dot"></span> Conta conectada <small>Salvamento automático na nuvem</small>':'<span class="status-dot"></span> Carreira local <small>Seu progresso fica neste navegador</small>';
}
function queueCloudSave(){
  if(!onlineSession||!state?.started)return;
  writeSync(cloudPending());showCloudStatus();
  // A timer already running is not postponed by continuous play.
  if(!cloudTimer&&cloudPending())cloudTimer=setTimeout(()=>{cloudTimer=null;saveCloud(false);},2000);
}
async function saveCloud(notifyUser=false){
  if(!onlineSession||!state?.started)return true;
  if(cloudPromise){await cloudPromise;return cloudError?false:saveCloud(notifyUser);}
  clearTimeout(cloudTimer);cloudTimer=null;
  const snapshot=JSON.stringify(state),uid=onlineSession.user.id;
  if(snapshot===lastCloudSnapshot){if(notifyUser)onlineStatus('Progresso já salvo na nuvem.');return true;}
  cloudSaving=true;cloudError='';writeSync(true);showCloudStatus();
  cloudPromise=(async()=>{try{
    const result=await cloudRequest('/rest/v1/rpc/patio_save',
      {p_state:JSON.parse(snapshot),p_revision:cloudVersion,p_company:state.company,p_worth:E.worth(state,catalog)},await token());
    if(onlineSession?.user.id!==uid)return false;
    cloudVersion=result;lastCloudSnapshot=snapshot;writeSync(cloudPending());
    if(notifyUser)onlineStatus('Progresso salvo na nuvem.');
    return true;
  }catch(e){cloudError='Envio pendente. Tentaremos novamente.';if(notifyUser)onlineStatus('O progresso está guardado neste navegador. '+e.message);return false;}
  finally{cloudSaving=false;showCloudStatus();}})();
  let ok;
  try{ok=await cloudPromise;}finally{cloudPromise=null;}
  if(cloudPending()&&!cloudTimer)cloudTimer=setTimeout(()=>{cloudTimer=null;saveCloud(false);},ok?2000:10000);
  if(ok&&notifyUser&&cloudPending())return saveCloud(true);
  return ok;
}
setInterval(()=>{if(onlineSession)saveCloud(false);},30000);
window.addEventListener('online',()=>{if(onlineSession)saveCloud(false);});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&onlineSession)saveCloud(false);});
window.addEventListener('beforeunload',e=>{if(cloudPending()){e.preventDefault();e.returnValue='';}});
function liveRanking(){
  const rows=rankCache||[];
  return `${heading('Ranking das concessionárias.','Top 50 de perfis e contas, por patrimônio.',false)}
  <section class="panel"><div class="panel-title"><h2>Top 50 · Patrimônio</h2><span class="badge">Online</span></div>
  <p class="hint">Atualização automática a cada 30 minutos enquanto esta página estiver aberta. Empresas fictícias do jogo não participam.</p>
  <div class="flow-actions"><button class="button" data-rank-refresh ${rankLoading?'disabled':''}>Atualizar agora</button><a class="button" href="#profile">Meu perfil</a></div>
  <p role="status" aria-live="polite">${rankLoading?'Consultando ranking…':rankError?esc(rankError):rankFetched?'Atualizado às '+new Date(rankFetched).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):''}</p>
  ${rows.length?`<div class="table-scroll"><table><thead><tr><th>Posição</th><th>Jogador</th><th>Concessionária</th><th>Patrimônio</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td class="rank">${String(i+1).padStart(2,'0')}</td><td>${esc(r.player_name)}</td><td><strong>${esc(r.company)}</strong></td><td>${money(Number(r.worth))}</td></tr>`).join('')}</tbody></table></div>`:
  !rankLoading&&!rankError?'<div class="empty"><h2>Ranking zerado</h2><p>Crie um perfil para participar.</p></div>':''}</section>`;
}
async function refreshRanking(){
  if(rankLoading)return;
  if(!cloudReady()){rankError='Conexão online indisponível.';return;}
  rankLoading=true;rankError='';if(route==='ranking')render();
  try{rankCache=await cloudRequest('/rest/v1/rpc/patio_public_ranking',{});rankFetched=Date.now();}
  catch(e){rankError='Não foi possível atualizar o ranking. Confira a conexão e tente novamente.';}
  finally{rankLoading=false;if(route==='ranking')render();}
}
function mountCommunity(){
  if(route==='ranking'&&!rankLoading&&(!rankFetched||Date.now()-rankFetched>=RANK_INTERVAL)){
    // Mark the request as pending before rendering again.
    queueMicrotask(()=>{if(route==='ranking'&&!rankLoading&&(!rankFetched||Date.now()-rankFetched>=RANK_INTERVAL)&&!rankError)refreshRanking();});
  }
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-rank-refresh]'))refreshRanking();
});
setInterval(()=>{if(route==='ranking')refreshRanking();},RANK_INTERVAL);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&route==='ranking'&&Date.now()-rankFetched>=RANK_INTERVAL)refreshRanking();});
