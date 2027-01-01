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
} from './playback-policy.js?v=20270101-7';

export const VISITOR_QUEUE_LIMIT = 3;
export const MAX_DUPLICATE_LINKS = 1;

export function canAddQueueEntry(isAuthenticated, queueLength) {
  if (isAuthenticated) return true;
  return Number.isFinite(queueLength) && queueLength < VISITOR_QUEUE_LIMIT;
}

/**
 * Reduz uma fila ao limite de visitante sem interromper a faixa atual.
 *
 * Se currentQueueId estiver na fila, ele é mantido e os lugares restantes
 * são preenchidos primeiro pelos próximos itens e, se eles acabarem, pelos
 * itens anteriores mais próximos. O resultado preserva a ordem original da
 * fila, para anterior/próxima continuarem fazendo sentido. Sem faixa atual
 * válida, ficam os primeiros itens.
 */
export function trimQueueToVisitorLimit(queue, currentQueueId = '', limit = VISITOR_QUEUE_LIMIT) {
  if (!Array.isArray(queue)) return [];
  const normalizedLimit = Number.isFinite(limit) && limit >= 0
    ? Math.floor(limit)
    : VISITOR_QUEUE_LIMIT;
  if (queue.length <= normalizedLimit) return [...queue];
  if (normalizedLimit === 0) return [];

  const currentIndex = queue.findIndex((entry) => entry?.queueId === currentQueueId);
  if (currentIndex < 0) return queue.slice(0, normalizedLimit);

  const selectedIndexes = new Set([currentIndex]);
  for (let index = currentIndex + 1; index < queue.length && selectedIndexes.size < normalizedLimit; index += 1) {
    selectedIndexes.add(index);
  }
  for (let index = currentIndex - 1; index >= 0 && selectedIndexes.size < normalizedLimit; index -= 1) {
    selectedIndexes.add(index);
  }
  return queue.filter((_, index) => selectedIndexes.has(index));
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
