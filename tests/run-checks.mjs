// Verificações leves, sem dependências: node tests/run-checks.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { canAddQueueEntry, canAddDuplicateLink, sanitizeRestoredQueue, trimQueueToVisitorLimit, VISITOR_QUEUE_LIMIT } from '../js/queue-policy.js';
import { isPlayableQueueEntry, sanitizeQueueEntries } from '../js/playback-policy.js';
import { parseYouTubeLink, isUnavailableErrorCode, YOUTUBE_API_RETRY_POLICY, youtubeApiRetryDelayMs } from '../js/youtube-player.js';
import { getComparisonValues } from '../js/retrospective-metrics.js';
import { splitListeningInterval, buildAnnualListeningComparison } from '../js/listening-interval.js';
import { sanitizeRadioPrefs, mergeRadioPrefs, canUseRadioFavorites, resolveRadioFilter, assignRadioStationColors, RADIO_COLOR_SEQUENCE } from '../js/radio-data.js';
import { serializeCurrentListening, buildRadioCurrentListening, currentListeningAction, isRadioListening, isInvisibleMode, shouldPublishCurrentListening } from '../js/current-listening.js';
import { FAVORITE_GENRES, FAVORITE_GENRE_GROUPS, isFavoriteGenre, canSaveFavoriteGenre } from '../js/favorite-genres.js';
import { shortcutAction, isTypingTarget, canSuggestDjTrack, DJ_SUGGESTION_LIMIT, weekKeyFor, summarizeWeek, currentStreakDays, selectSurpriseTracks, summarizeRadioStats, aggregateFriendsWeeklyTop, deriveAchievements, sanitizePinnedTrack } from '../js/features-policy.js';
import { acceptsFriendRequests, canSendFriendRequest, canViewProfile, removeFriendId, sortFriendsFavoritesFirst, toggleFavoriteFriendId, filterFriendsBySearch, mutualFriendIds, sanitizeRitmixelIdList } from '../js/friendship-policy.js';
import { DJ_ROOM_MAX_PARTICIPANTS, DJ_ROOM_VIP_MAX_PARTICIPANTS, buildDjListeningPresence, canJoinDjRoom, canUseDjReaction, djCurrentQueueItemKey, djParticipantListeningLabel, djReactionTarget, djRoomLimit, djRoomLimitForHost, getDjQueueItemReaction, isVipDjReaction, pruneDjQueueReactions, removedDjQueueReactionKeys, resolveDjSharedQueueEntry, sanitizeDjListening, sanitizeDjRoomStats, summarizeDjQueueItemReactions, summarizeDjRoomStats } from '../js/dj-room-policy.js';
import { SPECIAL_AVATAR_IDS, canSaveDisplayName, canSeekLyrics, cleanLyricsQuery, currentLyricIndex, effectiveAvatar, isLyricsAdState, lyricsAdOffsetSeconds, lyricsSyncTime, isRadioSleepAllowed, isSpecialAvatarId, isVip, lyricsCandidateMatches, needsAvatarReset, parseLrc, resolveRadioSleepMinutes, pickRetrospectiveVideoFormat, retrospectiveArtworkAnimationFileName, retrospectiveArtworkAnimationSpec, retrospectiveExportSpec, retrospectiveExtraPages, retrospectiveVideoDurationMs, retrospectiveVideoFileName, retrospectiveVideoSpec, forcedRetrospectiveVideoFps, retrospective120DeviceSupport, retrospectiveVideo120Delivered, RETROSPECTIVE_GIF_FPS, RETROSPECTIVE_GIF_FRAME_DELAY_MS, RETROSPECTIVE_GIF_STAGE_FRAMES, RETROSPECTIVE_VIDEO_FPS, RETROSPECTIVE_VIDEO_FPS_TIERS, RETROSPECTIVE_VIDEO_TRANSITION_MS, nextRetrospectiveVideoFps, pickRetrospectiveVideoFps, retrospectiveVideoEstimatedBytes, selectLyricsCandidate, shouldApplyLyricsResponse, sortSuggestionsVipFirst, validateDisplayName, vipOptionsVisibility, vipTrackActionsVisibility, THEME_COLORS, DEFAULT_THEME_COLOR, isThemeColor, sanitizeThemeColor, effectiveThemeColor } from '../js/vip-policy.js';
import { decideProfileIdentity, isProfileNetworkError, profileIdentityError } from '../js/profile-identity-policy.js';
import { buildAnimatedWebP, buildApng } from '../js/animated-image.js';
import { getCassetteComingYear, getCassetteCurrentYear, getCassetteYears } from '../js/cassettes.js';
import { CAPSULE_PENDING_LIMIT_PER_PAIR, canDeleteCollabTape, capsuleCreationDecision, capsuleOpensAt, capsuleSlotId, capsuleState, canVoteCollabEntry, collabEntrySlotId, collabTapeDeletionEntryIds, derivePassport, deriveVinylShelf, freeCapsuleSlot, freeCollabSlot, passportUniverse, rankCollabEntries, sanitizeFeatureTrack, sanitizePassportSummary, sanitizeVinylShelf, validateCapsuleMessage } from '../js/social-features-policy.js';
import { METADATA_RETRY_POLICY, cleanMetadataText, isMetadataPlaceholder, mergeDjQueueMetadata, mergeEntryMetadata, metadataDisplayArtist, metadataDisplayTitle, metadataRetryDelayMs, needsMetadata } from '../js/metadata-policy.js';

let passed = 0;
function check(name, fn) { fn(); passed += 1; console.log(`ok - ${name}`); }

check('limite de visitante', () => {
  assert.equal(canAddQueueEntry(false, VISITOR_QUEUE_LIMIT - 1), true);
  assert.equal(canAddQueueEntry(false, VISITOR_QUEUE_LIMIT), false);
  assert.equal(canAddQueueEntry(true, 999), true);
});

check('corte da fila ao virar visitante', () => {
  const queue = ['a', 'b', 'c', 'd', 'e'].map((queueId) => ({ queueId }));
  const ids = (entries) => entries.map((entry) => entry.queueId);
  assert.deepEqual(ids(trimQueueToVisitorLimit(queue)), ['a', 'b', 'c']);
  assert.deepEqual(ids(trimQueueToVisitorLimit(queue, 'c')), ['c', 'd', 'e']);
  assert.deepEqual(ids(trimQueueToVisitorLimit(queue, 'd')), ['c', 'd', 'e']);
  assert.deepEqual(ids(trimQueueToVisitorLimit(queue, 'e')), ['c', 'd', 'e']);
  assert.deepEqual(ids(trimQueueToVisitorLimit(queue, 'ausente')), ['a', 'b', 'c']);
  assert.deepEqual(ids(trimQueueToVisitorLimit(queue.slice(0, 3), 'b')), ['a', 'b', 'c']);
  assert.deepEqual(trimQueueToVisitorLimit(queue, 'c', 0), []);
  assert.deepEqual(ids(trimQueueToVisitorLimit(queue, 'c', Number.NaN)), ['c', 'd', 'e']);
  assert.deepEqual(trimQueueToVisitorLimit('não é lista', 'c'), []);
});

check('sem confirmação para substituir a fila', () => {
  const appSource = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.equal(appSource.includes('Substituir sua fila atual'), false);
  // Confirmações não relacionadas continuam existindo.
  assert.equal(appSource.includes('Apagar a playlist'), true);
});

check('duplicidade de link', () => {
  const queue = [{ queueId: 'a', kind: 'video', videoId: 'dQw4w9WgXcQ' }];
  assert.equal(canAddDuplicateLink(queue, { kind: 'video', videoId: 'dQw4w9WgXcQ' }), false);
  assert.equal(canAddDuplicateLink(queue, { kind: 'video', videoId: 'e-ORhEE9VVg' }), true);
});

check('sanitização da fila restaurada', () => {
  const restored = sanitizeRestoredQueue([
    { queueId: 'ok-1', kind: 'video', videoId: 'dQw4w9WgXcQ', title: 'Faixa', source: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    { queueId: 'bad', kind: 'video', videoId: '!!' },
    null,
    'lixo',
  ]);
  assert.equal(restored.length, 1);
  assert.equal(isPlayableQueueEntry(restored[0]), true);
  assert.equal(sanitizeQueueEntries('não é lista').length, 0);
});

check('parse de links do YouTube', () => {
  assert.deepEqual(parseYouTubeLink('https://youtu.be/dQw4w9WgXcQ'), { kind: 'video', videoId: 'dQw4w9WgXcQ', playlistId: '', startSeconds: 0 });
  assert.equal(parseYouTubeLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90').startSeconds, 90);
  assert.equal(parseYouTubeLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ').kind, 'video');
  assert.equal(parseYouTubeLink('isto nao e um link'), null);
  assert.equal(parseYouTubeLink('https://exemplo.com/watch?v=dQw4w9WgXcQ'), null);
});

check('códigos de erro indisponível', () => {
  assert.equal(isUnavailableErrorCode(100), true);
  assert.equal(isUnavailableErrorCode(101), true);
  assert.equal(isUnavailableErrorCode(150), true);
  assert.equal(isUnavailableErrorCode(2), false);
});

check('comparação anual da retrospectiva', () => {
  const comparison = buildAnnualListeningComparison(2025, {
    currentYear: 2026,
    selectedStats: { videoPlays: 30, metricsCoverageStartDate: '2025-01-01' },
    previousStats: { videoPlays: 25, metricsCoverageStartDate: '2024-01-01' },
    listenSecondsByYear: { '2025': 120 * 60, '2024': 100 * 60 },
  });
  const values = getComparisonValues(comparison);
  assert.equal(values.currentMinutes, 120);
  assert.equal(values.currentPlays, 30);
  assert.equal(values.minutesDelta, 20);
  assert.equal(values.playsDelta, 5);
});

check('período da madrugada unificado (05h30 = madrugada)', () => {
  const start = new Date(2026, 0, 15, 5, 30, 0).getTime();
  const interval = splitListeningInterval(start, start + 60_000);
  const yearPeriods = interval.byPeriodByYear['2026'];
  assert.equal(yearPeriods.night, 60);
  assert.equal(yearPeriods.morning || 0, 0);
});

check('preferências de rádio sanitizadas', () => {
  const prefs = sanitizeRadioPrefs({
    favorites: ['camara-oficial', 'camara-oficial', '!!', 42, 'api-radio-usp'],
    lastStationId: 'senado-oficial',
    recent: [
      { stationId: 'camara-oficial', at: 100 },
      { stationId: 'camara-oficial', at: 200 },
      { stationId: '!!', at: 300 },
      { stationId: 'api-radio-mec', at: 'ontem' },
    ],
    volume: 2,
    filter: 'Publica',
    sleepMinutes: 45,
  });
  assert.deepEqual(prefs.favorites, ['camara-oficial', 'api-radio-usp']);
  assert.equal(prefs.lastStationId, 'senado-oficial');
  assert.deepEqual(prefs.recent, [{ stationId: 'camara-oficial', at: 200 }]);
  assert.equal(prefs.volume, 1);
  assert.equal(prefs.filter, 'Publica');
  assert.equal(prefs.sleepMinutes, 45); // preserva p/ VIP; resolve pelo badge
  assert.equal(sanitizeRadioPrefs(null).volume, 0.7);
  assert.equal(sanitizeRadioPrefs('lixo').filter, 'all');
});

check('mescla de preferências de rádio ao logar', () => {
  const merged = mergeRadioPrefs(
    { favorites: ['camara-oficial'], lastStationId: 'camara-oficial', recent: [{ stationId: 'camara-oficial', at: 10 }], volume: 0.3, filter: 'all', sleepMinutes: 15 },
    { favorites: ['senado-oficial'], lastStationId: '', recent: [{ stationId: 'senado-oficial', at: 20 }], volume: 0.9, filter: 'favorites', sleepMinutes: 30 },
  );
  // Favoritos são unidos; o restante vem da conta.
  assert.deepEqual([...merged.favorites].sort(), ['camara-oficial', 'senado-oficial']);
  assert.equal(merged.lastStationId, 'camara-oficial');
  assert.deepEqual(merged.recent.map((item) => item.stationId), ['senado-oficial', 'camara-oficial']);
  assert.equal(merged.volume, 0.9);
  assert.equal(merged.filter, 'favorites');
  assert.equal(merged.sleepMinutes, 30);
  // Sem documento na conta, vale o que está no aparelho.
  assert.equal(mergeRadioPrefs({ volume: 0.3 }, null).volume, 0.3);
});

check('favoritar rádio só logado', () => {
  assert.equal(canUseRadioFavorites(true), true);
  assert.equal(canUseRadioFavorites(false), false);
  assert.equal(canUseRadioFavorites(null), false);
  // Deslogado, a aba Favoritas cai para Todas; logado, ela vale.
  assert.equal(resolveRadioFilter('favorites', false), 'all');
  assert.equal(resolveRadioFilter('favorites', true), 'favorites');
  assert.equal(resolveRadioFilter('Publica', false), 'Publica');
  assert.equal(resolveRadioFilter('lixo', true), 'all');
});

check('uma cor de rádio para cada emissora', () => {
  const catalog = Array.from({ length: 15 }, (_, i) => ({ id: `estacao-${i}` }));
  const colored = assignRadioStationColors(catalog);
  // Sem cor repetida em vizinhas; repetição só depois de esgotar a paleta.
  for (let i = 1; i < colored.length; i += 1) assert.notEqual(colored[i].color, colored[i - 1].color);
  assert.equal(new Set(colored.slice(0, RADIO_COLOR_SEQUENCE.length).map((s) => s.color)).size, RADIO_COLOR_SEQUENCE.length);
  assert.equal(colored[0].color, 'laranja');
  assert.deepEqual(assignRadioStationColors('não é lista'), []);
});

check('ouvindo agora da rádio no perfil', () => {
  const listening = buildRadioCurrentListening(
    { id: 'camara-oficial', name: 'Rádio Câmara', subtitle: 'Câmara dos Deputados' },
    './assets/radio/radio-laranja.svg',
  );
  assert.equal(listening.kind, 'radio');
  assert.equal(listening.source, 'radio:camara-oficial');
  assert.equal(listening.thumbnail, './assets/radio/radio-laranja.svg');
  assert.equal(listening.videoId, '');
  // A serialização preserva o kind radio (não vira vídeo do YouTube).
  const serialized = serializeCurrentListening({ ...listening, videoId: 'lixo' });
  assert.equal(serialized.kind, 'radio');
  assert.equal(serialized.videoId, '');
  assert.equal(isRadioListening(serialized), true);
  // Música continua como antes.
  const music = serializeCurrentListening({ kind: 'video', source: 'https://youtu.be/x', title: 'Faixa', videoId: 'abc', isPlaying: true });
  assert.equal(music.kind, 'video');
  assert.equal(serializeCurrentListening({ kind: 'radio', source: 'radio:x', isPlaying: false }), null);
  assert.equal(buildRadioCurrentListening(null, ''), null);
});

check('botão +Rádio no lugar de +Fila', () => {
  const radio = { kind: 'radio', source: 'radio:senado-oficial' };
  assert.deepEqual(currentListeningAction(radio), { type: 'radio', label: '＋ Rádio', href: './radio.html' });
  assert.deepEqual(currentListeningAction(radio, 'public'), { type: 'radio', label: '＋ Rádio', href: './radio.html' });
  const music = { kind: 'video', source: 'https://youtu.be/x' };
  assert.equal(currentListeningAction(music).label, '＋ Fila');
  assert.equal(currentListeningAction(music, 'public').label, '＋ Adicionar na fila');
  assert.equal(currentListeningAction(null), null);
});

check('gêneros musicais favoritos ampliados', () => {
  // Valores antigos preservados exatamente (perfis salvos não quebram).
  for (const genre of ['', 'Pop', 'MPB', 'Rock', 'Rap e hip-hop', 'Indie', 'Eletrônica', 'Sertanejo', 'Trilhas sonoras', 'Outro']) {
    assert.equal(isFavoriteGenre(genre), true, genre);
  }
  assert.equal(new Set(FAVORITE_GENRES).size, FAVORITE_GENRES.length);
  assert.ok(FAVORITE_GENRES.length >= 35 && FAVORITE_GENRES.length <= 45);
  assert.equal(FAVORITE_GENRE_GROUPS.flatMap((group) => group.genres).length, FAVORITE_GENRES.length - 1);
  assert.equal(isFavoriteGenre('Samba'), true);
  assert.equal(isFavoriteGenre('gênero inventado'), false);
  // A lista das regras do Firestore é exatamente a do cliente.
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const block = rules.match(/function allowedGenre\(genre\) \{([\s\S]*?)\n    \}/);
  assert.ok(block, 'allowedGenre existe nas regras');
  const ruleGenres = [...block[1].matchAll(/'([^']*)'/g)].map((match) => match[1]);
  assert.deepEqual(ruleGenres, FAVORITE_GENRES);
});

check('botão salvar preferência só com mudança', () => {
  const ready = { profileLoaded: true, isSaving: false };
  assert.equal(canSaveFavoriteGenre('Pop', 'Pop', ready), false);
  assert.equal(canSaveFavoriteGenre('', '', ready), false);
  assert.equal(canSaveFavoriteGenre('Samba', 'Pop', ready), true);
  assert.equal(canSaveFavoriteGenre('', 'Pop', ready), true);
  assert.equal(canSaveFavoriteGenre('Samba', '', ready), true);
  assert.equal(canSaveFavoriteGenre('Samba', 'Pop', { profileLoaded: false, isSaving: false }), false);
  assert.equal(canSaveFavoriteGenre('Samba', 'Pop', { profileLoaded: true, isSaving: true }), false);
});


check('amizades: solicitações ativadas/desativadas e remover amigo', () => {
  // Campo ausente = ativado (padrão histórico).
  assert.equal(acceptsFriendRequests({}), true);
  assert.equal(acceptsFriendRequests({ acceptFriendRequests: true }), true);
  assert.equal(acceptsFriendRequests({ acceptFriendRequests: false }), false);
  assert.equal(acceptsFriendRequests(null), true);
  const me = 'RIT-ABC234';
  assert.equal(canSendFriendRequest({ target: { ritmixelId: 'RIT-XYZ789' }, myId: me, ownFriends: [] }).ok, true);
  assert.equal(canSendFriendRequest({ target: { ritmixelId: 'RIT-XYZ789', acceptFriendRequests: false }, myId: me, ownFriends: [] }).ok, false);
  assert.match(canSendFriendRequest({ target: { ritmixelId: 'RIT-XYZ789', acceptFriendRequests: false }, myId: me, ownFriends: [] }).reason, /desativou/);
  assert.equal(canSendFriendRequest({ target: { ritmixelId: me }, myId: me, ownFriends: [] }).ok, false);
  assert.equal(canSendFriendRequest({ target: { ritmixelId: 'RIT-XYZ789' }, myId: me, ownFriends: ['RIT-XYZ789'] }).ok, false);
  assert.equal(canSendFriendRequest({ target: null, myId: me, ownFriends: [] }).ok, false);
  assert.deepEqual(removeFriendId(['RIT-AAA111', 'RIT-BBB222', 'RIT-CCC333'], 'RIT-BBB222'), ['RIT-AAA111', 'RIT-CCC333']);
  assert.deepEqual(removeFriendId(['RIT-AAA111'], 'RIT-ZZZ999'), ['RIT-AAA111']);
  assert.deepEqual(removeFriendId('não é lista', 'RIT-AAA111'), []);
});

check('amizades 2: bloquear impede perfil e solicitação nos dois sentidos', () => {
  const me = 'RIT-ABC234';
  const other = 'RIT-XYZ789';
  // Quem foi bloqueado não vê o perfil e recebe a mensagem explícita.
  const blockedBy = canViewProfile({ ownProfile: {}, target: { ritmixelId: other, blockedUsers: [me] }, myId: me });
  assert.equal(blockedBy.ok, false);
  assert.match(blockedBy.reason, /bloqueou você/);
  assert.equal(blockedBy.relation, 'blocked-by-target');
  // Quem bloqueou também não abre o perfil do bloqueado sem desbloquear.
  const blockedTarget = canViewProfile({ ownProfile: { blockedUsers: [other] }, target: { ritmixelId: other }, myId: me });
  assert.equal(blockedTarget.ok, false);
  assert.match(blockedTarget.reason, /Você bloqueou/);
  assert.equal(canViewProfile({ ownProfile: {}, target: { ritmixelId: other }, myId: me }).ok, true);
  assert.equal(canViewProfile({ ownProfile: { blockedUsers: [me] }, target: { ritmixelId: me }, myId: me }).ok, true);
  // Solicitação recusada nos dois sentidos do bloqueio.
  assert.match(canSendFriendRequest({ target: { ritmixelId: other, blockedUsers: [me] }, myId: me, ownFriends: [], ownProfile: {} }).reason, /bloqueou você/);
  assert.match(canSendFriendRequest({ target: { ritmixelId: other }, myId: me, ownFriends: [], ownProfile: { blockedUsers: [other] } }).reason, /Você bloqueou/);
  assert.deepEqual(sanitizeRitmixelIdList([other, other, 'lixo', 42, me]), [other, me]);
});

check('amizades 2: favoritos no topo, busca e amigos em comum', () => {
  const friends = [
    { ritmixelId: 'RIT-AAA222', displayName: 'Ana' },
    { ritmixelId: 'RIT-BBB333', displayName: 'João Pedro' },
    { ritmixelId: 'RIT-CCC444', displayName: 'Maria' },
  ];
  assert.deepEqual(
    sortFriendsFavoritesFirst(friends, ['RIT-CCC444']).map((f) => f.ritmixelId),
    ['RIT-CCC444', 'RIT-AAA222', 'RIT-BBB333'],
  );
  assert.deepEqual(sortFriendsFavoritesFirst(friends, []).map((f) => f.ritmixelId), friends.map((f) => f.ritmixelId));
  assert.deepEqual(toggleFavoriteFriendId([], 'RIT-AAA222'), ['RIT-AAA222']);
  assert.deepEqual(toggleFavoriteFriendId(['RIT-AAA222'], 'RIT-AAA222'), []);
  // Busca por nome sem acento/caixa e por ID.
  assert.deepEqual(filterFriendsBySearch(friends, 'joao').map((f) => f.displayName), ['João Pedro']);
  assert.deepEqual(filterFriendsBySearch(friends, 'bbb333').map((f) => f.displayName), ['João Pedro']);
  assert.equal(filterFriendsBySearch(friends, '').length, 3);
  assert.equal(filterFriendsBySearch(friends, 'zzz').length, 0);
  // Interseção sem contar nenhum dos dois.
  assert.deepEqual(
    mutualFriendIds(['RIT-AAA222', 'RIT-BBB333', 'RIT-XYZ789'], ['RIT-BBB333', 'RIT-CCC444', 'RIT-ABC234'], 'RIT-ABC234', 'RIT-XYZ789'),
    ['RIT-BBB333'],
  );
  assert.deepEqual(mutualFriendIds([], ['RIT-BBB333'], 'RIT-ABC234', 'RIT-XYZ789'), []);
});

check('amizades 2: modo invisível não publica Ouvindo agora', () => {
  assert.equal(isInvisibleMode({}), false);
  assert.equal(isInvisibleMode({ invisibleMode: false }), false);
  assert.equal(isInvisibleMode({ invisibleMode: true }), true);
  assert.equal(shouldPublishCurrentListening({}), true);
  assert.equal(shouldPublishCurrentListening({ invisibleMode: true }), false);
  assert.equal(shouldPublishCurrentListening(null), false);
});

check('sala DJ: limite de 20 participantes com reconexão', () => {
  const full = Array.from({ length: DJ_ROOM_MAX_PARTICIPANTS }, (_, i) => `RIT-${String(i).padStart(6, '0')}`);
  assert.equal(DJ_ROOM_MAX_PARTICIPANTS, 20);
  assert.equal(canJoinDjRoom(full.slice(0, 19), 'RIT-NOVO22'), true);
  assert.equal(canJoinDjRoom(full, 'RIT-NOVO22'), false);
  // Quem já está dentro reconecta mesmo com a sala cheia.
  assert.equal(canJoinDjRoom(full, full[0]), true);
  assert.equal(canJoinDjRoom([...full, full[0]], full[0]), true);
  assert.equal(canJoinDjRoom([], 'RIT-NOVO22'), true);
  assert.equal(canJoinDjRoom(full, ''), false);
});

check('sala DJ: reações por música da fila em porcentagem', () => {
  const queue = [{ queueId: 'q1', title: 'A' }, { queueId: 'q2', title: 'B' }];
  const room = {
    queue,
    currentIndex: 0,
    queueReactions: {
      q1: { a: 'alegre', b: 'alegre', c: 'neutro', d: 'raiva', f: 'invalida' },
      q2: { a: 'triste' },
      q0: { e: 'triste' },
    },
    participants: {},
  };
  assert.equal(djCurrentQueueItemKey(room), 'q1');
  const summary = summarizeDjQueueItemReactions(room, 'q1');
  assert.equal(summary.total, 4);
  assert.deepEqual(summary.percentages, { alegre: 50, triste: 0, neutro: 25, raiva: 25, coroa: 0, fogo: 0, estrela: 0, diamante: 0 });
  assert.equal(getDjQueueItemReaction(room, 'q1', 'a'), 'alegre');
  // Trocar de faixa mostra as reações da outra música; voltar restaura.
  assert.equal(summarizeDjQueueItemReactions(room, djCurrentQueueItemKey({ ...room, currentIndex: 1 })).total, 1);
  assert.equal(summarizeDjQueueItemReactions(room, 'q1').total, 4);
  // Mesmo vídeo como outro item (outro queueId) começa sem reações.
  assert.equal(summarizeDjQueueItemReactions(room, 'q3').total, 0);
  // Sem votos: zeros, sem NaN. Arredondamento soma 100.
  assert.deepEqual(summarizeDjQueueItemReactions({}, 'q1').percentages, { alegre: 0, triste: 0, neutro: 0, raiva: 0, coroa: 0, fogo: 0, estrela: 0, diamante: 0 });
  const thirds = summarizeDjQueueItemReactions(
    { queueReactions: { q1: { a: 'alegre', b: 'triste', c: 'neutro' } } }, 'q1',
  );
  assert.equal(Object.values(thirds.percentages).reduce((sum, v) => sum + v, 0), 100);
  // Migração: reação antiga do participante conta no item dela, sem
  // duplicar quem já votou no formato novo.
  const legacy = {
    queue,
    queueReactions: { q1: { a: 'neutro' } },
    participants: {
      a: { reaction: { type: 'alegre', trackKey: 'q1' } },
      b: { reaction: { type: 'triste', trackKey: 'q1' } },
      c: { reaction: { type: 'raiva', trackKey: 'q9' } },
    },
  };
  const migrated = summarizeDjQueueItemReactions(legacy, 'q1');
  assert.equal(migrated.total, 2);
  assert.deepEqual(migrated.counts, { alegre: 0, triste: 1, neutro: 1, raiva: 0, coroa: 0, fogo: 0, estrela: 0, diamante: 0 });
});

check('sala DJ: remover item apaga só as reações dele', () => {
  const queue = [{ queueId: 'q1' }, { queueId: 'q2' }];
  const reactions = { q1: { a: 'alegre' }, q2: { b: 'triste' }, q0: { c: 'raiva' } };
  // Item q1 tirado da fila: some q1 (e o órfão q0), q2 fica intacto.
  assert.deepEqual(pruneDjQueueReactions(reactions, [queue[1]]), { q2: { b: 'triste' } });
  assert.deepEqual(removedDjQueueReactionKeys(reactions, [queue[1]]).sort(), ['q0', 'q1']);
  // Limpar a fila apaga todas as reações.
  assert.deepEqual(pruneDjQueueReactions(reactions, []), {});
  assert.deepEqual(removedDjQueueReactionKeys(reactions, []).sort(), ['q0', 'q1', 'q2']);
  // Fila igual: nada é apagado.
  assert.deepEqual(removedDjQueueReactionKeys(reactions, queue), ['q0']);
  assert.deepEqual(pruneDjQueueReactions(reactions, queue), { q1: { a: 'alegre' }, q2: { b: 'triste' } });
});


check('sala DJ: ouvinte reage e aparece na música que está ouvindo', () => {
  const queue = [
    { queueId: 'q1', videoId: 'video000001', title: "RM 'seoul'", artist: 'HYBE LABELS' },
    { queueId: 'q2', videoId: 'video000002', title: "I Ain't Worried", artist: 'OneRepublic' },
    { queueId: 'q3', videoId: 'video000002', title: "I Ain't Worried (de novo)", artist: 'OneRepublic' },
  ];
  // Sala ainda na música 1, ouvinte já na 2: alvo é a 2, não o currentIndex.
  const room = { queue, currentIndex: 0, queueReactions: { q1: { host: 'alegre' } }, participants: {} };
  const target = djReactionTarget(room, queue[1], 1);
  assert.equal(target.canReact, true);
  assert.equal(target.queueId, 'q2');
  assert.equal(summarizeDjQueueItemReactions(room, target.queueId).total, 0);
  // Sem queueId local, casa por videoId + posição entre repetições.
  assert.equal(resolveDjSharedQueueEntry(room, { videoId: 'video000002' }, 2)?.queueId, 'q3');
  assert.equal(resolveDjSharedQueueEntry(room, { videoId: 'video000002' }, -1), null);
  // Música fora da fila compartilhada não vota no item do currentIndex.
  const outside = djReactionTarget(room, { queueId: 'local1', videoId: 'video999999', title: 'Fora' }, 0);
  assert.equal(outside.canReact, false);
  assert.equal(outside.queueId, '');
  // Presença leva queueId/videoId reais; fora da fila, queueId vazio.
  const presence = buildDjListeningPresence(room, queue[1], { isPlaying: true, localIndex: 1 });
  assert.deepEqual(
    { queueId: presence.queueId, videoId: presence.videoId, title: presence.title },
    { queueId: 'q2', videoId: 'video000002', title: "I Ain't Worried" },
  );
  assert.equal(buildDjListeningPresence(room, { queueId: 'local1', videoId: 'video999999', title: 'Fora' }, {}).queueId, '');
  // Invisível não vaza identidade; presença antiga sem queueId exibe pelo título.
  assert.deepEqual(sanitizeDjListening({ hidden: true, queueId: 'q2', videoId: 'video000002', title: 'X' }),
    { hidden: true, queueId: '', videoId: '', title: '', artist: '', isPlaying: false });
  assert.match(djParticipantListeningLabel({ listening: { title: 'Antiga', artist: 'Alguém', isPlaying: true } }, room).text, /Antiga/);
  // Sem presença publicada, o cartão não inventa a música da sala.
  assert.equal(djParticipantListeningLabel({}, room).text, 'Nada tocando agora');
  assert.equal(djParticipantListeningLabel({ listening: { queueId: 'q2', title: '', isPlaying: true } }, room).text,
    "♪ Tocando: I Ain't Worried — OneRepublic");
});

check('atalhos: teclas do player e proteção ao digitar/modal/modificador', () => {
  assert.equal(shortcutAction({ key: ' ' }), 'play-pause');
  assert.equal(shortcutAction({ key: 'k' }), 'play-pause');
  assert.equal(shortcutAction({ key: 'j' }), 'previous');
  assert.equal(shortcutAction({ key: 'ArrowRight' }), 'next');
  assert.equal(shortcutAction({ key: 'ArrowUp' }), 'volume-up');
  assert.equal(shortcutAction({ key: 'm' }), 'mute');
  assert.equal(shortcutAction({ key: 'f' }), 'favorite');
  assert.equal(shortcutAction({ key: 'q' }), 'queue');
  assert.equal(shortcutAction({ key: '?' }), 'help');
  assert.equal(shortcutAction({ key: 'k' }, { typing: true }), null);
  assert.equal(shortcutAction({ key: 'k' }, { modalOpen: true }), null);
  assert.equal(shortcutAction({ key: 'k', ctrlKey: true }), null);
  assert.equal(shortcutAction({ key: 'k', metaKey: true }), null);
  assert.equal(shortcutAction({ key: 'k', repeat: true }), null);
  assert.equal(shortcutAction({ key: 'ArrowUp', repeat: true }), 'volume-up');
  assert.equal(isTypingTarget({ tagName: 'INPUT' }), true);
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isTypingTarget({ tagName: 'BUTTON' }), false);
});

check('sala DJ: sugestões até 5, DJ não sugere, duplicados avisam', () => {
  const room = {
    hostId: 'RIT-AAAAAA',
    memberIds: ['RIT-AAAAAA', 'RIT-BBBBBB'],
    queue: [{ queueId: 'q1', videoId: 'dQw4w9WgXcQ' }],
    suggestions: {},
  };
  assert.equal(canSuggestDjTrack(room, 'RIT-BBBBBB', 'aqz-KE-bpKQ').ok, true);
  assert.equal(canSuggestDjTrack(room, 'RIT-AAAAAA', 'aqz-KE-bpKQ').ok, false);
  assert.match(canSuggestDjTrack(room, 'RIT-AAAAAA', 'aqz-KE-bpKQ').reason, /DJ adiciona direto/);
  assert.equal(canSuggestDjTrack(room, 'RIT-CCCCCC', 'aqz-KE-bpKQ').ok, false);
  assert.match(canSuggestDjTrack(room, 'RIT-BBBBBB', 'dQw4w9WgXcQ').reason, /já está na fila/);
  const full = { ...room, suggestions: Object.fromEntries(Array.from({ length: DJ_SUGGESTION_LIMIT }, (_, i) => [`sugestao-${i}`,{
    videoId: `sugestao00${i}`, source: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', title: 'T', artist: '', thumbnail: '',
    suggestedBy: 'RIT-BBBBBB', suggestedByName: 'B', createdAtMs: i,
  }])) };
  assert.match(canSuggestDjTrack(full, 'RIT-BBBBBB', 'aqz-KE-bpKQ').reason, /5 sugestões/);
});

check('semana: segunda-feira, resumo e sequência', () => {
  // 2026-12-31 é quinta; a segunda dessa semana é 2026-12-28.
  assert.equal(weekKeyFor(new Date(2026, 11, 31)), '2026-12-28');
  assert.equal(weekKeyFor(new Date(2027, 0, 3)), '2026-12-28'); // domingo
  assert.equal(weekKeyFor(new Date(2027, 0, 4)), '2027-01-04'); // segunda
  const summary = summarizeWeek({
    weekKey: '2026-12-28',
    dailyListening: [
      { date: '2026-12-28', seconds: 3600 },
      { date: '2026-12-29', seconds: 1800 },
      { date: '2026-12-21', seconds: 9999 },
    ],
    weekly: { plays: 7, tracks: [
      { videoId: 'dQw4w9WgXcQ', title: 'A', artist: 'X', count: 5 },
      { videoId: 'aqz-KE-bpKQ', title: 'B', artist: 'X', count: 2 },
    ] },
  });
  assert.equal(summary.minutes, 90);
  assert.equal(summary.activeDays, 2);
  assert.equal(summary.topTrack.title, 'A');
  assert.equal(summary.topArtist.name, 'X');
  assert.equal(summarizeWeek({ weekKey: '2026-12-28', dailyListening: [], weekly: null }).hasData, false);
  assert.equal(currentStreakDays([
    { date: '2026-12-29', seconds: 600 },
    { date: '2026-12-30', seconds: 600 },
  ], new Date(2026, 11, 31)), 2);
});

check('surpreenda-me: sem duplicar fila e respeita limite', () => {
  const track = (n) => ({ videoId: `video${n}xxxxx`.slice(0, 11), title: `T${n}`, artist: 'A' });
  const { tracks, sources } = selectSurpriseTracks({
    pools: [
      { label: 'seus favoritos', tracks: [track(1), track(2), track(3)] },
      { label: 'o Top 10', tracks: [track(3), track(4), track(5)] },
    ],
    queue: [track(1)],
    limit: 3,
    random: () => 0.5,
  });
  assert.equal(tracks.length, 3);
  assert.ok(!tracks.some((item) => item.videoId === track(1).videoId));
  assert.equal(new Set(tracks.map((item) => item.videoId)).size, 3);
  assert.ok(sources.length >= 1);
  assert.equal(selectSurpriseTracks({ pools: [{ label: 'x', tracks: [track(9)] }], queue: [], limit: 0 }).tracks.length, 0);
});

check('rádio na retrospectiva: agregação e participação', () => {
  const radio = summarizeRadioStats({
    totalSeconds: 7200,
    stationSeconds: { camara: 5400, senado: 1800 },
    stationInfo: { camara: { name: 'Rádio Câmara', subtitle: 'Legislativo' }, senado: { name: 'Rádio Senado', subtitle: '' } },
  }, 3600);
  assert.equal(radio.minutes, 120);
  assert.equal(radio.topStation.name, 'Rádio Câmara');
  assert.equal(radio.topStation.percent, 75);
  assert.equal(radio.radioSharePercent, 67);
  assert.equal(summarizeRadioStats(null).hasData, false);
});

check('top da semana dos amigos: agrega só a semana atual', () => {
  const top = aggregateFriendsWeeklyTop([
    { displayName: 'Ana', weeklyTop: { weekKey: '2026-12-28', tracks: [
      { videoId: 'dQw4w9WgXcQ', title: 'A', artist: 'X', count: 3 },
      { videoId: 'aqz-KE-bpKQ', title: 'B', artist: 'Y', count: 1 },
    ] } },
    { displayName: 'Beto', weeklyTop: { weekKey: '2026-12-28', tracks: [
      { videoId: 'dQw4w9WgXcQ', title: 'A', artist: 'X', count: 2 },
    ] } },
    { displayName: 'Cris', weeklyTop: { weekKey: '2026-12-21', tracks: [
      { videoId: 'aqz-KE-bpKQ', title: 'B', artist: 'Y', count: 99 },
    ] } },
  ], '2026-12-28');
  assert.equal(top[0].title, 'A');
  assert.equal(top[0].count, 5);
  assert.deepEqual(top[0].listeners, ['Ana', 'Beto']);
  assert.equal(top[1].count, 1);
});

check('conquistas derivadas e música fixada sanitizada', () => {
  const achievements = deriveAchievements({
    videoPlays: 120, distinctVideos: 60, listenTotalSeconds: 36000, streakDays: 7,
    hasUsedDjRoom: true, friendCount: 3, radioFavoriteCount: 1,
    favoriteGenre: 'MPB', hasPinnedTrack: true, earnedIds: ['trinta-dias'],
  });
  const byId = Object.fromEntries(achievements.map((item) => [item.id, item]));
  assert.equal(byId['primeira-musica'].earned, true);
  assert.equal(byId['cem-reproducoes'].earned, true);
  assert.equal(byId['quinhentas-reproducoes'].remaining, 380);
  assert.equal(byId['dez-horas'].earned, true);
  assert.equal(byId['cinco-amigos'].remaining, 2);
  assert.equal(byId['trinta-dias'].earned, true); // já desbloqueada não volta atrás
  assert.equal(sanitizePinnedTrack({ videoId: 'dQw4w9WgXcQ', title: 'A', artist: 'X' }).source,
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(sanitizePinnedTrack({ videoId: 'curto', title: 'A' }), null);
  assert.equal(sanitizePinnedTrack({ videoId: 'dQw4w9WgXcQ', source: 'https://exemplo.com/x', title: 'A' }), null);
});

check('retry da API do YouTube: 3 tentativas com espera crescente e teto razoável', () => {
  assert.equal(YOUTUBE_API_RETRY_POLICY.attempts, 3);
  assert.equal(youtubeApiRetryDelayMs(1), 1000);
  assert.equal(youtubeApiRetryDelayMs(2), 3000);
  assert.equal(youtubeApiRetryDelayMs(3), 0); // última: sem nova espera
  assert.equal(youtubeApiRetryDelayMs(0), 0);
  assert.equal(youtubeApiRetryDelayMs('x'), 0);
  const worstCaseMs = YOUTUBE_API_RETRY_POLICY.attempts * YOUTUBE_API_RETRY_POLICY.timeoutMs
    + YOUTUBE_API_RETRY_POLICY.delaysMs.reduce((sum, delay) => sum + delay, 0);
  assert.ok(worstCaseMs <= 30000, `pior caso ${worstCaseMs}ms passa de 30s`);
  const playerSource = readFileSync(new URL('../js/youtube-player.js', import.meta.url), 'utf8');
  assert.equal(playerSource.includes("https://www.youtube.com/iframe_api"), true);
  assert.equal(playerSource.includes('youtube-api-load-failed'), true);
  const appSource = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.equal(appSource.includes('youtubeApiRetry'), true);
  assert.equal(appSource.includes('bloqueador de anúncios'), false); // texto vive no erro/aviso, não duplicado
});



check('identidade do perfil recupera antes de criar', () => {
  assert.deepEqual(
    decideProfileIdentity({ indexExists: true, indexId: 'RIT-ABC234', legacyExists: true, legacyUidMatches: true, legacyId: 'RIT-XYZ789' }),
    { action: 'use-index', ritmixelId: 'RIT-ABC234' },
  );
  assert.deepEqual(
    decideProfileIdentity({ legacyExists: true, legacyUidMatches: true, legacyId: 'RIT-XYZ789' }),
    { action: 'adopt-legacy', ritmixelId: 'RIT-XYZ789' },
  );
  assert.deepEqual(
    decideProfileIdentity({ indexExists: true, indexId: 'quebrado', legacyExists: true, legacyUidMatches: true, legacyId: 'RIT-XYZ789' }),
    { action: 'repair-index-from-legacy', ritmixelId: 'RIT-XYZ789' },
  );
  assert.equal(decideProfileIdentity({ indexExists: true, indexId: 'quebrado' }).action, 'repair-invalid-index-with-candidate');
  assert.equal(decideProfileIdentity({ legacyExists: true, legacyUidMatches: false, legacyId: 'RIT-XYZ789' }).action, 'create-candidate');
  assert.equal(decideProfileIdentity({}).action, 'create-candidate');
});

check('erro de rede não cria perfil novo', () => {
  assert.equal(isProfileNetworkError({ code: 'unavailable' }), true);
  assert.equal(isProfileNetworkError({ code: 'firestore/deadline-exceeded' }), true);
  assert.equal(isProfileNetworkError({ code: 'permission-denied' }), false);
  const friendly = profileIdentityError({ code: 'unavailable' });
  assert.equal(friendly.code, 'profile-identity-unconfirmed');
  assert.match(friendly.message, /nenhum perfil novo foi criado/);
  const firebaseSource = readFileSync(new URL('../js/firebase.js', import.meta.url), 'utf8');
  assert.equal(firebaseSource.includes('getDocFromServer(authIndexDoc(user.uid))'), true);
  assert.equal(firebaseSource.includes('profileLoadPromises'), true);
  assert.equal(firebaseSource.includes("await setDoc(indexRef"), false);
});


check('maguinhos: 30 avatares por famílias de cor, ids únicos e arquivos locais', () => {
  const firebaseSource = readFileSync(new URL('../js/firebase.js', import.meta.url), 'utf8');
  const block = firebaseSource.match(/export const AVATARS = \[([\s\S]*?)\n\];/)[1];
  const entries = [...block.matchAll(/\{ id: '([^']+)', name: '([^']+)', url: (?:'([^']+)'|DEFAULT_AVATAR)(, vip: true)? \}/g)]
    .map((m) => ({ id: m[1], name: m[2], url: m[3] || './assets/avatars/maguinho_roxo.png', vip: Boolean(m[4]) }));
  assert.equal(entries.length, 41);
  assert.equal(new Set(entries.map((e) => e.id)).size, 41);
  assert.equal(new Set(entries.map((e) => e.url)).size, 41);
  const common = entries.filter((e) => !e.vip);
  const special = entries.filter((e) => e.vip);
  assert.equal(common.length, 30);
  assert.deepEqual(special.map((e) => e.id), SPECIAL_AVATAR_IDS);
  // Ordem por famílias de cor semelhantes (degradê).
  assert.deepEqual(common.map((e) => e.id), [
    'vermelho', 'coral', 'terracota', 'salmao', 'marrom', 'caramelo',
    'laranja', 'pessego', 'amarelo', 'amarelo-claro', 'oliva', 'verdelimao',
    'verde', 'verde-escuro', 'menta', 'ciano', 'celeste', 'azul',
    'azulmarinho', 'anil', 'lavanda', 'roxo', 'fucsia', 'rosa',
    'rosa-claro', 'vinho', 'bege', 'branco', 'cinza', 'preto',
  ]);
  // Quem já tinha avatar continua com o mesmo id/url; padrão continua roxo.
  const byId = Object.fromEntries(entries.map((e) => [e.id, e.url]));
  assert.equal(byId.amarelo, './assets/avatars/maguinho_amarelo_dourado.png');
  assert.equal(byId.roxo, './assets/avatars/maguinho_roxo.png');
  assert.equal(byId.azulmarinho, './assets/avatars/maguinho_azul_marinho.png');
  for (const entry of entries) {
    const file = new URL(`../${entry.url.replace('./', '')}`, import.meta.url);
    assert.equal(existsSync(file), true, `avatar sem arquivo: ${entry.url}`);
    assert.ok(entry.url.length <= 500, 'photoURL curta para as regras');
    if (entry.url.endsWith('.svg')) {
      const svg = readFileSync(file, 'utf8');
      assert.equal(svg.startsWith('<svg'), true);
      assert.ok(statSync(file).size < 40000, `SVG pesado: ${entry.url}`);
    }
  }
});

check('conta só no perfil: sem botão Entrar/Sair no topo', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const player = read('../player.html');
  const home = read('../index.html');
  const radio = read('../radio.html');
  for (const page of [player, home, radio]) {
    assert.equal(page.includes('id="auth-action"'), false);
    assert.equal(page.includes('id="home-auth-action"'), false);
    assert.equal(page.includes('id="radio-auth-button"'), false);
  }
  // Entrar/sair continua no Perfil do player e no perfil flutuante da rádio,
  // além dos avisos que já pediam login (fila, amigos e Sala DJ).
  assert.equal(player.includes('id="profile-login"'), true);
  assert.equal(player.includes('id="queue-login-action"'), true);
  assert.equal(player.includes('id="friends-login-action"'), true);
  assert.equal(player.includes('id="dj-login-action"'), true);
  assert.equal(radio.includes('id="radio-profile-login"'), true);
  const app = read('../js/app.js');
  assert.equal(app.includes("elements.profileLogin.textContent = 'Sair da conta'"), true);
  assert.equal(app.includes('authAction'), false);
  const radioJs = read('../js/radio.js');
  assert.equal(radioJs.includes("'Sair da conta'"), true);
  assert.equal(radioJs.includes('authButton'), false);
  const homeJs = read('../js/home.js');
  assert.equal(homeJs.includes('signInWithGoogle'), false);
});

check('metadados: retry com teto, placeholder não grava e título resolvido propaga', () => {
  // Até 4 tentativas por sessão, espera crescente, depois desiste.
  assert.equal(METADATA_RETRY_POLICY.maxAttempts, 4);
  assert.equal(metadataRetryDelayMs(1), 2000);
  assert.equal(metadataRetryDelayMs(2), 5000);
  assert.equal(metadataRetryDelayMs(3), 12000);
  assert.equal(metadataRetryDelayMs(4), null);
  assert.equal(metadataRetryDelayMs(99), null);
  assert.ok(METADATA_RETRY_POLICY.concurrency >= 3 && METADATA_RETRY_POLICY.concurrency <= 4);

  // Placeholder de carregamento não é título e nunca é gravado.
  assert.equal(isMetadataPlaceholder('Buscando título…'), true);
  assert.equal(cleanMetadataText('Buscando canal…'), '');
  assert.equal(cleanMetadataText('Título indisponível'), '');
  assert.equal(cleanMetadataText('  Espresso  '), 'Espresso');

  // Item sem título/canal precisa de busca; resolvido, não.
  const pending = { queueId: 'q1', kind: 'video', videoId: 'dQw4w9WgXcQ', title: '', artist: '', thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg' };
  assert.equal(needsMetadata(pending), true);
  assert.equal(needsMetadata({ ...pending, title: 'Faixa', artist: 'Canal' }), false);
  assert.equal(needsMetadata({ kind: 'playlist', playlistId: 'PLx', title: '', artist: '' }), false);

  // Mescla completa campos vazios sem sobrescrever o que já existe.
  const entry = { queueId: 'q2', kind: 'video', videoId: 'e-ORhEE9VVg', title: 'Título que já existe', artist: '', thumbnail: '' };
  assert.equal(mergeEntryMetadata(entry, { title: 'Outro título', artist: 'Canal', thumbnail: 'https://i.ytimg.com/vi/e-ORhEE9VVg/mqdefault.jpg' }), true);
  assert.equal(entry.title, 'Título que já existe');
  assert.equal(entry.artist, 'Canal');
  assert.equal(mergeEntryMetadata(entry, { title: 'Buscando título…', artist: 'Buscando canal…' }), false);

  // Fila da sala: item resolvido propaga, título existente fica, ordem fica.
  const roomQueue = [
    { queueId: 'a', kind: 'video', videoId: 'dQw4w9WgXcQ', title: '', artist: '', thumbnail: '' },
    { queueId: 'b', kind: 'video', videoId: 'e-ORhEE9VVg', title: 'Já resolvido', artist: 'Canal B', thumbnail: '' },
  ];
  const merged = mergeDjQueueMetadata(roomQueue, new Map([
    ['a', { title: 'Faixa A', artist: 'Canal A', thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg' }],
    ['b', { title: 'Não sobrescreve', artist: 'Outro canal' }],
  ]));
  assert.equal(merged.changed, true);
  assert.deepEqual(merged.queue.map((item) => item.queueId), ['a', 'b']);
  assert.equal(merged.queue[0].title, 'Faixa A');
  assert.equal(merged.queue[1].title, 'Já resolvido');
  assert.equal(mergeDjQueueMetadata(merged.queue, new Map()).changed, false);

  // Esgotadas as tentativas, texto honesto em vez de "Buscando…" eterno.
  assert.equal(metadataDisplayTitle(pending, false), 'Buscando título…');
  assert.equal(metadataDisplayTitle(pending, true), 'Título indisponível');
  assert.equal(metadataDisplayArtist(pending, true), 'YouTube');
});

check('VIP: isVip só pela badge vip', () => {
  assert.equal(isVip({ badgeIds: ['ouvinte', 'vip'] }), true);
  assert.equal(isVip({ badgeIds: ['ouvinte'] }), false);
  assert.equal(isVip({}), false);
  assert.equal(isVip(null), false);
  assert.equal(isVip({ badgeIds: 'vip' }), false);
});

check('VIP: avatar especial sem badge volta ao padrão', () => {
  const avatars = [
    { id: 'roxo', name: 'Roxo', url: './assets/avatars/maguinho_roxo.png' },
    { id: 'especial-galaxia', name: 'Galáxia', url: './assets/avatars/maguinho_especial_galaxia.svg', vip: true },
  ];
  const lost = { avatarId: 'especial-galaxia', photoURL: avatars[1].url, badgeIds: ['ouvinte'] };
  assert.equal(effectiveAvatar(lost, avatars).id, 'roxo');
  assert.equal(needsAvatarReset(lost), true);
  const vip = { ...lost, badgeIds: ['ouvinte', 'vip'] };
  assert.equal(effectiveAvatar(vip, avatars).id, 'especial-galaxia');
  assert.equal(needsAvatarReset(vip), false);
  assert.equal(isSpecialAvatarId('especial-rei-pirata'), true);
  assert.equal(isSpecialAvatarId('especial-rei-vermelho'), true);
  assert.equal(isSpecialAvatarId('especial-rei-solar'), true);
  assert.equal(isSpecialAvatarId('especial-rei-mares'), true);
  assert.equal(SPECIAL_AVATAR_IDS.length, 11);
  // Perder o VIP com um dos novos reis volta ao padrão.
  assert.equal(needsAvatarReset({ avatarId: 'especial-rei-mares', badgeIds: ['ouvinte'] }), true);
  assert.equal(isSpecialAvatarId('roxo'), false);
  // Foto antiga fora do catálogo continua; especial por URL sem badge não.
  assert.equal(effectiveAvatar({ photoURL: 'https://exemplo.com/foto.png', badgeIds: [] }, avatars).url, 'https://exemplo.com/foto.png');
  assert.equal(effectiveAvatar({ photoURL: avatars[1].url, badgeIds: [] }, avatars).id, 'roxo');
});

check('VIP: nome de exibição até 20 caracteres', () => {
  assert.equal(validateDisplayName('  Wanderson   Alves ').name, 'Wanderson Alves');
  assert.equal(validateDisplayName('a'.repeat(20)).ok, true);
  assert.equal(validateDisplayName('a'.repeat(21)).ok, false);
  assert.equal(validateDisplayName('   ').ok, false);
  assert.equal(validateDisplayName('nome\nquebrado').name, 'nome quebrado');
  const ready = { vip: true, profileLoaded: true, isSaving: false };
  assert.equal(canSaveDisplayName('Wanderson', 'Wanderson', ready), false);
  assert.equal(canSaveDisplayName('  Wanderson  ', 'Wanderson', ready), false);
  assert.equal(canSaveDisplayName('Wanderson Alves', 'Wanderson', ready), true);
  assert.equal(canSaveDisplayName('', 'Wanderson', ready), false);
  assert.equal(canSaveDisplayName('   ', 'Wanderson', ready), false);
  assert.equal(canSaveDisplayName('a'.repeat(21), 'Wanderson', ready), false);
  assert.equal(canSaveDisplayName('Novo nome', 'Wanderson', { ...ready, vip: false }), false);
  assert.equal(canSaveDisplayName('Novo nome', 'Wanderson', { ...ready, profileLoaded: false }), false);
  assert.equal(canSaveDisplayName('Novo nome', 'Wanderson', { ...ready, isSaving: true }), false);
});

check('VIP: reações exclusivas só para VIP, contagem inclui todas', () => {
  for (const type of ['coroa', 'fogo', 'estrela', 'diamante']) {
    assert.equal(isVipDjReaction(type), true);
    assert.equal(canUseDjReaction(type, true), true);
    assert.equal(canUseDjReaction(type, false), false);
  }
  assert.equal(canUseDjReaction('alegre', false), true);
  assert.equal(canUseDjReaction(null, false), true); // retirar voto
  assert.equal(canUseDjReaction('inventada', true), false);
  const summary = summarizeDjQueueItemReactions({ queueReactions: { q1: { a: 'coroa', b: 'alegre', c: 'fogo', d: 'coroa' } } }, 'q1');
  assert.equal(summary.total, 4);
  assert.equal(summary.counts.coroa, 2);
  assert.equal(summary.percentages.coroa, 50);
});

check('VIP: sala DJ 25 para host VIP, 20 normal', () => {
  assert.equal(DJ_ROOM_VIP_MAX_PARTICIPANTS, 25);
  assert.equal(djRoomLimitForHost(true), 25);
  assert.equal(djRoomLimitForHost(false), 20);
  assert.equal(djRoomLimit({ participantLimit: 25 }), 25);
  assert.equal(djRoomLimit({ hostVip: true }), 25);
  assert.equal(djRoomLimit({}), 20);
  const members25 = Array.from({ length: 25 }, (_, i) => `RIT-M${i}`);
  assert.equal(canJoinDjRoom(members25.slice(0, 24), 'RIT-NOVO', 25), true);
  assert.equal(canJoinDjRoom(members25, 'RIT-NOVO', 25), false);
  assert.equal(canJoinDjRoom(members25.slice(0, 20), 'RIT-NOVO', 20), false);
  // Já dentro reconecta mesmo se o limite caiu (host perdeu VIP).
  assert.equal(canJoinDjRoom(members25, 'RIT-M0', 20), true);
});

check('VIP: estatísticas da sala sanitizadas e resumidas', () => {
  assert.deepEqual(sanitizeDjRoomStats(undefined).peakParticipants, 0);
  const room = {
    queue: [{ queueId: 'q1', title: 'Música A' }, { queueId: 'q2', title: 'Música B' }],
    queueReactions: { q1: { a: 'coroa' }, q2: { a: 'fogo', b: 'fogo' } },
    stats: { peakParticipants: 99, totalReactions: 7, reactionCounts: { coroa: 5, fogo: 2, lixo: 9 }, suggestionsReceived: 3, suggestionsAccepted: 1, suggestionsIgnored: 1, createdAtMs: 123 },
  };
  const stats = sanitizeDjRoomStats(room.stats);
  assert.equal(stats.peakParticipants, 25);
  assert.equal(stats.reactionCounts.lixo, undefined);
  const summary = summarizeDjRoomStats(room);
  // Mais usada vem dos votos atuais (fogo 2, coroa 1), não do contador
  // acumulado (coroa 5): trocar/retirar voto não deixa reação antiga vencer.
  assert.equal(summary.mostUsedReaction.type, 'fogo');
  assert.equal(summary.mostUsedReaction.total, 2);
  assert.equal(summary.mostReactedTrack.title, 'Música B');
  assert.equal(summary.mostReactedTrack.total, 2);
  // Cenário do print: voto atual é VIP e o acumulado tinha raiva antiga.
  const printRoom = {
    queue: [{ queueId: 'q1', title: 'Acorda Pedrinho' }],
    queueReactions: { q1: { a: 'fogo' } },
    stats: { totalReactions: 3, reactionCounts: { raiva: 1, alegre: 1, fogo: 1 } },
  };
  assert.equal(summarizeDjRoomStats(printRoom).mostUsedReaction.type, 'fogo');
  assert.equal(summarizeDjQueueItemReactions(printRoom, 'q1').percentages.fogo, 100);
});

check('Sala DJ: resumo da fila e barras têm cor para as 8 reações', () => {
  const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
  for (const type of ['alegre', 'triste', 'neutro', 'raiva', 'coroa', 'fogo', 'estrela', 'diamante']) {
    assert.match(css, new RegExp(`\\.dj-queue-reaction\\[data-reaction="${type}"\\] \\.dj-queue-reaction-icon \\{ stroke:`), `pílula da fila sem cor: ${type}`);
    assert.match(css, new RegExp(`\\.dj-reaction-bar-row\\[data-reaction="${type}"\\] \\.dj-reaction-bar > i \\{ background:`), `barra sem cor: ${type}`);
  }
});

check('VIP: letra LRC parse e linha atual', () => {
  const lines = parseLrc('[00:05.50]Primeira\n[00:10.00][00:20.00]Refrão\nlixo\n[01:00]Fim');
  assert.deepEqual(lines.map((l) => l.time), [5.5, 10, 20, 60]);
  assert.equal(currentLyricIndex(lines, 2), -1);
  assert.equal(currentLyricIndex(lines, 10), 1);
  assert.equal(currentLyricIndex(lines, 59), 2);
  assert.equal(currentLyricIndex(lines, 999), 3);
  assert.deepEqual(cleanLyricsQuery('Artista - Música [Official Video]', 'ArtistaVEVO'), { trackName: 'Música', artistName: 'Artista' });
  assert.deepEqual(cleanLyricsQuery('Música (Official Audio)', 'Canal - Topic'), { trackName: 'Música', artistName: 'Canal' });
});

check('VIP: letra espera a música começar, sem contar anúncio', () => {
  // Durante anúncio: sem destaque e clique não busca tempo.
  assert.equal(isLyricsAdState({ playbackState: 'ad', entryVideoId: 'abc', playerVideoId: 'abc' }), true);
  assert.equal(isLyricsAdState({ playbackState: 'playing', entryVideoId: 'abc', playerVideoId: 'anuncio' }), true);
  assert.equal(isLyricsAdState({ playbackState: 'playing', entryVideoId: 'abc', playerVideoId: 'abc' }), false);
  assert.equal(canSeekLyrics({ playbackState: 'ad', entryVideoId: 'abc', playerVideoId: 'abc' }), false);
  assert.equal(canSeekLyrics({ playbackState: 'playing', entryVideoId: 'abc', playerVideoId: 'abc' }), true);
  // Relógio continuou contando o anúncio: deslocamento descontado.
  assert.equal(lyricsAdOffsetSeconds({ lastAdTime: 15, currentTime: 15.4 }), 15);
  assert.equal(lyricsSyncTime(20, 15), 5);
  assert.equal(currentLyricIndex(parseLrc('[00:05]Primeira\n[00:10]Segunda'), lyricsSyncTime(20, 15)), 0);
  // Relógio zerou para a faixa ou retomou de ponto salvo: sem desconto.
  assert.equal(lyricsAdOffsetSeconds({ lastAdTime: 15, currentTime: 0.4 }), 0);
  assert.equal(lyricsAdOffsetSeconds({ lastAdTime: 15, currentTime: 60 }), 0);
  assert.equal(lyricsSyncTime(3, 15), 0);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.equal(app.includes('Aguardando a música começar…'), true);
  assert.equal(app.includes('lyricsAdActive(entry, player)'), true);
});

check('VIP: timers de rádio e sugestões em destaque', () => {
  assert.equal(isRadioSleepAllowed(30, false), true);
  assert.equal(isRadioSleepAllowed(45, false), false);
  assert.equal(isRadioSleepAllowed(45, true), true);
  assert.equal(isRadioSleepAllowed(137, true), true);
  assert.equal(isRadioSleepAllowed(241, true), false);
  assert.equal(resolveRadioSleepMinutes(45, false), 0); // perdeu VIP: volta ao comum
  assert.equal(resolveRadioSleepMinutes(45, true), 45);
  const sorted = sortSuggestionsVipFirst([
    { ritmixelId: 'a', badgeIds: ['ouvinte'], mutualCount: 9 },
    { ritmixelId: 'b', badgeIds: ['vip'], mutualCount: 0 },
    { ritmixelId: 'c', badgeIds: ['vip'], mutualCount: 3 },
  ]);
  assert.deepEqual(sorted.map((p) => p.ritmixelId), ['c', 'b', 'a']);
});

check('VIP: página, player e rádio têm os benefícios', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const vip = read('../vip.html');
  for (const text of ['Maguinhos especiais', 'Galáxia', 'Rei sombrio', 'Rei vermelho', 'Rei solar', 'Rei dos mares', '20 caracteres', 'Selo VIP', 'Letra sincronizada', 'Modo festa', 'Retrospectiva em alta qualidade', 'Artista do ano', '2160', 'Reações exclusivas', '25 pessoas', 'Estatísticas da sala', 'Perfil em destaque', 'timers', 'personalizado']) {
    assert.equal(vip.toLowerCase().includes(text.toLowerCase()) || vip.includes(text), true, `vip.html sem: ${text}`);
  }
  const player = read('../player.html');
  for (const id of ['special-avatar-picker', 'display-name-input', 'profile-vip-crown', 'lyrics-button', 'party-mode-button', 'dj-stats']) {
    assert.equal(player.includes(`id="${id}"`), true, `player sem #${id}`);
  }
  for (const reaction of ['coroa', 'fogo', 'estrela', 'diamante']) {
    assert.equal(player.includes(`data-dj-reaction="${reaction}"`), true);
  }
  const css = read('../css/styles.css');
  assert.equal(css.includes('@media (min-width:1024px) { .vip-track-actions .party-mode-button'), true);
  const app = read('../js/app.js');
  assert.equal(app.includes('lrclib.net/api/get'), true);
  assert.equal(app.includes('lrclib.net/api/search'), true);
  assert.equal(app.includes('Buscando letra…'), true);
  assert.equal(app.includes('Letra não encontrada para esta música'), true);
  const radio = read('../radio.html');
  assert.equal(radio.includes('data-sleep-vip="true"'), true);
  assert.equal(radio.includes('id="radio-timer-custom"'), true);
  const rules = read('../firestore.rules');
  assert.equal(rules.includes('hasVipBadge(resource.data)'), true);
  assert.equal(rules.includes("request.resource.data.badgeIds == ['ouvinte']"), true);
});


check('VIP: letra não mistura faixas nem aceita candidato errado', () => {
  const query = { trackName: 'Out of Reach', artistName: 'BoyWithUke', durationSeconds: 204 };
  const right = { trackName: 'Out of Reach', artistName: 'BoyWithUke', duration: 205, syncedLyrics: '[00:01]right' };
  const wrongArtist = { trackName: 'Out of Reach', artistName: 'Outro Artista', duration: 204, syncedLyrics: '[00:01]wrong' };
  const wrongTrack = { trackName: 'Não sei mais pra onde ir', artistName: 'BoyWithUke', duration: 204, syncedLyrics: '[00:01]wrong' };
  const wrongDuration = { trackName: 'Out of Reach', artistName: 'BoyWithUke', duration: 90, syncedLyrics: '[00:01]wrong' };
  assert.equal(lyricsCandidateMatches(right, query), true);
  assert.equal(lyricsCandidateMatches(wrongArtist, query), false);
  assert.equal(lyricsCandidateMatches(wrongTrack, query), false);
  assert.equal(lyricsCandidateMatches(wrongDuration, query), false);
  assert.equal(selectLyricsCandidate([wrongArtist, wrongTrack, right], query), right);
  assert.equal(selectLyricsCandidate([wrongArtist, wrongTrack], query), null);
  // Resposta atrasada da faixa anterior é descartada.
  assert.equal(shouldApplyLyricsResponse(
    { token: 1, videoId: 'video-antigo' },
    { token: 2, videoId: 'video-novo', panelOpen: true, vip: true },
  ), false);
  assert.equal(shouldApplyLyricsResponse(
    { token: 2, videoId: 'video-novo' },
    { token: 2, videoId: 'video-novo', panelOpen: true, vip: true },
  ), true);
  assert.equal(shouldApplyLyricsResponse(
    { token: 2, videoId: 'video-novo' },
    { token: 2, videoId: 'video-novo', panelOpen: false, vip: true },
  ), false);
});

check('VIP: retrospectiva com páginas extras e alta qualidade só VIP', () => {
  const data = {
    minutes: 320, videoPlays: 40, topArtist: { name: 'Artista', count: 12 },
    tracks: [{ title: 'Faixa', artist: 'Artista', count: 12 }],
    monthSeconds: [600, 0, 1200, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    dailyListening: [{ date: '2026-01-02', seconds: 900 }],
  };
  assert.deepEqual(retrospectiveExtraPages(data, false), []);
  assert.deepEqual(retrospectiveExtraPages(data, true).map((page) => page.id),
    ['vip-artist', 'vip-evolution', 'vip-records']);
  assert.deepEqual(retrospectiveExtraPages({}, true), []);
  const gifSpec = { gifFps: 20, gifFrameDelayMs: 50, gifHoldFrames: 26, gifTransitionFrames: 8, gifStageFrames: 34 };
  assert.deepEqual(retrospectiveExportSpec(false),
    { vip: false, pngWidth: 1080, pngHeight: 1920, pngScale: 1, gifWidth: 540, gifHeight: 960, ...gifSpec });
  assert.deepEqual(retrospectiveExportSpec(true),
    { vip: true, pngWidth: 2160, pngHeight: 3840, pngScale: 2, gifWidth: 720, gifHeight: 1280, ...gifSpec });
  const retro = readFileSync(new URL('../js/retrospective.js', import.meta.url), 'utf8');
  assert.equal(retro.includes('drawVipArtistPage'), true);
  assert.equal(retro.includes('drawVipEvolutionPage'), true);
  assert.equal(retro.includes('drawVipRecordsPage'), true);
  assert.equal(retro.includes('exportContext.scale(spec.pngScale, spec.pngScale)'), true);
});


check('VIP: sem emoji de coroa e Modo festa ao lado da Letra', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  for (const file of ['../player.html', '../vip.html', '../radio.html', '../js/app.js', '../js/radio.js', '../js/retrospective.js']) {
    assert.equal(read(file).includes(String.fromCodePoint(0x1F451)), false, file);
  }
  const player = read('../player.html');
  const row = player.indexOf('class="vip-track-actions"');
  const lyrics = player.indexOf('id="lyrics-button"');
  const party = player.indexOf('id="party-mode-button"');
  assert.equal(row > -1 && row < lyrics && lyrics < party, true);
  assert.equal(player.includes('class="vip-crown-icon"'), true);
  const css = read('../css/styles.css');
  assert.equal(css.includes('.vip-track-actions { display:flex;'), true);
  assert.equal(css.includes('@media (min-width:1024px) { .vip-track-actions .party-mode-button:not([hidden]) { display:inline-flex; } }'), true);
});



check('VIP: Letra e Modo festa só aparecem para VIP', () => {
  // Visitante e logado sem badge: nenhum dos dois botões.
  assert.deepEqual(vipTrackActionsVisibility(null, 1920), { lyrics: false, party: false });
  assert.deepEqual(vipTrackActionsVisibility({ badgeIds: ['ouvinte'] }, 1920), { lyrics: false, party: false });
  assert.deepEqual(vipTrackActionsVisibility({}, 1920), { lyrics: false, party: false });
  // VIP: Letra sempre; Modo festa só em telas grandes.
  assert.deepEqual(vipTrackActionsVisibility({ badgeIds: ['ouvinte', 'vip'] }, 390), { lyrics: true, party: false });
  assert.deepEqual(vipTrackActionsVisibility({ badgeIds: ['vip'] }, 1023), { lyrics: true, party: false });
  assert.deepEqual(vipTrackActionsVisibility({ badgeIds: ['vip'] }, 1024), { lyrics: true, party: true });
  assert.deepEqual(vipTrackActionsVisibility({ badgeIds: ['vip'] }, 1920), { lyrics: true, party: true });
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const player = read('../player.html');
  // Nascem ocultos (visitante não vê nem piscando) e sem selo/cadeado.
  assert.equal(player.includes('id="vip-track-actions" hidden'), true);
  assert.equal(player.includes('id="lyrics-button" type="button" aria-haspopup="dialog" aria-controls="lyrics-panel" aria-expanded="false" hidden>Letra</button>'), true);
  assert.equal(player.includes('id="party-mode-button" type="button" hidden>Modo festa</button>'), true);
  assert.equal(player.includes('lyrics-lock'), false);
  assert.equal(player.includes('party-lock'), false);
  const css = read('../css/styles.css');
  assert.equal(css.includes('.vip-track-actions[hidden] { display:none; }'), true);
  assert.equal(css.includes('.vip-track-actions .vip-feature-button[hidden] { display:none; }'), true);
  const app = read('../js/app.js');
  assert.equal(app.includes('vipTrackActionsVisibility(profile, window.innerWidth)'), true);
  assert.equal(app.includes('elements.vipTrackActions.hidden = !visibility.lyrics'), true);
  // Perder o VIP fecha letra e festa abertos; não-VIP não abre por caminho nenhum.
  assert.equal(app.includes('closePartyMode({ restoreFocus: false })'), true);
  assert.equal(app.includes("async function openLyrics() {\n  if (!isVip(profile)) return;"), true);
  assert.equal(app.includes("async function openPartyMode() {\n  if (!isVip(profile)) return;"), true);
  // A página VIP continua anunciando os benefícios.
  const vip = read('../vip.html');
  assert.equal(vip.includes('Letra sincronizada'), true);
  assert.equal(vip.includes('Modo festa'), true);
});


check('Retrospectiva em MP4 para todo mundo, VIP em alta qualidade', () => {
  // Resolução: comum 1080×1920 para todos; VIP 2160×3840 se o aparelho
  // aguentar, senão cai para o comum sem perder o download.
  assert.deepEqual(RETROSPECTIVE_VIDEO_FPS_TIERS, [120, 90, 60, 30]);
  assert.equal(RETROSPECTIVE_VIDEO_FPS, 120);
  assert.equal(RETROSPECTIVE_VIDEO_TRANSITION_MS, 650);
  // Degrau pela cadência medida: tela de 60 Hz entrega 60, não 120
  // duplicado; 90/120 só com medida que sustenta; fraco cai para 30.
  assert.equal(pickRetrospectiveVideoFps(121), 120);
  assert.equal(pickRetrospectiveVideoFps(110), 120);
  assert.equal(pickRetrospectiveVideoFps(90), 90);
  assert.equal(pickRetrospectiveVideoFps(60), 60);
  assert.equal(pickRetrospectiveVideoFps(59), 60);
  assert.equal(pickRetrospectiveVideoFps(45), 30);
  assert.equal(pickRetrospectiveVideoFps(0), 30);
  assert.equal(pickRetrospectiveVideoFps(Number.NaN), 30);
  // Queda automática degrau a degrau até o piso.
  assert.equal(nextRetrospectiveVideoFps(120), 90);
  assert.equal(nextRetrospectiveVideoFps(90), 60);
  assert.equal(nextRetrospectiveVideoFps(60), 30);
  assert.equal(nextRetrospectiveVideoFps(30), null);
  // Bitrate alto por degrau: comum 8 Mbps e VIP 20 Mbps em 60 fps.
  assert.deepEqual(retrospectiveVideoSpec(false, { fps: 60 }),
    { vip: false, highQuality: false, width: 1080, height: 1920, scale: 1, fps: 60, videoBitsPerSecond: 8000000 });
  assert.deepEqual(retrospectiveVideoSpec(false, { fps: 120 }),
    { vip: false, highQuality: false, width: 1080, height: 1920, scale: 1, fps: 120, videoBitsPerSecond: 10000000 });
  assert.deepEqual(retrospectiveVideoSpec(true, { fps: 60 }),
    { vip: true, highQuality: true, width: 2160, height: 3840, scale: 2, fps: 60, videoBitsPerSecond: 20000000 });
  assert.deepEqual(retrospectiveVideoSpec(true, { fps: 120 }),
    { vip: true, highQuality: true, width: 2160, height: 3840, scale: 2, fps: 120, videoBitsPerSecond: 24000000 });
  // Pedido fora dos degraus arredonda para baixo, nunca promete acima.
  assert.equal(retrospectiveVideoSpec(false, { fps: 75 }).fps, 60);
  assert.equal(retrospectiveVideoSpec(false, { fps: 1000 }).fps, 120);
  // Aparelho fraco: cai resolução e fps sem perder o download.
  assert.deepEqual(retrospectiveVideoSpec(true, { highResSupported: false, fps: 30 }),
    { vip: true, highQuality: false, width: 1080, height: 1920, scale: 1, fps: 30, videoBitsPerSecond: 5000000 });
  assert.equal(retrospectiveVideoSpec(false, { smoothSupported: false }).fps, 30);
  // Tamanho estimado pelo bitrate e pela duração total.
  const spec60 = retrospectiveVideoSpec(false, { fps: 60 });
  assert.equal(retrospectiveVideoEstimatedBytes(spec60, 5),
    Math.round(8000000 * retrospectiveVideoDurationMs(5) / 8000));
  // Formato honesto: MP4 H.264 High Profile primeiro; WebM só se for o
  // que o navegador gera.
  assert.equal(pickRetrospectiveVideoFormat((mime) => mime.includes('avc1.640034')).mimeType,
    'video/mp4;codecs="avc1.640034"');
  assert.equal(pickRetrospectiveVideoFormat((mime) => mime.startsWith('video/mp4')).extension, 'mp4');
  assert.equal(pickRetrospectiveVideoFormat((mime) => mime.startsWith('video/webm')).extension, 'webm');
  assert.equal(pickRetrospectiveVideoFormat(() => false), null);
  assert.equal(pickRetrospectiveVideoFormat(null), null);
  assert.equal(pickRetrospectiveVideoFormat(() => { throw new Error('x'); }), null);
  // Duração: parada de 2200 ms + transição suave de 650 ms por estágio.
  assert.equal(retrospectiveVideoDurationMs(1), 2200);
  assert.equal(retrospectiveVideoDurationMs(5), 5 * 2200 + 4 * 650);
  assert.equal(retrospectiveVideoDurationMs(9), 9 * 2200 + 8 * 650);
  // Nome do arquivo com extensão certa.
  assert.equal(retrospectiveVideoFileName(2026, 'mp4', false), 'ritmixel-retrospectiva-2026.mp4');
  assert.equal(retrospectiveVideoFileName(2026, 'mp4', true), 'ritmixel-retrospectiva-2026-alta-qualidade.mp4');
  assert.equal(retrospectiveVideoFileName(2026, 'webm', false), 'ritmixel-retrospectiva-2026.webm');
  // Botão VIP força 120 fps sem sondagem; não-VIP não força nada.
  assert.equal(forcedRetrospectiveVideoFps(true, true), 120);
  assert.equal(forcedRetrospectiveVideoFps(false, true), null);
  assert.equal(forcedRetrospectiveVideoFps(true, false), null);
  assert.equal(retrospectiveVideo120Delivered(retrospectiveVideoSpec(true, { fps: 120 }), 120), true);
  assert.equal(retrospectiveVideo120Delivered(retrospectiveVideoSpec(true, { fps: 120 }), 110), true);
  assert.equal(retrospectiveVideo120Delivered(retrospectiveVideoSpec(true, { fps: 120 }), 90), false);
  assert.equal(retrospectiveVideo120Delivered(retrospectiveVideoSpec(true, { fps: 90 }), 120), false);
  // Nome só anuncia 120fps quando o degrau foi realmente entregue.
  assert.equal(retrospectiveVideoFileName(2026, 'mp4', true, 120),
    'ritmixel-retrospectiva-2026-alta-qualidade-120fps.mp4');
  assert.equal(retrospectiveVideoFileName(2026, 'mp4', true, 90),
    'ritmixel-retrospectiva-2026-alta-qualidade.mp4');
  // Botão para todo mundo no player e benefício citado na vip.html sem
  // prometer MP4 exclusivo nem fps que o aparelho não entrega.
  const player = readFileSync(new URL('../player.html', import.meta.url), 'utf8');
  assert.equal(player.includes('id="retrospective-video-download"'), true);
  assert.equal(player.includes('Baixar MP4'), true);
  // Botão de 120 fps nasce oculto: só VIP vê (lógica geral das opções).
  assert.match(player, /id="retrospective-video-120-download"[^>]*hidden/);
  assert.equal(player.includes('Salvar MP4 em 120 fps VIP'), true);
  assert.equal(player.includes('retrospective-vip-crown'), true);
  const vip = readFileSync(new URL('../vip.html', import.meta.url), 'utf8');
  assert.equal(vip.includes('MP4 em alta qualidade'), true);
  assert.equal(vip.includes('o MP4 comum é para todo mundo'), true);
  assert.equal(vip.includes('botão VIP para salvar em 120 fps em 2160 × 3840 em aparelhos compatíveis'), true);
  const retro = readFileSync(new URL('../js/retrospective.js', import.meta.url), 'utf8');
  assert.equal(retro.includes('captureStream'), true);
  assert.equal(retro.includes('requestFrame'), true);
  assert.equal(retro.includes('measureVideoFrameRate'), true);
  assert.equal(retro.includes('video-too-slow'), true);
  assert.equal(retro.includes('smootherStep'), true);
  assert.equal(retro.includes('MediaRecorder'), true);
  assert.equal(retro.includes('sem áudio'), true);
  assert.equal(retro.includes('tamanho estimado'), true);
  // Forçado: sem sondagem, relógio próprio, queda avisada e nome honesto.
  assert.equal(retro.includes('forcedRetrospectiveVideoFps(vip, force120)'), true);
  assert.equal(retro.includes('Relógio próprio para o botão VIP'), true);
  assert.equal(retro.includes('retrospectiveVideo120Delivered(spec, measuredFps)'), true);
  assert.equal(retro.includes('não sustentou 120 fps'), true);
  assert.equal(retro.includes("video120Download.hidden = !(spec.vip && video120Support === 'supported')"), true);
  assert.equal(retro.includes("downloadRetrospectiveVideo({ force120: true })"), true);
  // Trava de compatibilidade: o botão forçado crashou o celular do
  // Wanderson, então só aparece em aparelho que passa em todos os
  // sinais. Na dúvida, esconde; VIP continua obrigatório.
  const strong = {
    vip: true, refreshHz: 120, deviceMemory: 8, hardwareConcurrency: 8,
    h264Supported: true, probeOk: true, probeFps: 118,
  };
  assert.equal(retrospective120DeviceSupport(strong), true);
  assert.equal(retrospective120DeviceSupport({ ...strong, vip: false }), false);
  assert.equal(retrospective120DeviceSupport({ ...strong, refreshHz: 60 }), false);
  assert.equal(retrospective120DeviceSupport({ ...strong, refreshHz: 90 }), false);
  assert.equal(retrospective120DeviceSupport({ ...strong, refreshHz: 0 }), false);
  assert.equal(retrospective120DeviceSupport({ ...strong, deviceMemory: 2 }), false);
  assert.equal(retrospective120DeviceSupport({ ...strong, hardwareConcurrency: 4 }), false);
  assert.equal(retrospective120DeviceSupport({ ...strong, h264Supported: false }), false);
  assert.equal(retrospective120DeviceSupport({ ...strong, probeOk: false }), false);
  assert.equal(retrospective120DeviceSupport({ ...strong, probeFps: 90 }), false);
  assert.equal(retrospective120DeviceSupport({}), false);
  // Sem sinal de memória, só com margem extra na sondagem.
  assert.equal(retrospective120DeviceSupport({ ...strong, deviceMemory: undefined }), true);
  assert.equal(retrospective120DeviceSupport(
    { ...strong, deviceMemory: undefined, probeFps: 108 }), false);
  // Sondagem guardada no aparelho, queda desabilita na sessão e o
  // clique também exige suporte confirmado.
  assert.equal(retro.includes('ritmixel-retro-120-support-v1'), true);
  assert.equal(retro.includes('markVideo120SessionOff'), true);
  assert.equal(retro.includes("video120Support !== 'supported'"), true);
  assert.equal(retro.includes('probeVideo120Encode'), true);
  assert.equal(retro.includes('measureDisplayRefreshHz'), true);
});

check('Letra acompanha sem puxar a tela da página', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const start = app.indexOf('const lyricsCache');
  const end = app.indexOf('// Modo festa');
  const lyrics = app.slice(start, end);
  // Nada de scrollIntoView na letra: ele rola a página junto.
  assert.equal(lyrics.includes('.scrollIntoView('), false);
  // Rolagem só no contêiner do painel, respeitando reduced motion.
  assert.equal(lyrics.includes('container.scrollTo'), true);
  assert.equal(lyrics.includes("prefers-reduced-motion: reduce"), true);
  // Rolar o painel na mão pausa; botão retoma; tocar na linha retoma.
  assert.equal(lyrics.includes("'Acompanhar letra'"), true);
  assert.equal(lyrics.includes("addEventListener('wheel', pauseLyricsFollowing"), true);
  assert.equal(lyrics.includes("addEventListener('touchmove', pauseLyricsFollowing"), true);
  assert.equal(lyrics.includes('setLyricsFollowing(true)'), true);
  // Fechar devolve o foco sem puxar a página.
  assert.equal(lyrics.includes('focus({ preventScroll: true })'), true);
  const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
  assert.equal(css.includes('.lyrics-follow-button'), true);
});

check('Fita do ano atual aparece mesmo sem músicas', () => {
  const track = { titulo: 'Faixa', youtube_link: 'https://youtu.be/dQw4w9WgXcQ' };
  const catalog = { '2026': [track], '2025': [track], '2024': [] };
  // Dezembro/2026: 2027 a caminho (rebobinando), ainda não é ano atual.
  const dez = new Date(2026, 11, 15);
  assert.equal(getCassetteComingYear(dez), '2027');
  assert.deepEqual(getCassetteYears(catalog, dez), ['2026', '2025']);
  // 1º de janeiro/2027: a fita de 2027 aparece selecionável, mesmo vazia,
  // e o aviso de "a caminho" some até dezembro.
  const jan = new Date(2027, 0, 1);
  assert.equal(getCassetteCurrentYear(jan), '2027');
  assert.equal(getCassetteComingYear(jan), '');
  assert.deepEqual(getCassetteYears(catalog, jan), ['2027', '2026', '2025']);
  // Meio do ano sem músicas do ano atual: continua aparecendo.
  assert.deepEqual(getCassetteYears(catalog, new Date(2027, 5, 15)), ['2027', '2026', '2025']);
  // Quando músicas de 2027 entram no catálogo, aparece uma vez só, normal.
  const comMusicas = { ...catalog, '2027': [track] };
  assert.deepEqual(getCassetteYears(comMusicas, jan), ['2027', '2026', '2025']);
  // Dezembro/2027: próximo aviso é 2028; 2027 vazio continua na lista.
  const dez27 = new Date(2027, 11, 20);
  assert.equal(getCassetteComingYear(dez27), '2028');
  assert.deepEqual(getCassetteYears(catalog, dez27), ['2027', '2026', '2025']);
  // Catálogo vazio/inválido: só o ano atual, sem quebrar.
  assert.deepEqual(getCassetteYears({}, jan), ['2027']);
  assert.deepEqual(getCassetteYears(null, jan), ['2027']);
  // Interface: estado vazio simpático, tocar desativado e capa com reserva.
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.equal(app.includes('ainda estão rebobinando. As músicas deste ano chegam em breve.'), true);
  assert.equal(app.includes('CASSETTE_ARTWORK_FALLBACK'), true);
  assert.equal(app.includes('playableTracks.length === 0 || listener'), true);
});

check('VIP: cor do site só para VIP, rádio fora do tema', () => {
  // Lista fechada de 8 cores, roxo é o padrão atual.
  assert.deepEqual(THEME_COLORS.map((theme) => theme.id),
    ['roxo', 'azul', 'verde', 'laranja', 'vermelho', 'rosa', 'ciano', 'dourado']);
  assert.equal(DEFAULT_THEME_COLOR, 'roxo');
  assert.equal(isThemeColor('azul'), true);
  assert.equal(isThemeColor('preto'), false);
  assert.equal(isThemeColor(''), false);
  assert.equal(sanitizeThemeColor('ciano'), 'ciano');
  assert.equal(sanitizeThemeColor('invalida'), 'roxo');
  assert.equal(sanitizeThemeColor(null), 'roxo');
  // Só VIP aplica a cor salva; sem badge ou visitante volta ao roxo,
  // mesmo com escolha guardada. Ganhar VIP reaplica a mesma escolha.
  assert.equal(effectiveThemeColor({ badgeIds: ['vip'], themeColor: 'azul' }), 'azul');
  assert.equal(effectiveThemeColor({ badgeIds: ['ouvinte'], themeColor: 'azul' }), 'roxo');
  assert.equal(effectiveThemeColor({ badgeIds: [], themeColor: 'verde' }), 'roxo');
  assert.equal(effectiveThemeColor(null), 'roxo');
  assert.equal(effectiveThemeColor({ badgeIds: ['vip'] }), 'roxo');
  assert.equal(effectiveThemeColor({ badgeIds: ['vip'], themeColor: 'x' }), 'roxo');
  // CSS: temas por variável, padrão roxo idêntico ao atual e rádio
  // resetada ao padrão mesmo com tema escolhido.
  const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
  assert.equal(css.includes('--theme: #db00c9;'), true);
  for (const id of ['azul', 'verde', 'laranja', 'vermelho', 'rosa', 'ciano', 'dourado']) {
    assert.equal(css.includes(`:root[data-theme-color="${id}"]`), true, id);
  }
  assert.equal(css.includes('body.radio-page {'), true);
  // Boot antes da pintura nas páginas com tema, nunca na rádio.
  for (const page of ['player.html', 'index.html', 'vip.html', 'termos.html', 'privacidade.html']) {
    const html = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
    assert.equal(html.includes('js/theme-boot.js'), true, page);
  }
  const radio = readFileSync(new URL('../radio.html', import.meta.url), 'utf8');
  assert.equal(radio.includes('theme-boot'), false);
  assert.equal(radio.includes('data-theme-color'), false);
  const radioCss = readFileSync(new URL('../css/radio.css', import.meta.url), 'utf8');
  assert.equal(radioCss.includes('--theme'), false);
  // Seletor no perfil só para VIP, benefício na vip.html sem
  // emoji de coroa padrão, e regras só com badge + lista fechada.
  const player = readFileSync(new URL('../player.html', import.meta.url), 'utf8');
  assert.equal(player.includes('id="theme-color-picker"'), true);
  assert.equal(player.includes('Cor do site'), true);
  const vip = readFileSync(new URL('../vip.html', import.meta.url), 'utf8');
  assert.equal(vip.includes('Cor do site'), true);
  assert.equal(vip.includes('vip-theme-dots'), true);
  assert.equal(vip.includes('👑'), false);
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.equal(rules.includes("function allowedThemeColor(value)"), true);
  assert.equal(rules.includes("'roxo', 'azul', 'verde', 'laranja', 'vermelho', 'rosa', 'ciano', 'dourado'"), true);
  assert.equal(rules.includes("hasVipBadge(resource.data)\n              && allowedThemeColor(request.resource.data.themeColor)"), true);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.equal(app.includes('syncThemeFromProfile(profile, signedInUser)'), true);
  assert.equal(app.includes("linear-gradient(90deg, var(--theme)"), true);
});

check('VIP: página bonita, sem emojis padrão e com todos os benefícios', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const vip = read('../vip.html');
  // Nenhum emoji padrão nem símbolo decorativo de fonte do sistema:
  // pictogramas, dingbats/estrelas e setas viraram SVG desenhado.
  assert.equal(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2190-\u21FF\uFE0F]/u.test(vip), false, 'vip.html ainda tem emoji/símbolo padrão');
  assert.equal((vip.match(/class="vip-icon/g) || []).length >= 24, true, 'ícones desenhados na vip.html');
  assert.equal(vip.includes('vip-hero-crown'), true);
  assert.equal(vip.includes('vip-group-icon'), true);
  for (const text of ['11 maguinhos especiais', 'Nome do seu jeito', 'Selo VIP dourado', 'Cor do site', 'Letra sincronizada', 'Modo festa', 'Retrospectiva em alta qualidade', 'páginas extras', 'MP4', 'Reações exclusivas', 'Sala para 25 pessoas', 'Estatísticas da sala', 'Perfil em destaque', 'Mais timers para dormir', 'Ativação manual', 'sem pagamento']) {
    assert.equal(vip.toLowerCase().includes(text.toLowerCase()), true, `vip.html sem: ${text}`);
  }
  const css = read('../css/styles.css');
  assert.equal(css.includes('.vip-benefit-card:hover'), true);
  assert.equal(css.includes('@media (prefers-reduced-motion:reduce)'), true);
  assert.equal(css.includes('.vip-benefit-card .vip-benefit-icon'), true);
});

check('VIP: opções não aparecem para quem não é VIP', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const vip = { badgeIds: ['ouvinte', 'vip'] };
  const common = { badgeIds: ['ouvinte'] };
  for (const profile of [null, {}, common]) {
    assert.deepEqual(Object.values(vipOptionsVisibility(profile)), Array(10).fill(false));
  }
  assert.deepEqual(Object.values(vipOptionsVisibility(vip)), Array(10).fill(true));
  // Player: opções nascem ocultas e o cartão bloqueado da retrospectiva saiu.
  const player = read('../player.html');
  for (const id of ['special-avatar-section', 'display-name-form', 'theme-color-card']) {
    assert.match(player, new RegExp(`id="${id}"[^>]*hidden|hidden[^>]*id="${id}"`), `${id} não nasce oculto`);
  }
  for (const reaction of ['coroa', 'fogo', 'estrela', 'diamante']) {
    assert.equal(player.includes(`data-dj-reaction="${reaction}" hidden`), true, reaction);
  }
  assert.equal(player.includes('retrospective-vip-lock'), false);
  assert.equal(player.includes('is-locked-vip'), false);
  const app = read('../js/app.js');
  assert.equal(app.includes('elements.specialAvatarSection.hidden = !vip'), true);
  assert.equal(app.includes('elements.themeColorCard.hidden = !vip'), true);
  assert.equal(app.includes('elements.displayNameForm.hidden = !profileLoaded || !vip'), true);
  assert.equal(app.includes('button.hidden = vipReaction && !isVip(profile)'), true);
  assert.equal(app.includes('elements.djStats.hidden = !show'), true);
  assert.equal(app.includes("window.location.href = './vip.html'"), false);
  // Rádio: timers VIP e personalizado nascem ocultos, só 15/30/60 comuns.
  const radio = read('../radio.html');
  assert.equal((radio.match(/data-sleep-vip="true" hidden/g) || []).length, 5);
  assert.equal(radio.includes('id="radio-timer-custom" hidden'), true);
  for (const minutes of [15, 30, 60]) {
    assert.equal(radio.includes(`data-sleep-minutes="${minutes}">`), true);
  }
  const radioJs = read('../js/radio.js');
  assert.equal(radioJs.includes("button.hidden = button.dataset.sleepVip === 'true' && !vip"), true);
  assert.equal(radioJs.includes('timerCustomForm.hidden = !vip'), true);
  assert.equal(radioJs.includes("window.location.href = './vip.html'"), false);
  // O que continua visível: página VIP, item na barra lateral e selo.
  assert.equal(player.includes('href="./vip.html"'), true);
  const vipPage = read('../vip.html');
  assert.equal((vipPage.match(/maguinho_especial_/g) || []).length >= 12, true);
  for (const name of ['Rei vermelho', 'Rei solar', 'Rei dos mares']) {
    assert.equal(vipPage.includes(name), true, name);
  }
  // Regras conhecem os novos reis.
  const rules = read('../firestore.rules');
  for (const id of ['especial-rei-vermelho', 'especial-rei-solar', 'especial-rei-mares']) {
    assert.equal(rules.includes(id), true, id);
  }
});


check('Retrospectiva: animação da abertura/encerramento e mais frames', () => {
  // GIF: 12,5 -> 20 fps, mesma duração por estágio (~1,7 s).
  assert.equal(RETROSPECTIVE_GIF_FPS, 20);
  assert.equal(RETROSPECTIVE_GIF_FRAME_DELAY_MS, 50);
  assert.equal(RETROSPECTIVE_GIF_STAGE_FRAMES, 34);
  assert.equal(RETROSPECTIVE_GIF_STAGE_FRAMES * RETROSPECTIVE_GIF_FRAME_DELAY_MS, 1700);
  // Animação da arte: resolução do PNG, VIP em alta qualidade.
  assert.deepEqual(retrospectiveArtworkAnimationSpec(false, 'webp'), {
    vip: false, format: 'webp', extension: 'webp', label: 'WebP',
    width: 1080, height: 1920, scale: 1, fps: 20, durationMs: 2000,
    frames: 40, frameDelayMs: 50, quality: 0.8,
  });
  const vipArt = retrospectiveArtworkAnimationSpec(true, 'webp');
  assert.equal(vipArt.width, 2160);
  assert.equal(vipArt.height, 3840);
  assert.equal(vipArt.scale, 2);
  // Reserva APNG (Safari): menos quadros para o arquivo não explodir.
  const apngArt = retrospectiveArtworkAnimationSpec(false, 'apng');
  assert.equal(apngArt.extension, 'png');
  assert.equal(apngArt.label, 'PNG animado');
  assert.equal(apngArt.fps, 12);
  assert.equal(apngArt.frames, 24);
  assert.equal(apngArt.frameDelayMs, 1000 / 12);
  assert.equal(retrospectiveArtworkAnimationFileName(2026, 'abertura', false, 'webp'),
    'ritmixel-retrospectiva-2026-abertura-animacao.webp');
  assert.equal(retrospectiveArtworkAnimationFileName(2026, 'encerramento', true, 'png'),
    'ritmixel-retrospectiva-2026-encerramento-animacao-alta-qualidade.png');
  assert.equal(retrospectiveArtworkAnimationFileName(2026, 'outro', false, 'exe'),
    'ritmixel-retrospectiva-2026-abertura-animacao.webp');
  // Mux WebP: RIFF/WEBP com VP8X, ANIM e um ANMF por quadro.
  const riffChunk = (type, payload) => {
    const size = new Uint8Array(4);
    new DataView(size.buffer).setUint32(0, payload.length, true);
    const parts = [Uint8Array.from(type, (c) => c.charCodeAt(0)), size, payload];
    if (payload.length % 2) parts.push(Uint8Array.of(0));
    return Buffer.concat(parts.map((part) => Buffer.from(part)));
  };
  const stillWebp = (byte) => {
    const body = Buffer.concat([Buffer.from('WEBP'), riffChunk('VP8 ', Uint8Array.of(byte, byte, byte))]);
    const size = new Uint8Array(4);
    new DataView(size.buffer).setUint32(0, body.length, true);
    return Buffer.concat([Buffer.from('RIFF'), Buffer.from(size), body]);
  };
  const animated = buildAnimatedWebP([stillWebp(1), stillWebp(2), stillWebp(3)], 1080, 1920, 50);
  assert.equal(Buffer.from(animated.subarray(0, 4)).toString(), 'RIFF');
  assert.equal(Buffer.from(animated.subarray(8, 12)).toString(), 'WEBP');
  assert.equal(new DataView(animated.buffer, animated.byteOffset).getUint32(4, true), animated.length - 8);
  const webpTypes = [];
  for (let offset = 12; offset + 8 <= animated.length;) {
    const type = Buffer.from(animated.subarray(offset, offset + 4)).toString();
    const size = new DataView(animated.buffer, animated.byteOffset + offset + 4).getUint32(0, true);
    webpTypes.push(type);
    if (type === 'VP8X') {
      assert.equal(animated[offset + 8] & 0x02, 0x02);
      const width = animated[offset + 12] | (animated[offset + 13] << 8) | (animated[offset + 14] << 16);
      assert.equal(width + 1, 1080);
    }
    if (type === 'ANMF') {
      const duration = animated[offset + 8 + 12] | (animated[offset + 8 + 13] << 8) | (animated[offset + 8 + 14] << 16);
      assert.equal(duration, 50);
    }
    offset += 8 + size + (size % 2);
  }
  assert.deepEqual(webpTypes, ['VP8X', 'ANIM', 'ANMF', 'ANMF', 'ANMF']);
  assert.throws(() => buildAnimatedWebP([Uint8Array.of(1, 2, 3)], 10, 10, 50));
  // Mux APNG: acTL, fcTL por quadro, IDAT no primeiro e fdAT nos demais.
  const pngChunk = (type, data) => {
    const size = new Uint8Array(4);
    new DataView(size.buffer).setUint32(0, data.length);
    return Buffer.concat([Buffer.from(size), Buffer.from(type), Buffer.from(data), Buffer.alloc(4)]);
  };
  const stillPng = (byte) => Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', new Uint8Array(13)),
    pngChunk('IDAT', Uint8Array.of(byte, byte)),
    pngChunk('IEND', new Uint8Array(0)),
  ]);
  const apng = buildApng([stillPng(1), stillPng(2)], 1080, 1920, 83);
  const pngTypes = [];
  for (let offset = 8; offset + 8 <= apng.length;) {
    const size = new DataView(apng.buffer, apng.byteOffset + offset).getUint32(0);
    const type = Buffer.from(apng.subarray(offset + 4, offset + 8)).toString();
    pngTypes.push(type);
    if (type === 'acTL') assert.equal(new DataView(apng.buffer, apng.byteOffset + offset + 8).getUint32(0), 2);
    offset += 8 + size + 4;
  }
  assert.deepEqual(pngTypes, ['IHDR', 'acTL', 'fcTL', 'IDAT', 'fcTL', 'fdAT', 'IEND']);
  assert.throws(() => buildApng([Uint8Array.of(1, 2, 3)], 10, 10, 83));
  // Interface: botões da abertura/encerramento e fps novos no código.
  const player = readFileSync(new URL('../player.html', import.meta.url), 'utf8');
  assert.equal(player.includes('id="retrospective-cover-animation-download"'), true);
  assert.equal(player.includes('id="retrospective-outro-animation-download"'), true);
  assert.equal(player.includes('Salvar animação da abertura'), true);
  assert.equal(player.includes('Salvar animação do encerramento'), true);
  const retro = readFileSync(new URL('../js/retrospective.js', import.meta.url), 'utf8');
  assert.equal(retro.includes('buildAnimatedWebP'), true);
  assert.equal(retro.includes('buildApng'), true);
  assert.equal(retro.includes('drawCover(coverContext, current, localTime / PREVIEW_HOLD_MS)'), true);
  assert.equal(retro.includes('delay: spec.gifFrameDelayMs'), true);
  assert.equal(retro.includes('captureStream(0)'), true);
  assert.equal(retro.includes('artworkGenerating'), true);
});

check('aviso de amizade visível: inline junto ao formulário e toast no topo', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const player = read('../player.html');
  const css = read('../css/styles.css');
  const app = read('../js/app.js');
  // Status inline logo após os formulários, antes do restante do painel
  // (antes ficava depois da lista de amigos, fora da vista).
  const statusAt = player.indexOf('id="social-status"');
  assert.ok(statusAt > player.indexOf('id="profile-search-form"'));
  assert.ok(statusAt < player.indexOf('friends-weekly-top-card'));
  assert.ok(player.includes('class="social-status" id="social-status" role="status" aria-live="polite"'));
  assert.equal(player.split('id="social-status"').length - 1, 1);
  // Toast global no topo, acima dos modais, sem nascer no rodapé.
  assert.match(css, /\.toast \{ position: fixed; z-index: 300; top: calc\(16px/);
  assert.equal(/\.toast \{[^}]*bottom:/.test(css), false);
  assert.ok(css.includes('.social-status:empty { display: none; }'));
  assert.ok(css.includes('.social-status.is-error'));
  // Fluxo usa o aviso inline/toast com papel acessível e some sozinho.
  assert.ok(app.includes('function setSocialStatus('));
  assert.ok(app.includes("setSocialStatus(`Solicitação enviada para"));
  assert.ok(app.includes("status.setAttribute('aria-live'"));
  assert.ok(app.includes("elements.toast.setAttribute('role', isError ? 'alert' : 'status')"));
  assert.equal(app.includes('elements.socialStatus.textContent'), false);
});

check('cápsula do tempo: lacrada, pronta e aberta pela data', () => {
  const now = new Date('2027-01-01T12:00:00');
  const opens = capsuleOpensAt(now);
  assert.equal(opens.getFullYear(), 2028);
  assert.equal(opens.getMonth(), 0);
  assert.equal(opens.getDate(), 1);
  assert.equal(capsuleOpensAt(now, { test: true }).getTime() - now.getTime(), 60000);
  assert.equal(capsuleState({ opensAt: opens, openedAt: null }, now), 'sealed');
  assert.equal(capsuleState({ opensAt: now, openedAt: null }, now), 'ready');
  assert.equal(capsuleState({ opensAt: now, openedAt: now }, now), 'opened');
  assert.equal(capsuleState({ opensAt: { toDate: () => opens }, openedAt: null }, now), 'sealed');
  // Limite novo: 2 pendentes por par, inclusive para si mesmo. Slots
  // determinísticos novos são só 0 e 1.
  const sender = 'RIT-AAAAAA'; const recipient = 'RIT-BBBBBB';
  assert.equal(CAPSULE_PENDING_LIMIT_PER_PAIR, 2);
  assert.equal(capsuleSlotId(sender, recipient, 0), `${sender}__${recipient}__0`);
  assert.equal(capsuleSlotId(sender, recipient, 1), `${sender}__${recipient}__1`);
  assert.equal(capsuleSlotId(sender, recipient, 2), '');
  assert.equal(freeCapsuleSlot([capsuleSlotId(sender, recipient, 0)], sender, recipient), 1);
  assert.equal(freeCapsuleSlot([0, 1].map((slot) => capsuleSlotId(sender, recipient, slot)), sender, recipient), -1);
  const pendingCapsule = (slot) => ({
    id: `${sender}__${recipient}__${slot}`, senderId: sender, recipientId: recipient, openedAt: null,
  });
  const openedCapsule = (slot) => ({ ...pendingCapsule(slot), openedAt: now });
  assert.deepEqual(capsuleCreationDecision([], sender, recipient),
    { slot: 0, pendingCount: 0, reason: '' });
  assert.deepEqual(capsuleCreationDecision([pendingCapsule(0)], sender, recipient),
    { slot: 1, pendingCount: 1, reason: '' });
  assert.deepEqual(capsuleCreationDecision([pendingCapsule(0), pendingCapsule(1)], sender, recipient),
    { slot: -1, pendingCount: 2, reason: 'pending-limit' });
  // Legado acima do limite: slots 2-4 continuam existindo e contam até
  // abrir; com 3-5 pendentes não nasce outra, mesmo com slot 0/1 livre.
  assert.deepEqual(capsuleCreationDecision([2, 3, 4].map(pendingCapsule), sender, recipient),
    { slot: -1, pendingCount: 3, reason: 'pending-limit' });
  assert.deepEqual(capsuleCreationDecision([0, 1, 2, 3, 4].map(pendingCapsule), sender, recipient),
    { slot: -1, pendingCount: 5, reason: 'pending-limit' });
  // Quando o legado cai para menos de 2 pendentes, volta a poder enviar.
  assert.deepEqual(capsuleCreationDecision([pendingCapsule(4), openedCapsule(2), openedCapsule(3)], sender, recipient),
    { slot: 0, pendingCount: 1, reason: '' });
  // Já aberta não conta no limite, mas ocupa o slot até ser apagada.
  assert.deepEqual(capsuleCreationDecision([openedCapsule(0), openedCapsule(1)], sender, recipient),
    { slot: -1, pendingCount: 0, reason: 'slots-occupied' });
  // Para si mesmo vale a mesma regra por par.
  assert.deepEqual(capsuleCreationDecision([
    { id: `${sender}__${sender}__0`, senderId: sender, recipientId: sender, openedAt: null },
    { id: `${sender}__${sender}__1`, senderId: sender, recipientId: sender, openedAt: null },
  ], sender, sender), { slot: -1, pendingCount: 2, reason: 'pending-limit' });
  assert.equal(validateCapsuleMessage('  oi futuro  '), 'oi futuro');
  assert.equal(validateCapsuleMessage('x'.repeat(400)).length, 280);
  assert.equal(sanitizeFeatureTrack({ videoId: 'abcdefghijk', title: 'T', artist: 'A' }).source,
    'https://www.youtube.com/watch?v=abcdefghijk');
  assert.equal(sanitizeFeatureTrack({ videoId: 'curto' }), null);
  const player = readFileSync(new URL('../player.html', import.meta.url), 'utf8');
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.ok(player.includes('id="capsule-nav"') && player.includes('id="capsule-modal"'));
  // Lacre nas regras: conteúdo só depois da data para quem recebe.
  assert.ok(rules.includes('match /timeCapsules/{capsuleId}'));
  assert.ok(rules.includes('request.time >= capsuleEnvelope(capsuleId).opensAt'));
  assert.ok(rules.includes("duration.value(300, 'd')") && rules.includes("duration.value(5, 'm')"));
  // Nas regras, cápsula nova só nasce nos slots 0 e 1; o legado 2-4 não é
  // apagado nem bloqueado para leitura/abertura/exclusão.
  assert.ok(rules.includes("capsuleId.split('__')[2] in ['0', '1']"));
  assert.equal(rules.includes("capsuleId.split('__')[2] in ['0', '1', '2', '3', '4']"), false);
  const fourFeatures = readFileSync(new URL('../js/four-features.js', import.meta.url), 'utf8');
  const firebase = readFileSync(new URL('../js/firebase.js', import.meta.url), 'utf8');
  assert.ok(fourFeatures.includes('Limite de ${CAPSULE_PENDING_LIMIT_PER_PAIR} cápsulas pendentes'));
  assert.ok(firebase.includes('acima do limite atual de ${CAPSULE_PENDING_LIMIT_PER_PAIR}'));
  assert.equal(firebase.includes('Você já tem 5 cápsulas pendentes'), false);
});

check('passaporte musical: carimbos só de fonte conhecida', () => {
  const catalog = {
    '2024': [
      { titulo: 'A', artista: 'X', genero: 'Pop', origem: 'Brasil', ano_lancamento: 2024, youtube_link: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' },
      { titulo: 'B', artista: 'Y', genero: 'K-pop', origem: 'Coreia do Sul', ano_lancamento: 2023, youtube_link: 'https://www.youtube.com/watch?v=bbbbbbbbbbb' },
    ],
    '1995': [
      { titulo: 'C', artista: 'Z', genero: 'Rock', origem: 'Reino Unido', ano_lancamento: 1995, youtube_link: 'https://youtu.be/ccccccccccc' },
    ],
  };
  const universe = passportUniverse(catalog);
  assert.deepEqual(universe.genres, ['K-pop', 'Pop', 'Rock']);
  assert.deepEqual(universe.decades, ['Anos 1990', 'Anos 2020']);
  // Ouviu só a faixa A: carimba Pop/Brasil/Anos 2020, nada inventado.
  const passport = derivePassport({ catalog, listenedVideoIds: ['aaaaaaaaaaa', 'desconhecido1'], favoriteGenre: '', radioSeconds: 0 });
  const earned = Object.values(passport.groups).flat().filter((stamp) => stamp.earned).map((stamp) => stamp.name);
  assert.deepEqual(earned.sort(), ['Anos 2020', 'Brasil', 'Pop']);
  assert.equal(passport.earned, 3);
  assert.equal(passport.percent, Math.round(3 / passport.total * 100));
  // Gênero favorito fora do catálogo não carimba; rádio carimba Brasil.
  const radioPassport = derivePassport({ catalog, listenedVideoIds: [], favoriteGenre: 'Jazz', radioSeconds: 3600 });
  assert.deepEqual(Object.values(radioPassport.groups).flat().filter((stamp) => stamp.earned).map((stamp) => stamp.name), ['Brasil']);
  const favoritePassport = derivePassport({ catalog, listenedVideoIds: [], favoriteGenre: 'Rock', radioSeconds: 0 });
  assert.deepEqual(Object.values(favoritePassport.groups).flat().filter((stamp) => stamp.earned).map((stamp) => stamp.name), ['Rock']);
  // Catálogo real: toda faixa tem gênero do vocabulário de favoritos.
  const realCatalog = JSON.parse(readFileSync(new URL('../assets/cassettes/musicas_destaque_2020_2026.json', import.meta.url), 'utf8'));
  const tracks = Object.values(realCatalog.musicas_por_ano).flat();
  assert.ok(tracks.length > 100);
  assert.ok(tracks.every((track) => isFavoriteGenre(track.genero) && track.genero));
  const player = readFileSync(new URL('../player.html', import.meta.url), 'utf8');
  assert.ok(player.includes('id="passport-body"') && player.includes('Passaporte musical'));
});

check('fita colaborativa: 3 indicações, voto único, sem voto próprio e só dono exclui', () => {
  const me = 'RIT-AAAAAA'; const friend = 'RIT-BBBBBB'; const other = 'RIT-CCCCCC';
  assert.equal(collabEntrySlotId(me, 2), `${me}__2`);
  assert.equal(freeCollabSlot([collabEntrySlotId(me, 0), collabEntrySlotId(me, 1)], me), 2);
  assert.equal(freeCollabSlot([0, 1, 2].map((slot) => collabEntrySlotId(me, slot)), me), -1);
  const entries = [
    { id: `${me}__0`, suggesterId: me, votes: [friend, friend, other], createdAt: 2 },
    { id: `${friend}__0`, suggesterId: friend, votes: [me, friend], createdAt: 1 },
    { id: `${other}__0`, suggesterId: other, votes: [], createdAt: 3 },
  ];
  const ranked = rankCollabEntries(entries, [me, friend]);
  // Voto duplicado conta uma vez, voto próprio e de quem saiu não contam.
  assert.equal(ranked[0].id, `${friend}__0`); // empate: indicação mais antiga primeiro
  assert.equal(ranked.find((entry) => entry.id === `${me}__0`).voteCount, 1);
  assert.equal(ranked.find((entry) => entry.id === `${friend}__0`).voteCount, 1);
  assert.equal(canVoteCollabEntry(entries[0], me, [me, friend]), false);
  assert.equal(canVoteCollabEntry(entries[1], me, [me, friend]), true);
  assert.equal(canVoteCollabEntry(entries[1], other, [me, friend]), false);
  // Excluir a fita: só o dono, aberta ou encerrada; participante sai,
  // mas não exclui. A limpeza apaga cada indicação uma vez só.
  assert.equal(canDeleteCollabTape({ ownerId: me, status: 'open' }, me), true);
  assert.equal(canDeleteCollabTape({ ownerId: me, status: 'closed' }, me), true);
  assert.equal(canDeleteCollabTape({ ownerId: me, status: 'open' }, friend), false);
  assert.equal(canDeleteCollabTape({ ownerId: me, status: 'closed' }, other), false);
  assert.equal(canDeleteCollabTape(null, me), false);
  assert.deepEqual(
    collabTapeDeletionEntryIds([{ id: `${me}__0` }, { id: `${friend}__0` }, { id: `${me}__0` }, { id: '' }, null]),
    [`${me}__0`, `${friend}__0`],
  );
  assert.deepEqual(collabTapeDeletionEntryIds([]), []);
  const player = readFileSync(new URL('../player.html', import.meta.url), 'utf8');
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const fourFeatures = readFileSync(new URL('../js/four-features.js', import.meta.url), 'utf8');
  const firebase = readFileSync(new URL('../js/firebase.js', import.meta.url), 'utf8');
  assert.ok(player.includes('id="collab-nav"') && player.includes('id="collab-modal"'));
  assert.ok(rules.includes('match /collabTapes/{tapeId}'));
  assert.ok(rules.includes("entryId.split('__')[1] in ['0', '1', '2']"));
  assert.ok(rules.includes('resource.data.suggesterId != myRitmixelId()'));
  // Botão e confirmação só do dono; lote apaga indicações e a fita.
  assert.ok(fourFeatures.includes('canDeleteCollabTape(tape, profile().ritmixelId)'));
  assert.ok(fourFeatures.includes('data-tape-delete-confirm'));
  assert.ok(fourFeatures.includes('foi excluída pelo dono'));
  assert.ok(firebase.includes('export async function deleteCollabTape'));
  assert.ok(firebase.includes('batch.delete(collabTapeDoc(tapeId))'));
  // Regras: dono exclui a fita; indicação alheia só no lote da exclusão.
  assert.ok(rules.includes('myRitmixelId() == resource.data.ownerId'));
  assert.ok(rules.includes('!existsAfter(/databases/$(database)/documents/collabTapes/$(tapeId))'));
});

check('prateleira de vinis: artistas ordenados pelas reproduções reais', () => {
  const shelf = deriveVinylShelf([
    { videoId: 'aaaaaaaaaaa', title: 'A1', artist: 'Artista A', count: 3 },
    { videoId: 'bbbbbbbbbbb', title: 'A2', artist: 'Artista A', count: 5 },
    { videoId: 'ccccccccccc', title: 'B1', artist: 'Artista B', count: 10 },
    { videoId: 'ddddddddddd', title: 'Sem artista', artist: '', count: 99 },
    { videoId: 'curto', title: 'Inválida', artist: 'Artista C', count: 50 },
  ]);
  assert.deepEqual(shelf.map((artist) => artist.name), ['Artista B', 'Artista A']);
  assert.equal(shelf[1].count, 8);
  assert.equal(shelf[1].videoId, 'bbbbbbbbbbb'); // música mais ouvida do artista
  assert.deepEqual(deriveVinylShelf([]), []);
  assert.equal(sanitizeVinylShelf({ artists: shelf }).artists.length, 2);
  assert.equal(sanitizeVinylShelf({ artists: [] }), null);
  assert.deepEqual(sanitizePassportSummary({ earned: 3, total: 10, percent: 30, genres: 2, countries: 1, decades: 0 }),
    { earned: 3, total: 10, percent: 30, genres: 2, countries: 1, decades: 0 });
  const player = readFileSync(new URL('../player.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
  assert.ok(player.includes('id="vinyl-shelf-body"'));
  assert.ok(css.includes('@keyframes vinyl-spin'));
  assert.ok(css.includes('prefers-reduced-motion'));
});

check('versão de cache consistente em entradas, imports e JSONs locais', () => {
  // Navegador não pode misturar módulo novo com antigo em cache (erro
  // "does not provide an export named ..."): toda entrada HTML, import
  // relativo e JSON local carrega o mesmo marcador ?v=AAAAMMDD-N.
  // Para subir a versão: node tools/bump-version.mjs AAAAMMDD-N
  const root = new URL('../', import.meta.url);
  const files = [
    ...readdirSync(root).filter((name) => name.endsWith('.html')),
    ...readdirSync(new URL('js/', root)).filter((name) => name.endsWith('.js')).map((name) => `js/${name}`),
  ];
  const patterns = [
    /(?:src|href)="\.\/(?:js|css)\/[^"?]+\.(?:js|css)(\?v=[^"]*)?"/g,
    /(?:from\s+|import\s*\(\s*)['"]\.\.?\/[^'"]+?\.js(\?v=[^'"]*)?['"]/g,
    /new URL\(['"]\.\.?\/[^'"]+?\.(?:js|json)(\?v=[^'"]*)?['"]/g,
  ];
  const versions = new Set();
  let references = 0;
  for (const file of files) {
    const source = readFileSync(new URL(file, root), 'utf8');
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        references += 1;
        assert.ok(match[1], `${file}: referência local sem ?v= (${match[0]})`);
        versions.add(match[1].slice(3));
      }
    }
  }
  assert.ok(references >= 80, `referências versionadas: ${references}`);
  assert.equal(versions.size, 1, `versões misturadas: ${[...versions].join(', ')}`);
  assert.match([...versions][0], /^\d{8}-\d+$/);
});

console.log(`\n${passed} verificações passaram.`);
