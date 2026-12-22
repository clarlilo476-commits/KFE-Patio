'use strict';
const googleVerifierKey='patio-google-pkce';
function base64url(bytes){
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
async function startGoogleLogin(){
  if(!cloudReady())throw Error('O acesso online ainda não está configurado.');
  if(!['https:','http:'].includes(location.protocol)||!crypto.subtle)throw Error('Abra o jogo pelo endereço publicado para entrar com Google.');
  const settings=await cloudRequest('/auth/v1/settings',undefined,undefined,'GET');
  if(!settings.external?.google)throw Error('O acesso pelo Google ainda precisa ser ativado pelo administrador do jogo.');
  const verifier=base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  sessionStorage.setItem(googleVerifierKey,verifier);
  const redirect=new URL(location.href);redirect.search='';redirect.hash='';
  const url=new URL(cloudConfig.url.replace(/\/$/,'')+'/auth/v1/authorize');
  url.searchParams.set('provider','google');url.searchParams.set('redirect_to',redirect.href);
  url.searchParams.set('code_challenge',challenge);url.searchParams.set('code_challenge_method','s256');
  location.assign(url.href);
}
function takeGoogleReturn(){
  const params=new URLSearchParams(location.search);
  const verifier=sessionStorage.getItem(googleVerifierKey);
  if(!verifier||(!params.has('code')&&!params.has('error')))return null;
  const result={code:params.get('code'),error:params.get('error')};
  ['code','error','error_code','error_description'].forEach(k=>params.delete(k));
  history.replaceState(null,'',location.pathname+(params.size?'?'+params.toString():'')+'#account');
  return result;
}
async function finishGoogleReturn(result){
  try{
    if(result.error||!result.code)throw Error('O acesso pelo Google foi cancelado ou recusado. Tente novamente.');
    const verifier=sessionStorage.getItem(googleVerifierKey);
    if(!verifier)throw Error('A sessão expirou. Entre com Google novamente.');
    const session=await cloudRequest('/auth/v1/token?grant_type=pkce',{auth_code:result.code,code_verifier:verifier});
    if(!session.access_token||!session.user?.id)throw Error('Não foi possível concluir o acesso pelo Google.');
    await activateAccount(session);resetAuthFlow('login');complete('Conta conectada com Google.');
    location.hash=state.started?'dashboard':'account';
    if(!state.started&&!$('#welcome').open)$('#welcome').showModal();
  }catch(e){onlineSession=null;storeSession();render();onlineStatus(e.message||'Falha ao entrar com Google.');}
  finally{sessionStorage.removeItem(googleVerifierKey);}
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-google-login]');
  if(button)authAction(button,()=>startGoogleLogin());
});
