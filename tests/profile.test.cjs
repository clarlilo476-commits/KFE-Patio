const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function setup(){
  const storage={},requests=[];
  const context=vm.createContext({
    crypto:require('node:crypto').webcrypto,Uint8Array,Date,JSON,Array,Math,
    localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v},
    document:{querySelector:()=>null,addEventListener(){}},window:{addEventListener(){}},
    setInterval(){},setTimeout(){},clearTimeout(){},onlineSession:null,rankFetched:0,rankError:'',
    state:{started:true,company:'Horizonte'},catalog:[],E:{worth:()=>150000},
    cloudReady:()=>true,cloudRequest:async(p,b)=>{requests.push({p,b});return true;},
    route:'profile',onlineStatus(){},render(){},token:async()=> 'access'
  });
  vm.runInContext(fs.readFileSync('profile.js','utf8'),context);
  return {storage,requests,context,run:s=>vm.runInContext(s,context)};
}
test('perfil local gera chave aleatória e preserva identidade ao renomear',()=>{
  const t=setup();t.run("setPlayerProfile('Rafa')");
  const first=t.run('playerProfile.token');
  assert.match(first,/^[0-9a-f]{64}$/);
  t.run("setPlayerProfile('Rafael')");
  assert.equal(t.run('playerProfile.token'),first);
  assert.equal(JSON.parse(t.storage['patio-player-profile-v1']).name,'Rafael');
  assert.throws(()=>t.run("setPlayerProfile('A')"));
});
test('perfil envia nome e patrimônio sem exigir login',async()=>{
  const t=setup();t.run("setPlayerProfile('Rafa')");
  assert.equal(await t.run('syncPlayerProfile()'),true);
  assert.equal(t.requests[0].p,'/rest/v1/rpc/patio_profile_save');
  assert.equal(t.requests[0].b.p_name,'Rafa');
  assert.equal(t.requests[0].b.p_worth,150000);
  await t.run('syncPlayerProfile()');
  assert.equal(t.requests.length,1);
});
