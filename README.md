# Ritmixel

Site musical responsivo com paleta roxa e azul-escuro. Reproduz links compatíveis pela YouTube IFrame Player API; a fila fica no `localStorage` do navegador. Os GIFs e a mascote em `assets/` vieram do arquivo fornecido.

## Execução

Com Python 3 instalado, na raiz do projeto:

```bash
python3 -m http.server 3000 --bind 0.0.0.0
```

O site não exige build nem instalação de dependências. Os módulos Firebase e a YouTube IFrame Player API são carregados dos CDNs oficiais em `gstatic.com` e `youtube.com`.

## Google/Firebase

`js/firebase.js` usa o projeto Firebase `cavaleiro-1812e`, a coleção `users` com o `ritmixelId` como chave e a coleção auxiliar `authUserIndex` para associar a sessão autenticada ao perfil. O e-mail fica restrito à sessão local; o documento de perfil público tem nome, avatar, ID, estatísticas, preferências, relações de amizade e os IDs de insígnias. A API key web é configuração pública de cliente.

`firestore.rules` contém as regras locais. Elas **não foram aplicadas ao Firebase remoto**; mudanças nas regras ainda dependem de publicação administrativa. A criação inicial do perfil admite apenas a insígnia `ouvinte`, enquanto insígnias `artista` e `staff` devem ser concedidas administrativamente. Faixas/fila não são gravadas no Firestore.

## Fila e acessibilidade

Visitantes podem manter até três vídeos/playlists; uma quarta inclusão é recusada com explicação e ação de login Google. Usuários autenticados não têm esse limite. Filas já salvas, inclusive com mais de três itens, permanecem intactas até o usuário as editar. A interface mantém controles com foco visível, anúncios acessíveis, alvos táteis maiores e área segura para navegação fixa em celulares.

## YouTube

São aceitos links `youtube.com/watch`, `youtu.be`, `/shorts/`, `/embed/`, `/live/` e URLs de playlist com `list=`. A reprodução é feita no IFrame incorporado; certos vídeos podem bloquear incorporação por decisão do proprietário/das configurações do YouTube. O GIF de BoyWithUke é escolhido com base no nome do artista ou título devolvido pelos metadados do player e também quando o nome aparece no texto do link; para outros artistas, usa-se o GIF padrão.


## Páginas e manutenção visual

`index.html` é a página de início; ela adapta a saudação para visitantes e para usuários conectados. `player.html` contém o player, fila, perfil e notificações.

`assets/music-art.json` centraliza `queueArtwork` (arte exibida quando a fila está vazia) e `defaultArtwork` (GIF padrão do visualizador), além dos visuais por artista. Para alterar esses caminhos, atualize o JSON.

## Insígnias

As definições de insígnias ficam em `assets/badges.json`; os PNGs correspondentes ficam em `assets/badges/`. Os perfis armazenam uma lista de IDs `badgeIds`, que a interface cruza com o catálogo. Perfis novos recebem `ouvinte`; para conceder `artista` ou `staff`, um administrador precisa alterar `badgeIds` no Firestore. O cliente não oferece edição dessas insígnias privilegiadas. As regras locais em `firestore.rules` precisam ser publicadas para que a criação de perfis passe a incluir o novo campo.
