'use strict';
let dayBeforeAdvance=null,dayOverlayTimer,dayTransitionToken=0;
document.addEventListener('click',e=>{if(e.target.closest('[data-action="next-day"]'))dayBeforeAdvance=state.day;},{capture:true});
document.addEventListener('click',e=>{
 if(!e.target.closest('[data-action="next-day"]')||dayBeforeAdvance===null)return;
 if(state.day<=dayBeforeAdvance){dayBeforeAdvance=null;return;}
 showDayTransition(dayBeforeAdvance,state.day);
 dayBeforeAdvance=null;
});
function showDayTransition(previousDay,currentDay){
 for(const old of document.querySelectorAll('.day-transition.visible')){old.classList.remove('visible');setTimeout(()=>old.remove(),260);}
 clearTimeout(dayOverlayTimer);
 const token=++dayTransitionToken;
 const shift=Math.max(1,currentDay-previousDay),slots=7+shift,first=previousDay-3;
 const overlay=document.createElement('div');overlay.className='day-transition';overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
 overlay.innerHTML=`<div class="day-transition-card"><div class="day-timeline-title"><b>O tempo passou</b><span>Dia ${previousDay} → Dia ${currentDay}</span></div><div class="day-track"><div class="day-belt" style="width:${slots/7*100}%;--belt-shift:-${shift/slots*100}%">${Array.from({length:slots},(_,i)=>{const n=first+i;return `<span class="day-point ${n<currentDay?'passed':''} ${n<1?'empty':''}" style="width:${100/slots}%"><i></i><small>${n>0?'Dia '+n:''}</small></span>`;}).join('')}</div><span class="day-focus" aria-hidden="true"></span></div></div>`;
 document.body.append(overlay);const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(token!==dayTransitionToken){overlay.remove();return;}overlay.classList.add('visible');overlay.querySelector('.day-belt').classList.add('moving');}));
 dayOverlayTimer=setTimeout(()=>{overlay.classList.remove('visible');setTimeout(()=>overlay.remove(),reduced?180:300);},reduced?800:1500);
}
