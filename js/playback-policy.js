// Políticas puras de reprodução e sanitização de itens da fila.
//
// Este módulo não acessa DOM, rede nem localStorage: pode ser importado em
// Node para testes. Geração de id e relógio são injetáveis via options.

const VIDEO_ID_PATTERN = /^[\w-]{6,20}$/;
const PLAYLIST_ID_PATTERN = /^[\w-]{6,128}$/;
// Ids de fila/track gerados pelo app são UUIDs ou "<timestamp>-<sufixo>".
const ENTRY_ID_PATTERN = /^[\w-]{1,128}$/;
// Miniaturas aceitas: mesmas origens já usadas por youtube-metadata.js
// (*.ytimg.com) e pelo cadastro de itens de playlist (img.youtube.com).
const THUMBNAIL_PATTERN = /^https:\/\/(?:[^/]+\.)?(?:ytimg\.com|youtube\.com)\//i;

const TITLE_LIMIT = 160;
const ARTIST_LIMIT = 120;
const SOURCE_LIMIT = 500;
const METADATA_VALUE_LIMIT = 500;
const METADATA_ENTRY_LIMIT = 20;

export function isValidVideoId(value) {
  return typeof value === 'string' && VIDEO_ID_PATTERN.test(value);
}

export function isValidPlaylistId(value) {
  return typeof value === 'string' && PLAYLIST_ID_PATTERN.test(value);
}

export function isPlayableQueueEntry(entry) {
  if (!entry || typeof entry !== 'object' || typeof entry.queueId !== 'string' || !entry.queueId) return false;
  if (entry.kind === 'video') return isValidVideoId(entry.videoId);
  if (entry.kind === 'playlist') return isValidPlaylistId(entry.playlistId);
  return false;
}

export function canCountListeningTime({ entry, isPlaying, matchesQueue } = {}) {
  return isPlayableQueueEntry(entry) && Boolean(isPlaying) && matchesQueue === true;
}

function cleanText(value, limit) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function cleanEntryId(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return ENTRY_ID_PATTERN.test(trimmed) ? trimmed : '';
}

function defaultGenerateId() {
  return globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function resolveNow(now) {
  const value = typeof now === 'function' ? now() : now;
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : Date.now();
}

function cleanSource(entry) {
  const source = cleanText(entry.source, SOURCE_LIMIT);
  if (/^https?:\/\//i.test(source)) return source;
  // Sem fonte utilizável, sintetiza a URL canônica para metadados/favoritos
  // continuarem funcionando a partir do id validado.
  if (entry.kind === 'video') return `https://www.youtube.com/watch?v=${encodeURIComponent(entry.videoId)}`;
  return `https://www.youtube.com/playlist?list=${encodeURIComponent(entry.playlistId)}`;
}

function cleanThumbnail(entry) {
  const thumbnail = cleanText(entry.thumbnail, SOURCE_LIMIT);
  if (THUMBNAIL_PATTERN.test(thumbnail)) return thumbnail;
  if (entry.kind === 'video') {
    return `https://i.ytimg.com/vi/${encodeURIComponent(entry.videoId)}/hqdefault.jpg`;
  }
  return '';
}

function cleanMetadata(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const entries = Object.entries(value)
    .filter(([, item]) => typeof item === 'string')
    .slice(0, METADATA_ENTRY_LIMIT)
    .map(([key, item]) => [key.slice(0, 80), item.slice(0, METADATA_VALUE_LIMIT)]);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/**
 * Sanitiza um item restaurado (localStorage, playlist, fita) para a forma
 * canônica usada pelo player. Retorna uma cópia nova ou null se o item não
 * for reproduzível. Campos desconhecidos são descartados; title/artist/
 * source/thumbnail/addedAt/metadata/durationSeconds/trackId são preservados
 * quando válidos.
 *
 * options:
 * - idField: 'queueId' (padrão) ou 'trackId' (itens de playlist).
 * - generateId: função para gerar id quando ausente/inválido/duplicado.
 *   Padrão: crypto.randomUUID com fallback. Passe null para descartar o
 *   item em vez de regenerar o id.
 * - allowPlaylist: false rejeita kind 'playlist' (playlists Ritmixel comuns
 *   só aceitam vídeos; Favoritos aceita playlists do YouTube).
 * - now: número ou função, usado só quando addedAt está ausente/inválido.
 */
export function sanitizePlaybackEntry(entry, options = {}) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const idField = options.idField === 'trackId' ? 'trackId' : 'queueId';
  const allowPlaylist = options.allowPlaylist !== false;

  let kind;
  let videoId = '';
  let playlistId = '';
  if (entry.kind === 'video' && isValidVideoId(entry.videoId)) {
    kind = 'video';
    videoId = entry.videoId;
  } else if (entry.kind === 'playlist' && allowPlaylist && isValidPlaylistId(entry.playlistId)) {
    kind = 'playlist';
    playlistId = entry.playlistId;
  } else {
    return null;
  }

  let id = cleanEntryId(entry[idField]);
  if (!id) {
    if (options.generateId === null) return null;
    const generateId = typeof options.generateId === 'function' ? options.generateId : defaultGenerateId;
    try {
      id = cleanEntryId(generateId());
    } catch {
      id = '';
    }
    if (!id) return null;
  }

  const base = { kind, videoId, playlistId, source: entry.source, thumbnail: entry.thumbnail };
  const sanitized = {
    [idField]: id,
    kind,
    videoId,
    playlistId,
    title: cleanText(entry.title, TITLE_LIMIT),
    artist: cleanText(entry.artist, ARTIST_LIMIT),
    source: cleanSource(base),
    thumbnail: cleanThumbnail(base),
    addedAt: Number.isFinite(entry.addedAt) && entry.addedAt > 0
      ? Math.floor(entry.addedAt)
      : resolveNow(options.now),
  };

  // Preserva o outro id quando válido (ex.: item de playlist espalhado na
  // fila mantém trackId; item da fila favoritado mantém queueId).
  const otherIdField = idField === 'queueId' ? 'trackId' : 'queueId';
  const otherId = cleanEntryId(entry[otherIdField]);
  if (otherId) sanitized[otherIdField] = otherId;

  const metadata = cleanMetadata(entry.metadata);
  if (metadata) sanitized.metadata = metadata;

  if (Number.isFinite(entry.durationSeconds) && entry.durationSeconds >= 0) {
    sanitized.durationSeconds = entry.durationSeconds;
  }

  return sanitized;
}

/** Atalho para itens da fila (idField 'queueId'). Ver sanitizePlaybackEntry. */
export function sanitizeQueueEntry(entry, options = {}) {
  return sanitizePlaybackEntry(entry, { ...options, idField: 'queueId' });
}

/**
 * Sanitiza uma lista restaurada, descartando itens inválidos.
 * Ids duplicados são regenerados (ou o item é descartado se
 * options.generateId === null), pois a fila localiza itens pelo id.
 * Links duplicados são mantidos por padrão — a regra de duplicidade na
 * adição (queue-policy) não muda; passe options.dedupeLinks === true para
 * manter só a primeira ocorrência de cada vídeo/playlist.
 */
export function sanitizeQueueEntries(entries, options = {}) {
  if (!Array.isArray(entries)) return [];
  const idField = options.idField === 'trackId' ? 'trackId' : 'queueId';
  const seenIds = new Set();
  const seenLinks = new Set();
  const result = [];

  for (const entry of entries) {
    let sanitized = sanitizePlaybackEntry(entry, options);
    if (!sanitized) continue;

    if (seenIds.has(sanitized[idField])) {
      if (options.generateId === null) continue;
      sanitized = sanitizePlaybackEntry({ ...entry, [idField]: '' }, options);
      if (!sanitized || seenIds.has(sanitized[idField])) continue;
    }

    if (options.dedupeLinks === true) {
      const identity = sanitized.kind === 'video'
        ? `video:${sanitized.videoId}`
        : `playlist:${sanitized.playlistId}`;
      if (seenLinks.has(identity)) continue;
      seenLinks.add(identity);
    }

    seenIds.add(sanitized[idField]);
    result.push(sanitized);
  }

  return result;
}
