# Versão de cache dos módulos

## O erro

Ao abrir o player, o navegador mostrou:

```text
Uncaught SyntaxError: The requested module './vip-policy.js' does not
provide an export named 'vipOptionsVisibility' (at app.js:17:254)
```

A exportação existia no código publicado. O problema era cache: o
navegador pegou o `app.js` novo, que importa `vipOptionsVisibility`, mas
serviu o `vip-policy.js` antigo do cache, sem essa exportação. Como os
módulos ES são carregados em cadeia, um único arquivo velho derruba a
página inteira.

## A correção

Todos os recursos locais que precisam andar juntos carregam o mesmo
marcador de versão na URL, hoje `?v=20270101-2`:

- scripts e CSS de entrada nas páginas (`index`, `player`, `vip`,
  `radio`, `termos`, `privacidade`), incluindo o `theme-boot.js` que
  aplica a cor antes da primeira pintura;
- todos os imports relativos entre módulos em `js/`, incluindo o
  import dinâmico do Firebase na rádio e o `vendor/gifenc.js`;
- JSONs locais buscados com `new URL(...)`: catálogo das fitas
  cassetes, insígnias e artes musicais;
- o registro do `service-worker.js`, para a página offline também
  atualizar junto.

O GitHub Pages serve o arquivo ignorando a query, então `app.js?v=...`
é o mesmo arquivo com outra URL de cache. Quando a versão sobe, o
navegador busca o conjunto inteiro novo e nunca mistura novo com
antigo. Imagens e artes não são versionadas: uma arte velha em cache
não quebra a página.

## Como subir a versão nas próximas publicações

A cada publicação que mexer em JS, CSS ou JSON local, antes de
publicar:

```bash
node tools/bump-version.mjs 20270102-1   # data do dia + sequencial
node tests/run-checks.mjs
```

O script reescreve o marcador em todos os lugares de uma vez. A
verificação "versão de cache consistente" em `tests/run-checks.mjs`
falha se algum import ou entrada ficar sem o marcador ou com versão
diferente das demais.

## Para sair do erro atual no navegador

Recarregar sem cache uma vez: **Ctrl+Shift+R** no PC (ou fechar e
reabrir a aba no celular). Depois desta publicação, as próximas
atualizações chegam sozinhas, sem precisar disso.
