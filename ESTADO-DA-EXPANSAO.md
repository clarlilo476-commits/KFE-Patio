# Expansão 5.2.0

A carreira online, o ranking e as transações de leilões e trocas foram migrados para o projeto Supabase `xasqrbcgkfxrpqrjmkvw`. Esta versão exige conta e não usa save local.

## Implementado nesta cópia

- 75 veículos novos, sendo 25 populares, 25 clássicos e 25 esportivos. As 75 fotos principais são arquivos locais e há sete segundas vistas; créditos em `assets/credits.json`.
- Mercado com cinco fornecedores, busca, filtros, lotes renovados a cada 30 minutos, importações e encomendas de clientes com prazo de dez dias.
- Reputação, avaliações, campanhas, funcionários com contratação e metas, oficina, quatro grupos de tuning, encomenda de peças, finanças e animação central dos dias.
- Ranking online de patrimônio, lucro e reputação; perfil público da concessionária com dados básicos e carros anunciados.
- Leilões com horários reais e lances processados no Supabase. Os eventos usam somente modelos raros reais.
- Anúncios e propostas entre jogadores com pagamento à vista em moeda do jogo e carro opcional na troca. O caixa e o pátio são os mesmos da carreira; o servidor conclui a transferência em uma transação. Chat livre usa moderação e há canal de denúncias.

## Verificação executada

- `node tools/build-expansion.cjs --require-local`: 75/75 fotos principais locais.
- `node --test tests/*.test.cjs tests/*.test.mjs`: 72 testes aprovados.
- `node --check` em 34 arquivos JavaScript: sintaxe válida.
- Chrome headless: mercado, oficina, equipe, finanças, trocas, leilões e ranking renderizam sem exceções JavaScript; imagens das telas testadas carregam; contratação, construção da oficina, compra local e animação do avanço do dia foram exercitadas. O teste móvel não detectou rolagem horizontal no mercado.
- As migrações foram aceitas pelo Supabase. Um teste SQL com dois usuários temporários verificou venda, troca com carro, lances concorrentes, devolução do lance superado, arremate e anúncio vencido dentro de uma transação desfeita com `ROLLBACK`. O banco permaneceu sem contas ou lances de teste.
- Login e salvamento foram testados no Chrome; a carreira persistiu após recarregar a página. Uma troca à vista entre duas contas temporárias transferiu saldo e carro corretamente. Os leilões passaram em teste SQL transacional, mas ainda precisam de teste ponta a ponta com um lote aberto.

## Bloqueios para publicação

- A moderação automática do chat não garante interceptação de 100% das mensagens proibidas. O aviso de privacidade permanece em revisão.
- Os eventos de leilão usam somente modelos raros reais, conforme decisão do responsável.
- Revisar o equilíbrio e a distribuição de carros por montadora após o lançamento.
- Os 25 clássicos recém-incluídos agora têm preços-base variados para equilíbrio do jogo e são identificados como estimativas fictícias. Ainda falta obter referências de mercado verificáveis por versão; a Fipe não pode ser presumida para modelos antigos e importados sem consulta oficial individual.
- A política já identifica Davi Costa Ferreira e o e-mail de suporte. A classificação 16+ com chat livre ainda exige avaliação das medidas para menores, prazos de retenção e revisão jurídica. O aviso continua identificado como rascunho.
