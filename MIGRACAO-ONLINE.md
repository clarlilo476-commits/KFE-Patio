# Migração para carreira exclusivamente online

Decisão: cada jogador entra com uma conta antes de iniciar. A nova carreira começa
com R$ 500.000 em um único caixa. Os dados antigos foram usados para testes e não
serão importados. O mesmo login Google pode criar uma carreira nova após o reset.

## Estado atual auditado

- `app.js` abre um save de `localStorage` e altera `state.cash` no navegador.
- `online.js` lê a carreira da tabela `patio_careers`, mas pode restaurar a cópia
  local e criar outra carreira se não houver linha no banco.
- `community.js` envia o JSON inteiro da carreira por `patio_save`; o banco não
  valida o resultado de cada compra, venda ou dia avançado.
- Leilões e trocas usam `patio_online_wallets` e `patio_online_cars`, que são
  separados da carreira. O banco valida lances, ofertas, saldo e propriedade.
- O perfil sem conta (`profile.js`) pode entrar no ranking.

## Contrato da nova versão

1. Exigir sessão autenticada para abrir o jogo. Sem rede, mostrar estado de
   conexão e permitir tentar novamente; não criar uma carreira local.
2. Criar uma carreira nova no banco uma única vez por usuário, com caixa de
   R$ 500.000, os três carros iniciais e perfil/concessionária vinculados à conta.
3. Toda operação que muda dinheiro, carros, dívidas, recebíveis ou dia é enviada
   como ação ao servidor. O cliente recebe o estado confirmado antes de mostrar
   a operação como concluída. Um identificador único torna a repetição segura.
4. A operação bloqueia a carreira do jogador, confere revisão e pré-condições,
   executa a transição e grava o estado e o resultado em uma transação. As regras
   de preço e sorteio relevantes precisam existir no servidor; o cliente não
   envia um novo saldo para ser aceito.
5. Leilões e trocas debitam o mesmo caixa. Arremates e trocas adicionam carros
   ao mesmo inventário. Não há bônus separado da carteira antiga.
6. Ranking deriva do estado confirmado pelo servidor e inclui somente contas.
   Remover escrita anônima de perfil e indicadores.
7. Encerrar os caminhos de `localStorage` para carreira e perfil. Preferências
   de interface podem permanecer no navegador, sem valor econômico.

## Sequência de publicação segura

1. Implementar e testar o backend novo em tabelas e funções de versão nova,
   sem mudar as RPCs usadas pelo site publicado.
2. Testar duas contas reais em navegador: cadastro/login, compras, vendas,
   negociação, dias, funcionários, oficina, importação, leilões, trocas,
   reconexão, dois dispositivos e repetição de pedidos.
3. Fazer backup verificável; limpar apenas dados de jogo de teste, preservando
   identidades de autenticação para que o mesmo Google continue funcionando.
4. Publicar a interface online e ativar as RPCs novas na mesma janela.
5. Conferir que todo usuário vê uma única carreira com R$ 500.000 iniciais,
   sem carteira paralela e sem perfil local.

Não executar o reset antes de concluir os passos 1 e 2. O site público atual
continua na versão anterior enquanto esta migração está em desenvolvimento.
