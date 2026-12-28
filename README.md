# Pátio

Simulador de concessionária em HTML, CSS e JavaScript. A carreira exige uma conta online no Supabase, configurado em `supabase-config.js`.

## Publicar no GitHub Pages

Extraia o ZIP e envie **todos os arquivos e a pasta `assets`** para a raiz do repositório. O GitHub Pages encontra `index.html` na raiz e também serve CSS, JavaScript, imagens e outros arquivos estáticos. Em **Settings → Pages**, escolha a branch principal e `/(root)`.

O pacote inclui somente a URL e a chave pública do Supabase. Nunca coloque chaves `service_role` ou `sb_secret_` no navegador ou no GitHub.

## Como funciona o online

- Cada carreira nova começa com R$ 500 mil e três carros. As ações são confirmadas e salvas automaticamente no Supabase, sem save local da carreira.
- Leilões e trocas usam o mesmo caixa e os mesmos carros da carreira. O servidor controla saldo, lances e transferências.
- Lances reservam dinheiro. Quando outro jogador supera o lance, o valor anterior é devolvido. O vencedor recebe o carro no próprio pátio.
- Trocas entre jogadores usam pagamento à vista em moeda fictícia, com carro opcional na troca.
- O ranking inclui somente carreiras online iniciadas e usa indicadores calculados após ações confirmadas pelo servidor.
- O chat e as denúncias usam filtros no navegador e no banco. O aviso de privacidade está em revisão antes da publicação desta expansão.

## Dados dos veículos

O catálogo usa fotos locais com fonte e licença em `assets/credits.json`. Os 75 carros desta expansão têm foto principal local; sete têm segunda vista. A ficha indica quando há uma referência Fipe verificada. Outros valores são estimativas fictícias do jogo; isso inclui clássicos antigos sem cotação verificada.

## Verificação

```text
node tools/build-expansion.cjs --require-local
node --test tests/*.test.cjs
```

O teste de telas usa um Chrome headless local com CDP na porta 9333 e o script `node tools/smoke-browser.cjs`. O teste SQL `tools/test-online-economy.sql` roda dentro de uma transação com `ROLLBACK`; não cria contas nem lances permanentes.

As migrações SQL e o código da Edge Function estão incluídos para manutenção do servidor.
