# Sala DJ — limite, ouvindo dos participantes e reações

A sincronização da sala (fila, play/pause, posição, entrada/saída,
encerramento pelo DJ) **não foi alterada**. Os recursos novos moram dentro
do registro de cada participante (`participants.{id}.listening` e
`participants.{id}.reaction`), no mesmo padrão de escrita que a sala já
usava para entrar e sair. Nenhuma regra do Firestore foi mexida.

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

## Reações em porcentagem

- Quatro rostinhos em SVG no estilo dos ícones da barra lateral:
  alegre (verde), triste (azul), neutro (roxo) e com raiva (vermelho).
- Uma reação por pessoa: tocar em outra troca o voto, tocar de novo na
  mesma retira.
- A reação vale para a música atual da sala. Quando a faixa muda, as
  porcentagens recomeçam para a nova música (a reação fica guardada com a
  chave da faixa e as de faixas anteriores são ignoradas na conta).
- Porcentagem e contagem de cada reação aparecem no botão e nas barras,
  atualizando em tempo real para todos; sem votos, tudo em 0% com o
  convite para reagir.

## Arquivos

- `js/dj-room-policy.js` (novo): limite, chave da faixa, conta das
  porcentagens e sanitização — lógica pura, coberta por testes.
- `js/firebase.js`: entrada com transação e limite; publicação de
  presença/reação no próprio participante; sanitização na assinatura.
- `js/app.js`, `player.html`, `css/styles.css`: lotação, música de cada
  participante, botões e barras de reação.
- `tests/run-checks.mjs`: verificações do limite (com reconexão) e das
  porcentagens (com/sem votos, troca de faixa, soma 100).
