'use strict';
let accountMode='signup',rankCache=null,rankFetched=0,rankLoading=false,rankError='';
const RANK_INTERVAL=30*60*1000;
let cloudTimer,cloudSaving=false,lastCloudSnapshot='';
function queueCloudSave(){
  if(!onlineSession||!state?.started)return;
  clearTimeout(cloudTimer);
  cloudTimer=setTimeout(()=>saveCloud(false),15000);
}
async function saveCloud(notifyUser=false){
  if(!onlineSession||!state?.started||cloudSaving)return;
  const snapshot=JSON.stringify(state),uid=onlineSession.user.id;
  if(snapshot===lastCloudSnapshot){if(notifyUser)onlineStatus('Progresso já salvo na nuvem.');return;}
  cloudSaving=true;
  try{
    const result=await cloudRequest('/rest/v1/rpc/patio_save',
      {p_state:JSON.parse(snapshot),p_revision:cloudVersion,p_company:state.company,p_worth:E.worth(state,catalog)},await token());
    if(onlineSession?.user.id!==uid)return;
    cloudVersion=result;lastCloudSnapshot=snapshot;
    if(notifyUser)onlineStatus('Progresso salvo na nuvem.');
  }catch(e){if(notifyUser)onlineStatus(e.message);}
  finally{cloudSaving=false;if(onlineSession&&JSON.stringify(state)!==snapshot)queueCloudSave();}
}
setInterval(()=>{if(onlineSession)saveCloud(false);},RANK_INTERVAL);
window.addEventListener('online',()=>{if(onlineSession)queueCloudSave();});
function liveRanking(){
  const rows=rankCache||[];
  return `${heading('Ranking das concessionárias.','Top 50 de contas com e-mail confirmado, por patrimônio.',false)}
  <section class="panel"><div class="panel-title"><h2>Top 50 · Patrimônio</h2><span class="badge">Online</span></div>
  <p class="hint">Atualização automática a cada 30 minutos enquanto esta página estiver aberta. Empresas fictícias do jogo não participam.</p>
  <div class="flow-actions"><button class="button" data-rank-refresh ${rankLoading?'disabled':''}>Atualizar agora</button><a class="button" href="#account">Minha conta</a></div>
  <p role="status" aria-live="polite">${rankLoading?'Consultando ranking…':rankError?esc(rankError):rankFetched?'Atualizado às '+new Date(rankFetched).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):''}</p>
  ${rows.length?`<div class="table-scroll"><table><thead><tr><th>Posição</th><th>Concessionária</th><th>Patrimônio</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td class="rank">${String(i+1).padStart(2,'0')}</td><td><strong>${esc(r.company)}</strong></td><td>${money(Number(r.worth))}</td></tr>`).join('')}</tbody></table></div>`:
  !rankLoading&&!rankError?'<div class="empty"><h2>Ranking zerado</h2><p>As contas elegíveis aparecem após salvar a carreira online.</p></div>':''}</section>`;
}
async function refreshRanking(){
  if(rankLoading)return;
  if(!cloudReady()){rankError='Conexão online indisponível.';return;}
  rankLoading=true;rankError='';if(route==='ranking')render();
  try{rankCache=await cloudRequest('/rest/v1/rpc/patio_ranking',{},onlineSession?await token():undefined);rankFetched=Date.now();}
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
