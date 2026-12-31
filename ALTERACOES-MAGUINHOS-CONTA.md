# Novos maguinhos e conta só no perfil

## Avatares

- 12 cores novas: amarelo claro, anil, bege, caramelo, celeste, coral,
  fúcsia, oliva, pêssego, rosa claro, terracota e verde escuro.
- Como a publicação pelo conector só aceita texto UTF-8, cada arte nova foi
  otimizada (320px, WebP qualidade 86, ~18–22 KB) e embutida num SVG de
  texto em `assets/avatars/maguinho_<cor>.svg` (~23–29 KB). A URL gravada no
  perfil continua curta, dentro do limite das regras.
- O seletor agora tem 30 maguinhos organizados por famílias de cor
  semelhantes, em degradê: vermelho, coral, terracota, salmão, marrom,
  caramelo, laranja, pêssego, amarelo dourado, amarelo claro, oliva,
  verde-limão, verde, verde escuro, menta, ciano, celeste, azul,
  azul-marinho, anil, lavanda, roxo, fúcsia, rosa, rosa claro, vinho, bege,
  branco, cinza e preto.
- IDs e URLs dos 18 antigos não mudaram (o `amarelo` continua sendo o
  dourado; o novo é `amarelo-claro`), então quem já escolheu avatar continua
  com o mesmo. O padrão segue o roxo.
- Seletor em grade rolável com alvo tocável de pelo menos 52px e o
  selecionado em destaque; cada opção tem nome acessível (ex.: "Avatar
  Terracota").

## Conta só no perfil

- Removido o botão "Entrar com Google / Sair" do canto superior do player e
  da página inicial, e o botão de conta do banner de sincronização da rádio.
- Player: entrar e sair ficam no **Meu perfil** (barra lateral → Perfil). O
  botão alterna entre "Entrar com Google" e "Sair da conta". Os avisos que
  já pediam login (fila, amigos e Sala DJ) continuam e disparam o mesmo
  fluxo.
- Rádio: entrar e sair ficam no **perfil flutuante** (botão Perfil). O
  banner de visitante agora indica esse caminho.
- Início e VIP não têm botão de conta: o caminho é abrir o player e ir em
  Perfil (a página inicial continua mostrando a saudação de quem está
  logado).
