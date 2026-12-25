import { createHash } from 'node:crypto';

export const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;
export const RITMIXEL_ID_PATTERN = /^RIT-[2-9A-HJ-NP-Z]{6}$/;
export const REQUIRED_PRIVACY_VERSION = '2026-12-24-v3';

export function hasCurrentPrivacyConsent(profileData) {
  return profileData?.privacyVersion === REQUIRED_PRIVACY_VERSION;
}

export function isValidRankingYear(value) {
  return typeof value === 'string' && /^20\d{2}$/.test(value);
}

export function safeNonNegativeInteger(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : 0;
}

export function cleanRankingText(value, maxLength, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const text = value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
  return text || fallback;
}

export function cleanRankingMetadata(trackInfo, videoId) {
  const info = trackInfo && typeof trackInfo === 'object' && !Array.isArray(trackInfo) ? trackInfo : {};
  return {
    videoId,
    title: cleanRankingText(info.title, 160, 'Vídeo do YouTube'),
    artist: cleanRankingText(info.artist, 120),
  };
}

/**
 * Aceita somente uma reprodução individual por gravação: videoPlays e um
 * único trackCounts[videoId] devem aumentar exatamente em 1 na mesma escrita.
 * A verificação também descarta mudanças só de escuta/metadados e updates em lote.
 */
export function getSingleVideoPlaybackDelta(beforeData, afterData) {
  if (!afterData || typeof afterData !== 'object' || Array.isArray(afterData)) return null;
  const before = beforeData && typeof beforeData === 'object' ? beforeData : {};
  const oldCounts = before.trackCounts && typeof before.trackCounts === 'object' && !Array.isArray(before.trackCounts)
    ? before.trackCounts
    : {};
  const newCounts = afterData.trackCounts && typeof afterData.trackCounts === 'object' && !Array.isArray(afterData.trackCounts)
    ? afterData.trackCounts
    : {};

  const changedCounts = Object.entries(newCounts).flatMap(([videoId, rawCount]) => {
    const nextCount = Number(rawCount);
    const previousCount = Number(oldCounts[videoId] || 0);
    if (!Number.isSafeInteger(nextCount) || nextCount < 0 || !Number.isSafeInteger(previousCount) || previousCount < 0) return [];
    const delta = nextCount - previousCount;
    return delta > 0 ? [{ videoId, nextCount, delta }] : [];
  });
  const playsDelta = safeNonNegativeInteger(afterData.videoPlays) - safeNonNegativeInteger(before.videoPlays);

  if (playsDelta !== 1 || changedCounts.length !== 1) return null;
  const [change] = changedCounts;
  if (!VIDEO_ID_PATTERN.test(change.videoId) || change.delta !== 1) return null;

  return {
    videoId: change.videoId,
    targetCount: change.nextCount,
    metadata: cleanRankingMetadata(afterData.trackInfo?.[change.videoId], change.videoId),
  };
}

export function makePrivateLedgerId(ownerId, year, videoId) {
  return createHash('sha256').update(`${ownerId}\u0000${year}\u0000${videoId}`).digest('hex');
}
