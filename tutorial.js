'use strict';
const tutorialSteps=[
  ['Sua concessionária','Você começa com dinheiro e três carros. A visão geral mostra caixa, lucro, patrimônio e reputação. Seu objetivo é crescer vendendo com margem.','Visão geral'],
  ['Encontre veículos','Em Comprar veículos, filtre populares, clássicos e esportivos. Abra um carro para conferir motor, preço e condições. Uma inspeção revela problemas antes da compra.','Comprar veículos'],
  ['Cuide do pátio','Em Minha concessionária, abra um carro, revise a documentação e faça reparos quando necessário. Ajuste o preço pela barra e salve o anúncio para receber propostas.','Minha concessionária'],
  ['Converse com clientes','Em Propostas, consulte o perfil e o histórico de fidelidade. Você pode aceitar, recusar ou enviar uma contraproposta com preço, entrada, parcelas e benefícios. Também pode oferecer outro carro do pátio.','Propostas'],
  ['Monte sua equipe','Em Minha equipe, contrate profissionais. A vendedora ajuda nas negociações, o mecânico reduz custos de inspeção e reparo, e a analista facilita consultas de crédito.','Minha equipe'],
  ['Avance o mercado','Use Avançar para o próximo dia para renovar oportunidades e receber propostas. Custos e parcelas vencem conforme o tempo do jogo. Confira entradas e dívidas em Finanças.','Próximo dia'],
  ['Acompanhe seu crescimento','Consulte Ranking e Leilões. Em Configurações, ajuste o tema e os sons. Com Supabase configurado, você pode entrar numa conta e salvar na nuvem. Você pode rever este tutorial nas configurações.','Configurações']
];
let tutorialDialog=null,tutorialIndex=0;
function openTutorial(){
  if(tutorialDialog)return;
  tutorialIndex=0;tutorialDialog=document.createElement('dialog');tutorialDialog.className='tutorial-dialog';tutorialDialog.setAttribute('aria-labelledby','tutorial-title');
  document.body.append(tutorialDialog);
  tutorialDialog.addEventListener('cancel',e=>{e.preventDefault();closeTutorial();});
  tutorialDialog.addEventListener('click',e=>{const b=e.target.closest('[data-tutorial]');if(!b)return;
    if(b.dataset.tutorial==='skip'||b.dataset.tutorial==='finish')return closeTutorial();
    tutorialIndex=Math.max(0,Math.min(6,tutorialIndex+(b.dataset.tutorial==='next'?1:-1)));paintTutorial();
  });
  paintTutorial();tutorialDialog.showModal();
}
function paintTutorial(){
  const [title,body,area]=tutorialSteps[tutorialIndex];
  tutorialDialog.innerHTML=`<div class="tutorial-top"><span class="badge">Guia rápido</span><button class="icon-button" data-tutorial="skip" aria-label="Fechar tutorial">×</button></div>
    <div class="tutorial-progress" aria-label="Etapa ${tutorialIndex+1} de 7">${tutorialSteps.map((_,i)=>`<span class="${i<=tutorialIndex?'filled':''}"></span>`).join('')}</div>
    <p class="tutorial-count">Etapa ${tutorialIndex+1} de 7 · ${area}</p><h2 id="tutorial-title" tabindex="-1">${title}</h2><p class="tutorial-body">${body}</p>
    <div class="tutorial-actions"><button class="button" data-tutorial="back" ${tutorialIndex===0?'disabled':''}>Voltar</button><button class="button primary" data-tutorial="${tutorialIndex===6?'finish':'next'}">${tutorialIndex===6?'Começar a jogar':'Próxima etapa'} →</button></div>
    <button class="button text tutorial-skip" data-tutorial="skip">Pular tutorial</button>`;
  if(tutorialDialog.open)tutorialDialog.querySelector('h2').focus();
}
function closeTutorial(){if(!tutorialDialog)return;const d=tutorialDialog;tutorialDialog=null;d.close();d.remove();state.tutorialSeen=true;save();}
function maybeTutorial(){if(state.started&&!state.tutorialSeen&&!$('#welcome').open)openTutorial();}
document.addEventListener('click',e=>{if(e.target.closest('[data-tutorial-open]'))openTutorial();});
