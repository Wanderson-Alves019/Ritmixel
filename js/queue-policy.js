// Políticas puras da fila local: limite de visitante e duplicidade de links.
//
// Semântica existente preservada para entradas válidas:
// - visitante mantém até VISITOR_QUEUE_LIMIT itens; autenticado, sem limite;
// - cada link pode entrar no máximo MAX_DUPLICATE_LINKS vez(es) na fila.
// Endurecimento: ids fora do formato do YouTube não formam identidade de
// link (antes qualquer string não vazia contava), e valores não numéricos
// de queueLength/maximum caem para o comportamento seguro documentado.

import {
  isValidPlaylistId,
  isValidVideoId,
  sanitizeQueueEntries,
} from './playback-policy.js';

export const VISITOR_QUEUE_LIMIT = 3;
export const MAX_DUPLICATE_LINKS = 1;

export function canAddQueueEntry(isAuthenticated, queueLength) {
  if (isAuthenticated) return true;
  return Number.isFinite(queueLength) && queueLength < VISITOR_QUEUE_LIMIT;
}

export function linkIdentity(entry) {
  if (!entry || typeof entry !== 'object') return '';
  if (entry.kind === 'video' && isValidVideoId(entry.videoId)) {
    return `video:${entry.videoId}`;
  }
  if (entry.kind === 'playlist' && isValidPlaylistId(entry.playlistId)) {
    return `playlist:${entry.playlistId}`;
  }
  return '';
}

export function countDuplicateLinks(queue, candidate) {
  const identity = linkIdentity(candidate);
  if (!identity || !Array.isArray(queue)) return 0;
  return queue.reduce((count, entry) => count + (linkIdentity(entry) === identity ? 1 : 0), 0);
}

export function canAddDuplicateLink(queue, candidate, maximum = MAX_DUPLICATE_LINKS) {
  const limit = Number.isFinite(maximum) && maximum >= 0 ? maximum : MAX_DUPLICATE_LINKS;
  return countDuplicateLinks(queue, candidate) < limit;
}

export function isLinkInQueue(queue, candidate) {
  return countDuplicateLinks(queue, candidate) > 0;
}

/**
 * Valida a fila restaurada (ex.: JSON do localStorage) antes de usá-la:
 * descarta itens não reproduzíveis, regenera queueIds ausentes/inválidos/
 * duplicados e normaliza title/artist/source/thumbnail/addedAt.
 * Links duplicados são mantidos, salvo options.dedupeLinks === true.
 * Aceita as mesmas options de sanitizeQueueEntries (playback-policy.js):
 * { generateId, allowPlaylist, now, dedupeLinks }.
 */
export function sanitizeRestoredQueue(entries, options = {}) {
  return sanitizeQueueEntries(entries, { ...options, idField: 'queueId' });
}
