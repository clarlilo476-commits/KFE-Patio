# Pátio

Simulador de concessionária em português. HTML, CSS e JavaScript, com fotos locais. A carreira offline pode ser aberta em `index.html`.

## Publicar no GitHub Pages

1. Extraia o ZIP e envie **o conteúdo da pasta** ao repositório. `index.html` deve ficar na raiz, junto dos arquivos JS, CSS e da pasta `assets`. GitHub Desktop facilita enviar as fotos.
2. No GitHub, abra **Settings → Pages**. Em **Build and deployment**, selecione **Deploy from a branch**, a branch principal e a pasta **/(root)**.
3. Salve e aguarde o endereço exibido pelo GitHub Pages.

Nenhuma publicação foi feita automaticamente. O jogo local funciona sem Supabase.

## Configurar Supabase

1. Crie um projeto no Supabase e habilite autenticação por e-mail em **Authentication**.
2. No **SQL Editor**, execute `supabase-schema.sql`, `ranking-update.sql` e `profile-update.sql`, nessa ordem. As consultas preservam as carreiras existentes.
3. Em **Authentication → URL Configuration**, configure o endereço do jogo como Site URL e redirecionamento permitido.
4. Edite `supabase-config.js` com a URL do projeto e a chave **publishable** ou **anon**. Chaves secretas e service_role nunca devem ser colocadas no navegador ou no GitHub.
5. O jogo aceita a confirmação pelo botão do e-mail padrão do Supabase. Configure a **Site URL** com o endereço publicado do jogo. Para enviar números, configure SMTP próprio, um hook de envio ou um plano que permita editar os modelos. Em **Confirm sign up** e **Reset password**, use `email-otp-template.html`, preservando `{{ .Token }}`.
6. Abra **Minha conta**. Informe o e-mail, confirme pelo botão recebido ou digite o código e crie sua senha. A carreira de conta começa com R$ 500 mil e fica separada da carreira local.
7. O jogo salva alterações na nuvem após 15 segundos de inatividade. Você também pode usar **Salvar na nuvem**. Em caso de conflito, entre novamente para carregar a revisão mais recente.

## Estado da integração

- Contas e salvamento usam Supabase Auth e funções do banco. Cada jogador só pode consultar sua própria carreira.
- O ranking mostra até 50 perfis ou contas, por patrimônio. Em **Meu perfil**, escolha um nome público para participar sem e-mail. O perfil fica neste navegador e pode ser vinculado à conta para evitar duplicação. A tela consulta o banco a cada 30 minutos.
- A conta online começa com R$ 500 mil e libera a área de leilões. A carreira local permanece separada da carreira da conta.
- O patrimônio ainda é calculado no navegador e pode ser adulterado. Para uma competição resistente a fraudes, implemente validação da economia no servidor. Ative a proteção CAPTCHA no Supabase Auth para reduzir cadastros automatizados. Contas suspeitas podem ser bloqueadas pela tabela administrativa `patio_ranking_exclusions`.
- A estrutura de lotes e histórico de lances está preparada no SQL. O jogo permite consultar lotes publicados; lances reais ainda exigem saldo e transações validados no servidor. A tela de demonstração local continua separada.
- Para produção, implemente a economia autoritativa, reserva e devolução de saldo, validação de lances e liquidação pelo relógio do servidor. O banco bloqueia escrita direta de lotes e lances por jogadores.

## Publicar um lote de teste

No SQL Editor, o proprietário pode inserir um lote de consulta usando um ID existente em `catalog.js` ou `catalog-extra.js`.

```sql
insert into public.patio_auction_lots
  (car_id, opening_bid, bid_increment, ends_at, status)
values (45, 60000, 500, now() + interval '2 days', 'open');
```

Abra **Leilões → Consultar lotes**. O exemplo publica apenas a consulta do lote. A execução de lances está bloqueada nesta versão.

## Arquivos e testes

- `assets/` contém fotos, créditos e ícones. As licenças e fontes ficam em `assets/credits.json`.
- `engine.js`, `negotiation.js` e `sales-ui.js` controlam o jogo e as negociações.
- `online.js`, `account-auth.js`, `community.js`, `supabase-config.js`, `supabase-schema.sql` e `ranking-update.sql` concentram a integração online.
- A economia, os compradores e os diagnósticos são fictícios. O valor de mercado do jogo varia sobre a referência FIPE disponível ou estimativa identificada.
- Fotos podem representar outra versão ou ano, com avisos na ficha.

Para testar com Node.js, execute `node --test tests/*.test.cjs`.
