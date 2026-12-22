const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {webcrypto,createHash}=require('node:crypto');
function setup(){
  const storage=new Map(),location={href:'https://example.com/game/',protocol:'https:',search:'',pathname:'/game/',assign(url){this.target=url;}};
  const context={crypto:webcrypto,TextEncoder,URL,URLSearchParams,btoa,Uint8Array,location,
    sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null,removeItem:k=>storage.delete(k)},
    history:{replaceState(){}},document:{addEventListener(){}},cloudReady:()=>true,
    cloudConfig:{url:'https://test.supabase.co'},cloudRequest:async()=>({external:{google:true}})};
  vm.createContext(context);vm.runInContext(fs.readFileSync('google-auth.js','utf8'),context);
  return {context,storage,location};
}
test('Google usa desafio PKCE e preserva o retorno ao jogo',async()=>{
  const {context,storage,location}=setup();
  await vm.runInContext('startGoogleLogin()',context);
  const url=new URL(location.target),verifier=storage.get('patio-google-pkce');
  assert.equal(url.searchParams.get('provider'),'google');
  assert.equal(url.searchParams.get('redirect_to'),'https://example.com/game/');
  assert.equal(url.searchParams.get('code_challenge'),createHash('sha256').update(verifier).digest('base64url'));
});
test('Google desativado informa o problema sem redirecionar',async()=>{
  const {context,location}=setup();context.cloudRequest=async()=>({external:{google:false}});
  await assert.rejects(vm.runInContext('startGoogleLogin()',context),/ainda precisa/);
  assert.equal(location.target,undefined);
});
test('código só é tratado quando existe um verificador local',()=>{
  const {context,storage,location}=setup();location.search='?code=abc';
  assert.equal(vm.runInContext('takeGoogleReturn()',context),null);
  storage.set('patio-google-pkce','verifier');
  assert.equal(vm.runInContext('takeGoogleReturn()',context).code,'abc');
});
