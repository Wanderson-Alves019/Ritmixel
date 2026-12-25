import { getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { hasCurrentPrivacyConsent, isValidRankingYear, RITMIXEL_ID_PATTERN, safeNonNegativeInteger, VIDEO_ID_PATTERN } from '../ranking-core.js';
import { applyVideoCountCheckpoint } from '../ranking-store.js';

if (!process.argv.includes('--confirm')) {
  console.error('Backfill não iniciado. Revise TOP10-GLOBAL-SETUP.md e reexecute com --confirm somente após aprovar a importação das estatísticas existentes.');
  process.exit(2);
}

if (getApps().length === 0) initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'cavaleiro-1812e' });
const db = getFirestore();
const userRefs = await db.collection('users').listDocuments();
let processedVideos = 0;
let changedRows = 0;
let skippedForConsent = 0;

for (const userRef of userRefs) {
  if (!RITMIXEL_ID_PATTERN.test(userRef.id)) continue;
  const profileSnapshot = await userRef.get();
  if (!profileSnapshot.exists || !hasCurrentPrivacyConsent(profileSnapshot.data())) {
    skippedForConsent += 1;
    continue;
  }
  const yearlyStats = await userRef.collection('listeningStats').get();
  for (const statsSnapshot of yearlyStats.docs) {
    const year = statsSnapshot.id;
    if (!isValidRankingYear(year)) continue;
    const stats = statsSnapshot.data();
    const trackCounts = stats.trackCounts && typeof stats.trackCounts === 'object' && !Array.isArray(stats.trackCounts)
      ? stats.trackCounts
      : {};

    for (const [videoId, rawCount] of Object.entries(trackCounts)) {
      const targetCount = safeNonNegativeInteger(rawCount);
      if (!VIDEO_ID_PATTERN.test(videoId) || targetCount < 1) continue;
      processedVideos += 1;
      const updated = await applyVideoCountCheckpoint({
        db,
        fieldValue: FieldValue,
        serverTimestamp: FieldValue.serverTimestamp,
        ownerId: userRef.id,
        year,
        videoId,
        targetCount,
        metadata: stats.trackInfo?.[videoId] || {},
      });
      if (updated) changedRows += 1;
    }
  }
}

console.log(`Backfill finalizado. Vídeos examinados: ${processedVideos}. Checkpoints atualizados: ${changedRows}. Contas sem aceite atual ignoradas: ${skippedForConsent}. Nenhum ID de usuário foi incluído nos totais públicos.`);
