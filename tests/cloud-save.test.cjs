const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(){
  const data=new Map(),timers=new Map(),calls=[];let timer=0;
  const ctx={state:{started:true,company:'KFE Motors',cash:500000},onlineSession:{user:{id:'player'}},cloudVersion:0,catalog:[],
    E:{worth:s=>s.cash},localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},
    document:{querySelector:()=>null,addEventListener(){}},window:{addEventListener(){}},
    setTimeout:(fn,ms)=>{timers.set(++timer,{fn,ms});return timer;},clearTimeout:id=>timers.delete(id),setInterval(){},
    token:async()=>'access',onlineStatus:m=>calls.push(m),cloudRequest:async()=>++ctx.revision,revision:0};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync('community.js','utf8'),ctx);
  return {ctx,data,timers,calls,run:s=>vm.runInContext(s,ctx)};
}
test('alterações contínuas não adiam o salvamento e a confirmação limpa a pendência',async()=>{
  const t=setup();t.run('queueCloudSave()');t.ctx.state.cash=499000;t.run('queueCloudSave()');
  assert.equal(t.timers.size,1);assert.equal([...t.timers.values()][0].ms,2000);
  assert.equal(JSON.parse(t.data.get('patio-sync-player')).dirty,true);
  assert.equal(await t.run('saveCloud(true)'),true);
  assert.equal(JSON.parse(t.data.get('patio-sync-player')).dirty,false);
  assert.equal(t.run('cloudPending()'),false);
});
test('falha de rede conserva a pendência e agenda nova tentativa',async()=>{
  const t=setup();t.ctx.cloudRequest=async()=>{throw Error('offline');};
  assert.equal(await t.run('saveCloud(true)'),false);
  assert.equal(JSON.parse(t.data.get('patio-sync-player')).dirty,true);
  assert.equal([...t.timers.values()][0].ms,10000);
  t.ctx.cloudRequest=async()=>1;
  assert.equal(await t.run('saveCloud(true)'),true);
  assert.equal(t.run('cloudPending()'),false);
});
test('salvamento final aguarda o envio em curso e inclui as últimas alterações',async()=>{
  const t=setup();let release;const sent=[];
  t.ctx.cloudRequest=async(_path,body)=>{sent.push(body);if(sent.length===1)await new Promise(r=>release=r);return sent.length;};
  const first=t.run('saveCloud(false)');await new Promise(setImmediate);
  t.ctx.state.cash=490000;const final=t.run('saveCloud(true)');release();
  assert.equal(await first,true);assert.equal(await final,true);
  assert.equal(sent.length,2);assert.equal(sent[1].p_state.cash,490000);assert.equal(sent[1].p_revision,1);
});
