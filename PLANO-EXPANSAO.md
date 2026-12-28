# Expansão do Pátio

Documento de avaliação. As mecânicas abaixo ainda não foram implementadas. O usuário pediu avaliação com grill-me antes de aplicar.

## Base conferida

116 veículos atuais, distribuídos entre 61 populares, 27 clássicos e 28 esportivos. Há 22 marcas e 116 registros de foto. Carroceria e tração ainda não são campos estruturados. Os IDs atuais devem permanecer estáveis para preservar carreiras.

O teste real de salvamento foi concluído. A concessionária foi renomeada para KFE Motors, avançou ao dia 2 e voltou após sair e entrar pelo Google com R$ 499.895, três veículos e cinco propostas. O novo salvamento automático foi publicado, com fila de dois segundos, repetição após falha, cópia local pendente e sincronização antes do logout.

## Solicitações do usuário

- Adicionar 75 veículos novos, sendo 25 populares, 25 clássicos e 25 esportivos. Total mínimo após a expansão de 191 veículos.
- Manter as três lojas e acrescentar Importados e Montadoras.
- Montadoras terá 10 marcas e pelo menos 15 modelos por marca. Distribuição solicitada de sete populares, três clássicos e cinco esportivos por marca. Pode reutilizar modelos do catálogo e acrescentar exclusivos.
- Navegação entre marcas e listas de veículos com rolagem e botões. O pedido menciona navegação horizontal e vertical, a disposição final precisa ser acordada.
- Importados terá uma lista única com pesquisa e filtros. Menor falta de estoque, preço maior, menor risco de problemas e maior presença de versões estrangeiras.
- Renovação do estoque dos fornecedores a cada 30 minutos reais.
- Importação por frete expresso em três dias do jogo ou transporte marítimo em cinco a sete dias.
- Cliente pode pedir um veículo fora do pátio. Jogador pode assumir a busca com prazo de dez dias do jogo, além de oferecer alternativa.
- Alternativas precisam respeitar finalidade e preferências. Acrescentar perfil exigente, com requisitos específicos e orçamento firme.
- Filtros por carroceria e tração, incluindo hatch, sedã, perua, conversível, picape, SUV, dianteira, traseira e integral. Normalizar o pedido de 2x2 para 4x2 quando essa for a intenção.
- Conversas prontas sobre orçamento, pagamento, preferências, documentos e manutenção. Respostas devem refletir a unidade real e serviços efetivamente combinados.
- Conversar aumenta confiança de maneira limitada, influencia a negociação e revela necessidades. Orçamento ultrapassado reduz a aceitação. Parcelamento e contrapropostas do comprador continuam disponíveis.
- Trocar o rótulo Contraproposta por Negociação. Avaliar Mercado de veículos como nome da área de compras.
- Maior frequência de IPVA e revisão em dia nos esportivos, importados e redes das marcas. Menor frequência nos populares e clássicos. Mostrar e verificar por unidade.
- Defeitos mais frequentes conforme conservação e idade, especialmente clássicos abaixo de 70. Pesquisar problemas documentados por versão, motorização e ano. Separar fatos conhecidos de probabilidades fictícias do jogo.
- Toda adição precisa de foto correspondente ao modelo e ano. Procurar segunda foto do interior ou outro ângulo, cores diferentes aceitas. Registrar procedência, direitos de reutilização e identidade da versão.
- Google e Pinterest podem ajudar a localizar fontes. Nenhuma imagem será tratada como licenciada apenas por aparecer nesses resultados.

## Decisões a confirmar na entrevista

1. Uso dos mesmos modelos entre lojas, marcas e importados, com exemplares e condições independentes. Quotas por marca e interpretação de modelos de entrada em marcas premium.
2. Estoque por jogador ou compartilhado. Relação dos 30 minutos reais com dias avançados manualmente, prazos de encomenda e jogo offline.
3. Compromisso de encomenda, sinal, preço máximo, critérios, cancelamento e consequência de atraso.
4. Requisitos obrigatórios e preferências negociáveis de cada cliente.
5. Conversas curtas com informação útil e bônus limitado, sem repetir falas para aumentar confiança indefinidamente.
6. Certificação de importados e redes das marcas, risco de defeitos e custos incluídos.
7. Parcelamento e financiamento para entrega imediata. Se houver consórcio, contemplação e espera como mecânica própria.

## Ideias complementares em avaliação

- Cartão persistente do pedido do cliente com requisitos e prazo, botão para pesquisar fornecedores já filtrados.
- Comparação entre pedido e candidato com critérios atendidos e incompatibilidades.
- Reserva temporária de exemplar durante negociação, sem duplicação de compras.
- Preço final visível com frete, revisão, regularização e margem estimada.
- Rastreamento simples de importações e reserva de espaço no pátio.
- Contador de renovação de estoque que não altera o veículo no meio de uma compra.
- Preferências aprendidas conservadas no histórico do cliente.

## Skills consultadas

grill-me e sua dependência grilling, frontend-design e web-design-guidelines instaladas em .agents/skills. A entrevista deve confirmar o entendimento antes da implementação. A revisão visual deve preservar o tema claro/escuro e a paleta do jogo, incluir teclado, foco visível, rolagem acessível e carregamento eficiente das fotos.
