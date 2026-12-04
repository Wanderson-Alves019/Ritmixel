# Alterações do Ritmixel

**Data:** 4 de dezembro de 2026  
**Escopo:** código-fonte e configuração local do projeto.

## Incluído neste pacote

- Retirada da lógica de moedas da aplicação. Os perfis criados pelo cliente Firebase usam os campos `uid`, `email`, `displayName`, `photoURL`, `createdAt` e `updatedAt`, sem gravar nem utilizar `coins`.
- Adicionado `firestore.rules` local com allowlist para criação de perfis sem moedas, leitura do próprio perfil e sem atualização/exclusão pelo cliente.
- Visitantes podem adicionar até três vídeos/playlists à fila. Ao tentar adicionar o quarto, recebem uma explicação e uma ação para login Google. Usuários autenticados não têm o limite.
- Filas já existentes com mais de três itens não são truncadas nem alteradas automaticamente.
- Melhorias de acessibilidade e celular: regiões de anúncio acessíveis, foco visível, controles táteis maiores, layouts responsivos e respeito à área segura do aparelho.
- Mantidos a paleta roxa/azul-escuro, a YouTube IFrame Player API e a escolha do GIF do BoyWithUke ou do GIF padrão.

## Estado do Firebase remoto

**A limpeza remota ainda não foi executada.** Os documentos já existentes em `users` ainda podem conter o campo `coins`. As regras em `firestore.rules` também **não foram publicadas** no projeto `cavaleiro-1812e`. A Firebase Console redirecionou para o login Google e a autenticação administrativa não foi concluída; portanto, nenhuma alteração remota foi feita. O acesso administrativo é necessário para remover somente `coins` de todos os documentos, preservar os demais campos e publicar as regras após validar seus efeitos.

O site **não foi publicado**.

## Validação local

- Sintaxe dos módulos JavaScript verificada com `node --check`.
- Testadas as condições do limite (três para visitantes, ilimitado para autenticados) e exemplos de links do YouTube.
- Manifesto de rotas JSON validado.
- `git diff --check` sem erros.

## Arquivos principais

`index.html`, `css/styles.css`, `js/app.js`, `js/firebase.js`, `js/queue-policy.js`, `js/youtube-player.js`, `firestore.rules`, `manus-routes.json`, `assets/`, `README.md` e `TODO.md`.

Para executar localmente, consulte o `README.md` incluído.
