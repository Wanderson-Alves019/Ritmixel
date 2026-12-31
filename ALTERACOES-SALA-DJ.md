# Sala DJ — limite, ouvindo dos participantes e reações

A sincronização da sala (fila, play/pause, posição, entrada/saída,
encerramento pelo DJ) **não foi alterada**. A presença mora dentro do
registro de cada participante (`participants.{id}.listening`) e as
reações são por item da fila (`queueReactions.{queueId}.{id}`), nos
padrões de escrita que a sala já usava. Nenhuma regra do Firestore foi
mexida.

## Limite de 20 participantes

- A sala aceita no máximo 20 pessoas, contando o DJ.
- A entrada usa transação: duas pessoas disputando a vaga 20 ao mesmo
  tempo não furam o limite. Sala cheia responde
  "A sala está cheia (20/20 participantes)."
- Quem já está na sala reconecta/reentra sem contar duas vezes e sem
  perder a reação ou a presença já publicadas.
- O título da lista mostra a lotação: "Participantes · 3/20".

## O que cada ouvinte está ouvindo

- Cada cartão em Participantes mostra a música do player daquela pessoa
  (tocando ou pausado, com artista), publicada pelo próprio participante
  quando a faixa ou o estado muda. É só exibição — não sincroniza nada.
- Quem não publicou nada (versão antiga do app) aparece com a faixa atual
  da sala ("♪ Na sala: …") ou "Nada tocando agora".
- Modo invisível ligado: aparece "🙈 Ouvindo agora oculto" em vez do
  título, e o título nem é gravado na sala.
- Ao sair da sala, o registro some junto com a presença, como antes.

## Reações por música da fila

- Quatro rostinhos em SVG no estilo dos ícones da barra lateral:
  alegre (verde), triste (azul), neutro (roxo) e com raiva (vermelho).
- Cada link da fila compartilhada guarda as próprias reações, pela
  identidade do item (`queueId`): uma reação por pessoa em cada música,
  tocar em outra troca o voto, tocar de novo na mesma retira. O mesmo
  vídeo adicionado de novo como outro item começa sem reações.
- A seção "Reações à música atual" mostra as reações do link que está
  tocando; voltar para uma música que continua na fila restaura as
  porcentagens dela (não zeram mais só por trocar de faixa).
- Cada linha da Fila compartilhada mostra um resumo compacto das
  reações daquele link (rostinho + porcentagem + votos) quando há votos.
- Tirar um item da fila apaga os dados de reações dele na mesma escrita
  que atualiza a fila; limpar a fila apaga todas. Reações dos itens que
  continuam não são tocadas.
- Sair da sala retira as reações da pessoa nos itens da fila.
- Migração: a reação antiga (`participants.{id}.reaction`, da versão
  anterior) continua contando no item dela até a pessoa reagir de novo;
  se o item já saiu da fila, o próprio dono apaga o dado órfão.
- Porcentagem e contagem aparecem no botão, nas barras e no resumo da
  fila, atualizando em tempo real; sem votos, tudo em 0%.
- A linha do participante pausado não usa mais emoji de pause:
  só "Pausado: título — artista".

## Arquivos

- `js/dj-room-policy.js`: limite, reações por item da fila (conta das
  porcentagens, poda ao remover item, migração) — lógica pura testada.
- `js/firebase.js`: entrada com transação e limite; presença no próprio
  participante; reação por item; poda das reações na escrita da fila;
  sanitização na assinatura.
- `js/app.js`, `player.html`, `css/styles.css`: lotação, música de cada
  participante (sem emoji de pause), botões/barras de reação e resumo
  de reações em cada linha da fila compartilhada.
- `tests/run-checks.mjs`: verificações do limite (com reconexão), das
  reações por música (voltar restaura, soma 100, migração) e da poda
  (remover item apaga só as dele; limpar a fila apaga todas).

## Ouvinte na música seguinte (2026-12-31)

- Causa: presença e reações seguiam o `currentIndex` da sala. Quando o
  player do ouvinte avançava para a próxima música antes de o índice da
  sala acompanhar, o cartão e a reação caíam na música anterior.
- Agora presença e reação seguem a faixa carregada no player da pessoa,
  identificada pelo `queueId` do item compartilhado (com casamento por
  `videoId` + posição quando falta o `queueId`). A presença publicada
  leva `queueId` e `videoId`; no modo invisível, nenhum dos dois vaza.
- O título da seção mostra a música que recebe a reação
  ("Reações a artista — título"). Música fora da fila compartilhada
  desabilita os botões com explicação, sem votar no item da sala.
- O voto captura o item no clique: trocar de faixa enquanto salva não
  muda o destino do voto, e a seção passa a mostrar a música nova.
- Cartão de participante sem presença publicada não inventa mais a
  música atual da sala; presença antiga sem `queueId` exibe pelo título.
- Sincronização da sala intacta: `applyDjRoomSnapshot`,
  `syncDjQueueIfHost`, `syncDjPlaybackFromPlayer`,
  `alignPlayerToDjRoom` e `updateDjRoom` não foram alteradas.

## Títulos das faixas resolvem para todos (2026-12-31)

- Causa: o título/canal vem do oEmbed oficial do YouTube. Uma falha
  (rede, timeout, vídeo restrito) nunca era tentada de novo, então o
  item ficava em "Buscando título…/Buscando canal…" para sempre. O host
  sincronizava a fila antes de os metadados chegarem e a sala não
  recebia a atualização; o ouvinte também não buscava por conta própria.
- Agora cada vídeo sem título/canal entra numa fila de enriquecimento:
  até 4 tentativas por sessão com espera de 2s/5s/12s, no máximo 4
  buscas ao mesmo tempo e sem duplicar a busca do mesmo vídeo. Vale
  para a fila local e para a fila recebida da sala (host e ouvinte).
- O host escreve os metadados resolvidos de volta na fila compartilhada
  (`updateDjQueueMetadata`, transação que só completa campos vazios),
  sem sobrescrever título que outra pessoa já resolveu e sem tocar em
  ordem, índice, reações ou sugestões.
- Fonte reserva: quando a faixa toca, título/canal do próprio player
  completam o item e, sendo host, propagam para a sala.
- Se mesmo assim não resolver (vídeo privado/restrito), o placeholder
  vira "Título indisponível"/"YouTube" depois das tentativas, mantendo
  capa e duração. Placeholder nunca é gravado na fila salva nem no
  Firestore.
- Sincronização da sala intacta: `applyDjRoomSnapshot`,
  `syncDjQueueIfHost`, `syncDjPlaybackFromPlayer`,
  `alignPlayerToDjRoom` e `updateDjRoom` byte a byte idênticas; o
  enriquecimento entra pelo `renderQueue`, que o snapshot já chamava.

## Sala DJ bonita e acessível no celular

- Causa do estouro no celular: o modal é item de grade do fundo e crescia
  pela largura mínima do conteúdo (título de reações sem quebra e linhas
  flex), passando da tela e cortando botões de reação, barras, ajuda e
  sugestões; os botões de copiar/sincronizar/sair ficavam como blocos
  grandes com rótulo pequeno demais.
- Modal limitado à largura da tela com `min-width: 0` e sem rolagem
  horizontal; código da sala em grade com botão "Copiar código" rotulado,
  "Sincronizar com o DJ" e "Sair da sala" em largura total, 48px de altura
  e fonte legível, com foco visível.
- Reações em grade 2x2 no celular (rosto, nome e porcentagem, alvo de
  76px), barras com nome/barra/% dentro da largura, título truncando com
  reticências e título completo no `title`, ajuda quebrando em linhas.
- Sugestões com campo e botão empilhados em largura total (fonte de 16px
  no campo, sem zoom automático), ações + Fila/Ignorar/Retirar de 48px.
- Fila compartilhada e participantes empilhados, título/artista truncando,
  fontes maiores e contraste melhor. Desktop sem regressão; sincronização
  e regras intactas (só CSS).
