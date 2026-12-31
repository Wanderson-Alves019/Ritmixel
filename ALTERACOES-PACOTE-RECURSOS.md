# Pacote de recursos — atalhos, sugestões DJ, perfil, semana, Surpreenda-me, rádio na retrospectiva, top dos amigos e conquistas

## O que entrou

1. **Atalhos de teclado** no player: Espaço/K play-pause, ←/J faixa anterior,
   →/L próxima, ↑/↓ volume, M mudo, F favoritar a atual, Q ir para a fila,
   ? abrir a ajuda. Não disparam digitando em campo, com modal/gaveta abertos
   nem com Ctrl/Meta/Alt. O item "Atalhos" da barra lateral (gaveta) abre um
   painel com cada atalho e as teclas desenhadas (`<kbd>`); fecha com ×,
   Escape ou clique fora.
2. **Sugestões de links na Sala DJ**: ouvintes sugerem músicas (máximo de 5
   pendentes na sala); o DJ não vê o formulário e decide cada sugestão com
   "+ Fila" (entra na fila compartilhada pelo caminho normal) ou "Ignorar".
   Quem sugeriu vê as próprias sugestões e pode retirar. Link já na fila ou
   já sugerido avisa. Ao sair da sala, as sugestões da pessoa somem junto.
   O sistema de sincronização da sala (fila/play/posição/host) não foi alterado.
3. **Música favorita fixada no perfil**: em Meu perfil dá para fixar a música
   atual, escolher dos Favoritos ou colar um link do YouTube, trocar e
   remover. O perfil público mostra capa, título e artista com botão "+ Fila".
4. **Resumo da semana** na aba lateral "Minha semana" (semana de segunda a
   domingo): minutos
   ouvidos, reproduções, dias ativos, sequência atual, artista em destaque,
   música da semana e comparação de minutos com a semana passada.
5. **Surpreenda-me**: botão na fila que mistura favoritos, playlists, o que
   você mais ouviu, top dos amigos, Top 10 e fitas cassetes (com o gênero
   favorito na explicação), sem repetir o que já está na fila e respeitando o
   limite de 3 do visitante. Não mostra texto explicando as fontes; só o
   aviso curto de quantas músicas entraram, com "Desfazer".
   Como ouvinte na Sala DJ ele não mexe na fila compartilhada.
6. **Rádio na retrospectiva**: ouvindo rádio logado, o tempo por emissora é
   registrado de forma agregada e privada (total do ano + por emissora, sem
   histórico minuto a minuto nem localização; visitante não grava). Com dados
   de rádio no ano, a retrospectiva ganha uma 4ª página com gradiente
   laranjado: tempo total, emissora favorita, top emissoras e participação
   rádio vs. música. Sem dados de rádio, continuam as 3 páginas de sempre,
   inclusive no PNG/GIF.
7. **Top da semana dos amigos** em Amigos e perfis: cada pessoa publica no
   próprio perfil só as 5 músicas mais ouvidas da semana atual (título,
   artista e contagem) — sem histórico completo. A seção agrega os amigos,
   mostra quem ouviu e tem "+ Fila" em cada música. O modo invisível continua
   escondendo o "Ouvindo agora".
8. **Conquistas e selos**: 12 conquistas derivadas do uso (primeira faixa,
   100/500 reproduções, 10h de escuta, 7/30 dias de sequência, primeira Sala
   DJ, 5 amigos, primeira rádio favorita, gênero definido, música fixada e
   50 vídeos diferentes), com ícones SVG próprios, progresso nas bloqueadas
   ("faltam X") na aba lateral "Minha semana", junto do resumo da semana, e
   selos desbloqueados no perfil público.

## O que passa a ser gravado (usuário logado)

- `users/{id}.pinnedTrack`: a música fixada (objeto fechado e limitado).
- `users/{id}.weeklyTop`: só as 5 músicas mais ouvidas da semana atual
  (título/artista/contagem), publicado ao ouvir, para o top dos amigos.
- `users/{id}.achievementIds`: apenas os IDs dos selos desbloqueados.
- `users/{id}.hasUsedDjRoom`: marca de já ter usado a Sala DJ (conquista).
- `users/{id}/listeningStats/{ano}/weeks/{segunda}`: reproduções da semana,
  privadas do dono (base do resumo e do top semanal).
- `users/{id}/radioStats/{ano}`: tempo de rádio agregado por emissora,
  privado do dono (base da página da rádio na retrospectiva).
- Sugestões da Sala DJ moram no documento da própria sala e somem ao sair,
  ignorar, aceitar ou encerrar a sala.

## Pendências do Wanderson

- Testar `firestore.rules` no emulador e publicar no Firebase: sem isso, os
  campos/estatísticas novos acima não gravam em produção (o app não quebra,
  só não salva). Publicar no GitHub **não** publica as regras.
- Testar logado: fixar música, aba Minha semana (resumo e conquistas), top dos amigos.
- Testar a Sala DJ com duas contas: sugerir, "+ Fila", "Ignorar", retirar,
  limite de 5 e o DJ sem formulário de sugestão.
- Ouvir rádio logado por alguns minutos e abrir a retrospectiva para ver a
  página laranja da rádio.
- Conferir no celular e em tela grande (item "Atalhos" na barra lateral),
  recarregando sem cache se algo antigo aparecer.

## Ajuste posterior

- O aviso do Surpreenda-me embaixo da fila ganhou um botão × branco ao lado
  de "Desfazer": tocar nele some com a mensagem inteira, sem desfazer nada
  nem mexer na fila.
- A música favorita fixada aparece acima do "Ouvindo agora" no Meu perfil e
  no perfil público.

## Ajuste posterior — atalhos na barra lateral

- A aba flutuante "Atalhos" da borda direita saiu. Os atalhos agora moram
  só no item "Atalhos" da barra lateral (gaveta do player), visível para
  visitante e logado em qualquer largura, abrindo o mesmo painel. A tecla
  ? continua abrindo a ajuda.

## Música favorita mais bonita no perfil

- Cartão de destaque compartilhado entre Meu perfil e perfil público: gradiente roxo/rosa, capa maior, disquinho de vinil girando atrás da capa (parado com `prefers-reduced-motion`), selo "Música favorita" com coração desenhado, título/artista com reticências e botão "＋ Fila" em gradiente no perfil público.
- Comportamento inalterado: fixar, trocar, remover e adicionar na fila seguem iguais; a música favorita continua acima do "Ouvindo agora".

## Ajuste posterior — Top da semana dos amigos no celular

- A linha do "Top da semana dos amigos" estourava pela direita no celular:
  a lista era um grid sem coluna definida, então a faixa crescia pelo texto
  sem quebra (título/artista/quem ouviu) e empurrava contagem e botão
  "+ Fila" para fora do cartão.
- Correção: lista e cartões vizinhos com `minmax(0, 1fr)`, texto com
  `min-width: 0` truncando com reticências e, até 560px, linha em grade
  (posição, capa, texto e contagem na primeira linha; "+ Fila" tocável na
  segunda), sem rolagem horizontal no modal.

## Área de editar a música favorita mais bonita

- O bloco de edição no Meu perfil ganhou o mesmo idioma visual do cartão da
  música favorita: fundo escuro roxo/rosa com brilho dourado discreto, borda
  luminosa, kicker "SEU DESTAQUE" e coração desenhado no título.
- Campo de link e select de Favoritos estilizados (fundo escuro, borda roxa,
  foco rosa visível, seta própria no select), botão "Fixar" em gradiente
  rosa/roxo desabilitado de forma elegante enquanto o link não for um vídeo
  válido do YouTube, "Fixar a música atual" como botão secundário com nota
  musical, separador "ou escolha dos Favoritos" com linhas e "Remover música
  fixada" discreto em vermelho suave.
- Estado vazio com ícone de nota musical em círculo; no celular tudo empilha
  em largura total com alvos de pelo menos 48px.
- Comportamento inalterado: fixar pelo link, pela música atual, pelos
  Favoritos e remover seguem a mesma lógica.
