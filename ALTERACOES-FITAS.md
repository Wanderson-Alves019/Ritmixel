# Fitas cassetes — ano atual sempre visível

## Problema

Em dezembro, o modal mostrava “Fitas de 2027 a caminho! Estamos
rebobinando...”, mas em 01/01/2027 a fita de 2027 sumia: a lista de anos
só incluía anos com músicas válidas no catálogo
(`assets/cassettes/musicas_destaque_2020_2026.json`), e 2027 ainda não
tem faixas.

## Correção

- `getCassetteYears(catalog, date)` sempre inclui o ano atual (relógio
  local do usuário), mesmo sem nenhuma música. Anos antigos sem músicas
  continuam fora da lista.
- O ano atual abre selecionado por padrão, com a capa do ano e “0 faixas”.
  Ao abrir vazio, mostra: “As fitas de 2027 ainda estão rebobinando. As
  músicas deste ano chegam em breve.” O botão “Reproduzir ano” fica
  desativado enquanto estiver vazio.
- Em dezembro continua o aviso do ano seguinte rebobinando; na virada,
  ele vira a fita do ano atual sem sumir, e o aviso só volta no dezembro
  seguinte, para o próximo ano.
- Quando músicas do ano atual entrarem no catálogo, a fita passa a
  mostrar a contagem e tocar normalmente, sem mudança de código.
- Capa de ano sem arte (ex.: além de 2030) cai na arte reserva
  `assets/cassettes/2030.png`, sem imagem quebrada.

## Arquivos

- `js/cassettes.js` — ano atual sempre na lista.
- `js/app.js` — seleção padrão no ano atual, contagem segura, estado
  vazio e reserva de capa.
- `css/styles.css` — botão “Reproduzir ano” desativado legível.
- `tests/run-checks.mjs` — datas simuladas (dez/2026, jan/2027, meio do
  ano, dez/2027, catálogo vazio).
