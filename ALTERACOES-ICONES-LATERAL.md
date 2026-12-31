# Ícones nas barras laterais

Os itens das barras laterais (gavetas) ganharam ícones SVG inline de 26px,
no mesmo tamanho e alinhamento do disquinho do "Vinil empenado", em todas
as páginas que têm gaveta: `player.html`, `index.html`, `vip.html` e
`radio.html`. Mesmos itens, mesmos ícones, onde cada item existe.

| Item | Ícone |
| --- | --- |
| Início | casa |
| Player | play dentro de círculo |
| Rádio | radinho com antena |
| VIP | coroa dourada |
| Sua fila | lista com play |
| Top 10 | troféu |
| Perfil | pessoa |
| Playlists | fita cassete |
| Notificações | sino |
| Amigos e perfis | duas pessoas |
| Vinil empenado | disco torto (já existia) |
| Sala DJ | fones de ouvido |

- Traço roxo consistente, detalhes em rosa; o VIP mantém o dourado.
- Ícones decorativos (`aria-hidden`), sem mudar rótulos, destinos, IDs,
  classes de comportamento, selos de contagem nem estado ativo/hover/foco.
  O pontinho de item ativo foi para a direita para os ícones alinharem.
- Hover dá um leve movimento no ícone, respeitando
  `prefers-reduced-motion`.
- Sem biblioteca externa nem imagens: SVG inline nos HTML e estilos em
  `css/styles.css` (a gaveta da rádio usa o mesmo CSS).
- Nenhuma lógica do modo DJ foi alterada; o item "Sala DJ" só ganhou o
  ícone de fones.
