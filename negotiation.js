(function (root) {
  'use strict';
  const E = root.GameEngine || (typeof require === 'function' ? require('./engine.js') : null);
  const money = value => new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL',maximumFractionDigits:0}).format(value);
  const personalities = [
    {label:'Prático', priority:'Preço justo', motive:'Quero um carro para usar todos os dias.', tip:'Prefere um preço próximo ao mercado e uma conversa objetiva.', focus:'price'},
    {label:'Cuidadoso', priority:'Carro revisado', motive:'Não quero surpresas depois de sair da loja.', tip:'Uma revisão incluída pesa bastante na decisão.', focus:'revision'},
    {label:'Planejador', priority:'Parcelas confortáveis', motive:'Estou organizando a compra para caber no meu mês.', tip:'Uma entrada menor e mais parcelas ajudam a negociação.', focus:'installments'},
    {label:'Entusiasta', priority:'Estado de conservação', motive:'Procuro um carro bem cuidado para aproveitar por muito tempo.', tip:'Valoriza conservação e preparação do veículo.', focus:'condition'},
    {label:'Negociador', priority:'Benefícios na entrega', motive:'Estou comparando algumas ofertas antes de fechar.', tip:'IPVA incluso ou uma revisão podem justificar um valor maior.', focus:'ipva'}
  ];
  const buyerProfiles = [
    {label:'Exigente',knowledge:'Avançado',behavior:'demanding',question:'Quero exatamente esta versão e ano. O carro está pronto para entrega?'},
    {label:'Iniciante',knowledge:'Básico',behavior:'beginner',question:'Esse carro é tranquilo de manter?'},
    {label:'Primeira viagem',knowledge:'Básico',behavior:'first',question:'O que preciso conferir antes de comprar meu primeiro carro?'},
    {label:'Cuidadoso',knowledge:'Intermediário',behavior:'careful',question:'O carro tem histórico de manutenção e documentos em dia?'},
    {label:'Entusiasta',knowledge:'Avançado',behavior:'enthusiast',question:'Qual é a motorização e o câmbio desta versão?'},
    {label:'Prático',knowledge:'Básico',behavior:'practical',question:'Esse carro serve bem para o dia a dia?'},
    {label:'Pesquisador',knowledge:'Avançado',behavior:'research',question:'Como o preço se compara ao mercado e à FIPE?'},
    {label:'Familiar',knowledge:'Intermediário',behavior:'family',question:'Como está a conservação do carro?'},
    {label:'Negociador',knowledge:'Intermediário',behavior:'negotiator',question:'Há alguma condição especial para fechar hoje?'},
    {label:'Planejador',knowledge:'Intermediário',behavior:'planner',question:'Quais opções de entrada e parcelas vocês oferecem?'},
    {label:'Colecionador',knowledge:'Avançado',behavior:'collector',question:'O carro mantém as peças originais?'}
  ];
  const traits={
    demanding:{description:'Exige a versão e o ano escolhidos. Só fecha com documentos em dia e carro preparado; preço alto não substitui os requisitos.',discount:true},
    beginner:{description:'Conhece pouco de carros e pede explicações simples. Prefere um preço acessível.',discount:true},
    family:{description:'Valoriza conservação, documentação e revisão para transportar a família. Pode pedir desconto.',discount:true},
    planner:{description:'Organiza a compra pelo orçamento mensal. Prefere entrada e parcelas confortáveis.'},
    first:{description:'Busca segurança e explicações simples. Pode pedir desconto para se sentir confortável.',discount:true},
    careful:{description:'Valoriza revisão, documentação e conservação. Pode pedir desconto antes de fechar.',discount:true},
    practical:{description:'Prioriza uso diário e manutenção acessível. Valoriza um preço próximo ao mercado.'},
    research:{description:'Compara a FIPE e ofertas semelhantes. Resiste a preços acima do mercado.'},
    negotiator:{description:'Procura vantagens na negociação. Revisão e IPVA incluso ajudam a fechar.'},
    enthusiast:{description:'Valoriza desempenho e conservação. Pode pagar mais por um esportivo bem cuidado.'},
    collector:{description:'Procura clássicos e esportivos. Pode pagar mais por exemplares bem conservados.'}
  };
  function trait(p){return traits[p?.behavior]||traits.practical;}
  const priorities={
    demanding:['Versão exata e pronta','Quero a versão escolhida, sem pendências.','condition'],
    first:['Compra segura','Estou comprando meu primeiro carro.','revision'],
    beginner:['Explicações simples','Ainda estou aprendendo sobre carros.','price'],
    careful:['Carro revisado','Não quero surpresas depois da compra.','revision'],
    family:['Segurança da família','Preciso de um carro confiável para a família.','condition'],
    practical:['Uso diário','Quero um carro prático para minha rotina.','price'],
    research:['Preço de mercado','Comparei preços e quero avaliar esta oferta.','price'],
    negotiator:['Benefícios na entrega','Estou comparando as vantagens de cada oferta.','ipva'],
    planner:['Parcelas confortáveis','Quero organizar a compra dentro do meu orçamento.','installments'],
    enthusiast:['Desempenho e conservação','Procuro um carro especial para dirigir.','condition'],
    collector:['Originalidade e conservação','Procuro um exemplar especial para minha coleção.','condition']
  };
  const lines = {
    basicQuestions:['Esse carro é tranquilo de manter?','É fácil encontrar peças para ele?','Esse modelo costuma gastar muito combustível?','O que preciso observar na manutenção?','Ele é confortável para usar todo dia?'],
    expertQuestions:['Qual é a motorização e o câmbio desta versão?','Tem histórico de manutenção registrado?','Qual é a quilometragem e o estado de conservação?','Os documentos estão em dia?','Como o preço se compara à FIPE?'],
    budgetAnswers:['Estou considerando {range}.','Minha faixa de pesquisa vai de {range}.','Quero ficar entre {range}.','Estou procurando opções na faixa de {range}.','Consigo pesquisar carros entre {range}.'],
    priorityAnswers:['Minha prioridade é {priority}.','O que mais valorizo é {priority}.','Estou de olho principalmente em {priority}.','Para mim, importa muito {priority}.','Quero dar atenção especial a {priority}.'],
    paymentAnswers:['Minha preferência é {payment}.','Eu gostaria de seguir com {payment}.','Podemos organizar a compra com {payment}.','Para meu orçamento, prefiro {payment}.','A melhor opção para mim é {payment}.'],
    closed:['Os valores ficaram distantes do meu orçamento. Obrigado pela atenção.','Vou continuar pesquisando. Agradeço a conversa.','Não consigo fechar nessas condições. Obrigado!','Prefiro encerrar por enquanto. Quem sabe numa próxima?','Essa negociação ficou difícil para mim. Até mais!'],
    carAnswers:['Obrigado por explicar. Vou considerar isso na decisão.','Entendi, essa informação ajuda bastante.','Certo, agora consigo avaliar melhor o carro.','Boa, era isso que eu queria entender.','Agradeço os detalhes. Vamos continuar?'],
    discount:[
      'Gostei bastante, mas quero um desconto por segurança. Fecharia por {price}?',
      'Está quase fechado. Você consegue chegar a {price} para eu ficar mais tranquilo?',
      'A proposta me agradou. Dá para ajustar para {price}?',
      'Quero levar o carro, só preciso de uma folga no orçamento. Que tal {price}?',
      'Estou inclinado a comprar. Se fizer {price}, podemos fechar?'
    ],
    accepted:['Assim funciona para mim. Vamos fechar!','Com essas condições, podemos seguir.','Gostei do acordo. Aceito a proposta.','Fechado! Vou ficar com o carro.','Pode preparar a venda, estou de acordo.'],
    declined:['Ainda não me convenceu. Podemos melhorar as condições?','Preciso de uma condição melhor para fechar.','Quero pensar com calma. Consegue ajustar a oferta?','Por esse valor ainda fico na dúvida.','Podemos conversar sobre um preço mais confortável?'],
    budget:['Essa condição não cabe no meu orçamento. Mantenho minha oferta anterior.','Meu orçamento não alcança esse valor. A oferta anterior continua.','Nesse preço fica difícil para mim. Prefiro manter o valor anterior.','Não consigo chegar aí. Ainda considero minha proposta inicial.','Esse valor passou do que posso pagar. Podemos ficar na oferta vigente?'],
    counter:['Consigo chegar a {price} nas condições da oferta vigente. Que tal?','Posso melhorar um pouco: {price}, mantendo as condições anteriores.','Meu limite nesta conversa fica em {price}. Podemos seguir assim?','Que tal {price} com a forma de pagamento que combinamos?','Se ajudar, posso oferecer {price} mantendo o restante do acordo.']
  };
  function line(o,kind,price){const list=lines[kind],i=(signature(o.id+o.name)+((o.rounds||0)*3))%list.length;return list[i].replace('{price}',money(price||0));}
  function enrich(o){
    const key=signature(o.id+o.name),p=buyerProfiles[key%buyerProfiles.length];
    if(!o.profile)return;
    o.profile.buyerLabel??=p.label;o.profile.knowledge??=p.knowledge;
    o.profile.behavior??=p.behavior;o.profile.carQuestion??=p.question;
    o.profile.characteristic=trait(o.profile).description;
    const details=priorities[o.profile.behavior];if(details){[o.profile.priority,o.profile.motive,o.profile.focus]=details;}
  }
  const intros = {
    cash:[
      'Gostei do {car}. Tenho {price} para fechar à vista. Podemos conversar?',
      'Esse {car} chamou minha atenção. Se acertarmos em {price}, consigo pagar no Pix.',
      'Estou procurando um {car} assim. Minha proposta inicial é {price}, à vista.',
      'Vi o anúncio do {car}. Posso oferecer {price} e resolver a compra hoje.',
      'O {car} parece uma boa escolha. Você considera {price} para pagamento à vista?'
    ],
    installment:[
      'Gostei do {car}, mas preciso parcelar. Proponho {price}, com 40% de entrada e seis parcelas.',
      'Dá para facilitar a compra do {car}? Pensei em {price}, uma entrada de 40% e seis boletos.',
      'Quero fechar o {car} sem apertar meu orçamento. Podemos começar com {price} em seis parcelas, além da entrada?',
      'Separei a entrada para o {car}. Aceita {price} no total, com o restante dividido em seis vezes?',
      'O {car} combina com o que procuro. Se parcelarmos em seis vezes após a entrada, ofereço {price}.'
    ],
    trade:[
      'Gostei do {car}. Aceita meu {tradeCar} na troca e a diferença no Pix? Minha proposta total é {price}.',
      'Quero trocar meu {tradeCar} pelo {car}. Podemos negociar os dois carros? Pensei em {price} no total.',
      'O {car} seria meu próximo carro. Tenho um {tradeCar} para dar como parte dos {price}.',
      'Podemos avaliar meu {tradeCar} na entrada do {car}? Completo os {price} com dinheiro.',
      'Se aceitar meu {tradeCar}, consigo chegar a {price} pelo {car}. O que acha?'
    ]
  };
  function signature(text) { return [...String(text)].reduce((n,c,i)=>n+c.charCodeAt(0)*(i+1),0); }
  function current(o) {
    return {price:o.price,type:o.type,entryPercent:o.entryPercent??40,installments:o.installments??6,
      payment:o.payment|| (o.type==='installment'?'Boleto':'Pix'),tradeValue:o.tradeValue||0,tradeId:o.tradeId,
      extras:{revision:!!o.extras?.revision,ipva:!!o.extras?.ipva}};
  }
  function ensure(s,cat) {
    if(typeof s.soundEnabled!=='boolean')s.soundEnabled=true;
    if(!Number.isFinite(s.soundVolume))s.soundVolume=.45;
    for(const o of s.offers) {
      if(o.negotiationVersion===1){enrich(o);continue;}
      const it=s.inventory.find(i=>i.uid===o.uid),c=cat.find(c=>c.id===it?.carId);if(!c)continue;
      const key=signature(o.id+o.name),person=personalities[key%personalities.length],fair=E.market(s,c,it);
      const financeBand=key%10<4?'Essencial':key%10<8?'Estável':'Confortável';
      if(financeBand==='Essencial'&&key%100<72)o.type='installment';else if(financeBand==='Confortável'&&key%100<78)o.type='cash';else if(financeBand==='Estável'&&key%100<52)o.type='installment';
      const maxPrice=E.round(Math.max(o.price,fair*(1.035+(key%9)/100)));
      const opening=intros[o.type][key%5].replaceAll('{car}',c.brand+' '+c.name).replaceAll('{price}',money(o.price)).replaceAll('{tradeCar}',tradeName(o.tradeId,cat));
      Object.assign(o,{negotiationVersion:1,entryPercent:40,installments:6,payment:o.type==='installment'?'Boleto':'Pix',extras:{revision:false,ipva:false},rounds:o.countered?1:0,asked:[],history:[{speaker:'client',text:opening}],initialPrice:o.price,initialTradeValue:o.tradeValue||0,preferredType:o.type,maxPrice,
        profile:{...person,city:['Campinas, SP','Curitiba, PR','Belo Horizonte, MG','Goiânia, GO','Porto Alegre, RS','Recife, PE'][key%6],financial:financeBand,budgetLow:E.round(maxPrice*.91),budgetHigh:E.round(maxPrice*1.04),maxEntry:financeBand==='Essencial'?30+key%3*5:financeBand==='Confortável'?60+key%3*5:45+key%4*5,maxInstallment:E.round(maxPrice*(financeBand==='Essencial'?.027:financeBand==='Estável'?.045:.07))}});
      enrich(o);
      if(o.profile.knowledge!=='Básico'&&key%3!==0)o.history[0].text+=' '+o.profile.carQuestion;
    }
  }
  function validate(o,t) {
    if(!t||!Number.isFinite(t.price)||t.price<1||t.price>100000000)return 'Escolha um preço válido.';
    if(!['cash','installment','trade'].includes(t.type))return 'Escolha uma forma de negociação.';
    if(!['Pix','Boleto'].includes(t.payment))return 'Escolha Pix ou boleto.';
    if(t.type==='installment'&&(!Number.isInteger(t.entryPercent)||t.entryPercent<20||t.entryPercent>80||![3,6,9,12].includes(t.installments)))return 'Use entrada de 20% a 80% e 3, 6, 9 ou 12 parcelas.';
    if(t.type==='trade'&&(!o.tradeId||!Number.isFinite(t.tradeValue)||t.tradeValue<o.initialTradeValue*.7-1||t.tradeValue>o.initialTradeValue*1.15+1||t.tradeValue>=t.price))return 'A avaliação da troca deve caber no valor total.';
    return null;
  }
  function review(s,cat,o,t) {
    const it=s.inventory.find(i=>i.uid===o.uid),c=cat.find(c=>c.id===it?.carId);
    if(!c)return {error:'Este carro não está mais no pátio.',chance:0};
    const error=validate(o,t);if(error)return {error,chance:0};
    const summary=E.saleTerms({...o,...t},c),reasons=[],p=o.profile;
    let ceiling=o.maxPrice,score=82;const trust=Math.min(4,new Set(o.asked.filter(x=>['budget','priority','payment','details'].includes(x))).size);score+=trust*2;ceiling+=Math.min(o.maxPrice*.025,trust*o.maxPrice*.006);if(trust)reasons.push('A conversa esclareceu as prioridades e aumentou a confiança.');if(o.trust){score+=Math.max(-9,Math.min(3,o.trust*3));if(o.trust>0)ceiling+=Math.min(o.maxPrice*.006,o.trust*o.maxPrice*.003);reasons.push(o.trust>0?'Transparência sobre os documentos ajudou.':'Informação incorreta sobre os documentos reduziu a confiança.');}
    const special=(p.behavior==='collector'&&['classic','sport'].includes(c.category))||(p.behavior==='enthusiast'&&c.category==='sport');
    const bonus=special?Math.max(0,Math.min(1,(it.condition-65)/30))*(p.behavior==='collector'?.14:.09):0;
    if(bonus>0){ceiling+=c.base*bonus;score+=bonus*100;reasons.push('O veículo combina com o interesse deste comprador, que aceita pagar um adicional pela conservação.');}
    const tuned=Number(it.tuningEnthusiasm)||0;if(tuned){if(special){ceiling+=(Number(it.tuningValue)||0)*.8;score+=Math.min(14,tuned*.45);reasons.push('As melhorias combinam com o perfil entusiasta e entram na avaliação do veículo.');}else if(p.behavior==='demanding'){score-=Math.min(18,tuned*.3);reasons.push('Este comprador cuidadoso prefere componentes originais e avalia as modificações com cautela.');}else{ceiling+=(Number(it.tuningValue)||0)*.2;score+=Math.min(5,tuned*.12);}}
    if(p.behavior==='research'){score-=Math.max(0,(t.price/E.market(s,c,it)-1)*100)*1.2;reasons.push('O pesquisador compara o preço com o mercado.');}
    if(p.behavior==='practical'&&it.documents&&it.condition>=80){score+=5;reasons.push('O carro está pronto para uso diário.');}
    if(p.behavior==='family'&&it.documents&&it.condition>=85){score+=5;reasons.push('A conservação e os documentos atendem à família.');}
    if(p.behavior==='family'&&t.extras?.revision){score+=5;reasons.push('A revisão ajuda a família a comprar com tranquilidade.');}
    if(p.behavior==='negotiator'&&(t.extras?.revision||t.extras?.ipva)){score+=5;reasons.push('O comprador valoriza benefícios na entrega.');}
    if(t.extras?.revision){ceiling+=c.base*(p.focus==='revision'?.027:.014);score+=p.focus==='revision'?10:4;reasons.push('Revisão incluída dá mais confiança.');}
    if(t.extras?.ipva){ceiling+=c.base*(p.focus==='ipva'?.032:.019);score+=p.focus==='ipva'?10:5;reasons.push('Próximo IPVA incluído facilita a decisão.');}
    const sellers=E.STAFF.filter(e=>s.staff.includes(e.id)&&e.category==='Vendedor');if(sellers.length){const level=e=>root.EmployeeSystem?.current(e,s).skills.negotiation??e.skills.negotiation;const best=sellers.reduce((a,b)=>level(a)>=level(b)?a:b),skill=level(best);score+=Math.round(skill*.12);reasons.push(best.name+' conduz a negociação com persuasão '+skill+'/100.');}
    score+=(s.reputation-65)*.12+(it.condition-85)*.2;
    const premium=(t.price/o.initialPrice-1)*100;score-=Math.max(0,premium-bonus*100)*(p.focus==='price'?3:2.1);
    if(premium<=0){score+=12;reasons.push('Preço igual ou menor que a oferta inicial.');}else reasons.push('O aumento de preço exige mais flexibilidade do cliente.');
    let blocked=t.price>ceiling*1.45;
    if(t.price>ceiling){score-=Math.min(70,(t.price/ceiling-1)*180+18);reasons.push('Preço acima do orçamento: a chance diminui. Parcelas e benefícios podem ajudar.');}
    if(p.behavior==='demanding'&&((it.problem&&!t.extras?.revision)||(!it.documents&&!t.extras?.ipva))){blocked=true;reasons.push('O cliente exige carro revisado e documentação regular. Inclua a preparação na entrega.');}
    if(t.type!==o.preferredType){score-=18;reasons.push('A condição difere da preferência inicial do cliente.');}
    if(t.type==='installment'){
      if(o.asked.includes('payment')&&summary.installment<=p.maxInstallment){score+=8;reasons.push('Vocês combinaram parcelas dentro do orçamento.');}
      if(p.behavior==='planner'&&summary.installment<=p.maxInstallment){score+=8;reasons.push('As parcelas cabem no orçamento do planejador.');}
      if(t.entryPercent>p.maxEntry){blocked=true;reasons.push('Entrada acima do que o cliente consegue dar.');}
      if(summary.installment>p.maxInstallment){score-=25;reasons.push('A parcela pesa no orçamento do cliente.');}
      if(p.focus==='installments'&&t.installments>=6&&t.entryPercent<=40){score+=14;reasons.push('Parcelamento combina com a prioridade deste cliente.');}
    }
    if(t.type==='trade'){score+=(t.tradeValue/o.initialTradeValue-1)*100;reasons.push('A avaliação do carro oferecido também influencia a troca.');}
    score-=o.rounds*6;
    const chance=blocked?0:E.clamp(Math.round(score),3,98);
    const discountPossible=!!trait(p).discount&&!o.discountAsked&&chance>=65&&o.rounds<3;
    return {...summary,margin:E.round(t.price-it.cost-summary.costs),chance,acceptChance:discountPossible?Math.round(chance*.45):chance,discountPossible,ceiling,reasons,error:null};
  }
  function addMessage(o,speaker,text) {o.history.push({speaker,text});o.history=o.history.slice(-24);}
  function tradeName(id,cat){const c=(cat||[...(root.CATALOG||[]),...(root.EXTRA_CATALOG||[]),...(root.EXPANSION_CATALOG||[])]).find(x=>x.id===id);return c?c.brand+" "+c.name:"carro da troca";}
  function termsText(t){let text=money(t.price);if(t.type==='installment')text+=`, ${t.entryPercent}% de entrada e ${t.installments} parcelas por ${t.payment.toLowerCase()}`;else if(t.type==='trade')text+=`, com ${money(t.tradeValue)} pelo ${tradeName(t.tradeId)} e a diferença no ${t.payment}`;else text+=` à vista no ${t.payment}`;if(t.extras?.revision)text+=', com revisão';if(t.extras?.ipva)text+=', com próximo IPVA incluso';return text;}
  function counter(s,cat,id,terms){
    const o=s.offers.find(o=>o.id===id);if(!o)return {error:'Proposta indisponível.'};
    if(o.closed||o.expires<s.day)return {error:'Esta negociação foi encerrada.'};
    if(o.rounds>=4)return {error:'Limite de quatro rodadas atingido. Você ainda pode aceitar a oferta vigente.'};
    const t={...terms,extras:{revision:!!terms.extras?.revision,ipva:!!terms.extras?.ipva}},r=review(s,cat,o,t);if(r.error)return {error:r.error};
    if(o.asked.includes('budget')&&t.price>o.profile.budgetHigh)(root.PatioReputation||null)?.apply(s,-.4,'Preço insistido acima da faixa declarada do cliente');
    addMessage(o,'seller','Minha negociação: '+termsText({...t,tradeId:o.tradeId})+'.');o.rounds++;
    const cautious=!!trait(o.profile).discount;
    if(cautious&&!o.discountAsked&&r.chance>=65&&o.rounds<4&&E.random(s)<.55){
      o.discountAsked=true;
      const target=E.round(Math.min(o.price,t.price)*(['first','beginner'].includes(o.profile.behavior)?.975:.985));
      o.price=target;o.lastResponse='counter';addMessage(o,'client',line(o,'discount',target));
      return {status:'counter',message:'O cliente gostou, mas pediu desconto. A oferta vigente foi atualizada.'};
    }
    const accepted=r.chance>0&&E.random(s)*100<r.chance;
    if(accepted){Object.assign(o,t);o.lastResponse='accepted';addMessage(o,'client',line(o,'accepted'));return {status:'accepted',message:'Negociação aceita! Revise o acordo e conclua a venda.'};}
    if(t.price>r.ceiling*1.28&&o.rounds>=3){o.closed=true;o.lastResponse='closed';(root.CustomerSystem||require('./customers.js')).refused(s,o);root.PatioReputation?.apply(s,-1,'Cliente desistiu após insistência no preço');addMessage(o,'client',line(o,'closed'));return {status:'closed',message:'O cliente encerrou a negociação.'};}
    const offer=current(o),target=E.round(Math.max(o.price,Math.min(r.ceiling*.98,(o.price+t.price)/2)));
    if(target>o.price+1){o.price=target;o.lastResponse='counter';addMessage(o,'client',line(o,'counter',target));return {status:'counter',message:'O cliente fez outra oferta. Você pode ajustar sua proposta.'};}
    o.lastResponse='declined';addMessage(o,'client',line(o,r.chance===0?'budget':'declined'));return {status:'declined',message:'O cliente manteve a oferta anterior. A conversa continua.'};
  }
  function ask(s,id,topic){const o=s.offers.find(o=>o.id===id);if(!o||o.closed||o.expires<s.day)return 'Negociação indisponível.';if(o.asked.includes(topic))return 'Você já conversou sobre esse assunto.';
    const q={budget:'Qual faixa de preço você está considerando?',priority:'O que mais importa para você nesta compra?',payment:'Como prefere organizar o pagamento?',car:'Quer saber algo sobre o carro?',details:'Vou apresentar as características do veículo.'};
    if(!q[topic])return 'Assunto inválido.';o.asked.push(topic);addMessage(o,'seller',q[topic]);
    const p=o.profile;let answer=topic==='budget'?`Estou olhando carros entre ${money(p.budgetLow)} e ${money(p.budgetHigh)}. É uma faixa de pesquisa, não uma garantia de que aceito o teto.`:topic==='priority'?`${p.motive} Minha prioridade é ${p.priority.toLowerCase()}.`:o.preferredType==='installment'?`Prefiro parcelar. Consigo dar até ${p.maxEntry}% de entrada e busco parcelas de até ${money(p.maxInstallment)}.`:o.preferredType==='trade'?`Quero usar meu ${tradeName(o.tradeId)} na troca. Para mim, a avaliação dele conta tanto quanto o preço do seu carro.`:'Prefiro pagar à vista. Posso usar Pix ou boleto, mas quero um bom preço.';
    if(topic==='car'){const choices=p.knowledge==='Básico'?lines.basicQuestions:lines.expertQuestions;answer=(p.knowledge==='Básico'?'Ainda conheço pouco desse modelo. ':'')+choices[signature(o.id+o.name)%choices.length];}
    if(topic==='budget')answer=lines.budgetAnswers[signature(o.id+o.name)%5].replace('{range}',money(p.budgetLow)+' e '+money(p.budgetHigh))+' Minha situação é '+(p.financial||'estável').toLowerCase()+', então '+(p.financial==='Essencial'?'preciso manter as parcelas pequenas.':p.financial==='Confortável'?'consigo pagar à vista se a proposta for boa.':'posso avaliar entrada e parcelas.');
    if(topic==='priority')answer=lines.priorityAnswers[signature(o.id+o.name)%5].replace('{priority}',p.priority.toLowerCase());
    if(topic==='payment'){const payment=o.preferredType==='installment'?`parcelamento com até ${p.maxEntry}% de entrada`:o.preferredType==='trade'?'troca com meu '+tradeName(o.tradeId):'pagamento à vista';answer=lines.paymentAnswers[signature(o.id+o.name)%5].replace('{payment}',payment);}
    if(topic==='details'){
      const it=s.inventory.find(i=>i.uid===o.uid),c=s._catalog?.find(c=>c.id===it?.carId);
      if(c)addMessage(o,'seller',`${c.brand} ${c.name}, ano ${c.year}, motor ${c.engine}, câmbio ${c.gear}. Conservação ${Math.round(it.condition)}/100 e ${Math.round(it.km||0)} km. Documentos ${it.documents?'em dia':'com pendências; posso regularizar incluindo IPVA na negociação'}. Diagnóstico: ${it.problem?'há reparos pendentes; posso incluir a revisão na entrega':'sem falha identificada'}. Valor de referência ${money(c.base)}.`);
      answer=line(o,'carAnswers');
    }
    addMessage(o,'client',answer);return null;
  }
  function answerDocuments(s,id,choice){const o=s.offers.find(o=>o.id===id),it=o&&s.inventory.find(i=>i.uid===o.uid);if(!o||!it||o.closed||o.expires<s.day)return 'Negociação indisponível.';if(o.documentAnswered)return 'A documentação já foi esclarecida.';if(!['truth','regularize','claim-clear'].includes(choice))return 'Escolha uma resposta válida.';o.documentAnswered=true;
    if(choice==='regularize'&&!it.documents){addMessage(o,'seller','O IPVA está pendente. Posso incluí-lo na negociação e entregar tudo regularizado.');addMessage(o,'client','Obrigado por esclarecer. Inclua a regularização nas condições antes de fechar.');o.trust=Math.min(5,(o.trust||0)+1);return null;}
    if(choice==='claim-clear'&&!it.documents){addMessage(o,'seller','A documentação está toda em dia.');addMessage(o,'client','Conferi os documentos e encontrei uma pendência. Vou repensar esta compra.');o.trust=Math.max(-5,(o.trust||0)-3);root.PatioReputation?.apply(s,-2,'Informação incorreta sobre documentos');if(o.profile.behavior==='demanding')o.closed=true;return null;}
    addMessage(o,'seller',it.documents?'Sim, a documentação desta unidade está em dia.':'Há uma pendência de IPVA nesta unidade. Posso regularizá-la.');addMessage(o,'client',it.documents?'Ótimo, isso facilita a decisão.':'Agradeço a transparência. Vou considerar o custo da regularização.');o.trust=Math.min(5,(o.trust||0)+1);return null;
  }
  function validOffer(o){
    if(!o||typeof o!=='object')return false;
    if(o.negotiationVersion===undefined)return true;
    if(o.negotiationVersion!==1||!o.profile||!Number.isFinite(o.initialPrice)||o.initialPrice<=0||!Number.isFinite(o.maxPrice)||o.maxPrice<=0||!Number.isInteger(o.rounds)||o.rounds<0||o.rounds>4)return false;
    if(!['cash','trade','installment'].includes(o.preferredType)||!Array.isArray(o.asked)||!o.asked.every(x=>['budget','priority','payment','car','details'].includes(x)))return false;
    if(!Array.isArray(o.history)||o.history.length>24||!o.history.every(m=>['client','seller'].includes(m.speaker)&&typeof m.text==='string'&&m.text.length<3000))return false;
    if(!['label','priority','motive','tip','focus','city'].every(k=>typeof o.profile[k]==='string'&&o.profile[k].length<500))return false;
    if(!['budgetLow','budgetHigh','maxEntry','maxInstallment'].every(k=>Number.isFinite(o.profile[k])&&o.profile[k]>0))return false;
    if(o.documentAnswered!==undefined&&typeof o.documentAnswered!=='boolean')return false;
    if(o.trust!==undefined&&(!Number.isFinite(o.trust)||o.trust< -5||o.trust>5))return false;
    return !validate(o,current(o));
  }
  root.Negotiation={ensure,current,review,counter,ask,answerDocuments,termsText,validOffer};
  if(typeof module!=='undefined')module.exports=root.Negotiation;
})(typeof window!=='undefined'?window:globalThis);
