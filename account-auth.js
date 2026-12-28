'use strict';
let authStep='email',authEmail='',authPendingSession=null,authPurpose='signup',authResendAt=0;
function resetAuthFlow(mode='signup'){
  accountMode=mode;authStep='email';authEmail='';authPendingSession=null;
  authPurpose=mode==='recover'?'recover':'signup';authResendAt=0;
}
function accountView(){
  const tabs=`<div class="account-tabs" aria-label="Acesso à conta">
    <button class="button ${accountMode==='signup'?'primary':''}" data-auth-mode="signup" aria-pressed="${accountMode==='signup'}">Criar conta</button>
    <button class="button ${accountMode==='login'?'primary':''}" data-auth-mode="login" aria-pressed="${accountMode==='login'}">Entrar</button></div>`;
  let content='';
  if(onlineSession){
    content=`<span class="badge">Conectado</span><h2>Sua conta</h2><p>${esc(onlineSession.user.email||'Jogador')}</p>
    <div class="flow-actions">${window.PATIO_ONLINE_V2?'':'<button class="button primary" data-online="sync">Salvar na nuvem</button>'}${adminAvailable?'<a class="button primary" href="#admin">Painel do administrador</a>':''}<button class="button" data-online="logout">Sair da conta</button></div>`;
  }else if(accountMode==='login'){
    content=`${tabs}<h2>Acesse sua conta</h2><p>Entre com seu e-mail e senha.</p>
    <form id="online-form"><label>E-mail<input name="email" type="email" autocomplete="email" spellcheck="false" required></label>
    <label>Senha<input name="password" type="password" autocomplete="current-password" minlength="8" required></label>
    <button class="button primary" name="mode" value="login" ${cloudReady()?'':'disabled'}>Entrar na conta</button></form>
    <button class="button" data-auth-mode="recover">Esqueci minha senha</button>`;
  }else{
    const recover=accountMode==='recover';
    const steps=['E-mail','Código','Senha'];
    const index=['email','code','password'].indexOf(authStep);
    const progress=`<ol class="auth-steps" aria-label="Etapas de acesso">${steps.map((s,i)=>`<li ${i===index?'aria-current="step"':''} class="${i<=index?'active':''}">${i+1}. ${s}</li>`).join('')}</ol>`;
    if(authStep==='email'){
      content=`${tabs}${progress}<h2>${recover?'Recuperar senha':'Identifique seu e-mail'}</h2>
      <p>Enviaremos uma confirmação para seu e-mail. Use o código recebido ou o botão de confirmação da mensagem.${recover?'':' Novas contas começam com R$ 500 mil.'}</p>
      <form id="auth-email-form"><label>E-mail<input name="email" type="email" autocomplete="email" spellcheck="false" required placeholder="voce@exemplo.com…"></label>
      <button class="button primary" ${cloudReady()?'':'disabled'}>Enviar confirmação</button></form>`;
    }else if(authStep==='code'){
      content=`${tabs}${progress}<h2>Confirme seu e-mail</h2><p>Confira a mensagem enviada para <b>${esc(authEmail)}</b>. Se houver um botão de confirmação, clique nele. Se houver um código, digite os 6 números abaixo.</p>
      <form id="auth-code-form"><label>Código de 6 números<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="000000"></label>
      <button class="button primary">Confirmar código</button></form>
      <div class="flow-actions"><button class="button" data-auth-resend ${Date.now()<authResendAt?'disabled':''}>Reenviar código</button>
      <button class="button" data-auth-restart>Alterar e-mail</button></div>`;
    }else{
      content=`${tabs}${progress}<h2>Crie sua senha</h2><p class="badge">E-mail confirmado</p><p>Conta: <b>${esc(authEmail)}</b>. Escolha uma senha com pelo menos 8 caracteres.</p>
      <form id="auth-password-form"><label>Nova senha<input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
      <label>Repita a senha<input name="confirm" type="password" autocomplete="new-password" minlength="8" required></label>
      <button class="button primary">${recover?'Salvar nova senha':'Finalizar cadastro'}</button></form>`;
    }
  }
  const google=!onlineSession&&accountMode!=='recover'?`<div class="google-access"><button type="button" class="button google-button" data-google-login ${cloudReady()?'':'disabled'}><span class="google-mark" aria-hidden="true">G</span> Continuar com Google</button><small>Entre ou crie sua conta com sua conta Google. Novas contas começam com R$ 500 mil.</small><div class="google-divider">ou use e-mail e senha</div></div>`:'';
  return `${heading('Sua conta online.','Acesse sua carreira na nuvem e participe do ranking.',false)}
    <section class="panel account-panel">${google}${content}<p id="online-status" role="status" aria-live="polite"></p></section>`;
}
function temporaryPassword(){
  const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
  return 'Aa1!'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
async function sendAuthCode(email,resend=false){
  if(authPurpose==='recover')return cloudRequest('/auth/v1/recover',{email});
  if(resend)return cloudRequest('/auth/v1/resend',{type:'signup',email});
  return cloudRequest('/auth/v1/signup',{email,password:temporaryPassword()});
}
// O Supabase retorna a sessão no fragmento após confirmar o link do e-mail.
function takeAuthReturn(){
  const params=new URLSearchParams(location.hash.slice(1));
  if(!params.has('access_token')&&!params.has('error'))return null;
  const result={access:params.get('access_token'),refresh:params.get('refresh_token'),
    expires:Number(params.get('expires_at')),type:params.get('type'),error:params.get('error')};
  history.replaceState(null,'',location.pathname+location.search+'#account');
  return result;
}
async function finishAuthReturn(result){
  resetAuthFlow(result.type==='recovery'?'recover':'signup');
  try{
    if(result.error||!result.access||!result.refresh||!['signup','email','recovery'].includes(result.type))
      throw Error('Este link expirou ou é inválido. Solicite uma nova confirmação.');
    const user=await cloudRequest('/auth/v1/user',undefined,result.access,'GET');
    if(!user.id||!user.email)throw Error('Não foi possível confirmar a conta.');
    authEmail=user.email;authPendingSession={access_token:result.access,refresh_token:result.refresh,
      expires_at:result.expires||Math.floor(Date.now()/1000)+3600,user};
    authStep='password';render();onlineStatus('Confirmação concluída. Agora crie sua senha.');
  }catch(e){render();onlineStatus(e.message);}
}
async function authAction(button,action){
  if(onlineBusy)return;
  onlineBusy=true;if(button)button.disabled=true;onlineStatus('Aguarde…');
  try{await action();}catch(e){onlineStatus(e.message||'Não foi possível continuar. Tente novamente.');}
  finally{onlineBusy=false;if(button?.isConnected)button.disabled=false;}
}
document.addEventListener('click',e=>{
  const mode=e.target.closest('[data-auth-mode]');
  if(mode){if(!onlineBusy){resetAuthFlow(mode.dataset.authMode);render();}return;}
  if(e.target.closest('[data-auth-restart]')){if(!onlineBusy){resetAuthFlow(accountMode);render();}return;}
  const resend=e.target.closest('[data-auth-resend]');
  if(resend&&Date.now()>=authResendAt)authAction(resend,async()=>{
    await sendAuthCode(authEmail,true);authResendAt=Date.now()+60000;render();onlineStatus('Novo código solicitado.');
  });
});
document.addEventListener('submit',e=>{
  const form=e.target;
  if(!['auth-email-form','auth-code-form','auth-password-form'].includes(form.id))return;
  e.preventDefault();const d=new FormData(form),button=e.submitter||form.querySelector('button');
  authAction(button,async()=>{
    if(form.id==='auth-email-form'){
      const email=String(d.get('email')).trim().toLowerCase();
      const result=await sendAuthCode(email);
      if(result.access_token)throw Error('A confirmação de e-mail precisa estar habilitada no Supabase.');
      authEmail=email;authStep='code';authResendAt=Date.now()+60000;render();onlineStatus('Confirmação solicitada. Confira sua caixa de entrada e spam.');
    }else if(form.id==='auth-code-form'){
      const code=String(d.get('code')).trim();
      if(!/^\d{6}$/.test(code))throw Error('Digite os 6 números do código.');
      const session=await cloudRequest('/auth/v1/verify',{email:authEmail,token:code,type:authPurpose==='recover'?'recovery':'signup'});
      if(!session.access_token||!session.user?.id)throw Error('Código inválido ou expirado. Solicite outro.');
      authPendingSession=session;authStep='password';render();
    }else{
      const password=String(d.get('password'));
      if(password.length<8||password!==d.get('confirm'))throw Error('As senhas devem ser iguais e ter pelo menos 8 caracteres.');
      if(!authPendingSession)throw Error('Solicite um novo código.');
      const updated=await cloudRequest('/auth/v1/user',{password},authPendingSession.access_token,'PUT');
      const session={...authPendingSession,user:updated.id?updated:authPendingSession.user};
      await activateAccount(session);resetAuthFlow('login');complete('Conta conectada.');
      location.hash=state.started?'dashboard':'account';
      if(!state.started&&!$('#welcome').open)$('#welcome').showModal();
    }
  });
});
setInterval(()=>{
  const b=document.querySelector('[data-auth-resend]');
  if(b&&authResendAt){const remaining=Math.max(0,Math.ceil((authResendAt-Date.now())/1000));
    b.disabled=remaining>0;b.textContent=remaining?'Reenviar em '+remaining+' s':'Reenviar código';}
},1000);
