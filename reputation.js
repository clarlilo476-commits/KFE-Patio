(function(root){
'use strict';const E=root.GameEngine;
function score(s){s.reputation=Number.isFinite(s.reputation)?Math.max(0,Math.min(100,Math.round(s.reputation*10)/10)):65;s.reviews??=[];s.staffStats??={};return s.reputation;}
function apply(s,delta,reason){score(s);s.reputation=Math.max(0,Math.min(100,Math.round((s.reputation+delta)*10)/10));s.reputationLog??=[];s.reputationLog.unshift({day:s.day,delta:Math.round(delta*10)/10,reason:String(reason).slice(0,120)});s.reputationLog=s.reputationLog.slice(0,100);return s.reputation;}
const campaigns={local:{cost:3000,label:'Anúncio de bairro',bonus:.15,category:'popular'},digital:{cost:8000,label:'Campanha digital',bonus:.25,category:'all'},regional:{cost:20000,label:'Campanha regional',bonus:.38,category:'all'},national:{cost:75000,label:'Campanha nacional',bonus:.55,category:'all'},premium:{cost:150000,label:'Público premium',bonus:.75,category:'sport'}};
function marketing(s,tier){const data=campaigns[tier];if(!data)return 'Escolha uma campanha válida.';if(s.campaign&&s.campaign.until>s.day)return 'Aguarde a campanha atual terminar no dia '+s.campaign.until+'.';if(s.cash<data.cost)return 'Saldo insuficiente para esta campanha.';s.cash=E.round(s.cash-data.cost);s.profit=E.round(s.profit-data.cost);s.campaign={tier,until:s.day+7};E.log(s,data.label+' · válida por 7 dias',-data.cost);return null;}
function campaignBonus(s,category){const active=s.campaign&&s.campaign.until>s.day,c=active&&campaigns[s.campaign.tier];return c&&(c.category==='all'||c.category===category)?c.bonus:0;}
function starFor(s,o,c,it){let stars=3.5+(it.condition-75)/30+(it.documents?.4:-.6)+(it.problem?-.8:0)+(s.reputation-60)/100+(o.price<=E.market(s,c,it)*1.05?.35:-.4);return Math.max(1,Math.min(5,Math.round(stars*2)/2));}
const oldAccept=E.accept;
E.accept=function(s,cat,id){score(s);const o=s.offers.find(x=>x.id===id),it=o&&s.inventory.find(x=>x.uid===o.uid),c=it&&cat.find(x=>x.id===it.carId);const fair=it&&c?E.market(s,c,it):0;const ok=oldAccept(s,cat,id);if(ok||!o||!it||!c)return ok;
 const ratio=o.price/fair,stars=starFor(s,o,c,it);s.reviews.unshift({day:s.day,name:o.name,car:c.brand+' '+c.name,stars,detail:stars>=4?'Atendimento e informações claras.':stars>=3?'Negociação concluída.':'Cliente relatou pontos a melhorar.'});s.reviews=s.reviews.slice(0,200);
 const salesperson=E.STAFF.filter(p=>s.staff.includes(p.id)&&p.category==='Vendedor').sort((a,b)=>b.skills.negotiation-a.skills.negotiation)[0];if(salesperson){s.staffStats??={};s.staffStats[salesperson.id]??={deals:0,margin:0};s.staffStats[salesperson.id].deals++;s.staffStats[salesperson.id].margin=Math.round((s.staffStats[salesperson.id].margin+o.price-it.cost)*100)/100;root.EmployeeSystem?.recordSale(s,salesperson.id);}
 const service=salesperson?(salesperson.skills.service-70)/100:0;
 const delta=(ratio<.95?1.1:ratio<=1.12?.7:ratio<=1.3?.1:-.7)+(it.documents?.15:-.35)+(it.problem?-.25:0)+(stars-3)*.25+service;
 apply(s,delta,'Venda '+c.brand+' '+c.name+' · avaliação '+stars.toFixed(1)+' estrelas');
 return null;};
const oldAdvance=E.advance;E.advance=function(s,cat){const unanswered=(s.offers||[]).filter(o=>!o.closed&&o.expires<s.day+1).length;const result=oldAdvance(s,cat);root.EmployeeSystem?.processGoals(s);score(s);if(unanswered)apply(s,-Math.min(1,unanswered*.2),"Atendimento: propostas expiradas sem resposta");if(s.cash<0)apply(s,-.5,'Gestão: caixa negativo');else if(s.inventory.length&&s.inventory.some(i=>!i.documents||i.problem))apply(s,-.2,'Gestão: veículos com pendências no pátio');else if(s.inventory.length&&s.cash>0)apply(s,.1,'Gestão: pátio regular e contas em dia');return result;};
root.PatioReputation={score,apply,marketing,campaigns,campaignBonus};
if(typeof module!=='undefined')module.exports=root.PatioReputation;
})(typeof window!=='undefined'?window:globalThis);
