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
