import { cleanRankingMetadata, isValidRankingYear, makePrivateLedgerId, safeNonNegativeInteger, VIDEO_ID_PATTERN } from './ranking-core.js';

export async function applyVideoCountCheckpoint({ db, fieldValue, serverTimestamp, ownerId, year, videoId, targetCount, metadata = {} }) {
  const normalizedYear = String(year);
  const normalizedTarget = Number(targetCount);
  if (!isValidRankingYear(normalizedYear) || !VIDEO_ID_PATTERN.test(videoId || '')
      || !Number.isSafeInteger(normalizedTarget) || normalizedTarget < 1) return false;

  const ledgerId = makePrivateLedgerId(ownerId, normalizedYear, videoId);
  const ledgerRef = db.collection('globalVideoRankingLedger').doc(ledgerId);
  const safeMetadata = cleanRankingMetadata(metadata, videoId);

  return db.runTransaction(async (transaction) => {
    const ledgerSnapshot = await transaction.get(ledgerRef);
    const processedCount = safeNonNegativeInteger(ledgerSnapshot.data()?.processedCount);
    if (normalizedTarget <= processedCount) return false;

    const delta = normalizedTarget - processedCount;
    transaction.set(ledgerRef, {
      processedCount: normalizedTarget,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    for (const period of [normalizedYear, 'all-time']) {
      const rankingRef = db.collection('globalVideoRankings').doc(period).collection('videos').doc(videoId);
      transaction.set(rankingRef, {
        ...safeMetadata,
        playCount: fieldValue.increment(delta),
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
    return true;
  });
}
