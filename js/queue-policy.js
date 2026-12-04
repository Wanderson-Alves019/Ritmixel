export const VISITOR_QUEUE_LIMIT = 3;

export function canAddQueueEntry(isAuthenticated, queueLength) {
  return Boolean(isAuthenticated) || queueLength < VISITOR_QUEUE_LIMIT;
}
