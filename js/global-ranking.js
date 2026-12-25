export const GLOBAL_RANKING_PRIVACY_VERSION = '2026-12-24-v3';

export function hasCurrentGlobalRankingConsent(profile) {
  return profile?.privacyVersion === GLOBAL_RANKING_PRIVACY_VERSION;
}

export function isValidGlobalVideoId(videoId) {
  return /^[A-Za-z0-9_-]{6,20}$/.test(String(videoId || ''));
}

export function isValidGlobalRankingYear(year) {
  return /^20[0-9]{2}$/.test(String(year));
}

export function normalizeGlobalRankingTrack(track, videoId) {
  const title = String(track?.title || 'Vídeo do YouTube').trim().slice(0, 160) || 'Vídeo do YouTube';
  const artist = String(track?.artist || '').trim().slice(0, 120);
  return { videoId: String(videoId), title, artist };
}
