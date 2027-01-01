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

Cada perfil pode ter até nove playlists Ritmixel criadas pelo usuário (até 50 vídeos cada) e uma playlist fixa `Favoritos` (até 150 vídeos ou playlists do YouTube). Playlists Ritmixel podem ser públicas ou privadas; as públicas aparecem no perfil pesquisado e podem ser reproduzidas ou salvas como referência no perfil de outra pessoa. Os Favoritos são privados por padrão. A reprodução de uma playlist Ritmixel substitui a fila local. Playlists públicas salvas apontam para a original; se o proprietário a tornar privada ou apagá-la, ela deixa de ser carregada. O botão Favoritar salva o link atual em Favoritos.

`firestore.rules` precisa ser publicado no console Firebase para que criação, edição, remoção e leitura das playlists funcionem. O cliente valida o tipo de link e limites dos itens antes de gravar; revise as regras e considere validação adicional no servidor se clientes não confiáveis puderem escrever dados diretamente.

## Termos e privacidade

`termos.html` e `privacidade.html` contêm os documentos do Ritmixel, ligados abaixo dos Termos do YouTube nos rodapés. `js/account-ui.js` exige aceite explícito antes do fluxo de login Google para contas que ainda não aceitaram as versões vigentes, mostra a transição acessível de entrar/sair e grava as versões/data do aceite no perfil após autenticação. O aceite local é guardado no navegador para não repetir a confirmação em cada visita; a gravação no perfil exige as regras Firestore atualizadas.

Antes de publicar, o responsável pelo Ritmixel deve preencher na Política de Privacidade seu nome ou razão social e um e-mail de contato para solicitações LGPD. Os textos são uma base operacional do produto, não substituem revisão jurídica. Ao atualizar os documentos, atualize também `TERMS_VERSION` e `PRIVACY_VERSION` em `js/account-ui.js` para solicitar novo aceite.

## Fila e acessibilidade

Visitantes podem manter até três vídeos/playlists; uma quarta inclusão é recusada com explicação e ação de login Google. Usuários autenticados não têm esse limite. Filas já salvas, inclusive com mais de três itens, permanecem intactas até o usuário as editar. A interface mantém controles com foco visível, anúncios acessíveis, alvos táteis maiores e área segura para navegação fixa em celulares.

## YouTube

São aceitos links `youtube.com/watch`, `youtu.be`, `/shorts/`, `/embed/`, `/live/` e URLs de playlist com `list=`. A reprodução é feita no IFrame incorporado; certos vídeos podem bloquear incorporação por decisão do proprietário/das configurações do YouTube. O GIF de BoyWithUke é escolhido com base no nome do artista ou título devolvido pelos metadados do player e também quando o nome aparece no texto do link; para outros artistas, usa-se o GIF padrão.

Ao tocar uma playlist do YouTube, o player IFrame fornece a posição e a quantidade de faixas mostradas como “Faixa X de Y”. A disponibilidade desses dados depende da playlist e da API do YouTube.


## Páginas e manutenção visual

`index.html` é a página de início; ela adapta a saudação para visitantes e para usuários conectados. `player.html` contém o player, fila, perfil e notificações.

`assets/data/music-art.json` centraliza `queueArtwork` (arte exibida quando a fila está vazia) e `defaultArtwork` (GIF padrão do visualizador), além dos visuais por artista. Para alterar esses caminhos, atualize o JSON.

## Insígnias

As definições de insígnias ficam em `assets/data/badges.json`; os PNGs correspondentes ficam em `assets/badges/`. Os perfis armazenam uma lista de IDs `badgeIds`, que a interface cruza com o catálogo. Perfis novos recebem `ouvinte`; para conceder `artista` ou `staff`, um administrador precisa alterar `badgeIds` no Firestore. O cliente não oferece edição dessas insígnias privilegiadas. As regras locais em `firestore.rules` precisam ser publicadas para que a criação de perfis passe a incluir o novo campo.

## Versão de cache dos módulos

Scripts, CSS, imports entre módulos e JSONs locais carregam o mesmo marcador `?v=AAAAMMDD-N` na URL, para o navegador nunca misturar arquivo novo com antigo em cache. A cada publicação que mexer em JS/CSS/JSON local, suba a versão antes de publicar:

```bash
node tools/bump-version.mjs 20270102-1
node tests/run-checks.mjs
```

Detalhes em `ALTERACOES-CACHE.md`.
