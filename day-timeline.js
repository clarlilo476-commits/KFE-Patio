'use strict';
let dayBeforeAdvance=null,dayOverlayTimer;
document.addEventListener('click',e=>{if(e.target.closest('[data-action="next-day"]'))dayBeforeAdvance=state.day;},{capture:true});
document.addEventListener('click',e=>{
 if(!e.target.closest('[data-action="next-day"]')||dayBeforeAdvance===null)return;
 if(state.day<=dayBeforeAdvance){dayBeforeAdvance=null;return;}
 showDayTransition(dayBeforeAdvance,state.day);
 dayBeforeAdvance=null;
});
function showDayTransition(previousDay,currentDay){
 const old=document.querySelector('.day-transition');if(old)old.remove();clearTimeout(dayOverlayTimer);
 const first=Math.max(1,currentDay-6),from=Math.max(0,Math.min(6,previousDay-first))/6,to=Math.max(0,Math.min(6,currentDay-first))/6;
 const overlay=document.createElement('div');overlay.className='day-transition';overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
 overlay.innerHTML=`<div class="day-transition-card"><div class="day-timeline-title"><b>O tempo passou</b><span>Dia ${previousDay} → Dia ${currentDay}</span></div><div class="day-track"><span class="day-progress" style="transform:scaleX(${from})"></span>${Array.from({length:7},(_,i)=>{const n=first+i;return `<span class="day-point ${n<currentDay?'passed':''} ${n===currentDay?'current':''}"><i></i><small>Dia ${n}</small></span>`;}).join('')}</div></div>`;
 document.body.append(overlay);const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{overlay.classList.add('visible');overlay.querySelector('.day-progress').style.transform=`scaleX(${to})`;}));
 dayOverlayTimer=setTimeout(()=>{overlay.classList.add('advanced');},reduced?0:420);
 dayOverlayTimer=setTimeout(()=>{overlay.classList.remove('visible');setTimeout(()=>overlay.remove(),reduced?180:300);},reduced?800:1500);
}
