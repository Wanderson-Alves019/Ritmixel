// Política pura de enriquecimento de metadados (título/canal/capa).
//
// Sem rede e sem Firebase aqui: só as decisões que o app.js e o
// firebase.js executam — quantas tentativas, com que espera, o que pode
// ser preenchido sem sobrescrever o que já existe e o que nunca pode ser
// gravado como se fosse título de verdade.

export const METADATA_RETRY_POLICY = {
  // Tentativas por vídeo por sessão (a primeira + 3 novas tentativas).
  maxAttempts: 4,
  // Espera depois de cada falha, em ms: 2s, 5s, 12s.
  retryDelaysMs: [2000, 5000, 12000],
  // Buscas simultâneas no máximo, para uma fila grande não disputar a
  // rede de uma vez e derrubar tudo por timeout.
  concurrency: 4,
};

// Espera antes da próxima tentativa depois que a tentativa `attempt`
// (1 = primeira) falhou. null = desistir nesta sessão.
export function metadataRetryDelayMs(attempt) {
  const failed = Math.floor(Number(attempt));
  if (!Number.isFinite(failed) || failed < 1 || failed >= METADATA_RETRY_POLICY.maxAttempts) return null;
  return METADATA_RETRY_POLICY.retryDelaysMs[failed - 1] ?? null;
}

const PLACEHOLDER_TEXTS = new Set([
  'buscando título…',
  'buscando titulo…',
  'buscando título...',
  'buscando titulo...',
  'buscando canal…',
  'buscando canal...',
  'título indisponível',
  'titulo indisponivel',
]);

export function isMetadataPlaceholder(value) {
  return typeof value === 'string' && PLACEHOLDER_TEXTS.has(value.trim().toLowerCase());
}

// Texto aproveitável de título/canal: placeholder de carregamento e o
// texto honesto de "não resolveu" não são metadado e nunca são gravados.
export function cleanMetadataText(value, maxLength = 300) {
  if (typeof value !== 'string') return '';
  const text = value.trim().slice(0, maxLength);
  return isMetadataPlaceholder(text) ? '' : text;
}

export function entryVideoId(entry) {
  if (!entry || typeof entry !== 'object') return '';
  if (typeof entry.videoId === 'string' && /^[\w-]{6,20}$/.test(entry.videoId)) return entry.videoId;
  const source = typeof entry.source === 'string' ? entry.source : '';
  const match = source.match(/(?:[?&]v=|youtu\.be\/|shorts\/|embed\/)([\w-]{6,20})/);
  return match ? match[1] : '';
}

// Item de vídeo ainda sem título ou canal de verdade precisa de busca.
// Capa sozinha não conta: ela é derivada do videoId.
export function needsMetadata(entry) {
  if (!entry || entry.kind === 'playlist') return false;
  if (!entryVideoId(entry)) return false;
  return !cleanMetadataText(entry.title) || !cleanMetadataText(entry.artist);
}

// Preenche só campos vazios (ou placeholder) de uma entry com metadados
// resolvidos. Título/canal que já existem nunca são sobrescritos — quem
// resolveu primeiro (host, ouvinte ou player) manda. Devolve se mudou.
export function mergeEntryMetadata(entry, metadata) {
  if (!entry || !metadata || typeof metadata !== 'object') return false;
  let changed = false;
  const title = cleanMetadataText(metadata.title, 300);
  const artist = cleanMetadataText(metadata.artist, 200);
  const thumbnail = typeof metadata.thumbnail === 'string' ? metadata.thumbnail.trim().slice(0, 500) : '';
  if (!cleanMetadataText(entry.title) && title) { entry.title = title; changed = true; }
  if (!cleanMetadataText(entry.artist) && artist) { entry.artist = artist; changed = true; }
  if (thumbnail && entry.thumbnail !== thumbnail && (!entry.thumbnail || entry.thumbnail.includes('/hqdefault.jpg'))) {
    entry.thumbnail = thumbnail;
    changed = true;
  }
  const duration = Number(metadata.durationSeconds);
  if (!entry.durationSeconds && Number.isFinite(duration) && duration > 0) {
    entry.durationSeconds = Math.round(duration);
    changed = true;
  }
  return changed;
}

// Mescla metadados resolvidos (por queueId) na fila compartilhada da sala
// sem tocar em ordem, índice, reações ou sugestões: só completa título,
// canal e capa de itens que ainda estavam vazios. Devolve a fila nova e
// se algo mudou — é o que o host grava de volta para todos verem.
export function mergeDjQueueMetadata(queue, resolvedByQueueId) {
  const resolved = resolvedByQueueId instanceof Map
    ? resolvedByQueueId
    : new Map(Object.entries(resolvedByQueueId || {}));
  let changed = false;
  const nextQueue = (Array.isArray(queue) ? queue : []).map((entry) => {
    const metadata = entry?.queueId ? resolved.get(entry.queueId) : null;
    if (!metadata) return entry;
    const next = { ...entry };
    if (mergeEntryMetadata(next, metadata)) changed = true;
    return next;
  });
  return { queue: nextQueue, changed };
}

// Texto de exibição: buscando enquanto ainda há tentativas; depois de
// esgotar, texto honesto em vez de "Buscando…" para sempre.
export function metadataDisplayTitle(entry, exhausted = false) {
  const title = cleanMetadataText(entry?.title);
  if (title) return title;
  if (entry?.kind === 'playlist') return 'Playlist sem título';
  return exhausted ? 'Título indisponível' : 'Buscando título…';
}

export function metadataDisplayArtist(entry, exhausted = false) {
  const artist = cleanMetadataText(entry?.artist);
  if (artist) return artist;
  if (entry?.kind === 'playlist') return 'Playlist externa';
  return exhausted ? 'YouTube' : 'Buscando canal…';
}
