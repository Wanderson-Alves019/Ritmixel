# VIP completo

Definição única: badge `vip` em `badgeIds` do perfil (`users/{RIT-ID}`).
O cliente nunca concede nem remove a badge — concessão/remoção é manual no
console do Firebase (Firestore → `users/{seu RIT-ID}` → `badgeIds`: adicionar
ou tirar `'vip'`, mantendo as outras badges). Depois, recarregar a página.

## Benefícios

- **Maguinhos especiais (8):** Galáxia, Holográfico, Neon, Rei azul, Rei
  druida, Rei natalino, Rei pirata e Rei sombrio, em seção própria do seletor
  de avatar. Não-VIP vê as artes com cadeado e tocar leva à `vip.html`. Se a
  badge sair, o avatar especial volta ao padrão (roxo) na exibição para todos
  e a correção é gravada no perfil ao carregar.
- **Nome (máx. 20):** campo no Meu perfil, visível mas bloqueado para
  não-VIP (escolha documentada), com contador. Reflete em perfil público,
  amigos, Sala DJ e Ouvindo agora.
- **Selo VIP:** coroa dourada desenhada ao lado do nome (perfil próprio e
  público, amigos, sugestões, participantes da Sala DJ, perfil da rádio).
- **Reações exclusivas na Sala DJ:** coroa, fogo, estrela e diamante, além
  das 4 comuns. Só VIP vota nelas; contagens incluem todas.
- **Letra sincronizada:** botão "Letra" no player, visível só para VIP. Fonte LRCLIB (sem chave), linha atual destacada rolando,
  toque na linha busca o trecho. Sem letra: "Letra não encontrada para esta
  música." Cache na sessão, timeout de 8s, nunca trava a reprodução.
- **Modo festa:** só telas ≥1024px (no celular o botão nem aparece); tela
  cheia com capa grande, título/artista, visualizador animado, fila a seguir
  e relógio. Esc/botão sai.
- **Sala DJ 25:** DJ VIP recebe 25 participantes (normal: 20), decidido pelo
  badge do anfitrião ao criar/entrar. Se o host perder o VIP com a sala
  aberta, ninguém é expulso; novas entradas respeitam 20.
- **Estatísticas da sala:** painel para qualquer participante VIP (decisão
  documentada): atuais/pico, total e reação mais usada, música mais reagida,
  sugestões recebidas/aceitas/ignoradas e tempo de sala. Salas antigas sem os
  campos não quebram.
- **Destaque nas sugestões:** em "Talvez você conheça", VIP primeiro, com
  selo e destaque dourado discreto.
- **Rádio:** timers extras 5/10/45/90/120 e personalizado de 1–240 min.
  Não-VIP mantém 15/30/60/desligado; perder o VIP com timer VIP salvo volta
  para uma opção comum.
- **vip.html:** todas as vantagens agrupadas (Perfil, Player, Sala DJ,
  Social, Rádio), maguinhos em exibição, prévia do perfil e CTA honesto
  (ativação manual, sem pagamento por enquanto).

## Regras e dados

- `badgeIds` continua fora da whitelist de update: cliente não altera.
- Avatar especial só grava com badge `vip` no documento; `displayName` só
  muda com badge `vip` e até 20 caracteres (nome inicial do Google pode ser
  maior; o teto vale para a troca VIP). Timer de rádio fora das opções comuns
  só com badge `vip` no perfil do dono.
- `djRooms` segue fora das regras versionadas (decisão anterior): reações e
  contadores de estatísticas são validados/sanitizados no cliente; não foi
  inventado bloco de regras da Sala DJ.
- Publicar `firestore.rules` no Firebase (após testar no emulador) continua
  necessário para nome/avatar/timer VIP gravarem em produção.

## Testes

`node tests/run-checks.mjs`: 47 verificações, incluindo isVip, avatar
especial sem badge voltando ao padrão, nome de 20, reações exclusivas só VIP,
limite 25/20, parse LRC e linha atual, timer VIP e sugestões VIP primeiro.
Funções de sincronização da Sala DJ idênticas por diff. Sem conta VIP real
neste ambiente: conferir concedendo a badge ao próprio perfil e depois
removendo (avatar volta ao padrão e bloqueios retornam).


## Correção da letra e retrospectiva VIP

- **Letra ao trocar de faixa:** cada busca é amarrada ao `videoId` e a um
  token de requisição; resposta atrasada de outra faixa é descartada, a
  troca limpa a letra anterior e mostra "Buscando letra…". O candidato do
  LRCLIB só entra se título, artista e duração (quando informada) baterem
  com a faixa; se o `/api/get` não casar, tenta `/api/search` uma vez com o
  mesmo casamento rigoroso. Sem casamento: "Letra não encontrada para esta
  música" — nunca letra de outra música. Cache por vídeo.
- **Retrospectiva em alta qualidade (VIP):** páginas extras Artista do ano,
  Evolução mês a mês e Seus recordes, só quando há dados reais para elas.
  Não-VIP mantém as páginas atuais e vê cartão bloqueado levando à
  `vip.html`. Exportação VIP: PNG 2160×3840 renderizado em 2x e GIF
  720×1280; comum continua PNG 1080×1920 e GIF 540×960.

## Coroa desenhada e Modo festa ao lado da Letra

- Nenhum texto VIP usa o emoji padrão de coroa: onde há ícone, é a coroa
  dourada desenhada do selo de perfil (SVG); onde é só texto, fica "VIP"
  limpo (ex.: "Salvar PNG em alta qualidade VIP", timers "5 min VIP").
- Em telas grandes (≥1024px), o botão Modo festa fica ao lado do botão
  Letra, na mesma fileira das ações da faixa; no celular ele continua
  sem aparecer.

## Retrospectiva em MP4 para todo mundo

- Botão **Baixar MP4** ao lado de PNG/GIF, para todo mundo: vídeo vertical
  gerado no navegador (canvas + MediaRecorder) com capa, páginas — incluindo
  a de rádio laranja e as extras VIP de quem é VIP — e encerramento, ~2,8s
  por estágio com a mesma transição suave da prévia. Sem áudio.
- Resolução comum 1080×1920; VIP em 2160×3840 quando o aparelho aguenta,
  senão cai para 1080×1920 avisando na interface.
- Formato honesto: MP4 primeiro; navegador que só gera WebM baixa WebM com
  nome/extensão certos e aviso. Sem suporte a vídeo, mensagem clara e
  PNG/GIF continuam funcionando. Progresso no botão e cancelamento durante
  a geração.

## Letra e Modo festa só para VIP (01/01/2027)

- Os botões **Letra** e **Modo festa** não aparecem para visitante nem
  para logado sem badge VIP: nascem ocultos no HTML e só surgem quando o
  perfil confirma o VIP, sem espaço vazio na fileira e sem selo/cadeado.
  A descoberta dos benefícios fica na página `vip.html`.
- VIP continua vendo Letra sempre e Modo festa só em telas ≥1024px, na
  mesma ordem (Letra → Modo festa) e visual.
- Ganhar VIP logado mostra os botões sem recarregar; perder o VIP esconde
  os botões e fecha painel de letra/Modo festa abertos.

## Cor do site para VIP (01/01/2027)

- Novo benefício: **Cor do site** no Meu perfil, com 8 cores — Roxo
  (padrão atual), Azul, Verde, Laranja, Vermelho, Rosa, Ciano e Dourado.
  Não-VIP vê a opção bloqueada, com selo desenhado e caminho para a
  `vip.html`, no mesmo padrão do nome e do maguinho especial.
- Tema por variáveis CSS (`--theme` e família): botões principais, barra
  de progresso/volume, destaques, bordas, item ativo da barra lateral e
  foco acompanham a cor. Fundo escuro, textos, capas e cores semânticas
  (erro, sucesso, reações, dourado VIP) não mudam. O roxo padrão é
  idêntico ao visual de antes.
- Vale no player, no início, na página VIP e nas páginas legais. A
  **rádio não muda**: mantém a cor padrão dela (laranja), mesmo com tema
  escolhido — `body.radio-page` reseta as variáveis e o boot do tema nem
  entra na `radio.html`.
- A escolha salva no perfil (`themeColor`, lista fechada) e vale em
  qualquer aparelho. Cache local amarrado ao UID aplica a cor antes da
  primeira pintura, sem vazar o tema para visitante ou outra conta.
- Perder o VIP volta ao roxo na hora (a escolha guardada não aplica);
  voltar a ser VIP reaplica. Ganhar VIP logado libera o seletor sem
  recarregar, seguindo o perfil em tempo real.
- Regras: `themeColor` só muda com badge `vip` e valor da lista fechada
  (versão curta do GitHub reconciliada e cópia expandida local coerente,
  sem inventar `djRooms`). **Pendente:** publicar as regras no Firebase
  para a gravação da cor valer em produção.

## Página VIP mais bonita, sem emojis padrão (01/01/2027)

- Todos os emojis padrão da `vip.html` saíram: cartões de benefício,
  títulos de grupo, vitrine de reações, hero e detalhes usam ícones SVG
  desenhados no estilo do site (chapéu de maguinho, lápis, paleta,
  microfone, globo de festa, troféu, fones, chama, estrela, diamante,
  pessoas, gráfico, rádio, relógio, chave), nas cores do tema com o
  dourado VIP como acento. Setas e brilhos decorativos também viraram SVG.
- Visual refinado: coroa dourada desenhada em destaque no hero, fundo com
  brilhos do tema, cabeçalho de benefícios com kicker e subtítulo, grupos
  com ícone em chip e linha dourada, cartões com ícone em círculo, faixa
  dourada/tema no topo e elevação suave no hover, vitrine de maguinhos
  com hover, reações em pílulas com ícone colorido e entrada suave
  respeitando `prefers-reduced-motion`.
- Conteúdo igual: todos os benefícios, explicação de perder o VIP e CTA
  honesto de ativação manual, sem promessa de pagamento. A cor do tema
  VIP continua valendo na página.

## Novos reis e opções VIP só para VIP (01/01/2027)

- Três novos maguinhos especiais: **Rei vermelho**, **Rei solar** e
  **Rei dos mares** (11 no total), tratados do fundo branco para
  transparência limpa, otimizados em WebP dentro de SVG de texto como os
  demais. Entram no seletor do perfil e na vitrine da `vip.html`;
  perder o VIP volta ao avatar padrão roxo, inclusive com um dos novos.
- Lógica geral: opção VIP não aparece para quem não tem a badge, sem
  cadeado nem espaço vazio — seção de maguinhos especiais, mudar nome,
  cor do site, letra e modo festa, botões de reações exclusivas e
  estatísticas da Sala DJ, timers VIP e personalizado da rádio (só
  15/30/60/desativar para os demais) e o cartão de páginas extras/HQ da
  retrospectiva (removido; exportação comum continua, HQ só muda o
  rótulo para VIP).
- Continua visível para todos: a página `vip.html`, o item VIP na barra
  lateral, o selo no perfil dos outros, maguinhos especiais como avatar
  de quem usa, reações VIP já votadas no resumo da fila e nas barras, e
  perfil VIP em destaque nas sugestões.
- Segue o perfil em tempo real no player e na rádio: ganhar VIP mostra
  as opções sem recarregar; perder esconde e fecha o que estiver aberto.
- Regras: lista de avatares especiais ganhou os três novos IDs (versão
  curta do GitHub reconciliada e cópia expandida local coerente, sem
  inventar `djRooms`). **Pendente:** publicar as regras no Firebase
  para salvar um dos novos reis valer em produção.

## Retrospectiva: animação da arte e mais frames (01/01/2027)

- No modo PNG, dois botões novos salvam só a animação da arte inicial
  (**Salvar animação da abertura**) e da arte final (**Salvar animação
  do encerramento**), em ciclo de 2 s na mesma resolução do PNG
  (1080×1920; VIP 2160×3840 em alta qualidade). A abertura ganhou
  animação própria (anéis girando, logo pulsando, equalizador), que
  também roda na prévia, no GIF e no MP4; o PNG estático não muda.
- Formato: WebP animado a 20 fps (40 quadros), montado no navegador a
  partir dos quadros do canvas sem biblioteca nova — arquivo bem menor
  que APNG/GIF em resolução cheia e aberto na galeria/navegador. Onde o
  canvas não codifica WebP (Safari), sai APNG (PNG animado) a 12 fps
  (24 quadros) para o arquivo não explodir; o botão diz o formato real.
  WhatsApp e Instagram podem achatar os dois para imagem parada; para
  rede social, o MP4 continua sendo o caminho. Progresso, cancelamento
  e bloqueio mútuo com PNG/GIF/MP4 no mesmo padrão das outras exportações.
- GIF: 12,5 → **20 fps** (quadro de 80 → 50 ms; 21 → 34 quadros por
  estágio, mesma duração de ~1,7 s por estágio). Página parada
  reaproveita o quadro indexado para não pesar a geração no celular.
- MP4/WebM: 30 → **60 fps** em aparelho que aguenta (bitrate comum
  3 → 4,5 Mbps e VIP 8 → 12 Mbps para o movimento não borrar, arquivo
  ~50% maior); aparelho fraco cai para 30 fps, e VIP sem fôlego para
  2160×3840 continua caindo para 1080×1920 avisando.

## MP4 com mais qualidade, frames e transição suave (01/01/2027)

- Frames por medida real, não por promessa: antes de gravar, o site
  mede a cadência de quadros desenhando na resolução do vídeo
  (transição + arte animada) e escolhe o degrau sustentável —
  **120/90/60/30 fps**. Tela de 60 Hz entrega 60 fps de verdade;
  tela de 90/120 Hz entrega 90/120 se o desenho acompanhar; aparelho
  fraco cai para 60/30 sem perder o download. Se a cadência desabar
  durante a gravação, aborta cedo e tenta o degrau abaixo,
  recomeçando do zero para o vídeo nunca sair acelerado ou picotado.
  Os quadros são enviados manualmente (`requestFrame`) quando o
  navegador oferece, e o status final mostra os fps medidos dos
  quadros gerados, a resolução e o tamanho real do arquivo.
- Qualidade: bitrate comum 4,5 → **8 Mbps** em 60 fps (9 em 90,
  10 em 120) e VIP 12 → **20 Mbps** em 60 fps (22 em 90, 24 em 120),
  com H.264 High Profile (níveis 5.2/5.1/4.2) quando o navegador
  oferece. Durante a geração, o status mostra o tamanho estimado;
  arquivo típico fica maior que o de antes, então compartilhar pode
  demorar mais e redes sociais podem recomprimir.
- Transição entre estágios: 400 → **650 ms**, com easing quintic
  (smootherstep), crossfade com o estágio que sai opaco por baixo
  (sem o mergulho escuro de dois fades) e leve escala/deslize
  combinados. A parada encurtou de 2400 para 2200 ms para a duração
  total ficar praticamente igual (~2,85 s por estágio).
- GIF, PNG e animação da abertura/encerramento ficam como estavam;
  conteúdo, dados e páginas extras iguais. VIP sem fôlego para
  2160×3840 continua caindo para 1080×1920 avisando.

## Botão VIP para salvar MP4 em 120 fps (01/01/2027)

- Novo botão **Salvar MP4 em 120 fps VIP** na retrospectiva, visível só
  para quem tem a badge (quem não é VIP não vê a opção, como nas demais
  opções VIP). O botão MP4 comum continua para todo mundo, com a
  sondagem de cadência escolhendo 120/90/60/30 fps conforme o aparelho.
- Ao tocar, o botão VIP força a primeira tentativa em **120 fps em
  2160×3840** no bitrate do degrau 120 (24 Mbps), sem a sondagem nem o
  palpite de memória rebaixarem antes. Os quadros são desenhados e
  enviados por relógio próprio (`setTimeout` alinhado aos prazos de
  120 fps + `requestFrame` quando o navegador oferece), então a
  tentativa não depende só do refresh da tela: tela de 60 Hz também
  tenta de verdade, se o desenho e o codificador acompanharem.
- Entrega honesta: se a cadência medida desabar durante a gravação, se
  a aba ficar oculta ou se o vídeo terminar abaixo da cadência de
  120 fps, a tentativa é descartada e a geração cai degrau a degrau
  (**120 → 90/60/30 fps**, depois resolução 1080×1920), avisando na
  interface qual fps/resolução realmente saíram, com tamanho final.
  O nome do arquivo só ganha `-120fps` quando o degrau de 120 foi
  realmente entregue; na queda, nome padrão e aviso explícito.
- Limite técnico: quem manda no arquivo é o codificador do navegador
  (MediaRecorder). Se ele descartar quadros internamente sem avisar, o
  fps do arquivo pode ficar um pouco abaixo da cadência desenhada e
  medida; o site mostra os fps medidos dos quadros gerados, sem
  prometer o que não consegue enxergar. Progresso, cancelamento e
  bloqueio mútuo com PNG/GIF/animação/MP4 comum no padrão existente.

## Trava de compatibilidade do botão 120 fps (01/01/2027)

- Ao testar o botão novo, o celular do Wanderson **crashou** durante a
  geração forçada em 120 fps em 2160×3840. Em vez de remover o botão,
  ele passou a só aparecer em aparelho que suporte de verdade; quem
  não suporta nem vê a opção, como nas demais opções VIP.
- Detecção conservadora antes de mostrar, combinando sinais: tela
  sustentando perto de **120 Hz** (medida por `requestAnimationFrame`,
  mínimo 110 Hz), pelo menos **6 núcleos**, memória declarada de
  **4 GB ou mais** quando o navegador informa (sem esse sinal, a
  sondagem precisa de margem extra), codificador **H.264/MP4** e uma
  sondagem curta (~0,6 s) de desenho e codificação reais em
  **720×1280** sustentando a cadência de 120 fps. Na dúvida — aba
  oculta, medida curta, erro na sondagem — o botão fica oculto:
  falso negativo é melhor que crash.
- A sondagem roda uma vez, com a retrospectiva aberta, e o resultado
  fica guardado no aparelho (`localStorage`, com impressão digital de
  aparelho/tela/codificador, válido por 30 dias); a taxa da tela é
  medida de novo a cada sessão. Enquanto sonda, botão oculto;
  liberou, aparece sem recarregar.
- Mesmo liberado, a cadeia de queda e o aviso de fps real continuam.
  Se a geração cair de degrau/resolução ou falhar, o botão some pelo
  resto da sessão naquele aparelho. A `vip.html` anuncia o botão como
  "em aparelhos compatíveis", sem prometer para todo VIP.
