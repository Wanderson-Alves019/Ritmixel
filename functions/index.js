import { initializeApp, getApps } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { getSingleVideoPlaybackDelta, hasCurrentPrivacyConsent, isValidRankingYear, RITMIXEL_ID_PATTERN } from './ranking-core.js';
import { applyVideoCountCheckpoint } from './ranking-store.js';

if (getApps().length === 0) initializeApp();
const db = getFirestore();
// Confirme a localização do Firestore do projeto antes do deploy; configure
// FUNCTION_REGION com a mesma região quando ela não for us-central1.
const functionRegion = process.env.FUNCTION_REGION || 'us-central1';

export const aggregateGlobalVideoRankings = onDocumentWritten({
  document: 'users/{ownerId}/listeningStats/{year}',
  region: functionRegion,
}, async (event) => {
  const { ownerId, year } = event.params;
  if (!RITMIXEL_ID_PATTERN.test(ownerId) || !isValidRankingYear(year)) return;
  const profileSnapshot = await db.collection('users').doc(ownerId).get();
  if (!profileSnapshot.exists || !hasCurrentPrivacyConsent(profileSnapshot.data())) return;
  if (!event.data?.after?.exists) return;

  const before = event.data.before?.exists ? event.data.before.data() : {};
  const after = event.data.after.data();
  const playback = getSingleVideoPlaybackDelta(before, after);
  if (!playback) return;

  await applyVideoCountCheckpoint({
    db,
    fieldValue: FieldValue,
    serverTimestamp: FieldValue.serverTimestamp,
    ownerId,
    year,
    videoId: playback.videoId,
    targetCount: playback.targetCount,
    metadata: playback.metadata,
  });
});
