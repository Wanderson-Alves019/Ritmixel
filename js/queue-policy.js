export const VISITOR_QUEUE_LIMIT = 3;
export const MAX_DUPLICATE_LINKS = 1;

export function canAddQueueEntry(isAuthenticated, queueLength) {
  return Boolean(isAuthenticated) || queueLength < VISITOR_QUEUE_LIMIT;
}

export function linkIdentity(entry) {
  if (!entry || typeof entry !== 'object') return '';
  if (entry.kind === 'video' && typeof entry.videoId === 'string' && entry.videoId) {
    return `video:${entry.videoId}`;
  }
  if (entry.kind === 'playlist' && typeof entry.playlistId === 'string' && entry.playlistId) {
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
  return countDuplicateLinks(queue, candidate) < maximum;
}

export function isLinkInQueue(queue, candidate) {
  return countDuplicateLinks(queue, candidate) > 0;
}
