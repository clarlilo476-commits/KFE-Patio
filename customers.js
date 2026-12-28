(function(root){
'use strict';
const first='Ana|Lucas|Beatriz|Pedro|Juliana|Gabriel|Fernanda|Bruno|Camila|Thiago|Mariana|Rafael|Larissa|Gustavo|Luiza|Felipe|Isabela|Diego|Amanda|Henrique|Clara|Vitor|Bianca|Daniel|Letícia|André|Carolina|Matheus|Júlia|Leonardo|Paula|Rodrigo|Marina|Eduardo|Renata|Caio|Bruna|Vinícius|Aline|Marcelo|Patrícia|João|Sofia|Enzo|Valentina|Arthur|Helena|Miguel|Laura|Antônio|Alice|Davi|Luana|Igor|Talita|Murilo|Cecília|Fábio|Priscila|Otávio'.split('|');
const last='Silva Santos Oliveira Souza Rodrigues Ferreira Alves Pereira Lima Gomes Ribeiro Carvalho Almeida Lopes Soares Fernandes Vieira Barbosa Rocha Dias Nascimento Andrade Moreira Nunes Marques Machado Mendes Freitas Cardoso Ramos Gonçalves Santana Teixeira Araújo Monteiro Correia Castro Campos Azevedo Cunha Pires Moura Leite Farias Dantas Tavares Moraes Barros Fonseca Borges Carvalho Prado Neves Brito Melo Coelho Rezende Peixoto Guimarães Duarte Xavier Viana Batista Pacheco Silveira Amaral Macedo Siqueira Paiva Sales Coutinho Rangel Matos Pinheiro Nascimento Cardoso Bastos Luz Figueiredo Guerra Monteiro Porto Serra Teles Valente Assis Freire Leal Simões Braga Fraga Cruz Paes Brites Diniz Aguiar Bueno Arruda Cordeiro Damasceno Evangelista Furtado Goulart Lacerda Linhares Loureiro Magalhães Noronha Pimentel Queiroz Ribeiro Rezende Sampaio Trindade Vidal'.split(' ').filter((x,i,a)=>a.indexOf(x)===i);
function name(n){return first[Math.floor(n*first.length)%first.length]+' '+last[Math.floor(((n*first.length)%1)*last.length)];}
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;}
function record(s,n){s.customers??={};if(!s.customers[n]){const h=hash(n);s.customers[n]={own:0,rival:1+h%5,refusals:0,visits:[],rivalHistory:Array.from({length:1+h%5},(_,i)=>({day:Math.max(0,s.day-10-i*14),detail:'Compra em '+['Avenida Veículos','Prime Motors','Alameda Auto'][i%3]}))};}s.customers[n].refusals??=0;return s.customers[n];}
function sold(s,o,c){const r=record(s,o.name);r.own++;r.visits.unshift({day:s.day,detail:c.brand+' '+c.name,price:o.price});}
function refused(s,o){const r=record(s,o.name);r.refusals++;}
function ensure(s,cat){s.customers??={};s.leads??=[];for(const o of s.offers)record(s,o.name);
if(s.leadDay===s.day)return;
s.leadDay=s.day;
s.leads=s.leads.filter(l=>l.expires>=s.day&&!l.closed);
const h=hash(s.company+'-'+s.day+'-'+s.seed),boost=root.PatioReputation?.campaignBonus(s,'popular')||root.PatioReputation?.campaignBonus(s,'sport')||0,count=(s.reputation>=95?4:s.reputation>=80?3:s.reputation<40?1:2)+(boost>=.5?2:boost>0?1:0),pool=s.campaign?.tier==='premium'&&s.campaign.until>s.day?cat.filter(c=>c.category==='sport'):cat;
for(let j=0;j<count;j++){const c=pool[(h+j*17)%pool.length],n=j===1?name((hash('cliente'+h+'-0')%1000000)/1000000):name((hash('cliente'+h+'-'+j)%1000000)/1000000),id='lead-'+s.day+'-'+j;if(!c||s.leads.some(l=>l.id===id))continue;s.leads.push({id,name:n,carId:c.id,expires:s.day+3,attempts:0});record(s,n);}
}
function suggest(s,cat,id,uid,E){const l=s.leads?.find(x=>x.id===id),it=s.inventory.find(x=>x.uid===uid&&x.listed),c=cat.find(x=>x.id===it?.carId),wanted=cat.find(x=>x.id===l?.carId);
if(!l||l.closed||l.expires<s.day||!it||!c||l.attempts>=3||s.offers.some(o=>o.uid===uid))return {error:'Alternativa indisponível. Escolha um veículo anunciado sem proposta aberta.'};
l.attempts++;
const similarity=c.category===wanted.category?25:0,priceFit=Math.min(c.base,wanted.base)/Math.max(c.base,wanted.base),loyal=record(s,l.name).own;
const chance=E.clamp(Math.round(20+similarity+priceFit*35+Math.min(loyal*3,12)+(s.staff.includes('seller')?12:0)-l.attempts*4),5,95);
if(E.random(s)*100>=chance){if(l.attempts>=3)l.closed=true;l.reply=l.closed?'Obrigado, vou procurar o modelo que queria.':'Ainda prefiro o modelo original. Tem outra opção mais próxima?';return {message:l.reply};}
const price=E.round(Math.min(it.price,E.market(s,c,it)*(1.02+E.random(s)*.05)));
const o={id:'offer-'+(++s.seq),uid,name:l.name,price,type:'cash',risk:.08,checked:false,expires:s.day+3,countered:false};
s.offers.push(o);l.closed=true;l.reply='Gostei da alternativa. Minha proposta está nas propostas abertas.';return {message:l.reply,accepted:true};
}
root.CustomerSystem={first,last,name,record,sold,refused,ensure,suggest};
if(typeof module!=='undefined')module.exports=root.CustomerSystem;
})(typeof window!=='undefined'?window:globalThis);

