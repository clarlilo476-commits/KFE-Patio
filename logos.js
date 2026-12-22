(function(root){
'use strict';
const designs=[
  ['atlas','Atlas','#123e32','#278260','#f5d47b','<path d="M32 9 52 17v16c0 12-10 19-20 23-10-4-20-11-20-23V17Z" fill="none" stroke="A" stroke-width="2.5"/><path d="m19 39 13-22 13 22h-7l-6-11-6 11Z" fill="F"/><path d="M23 43h18" stroke="A" stroke-width="2"/>'],
  ['apice','Ápice','#182e49','#245783','#80d9f2','<path d="m9 44 22-30 10 14-5 7-5-8-13 17Z" fill="F"/><path d="m29 44 16-22 11 16-5 7-6-10-7 9Z" fill="A"/><path d="M13 49h38" stroke="F" stroke-width="2"/>'],
  ['falcao','Falcão','#34251f','#835031','#ffce70','<path d="M8 21 30 29 54 15 43 31 29 38 17 33Z" fill="A"/><path d="m15 37 17 4 15-8-10 13-13 3Z" fill="F"/><path d="m38 24 8-2-6 5Z" fill="D"/>'],
  ['orbita','Órbita','#152b46','#315e87','#8ce1d1','<circle cx="32" cy="32" r="16" fill="none" stroke="F" stroke-width="3"/><ellipse cx="32" cy="32" rx="25" ry="9" transform="rotate(-33 32 32)" fill="none" stroke="A" stroke-width="3"/><circle cx="32" cy="32" r="5" fill="A"/><circle cx="51" cy="18" r="3" fill="F"/>'],
  ['vintage','Vértice','#4a2d20','#9c6337','#ffe2a1','<path d="M13 19 32 11l19 8v24l-19 10-19-10Z" fill="none" stroke="A" stroke-width="2"/><path d="m20 23 12 22 12-22h-6l-6 12-6-12Z" fill="F"/><path d="M17 47h8m14 0h8" stroke="A" stroke-width="2"/>'],
  ['pulso','Pulso','#411e2b','#8c3444','#ffbd87','<path d="M10 34h12l6-14 8 25 6-13h12" fill="none" stroke="A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 16h28M18 49h28" stroke="F" stroke-width="1.5" opacity=".65"/>'],
  ['via','Via Norte','#173a38','#276b66','#c5f1c4','<path d="M13 49 28 14h8L22 49Zm29 0L29 14h8l16 35Z" fill="F"/><path d="m31 29 2 5m0 4 2 6" stroke="A" stroke-width="2.5" stroke-linecap="round"/>'],
  ['hex','Hexa','#24283c','#484d78','#b5bbff','<path d="m32 10 19 11v22L32 54 13 43V21Z" fill="none" stroke="A" stroke-width="3"/><path d="M23 22v20m18-20v20M23 32h18" stroke="F" stroke-width="5"/><path d="m32 15 14 8" stroke="F" stroke-width="1.5"/>'],
  ['raio','Raio','#38301d','#79652e','#ffe276','<path d="M36 9 16 35h14l-3 20 22-31H35Z" fill="A"/><path d="M11 42h10m22-24h10" stroke="F" stroke-width="2.5" stroke-linecap="round"/>'],
  ['coroa','Coroa','#252a30','#4a535c','#f2ca82','<path d="m13 23 11 8 8-15 8 15 11-8-5 19H18Z" fill="A"/><path d="M19 47h26" stroke="F" stroke-width="3" stroke-linecap="round"/><circle cx="13" cy="20" r="2.5" fill="F"/><circle cx="32" cy="13" r="2.5" fill="F"/><circle cx="51" cy="20" r="2.5" fill="F"/>']
];
const legacy={'P':'atlas','◆':'hex','↗':'apice','◎':'orbita'};
function normalize(id){return designs.some(d=>d[0]===id)?id:legacy[id]||'atlas';}
let seq=0;
function logo(id){
 const d=designs.find(x=>x[0]===normalize(id)),g='emblem-gradient-'+(++seq);
 const art=d[5].replaceAll('stroke="A"','stroke="'+d[4]+'"').replaceAll('fill="A"','fill="'+d[4]+'"').replaceAll('"F"','"#ffffff"').replaceAll('"D"','"'+d[2]+'"');
 return '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs><linearGradient id="'+g+'" x2="1" y2="1"><stop stop-color="'+d[3]+'"/><stop offset="1" stop-color="'+d[2]+'"/></linearGradient></defs><rect x="1" y="1" width="62" height="62" rx="15" fill="url(#'+g+')"/><rect x="3" y="3" width="58" height="58" rx="13" fill="none" stroke="#fff" stroke-opacity=".18"/>'+art+'</svg>';
}
function picker(selected){return '<div class="logo-options">'+designs.map(d=>'<label class="logo-choice"><input type="radio" name="logo" value="'+d[0]+'" '+(normalize(selected)===d[0]?'checked':'')+'><span class="logo-tile">'+logo(d[0])+'<small>'+d[1]+'</small></span></label>').join('')+'</div>';}
root.DealerLogos={normalize,logo,picker,valid:id=>designs.some(d=>d[0]===id)||Object.hasOwn(legacy,id)};
const welcome=document.querySelector('#welcome .logo-options');if(welcome)welcome.outerHTML=picker('atlas');
})(window);
