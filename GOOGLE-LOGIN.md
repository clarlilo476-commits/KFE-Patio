# Acesso com Google

O jogo usa o Google para identificar o jogador e o Supabase para manter a sessão e salvar a carreira. Não é necessário enviar códigos por e-mail.

## Ativação pelo proprietário

1. No Google Cloud Console, configure a tela de consentimento do Google Auth Platform. Para acesso público, confira o status de publicação e os requisitos de verificação do Google. Em modo de teste, adicione os usuários de teste.
2. Crie um cliente OAuth do tipo **Aplicativo da Web**. Em URIs de redirecionamento autorizados, use `https://xasqrbcgkfxrpqrjmkvw.supabase.co/auth/v1/callback`.
3. No Supabase, abra **Authentication → Sign In / Providers → Google**. Ative Google e informe o ID e o segredo do cliente. Guarde o segredo somente no painel do Supabase.
4. Em **Authentication → URL Configuration**, confira se a Site URL é `https://clarlilo476-commits.github.io/KFE-Patio/`. Se necessário, inclua esse endereço em Redirect URLs.
5. Abra o jogo publicado e selecione **Continuar com Google**. Após a autorização, confira a conta e o salvamento na nuvem.

O acesso precisa de HTTPS (ou localhost para desenvolvimento). Abrir o HTML diretamente não permite o retorno OAuth. Nunca coloque o segredo do cliente no repositório.

Referência: https://supabase.com/docs/guides/auth/social-login/auth-google
