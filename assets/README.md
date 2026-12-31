# Assets do Ritmixel — mapa da pasta

Organização feita em 2026-12-31. Inventário do repositório na época: 60 arquivos
em `assets/` (cerca de 76,8 MiB, quase tudo nos GIFs do visualizador).

## Estrutura atual

| Pasta | O que mora nela |
| --- | --- |
| `assets/avatars/` | Avatares do mascote (18 PNGs `maguinho_*.png`) |
| `assets/badges/` | Imagens das insígnias (4 PNGs) |
| `assets/cassettes/` | Capas das fitas por ano (PNGs) e o catálogo `musicas_destaque_2020_2026.json`, que fica junto das capas |
| `assets/radio/` | Rádios pixel art da página de rádio (13 SVGs) |
| `assets/data/` | JSONs de dados lidos pelo site: `badges.json` e `music-art.json` |
| `assets/` (raiz) | Só imagens antigas ainda não movidas — ver pendências abaixo |

## Convenção para arquivos novos

- Arte de artista do visualizador: `assets/artists/<artista>.webp`
- Visualizador padrão e arte da fila vazia: `assets/visualizer/`
- Logo, mascote e favicon: `assets/brand/`
- JSON de dados: `assets/data/` (catálogo que pertence a uma coleção, como o
  das fitas, pode ficar junto da coleção)
- Nomes em minúsculas, sem acento, com hífen separando palavras
  (ex.: `cade-a-musica.webp`). Evitar misturar `_` e `-` no mesmo tipo de arquivo.
- Preferir WebP/SVG otimizados a GIF/PNG grandes.

## Pendências: imagens soltas na raiz

Mover imagem (PNG/WebP/GIF) de pasta pelo conector usado nas publicações não é
possível sem corromper o arquivo: ele só publica texto. Os movimentos abaixo
precisam ser feitos pela interface do GitHub (ou por uma via que suporte
binários), atualizando as referências na mesma alteração:

| De | Para | Referências para atualizar |
| --- | --- | --- |
| `assets/analauralopes.gif` | `assets/artists/analauralopes.gif` | `assets/data/music-art.json` |
| `assets/boywithuke.gif` | `assets/artists/boywithuke.gif` | `assets/data/music-art.json` |
| `assets/marshmello.gif` | `assets/artists/marshmello.gif` | `assets/data/music-art.json` |
| `assets/mcjvila.gif` | `assets/artists/mcjvila.gif` | `assets/data/music-art.json` |
| `assets/oliviarodrigo.gif` | `assets/artists/oliviarodrigo.gif` | `assets/data/music-art.json` |
| `assets/padrao.gif` | `assets/visualizer/padrao.gif` | `index.html`, `player.html`, `js/app.js`, `js/home.js`, `js/music-art.js`, `assets/data/music-art.json` |
| `assets/cade-a-musica.webp` | `assets/visualizer/cade-a-musica.webp` | `css/styles.css`, `player.html`, `js/music-art.js`, `assets/data/music-art.json` |
| `assets/ritmixel_logo.png` | `assets/brand/ritmixel-logo.png` | todas as páginas HTML, `js/app.js`, `js/music-art.js`, `js/retrospective.js`, `assets/data/music-art.json` |
| `assets/ritmixel-mascot.webp` | `assets/brand/ritmixel-mascot.webp` | favicon das páginas HTML |
| `assets/ritmixel-mascot.png` | `assets/brand/ritmixel-mascot.png` | nenhuma — sem referência no código |

## Observações do inventário

- `ritmixel-mascot.png` e `ritmixel-mascot.webp` são a mesma mascote em dois
  formatos; o PNG não é referenciado em lugar nenhum e o WebP virou o favicon.
  Dá para apagar o PNG quando os movimentos forem feitos, se não houver uso fora do site.
- Os GIFs de artista e o `padrao.gif` somam cerca de 61 MiB. Versões WebP
  otimizadas já foram preparadas fora do repositório; publicá-las no lugar dos
  GIFs é o maior ganho de peso possível, mas exige via com suporte a binários.
- Referências que apontavam para arquivos inexistentes no repositório
  (`favicon-64.png`, `padrao.webp`, `padrao-poster.webp`, `ritmixel-logo.webp`)
  foram corrigidas para arquivos existentes na organização de 2026-12-31.
