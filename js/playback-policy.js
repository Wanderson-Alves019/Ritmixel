const VIDEO_ID_PATTERN = /^[\w-]{6,20}$/;
const PLAYLIST_ID_PATTERN = /^[\w-]{6,128}$/;

export function isPlayableQueueEntry(entry) {
  if (!entry || typeof entry !== 'object' || typeof entry.queueId !== 'string' || !entry.queueId) return false;
  if (entry.kind === 'video') return typeof entry.videoId === 'string' && VIDEO_ID_PATTERN.test(entry.videoId);
  if (entry.kind === 'playlist') return typeof entry.playlistId === 'string' && PLAYLIST_ID_PATTERN.test(entry.playlistId);
  return false;
}

export function canCountListeningTime({ entry, isPlaying, matchesQueue } = {}) {
  return isPlayableQueueEntry(entry) && Boolean(isPlaying) && matchesQueue === true;
}
