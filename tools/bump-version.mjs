// Sobe a versão de cache dos recursos locais do Ritmixel.
//
// Uso: node tools/bump-version.mjs 20270102-1
//
// Reescreve o marcador ?v=... em TODOS os lugares que precisam andar
// juntos para o navegador nunca misturar arquivo novo com antigo:
// - scripts e CSS de entrada nas páginas HTML da raiz;
// - imports relativos entre módulos em js/ (inclui import dinâmico);
// - JSONs locais buscados com new URL(...) e o service-worker.js.
//
// Rode a cada publicação que mexer em JS/CSS/JSON local, com a data do
// dia e um número sequencial (ex.: 20270101-1, 20270101-2). Depois rode
// node tests/run-checks.mjs: a verificação de versão consistente falha
// se algum import ou entrada ficar sem o marcador ou com versão diferente.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const version = process.argv[2] || '';
if (!/^\d{8}-\d+$/.test(version)) {
  console.error('Uso: node tools/bump-version.mjs AAAAMMDD-N (ex.: 20270102-1)');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const marker = `?v=${version}`;

// Entradas nas páginas: <script src="./js/..."> e <link href="./css/...">.
const htmlEntry = /((?:src|href)="\.\/(?:js|css)\/[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"/g;
// Imports relativos entre módulos: from './x.js', import('./x.js').
const moduleImport = /((?:from\s+|import\s*\(\s*)['"])(\.\.?\/[^'"]+?\.js)(?:\?v=[^'"]*)?(['"])/g;
// Recursos locais via new URL('...', import.meta.url): JSONs e service worker.
const localUrl = /(new URL\(['"])(\.\.?\/[^'"]+?\.(?:js|json))(?:\?v=[^'"]*)?(['"])/g;

const files = [
  ...readdirSync(root).filter((name) => name.endsWith('.html')),
  ...readdirSync(join(root, 'js')).filter((name) => name.endsWith('.js')).map((name) => join('js', name)),
];

let changed = 0;
for (const relativePath of files) {
  const path = join(root, relativePath);
  const before = readFileSync(path, 'utf8');
  const after = before
    .replace(htmlEntry, `$1${marker}"`)
    .replace(moduleImport, `$1$2${marker}$3`)
    .replace(localUrl, `$1$2${marker}$3`);
  if (after !== before) {
    writeFileSync(path, after);
    changed += 1;
    console.log(`versão ${version}: ${relativePath}`);
  }
}
console.log(`${changed} arquivo(s) atualizado(s) para ?v=${version}. Rode node tests/run-checks.mjs.`);
