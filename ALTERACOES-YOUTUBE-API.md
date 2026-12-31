# API do YouTube tenta de novo antes de desistir

O toast “Não foi possível carregar a API oficial do YouTube.” vinha do
`script.onerror` ao baixar `https://www.youtube.com/iframe_api`: o navegador
não conseguiu carregar/executar o script oficial (bloqueador de anúncios,
DNS, rede instável ou filtro do navegador). Não é vídeo restrito/privado —
esses continuam sendo detectados pelo código de erro do player e pulados.

## O que mudou

- **Retry automático** (`js/youtube-player.js`): até 3 tentativas no total,
  com script novo a cada tentativa, handlers/timers limpos e esperas de
  1s e 3s entre elas. Timeout de 8s por tentativa (antes: 20s numa só),
  então o pior caso da rodada automática fica em ~28s; erro de rede ou
  bloqueador costuma falhar rápido via `onerror`.
- **Interface não trava**: fila e navegação continuam utilizáveis enquanto
  a API carrega/tenta de novo, com o estado “CARREGANDO FAIXA” no player.
- **Mensagem final útil com ação**: se as 3 tentativas falharem, aparece um
  aviso persistente no player explicando o provável motivo (conexão ou
  bloqueador de anúncios) com botão **“Tentar de novo”**, que dispara outra
  rodada sem recarregar a página e sem perder a fila. Se carregar, a faixa
  atual toca; sem faixa ativa, o player fica pronto.
- O host continua sendo o oficial (`www.youtube.com/iframe_api`); nenhum
  espelho não oficial foi adotado.

## Arquivos

- `js/youtube-player.js` — política de retry exportada e testável
  (`YOUTUBE_API_RETRY_POLICY`, `youtubeApiRetryDelayMs`).
- `js/app.js` — aviso persistente, botão de nova tentativa e estado de
  carregamento.
- `player.html` / `css/styles.css` — aviso e botão no padrão visual.
- `tests/run-checks.mjs` — verificação da política de retry.
