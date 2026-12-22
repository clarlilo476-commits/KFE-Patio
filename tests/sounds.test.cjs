const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function soundHarness(supported=true){
  const notes=[],gains=[];let contexts=0;
  class AudioContext {
    constructor(){contexts++;this.currentTime=0;this.state='suspended';this.destination={};}
    async resume(){this.state='running';}
    createGain(){const param={value:0,setTargetAtTime(v){this.value=v;},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};const gain={gain:param,connect(){},disconnect(){}};gains.push(gain);return gain;}
    createOscillator(){const node={frequency:{value:0},connect(){},disconnect(){this.disconnected=true;},start(time){this.startAt=time;},stop(time){this.stopAt=time;}};notes.push(node);return node;}
  }
  const window=supported?{AudioContext}:{};vm.runInNewContext(fs.readFileSync('sounds.js','utf8'),{window});return {sound:window.GameSounds,notes,gains,count:()=>contexts};
}
test('som silenciado ou com volume zero não inicia áudio',async()=>{const h=soundHarness();h.sound.configure(false,.5);assert.equal(await h.sound.play('sale'),false);h.sound.configure(true,0);assert.equal(await h.sound.play('buy'),false);assert.equal(h.count(),0);});
test('venda agenda notas curtas e libera os osciladores',async()=>{const h=soundHarness();assert.equal(await h.sound.play('sale'),true);assert.equal(h.notes.length,5);assert.ok(h.notes.every(n=>n.stopAt>n.startAt&&n.stopAt-n.startAt<1));for(const n of h.notes){n.onended();assert.equal(n.disconnected,true);}h.sound.configure(false,.5);assert.equal(h.gains[0].gain.value,0);});
test('compra e proposta têm motivos sonoros diferentes',async()=>{const a=soundHarness(),b=soundHarness();await a.sound.play('buy');await b.sound.play('proposal');assert.notDeepEqual(a.notes.map(n=>n.frequency.value),b.notes.map(n=>n.frequency.value));});
test('navegador sem suporte a áudio mantém o jogo utilizável',async()=>{const h=soundHarness(false);assert.equal(await h.sound.unlock(),false);assert.equal(await h.sound.play('sale'),false);});
