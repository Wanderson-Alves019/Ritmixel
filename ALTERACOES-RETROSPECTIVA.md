# Ajuste — botões da retrospectiva no mobile

- A fileira de navegação da retrospectiva (Anterior, página, pausar/retomar
  avanço automático e Próxima) estourava a tela no celular: o botão de
  pausar/retomar é injetado pelo JS numa fileira pensada para 3 botões, e as
  larguras mínimas somadas passavam da largura do modal.
- Agora a fileira é uma grade de 4 colunas `minmax(0, 1fr)`, os botões
  encolhem com `min-width: 0`, e no mobile ficam menores (fonte 11px,
  altura 44px, padding enxuto).
- Rótulos visíveis curtos no mobile ("2 de 3", "Retomar"/"Pausar"), com
  `aria-label` completo mantido. Em tela grande os rótulos voltam ao normal.
- Botões Salvar PNG/GIF também um pouco menores no mobile.
- Modo DJ não foi mexido. Nenhuma regra do Firebase foi alterada.
