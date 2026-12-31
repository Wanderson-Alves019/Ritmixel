# Correção: mesmo login criando outro Ritmixel ID

## Causa

A entrada lia o índice da conta com `getDoc`, que pode responder do cache
local, e gravava índice e perfil em escritas separadas. Com rede instável,
duas abas ou uma falha entre as duas gravações, o sistema podia concluir que
a conta não existia, gerar outro ID e sobrescrever o índice — o perfil
antigo ficava órfão. Um índice inválido também caía no caminho de criação
sem tentar recuperar o perfil legado antes.

Outro desencontro: o documento de perfil novo incluía `djRoomId`, campo fora
da lista permitida pelas regras versionadas. A gravação do perfil podia ser
negada depois de o índice já ter sido gravado.

## Correção

- Leituras decisivas do servidor (`getDocFromServer`) antes de concluir que
  índice/perfil não existem; erro de rede mostra "não foi possível confirmar
  sua conta" e não cria perfil novo.
- Índice e perfil são decididos e gravados numa única transação Firestore:
  índice válido nunca é sobrescrito, candidato ocupado gera outra tentativa
  e índice apontando para perfil inexistente recria o perfil no mesmo ID.
- Chamadas simultâneas na mesma página são deduplicadas e abas do mesmo
  navegador usam trava (`navigator.locks`) quando disponível.
- Índice inválido tenta recuperar o perfil legado `users/{uid}` antes de
  gerar candidato; perfil existente nunca é apagado nesse caminho.
- Regras: índice só nasce junto do perfil correspondente, ID válido é
  imutável e só índice corrompido pode ser reparado junto do perfil.
- `djRoomId` saiu do documento de criação do perfil para alinhar com as
  regras versionadas; a sincronização da Sala DJ não foi alterada.

## Contas duplicadas já criadas

Esta correção impede novas duplicações, mas não funde contas já duplicadas
nem apaga perfis órfãos automaticamente. Para fundir manualmente são
necessários os dois Ritmixel IDs (o antigo e o atual): amigos, playlists e
estatísticas não se movem sozinhos. Se a mesma pessoa entrar com um UID
diferente (outra conta Google ou provedor diferente), para o Firebase é
outra conta — a fusão não é feita por e-mail sem verificação.

## Conferência manual

1. Entrar, sair e entrar de novo no player: o Ritmixel ID não muda.
2. Entrar na rádio com a mesma conta: mesmo ID.
3. Abrir player e rádio em duas abas ao mesmo tempo logando: mesmo ID.
4. Com rede instável/offline ao entrar: aparece o aviso de confirmação e
   nenhum ID novo é criado; ao voltar a rede, entrar de novo recupera o ID.
5. Publicar `firestore.rules` no Firebase (emulador antes) para a
   imutabilidade do índice valer também nas regras.
