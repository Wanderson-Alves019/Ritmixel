# Ritmixel Rádio — nova página `radio.html`

Página nova de rádios públicas, educativas e universitárias, no visual das
prévias aprovadas: fundo escuro roxo/navy do site, gradiente laranjado no
hero e no player, cards escuros, abas por categoria, banner institucional e
os rádios pixel art coloridos como logo de cada emissora. A aba lateral
fechável é a mesma das outras páginas (abre pelo menu, fecha por ×, backdrop,
Escape ou link, em qualquer largura).

## Como funciona

- **Catálogo:** Câmara e Senado vêm fixos no código; o restante é completado
  pela API aberta radio-browser, aceitando apenas domínios institucionais da
  lista branca (EBC, Rádio Justiça/STF, USP, UFMG, UnB, UFSCar, Cultura e
  Inconfidência). Rádios comerciais ficam de fora. Nomes vindos da API entram
  na página como texto (sem HTML) e só URLs `https` são usadas.
- **Player:** toca o stream oficial da emissora (HLS via hls.js quando o
  stream é `.m3u8`, áudio direto nos demais; Safari usa o HLS nativo).
  Tem anterior/próxima, volume com %, estados de conectando/ao vivo/erro,
  reconexão automática (até 2 tentativas) e Media Session (controles do
  sistema) quando o navegador suporta.
- **Abas:** Todas, Legislativo, Rede Pública e Universitárias; a aba
  Favoritas só aparece para quem está logado.
- **Favoritos só logado:** visitante não vê coração nem aba Favoritas
  (se deslogar com Favoritas ativa, a lista volta para Todas sem apagar
  os favoritos guardados). **Link Oficial** em cada emissora, **timer** de desligamento
  (15/30/60 minutos ou desativar) e **aviso legal** no rodapé.
- **Responsivo:** celular com lista em 1 coluna e mini player fixo embaixo;
  telas intermediárias com lista em 2 colunas (a partir de ~900px) e player
  fixo; desktop a partir de 1280px com lista em 2 colunas e painel
  "tocando agora" fixo à direita.

## O que é salvo (visitante × logado)

- **Visitante:** última emissora, recentes (até 10), volume, aba preferida
  e timer preferido ficam no `localStorage` deste aparelho. Favoritar é só
  para quem está logado; favoritos antigos guardados no aparelho não são
  apagados e entram na mescla ao logar.
- **Logado com Google:** as mesmas preferências sincronizam com a conta em
  `users/{ritmixelId}/radio/preferences`, documento privado fora do perfil
  público. Ao logar, os favoritos do aparelho e os da conta são unidos e os
  recentes são mesclados; nada se perde. A página mostra se você está como
  visitante ou conectado, com botão de entrar/sair.
- **Não é salvo:** localização nem histórico minuto a minuto. Estatísticas de
  escuta da rádio ficam para uma etapa futura.
- Se o Firebase falhar, a página continua funcionando só com o salvamento
  local.

## Arquivos

Alterados:

- `index.html`, `player.html`, `vip.html` — só o link "Rádio" na aba lateral.
- `firestore.rules` — regra nova apenas para
  `users/{ritmixelId}/radio/preferences` (só o dono lê/escreve, com whitelist
  de campos e limites). Nenhuma regra existente foi alterada.
- `tests/run-checks.mjs` — verificações das preferências de rádio.

Novos:

- `radio.html`, `css/radio.css`, `js/radio.js`, `js/radio-data.js`
- `assets/radio/*.svg` — rádios pixel art convertidos para SVG vetorial em
  texto (grade 64×64, retângulos por cor), só as 10 cores usadas. O mesmo
  `radio-laranja.svg` serve de logo, hero e arte do player, em qualquer
  tamanho sem perder nitidez.
- `ALTERACOES-RADIO.md` — este arquivo.

O modo DJ/Sala DJ não foi tocado: `js/firebase.js` e `js/app.js` estão
idênticos à versão anterior e nenhuma regra de `djRooms` foi criada ou
alterada. O service worker só guarda a página offline como fallback (não
lista arquivos), então não precisou mudar.

## O que você precisa fazer

1. Esta versão foi publicada no GitHub (branch `main`) reconciliada com o
   que já estava lá: o `index.html` manteve o visualizador `padrao.gif` que
   estava no repositório (só ganhou o link "Rádio") e o `firestore.rules`
   manteve todas as regras que já estavam no GitHub, ganhando apenas a regra
   nova do caminho `radio/preferences`. Aguardar o GitHub Pages atualizar.
2. **Antes de publicar as regras novas no Firebase**, testar
   `firestore.rules` no emulador do Firestore (a regra nova é só a do caminho
   `radio/preferences`; o restante do arquivo não mudou). Publicar o arquivo
   no GitHub não publica as regras no Firebase — são coisas separadas.
3. Testar no navegador real: abrir `radio.html` no celular e em tela grande,
   tocar algumas emissoras (os streams são dos servidores oficiais e podem
   variar), favoritar, usar o timer e entrar com Google para conferir a
   sincronização entre aparelhos.
4. Conferir se o catálogo carregou completo: se a API radio-browser estiver
   fora do ar, a página mostra só Câmara e Senado até ela voltar.

## Ajustes de 30/12/2026 (noite)

- Favoritar virou recurso de conta: sem login não há coração nos cards nem
  aba Favoritas, e nada pisca antes de o login ser confirmado.
- Cards das emissoras mais bonitos no celular: logo maior com brilho da cor
  da emissora, nome/subtítulo mais legíveis, ações embaixo do card com
  alvos de toque de 44px e estado "tocando" destacado.
- Player com cor mais fraca: gradiente pastel pêssego/rosa com texto
  escuro legível, no mini player do celular e no painel do desktop.

## Correção a partir do print no celular (30/12/2026)

- Cards não saem mais da tela no mobile: a grade da lista passou a usar
  `minmax(0, 1fr)` (antes a coluna assumia a largura mínima do conteúdo —
  nome/subtítulo sem quebra — e o card vazava pela direita), com
  `min-width: 0`/`max-width: 100%` no card, no conteúdo e nos textos, que
  agora quebram ou truncam dentro do card.
- Player mais escuro: fundo ameixa/navy profundo com toque laranja contido,
  texto branco e botão principal laranja queimado, no mini player e no
  painel do desktop. Substitui o pastel anterior.
- Mini player do celular reorganizado em linhas (arte + nome em cima,
  controles + volume embaixo) para o nome da emissora não ficar espremido.
- Se o celular ainda mostrar a cor antiga, recarregue a página sem cache
  (o GitHub Pages e o navegador podem segurar o CSS anterior por um tempo).

## Correção a partir do print no celular (30/12/2026, player e cards)

- Player mobile arrumado: controles e volume dividiam a mesma linha numa
  grade estreita — os botões encolhiam (play oval/esticado), o ícone de
  volume invadia o play e o slider cobria o botão "próxima". Agora cada
  parte tem sua linha (arte + nome, controles centrados e circulares de
  verdade, volume embaixo com slider flexível), sem sobreposição.
- Cards sem cor de fundo atrás do logo: saiu o tile colorido com gradiente,
  brilho e sombra colorida em todas as larguras; o rádio pixel art aparece
  direto sobre o fundo escuro do card. O estado "tocando" continua
  destacado com borda/brilho laranja contido e AO VIVO.
- Card mobile mais compacto, sem a área vazia grande embaixo das ações.
- Se o celular ainda mostrar o visual anterior, recarregue sem cache.

## Logos em alta qualidade (30/12/2026)

- Os 10 rádios pixel art de `assets/radio/` foram trocados por versões
  vetoriais em alta qualidade (cores chapadas, sem ruído nem sobra branca,
  recorte quadrado), com os mesmos nomes de arquivo — nenhuma referência
  em `radio.html`/`js/radio.js` mudou.
- Se o celular ainda mostrar os logos antigos, recarregue sem cache.

## Volume laranja e uma cor para cada emissora (30/12/2026)

- Volume em tom de laranja: trilha com preenchimento em gradiente
  (laranja queimado → laranja vivo → âmbar) que acompanha o valor de
  verdade via `--volume-percent`, botão laranja com borda clara e brilho,
  ícone e percentual em laranja claro. Vale no mini player e no painel
  de tela grande (é o mesmo slider).
- Cada emissora com uma cor de rádio diferente: a cor é atribuída uma
  vez, na ordem do catálogo completo, percorrendo 13 cores sem repetir
  em vizinhas — trocar de aba, filtrar ou favoritar não muda a cor, e o
  player/Media Session usam a cor da emissora atual. Entraram três cores
  novas em alta qualidade (`radio-marrom.svg`, `radio-branco.svg`,
  `radio-cinza.svg`); o preto ficou fora porque some sobre o fundo
  escuro. Com 15 emissoras, as duas últimas repetem as duas primeiras
  cores, longe das vizinhas.
- Se o celular ainda mostrar o visual anterior, recarregue sem cache.

## Rádio no "Ouvindo agora" do perfil (30/12/2026)

- Antes, a rádio **não** aparecia no perfil: só o player de música
  publicava o "Ouvindo agora". Agora, logado e com uma emissora tocando
  de verdade, a página de rádio publica a emissora (arte colorida, nome e
  subtítulo, `kind: 'radio'`) no mesmo campo do perfil. Trocar de
  emissora atualiza; parar, erro definitivo, deslogar ou sair da página
  limpa — sem "ouvindo agora" fantasma. O player de música não apaga a
  rádio publicada (e vice-versa: tocar música substitui).
- Na lista de amigos e no perfil público, quando a pessoa está ouvindo
  rádio o botão vira **"＋ Rádio"** e leva para `radio.html`; música
  continua "＋ Fila" / "＋ Adicionar na fila".
- Nova **aba flutuante "Perfil"** na página de rádio (acima do mini
  player no celular): abre um painel com avatar, nome, ID RIT e a seção
  "Ouvindo agora" em tempo real. Visitante vê o convite para entrar com
  Google.
- `firestore.rules` (versão do GitHub) ganhou `currentListening` na
  whitelist de atualização do próprio perfil, com validação fechada
  (kind `video`/`playlist`/`radio`, textos limitados, `updatedAt` do
  servidor) — sem isso a gravação seria negada. **Testar no emulador e
  publicar as regras no Firebase**: subir o arquivo no GitHub não publica
  regra nenhuma no Firebase.

## Gêneros musicais favoritos ampliados (31/12/2026)

- A lista de gêneros do perfil saiu de 9 para **42 gêneros** (mais a
  opção vazia "Ainda não informado"), agrupados no seletor em Brasil,
  Pop e urbano, Rock e alternativo, Eletrônica e dança e Clássicos e
  outros. Os valores antigos foram mantidos exatamente como estavam,
  para perfis já salvos não quebrarem.
- Fonte única: `js/favorite-genres.js` alimenta o `<select>` do perfil,
  a validação do cliente (`js/firebase.js`) e a lista `allowedGenre` das
  regras do Firestore — as três listas são idênticas (há verificação
  automática disso em `tests/run-checks.mjs`).
- O botão **"Salvar preferência"** agora fica desativado quando o gênero
  selecionado é igual ao já salvo (ao abrir o perfil e depois de salvar);
  ele ativa ao mudar para outro gênero e desativa de novo se voltar ao
  valor salvo. Durante o salvamento e para visitante/perfil não
  carregado, continua desativado.
- **Testar `firestore.rules` no emulador e publicar as regras no
  Firebase** para os gêneros novos gravarem em produção: subir o arquivo
  no GitHub não publica regra nenhuma no Firebase.
