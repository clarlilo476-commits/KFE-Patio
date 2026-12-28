'use strict';
// Subtle pointer parallax; no extra work while the dashboard is off screen.
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 let frame=0,hero=null,x=0,y=0;
 document.addEventListener('pointermove',event=>{
  if(event.pointerType==='touch')return;
  const current=event.target.closest?.('.hero');
  if(!current){if(hero){hero.style.removeProperty('--parallax-x');hero.style.removeProperty('--parallax-y');hero=null;}return;}
  hero=current;
  const rect=current.getBoundingClientRect();
  x=((event.clientX-rect.left)/rect.width-.5)*12;
  y=((event.clientY-rect.top)/rect.height-.5)*8;
  if(frame)return;
  frame=requestAnimationFrame(()=>{frame=0;if(hero){hero.style.setProperty('--parallax-x',x.toFixed(1)+'px');hero.style.setProperty('--parallax-y',y.toFixed(1)+'px');}});
 },{passive:true});
}
