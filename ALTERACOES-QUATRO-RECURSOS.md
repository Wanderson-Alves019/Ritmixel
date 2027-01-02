# Cápsula do tempo, passaporte, fita da turma e prateleira de vinis

Quatro recursos para todo mundo logado (não são VIP), a partir das ideias
1, 4, 5 e 10 aprovadas pelo Wanderson. Visitante vê convite para entrar
com Google onde precisa de conta, sem opção quebrada.

## 1. Cápsula do tempo musical (barra lateral → Cápsula do tempo)

- Criar para si ou para um amigo: música atual ou link colado, recado de
  até 280 caracteres, abertura daqui a 1 ano (a data aparece na tela).
- Quem recebe vê que a cápsula existe, de quem veio e quando abre, mas
  **não vê música nem recado antes da data**. Isso é garantido nas regras
  do Firestore, não só na tela: o envelope (`timeCapsules/{id}`) é
  separado do conteúdo (`timeCapsules/{id}/content/payload`), e a regra
  do conteúdo só libera a leitura de quem recebe quando
  `request.time >= opensAt`. Quem mandou pode rever a própria cápsula.
- Na data, a cápsula abre com cerimônia simples, o recado aparece e a
  música entra na fila com um toque (＋ Fila). A retrospectiva do ano de
  abertura cita quantas cápsulas foram abertas naquele ano e o título de
  uma delas.
- Anti-spam: só amigo aceito pode mandar, bloqueio impede nos dois
  sentidos, no máximo 2 cápsulas pendentes por par — inclusive para si
  mesmo (ID determinístico `remetente__destinatário__slot`; cápsulas novas
  só nascem nos slots 0–1, garantido nas regras) e no máximo 20 pendentes
  recebidas por pessoa (conferido no cliente). Quem já tinha 3–5
  pendentes do limite antigo mantém todas; elas contam até abrirem, e uma
  nova só pode ser enviada quando o par cair para menos de 2 pendentes.
  Cápsula para si pode ser apagada antes de abrir; quem recebeu pode
  apagar depois de abrir, liberando o slot. Quem mandou para um amigo
  não apaga antes da abertura.
- **Teste sem esperar 1 ano:** no formulário há a caixinha discreta
  "Cápsula de teste: abre em 1 minuto", marcada como teste na lista. As
  regras só aceitam abertura curta com `test: true` e teto de 5 minutos;
  cápsula normal precisa abrir entre 300 e 400 dias.

Dados salvos: `timeCapsules/{remetente__destinatário__slot}` com
`senderId`, `recipientId`, `opensAt`, `createdAt`, `openedAt`, `test`; e
o conteúdo filho com `senderId`, `recipientId`, `track` (mapa fechado da
faixa), `message` e `createdAt`. Só remetente e destinatário leem.

## 4. Passaporte musical (Minha semana → Passaporte musical)

- Carimbos de gêneros, países e décadas derivados do que a pessoa já
  ouviu, com porcentagem do passaporte completo, carimbos conquistados e
  faltantes, e aviso discreto quando um carimbo novo aparece (a primeira
  abertura só marca a base, sem avisar).
- Fontes conhecidas, sem inventar dado: músicas das fitas cassetes que a
  pessoa ouviu (o catálogo ganhou o campo `genero` em todas as faixas;
  país vem de `origem` e década do ano de lançamento), o gênero favorito
  do perfil (só se existir no catálogo) e a rádio pública brasileira
  (carimbo Brasil). Música qualquer do YouTube sem metadado conhecido não
  gera carimbo. A tela explica de onde vêm os carimbos.
- O detalhe é só do dono. No perfil público vai apenas o resumo
  `passportSummary` (contagem, porcentagem e totais por grupo), sem
  histórico detalhado.

## 5. Fita colaborativa do ano (barra lateral → Fita da turma)

- Criar a fita do ano atual, convidar amigos (até 20 participantes),
  cada participante indica até 3 músicas (link ou música atual), todos
  votam nas indicações dos outros (nunca na própria, um voto por pessoa
  por música), ranking ao vivo.
- O dono encerra e gera a fita final ordenada por votos, com a capa do
  ano das fitas cassetes e créditos de quem indicou cada música. Tocar a
  fita entra na fila respeitando o limite de visitante (3 primeiras,
  com aviso) e a Sala DJ (ouvinte não altera a fila compartilhada).
  Não depende da Sala DJ nem mexe na sincronização dela.
- Dados em `collabTapes/{id}` + `entries/{dono__slot}`. Regras: só
  participantes leem; só o dono convida (amizade aceita, sem bloqueio),
  remove, encerra e **exclui a fita inteira**; participante pode sair
  (as indicações dele saem junto se a fita estiver aberta; votos de quem
  saiu não contam no ranking). O slot determinístico 0–2 garante o
  limite de 3 indicações nas regras, e a regra de voto só deixa
  adicionar/remover o próprio ID.
- **Excluir a fita (só o dono, aberta ou encerrada):** botão "Excluir
  fita" com confirmação explicando que indicações e votos somem para
  todo mundo, sem volta. A exclusão apaga todas as indicações e a fita
  num lote atômico só — se falhar, nada some e não fica documento órfão.
  Nas regras, indicação dos outros só pode ser apagada pelo dono junto
  com a fita, no mesmo lote. Quem estiver com a fita aberta vê o aviso
  de que ela foi excluída pelo dono e volta para a lista.

## 10. Prateleira de vinis (Meu perfil e perfil público)

- Artistas mais ouvidos das estatísticas reais de reprodução, como
  discos de vinil girando devagar (parados em `prefers-reduced-motion`),
  com a capa da música mais ouvida de cada artista e o maguinho do dono
  ao lado do favorito. Sem dado suficiente, estado vazio simpático, sem
  inventar artista. Tocar num vinil adiciona a música mais ouvida
  daquele artista na fila.
- O resumo público `vinylShelf` (até 6 artistas) fica no perfil, porque
  as estatísticas detalhadas continuam privadas. A cor do tema VIP
  acompanha os destaques onde faz sentido.

## Regras novas e o que depende do Firebase

- `firestore.rules` ganhou: coleções `timeCapsules` (envelope + conteúdo
  lacrado por data) e `collabTapes` (fita + indicações/votos), e os
  campos de perfil `vinylShelf` e `passportSummary` na whitelist de
  update com validação. A cópia curta do GitHub foi reconciliada e a
  expandida local atualizada em coerência; nenhum bloco `djRooms` foi
  inventado.
- **Publicar no GitHub não publica as regras.** Enquanto o Wanderson não
  testar no emulador e publicar as regras no Firebase, criar cápsula,
  criar/indicar/votar na fita e salvar prateleira/passaporte no perfil
  podem ser negados em produção. A interface avisa sem quebrar o player.
- Antes de publicar as regras versionadas, continua valendo o cuidado de
  sempre: desenhar o bloco `djRooms` para não quebrar a Sala DJ, que hoje
  roda com as regras atuais do Firebase dele.

## Como testar com duas contas

1. Conta A e B amigas. A cria cápsula de teste para B; B vê a cápsula
   lacrada sem música/recado; depois de 1 minuto B abre, lê o recado e
   adiciona a música na fila. A cria cápsula normal para si e confere a
   data de daqui a um ano; apaga antes de abrir.
2. A ouve músicas das fitas cassetes e abre Minha semana: carimbos de
   gênero/país/década e porcentagem; B abre o perfil público de A e vê
   só contagem/porcentagem.
3. A cria a fita da turma e convida B; cada um indica até 3 músicas e
   vota nas do outro (tentar a 4ª indicação e votar na própria: a tela e
   as regras barram); A encerra, confere capa/créditos e toca a fita.
   Depois A exclui a fita (B, com ela aberta, vê o aviso e volta para a
   lista) e confere que ela sumiu para os dois; B nunca vê o botão de
   excluir numa fita que não é dele.
4. A abre Meu perfil e vê a prateleira com os artistas mais ouvidos;
   B vê a mesma prateleira no perfil público de A e adiciona um vinil
   na fila. No celular, conferir que nada estoura a tela.
