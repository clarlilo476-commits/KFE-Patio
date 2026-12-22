/* Sons originais sintetizados no navegador: funcionam offline e sem arquivos externos. */
(function(root){
  'use strict';
  let context,master,enabled=true,volume=.45,lastPlay=-Infinity;
  const motifs={
    buy:[[330,0,.14],[440,.1,.2],[660,.23,.24]],
    sale:[[523,0,.16],[659,.11,.18],[784,.22,.22],[1047,.36,.44],[659,.36,.4]],
    proposal:[[740,0,.12],[988,.16,.2]],
    reply:[[587,0,.09],[784,.1,.16]]
  };
  function configure(on,level){enabled=on!==false;volume=Math.max(0,Math.min(1,Number.isFinite(level)?level:.45));if(master&&context)master.gain.setTargetAtTime(enabled?volume*.24:0,context.currentTime,.015);}
  async function unlock(){
    if(!enabled||!volume)return false;
    try{if(!context){const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return false;context=new Audio();master=context.createGain();master.gain.value=volume*.24;master.connect(context.destination);}if(context.state==='suspended')await context.resume();return context.state==='running';}catch{return false;}
  }
  async function play(name){
    if(!enabled||!volume||!motifs[name]||!await unlock())return false;
    if(!enabled||!volume)return false;
    const now=context.currentTime;if(now-lastPlay<.07)return false;lastPlay=now;
    try{for(const [frequency,delay,length] of motifs[name]){const oscillator=context.createOscillator(),gain=context.createGain(),start=now+.012+delay;
      oscillator.type='sine';oscillator.frequency.value=frequency;
      gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.55,start+.012);gain.gain.exponentialRampToValueAtTime(.001,start+length);
      oscillator.connect(gain);gain.connect(master);oscillator.start(start);oscillator.stop(start+length+.02);
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    }return true;}catch{return false;}
  }
  root.GameSounds={configure,unlock,play};
})(window);
