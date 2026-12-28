'use strict';
function safePublicName(value,kind){return PatioModeration.check(value,{max:32,kind});}
document.addEventListener('submit',event=>{
 const f=event.target;if(!['welcome-form','identity-form','player-profile-form'].includes(f.id))return;
 const input=f.querySelector('[name="company"]')||f.querySelector('[name="player"]');if(!input)return;
 const result=safePublicName(input.value,input.name==='company'?'company':'profile');
 if(result.ok)return;
 event.preventDefault();event.stopImmediatePropagation();toast(PatioModeration.GENERIC);input.setCustomValidity('Escolha um nome sem contato, localização ou ofensas.');input.reportValidity();input.addEventListener('input',()=>input.setCustomValidity(''),{once:true});
},true);
if(!safePublicName(state.company,'company').ok){state.company='Minha Concessionária';save();}
if(window.playerProfile&&!safePublicName(playerProfile.name,'profile').ok){playerProfile.name='Jogador Pátio';storePlayerProfile();syncPlayerProfile(true);}
