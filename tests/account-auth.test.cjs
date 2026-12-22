const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const crypto=require('node:crypto').webcrypto;

function setup(){
  const listeners={},requests=[];
  const context=vm.createContext({
    crypto,Uint8Array,Date,Array,Promise,Error,console,URLSearchParams,
    document:{addEventListener:(type,fn)=>listeners[type]=fn,querySelector:()=>null},
    setInterval:()=>{},accountMode:'signup',onlineBusy:false,onlineSession:null,
    cloudReady:()=>true,onlineStatus:()=>{},render:()=>{},complete:()=>{},
    activateAccount:async s=>{context.activated=s;},
    location:{hash:'',pathname:'/KFE-Patio/',search:''},history:{replaceState(){}},state:{started:true},$:()=>({open:false,showModal(){}}),
    FormData:class{constructor(form){this.values=form.values;}get(k){return this.values[k];}},
    cloudRequest:async(path,body,token,method)=>{
      requests.push({path,body,token,method});
      if(path==='/auth/v1/verify')return {access_token:'verified',user:{id:'user'}};
      if(path==='/auth/v1/user')return {id:'user'};
      return {};
    }
  });
  vm.runInContext(fs.readFileSync('account-auth.js','utf8'),context);
  return {context,requests,run:s=>vm.runInContext(s,context),
    submit:async(id,values)=>{
      const form={id,values,querySelector:()=>({disabled:false,isConnected:true})};
      listeners.submit({target:form,preventDefault(){},submitter:form.querySelector()});
      await new Promise(resolve=>setImmediate(resolve));
    }};
}
test('cadastro pede código antes de definir a senha',async()=>{
  const t=setup();
  await t.submit('auth-email-form',{email:'Pessoa@exemplo.com'});
  assert.equal(t.run('authStep'),'code');
  assert.equal(t.requests[0].path,'/auth/v1/signup');
  assert.equal(t.requests[0].body.email,'pessoa@exemplo.com');
  await t.submit('auth-code-form',{code:'123456'});
  assert.equal(t.run('authStep'),'password');
  assert.equal(t.requests[1].body.type,'signup');
  await t.submit('auth-password-form',{password:'senha-forte',confirm:'senha-forte'});
  assert.equal(t.requests[2].method,'PUT');
  assert.equal(t.requests[2].token,'verified');
  assert.equal(t.context.activated.user.id,'user');
});
test('retorno remove tokens da URL e reconhece erros de confirmação',()=>{
  const t=setup();
  t.context.location.hash='#error=access_denied&error_code=otp_expired';
  const result=t.run('takeAuthReturn()');
  assert.equal(result.error,'access_denied');
  assert.equal(result.access,null);
});
test('código inválido não avança e recuperação usa tipo próprio',async()=>{
  const t=setup();
  t.run("resetAuthFlow('recover')");
  await t.submit('auth-email-form',{email:'pessoa@exemplo.com'});
  assert.equal(t.requests[0].path,'/auth/v1/recover');
  await t.submit('auth-code-form',{code:'123'});
  assert.equal(t.run('authStep'),'code');
  await t.submit('auth-code-form',{code:'123456'});
  assert.equal(t.requests[1].body.type,'recovery');
});
