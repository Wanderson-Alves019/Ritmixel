# Alterações — Amizades: remover amigo e controlar solicitações

## Remover amizade
- Cada amigo na lista (Amigos e perfis) ganhou um botão discreto "Remover amizade".
- Antes de remover, abre uma confirmação própria do app com o nome do amigo:
  os dois deixam de ser amigos e a pessoa não é avisada. Cancelar, Escape e
  clique fora fecham sem remover.
- A remoção é uma transação: tira o amigo da minha lista, tira meu ID da lista
  dele e apaga o documento `friendRequests` do par, para poderem se adicionar
  de novo depois. Nenhuma notificação é gerada para o outro lado.
- Regras: no perfil do outro, só é permitido remover o próprio ID da lista de
  amigos dele (nova lista = antiga sem meu ID, nada mais muda). Apagar a
  solicitação só é permitido para um dos dois e apenas se ela estava aceita.

## Receber solicitações de amizade
- Na aba Meu perfil, interruptor "Receber solicitações de amizade", ligado por
  padrão (campo `acceptFriendRequests` ausente = ativado).
- Desativado: `sendFriendRequest` recusa com "Esta pessoa desativou as
  solicitações de amizade.", as sugestões "Talvez você conheça" não sugerem
  quem desativou, e as regras do Firestore também bloqueiam criar/reenviar
  solicitação para quem desativou.
- Solicitações pendentes já existentes NÃO são canceladas ao desativar;
  a pessoa ainda pode aceitar/recusar as que já chegaram.

## Para publicar de verdade
- Testar `firestore.rules` no emulador e publicar as regras no Firebase.
  Subir no GitHub não publica regra nenhuma lá; sem isso, remover amizade e
  salvar a preferência são negados em produção.
- Testar com duas contas: remover dos dois lados, adicionar de novo depois,
  desativar solicitações e tentar solicitar pela busca por ID e pelas sugestões.

## Amizades 2: bloquear, favoritos, busca, em comum e modo invisível

### Bloquear usuário
- Botão "Bloquear" no card do amigo, no perfil público, nas sugestões
  "Talvez você conheça" e na notificação de solicitação pendente, sempre com
  confirmação explicando as consequências.
- Bloquear desfaz a amizade dos dois lados, apaga a solicitação do par em
  qualquer estado, tira dos favoritos dos dois e registra o ID em
  `blockedUsers` no próprio perfil. Nenhuma notificação é gerada.
- Quem foi bloqueado não vê o perfil de quem bloqueou, nem pesquisando por
  ID: aparece "Este usuário bloqueou você. O perfil dele não está disponível
  para você.", sem foto, nome, Ouvindo agora ou amigos. Enviar solicitação
  também é recusado com essa mensagem, e as regras bloqueiam criar, reenviar
  ou aceitar solicitação havendo bloqueio em qualquer sentido. Quem bloqueou
  também não vê o bloqueado nas sugestões (e vice-versa).
- Desbloquear fica no item "Vinil empenado" da barra lateral →
  "Usuários bloqueados",
  com confirmação.
  Desbloquear não restaura a amizade.

### Amigos favoritos e busca
- Estrela "Favoritar/Favorito" em cada amigo: favoritos ficam no topo da
  lista, salvos em `favoriteFriendIds` no perfil (sincroniza entre aparelhos).
  Remover amizade ou bloquear limpa o favorito.
- Campo "Buscar nos seus amigos" filtra por nome ou ID em tempo real, sem
  diferenciar acento/caixa; some quando não há amigos.

### Amigos em comum
- O perfil público mostra "X amigos em comum" com os primeiros nomes,
  calculado da interseção das listas (não aparece no próprio perfil).

### Modo invisível
- Interruptor "Modo invisível" em Meu perfil, desligado por padrão (campo
  `invisibleMode` ausente = visível). Ligado, o "Ouvindo agora" não é
  publicado para ninguém — nem música do player, nem rádio — e o que já
  estava publicado é limpo na mesma gravação. As regras também negam
  publicar com o modo ligado. Ao desligar tocando, volta a publicar o que
  está tocando (player e rádio, inclusive se o interruptor mudar em outra aba).
- Aviso visível no Meu perfil ("seu Ouvindo agora não está aparecendo para
  os outros") e o mesmo aviso no painel flutuante de perfil do radio.html,
  refletindo o estado real, sem selo "AO VIVO" quando invisível.

### Para publicar de verdade (parte 2)
- Testar `firestore.rules` no emulador e publicar as regras no Firebase;
  sem isso, bloquear, favoritar e o modo invisível são negados em produção.
- Testar com duas contas: bloquear um amigo, pesquisar o ID de quem bloqueou,
  favoritar e ver no topo, buscar amigo, amigos em comum no perfil público e
  modo invisível no player e no rádio.

## X branco nos campos e Vinil empenado
- Os campos "Enviar solicitação de amizade", "Ver perfil por ID" e "Buscar
  nos seus amigos" usam só o x branco padrão dentro do campo para limpar o
  texto; o botão x roxo ao lado do campo de busca foi removido nesses três
  campos. Limpar a busca de amigos volta a mostrar a lista inteira.
- A seção "Usuários bloqueados" saiu do Meu perfil e foi para o
  "Vinil empenado", visível só para usuário logado, com disco de vinil
  torto decorativo e contagem de bloqueados.
  Bloquear/desbloquear continua igual, com confirmação; estado vazio:
  "Nenhum usuário bloqueado. Seu vinil está tocando liso. 🎶"

## Vinil empenado na barra lateral
- O "Vinil empenado" deixou de ser uma aba flutuante na borda do player e
  virou um item da barra lateral (gaveta de navegação), entre "Amigos e
  perfis" e "Sala DJ", no mesmo padrão visual dos outros itens, com o
  disquinho torto como ícone e o selo de contagem de bloqueados.
- Só aparece para usuário logado. Ao tocar, a gaveta fecha e abre o mesmo
  painel de usuários bloqueados de antes; bloquear/desbloquear não mudou.
