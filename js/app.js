import { getCurrentUser, loadOrCreateProfile, saveFavoriteGenre, saveAvatar, getPublicProfile, subscribeToOwnProfile, subscribeToPublicProfile, subscribeToFriendProfiles, updateCurrentListening, subscribeToNotifications, sendFriendRequest, answerFriendRequest, removeFriend, blockUser, unblockUser, setFavoriteFriend, loadBlockedUserProfiles, saveAcceptFriendRequests, saveInvisibleMode, markFriendRequestNotification, saveListeningInterval, recordVideoPlayback, loadAnnualListeningStats, loadFriendSuggestions, createDjRoom, joinDjRoom, leaveDjRoom, setDjRoomReference, clearDjRoomReference, updateDjRoom, updateDjQueueMetadata, subscribeToDjRoom, updateDjParticipantListening, updateDjQueueItemReaction, clearDjLegacyReaction, AVATARS, DEFAULT_AVATAR, signInWithGoogle, signOutGoogle, saveLegalAcceptance, watchAuth, loadRitmixelPlaylists, loadSavedRitmixelPlaylists, subscribeToRitmixelPlaylists, subscribeToSavedRitmixelPlaylists, createRitmixelPlaylist, updateRitmixelPlaylist, deleteRitmixelPlaylist, addRitmixelPlaylistItem, updateRitmixelPlaylistItemsMetadata, removeRitmixelPlaylistItem, removeSavedRitmixelPlaylist, subscribeToGlobalVideoRanking, savePinnedTrack, saveAchievementIds, loadWeeklySummary, loadAchievementInputs, loadGlobalVideoRanking, suggestDjTrack, removeDjSuggestion, saveDisplayName, saveThemeColor, isVip, COMMON_AVATARS, SPECIAL_AVATARS } from './firebase.js?v=20270102-1';
import { createYouTubePlayer, cueEntry, getCurrentVideoData, getPlayer, isUnavailableErrorCode, parseYouTubeLink, playEntry } from './youtube-player.js?v=20270102-1';
import { fetchYouTubeMetadata } from './youtube-metadata.js?v=20270102-1';
import { METADATA_RETRY_POLICY, cleanMetadataText, entryVideoId, mergeEntryMetadata, metadataDisplayArtist, metadataDisplayTitle, metadataRetryDelayMs, needsMetadata } from './metadata-policy.js?v=20270102-1';
import { canAddDuplicateLink, canAddQueueEntry, isLinkInQueue, trimQueueToVisitorLimit, VISITOR_QUEUE_LIMIT } from './queue-policy.js?v=20270102-1';
import { canCountListeningTime, isPlayableQueueEntry } from './playback-policy.js?v=20270102-1';
import { DEFAULT_MUSIC_ARTWORK, applyBrandLogo, loadMusicArtCatalog, resolveTrackArtwork } from './music-art.js?v=20270102-1';
import { getProfileBaseColor, loadBadgeCatalog, renderBadges } from './badges.js?v=20270102-1';
import { hasCurrentLegalAcceptance, requestRitmixelConsent, showAccountTransition, hideAccountTransition, TERMS_VERSION, PRIVACY_VERSION } from './account-ui.js?v=20270102-1';
import { drawRetrospective, setRetrospectiveState, setRetrospectiveVip, setRetrospectiveYearOptions } from './retrospective.js?v=20270102-1';
import { loadCassetteCatalog, getCassetteComingYear, getCassetteCurrentYear, getCassetteYears, buildCassetteQueue } from './cassettes.js?v=20270102-1';
import { CUSTOM_PLAYLIST_ITEM_LIMIT, FAVORITE_PLAYLIST_ITEM_LIMIT, MAX_CUSTOM_PLAYLISTS } from './playlist-policy.js?v=20270102-1';
import { currentListeningAction, isRadioListening, isInvisibleMode } from './current-listening.js?v=20270102-1';
import { filterFriendsBySearch, mutualFriendIds, sortFriendsFavoritesFirst } from './friendship-policy.js?v=20270102-1';
import { FAVORITE_GENRE_GROUPS, canSaveFavoriteGenre } from './favorite-genres.js?v=20270102-1';
import { DJ_REACTIONS, buildDjListeningPresence, canUseDjReaction, djParticipantListeningLabel, djQueueItemKey, djReactionTarget, getDjQueueItemReaction, isVipDjReaction, pruneDjQueueReactions, summarizeDjQueueItemReactions, summarizeDjRoomStats } from './dj-room-policy.js?v=20270102-1';
import { THEME_COLORS, canSaveDisplayName, canSeekLyrics, effectiveThemeColor, cleanLyricsQuery, currentLyricIndex, isLyricsAdState, lyricsAdOffsetSeconds, lyricsSyncTime, parseLrc, selectLyricsCandidate, shouldApplyLyricsResponse, validateDisplayName, vipOptionsVisibility, vipTrackActionsVisibility } from './vip-policy.js?v=20270102-1';
import { applyThemeColor, syncThemeFromProfile } from './theme.js?v=20270102-1';
import { ACHIEVEMENTS, DJ_SUGGESTION_LIMIT, KEYBOARD_SHORTCUTS, aggregateFriendsWeeklyTop, currentStreakDays, deriveAchievements, djSuggestionList, isTypingTarget, sanitizePinnedTrack, selectSurpriseTracks, shortcutAction, summarizeWeek, weekKeyFor } from './features-policy.js?v=20270102-1';
import { calculateRetrospectiveMetrics } from './retrospective-metrics.js?v=20270102-1';
import { fourFeaturesPublicHtml, initFourFeatures, openCapsulePanel, openCollabPanel, openPassportPanel, refreshFourFeatures } from './four-features.js?v=20270102-1';
import { loadOpenedCapsulesForYear } from './firebase.js?v=20270102-1';

const QUEUE_KEY = 'ritmixel.queue.v1';
const REPEAT_QUEUE_KEY = 'ritmixel.queue.repeat.v1';
const PLAYBACK_KEY = 'ritmixel.playback.v1';
const YT_STATE = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
const $ = (selector) => document.querySelector(selector);

const elements = {
  addForm: $('#link-form'),
  addButton: $('#link-form .add-button'),
  linkInput: $('#youtube-link'),
  status: $('#player-status'),
  title: $('#track-title'),
  trackArtist: $('#track-artist'),
  artistImage: $('#artist-gif'),
  artistName: $('#artist-name'),
  artistDescription: $('#artist-description'),
  gifLabel: $('#gif-label'),
  playlistProgress: $('#playlist-progress'),
  favoriteCurrentButton: $('#favorite-current-button'),
  cassettesOpenButton: $('#cassettes-open-button'),
  cassettesModal: $('#cassettes-modal'),
  cassettesModalClose: $('#cassettes-modal-close'),
  cassettesYearPicker: $('#cassettes-year-picker'),
  cassettesComingNotice: $('#cassettes-coming-notice'),
  cassettesCover: $('#cassettes-cover'),
  cassettesYearTitle: $('#cassettes-year-title'),
  cassettesYearSummary: $('#cassettes-year-summary'),
  cassettesPlayYear: $('#cassettes-play-year'),
  cassettesStatus: $('#cassettes-status'),
  cassettesTrackList: $('#cassettes-track-list'),
  queue: $('#queue-list'),
  queueCount: $('#queue-count'),
  queueStorage: $('#queue-storage'),
  queueEmpty: $('#queue-empty'),
  queueArtwork: $('#queue-empty-art'),
  clearQueue: $('#clear-queue'),
  repeatQueueButton: $('#repeat-queue-button'),
  playButton: $('#play-button'),
  playIcon: $('#play-icon'),
  previousButton: $('#previous-button'),
  nextButton: $('#next-button'),
  seek: $('#seek-range'),
  currentTime: $('#current-time'),
  duration: $('#duration-time'),
  volume: $('#volume-range'),
  volumeOutput: $('#volume-output'),
  visualizerIndicator: $('.artist-indicator'),
  youtubeFrame: $('#youtube-frame'),
  youtubeApiAlert: $('#youtube-api-alert'),
  youtubeApiAlertText: $('#youtube-api-alert-text'),
  youtubeApiRetry: $('#youtube-api-retry'),
  playerBackdropLayers: [...document.querySelectorAll('.player-backdrop-layer')],
  queueLoginNotice: $('#queue-login-notice'),
  queueLoginAction: $('#queue-login-action'),
  liveAnnouncement: $('#live-announcement'),
  toast: $('#toast'),
  profilePhoto: $('#profile-photo'),
  profileUid: $('#profile-uid'),
  profileTools: $('#profile-tools'),
  avatarPicker: $('#avatar-picker'),
  avatarStatus: $('#avatar-status'),
  friendForm: $('#friend-form'),
  friendId: $('#friend-id'),
  profileSearchForm: $('#profile-search-form'),
  searchUserId: $('#search-user-id'),
  friendList: $('#friend-list'),
  friendSearch: $('#friend-search'),
  friendSearchInput: $('#friend-search-input'),
  friendSuggestions: $('#friend-suggestions'),
  socialStatus: $('#social-status'),
  globalRankingNav: $('.global-ranking-nav'),
  friendsNav: $('.friends-nav'),
  profileNav: $('.profile-nav'),
  playlistsNav: $('.playlists-nav'),
  topNav: $('#top-nav'),
  mobileMenuToggle: $('#mobile-menu-toggle'),
  mobileMenuClose: $('#mobile-menu-close'),
  mobileSidebarBackdrop: $('#mobile-sidebar-backdrop'),
  friendsModal: $('#friends-modal'),
  friendsModalClose: $('#friends-modal-close'),
  friendsLoginNotice: $('#friends-login-notice'),
  friendsLoginMessage: $('#friends-login-message'),
  friendsLoginAction: $('#friends-login-action'),
  friendsSocialContent: $('#friends-social-content'),
  notificationList: $('#notification-list'),
  notificationCount: $('#notification-count'),
  notificationModal: $('#notifications-modal'),
  notificationModalClose: $('#notifications-modal-close'),
  notificationsNav: $('.notifications-nav'),
  profileModal: $('#profile-modal'),
  profileModalClose: $('#profile-modal-close'),
  profileModalContent: $('#profile-modal-content'),
  profilePanelModal: $('#profile-panel-modal'),
  profilePanelDialog: $('#profile-section'),
  profilePanelClose: $('#profile-panel-close'),
  retrospectiveModal: $('#retrospective-modal'),
  retrospectiveModalClose: $('#retrospective-modal-close'),
  retrospectiveNav: $('#retrospective-nav'),
  globalRankingModal: $('#global-ranking-modal'),
  globalRankingModalClose: $('#global-ranking-modal-close'),
  globalRankingStatus: $('#global-ranking-status'),
  globalRankingList: $('#global-ranking-list'),
  djNav: $('.dj-nav'),
  djModal: $('#dj-modal'),
  djModalClose: $('#dj-modal-close'),
  djLoginNotice: $('#dj-login-notice'),
  djLoginAction: $('#dj-login-action'),
  djContent: $('#dj-content'),
  djCreateButton: $('#dj-create-button'),
  djJoinForm: $('#dj-join-form'),
  djJoinInput: $('#dj-join-input'),
  djStatus: $('#dj-status'),
  djStatusBadge: $('#dj-status-badge'),
  djSetup: $('#dj-setup'),
  djWorkspace: $('#dj-workspace'),
  djRoomCode: $('#dj-room-code'),
  djShareCode: $('#dj-share-code'),
  djCopyCode: $('#dj-copy-code'),
  djSyncButton: $('#dj-sync-button'),
  djParticipants: $('#dj-participants'),
  djQueue: $('#dj-queue'),
  djQueueLoading: $('#dj-queue-loading'),
  djLeaveButton: $('#dj-leave-button'),
  djParticipantsTitle: $('#dj-participants-title'),
  djReactionsTitle: $('#dj-reactions-title'),
  djReactionsTotal: $('#dj-reactions-total'),
  djReactionsNote: $('#dj-reactions-note'),
  djReactionBars: $('#dj-reaction-bars'),
  djReactionButtons: [...document.querySelectorAll('[data-dj-reaction]')],
  playlistModal: $('#playlist-modal'),
  playlistSection: $('#playlist-section'),
  playlistModalClose: $('#playlist-modal-close'),
  playlistCreateForm: $('#playlist-create-form'),
  playlistNewTitle: $('#playlist-new-title'),
  playlistNewVisibility: $('#playlist-new-visibility'),
  playlistManagerStatus: $('#playlist-manager-status'),
  playlistManagerSelect: $('#playlist-manager-select'),
  playlistPlayButton: $('#playlist-play-button'),
  playlistMetadataForm: $('#playlist-metadata-form'),
  playlistEditTitle: $('#playlist-edit-title'),
  playlistEditVisibility: $('#playlist-edit-visibility'),
  playlistDeleteButton: $('#playlist-delete-button'),
  playlistAddItemForm: $('#playlist-add-item-form'),
  playlistItemLink: $('#playlist-item-link'),
  playlistItemHint: $('#playlist-item-hint'),
  playlistItemList: $('#playlist-item-list'),
  savedPlaylistsList: $('#saved-playlists-list'),
  profileBadges: $('#profile-badges'),
  listeningCard: $('#listening-card'),
  listeningCurrent: $('#listening-current'),
  listeningTotal: $('#listening-total'),
  listeningDot: $('#listening-dot'),
  profileName: $('#profile-name'),
  profileEmail: $('#profile-email'),
  profileSync: $('#profile-sync'),
  profileCreated: $('#profile-created'),
  profileMemberDays: $('#profile-member-days'),
  profileQueueCount: $('#profile-queue-count'),
  profileVideoCount: $('#profile-video-count'),
  profilePlaylistCount: $('#profile-playlist-count'),
  profileNowPlaying: $('#profile-now-playing'),
  profileNowPlayingTrack: $('#profile-now-playing-track'),
  profileLogin: $('#profile-login'),
  favoriteGenreForm: $('#favorite-genre-form'),
  favoriteGenre: $('#favorite-genre'),
  favoriteGenreSave: $('#favorite-genre-save'),
  favoriteGenreStatus: $('#favorite-genre-status'),
  friendRequestsSetting: $('#friend-requests-setting'),
  friendRequestsSwitch: $('#friend-requests-switch'),
  friendRequestsSwitchLabel: $('#friend-requests-switch-label'),
  friendRequestsStatus: $('#friend-requests-status'),
  removeFriendModal: $('#remove-friend-modal'),
  removeFriendText: $('#remove-friend-text'),
  removeFriendCancel: $('#remove-friend-cancel'),
  removeFriendConfirm: $('#remove-friend-confirm'),
  invisibleModeSetting: $('#invisible-mode-setting'),
  invisibleModeSwitch: $('#invisible-mode-switch'),
  invisibleModeSwitchLabel: $('#invisible-mode-switch-label'),
  invisibleModeNotice: $('#invisible-mode-notice'),
  invisibleModeStatus: $('#invisible-mode-status'),
  blockedUsersSection: $('#blocked-users-section'),
  warpedVinylNav: $('#warped-vinyl-nav'),
  warpedVinylCount: $('#warped-vinyl-count'),
  warpedVinylModal: $('#warped-vinyl-modal'),
  warpedVinylClose: $('#warped-vinyl-close'),
  weekNav: $('#week-nav'),
  weekModal: $('#week-modal'),
  weekClose: $('#week-close'),
  blockedUsersList: $('#blocked-users-list'),
  blockedUsersStatus: $('#blocked-users-status'),
  blockUserModal: $('#block-user-modal'),
  blockUserTitle: $('#block-user-title'),
  blockUserText: $('#block-user-text'),
  blockUserCancel: $('#block-user-cancel'),
  blockUserConfirm: $('#block-user-confirm'),
  surpriseButton: $('#surprise-button'),
  surpriseNote: $('#surprise-note'),
  surpriseNoteText: $('#surprise-note-text'),
  surpriseUndo: $('#surprise-undo'),
  surpriseNoteClose: $('#surprise-note-close'),
  shortcutsNav: $('#shortcuts-nav'),
  shortcutsBackdrop: $('#shortcuts-backdrop'),
  shortcutsPanel: $('#shortcuts-panel'),
  shortcutsClose: $('#shortcuts-close'),
  shortcutsList: $('#shortcuts-list'),
  pinnedTrackSection: $('#pinned-track-section'),
  pinnedTrackCard: $('#pinned-track-card'),
  pinnedTrackForm: $('#pinned-track-form'),
  pinnedTrackLink: $('#pinned-track-link'),
  pinnedTrackSubmit: $('#pinned-track-submit'),
  pinnedTrackCurrent: $('#pinned-track-current'),
  pinnedTrackFavorites: $('#pinned-track-favorites'),
  pinnedTrackRemove: $('#pinned-track-remove'),
  pinnedTrackStatus: $('#pinned-track-status'),
  weeklySummarySection: $('#weekly-summary-section'),
  weeklySummaryRange: $('#weekly-summary-range'),
  weeklySummaryBody: $('#weekly-summary-body'),
  achievementsSection: $('#achievements-section'),
  achievementsSummary: $('#achievements-summary'),
  achievementsGrid: $('#achievements-grid'),
  friendsWeeklyTopList: $('#friends-weekly-top-list'),
  djSuggestionForm: $('#dj-suggestion-form'),
  djSuggestionLink: $('#dj-suggestion-link'),
  djSuggestionSubmit: $('#dj-suggestion-submit'),
  djSuggestionsList: $('#dj-suggestions-list'),
  djSuggestionsCount: $('#dj-suggestions-count'),
  djSuggestionsStatus: $('#dj-suggestions-status'),
  djSuggestionsHostHint: $('#dj-suggestions-host-hint'),
  specialAvatarSection: $('#special-avatar-section'),
  specialAvatarPicker: $('#special-avatar-picker'),
  specialAvatarNote: $('#special-avatar-note'),
  profileVipCrown: $('#profile-vip-crown'),
  displayNameForm: $('#display-name-form'),
  displayNameInput: $('#display-name-input'),
  displayNameSave: $('#display-name-save'),
  displayNameCount: $('#display-name-count'),
  displayNameStatus: $('#display-name-status'),
  displayNameNote: $('#display-name-note'),
  themeColorCard: $('#theme-color-card'),
  themeColorPicker: $('#theme-color-picker'),
  themeColorNote: $('#theme-color-note'),
  themeColorStatus: $('#theme-color-status'),
  vipTrackActions: $('#vip-track-actions'),
  lyricsButton: $('#lyrics-button'),
  lyricsPanel: $('#lyrics-panel'),
  lyricsClose: $('#lyrics-close'),
  lyricsTitle: $('#lyrics-title'),
  lyricsStatus: $('#lyrics-status'),
  lyricsLines: $('#lyrics-lines'),
  partyModeButton: $('#party-mode-button'),
  partyMode: $('#party-mode'),
  partyClose: $('#party-close'),
  partyClock: $('#party-clock'),
  partyCover: $('#party-cover'),
  partyTitle: $('#party-title'),
  partyArtist: $('#party-artist'),
  partyQueue: $('#party-queue'),
  djStats: $('#dj-stats'),
  djStatsGrid: $('#dj-stats-grid'),
  djStatsAge: $('#dj-stats-age'),
  capsuleNav: $('#capsule-nav'),
  capsuleModal: $('#capsule-modal'),
  capsuleClose: $('#capsule-close'),
  collabNav: $('#collab-nav'),
  collabModal: $('#collab-modal'),
  collabClose: $('#collab-close'),
};

let queue = readQueue();
let repeatQueueEnabled = readRepeatQueue();
let currentQueueId = null;
let playerQueueId = null;
let playerReady = false;
let isSeeking = false;
let signedInUser = null;
let authStateSequence = 0;
let profile = null;
let profileLoadError = false;
let friendProfiles = [];
let friendProfilesLoaded = false;
let friendProfilesError = false;
let notifications = [];
let notificationsLoaded = false;
let notificationsError = '';
let isSavingFavoriteGenre = false;
let isSavingDisplayName = false;
let isSavingThemeColor = false;
let themeColorPickerKey = '';
let pendingThemeColor = '';
let isSavingFriendRequests = false;
let isSavingInvisibleMode = false;
let pendingRemoveFriend = null;
let removingFriendId = '';
let friendSearchQuery = '';
let pendingBlockAction = null;
let blockingUserId = '';
const savingFavoriteFriendIds = new Set();
let blockedProfiles = [];
let blockedProfilesKey = '';
let blockedProfilesRequestId = 0;
let lastSocialProfileKey = '';
let favoriteGenreDirty = false;
let failedProfilePhotoUrl = '';
let listeningStartedAt = 0;
let listeningLastSyncAt = 0;
let countedPlaybackKey = '';
let retrospectiveStats = { videoPlays: 0, distinctVideos: 0, tracks: [], topArtist: null, monthSeconds: Array(12).fill(0), peakMonth: null, dailyListening: [], periodSeconds: { night: 0, morning: 0, afternoon: 0, evening: 0 }, comparison: null };
let retrospectiveRequestId = 0;
let lyricsRequestToken = 0;
let toastTimeout;
let playerCreation;
let musicArtCatalog = DEFAULT_MUSIC_ARTWORK;
let badgeCatalog = [];
let idleArtworkVisible = true;
let lastArtistTrackKey = '';
let currentListeningPublishedKey = '';
let currentListeningPublishTimer = 0;
let currentListeningWriteChain = Promise.resolve();
let artistVisualTimer;
let playerBackdropVideoId = '';
let playerBackdropRequest = 0;
let ownedPlaylists = [];
let savedPlaylists = [];
let ownedPlaylistsLoaded = false;
let savedPlaylistsLoaded = false;
let ownedPlaylistsError = '';
let savedPlaylistsError = '';
let selectedRitmixelPlaylistId = 'favorites';
let favoriteItemKeys = new Set();
let favoriteItemsLoaded = false;
let globalTopVideoIds = new Set();
let annualTopVideoIds = new Set();
let queueGlobalRankingUnsubscribe = null;
let queueAnnualRankingUnsubscribe = null;
let cassetteCatalog = {};
let selectedCassetteYear = '';
let cassetteCatalogLoading = true;
let cassetteCatalogError = '';
const pendingCassetteFavoriteKeys = new Set();
let globalRankingPeriod = String(new Date().getFullYear());
let globalRankingRequestId = 0;
let publicProfileRequestId = 0;
let activePublicProfile = null;
let activePublicProfilePlaylists = [];
let activePublicProfileOwnPlaylists = [];
let activePublicProfileSavedPlaylists = [];
let activePublicProfileReturnToFriends = false;
let ownProfileUnsubscribe = null;
let friendProfilesUnsubscribe = null;
let friendSuggestions = [];
let friendSuggestionsLoading = false;
let friendSuggestionsError = '';
let friendSuggestionsRequestId = 0;
let friendSuggestionsFriendKey = '';
let notificationsUnsubscribe = null;
let ownedPlaylistsUnsubscribe = null;
let savedPlaylistsUnsubscribe = null;
let publicProfileUnsubscribers = [];
let globalRankingUnsubscribe = null;
let djRoomUnsubscribe = null;
let djRoomId = '';
let djRoom = null;
let djRoomSyncing = false;
let djQueueWriteChain = Promise.resolve();
let djQueueExpectedSignature = '';
let djQueueSyncTimer = 0;
let djQueuePendingSnapshot = null;
let playRequestSequence = 0;
let playbackState = 'idle';
let consecutivePlaybackErrors = 0;
let restoredPositionSeconds = 0;
let lastPlaybackPersistAt = 0;
const pendingQueueKeys = new Set();
const pendingCassetteQueueKeys = new Set();
let djQueueLoading = false;
let djQueueLoadingSignature = '';
let djPresencePublishedKey = '';
let djPresenceWriteChain = Promise.resolve();
let djReactionSaving = false;
let djSuggestionSaving = false;
let surpriseUndoState = null;
let weeklySummaryData = null;
let weeklySummaryRequestId = 0;
let achievementsData = null;
let achievementsRequestId = 0;
let lastVolumeBeforeMute = 70;
let djLegacyReactionCleanupKey = '';
// Enriquecimento de metadados: um trabalho por videoId, com novas
// tentativas limitadas; esgotado vira texto honesto, não placeholder eterno.
const metadataJobs = new Map();
const metadataExhaustedVideoIds = new Set();
const metadataPendingVideoIds = [];
let metadataActiveJobs = 0;
const djMetadataPendingWrites = new Map();
let djMetadataWriteChain = Promise.resolve();
let djMetadataWriteTimer = 0;
let djMetadataWriteAttempts = 0;

function stopRealtimeSubscription(unsubscribe) {
  if (typeof unsubscribe !== 'function') return;
  try { unsubscribe(); } catch (error) { console.warn('Não foi possível encerrar uma atualização em tempo real.', error); }
}

function clearSessionRealtimeSubscriptions() {
  stopRealtimeSubscription(ownProfileUnsubscribe);
  stopRealtimeSubscription(friendProfilesUnsubscribe);
  stopRealtimeSubscription(notificationsUnsubscribe);
  stopRealtimeSubscription(ownedPlaylistsUnsubscribe);
  stopRealtimeSubscription(savedPlaylistsUnsubscribe);
  stopRealtimeSubscription(djRoomUnsubscribe);
  publicProfileUnsubscribers.forEach(stopRealtimeSubscription);
  ownProfileUnsubscribe = null;
  friendProfilesUnsubscribe = null;
  notificationsUnsubscribe = null;
  ownedPlaylistsUnsubscribe = null;
  savedPlaylistsUnsubscribe = null;
  djRoomUnsubscribe = null;
  window.clearTimeout(djQueueSyncTimer);
  djQueueSyncTimer = 0;
  djQueuePendingSnapshot = null;
  djQueueExpectedSignature = '';
  djQueueLoading = false;
  djQueueLoadingSignature = '';
  publicProfileUnsubscribers = [];
  publicProfileRequestId += 1;
  activePublicProfile = null;
  activePublicProfilePlaylists = [];
  activePublicProfileOwnPlaylists = [];
  activePublicProfileSavedPlaylists = [];
}

function renderDjQueueLoading() {
  if (!elements.djQueueLoading) return;
  const active = Boolean(djQueueLoading && isDjHost());
  elements.djQueueLoading.hidden = !active;
  elements.djQueueLoading.setAttribute('aria-busy', String(active));
}

function startDjQueueLoading() {
  if (!isDjHost()) return;
  djQueueLoading = true;
  djQueueLoadingSignature = '';
  renderDjQueueLoading();
  renderQueue();
}

function djRoomLink(roomId = djRoomId) {
  return `${window.location.origin}${window.location.pathname}#dj-room=${encodeURIComponent(roomId)}`;
}

function extractDjRoomId(value) {
  const raw = String(value || '').trim().toUpperCase();
  const match = raw.match(/(?:#?DJ-ROOM=|DJ-ROOM\/)([A-Z0-9_-]{8,40})$/i);
  return match ? match[1] : raw.replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
}

function isDjHost() { return Boolean(djRoom && profile && djRoom.hostId === profile.ritmixelId); }
function isDjListener() { return Boolean(djRoom && !isDjHost()); }
function djQueueSignature(entries) {
  return (Array.isArray(entries) ? entries : []).map((entry) => [
    entry?.queueId || '',
    entry?.kind || '',
    entry?.videoId || '',
    entry?.playlistId || '',
    entry?.source || '',
    entry?.title || '',
    entry?.artist || '',
    entry?.thumbnail || '',
  ].map((value) => String(value).replaceAll('|', '%7C')).join('~')).join('|');
}


// Faixa real do player local: a que está carregada/tocando aqui, mesmo
// que o currentIndex da sala ainda esteja na música anterior. Só numa
// troca em andamento (loading/cued) a seleção nova é a referência.
// É exibição/reação — não mexe na sincronização da sala.
function localDjEntry() {
  const playerEntry = queue.find((entry) => entry.queueId === playerQueueId) || null;
  if (playbackState === 'loading' || playbackState === 'cued') return activeEntry() || playerEntry;
  return playerEntry || activeEntry();
}

function localDjEntryIndex(entry) {
  return entry ? queue.findIndex((item) => item.queueId === entry.queueId) : -1;
}

// Presença na sala: cada participante publica no próprio registro o que
// está tocando no player dele. É só exibição — não sincroniza nada.
function publishDjPresence(listening) {
  if (!djRoomId || !signedInUser || !profile) return;
  if (djRoom && !(djRoom.memberIds || []).includes(profile.ritmixelId)) return;
  const value = isInvisibleMode(profile)
    ? { hidden: true, queueId: '', videoId: '', title: '', artist: '', isPlaying: false }
    : listening;
  const key = `${djRoomId}|${value ? `${value.hidden ? 'hidden' : ''}|${value.queueId || ''}|${value.videoId || ''}|${value.title || ''}|${value.artist || ''}|${value.isPlaying ? 'playing' : 'paused'}` : 'idle'}`;
  if (key === djPresencePublishedKey) return;
  djPresencePublishedKey = key;
  const roomId = djRoomId;
  djPresenceWriteChain = djPresenceWriteChain
    .catch(() => {})
    .then(() => updateDjParticipantListening(roomId, value))
    .catch((error) => {
      if (djPresencePublishedKey === key) djPresencePublishedKey = '';
      console.warn('Não foi possível publicar sua presença na Sala DJ.', error);
    });
}

function syncDjPresenceFromPlayer() {
  if (!djRoom) return;
  const entry = localDjEntry();
  if (!entry || playbackState === 'idle') { publishDjPresence(null); renderDjReactions(); return; }
  publishDjPresence(buildDjListeningPresence(djRoom, entry, {
    isPlaying: playbackState === 'playing' || playbackState === 'ad',
    localIndex: localDjEntryIndex(entry),
  }));
  renderDjReactions();
}

// Cartão do participante: o próprio cartão segue a faixa real do player
// local na hora; os demais mostram só a presença que publicaram, sem
// fallback para a música atual da sala.
function djParticipantCardLabel(id, participant) {
  if (profile && id === profile.ritmixelId && !isInvisibleMode(profile)) {
    const entry = localDjEntry();
    if (entry && playbackState !== 'idle') {
      const artist = entry.artist ? ` — ${entry.artist}` : '';
      const playing = playbackState === 'playing' || playbackState === 'ad';
      return { text: `${playing ? '♪ Tocando' : 'Pausado'}: ${entry.title || 'Faixa do YouTube'}${artist}`, hidden: false };
    }
  }
  return djParticipantListeningLabel(participant, djRoom);
}

const DJ_REACTION_FACE_PATHS = {
  alegre: '<circle cx="12" cy="12" r="8.6"/><path d="M8.6 9.6h.01M15.4 9.6h.01"/><path d="M8.2 13.6c1 1.7 2.3 2.6 3.8 2.6s2.8-.9 3.8-2.6"/>',
  triste: '<circle cx="12" cy="12" r="8.6"/><path d="M8.6 9.8h.01M15.4 9.8h.01"/><path d="M8.4 16.4c1-1.5 2.2-2.2 3.6-2.2s2.6.7 3.6 2.2"/>',
  neutro: '<circle cx="12" cy="12" r="8.6"/><path d="M8.6 9.8h.01M15.4 9.8h.01"/><path d="M8.8 15.2h6.4"/>',
  raiva: '<circle cx="12" cy="12" r="8.6"/><path d="M6.9 8.2l3.4 1.5M17.1 8.2l-3.4 1.5"/><path d="M8.8 10.6h.01M15.2 10.6h.01"/><path d="M8.6 16.6c1-1.3 2.1-1.9 3.4-1.9s2.4.6 3.4 1.9"/>',
  coroa: '<path d="M4 17.5 3 8.8l4.8 3.4L12 5.6l4.2 6.6L21 8.8l-1 8.7Z"/><path d="M4.6 20.4h14.8"/>',
  fogo: '<path d="M12 3c1 3-2 4.5-2 7a3.5 3.5 0 0 0 7 0c0-1.5-.7-2.6-1.5-3.8C17.8 8 19 10 19 12.5A7 7 0 0 1 5 12.5C5 8 9 6 12 3Z"/>',
  estrela: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z"/>',
  diamante: '<path d="M7 4h10l4 5-9 11L3 9Z"/><path d="M3 9h18M12 20 8.5 9 12 4l3.5 5Z"/>',
};

// Selo VIP: coroa dourada desenhada ao lado do nome.
function vipCrownHtml(owner) {
  if (!isVip(owner)) return '';
  return '<span class="vip-crown" role="img" aria-label="VIP" title="VIP"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17.5 3 8.8l4.8 3.4L12 5.6l4.2 6.6L21 8.8l-1 8.7Z"/><path d="M4.6 20.4h14.8"/></svg></span>';
}

function djQueueRowReactionsHtml(entry) {
  const summary = summarizeDjQueueItemReactions(djRoom, djQueueItemKey(entry));
  if (!summary.total) return '';
  const chips = DJ_REACTIONS
    .filter((reaction) => summary.counts[reaction.type] > 0)
    .map((reaction) => `<span class="dj-queue-reaction" data-reaction="${reaction.type}" title="${reaction.label}: ${summary.percentages[reaction.type]}% (${summary.counts[reaction.type]} ${summary.counts[reaction.type] === 1 ? 'voto' : 'votos'})"><svg class="dj-queue-reaction-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${DJ_REACTION_FACE_PATHS[reaction.type]}</svg>${summary.percentages[reaction.type]}% · ${summary.counts[reaction.type]}</span>`)
    .join('');
  const label = DJ_REACTIONS
    .filter((reaction) => summary.counts[reaction.type] > 0)
    .map((reaction) => `${reaction.label} ${summary.percentages[reaction.type]}%`)
    .join(', ');
  return `<span class="dj-queue-reactions" role="img" aria-label="Reações desta música: ${escapeHtml(label)}">${chips}</span>`;
}

// Reação antiga (formato anterior) cujo item já saiu da fila: o próprio
// dono apaga uma vez, para não deixar dado órfão na sala.
function cleanupDjLegacyReactionIfOrphan() {
  if (!djRoom || !djRoomId || !profile) return;
  const legacy = djRoom.participants?.[profile.ritmixelId]?.reaction;
  if (!legacy?.trackKey) return;
  const inQueue = (djRoom.queue || []).some((entry) => djQueueItemKey(entry) === legacy.trackKey);
  if (inQueue) return;
  const key = `${djRoomId}|${legacy.trackKey}`;
  if (key === djLegacyReactionCleanupKey) return;
  djLegacyReactionCleanupKey = key;
  void clearDjLegacyReaction(djRoomId).catch((error) => {
    if (djLegacyReactionCleanupKey === key) djLegacyReactionCleanupKey = '';
    console.warn('Não foi possível limpar a reação antiga da Sala DJ.', error);
  });
}

function renderDjReactions() {
  // Reação segue a música que a pessoa está ouvindo de verdade, não o
  // currentIndex da sala (que pode estar uma faixa atrás).
  const entry = playbackState === 'idle' ? null : localDjEntry();
  const target = djReactionTarget(djRoom, entry, localDjEntryIndex(entry));
  const queueId = target.queueId;
  const summary = summarizeDjQueueItemReactions(djRoom, queueId);
  const myReaction = profile ? getDjQueueItemReaction(djRoom, queueId, profile.ritmixelId) : null;
  if (elements.djReactionsTitle) {
    const title = entry?.title || '';
    const artist = entry?.artist || '';
    const heading = entry
      ? `Reações a ${artist ? `${artist} — ` : ''}${title || 'esta música'}`
      : 'Reações à música que você está ouvindo';
    elements.djReactionsTitle.textContent = heading;
    elements.djReactionsTitle.title = heading;
  }
  elements.djReactionButtons.forEach((button) => {
    const type = button.dataset.djReaction;
    const label = DJ_REACTIONS.find((reaction) => reaction.type === type)?.label || type;
    const vipReaction = isVipDjReaction(type);
    // Botão de reação exclusiva não aparece para quem não é VIP; voto
    // VIP já dado continua visível no resumo da fila e nas barras.
    button.hidden = vipReaction && !isVip(profile);
    button.disabled = !target.canReact || djReactionSaving || (vipReaction && !isVip(profile));
    button.title = '';
    button.setAttribute('aria-pressed', String(myReaction === type));
    button.setAttribute('aria-label', `Reagir: ${label.toLowerCase()}${isVipDjReaction(type) ? ' (VIP)' : ''} — ${summary.percentages[type]}% (${summary.counts[type]} ${summary.counts[type] === 1 ? 'voto' : 'votos'})`);
    const percent = button.querySelector(`[data-dj-reaction-percent="${type}"]`);
    if (percent) percent.textContent = `${summary.percentages[type]}%`;
  });
  if (elements.djReactionsTotal) {
    elements.djReactionsTotal.textContent = !entry
      ? 'Sem música tocando'
      : !target.canReact
        ? 'Fora da fila da sala'
        : summary.total
          ? `${summary.total} ${summary.total === 1 ? 'reação' : 'reações'} nesta música`
          : 'Nenhuma reação ainda';
  }
  if (elements.djReactionsNote) {
    elements.djReactionsNote.textContent = !entry
      ? 'Dê play numa música da fila para reagir a ela.'
      : !target.canReact
        ? 'Esta música não está na fila compartilhada, então não dá para reagir a ela na sala.'
        : 'Uma reação por pessoa em cada música; toque de novo na mesma para retirar. A reação vai para a música que você está ouvindo e some se ela sair da fila.';
  }
  if (elements.djReactionBars) {
    elements.djReactionBars.innerHTML = DJ_REACTIONS
      .filter((reaction) => !reaction.vip || isVip(profile) || summary.counts[reaction.type] > 0)
      .map((reaction) => {
      const percent = summary.percentages[reaction.type];
      const count = summary.counts[reaction.type];
      return `<div class="dj-reaction-bar-row" data-reaction="${reaction.type}"><span>${reaction.label}</span><span class="dj-reaction-bar" role="img" aria-label="${reaction.label}: ${percent}%, ${count} ${count === 1 ? 'voto' : 'votos'}"><i style="width:${percent}%"></i></span><output>${percent}% · ${count}</output></div>`;
    }).join('');
  }
}

function renderDjStats() {
  if (!elements.djStats) return;
  const show = Boolean(djRoom && isVip(profile));
  elements.djStats.hidden = !show;
  if (!show) return;
  const stats = summarizeDjRoomStats(djRoom);
  const members = [...new Set(djRoom.memberIds || [])].length;
  const ageMinutes = stats.createdAtMs ? Math.max(0, Math.floor((Date.now() - stats.createdAtMs) / 60000)) : 0;
  if (elements.djStatsAge) elements.djStatsAge.textContent = stats.createdAtMs ? `${ageMinutes} min de sala` : '';
  const cards = [
    ['Participantes', `${members} agora · pico ${Math.max(stats.peakParticipants, members)}`],
    ['Reações', `${stats.totalReactions} no total`],
    ['Reação mais usada', stats.mostUsedReaction ? `${stats.mostUsedReaction.label} · ${stats.mostUsedReaction.total}` : 'Nenhuma ainda'],
    ['Música mais reagida', stats.mostReactedTrack ? `${stats.mostReactedTrack.title} · ${stats.mostReactedTrack.total}` : 'Nenhuma ainda'],
    ['Sugestões', `${stats.suggestionsReceived} recebidas · ${stats.suggestionsAccepted} aceitas · ${stats.suggestionsIgnored} ignoradas`],
    ['Tempo de sala', stats.createdAtMs ? `${ageMinutes} min` : '—'],
  ];
  elements.djStatsGrid.innerHTML = cards.map(([label, value]) => `<article class="dj-stat-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
}

function renderDjRoom() {
  if (!elements.djContent) return;
  const signedIn = Boolean(signedInUser && profile);
  elements.djLoginNotice.hidden = signedIn;
  elements.djContent.hidden = !signedIn;
  if (!signedIn) return;
  if (!djRoom) {
    elements.djSetup.hidden = false;
    elements.djWorkspace.hidden = true;
    renderDjSuggestions();
    return;
  }
  elements.djSetup.hidden = true;
  elements.djWorkspace.hidden = false;
  renderDjSuggestions();
  const host = isDjHost();
  const statusLabel = djRoom.status === 'playing' ? 'TOCANDO AGORA' : djRoom.status === 'paused' ? 'PAUSADA' : 'PRONTA PARA COMEÇAR';
  elements.djStatus.textContent = `${statusLabel} · ${host ? 'Você é o DJ' : `DJ: ${djRoom.hostName || djRoom.hostId}`}`;
  if (elements.djStatusBadge) {
    elements.djStatusBadge.textContent = djRoom.status === 'playing' ? '● AO VIVO' : djRoom.status === 'paused' ? '● PAUSADA' : '● PRONTA';
    elements.djStatusBadge.dataset.status = djRoom.status;
  }
  elements.djRoomCode.textContent = djRoom.roomId;
  elements.djShareCode.textContent = djRoom.roomId;
  const participantData = djRoom.participants || {};
  const memberIds = [...new Set(djRoom.memberIds || [])];
  if (elements.djParticipantsTitle) {
    elements.djParticipantsTitle.textContent = `Participantes · ${memberIds.length}/${djRoom.participantLimit || 20}`;
  }
  elements.djParticipants.innerHTML = memberIds.map((id) => {
    const participant = participantData[id] || {};
    const isHost = id === djRoom.hostId;
    const name = participant.displayName || (isHost ? djRoom.hostName : id) || 'Ouvinte Ritmixel';
    const photoURL = participant.photoURL || (isHost ? djRoom.hostPhotoURL : DEFAULT_AVATAR) || DEFAULT_AVATAR;
    const listening = djParticipantCardLabel(id, participant);
    return `<article class="dj-participant-card${isHost ? ' is-host' : ''}"><img class="dj-participant-avatar" src="${escapeHtml(photoURL)}" alt="" /><div class="dj-participant-info"><strong>${escapeHtml(name)}${vipCrownHtml(participant)}</strong><small>${escapeHtml(id)}</small><em class="dj-participant-listening${listening.hidden ? ' is-hidden' : ''}" title="${escapeHtml(listening.text)}">${escapeHtml(listening.text)}</em></div><span class="dj-participant-role">${isHost ? 'DJ' : 'OUVINTE'}</span></article>`;
  }).join('') || '<span class="dj-empty">Nenhum participante ainda.</span>';
  renderDjReactions();
  renderDjStats();
  elements.djQueue.innerHTML = (djRoom.queue || []).map((entry, index) => `<div class="dj-queue-row${index === djRoom.currentIndex ? ' is-current' : ''}"><span class="dj-queue-number">${String(index + 1).padStart(2, '0')}</span><span class="dj-queue-main"><strong>${escapeHtml(metadataDisplayTitle(entry, metadataExhaustedFor(entry)))}</strong><small>${escapeHtml(metadataDisplayArtist(entry, metadataExhaustedFor(entry)))}</small></span>${djQueueRowReactionsHtml(entry)}</div>`).join('') || '<p class="dj-empty">A fila da sala está vazia. Adicione músicas à sua fila antes de criar outra sala.</p>';
  cleanupDjLegacyReactionIfOrphan();
  elements.djCopyCode.disabled = false;
  elements.djSyncButton.disabled = isDjHost() || !(djRoom.queue || []).length;
  elements.djSyncButton.title = isDjHost() ? 'O DJ já está na fonte da reprodução.' : 'Ir para a música atual do DJ';
  renderDjQueueLoading();
  syncDjPresenceFromPlayer();
}

async function applyDjRoomSnapshot(room) {
  if (!room || djRoomSyncing) return;
  const host = isDjHost();
  const localCurrentQueueId = currentQueueId;
  const incomingQueue = Array.isArray(room.queue) ? room.queue : [];
  const incomingSignature = djQueueSignature(incomingQueue);
  const localSignature = djQueueSignature(queue);
  if (host && incomingSignature !== localSignature) return;
  if (host && djQueueLoading && djQueueLoadingSignature && incomingSignature === djQueueLoadingSignature) {
    djQueueLoading = false;
    djQueueLoadingSignature = '';
  }
  if (host && incomingSignature === djQueueExpectedSignature) djQueueExpectedSignature = '';
  djRoomSyncing = true;
  try {
    djRoom = room;
    const nextQueue = incomingQueue;
    const nextEntry = nextQueue[room.currentIndex];
    queue = nextQueue;
    const keepLocalHostSelection = host
      && localCurrentQueueId
      && nextQueue.some((entry) => entry.queueId === localCurrentQueueId);
    currentQueueId = keepLocalHostSelection ? localCurrentQueueId : nextEntry?.queueId || null;
    if (playerQueueId && !nextQueue.some((entry) => entry.queueId === playerQueueId)) {
      playerQueueId = null;
      countedPlaybackKey = '';
      clearCurrentListening(true);
      void stopListening();
    }
    persistQueue();
    renderQueue();
    renderDjRoom();
    if (ownedPlaylistsLoaded) renderPlaylistManager();
    if (savedPlaylistsLoaded) renderSavedPlaylists();
    if (!host && getPlayer()?.getPlayerState?.() === YT_STATE.ENDED) {
      handleEnded(getPlayer());
    }
  } catch (error) {
    elements.djStatus.textContent = 'A sala foi atualizada, mas o player não pôde acompanhar agora.';
    console.warn('Falha ao aplicar atualização da Sala DJ.', error);
  } finally {
    djRoomSyncing = false;
  }
}

function subscribeToDjRoomInApp(roomId) {
  stopRealtimeSubscription(djRoomUnsubscribe);
  djRoomUnsubscribe = null;
  djRoomId = roomId;
  djRoom = null;
  renderDjRoom();
  djRoomUnsubscribe = subscribeToDjRoom(roomId, (room) => {
    if (!room) {
      stopRealtimeSubscription(djRoomUnsubscribe);
      djRoomUnsubscribe = null;
      djRoom = null;
      djRoomId = '';
      djPresencePublishedKey = '';
      localStorage.removeItem(DJ_ACTIVE_ROOM_STORAGE_KEY);
      void clearDjRoomReference().catch(() => {});
      djQueueLoading = false;
      djQueueLoadingSignature = '';
      elements.djStatus.textContent = 'O DJ encerrou a sala. Você foi removido da sessão.';
      renderDjRoom();
      if (ownedPlaylistsLoaded) renderPlaylistManager();
      if (savedPlaylistsLoaded) renderSavedPlaylists();
      showToast('O DJ encerrou a Sala DJ.');
      return;
    }
    void applyDjRoomSnapshot(room);
  }, (error) => {
    elements.djStatus.textContent = error.code === 'permission-denied' ? 'Você precisa entrar com Google para acompanhar esta sala.' : 'Não foi possível acompanhar a sala DJ.';
  });
}

const DJ_ACTIVE_ROOM_STORAGE_KEY = 'ritmixel-active-dj-room';
let djPageExitCleanupStarted = false;
function cleanupDjPresenceOnPageExit() {
  if (djPageExitCleanupStarted || !djRoomId || !signedInUser) return;
  djPageExitCleanupStarted = true;
  localStorage.removeItem(DJ_ACTIVE_ROOM_STORAGE_KEY);
  void leaveDjRoom(djRoomId).catch((error) => console.warn('Não foi possível limpar a presença na Sala DJ ao sair da página.', error));
}
window.addEventListener('pagehide', cleanupDjPresenceOnPageExit);
window.addEventListener('beforeunload', cleanupDjPresenceOnPageExit);

async function createDjRoomFromQueue() {
  if (!signedInUser) return elements.djLoginAction?.click();
  elements.djStatus.textContent = 'Criando sua sala DJ…';
  try {
    const roomId = await createDjRoom(queue);
    await setDjRoomReference(roomId);
    localStorage.setItem(DJ_ACTIVE_ROOM_STORAGE_KEY, roomId);
    subscribeToDjRoomInApp(roomId);
    showToast('Sala DJ criada. Compartilhe o link com seus amigos.');
  } catch (error) { elements.djStatus.textContent = error.message || 'Não foi possível criar a sala DJ.'; }
}

async function joinDjRoomFromInput(value) {
  const roomId = extractDjRoomId(value);
  elements.djStatus.textContent = 'Entrando na sala DJ…';
  try {
    const previousRoomId = localStorage.getItem(DJ_ACTIVE_ROOM_STORAGE_KEY);
    if (previousRoomId) await leaveDjRoom(previousRoomId);
    const joinedId = await joinDjRoom(roomId);
    await setDjRoomReference(joinedId);
    localStorage.setItem(DJ_ACTIVE_ROOM_STORAGE_KEY, joinedId);
    subscribeToDjRoomInApp(joinedId);
    showToast('Você entrou na sala DJ.');
  } catch (error) { elements.djStatus.textContent = error.message || 'Não foi possível entrar na sala.'; }
}

async function updateDjPlayback(status, currentIndex = djRoom?.currentIndex || 0) {
  if (!isDjHost() || !djRoomId) return;
  const entry = djRoom.queue?.[currentIndex];
  if (!entry) return;
  const player = getPlayer();
  const positionSeconds = status === 'paused' ? Number(player?.getCurrentTime?.() || 0) : 0;
  await updateDjRoom(djRoomId, { status, currentIndex, startedAt: status === 'playing' ? Date.now() : null, positionSeconds });
}

function syncDjQueueIfHost() {
  if (!isDjHost() || !djRoomId) return;
  const nextQueue = queue.map((entry) => ({ ...entry }));
  const optimisticCurrentIndex = nextQueue.findIndex((entry) => entry.queueId === currentQueueId);
  djRoom = {
    ...djRoom,
    queue: nextQueue,
    // Item que saiu da fila perde as reações na hora, também na tela.
    queueReactions: pruneDjQueueReactions(djRoom.queueReactions, nextQueue),
    currentIndex: optimisticCurrentIndex >= 0 ? optimisticCurrentIndex : djRoom.currentIndex,
  };
  const nextSignature = djQueueSignature(nextQueue);
  if (djQueueLoading) djQueueLoadingSignature = nextSignature;
  renderDjRoom();
  djQueuePendingSnapshot = { roomId: djRoomId, queue: nextQueue };
  djQueueExpectedSignature = djQueueSignature(nextQueue);
  window.clearTimeout(djQueueSyncTimer);
  djQueueSyncTimer = window.setTimeout(() => {
    const pending = djQueuePendingSnapshot;
    djQueuePendingSnapshot = null;
    djQueueSyncTimer = 0;
    if (!pending) return;
    djQueueWriteChain = djQueueWriteChain
      .catch(() => {})
      .then(async () => {
        if (!isDjHost() || djRoomId !== pending.roomId) return;
        try {
          const currentIndex = pending.queue.findIndex((entry) => entry.queueId === currentQueueId);
          const patch = { queue: pending.queue };
          if (currentIndex >= 0) patch.currentIndex = currentIndex;
          await updateDjRoom(pending.roomId, patch);
        } catch (error) {
          if (djQueueExpectedSignature === djQueueSignature(pending.queue)) djQueueExpectedSignature = '';
          djQueueLoading = false;
          djQueueLoadingSignature = '';
          renderDjQueueLoading();
          renderQueue();
          showToast('Não foi possível atualizar a fila compartilhada.', true);
          console.warn('Não foi possível atualizar a fila compartilhada.', error);
        }
      });
  }, 220);
}

async function syncDjPlaybackFromPlayer(status) {
  if (!isDjHost() || !djRoomId || djRoomSyncing || !djRoom?.queue?.length) return;
  const currentIndex = djRoom.queue.findIndex((entry) => entry.queueId === currentQueueId);
  if (currentIndex < 0) return;
  const player = getPlayer();
  const positionSeconds = status === 'paused' ? Number(player?.getCurrentTime?.() || 0) : 0;
  try {
    await updateDjRoom(djRoomId, {
      status,
      currentIndex,
      startedAt: status === 'playing' ? Date.now() : null,
      positionSeconds,
    });
  } catch (error) {
    console.warn('Não foi possível sincronizar o estado da Sala DJ.', error);
  }
}

async function pauseDjBeforeQueueMutation() {
  if (!isDjHost() || !djRoomId) return;
  const player = getPlayer();
  const isPlaying = djRoom?.status === 'playing' || player?.getPlayerState?.() === YT_STATE.PLAYING;
  if (!isPlaying) return;

  try { player?.pauseVideo?.(); } catch (error) { console.warn('Não foi possível pausar o player antes de atualizar a fila.', error); }
  const currentIndex = djRoom?.queue?.findIndex((entry) => entry.queueId === currentQueueId) ?? -1;
  const positionSeconds = Number(player?.getCurrentTime?.() || 0);
  djRoom = { ...djRoom, status: 'paused', startedAt: null, positionSeconds };
  renderDjRoom();
  if (currentIndex < 0) return;
  try {
    await updateDjRoom(djRoomId, { status: 'paused', currentIndex, startedAt: null, positionSeconds });
  } catch (error) {
    console.warn('Não foi possível publicar a pausa antes de atualizar a fila.', error);
  }
}

function djRoomPositionSeconds(room) {
  const base = Math.max(0, Number(room?.positionSeconds) || 0);
  if (room?.status !== 'playing') return base;
  const startedAt = profileDate(room.startedAt)?.getTime();
  return startedAt ? base + Math.max(0, (Date.now() - startedAt) / 1000) : base;
}

async function alignPlayerToDjRoom() {
  const roomEntry = djRoom?.queue?.[djRoom.currentIndex];
  if (!roomEntry) return false;
  currentQueueId = roomEntry.queueId;
  if (djRoom.status === 'idle') {
    try { getPlayer()?.stopVideo?.(); } catch (error) { console.warn('Player do YouTube indisponível.', error); }
    await stopListening();
    return true;
  }
  let player;
  try {
    player = await ensurePlayer();
  } catch (error) {
    elements.djStatus.textContent = 'O YouTube não pôde ser carregado. Desative o bloqueador para ouvir a sala.';
    return false;
  }
  if (!player) return false;
  try {
    await playQueueEntry(roomEntry.queueId);
    if (djRoom.status === 'playing') player.playVideo?.();
    else player.pauseVideo?.();
    return true;
  } catch (error) {
    elements.djStatus.textContent = 'Não foi possível sincronizar o player do YouTube nesta sessão.';
    console.warn('Falha ao alinhar a Sala DJ.', error);
    return false;
  }
}

loadMusicArtCatalog().then((catalog) => {
  musicArtCatalog = catalog;
  applyBrandLogo(catalog);
  if (elements.queueArtwork) elements.queueArtwork.src = catalog.queueArtwork;
  if (!idleArtworkVisible && activeEntry()) updateNowPlaying(activeEntry());
  return catalog;
});

loadBadgeCatalog().then((catalog) => {
  badgeCatalog = catalog;
  renderProfile();
});

const cassetteCatalogPromise = loadCassetteCatalog().then((catalog) => {
  cassetteCatalog = catalog;
  const cassetteYears = getCassetteYears(catalog);
  selectedCassetteYear = cassetteYears.includes(getCassetteCurrentYear()) ? getCassetteCurrentYear() : (cassetteYears[0] || '');
  cassetteCatalogLoading = false;
  renderCassetteModal();
  return catalog;
}).catch((error) => {
  cassetteCatalogLoading = false;
  cassetteCatalogError = error.message || 'Não foi possível carregar as fitas cassetes.';
  renderCassetteModal();
  return {};
});

function sanitizeQueueEntry(item) {
  if (!item || typeof item !== 'object' || !['video', 'playlist'].includes(item.kind)) return null;
  const queueId = typeof item.queueId === 'string' && item.queueId.trim() ? item.queueId.slice(0, 80) : '';
  const videoId = typeof item.videoId === 'string' && /^[\w-]{6,20}$/.test(item.videoId) ? item.videoId : '';
  const playlistId = typeof item.playlistId === 'string' && /^[\w-]{6,128}$/.test(item.playlistId) ? item.playlistId : '';
  if (!queueId || (item.kind === 'video' && !videoId) || (item.kind === 'playlist' && !playlistId)) return null;
  const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
  const source = text(item.source, 2048) || (item.kind === 'video'
    ? `https://www.youtube.com/watch?v=${videoId}`
    : `https://www.youtube.com/playlist?list=${playlistId}`);
  const durationSeconds = Number(item.durationSeconds);
  return {
    queueId,
    kind: item.kind,
    videoId,
    playlistId,
    title: cleanMetadataText(item.title, 300),
    artist: cleanMetadataText(item.artist, 200),
    source,
    thumbnail: text(item.thumbnail, 2048),
    durationSeconds: Number.isFinite(durationSeconds) && durationSeconds > 0 && durationSeconds <= 86400 ? Math.round(durationSeconds) : 0,
    startSeconds: Number.isFinite(Number(item.startSeconds)) && Number(item.startSeconds) > 0 ? Math.min(86400, Math.floor(Number(item.startSeconds))) : 0,
    addedAt: Number.isFinite(Number(item.addedAt)) ? Number(item.addedAt) : Date.now(),
  };
}

function readQueue() {
  try {
    const saved = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    const seen = new Set();
    return saved.map(sanitizeQueueEntry).filter((entry) => {
      if (!entry || seen.has(entry.queueId)) return false;
      seen.add(entry.queueId);
      return true;
    });
  } catch {
    return [];
  }
}

function readPlaybackState() {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAYBACK_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return { queueId: '', positionSeconds: 0, volume: 70 };
    const position = Number(saved.positionSeconds);
    const volume = Number(saved.volume);
    return {
      queueId: typeof saved.queueId === 'string' ? saved.queueId.slice(0, 80) : '',
      positionSeconds: Number.isFinite(position) && position > 0 && position <= 86400 ? position : 0,
      volume: Number.isFinite(volume) ? Math.min(100, Math.max(0, Math.round(volume))) : 70,
    };
  } catch {
    return { queueId: '', positionSeconds: 0, volume: 70 };
  }
}

function persistPlaybackState(force = false, positionOverride = null) {
  const now = Date.now();
  if (!force && now - lastPlaybackPersistAt < 5000) return;
  lastPlaybackPersistAt = now;
  let positionSeconds = positionOverride;
  if (positionSeconds === null) {
    positionSeconds = 0;
    const player = getPlayer();
    if (playerReady && player && playerQueueId && playerQueueId === currentQueueId && playbackState !== 'ad') {
      try {
        const current = Number(player.getCurrentTime?.());
        if (Number.isFinite(current) && current > 0) positionSeconds = current;
      } catch { positionSeconds = 0; }
    } else if (currentQueueId) {
      positionSeconds = restoredPositionSeconds || 0;
    }
  }
  try {
    localStorage.setItem(PLAYBACK_KEY, JSON.stringify({
      queueId: currentQueueId || '',
      positionSeconds: Math.max(0, Math.min(86400, Number(positionSeconds) || 0)),
      volume: Math.min(100, Math.max(0, Number(elements.volume?.value) || 0)),
    }));
  } catch { /* Persistência é um conforto; falhar aqui não deve interromper a reprodução. */ }
}

function readRepeatQueue() {
  try { return localStorage.getItem(REPEAT_QUEUE_KEY) === 'true'; }
  catch { return false; }
}

function persistRepeatQueue() {
  try { localStorage.setItem(REPEAT_QUEUE_KEY, String(repeatQueueEnabled)); }
  catch { showToast('Não foi possível salvar o modo Replay neste navegador.', true); }
}

function renderRepeatQueueButton() {
  const listener = isDjListener();
  elements.repeatQueueButton.classList.toggle('is-active', repeatQueueEnabled);
  elements.repeatQueueButton.setAttribute('aria-pressed', String(repeatQueueEnabled));
  elements.repeatQueueButton.disabled = listener;
  elements.repeatQueueButton.textContent = repeatQueueEnabled ? '↻ Replay ativo' : '↻ Replay';
  elements.repeatQueueButton.title = listener
    ? 'O Replay é controlado pelo DJ enquanto você estiver na sala.'
    : repeatQueueEnabled
    ? 'Replay ativado: ao terminar a última música, a fila volta à primeira.'
    : 'Ativar replay da fila ao terminar a última música.';
}

function persistQueue() {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    showToast('Não foi possível salvar a fila neste navegador.', true);
  }
}

function enforceVisitorQueueLimit() {
  // A fila compartilhada da Sala DJ não é cortada aqui; o limite de
  // visitante vale para a fila local de quem não está logado.
  if (signedInUser || getCurrentUser() || djRoom || queue.length <= VISITOR_QUEUE_LIMIT) return false;

  queue = trimQueueToVisitorLimit(queue, currentQueueId, VISITOR_QUEUE_LIMIT);
  if (currentQueueId && !queue.some((entry) => entry.queueId === currentQueueId)) {
    currentQueueId = null;
    persistPlaybackState(true, 0);
  }
  persistQueue();
  elements.queueLoginNotice.hidden = false;
  renderQueue();
  const message = `Sua fila foi ajustada para ${VISITOR_QUEUE_LIMIT} itens, o limite de visitante. Entre com Google para manter filas maiores.`;
  announce(message);
  showToast(message);
  return true;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function syncClearButton(field) {
  const button = field?.parentElement?.querySelector(':scope > .input-clear-button');
  if (!button) return;
  const hasValue = Boolean(field.value.length);
  button.hidden = !hasValue;
  button.disabled = !hasValue || field.disabled || field.readOnly;
  field.closest('.input-clear-wrap')?.classList.toggle('is-empty', !hasValue);
}

function initializeClearableInputs(root = document) {
  const allowedTypes = new Set(['', 'text', 'url', 'email', 'search', 'tel', 'password']);
  const fields = root.matches?.('input, textarea') ? [root] : [...root.querySelectorAll('input, textarea')];
  fields.forEach((field) => {
    const isTextarea = field instanceof HTMLTextAreaElement;
    const type = isTextarea ? 'textarea' : (field.getAttribute('type') || '').toLowerCase();
    if ((!isTextarea && !allowedTypes.has(type)) || field.closest('.input-clear-wrap') || field.hasAttribute('data-native-clear')) return;

    const wrapper = document.createElement('span');
    wrapper.className = 'input-clear-wrap';
    field.parentNode.insertBefore(wrapper, field);
    wrapper.append(field);

    const button = document.createElement('button');
    const label = field.labels?.[0]?.textContent?.trim() || field.getAttribute('aria-label') || field.placeholder || 'campo';
    button.type = 'button';
    button.className = 'input-clear-button';
    button.textContent = '×';
    button.setAttribute('aria-label', `Limpar ${label}`);
    button.title = `Limpar ${label}`;
    wrapper.append(button);
    button.addEventListener('click', () => {
      field.value = '';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.focus();
      syncClearButton(field);
    });
    field.addEventListener('input', () => syncClearButton(field));
    field.addEventListener('change', () => syncClearButton(field));
    syncClearButton(field);
  });
}

function formatTime(value) {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const seconds = Math.floor(value);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

function activeEntry() {
  return queue.find((entry) => entry.queueId === currentQueueId) || null;
}

function entryIndex() {
  return queue.findIndex((entry) => entry.queueId === currentQueueId);
}

function showToast(message, isError = false) {
  window.clearTimeout(toastTimeout);
  elements.toast.textContent = message;
  elements.toast.classList.toggle('is-error', isError);
  elements.toast.classList.toggle('is-success', !isError);
  elements.toast.setAttribute('role', isError ? 'alert' : 'status');
  elements.toast.setAttribute('aria-live', isError ? 'assertive' : 'polite');
  elements.toast.classList.add('is-visible');
  toastTimeout = window.setTimeout(() => elements.toast.classList.remove('is-visible'), isError ? 6000 : 4500);
}

let socialStatusTimeout = null;
// Aviso inline do painel de amigos, logo abaixo dos formulários de
// solicitação/busca: é onde a pessoa está olhando (inclusive com o
// teclado aberto), diferente do fim da lista onde ele ficava antes.
function setSocialStatus(message = '', kind = 'success') {
  window.clearTimeout(socialStatusTimeout);
  const status = elements.socialStatus;
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('is-error', kind === 'error');
  status.classList.toggle('is-pending', kind === 'pending');
  status.classList.toggle('is-success', kind === 'success' && Boolean(message));
  status.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  status.setAttribute('aria-live', kind === 'error' ? 'assertive' : 'polite');
  if (message && kind !== 'pending') {
    socialStatusTimeout = window.setTimeout(() => setSocialStatus(''), kind === 'error' ? 8000 : 6000);
  }
}

function announce(message) {
  elements.liveAnnouncement.textContent = message;
}

// Entrar/sair fica só no Meu perfil (botão #profile-login); o topo não tem
// mais botão de conta. Os avisos de fila/amigos/Sala DJ disparam este botão.
function renderAuth() {
  if (!elements.profileLogin) return;
  elements.profileLogin.classList.toggle('is-signed-in', Boolean(signedInUser));
  if (signedInUser) {
    const name = profile?.displayName || signedInUser.displayName || signedInUser.email || 'Ouvinte';
    elements.profileLogin.textContent = 'Sair da conta';
    elements.profileLogin.setAttribute('aria-label', `Sair da conta de ${name}`);
    elements.profileLogin.title = `Sair de ${name}`;
  } else {
    elements.profileLogin.textContent = 'Entrar com Google';
    elements.profileLogin.setAttribute('aria-label', 'Entrar com Google');
    elements.profileLogin.removeAttribute('title');
  }
}

function profileDate(value) {
  if (value == null) return null;
  try {
    const date = typeof value?.toDate === 'function'
      ? value.toDate()
      : (value instanceof Date ? value : (value?.seconds ? new Date(value.seconds * 1000) : new Date(value)));
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

function renderAvatarPicker() {
  if (!elements.avatarPicker) return;
  const vip = isVip(profile);
  const choice = (avatar) => {
    const selected = profile?.photoURL === avatar.url;
    return `<button class="avatar-choice${selected ? ' is-selected' : ''}" type="button" data-avatar="${escapeHtml(avatar.url)}" data-avatar-vip="${avatar.vip ? 'true' : 'false'}" aria-label="Avatar ${escapeHtml(avatar.name || avatar.id)}${avatar.vip ? ' (VIP)' : ''}" title="${escapeHtml(avatar.name || avatar.id)}" aria-pressed="${selected}"><img src="${escapeHtml(avatar.url)}" alt="" /></button>`;
  };
  elements.avatarPicker.innerHTML = COMMON_AVATARS.map(choice).join('');
  // Maguinhos especiais só aparecem para VIP: sem badge, a seção some
  // inteira do perfil, sem cadeado nem espaço vazio.
  if (elements.specialAvatarSection) elements.specialAvatarSection.hidden = !vip;
  if (elements.specialAvatarPicker) elements.specialAvatarPicker.innerHTML = vip ? SPECIAL_AVATARS.map(choice).join('') : '';
  if (elements.specialAvatarNote) {
    elements.specialAvatarNote.textContent = 'Você é VIP: pode escolher qualquer maguinho especial. Se o VIP acabar, o avatar volta ao padrão.';
  }
}

// Cor do site (VIP): bolinhas no Meu perfil só para quem é VIP — sem
// badge, o cartão some do perfil. A rádio não muda: cor padrão dela.
function renderThemeColorPicker(profileLoaded = Boolean(signedInUser && profile)) {
  if (!elements.themeColorPicker) return;
  const vip = isVip(profile);
  if (elements.themeColorCard) elements.themeColorCard.hidden = !vip;
  const selected = pendingThemeColor || effectiveThemeColor(profile);
  const key = `${profileLoaded}|${vip}|${selected}|${isSavingThemeColor}`;
  if (key !== themeColorPickerKey) {
    themeColorPickerKey = key;
    elements.themeColorPicker.innerHTML = THEME_COLORS.map((theme) => {
      const isSelected = theme.id === selected;
      const disabled = !profileLoaded || !vip || isSavingThemeColor;
      return `<button class="theme-color-choice${isSelected ? ' is-selected' : ''}" type="button" data-theme-color="${theme.id}" style="--swatch:${theme.swatch}" aria-pressed="${isSelected}" aria-label="Cor ${theme.name}${isSelected ? ' (atual)' : ''}" ${disabled ? 'disabled' : ''}><span class="theme-swatch" aria-hidden="true">${isSelected ? '✓' : ''}</span><span>${theme.name}</span></button>`;
    }).join('');
  }
  if (elements.themeColorNote) {
    elements.themeColorNote.textContent = 'Você é VIP: escolha a cor principal do player, do início e da página VIP. A rádio mantém a cor padrão dela.';
  }
}

function formatMinutes(seconds) { return `${Math.floor(Math.max(0, seconds) / 60)} min`; }
function renderListeningStats() {
  if (!elements.listeningCurrent) return;
  const activeSeconds = listeningStartedAt ? Math.floor((Date.now() - listeningStartedAt) / 1000) : 0;
  const savedTotal = Number(profile?.listenTotalSeconds) || 0;
  elements.listeningCurrent.textContent = formatMinutes(activeSeconds);
  const unsyncedActiveSeconds = listeningStartedAt ? Math.floor((Date.now() - listeningLastSyncAt) / 1000) : 0;
  elements.listeningTotal.textContent = formatMinutes(savedTotal + unsyncedActiveSeconds);
  elements.listeningDot.classList.toggle('is-active', Boolean(listeningStartedAt));
}

async function flushListeningSeconds() {
  if (!listeningStartedAt) return;
  const now = Date.now();
  const seconds = Math.floor((now - listeningLastSyncAt) / 1000);
  if (seconds <= 0) return;
  const intervalStart = listeningLastSyncAt;
  const intervalEnd = intervalStart + seconds * 1000;
  listeningLastSyncAt = intervalEnd;
  if (signedInUser && profile) {
    try {
      applySavedListeningInterval(await saveListeningInterval(intervalStart, intervalEnd));
    } catch (error) { console.warn('Não foi possível salvar os minutos ouvidos.', error); }
  }
}

function startListening() {
  if (listeningStartedAt) return;
  listeningStartedAt = Date.now();
  listeningLastSyncAt = listeningStartedAt;
  renderListeningStats();
}

function applySavedListeningInterval(interval) {
  if (!profile || !interval?.seconds) return;
  // O listener do perfil é a fonte de verdade dos totais persistidos; somar aqui
  // também duplicaria os incrementos quando o snapshot local já chegasse primeiro.
  renderListeningStats();
  if (elements.retrospectiveModal && !elements.retrospectiveModal.hidden) {
    void refreshRetrospective(Number($('#retrospective-year')?.value) || new Date().getFullYear());
  }
}

async function stopListening() {
  clearCurrentListening();
  if (!listeningStartedAt) return;
  const now = Date.now();
  const seconds = Math.floor((now - listeningLastSyncAt) / 1000);
  const intervalStart = listeningLastSyncAt;
  const intervalEnd = intervalStart + Math.max(0, seconds) * 1000;
  listeningStartedAt = 0;
  listeningLastSyncAt = 0;
  renderListeningStats();
  if (seconds > 0 && signedInUser && profile) {
    try {
      applySavedListeningInterval(await saveListeningInterval(intervalStart, intervalEnd));
    } catch (error) { console.warn('Não foi possível salvar os minutos ouvidos.', error); }
  }
}

function renderFriendProfiles() {
  renderFriendsWeeklyTop();
  if (!profile || !elements.friendList) return;
  if (elements.friendSearch) {
    elements.friendSearch.hidden = !friendProfilesLoaded || friendProfiles.length === 0;
  }
  if (friendProfilesError) {
    elements.friendList.innerHTML = '<p>Não foi possível acompanhar seus amigos em tempo real. Tente novamente mais tarde.</p>';
    return;
  }
  if (!friendProfilesLoaded) {
    elements.friendList.innerHTML = '<p>Carregando amigos…</p>';
    return;
  }
  const favoriteIds = Array.isArray(profile.favoriteFriendIds) ? profile.favoriteFriendIds : [];
  const visibleFriends = filterFriendsBySearch(
    sortFriendsFavoritesFirst(friendProfiles, favoriteIds),
    friendSearchQuery,
  );
  if (!friendProfiles.length) {
    elements.friendList.innerHTML = '<p>Ainda não tem amizades aceitas.</p>';
    return;
  }
  if (!visibleFriends.length) {
    elements.friendList.innerHTML = `<p>Nenhum amigo encontrado para “${escapeHtml(friendSearchQuery.trim())}”.</p>`;
    return;
  }
  elements.friendList.innerHTML = visibleFriends.map((friend) => {
    const listening = friend.currentListening;
    const hasTrack = Boolean(listening?.source);
    const trackTitle = listening?.title || 'Nada tocando agora';
    const trackArtist = listening?.artist || (hasTrack ? (isRadioListening(listening) ? 'Rádio pública ao vivo' : 'YouTube') : 'Quando começar a ouvir, aparece aqui.');
    const thumbnail = listening?.thumbnail || (listening?.videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(listening.videoId)}/hqdefault.jpg` : '');
    const removing = removingFriendId === friend.ritmixelId;
    const blocking = blockingUserId === friend.ritmixelId;
    const isFavorite = favoriteIds.includes(friend.ritmixelId);
    const savingFavorite = savingFavoriteFriendIds.has(friend.ritmixelId);
    const friendName = escapeHtml(friend.displayName || 'Ouvinte Ritmixel');
    return `<article class="friend-row"><button class="friend-row-main" type="button" data-view-profile="${escapeHtml(friend.ritmixelId || '')}"><img src="${escapeHtml(friend.photoURL || DEFAULT_AVATAR)}" alt="" /><span><strong>${friendName}${vipCrownHtml(friend)}${isFavorite ? ' <span class="friend-favorite-mark" aria-hidden="true">★</span>' : ''}</strong><code>${escapeHtml(friend.ritmixelId || '')}</code></span></button><div class="friend-now-playing" data-playing="${hasTrack}">${thumbnail ? `<img src="${escapeHtml(thumbnail)}" alt="" />` : '<span class="friend-note">♫</span>'}<span><small>${hasTrack ? 'OUVINDO AGORA' : 'NADA TOCANDO'}</small><strong>${escapeHtml(trackTitle)}</strong><em>${escapeHtml(trackArtist)}</em></span>${hasTrack ? (currentListeningAction(listening).type === 'radio' ? '<a class="friend-queue-button" href="./radio.html">＋ Rádio</a>' : `<button class="friend-queue-button" type="button" data-add-friend-track="${escapeHtml(listening.source)}">＋ Fila</button>`) : ''}</div><div class="friend-row-actions"><button class="friend-favorite-button${isFavorite ? ' is-favorite' : ''}" type="button" data-favorite-friend="${escapeHtml(friend.ritmixelId || '')}" aria-pressed="${isFavorite}" aria-label="${isFavorite ? 'Desfavoritar' : 'Favoritar'} ${friendName}" title="${isFavorite ? 'Amigo favorito: fica no topo da lista' : 'Favoritar: fica no topo da lista'}" ${savingFavorite ? 'disabled' : ''}>${isFavorite ? '★ Favorito' : '☆ Favoritar'}</button><button class="friend-block-button" type="button" data-block-user="${escapeHtml(friend.ritmixelId || '')}" data-block-user-name="${friendName}" ${blocking ? 'disabled' : ''}>${blocking ? 'Bloqueando…' : 'Bloquear'}</button><button class="friend-remove-button" type="button" data-remove-friend="${escapeHtml(friend.ritmixelId || '')}" data-remove-friend-name="${friendName}" ${removing ? 'disabled' : ''}>${removing ? 'Removendo…' : 'Remover amizade'}</button></div></article>`;
  }).join('');
}

function renderFriendSuggestions() {
  if (!elements.friendSuggestions) return;
  if (!profile) {
    elements.friendSuggestions.hidden = true;
    return;
  }
  elements.friendSuggestions.hidden = false;
  if (friendSuggestionsLoading) {
    elements.friendSuggestions.innerHTML = '<p class="friend-suggestions-empty">Procurando conexões para você…</p>';
    return;
  }
  if (friendSuggestionsError) {
    elements.friendSuggestions.innerHTML = '<p class="friend-suggestions-empty">Não foi possível carregar sugestões agora.</p>';
    return;
  }
  if (!friendProfilesLoaded || !friendProfiles.length) {
    elements.friendSuggestions.innerHTML = '<p class="friend-suggestions-empty">Adicione amigos para descobrir novas conexões.</p>';
    return;
  }
  elements.friendSuggestions.innerHTML = friendSuggestions.map((suggestion) => {
    const mutualLabel = `${suggestion.mutualCount} ${suggestion.mutualCount === 1 ? 'amigo em comum' : 'amigos em comum'}`;
    const mutualNames = suggestion.mutualFriends?.join(', ') || 'Sua rede Ritmixel';
    return `<article class="friend-suggestion-row${isVip(suggestion) ? ' is-vip-suggestion' : ''}"><button class="friend-row-main" type="button" data-view-profile="${escapeHtml(suggestion.ritmixelId || '')}"><img src="${escapeHtml(suggestion.photoURL || DEFAULT_AVATAR)}" alt="" /><span><strong>${escapeHtml(suggestion.displayName || 'Ouvinte Ritmixel')}${vipCrownHtml(suggestion)}</strong><code>${escapeHtml(suggestion.ritmixelId || '')}</code><small>${escapeHtml(mutualLabel)} · ${escapeHtml(mutualNames)}</small></span></button><span class="friend-suggestion-actions"><button class="friend-suggestion-add" type="button" data-add-suggestion="${escapeHtml(suggestion.ritmixelId || '')}">Adicionar</button><button class="friend-block-button" type="button" data-block-user="${escapeHtml(suggestion.ritmixelId || '')}" data-block-user-name="${escapeHtml(suggestion.displayName || 'Ouvinte Ritmixel')}">Bloquear</button></span></article>`;
  }).join('') || '<p class="friend-suggestions-empty">Nenhuma sugestão nova por enquanto.</p>';
}

async function refreshFriendSuggestions(ownerId) {
  const requestId = ++friendSuggestionsRequestId;
  friendSuggestionsLoading = true;
  friendSuggestionsError = '';
  renderFriendSuggestions();
  try {
    const suggestions = await loadFriendSuggestions(ownerId, friendProfiles);
    if (requestId !== friendSuggestionsRequestId || getCurrentUser()?.uid !== signedInUser?.uid) return;
    friendSuggestions = suggestions;
  } catch (error) {
    if (requestId !== friendSuggestionsRequestId) return;
    friendSuggestions = [];
    friendSuggestionsError = error.message || 'Não foi possível carregar sugestões.';
  } finally {
    if (requestId === friendSuggestionsRequestId) {
      friendSuggestionsLoading = false;
      renderFriendSuggestions();
    }
  }
}

function profileDateLabel(value) {
  const date = profileDate(value);
  return date ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(date) : 'Não informado';
}

function pinnedTrackShowcaseHtml(pinned, { queueButton = false } = {}) {
  const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.7C6.4 16.9 3 13.6 3 9.9 3 7.2 5 5 7.6 5c1.7 0 3.3.9 4.4 2.4C13.1 5.9 14.7 5 16.4 5 19 5 21 7.2 21 9.9c0 3.7-3.4 7-9 10.8Z"/></svg>';
  return `<div class="pinned-track-showcase"><div class="pinned-track-art"><span class="pinned-track-vinyl" aria-hidden="true"><i></i></span><img src="${escapeHtml(pinned.thumbnail)}" alt="" /></div><div class="pinned-track-meta"><span class="pinned-track-badge">${heart}Música favorita</span><strong title="${escapeHtml(pinned.title)}">${escapeHtml(pinned.title)}</strong><small title="${escapeHtml(pinned.artist || 'YouTube')}">${escapeHtml(pinned.artist || 'YouTube')}</small></div>${queueButton ? `<button class="pinned-track-queue" type="button" data-add-public-track="${escapeHtml(pinned.source)}" aria-label="Adicionar ${escapeHtml(pinned.title)} na fila">＋ Fila</button>` : ''}</div>`;
}

function renderPublicProfileContent(publicProfile, playlists = [], { returnToFriends = false } = {}) {
  if (!publicProfile) return;
  const years = publicProfile.listenSecondsByYear || {};
  const yearly = Object.keys(years).sort((a, b) => Number(b) - Number(a)).map((year) => `<div class="modal-year"><strong>${escapeHtml(year)}</strong><span>${formatMinutes(Number(years[year]) || 0)}</span></div>`).join('') || '<p>Ainda não há tempo registrado.</p>';
  elements.profileModalContent.closest('.profile-detail-modal')?.style.setProperty('--profile-base-color', getProfileBaseColor(publicProfile.badgeIds, badgeCatalog));
  const badges = renderBadges(publicProfile.badgeIds, badgeCatalog);
  const playlistCards = playlists.map((playlist) => `<article class="public-playlist-card"><div><strong>${escapeHtml(playlist.title)}</strong><small>${playlist.items.length} ${playlist.items.length === 1 ? 'faixa' : 'faixas'} · ${playlist.saved ? 'Salva no perfil' : 'Playlist pública'}</small></div><button type="button" data-public-play-owner="${escapeHtml(playlist.ownerId)}" data-public-play-id="${escapeHtml(playlist.playlistId)}" ${playlist.items.length ? '' : 'disabled'}>Reproduzir</button></article>`).join('') || '<p class="playlist-empty">Este perfil não tem playlists públicas.</p>';
  const returnButton = returnToFriends ? '<button class="profile-public-back" type="button" data-return-to-friends>← Voltar para Amigos e perfis</button>' : '';
  const isOwnPublicProfile = Boolean(profile?.ritmixelId && publicProfile.ritmixelId === profile.ritmixelId);
  const mutualIds = isOwnPublicProfile
    ? []
    : mutualFriendIds(profile?.friends || [], publicProfile.friends || [], profile?.ritmixelId || '', publicProfile.ritmixelId || '');
  const mutualNames = mutualIds
    .map((id) => friendProfiles.find((friend) => friend.ritmixelId === id)?.displayName || id)
    .slice(0, 3);
  const mutualCard = isOwnPublicProfile ? '' : `<section class="modal-listening mutual-friends-card"><h3>Amigos em comum</h3><p>${mutualIds.length === 0
    ? 'Nenhum amigo em comum ainda.'
    : `${mutualIds.length} ${mutualIds.length === 1 ? 'amigo em comum' : 'amigos em comum'} · ${escapeHtml(mutualNames.join(', '))}${mutualIds.length > mutualNames.length ? ` e mais ${mutualIds.length - mutualNames.length}` : ''}`}</p></section>`;
  const blockCard = isOwnPublicProfile ? '' : `<section class="modal-listening public-block-card"><button class="friend-block-button public-block-button" type="button" data-block-user="${escapeHtml(publicProfile.ritmixelId || '')}" data-block-user-name="${escapeHtml(publicProfile.displayName || 'Ouvinte Ritmixel')}">Bloquear este usuário</button><p>Bloquear desfaz a amizade, se houver, e essa pessoa não vê mais seu perfil.</p></section>`;
  const listening = publicProfile.currentListening;
  const listeningThumbnail = listening?.thumbnail || (listening?.videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(listening.videoId)}/hqdefault.jpg` : '');
  const pinned = sanitizePinnedTrack(publicProfile.pinnedTrack);
  const pinnedCard = pinned ? `<section class="modal-listening pinned-track-public-section" aria-label="Música favorita">${pinnedTrackShowcaseHtml(pinned, { queueButton: true })}</section>` : '';
  const achievementsCard = `<section class="modal-listening"><h3>Conquistas e selos</h3>${publicAchievementsHtml(publicProfile.achievementIds)}</section>`;
  const listeningCard = `<section class="modal-listening public-now-playing"><div class="public-now-playing-heading"><h3>Ouvindo agora</h3><span><i></i> ${listening ? 'AO VIVO' : 'AGUARDANDO'}</span></div>${listening ? `<div class="public-now-playing-track">${listeningThumbnail ? `<img src="${escapeHtml(listeningThumbnail)}" alt="" />` : '<span class="friend-note">♫</span>'}<div><strong>${escapeHtml(listening.title)}</strong><small>${escapeHtml(listening.artist || (isRadioListening(listening) ? 'Rádio pública ao vivo' : 'YouTube'))}</small></div>${currentListeningAction(listening, 'public').type === 'radio' ? '<a class="public-radio-button" href="./radio.html">＋ Rádio</a>' : `<button type="button" data-add-public-track="${escapeHtml(listening.source)}">＋ Adicionar na fila</button>`}</div>` : '<p class="now-playing-empty">Este perfil não está ouvindo nada neste momento.</p>'}</section>`;
  elements.profileModalContent.innerHTML = `${returnButton}<div class="modal-profile-heading"><img src="${escapeHtml(publicProfile.photoURL || DEFAULT_AVATAR)}" alt="Avatar de ${escapeHtml(publicProfile.displayName || 'Ouvinte Ritmixel')}" /><div><span class="section-kicker">PERFIL RITMIXEL</span><h2 id="modal-profile-name">${escapeHtml(publicProfile.displayName || 'Ouvinte Ritmixel')}${vipCrownHtml(publicProfile)}</h2><code>${escapeHtml(publicProfile.ritmixelId || '')}</code></div></div>
    <div class="modal-profile-details"><div><span>Membro desde</span><strong>${escapeHtml(profileDateLabel(publicProfile.createdAt))}</strong></div><div><span>Gênero favorito</span><strong>${escapeHtml(publicProfile.favoriteGenre || 'Ainda não informado')}</strong></div><div><span>Tempo total tocado</span><strong>${formatMinutes(Number(publicProfile.listenTotalSeconds) || 0)}</strong></div></div>
    ${pinnedCard}${listeningCard}${fourFeaturesPublicHtml(publicProfile)}${achievementsCard}${mutualCard}<section class="modal-listening"><h3>Insígnias</h3><div class="profile-badges">${badges}</div></section>
    <section class="modal-listening"><h3>Minutos tocados por ano</h3><div>${yearly}</div></section>
    <section class="modal-listening"><h3>Playlists públicas</h3><div class="public-playlist-list">${playlistCards}</div></section>${blockCard}`;
}

function openProfileModal(publicProfile, playlists = [], { returnToFriends = false } = {}) {
  renderPublicProfileContent(publicProfile, playlists, { returnToFriends });
  elements.profileModal.hidden = false;
  syncModalOpenState();
  (elements.profileModalContent.querySelector('[data-return-to-friends]') || elements.profileModalClose).focus();
}

function closeProfileModal() {
  publicProfileRequestId += 1;
  publicProfileUnsubscribers.forEach(stopRealtimeSubscription);
  publicProfileUnsubscribers = [];
  activePublicProfile = null;
  activePublicProfilePlaylists = [];
  activePublicProfileOwnPlaylists = [];
  activePublicProfileSavedPlaylists = [];
  elements.profileModal.hidden = true;
  syncModalOpenState();
}

async function showProfileByShortId(shortId, { returnToFriends = false } = {}) {
  const requestId = ++publicProfileRequestId;
  publicProfileUnsubscribers.forEach(stopRealtimeSubscription);
  publicProfileUnsubscribers = [];
  const found = await getPublicProfile(shortId);
  if (requestId !== publicProfileRequestId) return;
  if (!found) throw new Error('Não encontramos um perfil com esse ID.');
  let playlists = [];
  if (signedInUser && found.ritmixelId) {
    try {
      const [ownPublic, savedPublic] = await Promise.all([
        loadRitmixelPlaylists(found.ritmixelId),
        loadSavedRitmixelPlaylists(found.ritmixelId),
      ]);
      playlists = [...ownPublic.filter((playlist) => playlist.visibility === 'public'), ...savedPublic];
    } catch (error) { console.warn('Não foi possível carregar playlists públicas.', error); }
  }
  if (requestId !== publicProfileRequestId) return;
  if (returnToFriends) closeFriendsModal();
  activePublicProfile = found;
  activePublicProfilePlaylists = playlists;
  activePublicProfileOwnPlaylists = playlists.filter((playlist) => !playlist.saved);
  activePublicProfileSavedPlaylists = playlists.filter((playlist) => playlist.saved);
  activePublicProfileReturnToFriends = returnToFriends;
  openProfileModal(found, playlists, { returnToFriends });

  const renderCurrentPublicProfile = () => {
    if (requestId !== publicProfileRequestId || elements.profileModal.hidden) return;
    activePublicProfilePlaylists = [...activePublicProfileOwnPlaylists, ...activePublicProfileSavedPlaylists];
    renderPublicProfileContent(activePublicProfile, activePublicProfilePlaylists, { returnToFriends: activePublicProfileReturnToFriends });
  };
  try {
    publicProfileUnsubscribers.push(subscribeToPublicProfile(found.ritmixelId, (nextProfile) => {
      if (requestId !== publicProfileRequestId || elements.profileModal.hidden) return;
      if (!nextProfile) {
        closeProfileModal();
        showToast('Este perfil não está mais disponível.', true);
        return;
      }
      if (nextProfile.blockedByTarget) {
        closeProfileModal();
        showToast('Este usuário bloqueou você. O perfil dele não está disponível para você.', true);
        return;
      }
      activePublicProfile = nextProfile;
      renderCurrentPublicProfile();
    }, (error) => console.warn('Não foi possível acompanhar o perfil em tempo real.', error)));
    publicProfileUnsubscribers.push(subscribeToRitmixelPlaylists(found.ritmixelId, (nextPlaylists) => {
      if (requestId !== publicProfileRequestId || elements.profileModal.hidden) return;
      activePublicProfileOwnPlaylists = nextPlaylists.filter((playlist) => playlist.visibility === 'public');
      renderCurrentPublicProfile();
    }, (error) => console.warn('Não foi possível acompanhar as playlists públicas em tempo real.', error)));
    publicProfileUnsubscribers.push(subscribeToSavedRitmixelPlaylists(found.ritmixelId, (nextPlaylists) => {
      if (requestId !== publicProfileRequestId || elements.profileModal.hidden) return;
      activePublicProfileSavedPlaylists = nextPlaylists;
      renderCurrentPublicProfile();
    }, (error) => console.warn('Não foi possível acompanhar playlists salvas em tempo real.', error)));
  } catch (error) {
    console.warn('Não foi possível iniciar as atualizações do perfil público.', error);
  }
}

function notificationMessage(item) {
  const name = escapeHtml(item.fromDisplayName || 'Uma pessoa');
  if (item.type === 'friend_request') return `${name} (${escapeHtml(item.fromRitmixelId || '')}) quer ser seu amigo.`;
  if (item.type === 'friend_accepted') return `${name} aceitou sua solicitação de amizade.`;
  if (item.type === 'friend_rejected') return `${name} recusou sua solicitação de amizade.`;
  return 'Você recebeu uma notificação.';
}

function renderNotifications() {
  if (!signedInUser) {
    elements.notificationList.innerHTML = '<p class="notification-empty">Entre com Google para ver suas notificações.</p>';
    elements.notificationCount.hidden = true;
    return;
  }
  if (!profile) {
    elements.notificationList.innerHTML = '<p class="notification-empty">Preparando seu perfil…</p>';
    elements.notificationCount.hidden = true;
    return;
  }
  if (notificationsError) {
    elements.notificationList.innerHTML = '<p class="notification-empty">Não foi possível acompanhar as notificações. Tente novamente mais tarde.</p>';
    elements.notificationCount.hidden = true;
    return;
  }
  if (!notificationsLoaded) {
    elements.notificationList.innerHTML = '<p class="notification-empty">Carregando notificações…</p>';
    elements.notificationCount.hidden = true;
    return;
  }
  const blockedIds = new Set(Array.isArray(profile.blockedUsers) ? profile.blockedUsers : []);
  const items = notifications.filter((item) => !(item.type === 'friend_request' && item.status === 'pending' && blockedIds.has(item.fromRitmixelId)));
  const pendingCount = items.filter((item) => item.type === 'friend_request' && item.status === 'pending').length;
  elements.notificationCount.textContent = String(pendingCount);
  elements.notificationCount.hidden = pendingCount === 0;
  elements.notificationList.innerHTML = items.map((item) => `<article class="notification-card"><img src="${escapeHtml(item.fromPhotoURL || DEFAULT_AVATAR)}" alt="" /><div class="notification-copy"><p>${notificationMessage(item)}</p>${item.type === 'friend_request' && item.status === 'pending' ? `<div class="notification-actions"><button type="button" data-answer-request="accepted" data-request-id="${escapeHtml(item.requestId)}">Aceitar</button><button type="button" class="decline" data-answer-request="rejected" data-request-id="${escapeHtml(item.requestId)}">Recusar</button><button type="button" class="decline" data-block-user="${escapeHtml(item.fromRitmixelId || '')}" data-block-user-name="${escapeHtml(item.fromDisplayName || 'essa pessoa')}">Bloquear</button></div>` : `<small>${item.status === 'accepted' ? 'Solicitação aceita' : item.status === 'rejected' ? 'Solicitação recusada' : 'Notificação'}</small>`}</div></article>`).join('') || '<p class="notification-empty">Você ainda não tem notificações.</p>';
}


function populateFavoriteGenreOptions() {
  if (!elements.favoriteGenre || elements.favoriteGenre.dataset.populated === 'true') return;
  const selected = elements.favoriteGenre.value;
  elements.favoriteGenre.innerHTML = '';
  const emptyOption = document.createElement('option');
  emptyOption.value = '';
  emptyOption.textContent = 'Ainda não informado';
  elements.favoriteGenre.append(emptyOption);
  FAVORITE_GENRE_GROUPS.forEach((group) => {
    const optgroup = document.createElement('optgroup');
    optgroup.label = group.label;
    group.genres.forEach((genre) => {
      const option = document.createElement('option');
      option.value = genre;
      option.textContent = genre;
      optgroup.append(option);
    });
    elements.favoriteGenre.append(optgroup);
  });
  elements.favoriteGenre.value = selected;
  elements.favoriteGenre.dataset.populated = 'true';
}

function syncFavoriteGenreSaveButton(profileLoaded) {
  const savedGenre = profile?.favoriteGenre || '';
  favoriteGenreDirty = (elements.favoriteGenre.value || '') !== savedGenre;
  const canSave = canSaveFavoriteGenre(elements.favoriteGenre.value, savedGenre, {
    profileLoaded,
    isSaving: isSavingFavoriteGenre,
  });
  elements.favoriteGenreSave.disabled = !canSave;
  elements.favoriteGenreSave.setAttribute('aria-disabled', String(!canSave));
}

function renderBlockedUsers() {
  if (!elements.blockedUsersList) return;
  const blockedIds = Array.isArray(profile?.blockedUsers) ? profile.blockedUsers : [];
  if (elements.warpedVinylCount) {
    elements.warpedVinylCount.hidden = blockedIds.length === 0;
    elements.warpedVinylCount.textContent = String(blockedIds.length);
  }
  elements.warpedVinylNav?.setAttribute(
    'aria-label',
    blockedIds.length
      ? `Vinil empenado: ${blockedIds.length} ${blockedIds.length === 1 ? 'usuário bloqueado' : 'usuários bloqueados'}`
      : 'Vinil empenado: usuários bloqueados',
  );
  if (!blockedIds.length) {
    elements.blockedUsersList.innerHTML = '<p class="blocked-users-empty">Nenhum usuário bloqueado. Seu vinil está tocando liso. 🎶</p>';
    return;
  }
  const byId = new Map(blockedProfiles.map((item) => [item.ritmixelId, item]));
  elements.blockedUsersList.innerHTML = blockedIds.map((ritmixelId) => {
    const blocked = byId.get(ritmixelId);
    const name = escapeHtml(blocked?.displayName || 'Carregando…');
    return `<article class="blocked-user-row"><img src="${escapeHtml(blocked?.photoURL || DEFAULT_AVATAR)}" alt="" /><span><strong>${name}</strong><code>${escapeHtml(ritmixelId)}</code></span><button class="blocked-user-unblock" type="button" data-unblock-user="${escapeHtml(ritmixelId)}" data-unblock-user-name="${name}" ${blockingUserId === ritmixelId ? 'disabled' : ''}>${blockingUserId === ritmixelId ? 'Desbloqueando…' : 'Desbloquear'}</button></article>`;
  }).join('');
}

async function refreshBlockedProfiles() {
  const blockedIds = Array.isArray(profile?.blockedUsers) ? profile.blockedUsers : [];
  const key = blockedIds.join('|');
  if (key === blockedProfilesKey) { renderBlockedUsers(); return; }
  blockedProfilesKey = key;
  const requestId = ++blockedProfilesRequestId;
  renderBlockedUsers();
  if (!blockedIds.length) { blockedProfiles = []; renderBlockedUsers(); return; }
  try {
    const profiles = await loadBlockedUserProfiles();
    if (requestId !== blockedProfilesRequestId) return;
    blockedProfiles = profiles;
  } catch (error) {
    console.warn('Não foi possível carregar os usuários bloqueados.', error);
    if (requestId === blockedProfilesRequestId) blockedProfilesKey = '';
  }
  renderBlockedUsers();
}

function syncDisplayNameSaveButton(profileLoaded = Boolean(signedInUser && profile)) {
  if (!elements.displayNameSave) return;
  const canSave = canSaveDisplayName(elements.displayNameInput?.value, profile?.displayName || '', {
    vip: isVip(profile),
    profileLoaded,
    isSaving: isSavingDisplayName,
  });
  elements.displayNameSave.disabled = !canSave;
  elements.displayNameSave.setAttribute('aria-disabled', String(!canSave));
}

function renderProfile() {
  const isLoggedIn = Boolean(signedInUser);
  const displayName = profile?.displayName || signedInUser?.displayName || (isLoggedIn ? 'Ouvinte Ritmixel' : 'Seu perfil Ritmixel');
  const email = profile?.email || signedInUser?.email || '';
  const photo = profile?.photoURL || DEFAULT_AVATAR;
  const shownPhoto = failedProfilePhotoUrl === photo ? DEFAULT_AVATAR : photo;
  const profileLoaded = isLoggedIn && Boolean(profile);
  elements.profilePanelDialog.style.setProperty('--profile-base-color', getProfileBaseColor(profile?.badgeIds, badgeCatalog));

  elements.profilePhoto.src = shownPhoto;
  elements.profileUid.textContent = profile?.ritmixelId || (isLoggedIn ? 'Gerando seu ID…' : 'Entre com Google para obter seu ID');
  // O índice authUserIndex e o perfil precisam existir antes das ações Firestore.
  elements.profileTools.hidden = !profileLoaded;
  elements.friendsSocialContent.hidden = !profileLoaded;
  elements.friendsLoginNotice.hidden = profileLoaded;
  elements.friendsLoginMessage.textContent = !isLoggedIn
    ? 'Entre com Google para adicionar amigos e consultar perfis.'
    : profileLoadError
      ? 'Não foi possível carregar seu perfil para abrir os recursos sociais.'
      : 'Carregando seu perfil para liberar os recursos sociais…';
  elements.friendsLoginAction.hidden = isLoggedIn;
  elements.listeningCard.hidden = !isLoggedIn;
  if (elements.profileBadges) {
    elements.profileBadges.innerHTML = profile
      ? renderBadges(profile.badgeIds, badgeCatalog)
      : '<p class="badges-empty">Entre com Google para ver suas insígnias.</p>';
  }
  renderAvatarPicker();
  refreshFourFeatures();
  renderListeningStats();
  renderPinnedTrack();
  elements.profilePhoto.alt = shownPhoto === './assets/ritmixel_logo.png' ? 'Logo Ritmixel' : `Foto de ${displayName}`;
  elements.profileName.textContent = displayName;
  if (elements.profileVipCrown) elements.profileVipCrown.hidden = !isVip(profile);
  renderVipFeatureLocks();
  // Cor do site (VIP) segue o perfil em tempo real: ganhar VIP aplica a
  // cor salva, perder VIP volta ao roxo na hora.
  syncThemeFromProfile(profile, signedInUser);
  renderThemeColorPicker(profileLoaded);
  if (elements.displayNameForm) {
    const vip = isVip(profile);
    elements.displayNameForm.hidden = !profileLoaded || !vip;
    if (document.activeElement !== elements.displayNameInput) {
      elements.displayNameInput.value = profile?.displayName || '';
    }
    elements.displayNameInput.disabled = !vip;
    syncDisplayNameSaveButton(profileLoaded);
    elements.displayNameCount.textContent = `${[...elements.displayNameInput.value].length}/20`;
    elements.displayNameNote.textContent = 'Você é VIP: mude seu nome de exibição quando quiser, com até 20 caracteres.';
  }
  elements.profileEmail.textContent = email || (isLoggedIn ? 'E-mail não disponível' : 'Entre com Google para ver seus dados.');
  elements.profileSync.textContent = !isLoggedIn
    ? 'Perfil pessoal e privado'
    : profileLoaded
      ? 'Perfil sincronizado com sua conta Google'
      : profileLoadError
        ? 'Não foi possível carregar o perfil'
        : 'Carregando perfil da sua conta Google…';

  const created = profileDate(profile?.createdAt);
  elements.profileCreated.textContent = created
    ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(created)
    : (isLoggedIn ? (profileLoaded ? 'Data não disponível' : 'Carregando…') : 'Entre com Google');
  elements.profileMemberDays.textContent = created
    ? `${Math.max(0, Math.floor((Date.now() - created.getTime()) / 86400000))} dias`
    : '—';

  elements.profileQueueCount.textContent = String(queue.length);
  elements.profileVideoCount.textContent = String(queue.filter((entry) => entry.kind === 'video').length);
  elements.profilePlaylistCount.textContent = String(queue.filter((entry) => entry.kind === 'playlist').length);
  const currentListening = isInvisibleMode(profile) ? null : profile?.currentListening;
  if (elements.profileNowPlaying) {
    elements.profileNowPlaying.hidden = !profileLoaded || !currentListening;
    if (currentListening && elements.profileNowPlayingTrack) {
      const thumbnail = currentListening.thumbnail || (currentListening.videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(currentListening.videoId)}/hqdefault.jpg` : '');
      elements.profileNowPlayingTrack.innerHTML = `${thumbnail ? `<img src="${escapeHtml(thumbnail)}" alt="" />` : '<span class="friend-note">♫</span>'}<div><strong>${escapeHtml(currentListening.title || (isRadioListening(currentListening) ? 'Rádio ao vivo' : 'Faixa do YouTube'))}</strong><small>${escapeHtml(currentListening.artist || (isRadioListening(currentListening) ? 'Rádio pública ao vivo' : 'YouTube'))}</small></div>`;
    }
  }

  elements.profileLogin.hidden = false; // entrar/sair mora no perfil
  elements.favoriteGenreForm.hidden = !isLoggedIn;
  elements.friendRequestsSetting.hidden = !isLoggedIn;
  const acceptRequests = profile?.acceptFriendRequests !== false;
  elements.friendRequestsSwitch.setAttribute('aria-checked', String(acceptRequests));
  elements.friendRequestsSwitchLabel.textContent = acceptRequests ? 'Ativado' : 'Desativado';
  elements.friendRequestsSwitch.disabled = !profileLoaded || isSavingFriendRequests;
  elements.invisibleModeSetting.hidden = !isLoggedIn;
  const invisible = isInvisibleMode(profile);
  elements.invisibleModeSwitch.setAttribute('aria-checked', String(invisible));
  elements.invisibleModeSwitchLabel.textContent = invisible ? 'Ativado' : 'Desativado';
  elements.invisibleModeSwitch.disabled = !profileLoaded || isSavingInvisibleMode;
  elements.invisibleModeNotice.hidden = !profileLoaded || !invisible;
  elements.warpedVinylNav.hidden = !isLoggedIn;
  elements.warpedVinylNav.setAttribute('aria-disabled', String(!profileLoaded));
  elements.weekNav.hidden = !isLoggedIn;
  elements.weekNav.setAttribute('aria-disabled', String(!profileLoaded));
  if (profileLoaded) void refreshBlockedProfiles();
  else renderBlockedUsers();
  elements.favoriteGenre.disabled = !profileLoaded || isSavingFavoriteGenre;
  renderFavoriteButton();
  if (profileLoaded && !favoriteGenreDirty && document.activeElement !== elements.favoriteGenre && elements.favoriteGenre.value !== (profile.favoriteGenre || '')) {
    elements.favoriteGenre.value = profile.favoriteGenre || '';
  }
  // Sem mudança em relação ao gênero salvo, o botão fica desativado.
  syncFavoriteGenreSaveButton(profileLoaded);
  if (!isLoggedIn) elements.favoriteGenreStatus.textContent = '';
  else if (!profileLoaded && !elements.favoriteGenreStatus.textContent) {
    elements.favoriteGenreStatus.textContent = profileLoadError ? 'Não foi possível carregar seu perfil.' : 'Carregando suas preferências…';
  }
}

function startSessionRealtimeSubscriptions(user, initialProfile, sequence) {
  const ownerId = initialProfile.ritmixelId;
  const isCurrentSession = () => sequence === authStateSequence
    && getCurrentUser()?.uid === user.uid
    && signedInUser?.uid === user.uid
    && (!profile?.ritmixelId || profile.ritmixelId === ownerId);
  const onError = (label, callback) => (error) => {
    if (!isCurrentSession()) return;
    console.warn(label, error);
    callback(error);
  };

  renderFriendProfiles();
  renderFriendSuggestions();
  renderNotifications();

  ownProfileUnsubscribe = subscribeToOwnProfile(ownerId, user, (nextProfile) => {
    if (!isCurrentSession()) return;
    if (!nextProfile) {
      profile = null;
      profileLoadError = true;
      renderProfile();
      return;
    }
    const wasInvisible = isInvisibleMode(profile);
    profile = nextProfile;
    profileLoadError = false;
    const localPlayerState = getPlayer()?.getPlayerState?.();
    if (isInvisibleMode(nextProfile)) {
      // Ligou (aqui ou em outro aparelho): nada publicado, nem música nem rádio.
      currentListeningPublishedKey = 'idle';
      window.clearTimeout(currentListeningPublishTimer);
    } else if (wasInvisible && localPlayerState === YT_STATE.PLAYING) {
      // Desligou tocando: volta a mostrar o que está tocando no player.
      currentListeningPublishedKey = '';
      const entry = queue.find((item) => item.queueId === playerQueueId) || activeEntry();
      if (entry) publishCurrentListening(entry, {}, true);
    }
    if (nextProfile.currentListening && !isRadioListening(nextProfile.currentListening) && localPlayerState !== YT_STATE.PLAYING) clearCurrentListening(true);
    const socialProfileKey = [
      ...(nextProfile.friends || []),
      '|',
      ...(nextProfile.favoriteFriendIds || []),
      '|',
      ...(nextProfile.blockedUsers || []),
    ].join(',');
    if (socialProfileKey !== lastSocialProfileKey) {
      lastSocialProfileKey = socialProfileKey;
      renderFriendProfiles();
      renderNotifications();
    }
    renderDjRoom();
    setRetrospectiveYearOptions(Object.keys(profile.listenSecondsByYear || {}));
    renderProfile();
    if (elements.retrospectiveModal && !elements.retrospectiveModal.hidden) {
      void refreshRetrospective(Number($('#retrospective-year')?.value) || new Date().getFullYear());
    }
  }, onError('Não foi possível acompanhar o perfil próprio em tempo real.', (error) => {
    profileLoadError = true;
    elements.favoriteGenreStatus.textContent = error.code === 'permission-denied'
      ? 'Não foi possível atualizar seu perfil agora. Tente novamente.'
      : 'Não foi possível acompanhar seu perfil agora.';
    renderProfile();
  }));

  friendProfilesUnsubscribe = subscribeToFriendProfiles(ownerId, (friends) => {
    if (!isCurrentSession()) return;
    friendProfiles = friends;
    friendProfilesLoaded = true;
    friendProfilesError = false;
    renderFriendProfiles();
    const suggestionSourceKey = friends.map((friend) => friend.ritmixelId).sort().join('|');
    if (suggestionSourceKey !== friendSuggestionsFriendKey) {
      friendSuggestionsFriendKey = suggestionSourceKey;
      void refreshFriendSuggestions(ownerId);
    }
  }, onError('Não foi possível acompanhar amigos em tempo real.', () => {
    friendProfilesError = true;
    friendProfilesLoaded = true;
    renderFriendProfiles();
    friendSuggestionsError = 'Não foi possível acompanhar seus amigos.';
    renderFriendSuggestions();
  }));

  notificationsUnsubscribe = subscribeToNotifications(ownerId, (items) => {
    if (!isCurrentSession()) return;
    notifications = items;
    notificationsLoaded = true;
    notificationsError = '';
    renderNotifications();
  }, onError('Não foi possível acompanhar notificações em tempo real.', (error) => {
    notificationsError = error.message || 'Falha na assinatura de notificações.';
    notificationsLoaded = true;
    renderNotifications();
  }));

  ownedPlaylistsUnsubscribe = subscribeToRitmixelPlaylists(ownerId, (playlists) => {
    if (!isCurrentSession()) return;
    ownedPlaylists = playlists;
    ownedPlaylistsLoaded = true;
    ownedPlaylistsError = '';
    syncFavoriteKeys(playlists);
    renderFavoriteButton();
    renderCassetteModal();
    if (!elements.playlistModal.hidden) {
      renderPlaylistManager();
      if (selectedPlaylist()) void hydratePlaylistVideoMetadata(selectedRitmixelPlaylistId);
    }
  }, onError('Não foi possível acompanhar playlists próprias em tempo real.', (error) => {
    ownedPlaylistsLoaded = true;
    ownedPlaylistsError = error.message || 'Não foi possível acompanhar suas playlists.';
    if (!elements.playlistModal.hidden) renderPlaylistManager();
  }));

  savedPlaylistsUnsubscribe = subscribeToSavedRitmixelPlaylists(ownerId, (playlists) => {
    if (!isCurrentSession()) return;
    savedPlaylists = playlists;
    savedPlaylistsLoaded = true;
    savedPlaylistsError = '';
    renderSavedPlaylists();
  }, onError('Não foi possível acompanhar playlists salvas em tempo real.', (error) => {
    savedPlaylistsLoaded = true;
    savedPlaylistsError = error.message || 'Não foi possível acompanhar playlists salvas.';
    renderSavedPlaylists();
  }));
}

function renderQueue() {
  const focusedButton = document.activeElement?.closest?.('#queue-list button[data-action]');
  const focusedQueueId = focusedButton?.closest('[data-queue-id]')?.dataset.queueId || '';
  const focusedAction = focusedButton?.dataset.action || '';
  // Itens sem título/canal entram na busca com novas tentativas — vale
  // para fila local, itens novos e fila recebida da Sala DJ.
  enqueueQueueMetadata(queue);
  elements.queueCount.textContent = String(queue.length);
  elements.queueStorage.textContent = `${queue.length} ${queue.length === 1 ? 'faixa adicionada' : 'faixas adicionadas'}`;
  const listener = isDjListener();
  const queueLoading = isDjHost() && djQueueLoading;
  elements.addButton.disabled = listener || queueLoading;
  elements.addButton.title = listener
    ? 'Somente o DJ pode adicionar músicas à fila compartilhada.'
    : queueLoading ? 'Aguarde a atualização da fila compartilhada.' : 'Adicionar à fila';
  elements.clearQueue.disabled = queue.length === 0 || Boolean(djRoom);
  elements.clearQueue.title = djRoom
    ? (listener ? 'A fila compartilhada é controlada pelo DJ.' : 'Limpar fila desativado durante a Sala DJ.')
    : 'Limpar fila';
  elements.queueEmpty.hidden = queue.length > 0;
  renderRepeatQueueButton();

  const rows = queue.map((entry, index) => {
    const active = entry.queueId === currentQueueId;
    const isFavorited = favoriteItemsLoaded && favoriteItemKeys.has(youtubeItemKey(entry.source));
    const parsedEntry = entry.kind === 'video' ? parseYouTubeLink(entry.source || '') : null;
    const videoId = parsedEntry?.kind === 'video' ? parsedEntry.videoId : '';
    const isGlobalTop10 = Boolean(videoId && globalTopVideoIds.has(videoId));
    const isAnnualTop10 = Boolean(videoId && annualTopVideoIds.has(videoId));
    const top10Label = isGlobalTop10 && isAnnualTop10
      ? ' — Top 10 global e anual'
      : isGlobalTop10
        ? ' — Top 10 global'
        : isAnnualTop10
          ? ' — Top 10 anual'
          : '';
    const queuePriorityClass = isFavorited
      ? ' is-queue-priority-favorite'
      : isGlobalTop10 && isAnnualTop10
        ? ' is-queue-priority-both'
        : isGlobalTop10
          ? ' is-queue-priority-global'
          : isAnnualTop10
            ? ' is-queue-priority-annual'
            : '';
    const metadataExhausted = metadataExhaustedFor(entry);
    const title = metadataDisplayTitle(entry, metadataExhausted);
    const durationLabel = entry.kind === 'video' && entry.durationSeconds > 0 ? ` · ${formatTime(entry.durationSeconds)}` : '';
    const subtitle = (entry.kind === 'playlist' ? `Playlist externa${entry.artist ? ` · ${entry.artist}` : ''}` : metadataDisplayArtist(entry, metadataExhausted)) + durationLabel;
    const thumbnail = entry.thumbnail
      ? `<img src="${escapeHtml(entry.thumbnail)}" alt="" loading="lazy" />`
      : '<span aria-hidden="true">♫</span>';
    return `<div class="queue-item${active ? ' is-current' : ''}${isFavorited ? ' is-favorited' : ''}${isGlobalTop10 ? ' is-top10-global' : ''}${isAnnualTop10 ? ' is-top10-annual' : ''}${queuePriorityClass}" data-queue-id="${escapeHtml(entry.queueId)}">
      <span class="queue-position">${String(index + 1).padStart(2, '0')}</span>
      <span class="queue-thumb">${thumbnail}</span>
      <button class="queue-track" type="button" data-action="play-entry" ${queueLoading ? 'disabled' : ''} aria-current="${active ? 'true' : 'false'}" aria-label="${active && playbackState === 'playing' ? 'Tocando agora: ' : active ? 'Faixa atual: ' : 'Tocar '}${escapeHtml(title)}${isFavorited ? ' — está nos Favoritos' : ''}${top10Label}">
        <strong>${escapeHtml(title)}${isFavorited ? '<span class="queue-favorite-indicator" title="Está nos seus Favoritos" aria-hidden="true">♥</span>' : ''}</strong><small>${escapeHtml(subtitle)}</small>
      </button>
      ${active && playbackState === 'playing' ? '<span class="queue-now">TOCANDO</span>' : active && playbackState === 'paused' ? '<span class="queue-now">PAUSADA</span>' : '<span class="queue-spacer" aria-hidden="true"></span>'}
      ${listener ? '<span class="queue-remove queue-remove-locked" title="Somente o DJ pode remover músicas">DJ</span>' : `<button class="queue-remove" type="button" data-action="remove-entry" ${queueLoading ? 'disabled' : ''} aria-label="Remover ${escapeHtml(title)} da fila">×</button>`}
    </div>`;
  }).join('');

  elements.queue.querySelectorAll('.queue-item').forEach((node) => node.remove());
  if (rows) elements.queue.insertAdjacentHTML('beforeend', rows);
  if (focusedQueueId && focusedAction) {
    elements.queue.querySelector(`[data-queue-id="${CSS.escape(focusedQueueId)}"] button[data-action="${CSS.escape(focusedAction)}"]`)?.focus({ preventScroll: true });
  }
  syncGlobalRankingQueueButtons();
  renderProfile();
  renderFavoriteButton();
  renderCassetteModal();
}

// --- Metadados da fila: busca com novas tentativas, sem placeholder eterno ---
// Uma falha do oEmbed (rede, timeout, vídeo restrito) não condena o item:
// tenta de novo com espera crescente até o teto da política, com
// concorrência limitada e sem duplicar a busca do mesmo videoId. Vale
// para a fila local e para a fila compartilhada recebida da Sala DJ —
// host e ouvinte enriquecem a própria exibição, e o host escreve os
// metadados resolvidos de volta na sala para todos verem.
function metadataExhaustedFor(entry) {
  const videoId = entryVideoId(entry);
  return Boolean(videoId && metadataExhaustedVideoIds.has(videoId));
}

function enqueueMetadataEnrichment(entry) {
  if (!needsMetadata(entry)) return;
  const videoId = entryVideoId(entry);
  if (!videoId || metadataExhaustedVideoIds.has(videoId) || metadataJobs.has(videoId)) return;
  metadataJobs.set(videoId, { attempts: 0, timer: 0 });
  metadataPendingVideoIds.push(videoId);
  pumpMetadataJobs();
}

function enqueueQueueMetadata(entries = queue) {
  (Array.isArray(entries) ? entries : []).forEach(enqueueMetadataEnrichment);
  if (djRoom?.queue && djRoom.queue !== entries) djRoom.queue.forEach(enqueueMetadataEnrichment);
}

function pumpMetadataJobs() {
  while (metadataActiveJobs < METADATA_RETRY_POLICY.concurrency && metadataPendingVideoIds.length) {
    const videoId = metadataPendingVideoIds.shift();
    const job = metadataJobs.get(videoId);
    if (!job) continue;
    metadataActiveJobs += 1;
    void runMetadataJob(videoId, job).finally(() => {
      metadataActiveJobs -= 1;
      pumpMetadataJobs();
    });
  }
}

async function runMetadataJob(videoId, job) {
  job.attempts += 1;
  const metadata = await fetchYouTubeMetadata(videoId).catch(() => null);
  if (metadata && (cleanMetadataText(metadata.title) || cleanMetadataText(metadata.artist))) {
    metadataJobs.delete(videoId);
    metadataExhaustedVideoIds.delete(videoId);
    applyResolvedMetadata(videoId, metadata);
    return;
  }
  const delay = metadataRetryDelayMs(job.attempts);
  if (delay === null) {
    // Esgotou: texto honesto ("Título indisponível") em vez de buscar para sempre.
    metadataJobs.delete(videoId);
    metadataExhaustedVideoIds.add(videoId);
    renderQueue();
    if (djRoom) renderDjRoom();
    refreshNowPlayingMetadataLabels();
    return;
  }
  job.timer = window.setTimeout(() => {
    job.timer = 0;
    if (!metadataJobs.has(videoId)) return;
    metadataPendingVideoIds.push(videoId);
    pumpMetadataJobs();
  }, delay);
}

// Aplica metadados resolvidos a todos os itens do mesmo vídeo na fila
// local e na fila da sala (exibição), sem sobrescrever título existente.
// Sendo host, agenda a escrita de volta na fila compartilhada.
function applyResolvedMetadata(videoId, metadata) {
  const seen = new Set();
  const resolvedForRoom = new Map();
  let changed = false;
  const visit = (entry, fromRoom) => {
    if (!entry || entryVideoId(entry) !== videoId) return;
    if (fromRoom && entry.queueId) resolvedForRoom.set(entry.queueId, metadata);
    if (seen.has(entry)) return;
    seen.add(entry);
    if (mergeEntryMetadata(entry, metadata)) changed = true;
  };
  queue.forEach((entry) => visit(entry, false));
  if (djRoom?.queue) djRoom.queue.forEach((entry) => visit(entry, true));
  if (changed) {
    persistQueue();
    renderQueue();
    if (djRoom) renderDjRoom();
    refreshNowPlayingMetadataLabels();
  }
  if (isDjHost() && djRoomId && resolvedForRoom.size) queueDjMetadataWrite(resolvedForRoom);
}

// Host grava os metadados resolvidos na sala (transação que só completa
// campos vazios). Falha de rede tenta de novo algumas vezes; a exibição
// local já está resolvida de qualquer forma.
function queueDjMetadataWrite(resolvedByQueueId) {
  resolvedByQueueId.forEach((metadata, queueId) => djMetadataPendingWrites.set(queueId, metadata));
  if (djMetadataWriteTimer) return;
  djMetadataWriteTimer = window.setTimeout(() => {
    djMetadataWriteTimer = 0;
    const roomId = djRoomId;
    const pending = new Map(djMetadataPendingWrites);
    djMetadataPendingWrites.clear();
    if (!roomId || !pending.size || !isDjHost()) return;
    djMetadataWriteChain = djMetadataWriteChain
      .catch(() => {})
      .then(() => updateDjQueueMetadata(roomId, pending))
      .then(() => { djMetadataWriteAttempts = 0; })
      .catch((error) => {
        console.warn('Não foi possível gravar os títulos na fila compartilhada.', error);
        djMetadataWriteAttempts += 1;
        if (djMetadataWriteAttempts < METADATA_RETRY_POLICY.maxAttempts && djRoomId === roomId) {
          const retryDelay = metadataRetryDelayMs(djMetadataWriteAttempts) || 400;
          window.setTimeout(() => queueDjMetadataWrite(pending), retryDelay);
        }
      });
  }, 400);
}

function refreshNowPlayingMetadataLabels() {
  const entry = activeEntry();
  if (!entry || entry.kind === 'playlist') return;
  if (!cleanMetadataText(entry.title)) {
    elements.title.textContent = metadataDisplayTitle(entry, metadataExhaustedFor(entry));
  }
  if (!cleanMetadataText(entry.artist)) {
    elements.trackArtist.textContent = metadataDisplayArtist(entry, metadataExhaustedFor(entry));
  }
}

function enrichQueueVideo(entry) {
  enqueueMetadataEnrichment(entry);
}

async function hydratePlaylistVideoMetadata(playlistId) {
  const playlist = ownedPlaylists.find((item) => item.playlistId === playlistId);
  const candidates = playlist?.items.filter((item) => item.kind === 'video' && (!item.title || !item.artist || !item.thumbnail)) || [];
  if (!candidates.length) return;
  elements.playlistManagerStatus.textContent = 'Buscando títulos e capas das faixas…';
  const pending = [...candidates];
  const updates = [];
  const workers = Array.from({ length: Math.min(4, pending.length) }, async () => {
    while (pending.length) {
      const item = pending.shift();
      const metadata = await fetchYouTubeMetadata(item.source);
      if (!metadata) continue;
      if (!item.title && metadata.title) item.title = metadata.title;
      if (!item.artist && metadata.artist) item.artist = metadata.artist;
      if (!item.thumbnail || item.thumbnail.includes('/hqdefault.jpg')) item.thumbnail = metadata.thumbnail || item.thumbnail;
      updates.push({ trackId: item.trackId, title: item.title, artist: item.artist, thumbnail: item.thumbnail });
      if (selectedRitmixelPlaylistId === playlistId && !elements.playlistModal.hidden) renderPlaylistManager();
    }
  });
  await Promise.all(workers);
  if (updates.length && profile && signedInUser) {
    try { await updateRitmixelPlaylistItemsMetadata(playlistId, updates); }
    catch { /* Metadados ainda aparecem na sessão; falha de rede não bloqueia a playlist. */ }
  }
  if (selectedRitmixelPlaylistId === playlistId && !elements.playlistModal.hidden) {
    elements.playlistManagerStatus.textContent = updates.length ? 'Títulos e capas atualizados.' : 'Alguns vídeos não forneceram metadados.';
  }
}

function renderFavoriteButton() {
  if (!elements.favoriteCurrentButton) return;
  const entry = activeEntry();
  const key = entry ? youtubeItemKey(entry.source) : '';
  const isFavorited = Boolean(key && favoriteItemsLoaded && favoriteItemKeys.has(key));
  elements.favoriteCurrentButton.disabled = !signedInUser || !profile || !entry;
  elements.favoriteCurrentButton.classList.toggle('is-favorited', isFavorited);
  elements.favoriteCurrentButton.textContent = isFavorited ? '♥ Favoritado' : '♡ Favoritar';
  elements.favoriteCurrentButton.title = !signedInUser ? 'Entre com Google para usar Favoritos' : !entry ? 'Nenhuma faixa ativa' : isFavorited ? 'Este link já está nos seus Favoritos' : 'Adicionar aos Favoritos';
  elements.favoriteCurrentButton.setAttribute('aria-pressed', String(isFavorited));
}

function youtubeItemKey(value) {
  const parsed = parseYouTubeLink(value || '');
  if (!parsed) return '';
  return parsed.kind === 'playlist' ? `playlist:${parsed.playlistId}` : `video:${parsed.videoId}`;
}

function syncFavoriteKeys(playlists) {
  const favorites = playlists.find((playlist) => playlist.playlistId === 'favorites');
  favoriteItemKeys = new Set((favorites?.items || []).map((item) => youtubeItemKey(item.source)).filter(Boolean));
  favoriteItemsLoaded = true;
  renderQueue();
}

function cassetteYearLabel(year) {
  return String(year).replace('-', '–');
}

// Capas existem até 2030; ano além disso cai nesta arte em vez de imagem quebrada.
const CASSETTE_ARTWORK_FALLBACK = './assets/cassettes/2030.png';

function cassetteArtworkPath(year) {
  return `./assets/cassettes/${encodeURIComponent(year)}.png`;
}

function cassetteComingYearOption(year) {
  return `<button class="cassette-year-option cassette-year-coming" type="button" disabled aria-label="Fitas de ${escapeHtml(year)} a caminho"><span class="cassette-coming-icon" aria-hidden="true">↻</span><span><strong>${escapeHtml(year)}</strong><small>Em breve</small></span></button>`;
}

function renderCassetteModal() {
  if (!elements.cassettesYearPicker) return;
  const listener = isDjListener();
  if (cassetteCatalogLoading) {
    elements.cassettesStatus.textContent = 'Carregando as músicas das fitas…';
    elements.cassettesTrackList.innerHTML = '';
    elements.cassettesPlayYear.disabled = true;
    elements.cassettesComingNotice.hidden = true;
    return;
  }
  if (cassetteCatalogError) {
    elements.cassettesStatus.textContent = cassetteCatalogError;
    elements.cassettesYearPicker.innerHTML = '';
    elements.cassettesTrackList.innerHTML = '';
    elements.cassettesPlayYear.disabled = true;
    elements.cassettesComingNotice.hidden = true;
    return;
  }

  const years = getCassetteYears(cassetteCatalog);
  const comingYear = getCassetteComingYear();
  const showComingYear = Boolean(comingYear && !years.includes(comingYear));
  const comingYearOption = showComingYear ? cassetteComingYearOption(comingYear) : '';
  elements.cassettesComingNotice.hidden = !showComingYear;
  if (showComingYear) {
    elements.cassettesComingNotice.textContent = `↻ Fitas de ${comingYear} a caminho! Estamos rebobinando novidades pra você.`;
  }
  if (!years.length) {
    elements.cassettesStatus.textContent = 'Ainda não há músicas disponíveis nas fitas cassetes.';
    elements.cassettesYearPicker.innerHTML = comingYearOption;
    elements.cassettesTrackList.innerHTML = '';
    elements.cassettesPlayYear.disabled = true;
    return;
  }
  if (!years.includes(selectedCassetteYear)) {
    selectedCassetteYear = years.includes(getCassetteCurrentYear()) ? getCassetteCurrentYear() : years[0];
  }

  elements.cassettesYearPicker.innerHTML = comingYearOption + years.map((year) => {
    const count = (cassetteCatalog[year] || []).filter((track) => parseYouTubeLink(track?.youtube_link || '')?.kind === 'video').length;
    return `<button class="cassette-year-option${year === selectedCassetteYear ? ' is-selected' : ''}" type="button" data-cassette-year="${escapeHtml(year)}" aria-pressed="${year === selectedCassetteYear}"><img src="${escapeHtml(cassetteArtworkPath(year))}" data-fallback="${CASSETTE_ARTWORK_FALLBACK}" alt="" loading="lazy" /><span><strong>${escapeHtml(cassetteYearLabel(year))}</strong><small>${count} ${count === 1 ? 'faixa' : 'faixas'}</small></span></button>`;
  }).join('');

  const tracks = cassetteCatalog[selectedCassetteYear] || [];
  const playableTracks = tracks.filter((track) => parseYouTubeLink(track?.youtube_link || '')?.kind === 'video');
  const yearLabel = cassetteYearLabel(selectedCassetteYear);
  elements.cassettesCover.src = cassetteArtworkPath(selectedCassetteYear);
  elements.cassettesCover.alt = `Capa das fitas de ${yearLabel}`;
  elements.cassettesYearTitle.textContent = `Fitas de ${yearLabel}`;
  elements.cassettesYearSummary.textContent = `${playableTracks.length} ${playableTracks.length === 1 ? 'música disponível' : 'músicas disponíveis'}`;
  const isEmptyCurrentYear = playableTracks.length === 0 && selectedCassetteYear === getCassetteCurrentYear();
  elements.cassettesStatus.textContent = isEmptyCurrentYear
    ? `As fitas de ${yearLabel} ainda estão rebobinando.`
    : `${playableTracks.length} ${playableTracks.length === 1 ? 'faixa encontrada' : 'faixas encontradas'} · Favoritos exige login Google.`;
  elements.cassettesPlayYear.dataset.cassettePlayYear = selectedCassetteYear;
  const visitorLimitReached = !signedInUser && queue.length >= VISITOR_QUEUE_LIMIT;
  elements.cassettesPlayYear.disabled = playableTracks.length === 0 || listener;
  elements.cassettesPlayYear.title = playableTracks.length === 0 ? `As fitas de ${yearLabel} ainda estão rebobinando.` : listener ? 'Somente o DJ pode controlar a fila da sala.' : (!signedInUser && playableTracks.length > VISITOR_QUEUE_LIMIT ? `Visitantes podem manter até ${VISITOR_QUEUE_LIMIT} itens na fila. Entre com Google para tocar a fita inteira.` : 'Tocar esta fita');
  elements.cassettesTrackList.innerHTML = tracks.map((track, index) => {
    const parsed = parseYouTubeLink(track?.youtube_link || '');
    if (parsed?.kind !== 'video') return '';
    const itemKey = youtubeItemKey(track.youtube_link);
    const isFavorited = favoriteItemsLoaded && favoriteItemKeys.has(itemKey);
    const isPending = pendingCassetteFavoriteKeys.has(itemKey);
    const isQueued = queue.some((entry) => youtubeItemKey(entry.source) === itemKey);
    const artists = Array.isArray(track.artistas) ? track.artistas.map((artist) => String(artist).trim()).filter(Boolean).join(', ') : '';
    const title = track.titulo || 'Faixa sem título';
    const thumbnail = `https://i.ytimg.com/vi/${encodeURIComponent(parsed.videoId)}/hqdefault.jpg`;
    const disabled = isFavorited || isPending || !signedInUser || !profile || !favoriteItemsLoaded || listener;
    const buttonLabel = isFavorited ? '♥ Favoritada' : isPending ? 'Salvando…' : '♡ Favoritar';
    const buttonTitle = isFavorited
      ? 'Esta faixa já está nos seus Favoritos'
      : !signedInUser || !profile
        ? 'Entre com Google para usar Favoritos'
          : listener
            ? 'Somente o DJ pode alterar a fila da sala'
          : !favoriteItemsLoaded
            ? 'Carregando seus Favoritos…'
            : 'Adicionar aos Favoritos';
    const queueDisabled = isQueued || listener || visitorLimitReached;
    const queueLabel = isQueued ? '✓ Já na fila' : listener ? 'DJ controla' : visitorLimitReached ? 'Limite atingido' : '＋ Adicionar à fila';
    const queueTitle = listener ? 'Somente o DJ pode alterar a fila da sala' : isQueued ? 'Esta música já está na fila' : visitorLimitReached ? `Visitantes podem manter até ${VISITOR_QUEUE_LIMIT} itens na fila. Entre com Google para adicionar mais.` : 'Adicionar esta música à fila';
    return `<article class="cassette-track"><img class="cassette-track-art" src="${escapeHtml(thumbnail)}" data-fallback="${escapeHtml(cassetteArtworkPath(selectedCassetteYear))}" alt="" loading="lazy" /><div class="cassette-track-copy"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(artists || 'Artistas não informados')}</small></div><div class="cassette-track-actions"><button class="cassette-favorite-button${isFavorited ? ' is-favorited' : ''}" type="button" data-cassette-favorite="${index}" aria-pressed="${isFavorited}" title="${escapeHtml(buttonTitle)}" ${disabled ? 'disabled' : ''}>${buttonLabel}</button><button class="cassette-queue-button" type="button" data-cassette-queue="${index}" ${queueDisabled ? 'disabled' : ''} title="${escapeHtml(queueTitle)}">${queueLabel}</button></div></article>`;
  }).join('') || (isEmptyCurrentYear
    ? `<p class="cassette-empty">↻ As fitas de ${escapeHtml(yearLabel)} ainda estão rebobinando. As músicas deste ano chegam em breve.</p>`
    : '<p class="cassette-empty">Não há músicas reproduzíveis neste grupo.</p>');
}

async function favoriteCassetteTrack(track) {
  if (isDjListener()) {
    showToast('Somente o DJ pode alterar a fila da Sala DJ.', true);
    return;
  }
  if (!signedInUser || !profile) {
    showToast('Entre com Google para adicionar músicas aos Favoritos.', true);
    return;
  }
  if (!favoriteItemsLoaded) {
    showToast('Aguarde o carregamento dos seus Favoritos.', true);
    return;
  }
  const itemKey = youtubeItemKey(track?.youtube_link);
  if (!itemKey || favoriteItemKeys.has(itemKey) || pendingCassetteFavoriteKeys.has(itemKey)) return;
  const parsed = parseYouTubeLink(track.youtube_link);
  pendingCassetteFavoriteKeys.add(itemKey);
  renderCassetteModal();
  try {
    const artists = Array.isArray(track.artistas) ? track.artistas.join(', ') : '';
    const metadata = {
      title: track.titulo || '',
      artist: artists,
      thumbnail: parsed?.videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(parsed.videoId)}/hqdefault.jpg` : '',
    };
    await addRitmixelPlaylistItem('favorites', track.youtube_link, metadata);
    favoriteItemKeys.add(itemKey);
    favoriteItemsLoaded = true;
    showToast('Música adicionada aos Favoritos.');
  } catch (error) {
    showToast(error.message || 'Não foi possível adicionar esta música aos Favoritos.', true);
  } finally {
    pendingCassetteFavoriteKeys.delete(itemKey);
    renderQueue();
  }
}

async function addCassetteTrackToQueue(track) {
  if (isDjListener()) {
    showToast('Somente o DJ pode adicionar músicas à fila da Sala DJ.', true);
    return;
  }
  const parsed = parseYouTubeLink(track?.youtube_link || '');
  if (!parsed || parsed.kind !== 'video') {
    showToast('Esta música não tem um link reproduzível.', true);
    return;
  }
  const cassetteItemKey = youtubeItemKey(track.youtube_link);
  if (pendingCassetteQueueKeys.has(cassetteItemKey) || !canAddDuplicateLink(queue, { kind: 'video', videoId: parsed.videoId })) {
    showToast('Esta música já está na fila.', true);
    renderCassetteModal();
    return;
  }

  const currentUser = getCurrentUser();
  if (signedInUser?.uid !== currentUser?.uid) profile = null;
  signedInUser = currentUser;
  renderAuth();
  enforceVisitorQueueLimit();
  if (!canAddQueueEntry(Boolean(currentUser), queue.length)) {
    elements.queueLoginNotice.hidden = false;
    const message = `Visitantes podem manter até ${VISITOR_QUEUE_LIMIT} itens na fila. Entre com Google para adicionar mais.`;
    elements.cassettesStatus.textContent = message;
    announce(message);
    showToast(message, true);
    renderCassetteModal();
    return;
  }

  const [entry] = buildCassetteQueue([track]);
  if (!entry) return;
  pendingCassetteQueueKeys.add(cassetteItemKey);
  startDjQueueLoading();
  await pauseDjBeforeQueueMutation();
  queue.push(entry);
  elements.queueLoginNotice.hidden = true;
  persistQueue();
  renderQueue();
  announce(`${entry.title || 'Música'} adicionada à fila. A fila agora tem ${queue.length} itens.`);
  showToast(`“${entry.title || 'Música'}” adicionada à fila.`);
  pendingCassetteQueueKeys.delete(cassetteItemKey);
  void syncDjQueueIfHost();
  if (!currentQueueId) void playQueueEntry(entry.queueId);
}

async function playCassetteYear(year) {
  if (isDjListener()) {
    showToast('Somente o DJ pode controlar a fila da Sala DJ.', true);
    return;
  }
  const entries = buildCassetteQueue(cassetteCatalog[year] || []);
  if (!entries.length) {
    showToast('Este grupo não tem faixas reproduzíveis.', true);
    return;
  }
  const currentUser = getCurrentUser();
  if (signedInUser?.uid !== currentUser?.uid) profile = null;
  signedInUser = currentUser;
  renderAuth();
  enforceVisitorQueueLimit();
  if (!currentUser && entries.length > VISITOR_QUEUE_LIMIT) {
    const message = `Visitantes podem manter até ${VISITOR_QUEUE_LIMIT} itens na fila, e esta fita tem ${entries.length} faixas. Entre com Google para tocar a fita inteira.`;
    elements.cassettesStatus.textContent = message;
    announce(message);
    showToast(message, true);
    return;
  }
  startDjQueueLoading();
  await pauseDjBeforeQueueMutation();
  queue = entries;
  currentQueueId = entries[0].queueId;
  persistQueue();
  renderQueue();
  void syncDjQueueIfHost();
  closeCassettesModal();
  await playQueueEntry(currentQueueId);
  showToast(`Reproduzindo as ${entries.length} músicas de ${cassetteYearLabel(year)}.`);
}

async function openCassettesModal() {
  elements.cassettesModal.hidden = false;
  elements.cassettesOpenButton.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.cassettesModalClose.focus();
  await cassetteCatalogPromise;
  renderCassetteModal();
}

function closeCassettesModal() {
  elements.cassettesModal.hidden = true;
  elements.cassettesOpenButton.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  elements.cassettesOpenButton.focus();
}

function selectedPlaylist() {
  return ownedPlaylists.find((playlist) => playlist.playlistId === selectedRitmixelPlaylistId) || null;
}

function renderPlaylistManager() {
  if (ownedPlaylistsError) {
    elements.playlistManagerStatus.textContent = ownedPlaylistsError;
    return;
  }
  if (!ownedPlaylistsLoaded) {
    elements.playlistManagerStatus.textContent = 'Carregando suas playlists…';
    return;
  }
  elements.playlistManagerSelect.innerHTML = ownedPlaylists.map((playlist) => {
    const label = playlist.playlistId === 'favorites'
      ? `♥ ${playlist.title} · ${playlist.items.length}/${FAVORITE_PLAYLIST_ITEM_LIMIT}`
      : `${playlist.title} · ${playlist.items.length}/${CUSTOM_PLAYLIST_ITEM_LIMIT}`;
    return `<option value="${escapeHtml(playlist.playlistId)}">${escapeHtml(label)}</option>`;
  }).join('');
  if (!ownedPlaylists.some((playlist) => playlist.playlistId === selectedRitmixelPlaylistId)) selectedRitmixelPlaylistId = ownedPlaylists[0]?.playlistId || 'favorites';
  elements.playlistManagerSelect.value = selectedRitmixelPlaylistId;
  const playlist = selectedPlaylist();
  const isFavorites = playlist?.playlistId === 'favorites';
  const customPlaylistCount = ownedPlaylists.filter((item) => item.playlistId !== 'favorites').length;
  const reachedPlaylistLimit = customPlaylistCount >= MAX_CUSTOM_PLAYLISTS;
  elements.playlistNewTitle.disabled = reachedPlaylistLimit;
  elements.playlistNewVisibility.disabled = reachedPlaylistLimit;
  elements.playlistCreateForm.querySelector('button[type="submit"]').disabled = reachedPlaylistLimit;
  elements.playlistEditTitle.value = playlist?.title || '';
  elements.playlistEditTitle.disabled = !playlist || isFavorites;
  syncClearButton(elements.playlistEditTitle);
  elements.playlistEditVisibility.value = playlist?.visibility || 'private';
  elements.playlistEditVisibility.disabled = !playlist;
  elements.playlistDeleteButton.hidden = !playlist || isFavorites;
  elements.playlistPlayButton.disabled = isDjListener() || !playlist?.items.length;
  elements.playlistPlayButton.title = isDjListener()
    ? 'Somente o DJ pode reproduzir playlists na sala compartilhada'
    : 'Reproduzir playlist';
  elements.playlistAddItemForm.hidden = !playlist;
  elements.playlistItemHint.textContent = isFavorites
    ? `Favoritos aceita vídeos e playlists do YouTube (até ${FAVORITE_PLAYLIST_ITEM_LIMIT} links).`
    : `Cada playlist aceita até ${CUSTOM_PLAYLIST_ITEM_LIMIT} links de vídeo; playlists do YouTube não podem ser adicionadas.`;
  elements.playlistItemLink.placeholder = isFavorites ? 'Link de vídeo ou playlist do YouTube' : 'Link de vídeo do YouTube';
  elements.playlistItemList.innerHTML = playlist?.items.map((item, index) => {
    const title = metadataDisplayTitle(item, metadataExhaustedFor(item));
    const subtitle = item.artist || (item.kind === 'playlist' ? 'Playlist externa' : 'Canal do YouTube');
    const cover = item.thumbnail
      ? `<img src="${escapeHtml(item.thumbnail)}" alt="" loading="lazy" />`
      : '<span aria-hidden="true">♫</span>';
    return `<li class="ritmixel-playlist-track"><span class="ritmixel-playlist-position">${index + 1}</span><span class="ritmixel-playlist-thumb">${cover}</span><span class="ritmixel-playlist-copy"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(subtitle)}</small></span><button type="button" data-remove-playlist-track="${escapeHtml(item.trackId)}" aria-label="Remover ${escapeHtml(title)} da playlist">×</button></li>`;
  }).join('') || '<li class="playlist-empty">Esta playlist ainda não tem faixas.</li>';
  elements.playlistManagerStatus.textContent = reachedPlaylistLimit
    ? `Você atingiu o limite de ${MAX_CUSTOM_PLAYLISTS} playlists criadas. Apague uma para criar outra.`
    : '';
}

function renderSavedPlaylists() {
  if (savedPlaylistsError) {
    elements.savedPlaylistsList.innerHTML = `<p class="playlist-empty">${escapeHtml(savedPlaylistsError)}</p>`;
    return;
  }
  if (!savedPlaylistsLoaded) {
    elements.savedPlaylistsList.innerHTML = '<p class="playlist-empty">Carregando playlists salvas…</p>';
    return;
  }
  const listener = isDjListener();
  elements.savedPlaylistsList.innerHTML = savedPlaylists.map((playlist) => `<article class="saved-playlist-card"><div><strong>${escapeHtml(playlist.title)}</strong><small>Playlist pública · ${playlist.items.length} itens</small></div><button type="button" data-play-saved-owner="${escapeHtml(playlist.ownerId)}" data-play-saved-id="${escapeHtml(playlist.playlistId)}"${listener ? ' disabled title="Somente o DJ pode reproduzir playlists na sala compartilhada"' : ''}>Reproduzir</button><button type="button" data-remove-saved="${escapeHtml(playlist.saveId)}" aria-label="Remover playlist salva">×</button></article>`).join('') || '<p class="playlist-empty">Você ainda não salvou playlists públicas.</p>';
}

async function openPlaylistManager() {
  if (!profile || !signedInUser) { showToast('Entre com Google para gerenciar suas playlists.', true); return; }
  elements.playlistModal.hidden = false;
  elements.playlistsNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.playlistSection.scrollTop = 0;
  elements.playlistModalClose.focus();
  renderPlaylistManager();
  renderSavedPlaylists();
  if (ownedPlaylistsLoaded && selectedPlaylist()) void hydratePlaylistVideoMetadata(selectedRitmixelPlaylistId);
}

function closePlaylistManager() {
  if (elements.playlistModal.hidden) return;
  elements.playlistModal.hidden = true;
  elements.playlistsNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.playlistsNav);
}

function reloadPlaylists() {
  if (ownedPlaylistsLoaded) renderPlaylistManager();
  if (savedPlaylistsLoaded) renderSavedPlaylists();
}

async function playRitmixelPlaylist(playlist) {
  if (isDjListener()) {
    showToast('Somente o DJ pode iniciar playlists na sala compartilhada. Saia da sala para reproduzir uma playlist.', true);
    return;
  }
  if (!playlist?.items?.length) { showToast('Essa playlist não tem faixas para reproduzir.', true); return; }
  const entries = playlist.items.map((item) => ({ ...item, queueId: crypto.randomUUID(), source: item.source, title: item.title || '' }));
  const currentUser = getCurrentUser();
  if (signedInUser?.uid !== currentUser?.uid) profile = null;
  signedInUser = currentUser;
  renderAuth();
  enforceVisitorQueueLimit();
  if (!currentUser && entries.length > VISITOR_QUEUE_LIMIT) {
    showToast(`Visitantes podem manter até ${VISITOR_QUEUE_LIMIT} itens na fila, e esta playlist tem ${entries.length} faixas. Entre com Google para reproduzi-la inteira.`, true);
    return;
  }
  startDjQueueLoading();
  await pauseDjBeforeQueueMutation();
  queue = entries;
  currentQueueId = entries[0].queueId;
  persistQueue();
  renderQueue();
  void syncDjQueueIfHost();
  closePlaylistManager();
  if (!elements.profileModal.hidden) closeProfileModal();
  await playQueueEntry(currentQueueId);
  showToast(`Reproduzindo “${playlist.title}”.`);
}

function updatePlaylistProgress() {
  const player = getPlayer();
  const playlist = player?.getPlaylist?.() || [];
  const index = player?.getPlaylistIndex?.() ?? -1;
  const validCount = Array.isArray(playlist) ? playlist.length : 0;
  elements.playlistProgress.hidden = validCount < 1 || index < 0;
  elements.playlistProgress.textContent = elements.playlistProgress.hidden ? '' : `Faixa ${index + 1} de ${validCount}`;
}

function setPlayerStatus(label, isPlaying = false) {
  elements.status.textContent = label;
  elements.status.parentElement.classList.toggle('is-playing', isPlaying);
  $('.track-wave')?.classList.toggle('is-playing', isPlaying);
}

function setIdleArtworkVisible(visible) {
  idleArtworkVisible = visible;
}

// Máquina de estados única do player: status, ícone, aria-label, seek e
// visualizador derivam sempre de playbackState, nunca de decisões soltas.
const PLAYBACK_UI = {
  idle: { status: 'PRONTO PARA SINTONIZAR', icon: '▶', label: 'Reproduzir', visualizer: 'VISUALIZADOR AGUARDANDO FAIXA', seek: false },
  loading: { status: 'CARREGANDO FAIXA', icon: 'Ⅱ', label: 'Pausar', visualizer: 'VISUALIZADOR CARREGANDO', seek: false },
  buffering: { status: 'CARREGANDO FAIXA', icon: 'Ⅱ', label: 'Pausar', visualizer: 'VISUALIZADOR CARREGANDO', seek: false },
  ad: { status: 'ANÚNCIO DO YOUTUBE', icon: '▶', label: 'Reproduzir', visualizer: 'VISUALIZADOR EM ANÚNCIO', seek: false },
  playing: { status: 'TOCANDO AGORA', icon: 'Ⅱ', label: 'Pausar', visualizer: 'VISUALIZADOR ATIVO', seek: true },
  paused: { status: 'PAUSADO', icon: '▶', label: 'Reproduzir', visualizer: 'VISUALIZADOR PAUSADO', seek: true },
  cued: { status: 'FAIXA PRONTA', icon: '▶', label: 'Reproduzir', visualizer: 'VISUALIZADOR PRONTO', seek: true },
  ended: { status: 'FIM DA SEQUÊNCIA', icon: '▶', label: 'Reproduzir', visualizer: 'VISUALIZADOR AGUARDANDO FAIXA', seek: false },
  error: { status: 'NÃO FOI POSSÍVEL REPRODUZIR', icon: '▶', label: 'Reproduzir', visualizer: 'VISUALIZADOR INDISPONÍVEL', seek: false },
};

function setPlaybackState(nextState) {
  const ui = PLAYBACK_UI[nextState] || PLAYBACK_UI.idle;
  playbackState = PLAYBACK_UI[nextState] ? nextState : 'idle';
  setPlayerStatus(ui.status, playbackState === 'playing');
  elements.playIcon.textContent = ui.icon;
  elements.playButton.setAttribute('aria-label', ui.label);
  elements.playButton.setAttribute('aria-pressed', String(playbackState === 'playing'));
  elements.seek.disabled = !ui.seek || !activeEntry();
  if (elements.visualizerIndicator) {
    const visualizerText = elements.visualizerIndicator.querySelector('#visualizer-indicator-text, .artist-indicator-text');
    if (visualizerText) visualizerText.textContent = ui.visualizer;
    else elements.visualizerIndicator.innerHTML = `<span></span> ${ui.visualizer}`;
    elements.visualizerIndicator.classList.toggle('is-active', playbackState === 'playing');
  }
  setIdleArtworkVisible(playbackState !== 'playing');
}

function resetTransportUi() {
  elements.seek.value = '0';
  elements.seek.style.background = '';
  elements.seek.removeAttribute('aria-valuetext');
  elements.currentTime.textContent = '0:00';
  elements.duration.textContent = '0:00';
  elements.playlistProgress.hidden = true;
  elements.playlistProgress.textContent = '';
}

function syncVolumeUi(value = Number(elements.volume.value)) {
  const volume = Math.min(100, Math.max(0, Math.round(Number(value) || 0)));
  elements.volume.value = String(volume);
  elements.volume.style.setProperty('--volume-fill', `${volume}%`);
  elements.volume.style.background = `linear-gradient(90deg, var(--theme) ${volume}%, #595376 ${volume}%)`;
  elements.volume.setAttribute('aria-valuetext', `${volume}%`);
  if (elements.volumeOutput) elements.volumeOutput.textContent = `${volume}%`;
  return volume;
}

function handleArtistImageError() {
  const fallback = elements.artistImage.dataset.fallbackSrc || './assets/padrao-poster.webp';
  if (!elements.artistImage.src.endsWith(fallback.replace('./', '/'))) {
    elements.artistImage.classList.add('is-artwork-fallback');
    elements.artistImage.src = fallback;
    return;
  }
  // Último recurso: esconde o <img> quebrado para o texto alternativo não
  // ficar sobreposto no card; o fundo em gradiente e o selo permanecem.
  elements.artistImage.classList.add('is-artwork-unavailable');
}
elements.artistImage?.addEventListener('error', handleArtistImageError);

function setArtistVisual(searchableValues, detectedArtist = '', animate = false) {
  const artwork = resolveTrackArtwork(musicArtCatalog, searchableValues, detectedArtist);
  const applyArtwork = () => {
    elements.artistImage.dataset.fallbackSrc = artwork.fallbackImage || './assets/padrao-poster.webp';
    elements.artistImage.classList.remove('is-artwork-fallback', 'is-artwork-unavailable');
    if (elements.artistImage.getAttribute('src') !== artwork.image) elements.artistImage.src = artwork.image;
    elements.artistImage.alt = artwork.alt;
    // Se o erro aconteceu antes de o módulo carregar, o evento já passou.
    if (elements.artistImage.complete && elements.artistImage.naturalWidth === 0) handleArtistImageError();
    elements.artistName.textContent = artwork.name;
    elements.artistDescription.textContent = artwork.description;
    elements.gifLabel.textContent = artwork.label;
  };
  const frame = $('#artist-frame');
  window.clearTimeout(artistVisualTimer);
  if (!animate || !frame) {
    frame?.classList.remove('is-changing');
    applyArtwork();
    return;
  }
  frame.classList.remove('is-changing');
  void frame.offsetWidth;
  frame.classList.add('is-changing');
  artistVisualTimer = window.setTimeout(() => {
    applyArtwork();
    frame.classList.remove('is-changing');
  }, 600);
}

function sampleThumbnailPalette(image) {
  const defaults = ['219, 0, 201', '120, 0, 178'];
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 10;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return defaults;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const regions = Array.from({ length: 2 }, () => ({ red: 0, green: 0, blue: 0, weight: 0 }));
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const index = (y * canvas.width + x) * 4;
        if (pixels[index + 3] < 80) continue;
        const red = pixels[index];
        const green = pixels[index + 1];
        const blue = pixels[index + 2];
        const highest = Math.max(red, green, blue);
        const lowest = Math.min(red, green, blue);
        const saturation = highest ? (highest - lowest) / highest : 0;
        const weight = 0.35 + saturation;
        const region = regions[x < canvas.width / 2 ? 0 : 1];
        region.red += red * weight;
        region.green += green * weight;
        region.blue += blue * weight;
        region.weight += weight;
      }
    }
    return regions.map((region, index) => region.weight
      ? [region.red, region.green, region.blue].map((value) => Math.round(value / region.weight)).join(', ')
      : defaults[index]);
  } catch {
    return defaults;
  }
}

function setPlayerBackdrop(videoId = '') {
  const layers = elements.playerBackdropLayers;
  if (!layers.length) return;
  const safeVideoId = typeof videoId === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(videoId) ? videoId : '';
  if (safeVideoId === playerBackdropVideoId) return;
  playerBackdropVideoId = safeVideoId;
  const requestId = ++playerBackdropRequest;
  if (!safeVideoId) {
    layers.forEach((layer) => {
      layer.classList.remove('is-visible');
      layer.style.backgroundImage = '';
    });
    return;
  }

  const thumbnailUrl = `https://i.ytimg.com/vi/${safeVideoId}/hqdefault.jpg`;
  const currentLayer = layers.find((layer) => layer.classList.contains('is-visible'));
  const nextLayer = layers.find((layer) => layer !== currentLayer) || layers[0];
  const thumbnail = new Image();
  thumbnail.crossOrigin = 'anonymous';
  thumbnail.onload = () => {
    if (requestId !== playerBackdropRequest) return;
    const [firstColor, secondColor] = sampleThumbnailPalette(thumbnail);
    nextLayer.style.backgroundImage = `radial-gradient(ellipse at 17% 18%, rgba(${firstColor}, .48), transparent 54%), radial-gradient(ellipse at 83% 62%, rgba(${secondColor}, .38), transparent 48%)`;
    window.requestAnimationFrame(() => {
      if (requestId !== playerBackdropRequest) return;
      nextLayer.classList.add('is-visible');
      currentLayer?.classList.remove('is-visible');
    });
  };
  thumbnail.onerror = () => {
    if (requestId !== playerBackdropRequest) return;
    nextLayer.style.backgroundImage = 'radial-gradient(ellipse at 17% 18%, rgba(219, 0, 201, .42), transparent 54%), radial-gradient(ellipse at 83% 62%, rgba(120, 0, 178, .32), transparent 48%)';
    nextLayer.classList.add('is-visible');
    currentLayer?.classList.remove('is-visible');
  };
  thumbnail.src = thumbnailUrl;
}

function publishCurrentListening(entry, videoData = {}, isPlaying = true) {
  if (entry) {
    publishDjPresence(buildDjListeningPresence(djRoom, entry, {
      title: videoData.title || entry.title || 'Faixa do YouTube',
      artist: videoData.author || entry.artist || '',
      isPlaying,
      localIndex: localDjEntryIndex(entry),
      videoId: videoData.video_id || entry.videoId || '',
    }));
    if (djRoom) renderDjReactions();
  }
  if (!isPlaying) {
    clearCurrentListening();
    return;
  }
  if (!signedInUser || !profile || !entry) return;
  if (isInvisibleMode(profile)) {
    currentListeningPublishedKey = 'idle';
    window.clearTimeout(currentListeningPublishTimer);
    return;
  }
  const title = videoData.title || entry.title || 'Faixa do YouTube';
  const artist = videoData.author || entry.artist || '';
  const videoId = videoData.video_id || entry.videoId || '';
  const source = entry.source || '';
  const key = isPlaying ? `${source}|${videoId}|${title}|${artist}` : 'idle';
  if (key === currentListeningPublishedKey) return;
  currentListeningPublishedKey = key;
  window.clearTimeout(currentListeningPublishTimer);
  currentListeningPublishTimer = window.setTimeout(() => {
    enqueueCurrentListeningUpdate({ kind: entry.kind, source, title, artist, videoId, thumbnail: entry.thumbnail || (videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg` : '') });
  }, 80);
}

function enqueueCurrentListeningUpdate(value) {
  currentListeningWriteChain = currentListeningWriteChain
    .catch(() => {})
    .then(() => updateCurrentListening(value))
    .catch((error) => console.warn('Não foi possível atualizar o agora ouvindo.', error));
}

function clearCurrentListening(force = false) {
  // A rádio publica de outra página: o player de música nunca apaga um
  // "ouvindo agora" de rádio (quem limpa é a própria página de rádio).
  if (isRadioListening(profile?.currentListening)) return;
  if (!signedInUser || !profile || (!force && currentListeningPublishedKey === 'idle')) return;
  currentListeningPublishedKey = 'idle';
  window.clearTimeout(currentListeningPublishTimer);
  currentListeningPublishTimer = window.setTimeout(() => {
    enqueueCurrentListeningUpdate(null);
  }, 80);
}

function updateNowPlaying(entry, videoData = {}) {
  if (!entry) return;
  // Fonte única de título: o que já está na fila (pt-BR via metadados) manda;
  // o player só preenche campos vazios e nunca sobrescreve título de playlist.
  let queueChanged = false;
  if (!cleanMetadataText(entry.title) && cleanMetadataText(videoData.title)) { entry.title = cleanMetadataText(videoData.title, 300); queueChanged = true; }
  if (!cleanMetadataText(entry.artist) && cleanMetadataText(videoData.author)) { entry.artist = cleanMetadataText(videoData.author, 200); queueChanged = true; }
  if (videoData.video_id) {
    const thumbnail = `https://i.ytimg.com/vi/${encodeURIComponent(videoData.video_id)}/hqdefault.jpg`;
    if (entry.thumbnail !== thumbnail) { entry.thumbnail = thumbnail; queueChanged = true; }
  }
  if (entry.kind === 'video' && !entry.durationSeconds) {
    try {
      const duration = Number(getPlayer()?.getDuration?.());
      if (Number.isFinite(duration) && duration > 0) { entry.durationSeconds = Math.round(duration); queueChanged = true; }
    } catch { /* duração é opcional */ }
  }
  if (queueChanged) {
    persistQueue();
    void syncDjQueueIfHost();
    // Fonte reserva: o que o player sabe da faixa tocando completa os
    // itens do mesmo vídeo e, sendo host, propaga para a sala inteira.
    const playingVideoId = entryVideoId(entry);
    if (entry.kind === 'video' && playingVideoId && (cleanMetadataText(videoData.title) || cleanMetadataText(videoData.author))) {
      metadataExhaustedVideoIds.delete(playingVideoId);
      applyResolvedMetadata(playingVideoId, {
        title: cleanMetadataText(videoData.title, 300),
        artist: cleanMetadataText(videoData.author, 200),
        thumbnail: entry.thumbnail || '',
      });
    }
  }
  const title = cleanMetadataText(entry.title) || cleanMetadataText(videoData.title)
    || metadataDisplayTitle(entry, metadataExhaustedFor(entry));
  const author = cleanMetadataText(entry.artist) || cleanMetadataText(videoData.author);
  setPlayerBackdrop(videoData.video_id || (entry.kind === 'video' ? entry.videoId : ''));
  elements.title.textContent = title;
  elements.trackArtist.textContent = author || metadataDisplayArtist(entry, metadataExhaustedFor(entry));
  const metadataValues = [
    ...Object.values(entry.metadata || {}).filter((value) => typeof value === 'string'),
    ...Object.values(videoData).filter((value) => typeof value === 'string'),
  ];
  const visualTrackKey = `${entry.queueId}:${videoData.video_id || entry.videoId || (entry.kind === 'playlist' ? title : '')}`;
  const animateVisual = lastArtistTrackKey !== visualTrackKey;
  lastArtistTrackKey = visualTrackKey;
  setArtistVisual([entry.source, entry.title, entry.artist, title, author, ...metadataValues], author, animateVisual);
  renderQueue();
  updatePlaylistProgress();
}

function showYoutubeApiAlert(message) {
  if (!elements.youtubeApiAlert) return;
  if (message && elements.youtubeApiAlertText) elements.youtubeApiAlertText.textContent = message;
  elements.youtubeApiAlert.hidden = false;
  if (elements.youtubeApiRetry) elements.youtubeApiRetry.disabled = false;
  announce(message || 'Não foi possível carregar o player do YouTube.');
}

function hideYoutubeApiAlert() {
  if (elements.youtubeApiAlert) elements.youtubeApiAlert.hidden = true;
}

async function ensurePlayer() {
  if (playerReady) return getPlayer();
  if (playerCreation) return playerCreation;
  hideYoutubeApiAlert();
  // Estado claro enquanto a API carrega/tenta de novo; fila e navegação
  // continuam utilizáveis porque nada aqui bloqueia a interface.
  if (activeEntry()) setPlaybackState('loading');

  playerCreation = createYouTubePlayer('youtube-player', {
    onReady(player) {
      playerReady = true;
      hideYoutubeApiAlert();
      elements.playButton.disabled = false;
      elements.previousButton.disabled = false;
      elements.nextButton.disabled = false;
      player.setVolume(syncVolumeUi());
      if (playbackState === 'idle' && activeEntry()) setPlaybackState('cued');
    },
    onStateChange(state, data, player) {
      const entry = queue.find((item) => item.queueId === playerQueueId) || null;
      if (!isPlayableQueueEntry(entry)) {
        if (state === YT_STATE.PLAYING || state === YT_STATE.CUED || state === YT_STATE.BUFFERING) player.stopVideo?.();
        clearCurrentListening(true);
        void stopListening();
        countedPlaybackKey = '';
        resetTransportUi();
        setPlaybackState('idle');
        return;
      }
      const videoMatchesQueue = entry.kind !== 'video' || !data.video_id || data.video_id === entry.videoId;
      if (!videoMatchesQueue) {
        // Anúncio ou vídeo intermediário: não mostrar tempo/título dele como
        // se fosse a faixa, e não congelar a UI no estado anterior.
        clearCurrentListening(true);
        void stopListening();
        countedPlaybackKey = '';
        setPlaybackState(state === YT_STATE.PLAYING || state === YT_STATE.BUFFERING ? 'ad' : 'loading');
        return;
      }
      if (state === YT_STATE.PLAYING) consecutivePlaybackErrors = 0;
      if (state === YT_STATE.PLAYING || state === YT_STATE.CUED || state === YT_STATE.BUFFERING) {
        updateNowPlaying(entry, data);
        publishCurrentListening(entry, data, state === YT_STATE.PLAYING);
      } else if (state === YT_STATE.PAUSED || state === YT_STATE.ENDED) {
        publishCurrentListening(entry, data, false);
      }
      const playing = state === YT_STATE.PLAYING;
      if (canCountListeningTime({ entry, isPlaying: playing, matchesQueue: videoMatchesQueue })) {
        startListening();
        if (entry?.kind === 'video' && videoMatchesQueue && data.video_id) {
          const playKey = `${entry.queueId}:${data.video_id}`;
          if (countedPlaybackKey !== playKey) {
            countedPlaybackKey = playKey;
            const playedYear = new Date().getFullYear();
            void recordVideoPlayback(playedYear, { videoId: data.video_id, title: entry.title || data.title, artist: entry.artist || data.author }).then(() => {
              if (signedInUser && profile) void refreshRetrospective(playedYear);
            }).catch((error) => console.warn('Não foi possível salvar a reprodução do vídeo.', error));
          }
        }
      }
      else {
        if (state === YT_STATE.ENDED || state === YT_STATE.CUED) countedPlaybackKey = '';
        if (state === YT_STATE.PAUSED || state === YT_STATE.ENDED || state === YT_STATE.CUED || state === YT_STATE.BUFFERING) void stopListening();
      }
      if (state === YT_STATE.PLAYING) setPlaybackState('playing');
      else if (state === YT_STATE.BUFFERING) setPlaybackState('buffering');
      else if (state === YT_STATE.PAUSED) { setPlaybackState('paused'); persistPlaybackState(true); }
      else if (state === YT_STATE.CUED) setPlaybackState('cued');
      else if (state === YT_STATE.ENDED) handleEnded(player);
      else if (state === YT_STATE.UNSTARTED) setPlaybackState(activeEntry() ? 'loading' : 'idle');
      else setPlaybackState(activeEntry() ? 'loading' : 'idle');
      if (state === YT_STATE.PLAYING) void syncDjPlaybackFromPlayer('playing');
      else if (state === YT_STATE.PAUSED) void syncDjPlaybackFromPlayer('paused');
    },
    onError(code) {
      void stopListening();
      const messages = {
        2: 'Esse link do YouTube parece inválido.',
        5: 'O vídeo não pôde ser reproduzido neste player.',
        100: 'Esse vídeo não está disponível ou é privado.',
        101: 'Este vídeo não permite reprodução incorporada. Tente outro link público.',
        150: 'Este vídeo não permite reprodução incorporada. Tente outro link público.',
        153: 'O YouTube não reconheceu as informações de origem deste player. Atualize a página e tente novamente.',
      };
      console.warn('Erro do player do YouTube:', code);
      setPlaybackState('error');
      setPlayerBackdrop('');
      const entry = activeEntry();
      const unavailable = typeof isUnavailableErrorCode === 'function'
        ? isUnavailableErrorCode(code)
        : [100, 101, 150].includes(Number(code));
      consecutivePlaybackErrors += 1;
      const next = queue[entryIndex() + 1] || null;
      if (unavailable && next && !isDjListener() && consecutivePlaybackErrors < queue.length) {
        showToast(`${messages[code] || 'Vídeo indisponível.'} Pulando para a próxima faixa…`, true);
        announce('Vídeo indisponível. Pulando para a próxima faixa da fila.');
        window.setTimeout(() => {
          if (activeEntry()?.queueId === entry?.queueId) void playQueueEntry(next.queueId);
        }, 900);
        return;
      }
      showToast(messages[code] || 'O YouTube não conseguiu reproduzir este conteúdo.', true);
    },
  });

  try {
    return await playerCreation;
  } catch (error) {
    playerCreation = undefined;
    playerReady = false;
    setPlaybackState('error');
    if (error?.code === 'youtube-api-load-failed') {
      // Aviso persistente com ação, em vez de toast que some: a fila fica
      // intacta e "Tentar de novo" dispara outra rodada sem recarregar.
      showYoutubeApiAlert(error.message);
    } else {
      showToast(error.message || 'Não foi possível conectar ao player do YouTube.', true);
    }
    throw error;
  }
}

async function playQueueEntry(queueId, options = {}) {
  const requestId = ++playRequestSequence;
  const entry = queue.find((item) => item.queueId === queueId);
  if (!entry) return false;
  if (!isPlayableQueueEntry(entry)) {
    showToast('Este item da fila não tem um link reproduzível.', true);
    return false;
  }
  currentQueueId = queueId;
  if (isDjHost() && djRoom?.queue?.some((item) => item.queueId === queueId)) {
    djRoom = {
      ...djRoom,
      currentIndex: djRoom.queue.findIndex((item) => item.queueId === queueId),
    };
    renderDjRoom();
  }
  const startSeconds = Math.max(0, Number(options.startSeconds ?? entry.startSeconds) || 0);
  resetTransportUi();
  if (startSeconds > 0) elements.currentTime.textContent = formatTime(startSeconds);
  setPlaybackState('loading');
  updateNowPlaying(entry, {});
  renderQueue();
  persistPlaybackState(true, startSeconds);
  try {
    const player = await ensurePlayer();
    if (requestId !== playRequestSequence) return false;
    if (playerReady && activeEntry()?.queueId === entry.queueId) {
      playerQueueId = entry.queueId;
      const started = playEntry(player, entry, { startSeconds });
      if (!started) {
        setPlaybackState('error');
        showToast('Não foi possível iniciar esta faixa. Tente novamente.', true);
        return false;
      }
      restoredPositionSeconds = 0;
      if (entry.startSeconds) { entry.startSeconds = 0; persistQueue(); }
      return true;
    }
    return false;
  } catch {
    // O erro já é mostrado por ensurePlayer; a fila permanece para nova tentativa.
    if (activeEntry()?.queueId === entry.queueId) setPlaybackState('error');
    return false;
  }
}

async function addLink(rawValue) {
  if (isDjListener()) {
    showToast('Somente o DJ pode alterar a fila compartilhada. Saia da sala para usar sua fila.', true);
    return;
  }
  const parsed = parseYouTubeLink(rawValue);
  if (!parsed) {
    showToast('Cole um link válido de vídeo, Short ou playlist do YouTube.', true);
    elements.linkInput.focus();
    return;
  }

  const pendingKey = youtubeItemKey(rawValue.trim());
  if (pendingKey && pendingQueueKeys.has(pendingKey)) {
    showToast('Esse link já está sendo adicionado…', true);
    return;
  }
  if (!canAddDuplicateLink(queue, parsed)) {
    const label = parsed.kind === 'playlist' ? 'Esta playlist' : 'Este vídeo';
    const message = `${label} já está na fila. Cada link pode ser adicionado somente uma vez.`;
    announce(message);
    showToast(message, true);
    return;
  }

  const currentUser = getCurrentUser();
  if (signedInUser?.uid !== currentUser?.uid) profile = null;
  signedInUser = currentUser;
  renderAuth();
  enforceVisitorQueueLimit();
  if (!canAddQueueEntry(Boolean(currentUser), queue.length)) {
    elements.queueLoginNotice.hidden = false;
    announce(`Como visitante, você pode manter até ${VISITOR_QUEUE_LIMIT} faixas ou playlists na fila. Entre com Google para adicionar mais.`);
    showToast(`Sua fila de visitante chegou a ${VISITOR_QUEUE_LIMIT} itens. Entre com Google para adicionar outra faixa ou playlist.`, true);
    elements.queueLoginAction.focus();
    return;
  }

  const entry = {
    queueId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    kind: parsed.kind,
    videoId: parsed.videoId,
    playlistId: parsed.playlistId,
    title: '',
    artist: '',
    source: rawValue.trim(),
    thumbnail: parsed.videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(parsed.videoId)}/hqdefault.jpg` : '',
    durationSeconds: 0,
    startSeconds: Math.max(0, Number(parsed.startSeconds) || 0),
    addedAt: Date.now(),
  };
  if (pendingKey) pendingQueueKeys.add(pendingKey);
  startDjQueueLoading();
  await pauseDjBeforeQueueMutation();
  if (pendingKey) pendingQueueKeys.delete(pendingKey);
  if (!canAddDuplicateLink(queue, parsed)) {
    showToast('Esse link já está na fila.', true);
    renderQueue();
    return;
  }
  queue.push(entry);
  elements.queueLoginNotice.hidden = true;
  persistQueue();
  renderQueue();
  void enrichQueueVideo(entry);
  announce(`${parsed.kind === 'playlist' ? 'Playlist' : 'Faixa'} adicionada. A fila agora tem ${queue.length} ${queue.length === 1 ? 'item' : 'itens'}.`);
  elements.linkInput.value = '';
  syncClearButton(elements.linkInput);
  showToast(parsed.kind === 'playlist' ? 'Playlist adicionada à fila.' : 'Faixa adicionada à fila.');
  void syncDjQueueIfHost();

  if (!currentQueueId) void playQueueEntry(entry.queueId);
}

function handleEnded(player) {
  const entry = queue.find((item) => item.queueId === playerQueueId) || activeEntry();
  if (entry?.kind === 'playlist') {
    const playlist = player.getPlaylist?.() || [];
    const playlistIndex = player.getPlaylistIndex?.() ?? -1;
    if (playlistIndex >= 0 && playlistIndex < playlist.length - 1) {
      player.nextVideo();
      return;
    }
  }
  const localIndex = entryIndex();
  const roomQueue = !isDjHost() && Array.isArray(djRoom?.queue) ? djRoom.queue : null;
  const roomIndex = roomQueue?.findIndex((item) => item.queueId === (playerQueueId || entry?.queueId)) ?? -1;
  const nextIndex = roomIndex >= 0 ? roomIndex + 1 : localIndex + 1;
  const next = queue[nextIndex] || roomQueue?.[nextIndex] || null;
  if (next) void playQueueEntry(next.queueId);
  else if (repeatQueueEnabled && queue.length) void playQueueEntry(queue[0].queueId);
  else {
    resetTransportUi();
    setPlaybackState('ended');
    persistPlaybackState(true, 0);
  }
}

function goNext() {
  const player = getPlayer();
  const entry = activeEntry();
  if (entry?.kind === 'playlist' && playerReady) {
    const list = player.getPlaylist?.() || [];
    const index = player.getPlaylistIndex?.() ?? -1;
    if (index >= 0 && index < list.length - 1) {
      player.nextVideo();
      return;
    }
  }
  const next = queue[entryIndex() + 1];
  if (next) void playQueueEntry(next.queueId);
  else showToast('Essa é a última faixa da fila.');
}

function goPrevious() {
  const player = getPlayer();
  const entry = activeEntry();
  if (entry?.kind === 'playlist' && playerReady) {
    const index = player.getPlaylistIndex?.() ?? -1;
    if (index > 0) {
      player.previousVideo();
      return;
    }
  }
  const previous = queue[entryIndex() - 1];
  if (previous) void playQueueEntry(previous.queueId);
  else if (playerReady) player.seekTo(0, true);
}

function removeEntry(queueId) {
  if (isDjListener()) {
    showToast('Somente o DJ pode remover músicas da fila compartilhada. Saia da sala para editar sua fila.', true);
    return;
  }
  const index = queue.findIndex((item) => item.queueId === queueId);
  if (index < 0) return;
  const wasCurrent = queueId === currentQueueId;
  queue.splice(index, 1);
  elements.queueLoginNotice.hidden = true;
  persistQueue();
  announce(`Item removido. A fila agora tem ${queue.length} ${queue.length === 1 ? 'item' : 'itens'}.`);
  if (wasCurrent) {
    const replacement = queue[index] || queue[index - 1] || null;
    currentQueueId = replacement?.queueId || null;
    if (replacement) void playQueueEntry(replacement.queueId);
    else {
      void stopListening();
      countedPlaybackKey = '';
      playerQueueId = null;
      restoredPositionSeconds = 0;
      getPlayer()?.stopVideo?.();
      elements.title.textContent = 'Sua próxima faixa está a um link de distância';
      elements.trackArtist.textContent = 'Cole um link para começar sua sessão.';
      resetTransportUi();
      setPlayerBackdrop('');
      setArtistVisual([], '');
      setPlaybackState('idle');
      persistPlaybackState(true, 0);
    }
  }
  renderQueue();
  void syncDjQueueIfHost();
}

function renderInitialQueue() {
  const saved = readPlaybackState();
  syncVolumeUi(saved.volume);
  const restoredEntry = queue.find((entry) => entry.queueId === saved.queueId) || null;
  if (restoredEntry) {
    currentQueueId = restoredEntry.queueId;
    restoredPositionSeconds = saved.positionSeconds || 0;
  }
  renderQueue();
  enqueueQueueMetadata(queue);
  if (restoredEntry) {
    updateNowPlaying(restoredEntry, {});
    resetTransportUi();
    if (restoredPositionSeconds > 0) elements.currentTime.textContent = formatTime(restoredPositionSeconds);
    if (restoredEntry.durationSeconds > 0) {
      elements.duration.textContent = formatTime(restoredEntry.durationSeconds);
      const percent = Math.min(1000, Math.round((restoredPositionSeconds / restoredEntry.durationSeconds) * 1000));
      elements.seek.value = String(percent);
      elements.seek.style.background = `linear-gradient(90deg, var(--theme) ${percent / 10}%, #595376 ${percent / 10}%)`;
    }
    setPlaybackState('cued');
    showToast('Sua fila anterior está salva neste navegador. A faixa ficou pausada onde você parou.');
    void ensurePlayer().then((player) => {
      if (!player || currentQueueId !== restoredEntry.queueId || playbackState === 'playing') return;
      playerQueueId = restoredEntry.queueId;
      if (typeof cueEntry === 'function') cueEntry(player, restoredEntry, { startSeconds: restoredPositionSeconds });
      setPlaybackState('cued');
    }).catch(() => { /* usuário pode tentar pelo botão Reproduzir */ });
  } else if (queue.length) {
    showToast('Sua fila anterior está salva neste navegador. Escolha uma faixa para retomar.');
  }
}

elements.addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (elements.addButton.disabled) return;
  elements.addButton.disabled = true;
  try {
    await addLink(elements.linkInput.value);
  } finally {
    renderQueue();
  }
});

elements.queue.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const row = button.closest('[data-queue-id]');
  if (!row) return;
  if (button.dataset.action === 'play-entry') void playQueueEntry(row.dataset.queueId);
  if (button.dataset.action === 'remove-entry') removeEntry(row.dataset.queueId);
});

function showThumbnailFallback(event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.parentElement?.matches('.queue-thumb, .ritmixel-playlist-thumb, .global-ranking-artwork')) return;
  image.parentElement.innerHTML = '<span aria-hidden="true">♫</span>';
}
elements.queue.addEventListener('error', showThumbnailFallback, true);
elements.playlistItemList.addEventListener('error', showThumbnailFallback, true);

elements.repeatQueueButton.addEventListener('click', () => {
  if (isDjListener()) {
    showToast('O Replay é controlado pelo DJ enquanto você estiver na sala.', true);
    return;
  }
  repeatQueueEnabled = !repeatQueueEnabled;
  persistRepeatQueue();
  renderRepeatQueueButton();
  showToast(repeatQueueEnabled
    ? 'Replay ativado. A fila recomeça pela primeira faixa ao terminar.'
    : 'Replay desativado.');
});

elements.clearQueue.addEventListener('click', () => {
  if (djRoom) {
    showToast(isDjHost()
      ? 'O botão Limpar fila fica desativado durante a Sala DJ. Remova as músicas individualmente se necessário.'
      : 'A fila compartilhada é controlada pelo DJ.', true);
    return;
  }
  queue = [];
  elements.queueLoginNotice.hidden = true;
  currentQueueId = null;
  playerQueueId = null;
  restoredPositionSeconds = 0;
  clearCurrentListening(true);
  void stopListening();
  countedPlaybackKey = '';
  persistQueue();
  getPlayer()?.stopVideo?.();
  elements.title.textContent = 'Sua próxima faixa está a um link de distância';
  elements.trackArtist.textContent = 'Cole um link para começar sua sessão.';
  resetTransportUi();
  setPlayerBackdrop('');
  setArtistVisual([], '');
  setPlaybackState('idle');
  persistPlaybackState(true, 0);
  renderQueue();
  announce('Fila limpa.');
  showToast('Fila limpa. Hora de começar outra sequência.');
  void syncDjQueueIfHost();
});

elements.playButton.addEventListener('click', () => {
  const entry = activeEntry();
  if (!isPlayableQueueEntry(entry)) {
    void stopListening();
    getPlayer()?.stopVideo?.();
    showToast('Adicione uma faixa ou playlist à fila antes de reproduzir.', true);
    setPlaybackState('idle');
    elements.status.textContent = 'ADICIONE UM ITEM À FILA';
    return;
  }
  const player = getPlayer();
  const loadedInPlayer = playerReady && player && playerQueueId === entry.queueId;
  if (!loadedInPlayer) {
    void playQueueEntry(entry.queueId, { startSeconds: restoredPositionSeconds || 0 });
    return;
  }
  const state = player.getPlayerState?.();
  if (state === YT_STATE.PLAYING || state === YT_STATE.BUFFERING || playbackState === 'playing' || playbackState === 'buffering' || playbackState === 'loading') {
    player.pauseVideo();
    setPlaybackState('paused');
    persistPlaybackState(true);
  } else {
    setPlaybackState('loading');
    player.playVideo();
  }
});
elements.youtubeApiRetry?.addEventListener('click', async () => {
  if (elements.youtubeApiRetry.disabled) return;
  elements.youtubeApiRetry.disabled = true;
  elements.youtubeApiRetry.textContent = 'Tentando…';
  try {
    await ensurePlayer();
    const entry = activeEntry();
    if (entry && isPlayableQueueEntry(entry)) {
      await playQueueEntry(entry.queueId, { startSeconds: restoredPositionSeconds || 0 });
    } else {
      setPlaybackState('idle');
      showToast('Player do YouTube carregado.');
    }
  } catch {
    // ensurePlayer já reabriu o aviso com o botão reabilitado.
  } finally {
    if (elements.youtubeApiRetry) {
      elements.youtubeApiRetry.disabled = false;
      elements.youtubeApiRetry.textContent = 'Tentar de novo';
    }
  }
});
elements.nextButton.addEventListener('click', goNext);
elements.previousButton.addEventListener('click', goPrevious);
elements.volume.addEventListener('input', () => {
  const volume = syncVolumeUi();
  getPlayer()?.setVolume?.(volume);
  persistPlaybackState();
});
elements.volume.addEventListener('change', () => persistPlaybackState(true));
elements.seek.addEventListener('pointerdown', () => { isSeeking = true; });
elements.seek.addEventListener('pointerup', () => { isSeeking = false; });
elements.seek.addEventListener('input', () => {
  const player = getPlayer();
  const duration = player?.getDuration?.() || 0;
  const seconds = duration * Number(elements.seek.value) / 1000;
  elements.currentTime.textContent = formatTime(seconds);
  elements.seek.setAttribute('aria-valuetext', `${formatTime(seconds)} de ${formatTime(duration)}`);
  if (duration) elements.seek.style.background = `linear-gradient(90deg, var(--theme) ${elements.seek.value / 10}%, #595376 ${elements.seek.value / 10}%)`;
});
elements.seek.addEventListener('change', () => {
  const player = getPlayer();
  const duration = player?.getDuration?.() || 0;
  if (duration) player.seekTo(duration * Number(elements.seek.value) / 1000, true);
  isSeeking = false;
  persistPlaybackState(true, duration * Number(elements.seek.value) / 1000);
});

elements.profileLogin.addEventListener('click', async () => {
  if (signedInUser) {
    showAccountTransition('exit');
    try {
      await signOutGoogle();
      showToast('Você saiu da sua conta Google.');
    } catch {
      showToast('Não foi possível sair da conta agora.', true);
    } finally {
      hideAccountTransition();
    }
    return;
  }

  elements.profileLogin.disabled = true;
  elements.profileLogin.textContent = 'Conectando…';
  showAccountTransition('enter');
  try {
    await signInWithGoogle();
  } catch (error) {
    const message = error.code === 'auth/unauthorized-domain'
      ? 'Não foi possível entrar por este endereço agora. Tente novamente mais tarde.'
      : error.code === 'auth/popup-blocked'
        ? 'O navegador bloqueou a janela Google. Permita pop-ups e tente novamente.'
        : error.message || 'Não foi possível conectar sua conta Google.';
    showToast(message, true);
    renderAuth();
  } finally {
    hideAccountTransition();
    elements.profileLogin.disabled = false;
  }
});

elements.queueLoginAction.addEventListener('click', () => elements.profileLogin.click());
elements.friendsLoginAction.addEventListener('click', () => elements.profileLogin.click());

async function handleAvatarChoice(event) {
  const button = event.target.closest('[data-avatar]');
  if (!button || !profile || !signedInUser) return;
  if (button.dataset.avatarVip === 'true' && !isVip(profile)) return;
  const url = button.dataset.avatar;
  document.querySelectorAll('[data-avatar]').forEach((item) => { item.disabled = true; });
  elements.avatarStatus.textContent = 'Salvando avatar…';
  try {
    await saveAvatar(url);
    profile.photoURL = url;
    profile.avatarId = AVATARS.find((avatar) => avatar.url === url)?.id || 'roxo';
    elements.avatarStatus.textContent = 'Avatar salvo no seu perfil.';
    renderProfile();
  } catch (error) { elements.avatarStatus.textContent = error.message || 'Não foi possível salvar o avatar.'; }
  finally { document.querySelectorAll('[data-avatar]').forEach((item) => { item.disabled = false; }); }
}
elements.avatarPicker.addEventListener('click', handleAvatarChoice);
elements.specialAvatarPicker?.addEventListener('click', handleAvatarChoice);

elements.friendForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!profile || !signedInUser) return;
  const shortId = elements.friendId.value.trim().toUpperCase();
  setSocialStatus('Enviando solicitação…', 'pending');
  try {
    const found = await sendFriendRequest(shortId);
    elements.friendId.value = '';
    syncClearButton(elements.friendId);
    setSocialStatus(`Solicitação enviada para ${found.displayName || 'esse perfil'}.`);
  } catch (error) {
    setSocialStatus(error.code === 'permission-denied'
      ? 'Não foi possível enviar a solicitação agora. Tente novamente mais tarde.'
      : error.message || 'Não foi possível enviar a solicitação.', 'error');
  }
});

elements.profileSearchForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const shortId = elements.searchUserId.value.trim().toUpperCase();
  setSocialStatus('Buscando perfil…', 'pending');
  try {
    await showProfileByShortId(shortId, { returnToFriends: true });
    setSocialStatus('');
  } catch (error) { setSocialStatus(error.message || 'Não foi possível buscar esse perfil.', 'error'); }
});

function closeRemoveFriendDialog() {
  pendingRemoveFriend = null;
  elements.removeFriendModal.hidden = true;
  elements.removeFriendConfirm.disabled = false;
  elements.removeFriendConfirm.textContent = 'Remover amizade';
  syncModalOpenState();
}

function syncFriendSearchQuery() {
  friendSearchQuery = elements.friendSearchInput.value;
  renderFriendProfiles();
}
elements.friendSearchInput?.addEventListener('input', syncFriendSearchQuery);
elements.friendSearchInput?.addEventListener('search', syncFriendSearchQuery);

function openBlockUserDialog(action, ritmixelId, displayName) {
  if (!ritmixelId || blockingUserId) return;
  pendingBlockAction = { action, ritmixelId, displayName: displayName || 'essa pessoa' };
  if (action === 'unblock') {
    elements.blockUserTitle.textContent = 'Desbloquear usuário?';
    elements.blockUserText.textContent = `Desbloquear ${pendingBlockAction.displayName}? Essa pessoa volta a ver seu perfil e pode te enviar solicitações. A amizade não é restaurada.`;
    elements.blockUserConfirm.textContent = 'Desbloquear';
  } else {
    elements.blockUserTitle.textContent = 'Bloquear usuário?';
    elements.blockUserText.textContent = `Bloquear ${pendingBlockAction.displayName}? Vocês deixam de ser amigos, essa pessoa não vê mais seu perfil (nem pesquisando seu ID) e não consegue te enviar solicitações. Ela verá apenas que foi bloqueada.`;
    elements.blockUserConfirm.textContent = 'Bloquear';
  }
  elements.blockUserConfirm.disabled = false;
  elements.blockUserModal.hidden = false;
  syncModalOpenState();
  elements.blockUserCancel.focus();
}

function closeBlockUserDialog() {
  pendingBlockAction = null;
  elements.blockUserModal.hidden = true;
  elements.blockUserConfirm.disabled = false;
  syncModalOpenState();
}

elements.blockUserCancel.addEventListener('click', closeBlockUserDialog);
elements.blockUserModal.addEventListener('click', (event) => {
  if (event.target === elements.blockUserModal) closeBlockUserDialog();
});
elements.blockUserConfirm.addEventListener('click', async () => {
  if (!pendingBlockAction || blockingUserId || !profile) return;
  const { action, ritmixelId, displayName } = pendingBlockAction;
  blockingUserId = ritmixelId;
  elements.blockUserConfirm.disabled = true;
  elements.blockUserConfirm.textContent = action === 'unblock' ? 'Desbloqueando…' : 'Bloqueando…';
  renderFriendProfiles();
  renderBlockedUsers();
  try {
    if (action === 'unblock') {
      await unblockUser(ritmixelId);
      profile.blockedUsers = (profile.blockedUsers || []).filter((id) => id !== ritmixelId);
      blockedProfilesKey = '';
      showToast('Usuário desbloqueado.');
    } else {
      await blockUser(ritmixelId);
      profile.blockedUsers = [...new Set([...(profile.blockedUsers || []), ritmixelId])];
      profile.friends = (profile.friends || []).filter((id) => id !== ritmixelId);
      profile.favoriteFriendIds = (profile.favoriteFriendIds || []).filter((id) => id !== ritmixelId);
      friendProfiles = friendProfiles.filter((friend) => friend.ritmixelId !== ritmixelId);
      friendSuggestions = friendSuggestions.filter((suggestion) => suggestion.ritmixelId !== ritmixelId);
      blockedProfilesKey = '';
      if (activePublicProfile?.ritmixelId === ritmixelId) closeProfileModal();
      showToast('Usuário bloqueado.');
    }
    closeBlockUserDialog();
  } catch (error) {
    elements.blockUserConfirm.disabled = false;
    elements.blockUserConfirm.textContent = action === 'unblock' ? 'Desbloquear' : 'Bloquear';
    showToast(error.message || 'Não foi possível concluir agora. Tente de novo.', true);
  } finally {
    blockingUserId = '';
    renderFriendProfiles();
    renderFriendSuggestions();
    renderNotifications();
    renderProfile();
  }
});

elements.blockedUsersList?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-unblock-user]');
  if (button) openBlockUserDialog('unblock', button.dataset.unblockUser, button.dataset.unblockUserName);
});

elements.profileModalContent?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-block-user]');
  if (button) openBlockUserDialog('block', button.dataset.blockUser, button.dataset.blockUserName);
});

elements.friendList.addEventListener('click', async (event) => {
  const favoriteButton = event.target.closest('[data-favorite-friend]');
  if (favoriteButton && profile) {
    const friendId = favoriteButton.dataset.favoriteFriend;
    if (savingFavoriteFriendIds.has(friendId)) return;
    const wasFavorite = (profile.favoriteFriendIds || []).includes(friendId);
    const previous = [...(profile.favoriteFriendIds || [])];
    profile.favoriteFriendIds = wasFavorite
      ? previous.filter((id) => id !== friendId)
      : [...previous, friendId];
    savingFavoriteFriendIds.add(friendId);
    renderFriendProfiles();
    try {
      profile.favoriteFriendIds = await setFavoriteFriend(friendId, !wasFavorite);
      showToast(wasFavorite ? 'Amigo desfavoritado.' : 'Amigo favorito: fica no topo da lista. ★');
    } catch (error) {
      profile.favoriteFriendIds = previous;
      showToast(error.message || 'Não foi possível favoritar agora.', true);
    } finally {
      savingFavoriteFriendIds.delete(friendId);
      renderFriendProfiles();
    }
    return;
  }
  const blockButton = event.target.closest('[data-block-user]');
  if (blockButton) {
    openBlockUserDialog('block', blockButton.dataset.blockUser, blockButton.dataset.blockUserName);
    return;
  }
  const removeButton = event.target.closest('[data-remove-friend]');
  if (removeButton) {
    pendingRemoveFriend = {
      ritmixelId: removeButton.dataset.removeFriend,
      displayName: removeButton.dataset.removeFriendName || 'essa pessoa',
    };
    elements.removeFriendText.textContent = `Remover ${pendingRemoveFriend.displayName} dos seus amigos? Vocês dois deixam de ser amigos no Ritmixel. A pessoa não será avisada.`;
    elements.removeFriendModal.hidden = false;
    syncModalOpenState();
    elements.removeFriendCancel.focus();
    return;
  }
  const addTrack = event.target.closest('[data-add-friend-track]');
  if (addTrack) { void addLink(addTrack.dataset.addFriendTrack); return; }
  const button = event.target.closest('[data-view-profile]');
  if (!button || !button.dataset.viewProfile) return;
  void showProfileByShortId(button.dataset.viewProfile, { returnToFriends: true }).catch((error) => showToast(error.message, true));
});

elements.removeFriendCancel.addEventListener('click', closeRemoveFriendDialog);
elements.removeFriendModal.addEventListener('click', (event) => {
  if (event.target === elements.removeFriendModal) closeRemoveFriendDialog();
});
elements.removeFriendConfirm.addEventListener('click', async () => {
  if (!pendingRemoveFriend || removingFriendId) return;
  const { ritmixelId, displayName } = pendingRemoveFriend;
  removingFriendId = ritmixelId;
  elements.removeFriendConfirm.disabled = true;
  elements.removeFriendConfirm.textContent = 'Removendo…';
  renderFriendProfiles();
  try {
    await removeFriend(ritmixelId);
    if (profile) profile.favoriteFriendIds = (profile.favoriteFriendIds || []).filter((id) => id !== ritmixelId);
    closeRemoveFriendDialog();
    showToast('Amizade removida.');
  } catch (error) {
    elements.removeFriendConfirm.disabled = false;
    elements.removeFriendConfirm.textContent = 'Remover amizade';
    showToast(error.message || 'Não foi possível remover a amizade.', true);
  } finally {
    removingFriendId = '';
    renderFriendProfiles();
  }
});

elements.friendRequestsSwitch.addEventListener('click', async () => {
  if (!profile || !signedInUser || isSavingFriendRequests) return;
  const nextValue = profile.acceptFriendRequests === false;
  isSavingFriendRequests = true;
  profile.acceptFriendRequests = nextValue;
  elements.friendRequestsStatus.textContent = 'Salvando…';
  renderProfile();
  try {
    await saveAcceptFriendRequests(nextValue);
    elements.friendRequestsStatus.textContent = nextValue
      ? 'Solicitações de amizade ativadas.'
      : 'Solicitações de amizade desativadas. Ninguém consegue enviar novas solicitações para você.';
  } catch (error) {
    profile.acceptFriendRequests = !nextValue;
    elements.friendRequestsStatus.textContent = error.message || 'Não foi possível salvar essa preferência.';
  } finally {
    isSavingFriendRequests = false;
    renderProfile();
  }
});

elements.invisibleModeSwitch.addEventListener('click', async () => {
  if (!profile || !signedInUser || isSavingInvisibleMode) return;
  const nextValue = !isInvisibleMode(profile);
  isSavingInvisibleMode = true;
  profile.invisibleMode = nextValue;
  if (nextValue) {
    profile.currentListening = null;
    currentListeningPublishedKey = 'idle';
    window.clearTimeout(currentListeningPublishTimer);
  }
  elements.invisibleModeStatus.textContent = 'Salvando…';
  renderProfile();
  try {
    await saveInvisibleMode(nextValue);
    djPresencePublishedKey = '';
    syncDjPresenceFromPlayer();
    elements.invisibleModeStatus.textContent = nextValue
      ? 'Modo invisível ligado. Seu “Ouvindo agora” não está aparecendo para os outros.'
      : 'Modo invisível desligado. Seu “Ouvindo agora” volta a aparecer.';
    if (!nextValue && getPlayer()?.getPlayerState?.() === YT_STATE.PLAYING) {
      currentListeningPublishedKey = '';
      const entry = queue.find((item) => item.queueId === playerQueueId) || activeEntry();
      if (entry) publishCurrentListening(entry, {}, true);
    }
  } catch (error) {
    profile.invisibleMode = !nextValue;
    elements.invisibleModeStatus.textContent = error.message || 'Não foi possível salvar essa preferência.';
  } finally {
    isSavingInvisibleMode = false;
    renderProfile();
  }
});

elements.friendSuggestions?.addEventListener('click', async (event) => {
  const blockButton = event.target.closest('[data-block-user]');
  if (blockButton) {
    openBlockUserDialog('block', blockButton.dataset.blockUser, blockButton.dataset.blockUserName);
    return;
  }
  const addButton = event.target.closest('[data-add-suggestion]');
  if (addButton) {
    addButton.disabled = true;
    try {
      const found = await sendFriendRequest(addButton.dataset.addSuggestion);
      friendSuggestions = friendSuggestions.filter((suggestion) => suggestion.ritmixelId !== addButton.dataset.addSuggestion);
      renderFriendSuggestions();
      showToast(`Solicitação enviada para ${found.displayName || 'esse perfil'}.`);
    } catch (error) {
      addButton.disabled = false;
      showToast(error.message || 'Não foi possível enviar a solicitação.', true);
    }
    return;
  }
  const profileButton = event.target.closest('[data-view-profile]');
  if (profileButton?.dataset.viewProfile) {
    void showProfileByShortId(profileButton.dataset.viewProfile, { returnToFriends: true }).catch((error) => showToast(error.message, true));
  }
});

elements.notificationList.addEventListener('click', async (event) => {
  const blockButton = event.target.closest('[data-block-user]');
  if (blockButton) {
    openBlockUserDialog('block', blockButton.dataset.blockUser, blockButton.dataset.blockUserName);
    return;
  }
  const button = event.target.closest('[data-answer-request]');
  if (!button) return;
  button.disabled = true;
  const requestId = button.dataset.requestId;
  const decision = button.dataset.answerRequest;
  try {
    await answerFriendRequest(requestId, decision);
    await markFriendRequestNotification(requestId, decision);
    if (decision === 'accepted') {
      showToast('Solicitação aceita. Vocês agora são amigos.');
    } else showToast('Solicitação recusada. A pessoa será notificada.');
  } catch (error) {
    showToast(error.message || 'Não foi possível responder à solicitação.', true);
    button.disabled = false;
  }
});

function openNotificationsModal() {
  elements.notificationModal.hidden = false;
  elements.notificationsNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.notificationModalClose.focus();
}

function closeNotificationsModal() {
  elements.notificationModal.hidden = true;
  elements.notificationsNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.notificationsNav);
}

function restoreNavigationFocus() {
  // A navegação vive na aba lateral fechável em qualquer largura:
  // ao fechar um diálogo, o foco volta para o botão de menu.
  elements.mobileMenuToggle.focus({ preventScroll: true });
}

function openFriendsModal() {
  elements.friendsModal.hidden = false;
  elements.friendsNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.friendsModalClose.focus();
}

function closeFriendsModal() {
  elements.friendsModal.hidden = true;
  elements.friendsNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.friendsNav);
}

function openWarpedVinylModal() {
  if (!signedInUser || !profile) return;
  elements.warpedVinylModal.hidden = false;
  elements.warpedVinylNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  void refreshBlockedProfiles();
  elements.warpedVinylClose.focus();
}

function closeWarpedVinylModal() {
  elements.warpedVinylModal.hidden = true;
  elements.warpedVinylNav.setAttribute('aria-expanded', 'false');
  elements.weekModal.hidden = true;
  elements.weekNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.warpedVinylNav);
}

function openWeekModal() {
  if (!signedInUser || !profile) return;
  void refreshWeeklySummary();
  void refreshAchievements();
  openPassportPanel();
  elements.weekModal.hidden = false;
  elements.weekNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.weekClose.focus();
}

function closeWeekModal() {
  elements.weekModal.hidden = true;
  elements.weekNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.weekNav);
}

function openCapsuleModal() {
  elements.capsuleModal.hidden = false;
  elements.capsuleNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  openCapsulePanel();
  elements.capsuleClose.focus();
}

function closeCapsuleModal() {
  elements.capsuleModal.hidden = true;
  elements.capsuleNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.capsuleNav);
}

function openCollabModal() {
  elements.collabModal.hidden = false;
  elements.collabNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  openCollabPanel();
  elements.collabClose.focus();
}

function closeCollabModal() {
  elements.collabModal.hidden = true;
  elements.collabNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.collabNav);
}

// Fila a partir dos recursos sociais (cápsula aberta, fita da turma,
// prateleira): respeita ouvinte da Sala DJ, limite de visitante e
// duplicidade, igual aos outros caminhos que mexem na fila.
async function addFeatureTracksToQueue(tracks, { replaceQueue = false } = {}) {
  if (isDjListener()) {
    showToast('Somente o DJ pode alterar a fila compartilhada. Saia da sala para usar sua fila.', true);
    return false;
  }
  const clean = (Array.isArray(tracks) ? tracks : [])
    .filter((track) => track?.videoId && /^[A-Za-z0-9_-]{11}$/.test(track.videoId));
  if (!clean.length) return false;
  const currentUser = getCurrentUser();
  if (signedInUser?.uid !== currentUser?.uid) profile = null;
  signedInUser = currentUser;
  renderAuth();
  enforceVisitorQueueLimit();
  let selected = clean;
  if (replaceQueue) {
    if (!currentUser && clean.length > VISITOR_QUEUE_LIMIT) {
      selected = clean.slice(0, VISITOR_QUEUE_LIMIT);
      showToast(`Visitantes podem manter até ${VISITOR_QUEUE_LIMIT} itens na fila. Entraram as ${VISITOR_QUEUE_LIMIT} primeiras; entre com Google para tocar a fita inteira.`, true);
    }
  } else {
    selected = clean.filter((track) => canAddDuplicateLink(queue, { kind: 'video', videoId: track.videoId }));
    if (!selected.length) { showToast('Essa música já está na fila.', true); return false; }
    if (!currentUser && queue.length + selected.length > VISITOR_QUEUE_LIMIT) {
      elements.queueLoginNotice.hidden = false;
      showToast(`Sua fila de visitante chegou a ${VISITOR_QUEUE_LIMIT} itens. Entre com Google para adicionar mais.`, true);
      return false;
    }
  }
  const entries = selected.map((track) => ({
    queueId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    kind: 'video',
    videoId: track.videoId,
    playlistId: '',
    title: track.title || '',
    artist: track.artist || '',
    source: `https://www.youtube.com/watch?v=${track.videoId}`,
    thumbnail: `https://i.ytimg.com/vi/${encodeURIComponent(track.videoId)}/hqdefault.jpg`,
    durationSeconds: 0,
    startSeconds: 0,
    addedAt: Date.now(),
  }));
  startDjQueueLoading();
  await pauseDjBeforeQueueMutation();
  if (replaceQueue) {
    queue = entries;
    currentQueueId = entries[0].queueId;
  } else {
    queue.push(...entries);
  }
  elements.queueLoginNotice.hidden = true;
  persistQueue();
  renderQueue();
  entries.forEach((entry) => void enrichQueueVideo(entry));
  void syncDjQueueIfHost();
  if (replaceQueue) {
    closeCapsuleModal();
    closeCollabModal();
    await playQueueEntry(currentQueueId);
    showToast(`Reproduzindo ${entries.length} ${entries.length === 1 ? 'música' : 'músicas'} da fita.`);
  } else {
    showToast(`“${entries[0].title || 'Música'}” adicionada à fila.`);
    if (!currentQueueId) void playQueueEntry(entries[0].queueId);
  }
  return true;
}

let modalBodyScrollY = 0;
function syncModalOpenState() {
  const body = document.body;
  const hasOpenModal = [...document.querySelectorAll('.profile-modal-backdrop')].some((modal) => !modal.hidden);
  const isLocked = body.classList.contains('modal-open');
  if (hasOpenModal && !isLocked) {
    modalBodyScrollY = window.scrollY;
    body.style.position = 'fixed';
    body.style.top = `-${modalBodyScrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.classList.add('modal-open');
    return;
  }
  if (!hasOpenModal && isLocked) {
    body.style.position = '';
    body.style.top = '';
    body.style.left = '';
    body.style.right = '';
    body.style.width = '';
    body.classList.remove('modal-open');
    window.scrollTo(0, modalBodyScrollY);
    return;
  }
  body.classList.toggle('modal-open', hasOpenModal);
}

function openProfilePanel() {
  renderPinnedTrack();
  elements.profilePanelModal.hidden = false;
  elements.profileNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.profilePanelClose.focus();
}

function closeProfilePanel() {
  elements.profilePanelModal.hidden = true;
  elements.profileNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.profileNav);
}

function openRetrospectiveModal() {
  elements.retrospectiveModal.hidden = false;
  elements.retrospectiveNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.retrospectiveModalClose.focus();
  void refreshRetrospective(Number($('#retrospective-year')?.value) || new Date().getFullYear());
}

function closeRetrospectiveModal() {
  elements.retrospectiveModal.hidden = true;
  elements.retrospectiveNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  elements.retrospectiveNav.focus({ preventScroll: true });
}

function updateQueueRankingIds(entries, period) {
  const ids = new Set(entries.map((entry) => String(entry.videoId || '')).filter(Boolean));
  if (period === 'all-time') globalTopVideoIds = ids;
  else annualTopVideoIds = ids;
  renderQueue();
}

function startQueueRankingRealtimeSubscriptions() {
  const annualPeriod = String(new Date().getFullYear());
  stopRealtimeSubscription(queueGlobalRankingUnsubscribe);
  stopRealtimeSubscription(queueAnnualRankingUnsubscribe);
  queueGlobalRankingUnsubscribe = subscribeToGlobalVideoRanking('all-time', (entries) => {
    updateQueueRankingIds(entries, 'all-time');
  }, (error) => console.warn('Não foi possível acompanhar os Top 10 globais da fila.', error));
  queueAnnualRankingUnsubscribe = subscribeToGlobalVideoRanking(annualPeriod, (entries) => {
    updateQueueRankingIds(entries, annualPeriod);
  }, (error) => console.warn('Não foi possível acompanhar os Top 10 anuais da fila.', error));
}

function syncGlobalRankingQueueButtons() {
  const listener = isDjListener();
  elements.globalRankingList.querySelectorAll('[data-global-ranking-add-video]').forEach((button) => {
    const videoId = button.dataset.globalRankingAddVideo || '';
    const candidate = { kind: 'video', videoId };
    const alreadyQueued = isLinkInQueue(queue, candidate);
    const title = button.dataset.globalRankingTrackTitle || 'Este vídeo';
    button.disabled = alreadyQueued || listener;
    button.setAttribute('aria-label', listener ? 'Somente o DJ pode alterar a fila da sala' : alreadyQueued ? `${title} já está na fila` : `Adicionar ${title} à fila`);
    button.title = listener ? 'Somente o DJ pode alterar a fila da sala' : alreadyQueued ? 'Este vídeo já está na fila' : `Adicionar ${title} à fila`;
    button.classList.toggle('is-queued', alreadyQueued);
    const icon = button.querySelector('[data-ranking-add-icon]');
    const label = button.querySelector('.global-ranking-add-label');
    if (icon) icon.textContent = listener ? 'DJ' : alreadyQueued ? '✓' : '＋';
    if (label) label.textContent = listener ? 'Controle' : alreadyQueued ? 'Na fila' : 'Fila';
  });
}

function renderGlobalRanking(entries) {
  if (!entries.length) {
    elements.globalRankingList.innerHTML = '<li class="global-ranking-empty">Ainda não há reproduções agregadas para este período.</li>';
    return;
  }

  const largestCount = Math.max(...entries.map((entry) => Number(entry.playCount) || 0), 1);
  const numberFormat = new Intl.NumberFormat('pt-BR');
  elements.globalRankingList.innerHTML = entries.map((entry, index) => {
    const title = entry.title || 'Vídeo do YouTube';
    const artist = entry.artist || 'Artista/canal não informado';
    const count = Number(entry.playCount) || 0;
    const fill = Math.max(5, Math.min(100, Math.round((count / largestCount) * 100)));
    const thumbnail = `https://i.ytimg.com/vi/${encodeURIComponent(entry.videoId)}/hqdefault.jpg`;
    const videoId = escapeHtml(String(entry.videoId || ''));
    const safeTitle = escapeHtml(title);
    return `<li class="global-ranking-row" aria-label="${index + 1}ª posição, ${escapeHtml(title)}, ${numberFormat.format(count)} reproduções">
      <span class="global-ranking-position" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
      <span class="global-ranking-artwork"><img class="global-ranking-thumb" src="${thumbnail}" alt="" loading="lazy" /></span>
      <span class="global-ranking-copy"><strong title="${escapeHtml(title)}">${escapeHtml(title)}</strong><small title="${escapeHtml(artist)}">${escapeHtml(artist)}</small><span class="global-ranking-bar" aria-hidden="true"><i style="width:${fill}%"></i></span></span>
      <span class="global-ranking-actions"><span class="global-ranking-count"><strong>${numberFormat.format(count)}</strong><small>reproduções</small></span><button class="global-ranking-add-button" type="button" data-global-ranking-add-video="${videoId}" data-global-ranking-track-title="${safeTitle}"><span data-ranking-add-icon aria-hidden="true">＋</span><span class="global-ranking-add-label">Fila</span></button></span>
    </li>`;
  }).join('');
  syncGlobalRankingQueueButtons();
}

function refreshGlobalRanking() {
  const requestId = ++globalRankingRequestId;
  stopRealtimeSubscription(globalRankingUnsubscribe);
  globalRankingUnsubscribe = null;
  const selectedButtonValue = globalRankingPeriod === 'all-time' ? 'all-time' : 'current-year';
  elements.globalRankingModal.querySelectorAll('[data-global-ranking-period]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.globalRankingPeriod === selectedButtonValue));
  });
  elements.globalRankingStatus.textContent = 'Carregando o Top 10…';
  elements.globalRankingList.setAttribute('aria-busy', 'true');
  elements.globalRankingList.innerHTML = '';

  try {
    globalRankingUnsubscribe = subscribeToGlobalVideoRanking(globalRankingPeriod, (entries) => {
      if (requestId !== globalRankingRequestId || elements.globalRankingModal.hidden) return;
      renderGlobalRanking(entries);
      elements.globalRankingStatus.textContent = entries.length
        ? `${entries.length} ${entries.length === 1 ? 'vídeo no ranking' : 'vídeos no ranking'} · ${globalRankingPeriod === 'all-time' ? 'Todos os tempos' : 'Este ano'}`
        : `O ranking de ${globalRankingPeriod === 'all-time' ? 'todos os tempos' : 'este ano'} ainda está começando.`;
      elements.globalRankingList.removeAttribute('aria-busy');
    }, (error) => {
      if (requestId !== globalRankingRequestId || elements.globalRankingModal.hidden) return;
      elements.globalRankingList.innerHTML = '<li class="global-ranking-empty">O ranking ainda não está disponível.</li>';
      elements.globalRankingStatus.textContent = error.code === 'permission-denied'
        ? 'O ranking ainda não está disponível. Tente novamente mais tarde.'
        : 'Não foi possível carregar agora. Tente novamente mais tarde.';
      elements.globalRankingList.removeAttribute('aria-busy');
    });
  } catch (error) {
    if (requestId !== globalRankingRequestId || elements.globalRankingModal.hidden) return;
    elements.globalRankingList.innerHTML = '<li class="global-ranking-empty">O ranking ainda não está disponível.</li>';
    elements.globalRankingStatus.textContent = error.code === 'permission-denied'
      ? 'O ranking ainda não está disponível. Tente novamente mais tarde.'
      : 'Não foi possível carregar agora. Tente novamente mais tarde.';
    elements.globalRankingList.removeAttribute('aria-busy');
  }
}

function openGlobalRankingModal() {
  elements.globalRankingModal.hidden = false;
  elements.globalRankingNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.globalRankingModalClose.focus();
  void refreshGlobalRanking();
}

function closeGlobalRankingModal() {
  elements.globalRankingModal.hidden = true;
  elements.globalRankingNav.setAttribute('aria-expanded', 'false');
  globalRankingRequestId += 1;
  stopRealtimeSubscription(globalRankingUnsubscribe);
  globalRankingUnsubscribe = null;
  syncModalOpenState();
  restoreNavigationFocus(elements.globalRankingNav);
}

function openDjModal() {
  elements.djModal.hidden = false;
  elements.djNav.setAttribute('aria-expanded', 'true');
  syncModalOpenState();
  elements.djModalClose.focus();
  renderDjRoom();
}

function closeDjModal() {
  elements.djModal.hidden = true;
  elements.djNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  restoreNavigationFocus(elements.djNav);
}

function setMobileMenuOpen(isOpen, restoreFocus = false) {
  const wasOpen = elements.mobileMenuToggle.getAttribute('aria-expanded') === 'true';
  if (wasOpen === isOpen) return;
  elements.mobileMenuToggle.setAttribute('aria-expanded', String(isOpen));
  elements.topNav.classList.toggle('is-open', isOpen);
  elements.topNav.setAttribute('aria-hidden', String(!isOpen));
  elements.topNav.toggleAttribute('inert', !isOpen);
  elements.mobileSidebarBackdrop.hidden = !isOpen;
  document.body.classList.toggle('mobile-sidebar-open', isOpen);
  if (isOpen) elements.mobileMenuClose.focus({ preventScroll: true });
  else if (restoreFocus) elements.mobileMenuToggle.focus({ preventScroll: true });
}

elements.mobileMenuToggle.addEventListener('click', () => {
  setMobileMenuOpen(elements.mobileMenuToggle.getAttribute('aria-expanded') !== 'true');
});
elements.mobileMenuClose.addEventListener('click', () => setMobileMenuOpen(false, true));
elements.mobileSidebarBackdrop.addEventListener('click', () => setMobileMenuOpen(false, true));
elements.topNav.addEventListener('click', (event) => {
  const link = event.target.closest('a[href]');
  if (!link) return;
  const opensDialog = link.matches('.profile-nav, .week-nav, .playlists-nav, .notifications-nav, .friends-nav, .capsule-nav, .collab-nav, .warped-vinyl-nav, .global-ranking-nav, .dj-nav, .shortcuts-nav');
  setMobileMenuOpen(false, !opensDialog);
});
elements.topNav.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab' || elements.mobileMenuToggle.getAttribute('aria-expanded') !== 'true') return;
  const focusable = [...elements.topNav.querySelectorAll('button:not([disabled]), a[href]')].filter((item) => !item.hidden);
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMobileMenuOpen(false, true);
});

elements.notificationsNav.addEventListener('click', (event) => {
  event.preventDefault();
  openNotificationsModal();
});
elements.profileNav.addEventListener('click', (event) => {
  event.preventDefault();
  openProfilePanel();
});
elements.playlistsNav.addEventListener('click', (event) => {
  event.preventDefault();
  void openPlaylistManager();
});
elements.retrospectiveNav.addEventListener('click', (event) => {
  event.preventDefault();
  openRetrospectiveModal();
});
elements.globalRankingNav.addEventListener('click', (event) => {
  event.preventDefault();
  openGlobalRankingModal();
});
elements.friendsNav.addEventListener('click', (event) => {
  event.preventDefault();
  openFriendsModal();
});
elements.djNav.addEventListener('click', (event) => {
  event.preventDefault();
  openDjModal();
});
elements.capsuleNav.addEventListener('click', (event) => {
  event.preventDefault();
  openCapsuleModal();
});
elements.capsuleClose.addEventListener('click', closeCapsuleModal);
elements.capsuleModal.addEventListener('click', (event) => {
  if (event.target === elements.capsuleModal) closeCapsuleModal();
});
elements.collabNav.addEventListener('click', (event) => {
  event.preventDefault();
  openCollabModal();
});
elements.collabClose.addEventListener('click', closeCollabModal);
elements.collabModal.addEventListener('click', (event) => {
  if (event.target === elements.collabModal) closeCollabModal();
});
elements.notificationModalClose.addEventListener('click', closeNotificationsModal);
elements.notificationModal.addEventListener('click', (event) => {
  if (event.target === elements.notificationModal) closeNotificationsModal();
});
elements.friendsModalClose.addEventListener('click', closeFriendsModal);
elements.friendsModal.addEventListener('click', (event) => {
  if (event.target === elements.friendsModal) closeFriendsModal();
});
elements.warpedVinylNav.addEventListener('click', (event) => {
  event.preventDefault();
  openWarpedVinylModal();
});
elements.warpedVinylClose.addEventListener('click', closeWarpedVinylModal);
elements.warpedVinylModal.addEventListener('click', (event) => {
  if (event.target === elements.warpedVinylModal) closeWarpedVinylModal();
});
elements.weekNav.addEventListener('click', (event) => {
  event.preventDefault();
  openWeekModal();
});
elements.weekClose.addEventListener('click', closeWeekModal);
elements.weekModal.addEventListener('click', (event) => {
  if (event.target === elements.weekModal) closeWeekModal();
});
elements.profilePanelClose.addEventListener('click', closeProfilePanel);
elements.profilePanelModal.addEventListener('click', (event) => {
  if (event.target === elements.profilePanelModal) closeProfilePanel();
});
elements.playlistModalClose.addEventListener('click', closePlaylistManager);
elements.playlistModal.addEventListener('click', (event) => {
  if (event.target === elements.playlistModal) closePlaylistManager();
});
elements.retrospectiveModalClose.addEventListener('click', closeRetrospectiveModal);
elements.retrospectiveModal.addEventListener('click', (event) => {
  if (event.target === elements.retrospectiveModal) closeRetrospectiveModal();
});
elements.globalRankingModalClose.addEventListener('click', closeGlobalRankingModal);
elements.globalRankingModal.addEventListener('click', (event) => {
  if (event.target === elements.globalRankingModal) closeGlobalRankingModal();
  const periodButton = event.target.closest('[data-global-ranking-period]');
  if (!periodButton) return;
  globalRankingPeriod = periodButton.dataset.globalRankingPeriod === 'all-time'
    ? 'all-time'
    : String(new Date().getFullYear());
  void refreshGlobalRanking();
});
elements.djModalClose.addEventListener('click', closeDjModal);
elements.djModal.addEventListener('click', (event) => {
  if (event.target === elements.djModal) closeDjModal();
});
elements.djLoginAction.addEventListener('click', () => elements.profileLogin.click());
elements.djCreateButton.addEventListener('click', () => void createDjRoomFromQueue());
elements.djJoinForm.addEventListener('submit', (event) => {
  event.preventDefault();
  void joinDjRoomFromInput(elements.djJoinInput.value);
});
elements.djCopyCode.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(djRoom?.roomId || '');
  } catch {
    const helper = document.createElement('textarea');
    helper.value = djRoom?.roomId || '';
    document.body.append(helper);
    helper.select();
    document.execCommand('copy');
    helper.remove();
  }
  showToast('Código da sala copiado.');
});
elements.djSyncButton.addEventListener('click', async () => {
  if (!djRoom) return;
  elements.djSyncButton.disabled = true;
  elements.djStatus.textContent = 'Indo para a música atual do DJ…';
  const aligned = await alignPlayerToDjRoom();
  elements.djSyncButton.disabled = false;
  if (aligned) showToast('Você foi para a música atual do DJ.');
});
elements.djLeaveButton.addEventListener('click', async () => {
  if (!djRoomId) return;
  const wasHost = isDjHost();
  try { await leaveDjRoom(djRoomId); } catch (error) { console.warn('Não foi possível sair da sala DJ.', error); }
  stopRealtimeSubscription(djRoomUnsubscribe);
  djRoomUnsubscribe = null;
  window.clearTimeout(djQueueSyncTimer);
  djQueueSyncTimer = 0;
  djQueuePendingSnapshot = null;
  djQueueExpectedSignature = '';
  djQueueLoading = false;
  djQueueLoadingSignature = '';
  djRoomId = '';
  djRoom = null;
  djPresencePublishedKey = '';
  localStorage.removeItem(DJ_ACTIVE_ROOM_STORAGE_KEY);
  renderDjRoom();
  if (ownedPlaylistsLoaded) renderPlaylistManager();
  if (savedPlaylistsLoaded) renderSavedPlaylists();
  showToast(wasHost ? 'A Sala DJ foi encerrada e todos os participantes foram removidos.' : 'Você saiu da sala DJ.');
});
elements.djReactionButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    if (!djRoom || !djRoomId || djReactionSaving) return;
    // Captura no clique o item que estava na tela: se a faixa trocar
    // enquanto salva, o voto continua sendo desta música.
    const entry = playbackState === 'idle' ? null : localDjEntry();
    const target = djReactionTarget(djRoom, entry, localDjEntryIndex(entry));
    const queueId = target.queueId;
    if (!target.canReact || !queueId) return;
    const type = button.dataset.djReaction;
    const myReaction = profile ? getDjQueueItemReaction(djRoom, queueId, profile.ritmixelId) : null;
    djReactionSaving = true;
    renderDjReactions();
    try {
      // Tocar de novo na mesma reação retira o voto; outra troca o voto.
      await updateDjQueueItemReaction(djRoomId, queueId, myReaction === type ? null : type);
    } catch (error) {
      showToast(error.message || 'Não foi possível registrar sua reação.', true);
    } finally {
      djReactionSaving = false;
      renderDjReactions();
    }
  });
});
elements.globalRankingList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-global-ranking-add-video]');
  if (!button) return;
  if (isDjListener()) {
    showToast('Somente o DJ pode adicionar músicas à fila da Sala DJ.', true);
    return;
  }
  const videoId = button.dataset.globalRankingAddVideo || '';
  const link = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const parsed = parseYouTubeLink(link);
  if (parsed && canAddDuplicateLink(queue, parsed) && !canAddQueueEntry(Boolean(getCurrentUser()), queue.length)) {
    closeGlobalRankingModal();
  }
  void addLink(link);
});
elements.globalRankingList.addEventListener('error', showThumbnailFallback, true);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !elements.notificationModal.hidden) closeNotificationsModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !elements.blockUserModal.hidden) closeBlockUserDialog();
  else if (event.key === 'Escape' && !elements.removeFriendModal.hidden) closeRemoveFriendDialog();
  else if (event.key === 'Escape' && !elements.warpedVinylModal.hidden) closeWarpedVinylModal();
  else if (event.key === 'Escape' && !elements.friendsModal.hidden) closeFriendsModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !elements.weekModal.hidden) closeWeekModal();
  if (event.key === 'Escape' && !elements.capsuleModal.hidden) closeCapsuleModal();
  if (event.key === 'Escape' && !elements.collabModal.hidden) closeCollabModal();
  if (event.key === 'Escape' && !elements.profilePanelModal.hidden) closeProfilePanel();
  if (event.key === 'Escape' && !elements.playlistModal.hidden) closePlaylistManager();
  if (event.key === 'Escape' && !elements.retrospectiveModal.hidden) closeRetrospectiveModal();
  if (event.key === 'Escape' && !elements.globalRankingModal.hidden) closeGlobalRankingModal();
  if (event.key === 'Escape' && !elements.djModal.hidden) closeDjModal();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  const topmost = [...document.querySelectorAll('.profile-modal-backdrop')].reverse().find((modal) => !modal.hidden);
  const dialog = topmost?.querySelector('[role="dialog"]');
  if (!dialog) return;
  const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((item) => item.getClientRects().length > 0);
  if (!focusable.length) { event.preventDefault(); dialog.focus(); return; }
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
    event.preventDefault();
    first.focus();
  }
});

elements.profileModalClose.addEventListener('click', closeProfileModal);
elements.profileModal.addEventListener('click', (event) => { if (event.target === elements.profileModal) closeProfileModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !elements.profileModal.hidden) closeProfileModal(); });

elements.cassettesOpenButton.addEventListener('click', () => void openCassettesModal());
elements.cassettesModalClose.addEventListener('click', closeCassettesModal);
elements.cassettesModal.addEventListener('click', (event) => {
  if (event.target === elements.cassettesModal) closeCassettesModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !elements.cassettesModal.hidden) closeCassettesModal();
});
elements.cassettesModal.addEventListener('click', (event) => {
  const yearButton = event.target.closest('[data-cassette-year]');
  const favoriteButton = event.target.closest('[data-cassette-favorite]');
  const queueButton = event.target.closest('[data-cassette-queue]');
  const playButton = event.target.closest('[data-cassette-play-year]');
  if (yearButton) {
    selectedCassetteYear = yearButton.dataset.cassetteYear;
    renderCassetteModal();
  } else if (favoriteButton) {
    const track = cassetteCatalog[selectedCassetteYear]?.[Number(favoriteButton.dataset.cassetteFavorite)];
    if (track) void favoriteCassetteTrack(track);
  } else if (queueButton && !queueButton.disabled) {
    const track = cassetteCatalog[selectedCassetteYear]?.[Number(queueButton.dataset.cassetteQueue)];
    if (track) void addCassetteTrackToQueue(track);
  } else if (playButton && !playButton.disabled) {
    void playCassetteYear(playButton.dataset.cassettePlayYear);
  }
});
elements.cassettesTrackList.addEventListener('error', (event) => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.classList.contains('cassette-track-art') && image.dataset.fallback) {
    image.src = image.dataset.fallback;
    delete image.dataset.fallback;
  }
}, true);
// Capa de ano sem arte (ex.: além de 2030) cai na arte reserva, sem imagem quebrada.
elements.cassettesYearPicker.addEventListener('error', (event) => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.dataset.fallback) {
    image.src = image.dataset.fallback;
    delete image.dataset.fallback;
  }
}, true);
elements.cassettesCover.addEventListener('error', () => {
  if (!elements.cassettesCover.src.endsWith(CASSETTE_ARTWORK_FALLBACK.slice(1))) {
    elements.cassettesCover.src = CASSETTE_ARTWORK_FALLBACK;
  }
});

elements.playlistCreateForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  elements.playlistManagerStatus.textContent = 'Criando playlist…';
  try {
    const playlist = await createRitmixelPlaylist(elements.playlistNewTitle.value, elements.playlistNewVisibility.value);
    selectedRitmixelPlaylistId = playlist.playlistId;
    elements.playlistNewTitle.value = '';
    syncClearButton(elements.playlistNewTitle);
    await reloadPlaylists();
    elements.playlistManagerStatus.textContent = `Playlist “${playlist.title}” criada.`;
  } catch (error) { elements.playlistManagerStatus.textContent = error.message || 'Não foi possível criar a playlist.'; }
});
elements.playlistManagerSelect.addEventListener('change', () => {
  selectedRitmixelPlaylistId = elements.playlistManagerSelect.value;
  renderPlaylistManager();
  void hydratePlaylistVideoMetadata(selectedRitmixelPlaylistId);
});
elements.playlistMetadataForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const playlist = selectedPlaylist();
  if (!playlist) return;
  elements.playlistManagerStatus.textContent = 'Salvando alterações…';
  try {
    await updateRitmixelPlaylist(playlist.playlistId, {
      title: playlist.playlistId === 'favorites' ? 'Favoritos' : elements.playlistEditTitle.value,
      visibility: elements.playlistEditVisibility.value,
    });
    await reloadPlaylists();
    elements.playlistManagerStatus.textContent = 'Alterações salvas.';
  } catch (error) { elements.playlistManagerStatus.textContent = error.message || 'Não foi possível salvar.'; }
});
elements.playlistDeleteButton.addEventListener('click', async () => {
  const playlist = selectedPlaylist();
  if (!playlist || playlist.playlistId === 'favorites') return;
  if (!window.confirm(`Apagar a playlist “${playlist.title}” e seus itens?`)) return;
  try {
    await deleteRitmixelPlaylist(playlist.playlistId);
    selectedRitmixelPlaylistId = 'favorites';
    await reloadPlaylists();
    elements.playlistManagerStatus.textContent = 'Playlist apagada.';
  } catch (error) { elements.playlistManagerStatus.textContent = error.message || 'Não foi possível apagar a playlist.'; }
});
elements.playlistAddItemForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const playlist = selectedPlaylist();
  if (!playlist) return;
  try {
    const source = elements.playlistItemLink.value;
    elements.playlistManagerStatus.textContent = 'Buscando título e capa…';
    const metadata = await fetchYouTubeMetadata(source);
    await addRitmixelPlaylistItem(playlist.playlistId, source, metadata || {});
    elements.playlistItemLink.value = '';
    syncClearButton(elements.playlistItemLink);
    await reloadPlaylists();
    elements.playlistManagerStatus.textContent = 'Item adicionado à playlist.';
  } catch (error) { elements.playlistManagerStatus.textContent = error.message || 'Não foi possível adicionar este link.'; }
});
elements.playlistItemList.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-remove-playlist-track]');
  const playlist = selectedPlaylist();
  if (!button || !playlist) return;
  try { await removeRitmixelPlaylistItem(playlist.playlistId, button.dataset.removePlaylistTrack); await reloadPlaylists(); }
  catch (error) { elements.playlistManagerStatus.textContent = error.message || 'Não foi possível remover o item.'; }
});
elements.playlistPlayButton.addEventListener('click', () => void playRitmixelPlaylist(selectedPlaylist()));
elements.savedPlaylistsList.addEventListener('click', async (event) => {
  const play = event.target.closest('[data-play-saved-owner]');
  const remove = event.target.closest('[data-remove-saved]');
  if (play) {
    const playlist = savedPlaylists.find((item) => item.ownerId === play.dataset.playSavedOwner && item.playlistId === play.dataset.playSavedId);
    if (playlist) await playRitmixelPlaylist(playlist);
  } else if (remove) {
    try { await removeSavedRitmixelPlaylist(remove.dataset.removeSaved); await reloadPlaylists(); }
    catch (error) { showToast(error.message || 'Não foi possível remover a playlist salva.', true); }
  }
});
elements.profileModalContent.addEventListener('click', async (event) => {
  const back = event.target.closest('[data-return-to-friends]');
  if (back) {
    closeProfileModal();
    openFriendsModal();
    return;
  }
  const addTrack = event.target.closest('[data-add-public-track]');
  if (addTrack) { void addLink(addTrack.dataset.addPublicTrack); return; }
  const play = event.target.closest('[data-public-play-owner]');
  if (!play) return;
  try {
    const playlists = await loadRitmixelPlaylists(play.dataset.publicPlayOwner);
    const playlist = playlists.find((item) => item.playlistId === play.dataset.publicPlayId);
    if (playlist) await playRitmixelPlaylist(playlist);
    else showToast('Essa playlist não está mais pública.', true);
  } catch (error) { showToast(error.message || 'Não foi possível carregar a playlist.', true); }
});
elements.favoriteCurrentButton.addEventListener('click', async () => {
  const entry = activeEntry();
  if (!entry || !profile || !signedInUser) { showToast('Entre com Google e inicie uma faixa para favoritar.', true); return; }
  const itemKey = youtubeItemKey(entry.source);
  if (itemKey && favoriteItemsLoaded && favoriteItemKeys.has(itemKey)) {
    showToast('Este link já está na playlist Favoritos.');
    return;
  }
  elements.favoriteCurrentButton.disabled = true;
  try {
    const metadata = entry.kind === 'video' ? { title: entry.title, artist: entry.artist, thumbnail: entry.thumbnail } : {};
    await addRitmixelPlaylistItem('favorites', entry.source, metadata);
    if (itemKey) favoriteItemKeys.add(itemKey);
    favoriteItemsLoaded = true;
    renderQueue();
    showToast('Adicionado aos Favoritos.');
  } catch (error) { showToast(error.message || 'Não foi possível adicionar aos Favoritos.', true); }
  finally { renderFavoriteButton(); renderCassetteModal(); }
});

elements.favoriteGenreForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!signedInUser || !profile || isSavingFavoriteGenre) return;

  const userId = signedInUser.uid;
  const selectedGenre = elements.favoriteGenre.value;
  if (!canSaveFavoriteGenre(selectedGenre, profile.favoriteGenre || '', { profileLoaded: true, isSaving: isSavingFavoriteGenre })) {
    syncFavoriteGenreSaveButton(true);
    return;
  }
  isSavingFavoriteGenre = true;
  elements.favoriteGenreStatus.textContent = 'Salvando sua preferência…';
  renderProfile();
  try {
    const favoriteGenre = await saveFavoriteGenre(selectedGenre);
    if (signedInUser?.uid === userId) {
      favoriteGenreDirty = false;
      profile = { ...profile, favoriteGenre };
      elements.favoriteGenreStatus.textContent = 'Preferência salva no seu perfil.';
    }
  } catch (error) {
    console.warn('Não foi possível salvar a preferência.', error);
    const message = 'Não foi possível salvar essa alteração agora. Tente novamente.';
    elements.favoriteGenreStatus.textContent = message;
    showToast(message, true);
  } finally {
    isSavingFavoriteGenre = false;
    renderProfile();
  }
});

elements.favoriteGenre.addEventListener('change', () => {
  elements.favoriteGenreStatus.textContent = '';
  syncFavoriteGenreSaveButton(Boolean(signedInUser && profile));
});

async function refreshRetrospective(year = Number(document.querySelector('#retrospective-year')?.value) || new Date().getFullYear()) {
  const requestId = ++retrospectiveRequestId;
  const status = document.querySelector('#retrospective-status');
  if (!signedInUser || !profile) {
    retrospectiveStats = { videoPlays: 0, distinctVideos: 0, tracks: [], topArtist: null, monthSeconds: Array(12).fill(0), peakMonth: null, dailyListening: [], periodSeconds: { night: 0, morning: 0, afternoon: 0, evening: 0 }, comparison: null };
    if (status) status.textContent = 'Entre com Google para ver sua retrospectiva pessoal.';
    setRetrospectiveState('empty', 'Entre com Google para ver sua retrospectiva pessoal.');
    return;
  }
  const userId = signedInUser.uid;
  const ritmixelId = profile.ritmixelId;
  if (status) status.textContent = 'Carregando seus dados…';
  setRetrospectiveState('loading', 'Carregando seus dados…');
  try {
    const [stats, capsulesOpened] = await Promise.all([
      loadAnnualListeningStats(year),
      loadOpenedCapsulesForYear(year).catch(() => []),
    ]);
    if (requestId !== retrospectiveRequestId || signedInUser?.uid !== userId || profile?.ritmixelId !== ritmixelId) return;
    retrospectiveStats = stats;
    const minutes = Math.floor((Number(profile.listenSecondsByYear?.[String(year)]) || 0) / 60);
    const created = profileDate(profile.createdAt);
    const memberDays = created ? Math.max(0, Math.floor((Date.now() - created.getTime()) / 86400000)) : 0;
    const totalMinutes = Math.floor((Number(profile.listenTotalSeconds) || 0) / 60);
    const hasData = minutes > 0 || Number(retrospectiveStats.videoPlays) > 0 || (retrospectiveStats.tracks || []).length > 0 || Number(retrospectiveStats.radio?.totalSeconds) > 0 || capsulesOpened.length > 0;
    if (!hasData) {
      if (status) status.textContent = `Ainda não há escuta registrada em ${year}.`;
      setRetrospectiveState('empty', `Ainda não há escuta registrada em ${year}. Ouça algumas faixas e volte aqui.`);
      return;
    }
    drawRetrospective({ year, minutes, totalMinutes, memberDays, displayName: profile.displayName || '', vip: isVip(profile), capsulesOpened, ...retrospectiveStats });
    setRetrospectiveState('ready');
    if (status) status.textContent = `Retrospectiva de ${year} atualizada.`;
  } catch (error) {
    if (requestId !== retrospectiveRequestId || signedInUser?.uid !== userId || profile?.ritmixelId !== ritmixelId) return;
    console.warn('Não foi possível carregar a retrospectiva.', error);
    if (status) status.textContent = 'Não foi possível carregar os dados agora. Tente novamente mais tarde.';
    setRetrospectiveState('error', 'Não foi possível carregar sua retrospectiva agora. Tente novamente mais tarde.');
  }
}
document.querySelector('#retrospective-year')?.addEventListener('change', (event) => void refreshRetrospective(Number(event.target.value)));

async function ensureCurrentLegalAcceptance(user, acceptance, sequence) {
  if (hasCurrentLegalAcceptance(acceptance)) return true;
  return new Promise((resolve) => {
    requestRitmixelConsent(() => {
      if (sequence !== authStateSequence || getCurrentUser()?.uid !== user.uid) {
        resolve(false);
        return;
      }
      void saveLegalAcceptance(TERMS_VERSION, PRIVACY_VERSION)
        .then(() => resolve(true))
        .catch((error) => {
          console.warn('Não foi possível salvar o novo aceite legal.', error);
          showToast('Não foi possível registrar seu aceite. Tente novamente.', true);
          resolve(false);
        });
    }, () => resolve(false));
  });
}

startQueueRankingRealtimeSubscriptions();

watchAuth(async (user) => {
  const sequence = ++authStateSequence;
  clearSessionRealtimeSubscriptions();
  signedInUser = user;
  djRoom = null;
  djRoomId = '';
  djRoomSyncing = false;
  currentListeningPublishedKey = '';
  window.clearTimeout(currentListeningPublishTimer);
  profile = null;
  renderDjRoom();
  retrospectiveStats = { videoPlays: 0, distinctVideos: 0, tracks: [], topArtist: null, monthSeconds: Array(12).fill(0), peakMonth: null, dailyListening: [], periodSeconds: { night: 0, morning: 0, afternoon: 0, evening: 0 }, comparison: null };
  void refreshRetrospective();
  profileLoadError = false;
  ownedPlaylists = [];
  savedPlaylists = [];
  ownedPlaylistsLoaded = false;
  savedPlaylistsLoaded = false;
  ownedPlaylistsError = '';
  savedPlaylistsError = '';
  friendProfiles = [];
  friendProfilesLoaded = false;
  friendProfilesError = false;
  friendSuggestionsRequestId += 1;
  friendSuggestions = [];
  friendSuggestionsLoading = false;
  friendSuggestionsError = '';
  friendSuggestionsFriendKey = '';
  friendSearchQuery = '';
  if (elements.friendSearchInput) elements.friendSearchInput.value = '';
  if (elements.friendSearch) elements.friendSearch.hidden = true;
  blockedProfiles = [];
  blockedProfilesKey = '';
  blockedProfilesRequestId += 1;
  elements.warpedVinylModal.hidden = true;
  elements.warpedVinylNav.setAttribute('aria-expanded', 'false');
  syncModalOpenState();
  pendingBlockAction = null;
  blockingUserId = '';
  savingFavoriteFriendIds.clear();
  lastSocialProfileKey = '';
  notifications = [];
  notificationsLoaded = false;
  notificationsError = '';
  favoriteGenreDirty = false;
  favoriteItemKeys = new Set();
  favoriteItemsLoaded = false;
  elements.friendList.innerHTML = '';
  if (elements.friendSuggestions) elements.friendSuggestions.innerHTML = '';
  elements.notificationCount.hidden = true;
  elements.favoriteGenreStatus.textContent = '';
  if (user) elements.queueLoginNotice.hidden = true;
  else enforceVisitorQueueLimit();
  renderAuth();
  renderProfile();
  renderCassetteModal();
  if (!user) void renderNotifications();
  else elements.notificationList.innerHTML = '<p class="notification-empty">Preparando seu perfil…</p>';
  if (user) {
    try {
      const loadedProfile = await loadOrCreateProfile(user);
      if (sequence !== authStateSequence || getCurrentUser()?.uid !== user.uid) return;
      const legalAccepted = await ensureCurrentLegalAcceptance(user, loadedProfile.legalAcceptance, sequence);
      if (sequence !== authStateSequence || getCurrentUser()?.uid !== user.uid) return;
      if (!legalAccepted) {
        showToast('Para continuar usando sua conta, aceite os Termos e a Política de Privacidade atuais.', true);
        await signOutGoogle().catch((error) => console.warn('Não foi possível encerrar a sessão após recusa do aceite.', error));
        return;
      }
      if (getCurrentUser()?.uid === user.uid) {
        profile = loadedProfile;
        setRetrospectiveYearOptions(Object.keys(loadedProfile.listenSecondsByYear || {}));
        void refreshRetrospective();
        startSessionRealtimeSubscriptions(user, loadedProfile, sequence);
        elements.favoriteGenreStatus.textContent = '';
        renderAuth();
        renderProfile();
        const invitedRoomId = extractDjRoomId(window.location.hash);
        if (invitedRoomId.length >= 8 && window.location.hash.toLowerCase().includes('dj-room=')) {
          openDjModal();
          if (!djRoomId) void joinDjRoomFromInput(invitedRoomId);
        } else if (extractDjRoomId(loadedProfile.djRoomId).length >= 8) {
          openDjModal();
          if (!djRoomId) subscribeToDjRoomInApp(extractDjRoomId(loadedProfile.djRoomId));
        }
      }
    } catch (error) {
      if (sequence === authStateSequence && getCurrentUser()?.uid === user.uid) {
        profileLoadError = true;
        elements.notificationList.innerHTML = '<p class="notification-empty">Não foi possível carregar o perfil. Tente novamente mais tarde.</p>';
        elements.favoriteGenreStatus.textContent = error.code === 'profile-identity-unconfirmed'
          ? error.message
          : 'Não foi possível carregar seu perfil agora. Tente novamente.';
        renderProfile();
        showToast(elements.favoriteGenreStatus.textContent, true);
      }
    }
  }
});

elements.profilePhoto.addEventListener('error', () => {
  const photo = profile?.photoURL || DEFAULT_AVATAR;
  if (!photo || elements.profilePhoto.getAttribute('src') === DEFAULT_AVATAR) return;
  failedProfilePhotoUrl = photo;
  elements.profilePhoto.src = DEFAULT_AVATAR;
  elements.profilePhoto.alt = 'Avatar padrão roxo do Ritmixel';
});


// ===== Pacote de recursos =====
const ACHIEVEMENT_ICON_PATHS = {
  play: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.5v7l6-3.5Z"/>',
  repeat: '<path d="M17 3.5 20.5 7 17 10.5"/><path d="M20.5 7H8a4 4 0 0 0-4 4v1"/><path d="m7 20.5-3.5-3.5L7 13.5"/><path d="M3.5 17H16a4 4 0 0 0 4-4v-1"/>',
  flame: '<path d="M12 3c1 3-2 4.5-2 7a2 2 0 0 0 4 0c0-1-.5-1.8-1-2.5 2.3 1.2 4 3.6 4 6.5a5 5 0 0 1-10 0c0-4 3.5-6.5 5-11Z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  'calendar-star': '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="m12 12.8 1 2 2.2.3-1.6 1.6.4 2.2-2-1-2 1 .4-2.2-1.6-1.6 2.2-.3Z"/>',
  headphones: '<path d="M4.5 15v-2.6a7.5 7.5 0 0 1 15 0V15"/><rect x="3.4" y="13.8" width="4" height="6.4" rx="1.8"/><rect x="16.6" y="13.8" width="4" height="6.4" rx="1.8"/>',
  people: '<circle cx="9" cy="8.6" r="3.2"/><path d="M3.4 19.6c.7-3 2.8-4.6 5.6-4.6s4.9 1.6 5.6 4.6"/><path d="M15.6 5.9a3.2 3.2 0 0 1 0 5.5M17.9 15.4c1.6.7 2.6 2.1 3 4.2"/>',
  radio: '<path d="M6.5 10.5 18 4"/><circle cx="18.6" cy="3.6" r="1.1"/><rect x="3.5" y="10" width="17" height="10" rx="2.2"/><circle cx="8.6" cy="15" r="2.4"/><path d="M14.5 13.4h3.4M14.5 16.6h3.4"/>',
  tag: '<path d="M4 4h7l9 9-7 7-9-9Z"/><circle cx="8.5" cy="8.5" r="1.6"/>',
  pin: '<path d="M9 4h6l-1 6 3.5 3.5H6.5L10 10Z"/><path d="M12 13.5V21"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
};
function achievementIconSvg(icon) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ACHIEVEMENT_ICON_PATHS[icon] || ACHIEVEMENT_ICON_PATHS.play}</svg>`;
}
function publicAchievementsHtml(achievementIds) {
  const earned = ACHIEVEMENTS.filter((item) => (achievementIds || []).includes(item.id));
  if (!earned.length) return '<p class="badges-empty">Nenhum selo conquistado ainda.</p>';
  return `<div class="public-achievements">${earned.map((item) => `<span class="public-achievement" title="${escapeHtml(item.description)}">${achievementIconSvg(item.icon)}${escapeHtml(item.name)}</span>`).join('')}</div>`;
}

// --- Atalhos de teclado ---
function renderShortcutsList() {
  if (!elements.shortcutsList) return;
  elements.shortcutsList.innerHTML = KEYBOARD_SHORTCUTS.map((shortcut) => `<li><span>${escapeHtml(shortcut.label)}</span><span class="shortcuts-keys">${shortcut.keys.map((key) => `<kbd>${escapeHtml(key)}</kbd>`).join('')}</span></li>`).join('');
}
function openShortcutsPanel() {
  if (!elements.shortcutsPanel) return;
  elements.shortcutsPanel.hidden = false;
  elements.shortcutsBackdrop.hidden = false;
  elements.shortcutsNav?.setAttribute('aria-expanded', 'true');
  elements.shortcutsClose.focus();
}
function closeShortcutsPanel() {
  if (!elements.shortcutsPanel || elements.shortcutsPanel.hidden) return;
  elements.shortcutsPanel.hidden = true;
  elements.shortcutsBackdrop.hidden = true;
  elements.shortcutsNav?.setAttribute('aria-expanded', 'false');
  restoreNavigationFocus();
}
function anyModalOpen() {
  return [...document.querySelectorAll('.profile-modal-backdrop')].some((modal) => !modal.hidden)
    || (elements.topNav && elements.topNav.getAttribute('aria-hidden') === 'false');
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && elements.shortcutsPanel && !elements.shortcutsPanel.hidden) {
    closeShortcutsPanel();
    return;
  }
  const action = shortcutAction(event, {
    typing: isTypingTarget(event.target),
    modalOpen: anyModalOpen() || (elements.shortcutsPanel && !elements.shortcutsPanel.hidden),
  });
  if (!action) return;
  event.preventDefault();
  if (action === 'play-pause') elements.playButton.click();
  else if (action === 'next') goNext();
  else if (action === 'previous') goPrevious();
  else if (action === 'volume-up' || action === 'volume-down') {
    const next = Math.min(100, Math.max(0, Number(elements.volume.value) + (action === 'volume-up' ? 5 : -5)));
    elements.volume.value = String(next);
    elements.volume.dispatchEvent(new Event('input', { bubbles: true }));
    elements.volume.dispatchEvent(new Event('change', { bubbles: true }));
    announce(`Volume em ${next}%.`);
  } else if (action === 'mute') {
    const current = Number(elements.volume.value);
    if (current > 0) lastVolumeBeforeMute = current;
    elements.volume.value = String(current > 0 ? 0 : (lastVolumeBeforeMute || 70));
    elements.volume.dispatchEvent(new Event('input', { bubbles: true }));
    elements.volume.dispatchEvent(new Event('change', { bubbles: true }));
    announce(current > 0 ? 'Som silenciado.' : `Volume de volta em ${elements.volume.value}%.`);
  } else if (action === 'favorite') {
    if (!elements.favoriteCurrentButton.disabled) elements.favoriteCurrentButton.click();
    else showToast('Entre com Google e escolha uma faixa para favoritar.', true);
  } else if (action === 'queue') {
    document.querySelector('#queue-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (action === 'help') openShortcutsPanel();
});
elements.shortcutsNav?.addEventListener('click', (event) => {
  event.preventDefault();
  openShortcutsPanel();
});
elements.shortcutsClose?.addEventListener('click', closeShortcutsPanel);
elements.shortcutsBackdrop?.addEventListener('click', closeShortcutsPanel);

// --- Surpreenda-me ---
async function surpriseMe() {
  if (isDjListener()) {
    showToast('Na Sala DJ, quem monta a fila é o DJ. Saia da sala para usar o Surpreenda-me.', true);
    return;
  }
  const visitor = !getCurrentUser();
  const room = visitor ? Math.max(0, VISITOR_QUEUE_LIMIT - queue.length) : 8;
  if (room <= 0) {
    showToast(`Sua fila de visitante já tem ${VISITOR_QUEUE_LIMIT} itens. Entre com Google ou tire algo da fila.`, true);
    return;
  }
  elements.surpriseButton.disabled = true;
  elements.surpriseButton.textContent = 'Preparando…';
  try {
    if (!Object.keys(cassetteCatalog).length && !cassetteCatalogLoading) {
      try { cassetteCatalog = await loadCassetteCatalog(); } catch { /* fitas são uma fonte entre outras */ }
    }
    const favorites = ownedPlaylists.find((playlist) => playlist.playlistId === 'favorites')?.items || [];
    const otherPlaylists = ownedPlaylists.filter((playlist) => playlist.playlistId !== 'favorites')
      .flatMap((playlist) => playlist.items || []);
    const historyTracks = (retrospectiveStats.tracks || []).map((track) => ({
      videoId: track.videoId,
      source: track.url || `https://www.youtube.com/watch?v=${track.videoId}`,
      title: track.title,
      artist: track.artist,
    }));
    let globalTop = [];
    try { globalTop = await loadGlobalVideoRanking(String(new Date().getFullYear())); } catch { /* sem Top 10, segue com o resto */ }
    const friendTracks = aggregateFriendsWeeklyTop(friendProfiles, weekKeyFor(), 10);
    const cassetteTracks = Object.values(cassetteCatalog).flatMap((tracks) => (Array.isArray(tracks) ? tracks : [])
      .map((track) => {
        const parsed = parseYouTubeLink(track?.youtube_link || '');
        return parsed?.kind === 'video' ? {
          videoId: parsed.videoId,
          source: track.youtube_link,
          title: track.titulo || '',
          artist: Array.isArray(track.artistas) ? track.artistas.join(', ') : '',
        } : null;
      }).filter(Boolean));
    const genre = profile?.favoriteGenre || '';
    const { tracks } = selectSurpriseTracks({
      pools: [
        { label: 'seus favoritos', tracks: favorites },
        { label: 'o que você mais ouviu', tracks: historyTracks },
        { label: 'suas playlists', tracks: otherPlaylists },
        { label: 'o top dos seus amigos', tracks: friendTracks },
        { label: 'o Top 10', tracks: globalTop.map((track) => ({ ...track, source: `https://www.youtube.com/watch?v=${track.videoId}` })) },
        { label: genre ? `as fitas cassetes (no clima de ${genre})` : 'as fitas cassetes', tracks: cassetteTracks },
      ],
      queue,
      limit: room,
    });
    if (!tracks.length) {
      showToast('Não achei músicas novas para surpreender agora. Favorite algo ou ouça um pouco e tente de novo.', true);
      return;
    }
    surpriseUndoState = { queueIds: queue.map((entry) => entry.queueId), currentQueueId };
    await pauseDjBeforeQueueMutation();
    const added = tracks.map((track) => ({
      queueId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      kind: 'video',
      videoId: track.videoId,
      playlistId: '',
      title: track.title,
      artist: track.artist,
      source: track.source,
      thumbnail: track.thumbnail,
      durationSeconds: 0,
      startSeconds: 0,
      addedAt: Date.now(),
    }));
    queue.push(...added);
    persistQueue();
    renderQueue();
    added.forEach((entry) => void enrichQueueVideo(entry));
    void syncDjQueueIfHost();
    elements.surpriseNote.hidden = false;
    elements.surpriseNoteText.textContent = `${added.length} ${added.length === 1 ? 'música entrou' : 'músicas entraram'} na sua fila.`;
    announce(elements.surpriseNoteText.textContent);
    if (!currentQueueId) void playQueueEntry(added[0].queueId);
  } catch (error) {
    console.warn('Surpreenda-me falhou.', error);
    showToast('Não foi possível montar a fila surpresa agora.', true);
  } finally {
    elements.surpriseButton.disabled = false;
    elements.surpriseButton.textContent = '✦ Surpreenda-me';
  }
}
elements.surpriseButton?.addEventListener('click', () => void surpriseMe());
elements.surpriseUndo?.addEventListener('click', () => {
  if (!surpriseUndoState || isDjListener()) return;
  const keep = new Set(surpriseUndoState.queueIds);
  queue = queue.filter((entry) => keep.has(entry.queueId));
  if (!queue.some((entry) => entry.queueId === currentQueueId)) {
    currentQueueId = surpriseUndoState.currentQueueId && queue.some((entry) => entry.queueId === surpriseUndoState.currentQueueId)
      ? surpriseUndoState.currentQueueId
      : queue[0]?.queueId || null;
  }
  surpriseUndoState = null;
  elements.surpriseNote.hidden = true;
  persistQueue();
  renderQueue();
  void syncDjQueueIfHost();
  showToast('Fila surpresa desfeita.');
  elements.surpriseButton?.focus({ preventScroll: true });
});
elements.surpriseNoteClose?.addEventListener('click', () => {
  surpriseUndoState = null;
  elements.surpriseNote.hidden = true;
  elements.surpriseButton?.focus({ preventScroll: true });
});

// --- Música fixada no Meu perfil; semana e conquistas na aba Minha semana ---
function renderPinnedTrack() {
  if (!elements.pinnedTrackSection) return;
  const loaded = Boolean(signedInUser && profile);
  elements.pinnedTrackSection.hidden = !loaded;
  if (!loaded) return;
  const pinned = sanitizePinnedTrack(profile.pinnedTrack);
  elements.pinnedTrackCard.innerHTML = pinned
    ? pinnedTrackShowcaseHtml(pinned)
    : '<p class="pinned-track-empty"><span class="pinned-track-empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18.5V6l10-2v11.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18.5" r="2.8" fill="currentColor"/><circle cx="16.5" cy="15.5" r="2.8" fill="currentColor"/></svg></span><span>Nenhuma música fixada ainda. Fixe a atual, escolha dos Favoritos ou cole um link.</span></p>';
  elements.pinnedTrackRemove.hidden = !pinned;
  syncPinnedTrackSubmit();
  const entry = activeEntry();
  elements.pinnedTrackCurrent.disabled = !entry || entry.kind !== 'video';
  const favorites = ownedPlaylists.find((playlist) => playlist.playlistId === 'favorites')?.items || [];
  const selected = elements.pinnedTrackFavorites.value;
  elements.pinnedTrackFavorites.innerHTML = '<option value="">Favoritos…</option>' + favorites
    .filter((item) => item.kind === 'video')
    .map((item) => `<option value="${escapeHtml(item.source)}">${escapeHtml(item.title || item.source)}</option>`).join('');
  elements.pinnedTrackFavorites.value = selected;
}
function syncPinnedTrackSubmit() {
  if (!elements.pinnedTrackSubmit || !elements.pinnedTrackLink) return;
  const parsed = parseYouTubeLink(elements.pinnedTrackLink.value.trim());
  elements.pinnedTrackSubmit.disabled = !parsed || parsed.kind !== 'video';
}
elements.pinnedTrackLink?.addEventListener('input', syncPinnedTrackSubmit);
async function pinTrack(track, statusMessage) {
  if (!profile || !signedInUser) return;
  elements.pinnedTrackStatus.textContent = 'Salvando…';
  try {
    let safe = sanitizePinnedTrack(track);
    if (safe && (!safe.title || safe.title === 'Faixa do YouTube' || !safe.artist)) {
      const metadata = await fetchYouTubeMetadata(safe.source).catch(() => null);
      if (metadata) safe = sanitizePinnedTrack({ ...safe, title: metadata.title || safe.title, artist: metadata.artist || safe.artist, thumbnail: metadata.thumbnail || safe.thumbnail });
    }
    profile.pinnedTrack = await savePinnedTrack(safe);
    elements.pinnedTrackStatus.textContent = statusMessage;
    renderPinnedTrack();
    void refreshAchievements();
  } catch (error) {
    elements.pinnedTrackStatus.textContent = error.message || 'Não foi possível fixar agora. Verifique se as regras do Firebase já foram publicadas.';
  }
}
elements.pinnedTrackForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  const parsed = parseYouTubeLink(elements.pinnedTrackLink.value);
  if (!parsed || parsed.kind !== 'video') {
    elements.pinnedTrackStatus.textContent = 'Cole um link válido de vídeo do YouTube.';
    return;
  }
  void pinTrack({ videoId: parsed.videoId, source: elements.pinnedTrackLink.value.trim(), title: '', artist: '' }, 'Música fixada no seu perfil.');
  elements.pinnedTrackLink.value = '';
  syncClearButton(elements.pinnedTrackLink);
  syncPinnedTrackSubmit();
});
elements.pinnedTrackCurrent?.addEventListener('click', () => {
  const entry = activeEntry();
  if (!entry || entry.kind !== 'video') return;
  void pinTrack(entry, 'Música atual fixada no seu perfil.');
});
elements.pinnedTrackFavorites?.addEventListener('change', () => {
  const source = elements.pinnedTrackFavorites.value;
  if (!source) return;
  const item = (ownedPlaylists.find((playlist) => playlist.playlistId === 'favorites')?.items || [])
    .find((favorite) => favorite.source === source);
  if (item) void pinTrack(item, 'Música dos Favoritos fixada no seu perfil.');
  elements.pinnedTrackFavorites.value = '';
});
elements.pinnedTrackRemove?.addEventListener('click', async () => {
  if (!profile) return;
  try {
    profile.pinnedTrack = await savePinnedTrack(null);
    elements.pinnedTrackStatus.textContent = 'Música fixada removida.';
    renderPinnedTrack();
  } catch (error) {
    elements.pinnedTrackStatus.textContent = error.message || 'Não foi possível remover agora.';
  }
});

async function refreshWeeklySummary() {
  if (!elements.weeklySummarySection) return;
  const loaded = Boolean(signedInUser && profile);
  elements.weeklySummarySection.hidden = !loaded;
  if (!loaded) return;
  const requestId = ++weeklySummaryRequestId;
  try {
    const data = await loadWeeklySummary();
    if (requestId !== weeklySummaryRequestId || !profile) return;
    weeklySummaryData = data;
    const current = summarizeWeek({ weekKey: data.weekKey, dailyListening: data.dailyListening, weekly: data.weekly });
    const previous = summarizeWeek({ weekKey: data.previousWeekKey, dailyListening: data.previousDailyListening, weekly: data.previousWeekly });
    const streak = currentStreakDays(data.dailyListening);
    elements.weeklySummaryRange.textContent = `Semana de ${current.label} (segunda a domingo).`;
    if (!current.hasData) {
      elements.weeklySummaryBody.innerHTML = '<p class="weekly-summary-empty">Ainda não há escuta registrada nesta semana. Toque uma música e seu resumo aparece aqui.</p>';
      return;
    }
    const delta = previous.hasData ? current.minutes - previous.minutes : null;
    elements.weeklySummaryBody.innerHTML = `
      <div class="weekly-summary-grid">
        <div class="weekly-summary-stat"><span>Minutos ouvidos</span><strong>${current.minutes} min</strong><small>${delta === null ? 'sem semana passada para comparar' : delta === 0 ? 'igual à semana passada' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} min vs. semana passada`}</small></div>
        <div class="weekly-summary-stat"><span>Reproduções</span><strong>${current.plays}</strong><small>links individuais na semana</small></div>
        <div class="weekly-summary-stat"><span>Dias ativos</span><strong>${current.activeDays}</strong><small>sequência atual: ${streak} ${streak === 1 ? 'dia' : 'dias'}</small></div>
        <div class="weekly-summary-stat"><span>Artista em destaque</span><strong>${escapeHtml(current.topArtist?.name || '—')}</strong><small>${current.topArtist ? `${current.topArtist.count} reproduções` : 'aparece com novas reproduções'}</small></div>
      </div>
      ${current.topTrack ? `<div class="weekly-summary-top"><img src="${escapeHtml(current.topTrack.thumbnail)}" alt="" /><div><small>MÚSICA DA SEMANA</small><strong>${escapeHtml(current.topTrack.title)}</strong><small>${escapeHtml(current.topTrack.artist || 'YouTube')} · ${current.topTrack.count}×</small></div></div>` : ''}`;
  } catch (error) {
    if (requestId !== weeklySummaryRequestId) return;
    console.warn('Não foi possível carregar o resumo da semana.', error);
    elements.weeklySummaryBody.innerHTML = '<p class="weekly-summary-empty">Não foi possível carregar o resumo agora.</p>';
  }
}

async function refreshAchievements() {
  if (!elements.achievementsSection) return;
  const loaded = Boolean(signedInUser && profile);
  elements.achievementsSection.hidden = !loaded;
  if (!loaded) return;
  const requestId = ++achievementsRequestId;
  try {
    const inputs = await loadAchievementInputs();
    if (requestId !== achievementsRequestId || !profile) return;
    const annual = inputs.annual || {};
    const metrics = calculateRetrospectiveMetrics(annual);
    const achievements = deriveAchievements({
      videoPlays: annual.videoPlays,
      distinctVideos: annual.distinctVideos,
      listenTotalSeconds: profile.listenTotalSeconds,
      streakDays: metrics.streakDays,
      hasUsedDjRoom: profile.hasUsedDjRoom || Boolean(djRoomId),
      friendCount: (profile.friends || []).length,
      radioFavoriteCount: inputs.radioFavoriteCount,
      favoriteGenre: profile.favoriteGenre,
      hasPinnedTrack: Boolean(sanitizePinnedTrack(profile.pinnedTrack)),
      earnedIds: profile.achievementIds,
    });
    achievementsData = achievements;
    const earned = achievements.filter((item) => item.earned);
    elements.achievementsSummary.textContent = `${earned.length} de ${achievements.length} conquistas desbloqueadas. Os selos aparecem no seu perfil público.`;
    elements.achievementsGrid.innerHTML = achievements.map((item) => `
      <article class="achievement-card${item.earned ? ' is-earned' : ' is-locked'}">
        <span class="achievement-icon">${achievementIconSvg(item.icon)}</span>
        <div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.description)}</small>
        <small>${item.earned ? 'Conquistado' : `Faltam ${item.remaining} ${escapeHtml(item.unit)} (${item.current}/${item.target})`}</small>
        <div class="achievement-progress" role="img" aria-label="Progresso: ${item.current} de ${item.target}"><i style="width:${Math.min(100, Math.round((item.current / item.target) * 100))}%"></i></div></div>
      </article>`).join('');
    const earnedIds = earned.map((item) => item.id);
    const savedIds = profile.achievementIds || [];
    if (earnedIds.join('|') !== savedIds.join('|')) {
      profile.achievementIds = earnedIds;
      saveAchievementIds(earnedIds).catch((error) => console.warn('Não foi possível publicar os selos.', error));
    }
  } catch (error) {
    if (requestId !== achievementsRequestId) return;
    console.warn('Não foi possível carregar conquistas.', error);
  }
}

function renderFriendsWeeklyTop() {
  if (!elements.friendsWeeklyTopList) return;
  if (!profile) {
    elements.friendsWeeklyTopList.innerHTML = '<p class="friends-weekly-top-empty">Entre com Google para ver o top dos amigos.</p>';
    return;
  }
  const top = aggregateFriendsWeeklyTop(friendProfiles, weekKeyFor(), 5);
  elements.friendsWeeklyTopList.innerHTML = top.length ? top.map((track, index) => `
    <article class="friends-weekly-top-row">
      <span class="friends-weekly-top-rank">${index + 1}</span>
      <img src="${escapeHtml(track.thumbnail)}" alt="" loading="lazy" />
      <span class="friends-weekly-top-copy"><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.artist || 'YouTube')} · ouvido por ${escapeHtml(track.listeners.join(', '))}</small></span>
      <span class="friends-weekly-top-count">${track.count}×</span>
      <button class="friend-queue-button" type="button" data-add-friend-weekly="${escapeHtml(track.source)}">＋ Fila</button>
    </article>`).join('')
    : '<p class="friends-weekly-top-empty">Nenhum amigo publicou o top desta semana ainda. Quando ouvirem música, o ranking aparece aqui.</p>';
}
elements.friendsWeeklyTopList?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-add-friend-weekly]');
  if (button) void addLink(button.dataset.addFriendWeekly);
});

// --- Sugestões de links na Sala DJ ---
function renderDjSuggestions() {
  if (!elements.djSuggestionsList) return;
  const suggestions = djRoom ? djSuggestionList(djRoom) : [];
  const host = isDjHost();
  if (elements.djSuggestionsCount) elements.djSuggestionsCount.textContent = `${suggestions.length}/${DJ_SUGGESTION_LIMIT}`;
  if (elements.djSuggestionForm) elements.djSuggestionForm.hidden = !djRoom || host;
  if (elements.djSuggestionsHostHint) elements.djSuggestionsHostHint.hidden = !djRoom || !host;
  if (elements.djSuggestionSubmit) {
    elements.djSuggestionSubmit.disabled = djSuggestionSaving || suggestions.length >= DJ_SUGGESTION_LIMIT;
    elements.djSuggestionSubmit.textContent = suggestions.length >= DJ_SUGGESTION_LIMIT ? 'Sugestões cheias' : 'Sugerir';
  }
  elements.djSuggestionsList.innerHTML = suggestions.length ? suggestions.map((suggestion) => `
    <article class="dj-suggestion-row">
      <img src="${escapeHtml(suggestion.thumbnail)}" alt="" loading="lazy" />
      <span class="dj-suggestion-main"><strong>${escapeHtml(suggestion.title)}</strong><small>${escapeHtml(suggestion.artist || 'YouTube')} · sugerida por ${escapeHtml(suggestion.suggestedByName)}</small></span>
      <span class="dj-suggestion-actions">
        ${host
          ? `<button class="dj-suggestion-accept" type="button" data-dj-suggestion-accept="${escapeHtml(suggestion.id)}" ${djSuggestionSaving ? 'disabled' : ''}>+ Fila</button><button class="dj-suggestion-ignore" type="button" data-dj-suggestion-ignore="${escapeHtml(suggestion.id)}" ${djSuggestionSaving ? 'disabled' : ''}>Ignorar</button>`
          : suggestion.suggestedBy === profile?.ritmixelId
            ? `<button class="dj-suggestion-withdraw" type="button" data-dj-suggestion-ignore="${escapeHtml(suggestion.id)}" ${djSuggestionSaving ? 'disabled' : ''}>Retirar</button>`
            : '<small>Aguardando o DJ</small>'}
      </span>
    </article>`).join('')
    : '<p class="dj-suggestions-empty">Nenhuma sugestão pendente. Ouvintes podem sugerir até 5 músicas.</p>';
}
elements.djSuggestionForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!djRoomId || djSuggestionSaving) return;
  const parsed = parseYouTubeLink(elements.djSuggestionLink.value);
  if (!parsed || parsed.kind !== 'video') {
    elements.djSuggestionsStatus.textContent = 'Cole um link válido de vídeo do YouTube.';
    return;
  }
  djSuggestionSaving = true;
  renderDjSuggestions();
  try {
    const metadata = await fetchYouTubeMetadata(elements.djSuggestionLink.value.trim()).catch(() => null);
    await suggestDjTrack(djRoomId, {
      videoId: parsed.videoId,
      source: elements.djSuggestionLink.value.trim(),
      title: metadata?.title || '',
      artist: metadata?.artist || '',
      thumbnail: metadata?.thumbnail || '',
    });
    elements.djSuggestionLink.value = '';
    syncClearButton(elements.djSuggestionLink);
    elements.djSuggestionsStatus.textContent = 'Sugestão enviada para o DJ.';
  } catch (error) {
    elements.djSuggestionsStatus.textContent = error.message || 'Não foi possível sugerir agora.';
  } finally {
    djSuggestionSaving = false;
    renderDjSuggestions();
  }
});
elements.djSuggestionsList?.addEventListener('click', async (event) => {
  const accept = event.target.closest('[data-dj-suggestion-accept]');
  const ignore = event.target.closest('[data-dj-suggestion-ignore]');
  if ((!accept && !ignore) || !djRoomId || djSuggestionSaving) return;
  const suggestionId = (accept || ignore).dataset.djSuggestionAccept || (accept || ignore).dataset.djSuggestionIgnore;
  const suggestion = djSuggestionList(djRoom).find((item) => item.id === suggestionId);
  if (!suggestion) return;
  djSuggestionSaving = true;
  renderDjSuggestions();
  try {
    if (accept && isDjHost()) {
      if (queue.some((entry) => entry.videoId === suggestion.videoId)) {
        elements.djSuggestionsStatus.textContent = 'Essa música já está na fila.';
      } else {
        await pauseDjBeforeQueueMutation();
        const entry = {
          queueId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          kind: 'video',
          videoId: suggestion.videoId,
          playlistId: '',
          title: suggestion.title,
          artist: suggestion.artist,
          source: suggestion.source,
          thumbnail: suggestion.thumbnail,
          durationSeconds: 0,
          startSeconds: 0,
          addedAt: Date.now(),
        };
        queue.push(entry);
        persistQueue();
        renderQueue();
        void enrichQueueVideo(entry);
        void syncDjQueueIfHost();
        if (!currentQueueId) void playQueueEntry(entry.queueId);
        elements.djSuggestionsStatus.textContent = `“${suggestion.title}” entrou na fila.`;
      }
    }
    await removeDjSuggestion(djRoomId, suggestionId, accept && isDjHost() ? 'accepted' : ignore && isDjHost() ? 'ignored' : '');
    if (ignore) elements.djSuggestionsStatus.textContent = isDjHost() ? 'Sugestão ignorada.' : 'Sugestão retirada.';
  } catch (error) {
    elements.djSuggestionsStatus.textContent = error.message || 'Não foi possível decidir a sugestão agora.';
  } finally {
    djSuggestionSaving = false;
    renderDjSuggestions();
  }
});

// --- Benefícios VIP: letra sincronizada, modo festa e nome ---
function renderVipFeatureLocks() {
  const vip = isVip(profile);
  const options = vipOptionsVisibility(profile);
  setRetrospectiveVip(options.retrospectiveExtras);
  // Reações exclusivas e estatísticas da sala seguem o perfil em tempo
  // real: ganhar VIP mostra, perder VIP esconde sem recarregar.
  if (djRoom) { renderDjReactions(); renderDjStats(); }
  // Letra e Modo festa só aparecem para VIP: sem badge (ou visitante), os
  // botões somem da fileira, sem espaço vazio. Segue o perfil em tempo
  // real: ganhar VIP mostra, perder VIP esconde e fecha o que estiver aberto.
  const visibility = vipTrackActionsVisibility(profile, window.innerWidth);
  if (elements.vipTrackActions) elements.vipTrackActions.hidden = !visibility.lyrics;
  if (elements.lyricsButton) elements.lyricsButton.hidden = !visibility.lyrics;
  if (elements.partyModeButton) elements.partyModeButton.hidden = !vip;
  if (!vip) {
    if (elements.lyricsPanel && !elements.lyricsPanel.hidden) {
      lyricsRequestToken += 1;
      elements.lyricsPanel.hidden = true;
      elements.lyricsButton?.setAttribute('aria-expanded', 'false');
    }
    if (elements.partyMode && !elements.partyMode.hidden) closePartyMode({ restoreFocus: false });
  }
}

elements.displayNameInput?.addEventListener('input', () => {
  elements.displayNameCount.textContent = `${[...elements.displayNameInput.value].length}/20`;
  syncDisplayNameSaveButton();
});
elements.displayNameForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!isVip(profile)) return;
  const verdict = validateDisplayName(elements.displayNameInput.value);
  if (!verdict.ok) { elements.displayNameStatus.textContent = verdict.reason; return; }
  if (!canSaveDisplayName(verdict.name, profile?.displayName || '', { vip: true, profileLoaded: true, isSaving: isSavingDisplayName })) {
    syncDisplayNameSaveButton();
    return;
  }
  isSavingDisplayName = true;
  syncDisplayNameSaveButton();
  elements.displayNameStatus.textContent = 'Salvando nome…';
  try {
    profile.displayName = await saveDisplayName(verdict.name);
    elements.displayNameStatus.textContent = 'Nome salvo. Ele já aparece no seu perfil e para seus amigos.';
    renderProfile(); renderFriendProfiles(); renderDjRoom();
  } catch (error) {
    elements.displayNameStatus.textContent = error.message || 'Não foi possível salvar o nome.';
  } finally {
    isSavingDisplayName = false;
    syncDisplayNameSaveButton();
  }
});

elements.themeColorPicker?.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-theme-color]');
  if (!button || button.disabled || isSavingThemeColor) return;
  if (!isVip(profile)) return;
  const theme = button.dataset.themeColor;
  if (theme === effectiveThemeColor(profile)) return;
  const previous = effectiveThemeColor(profile);
  isSavingThemeColor = true;
  pendingThemeColor = theme;
  themeColorPickerKey = '';
  applyThemeColor(theme); // troca na hora; se a gravação falhar, volta
  renderThemeColorPicker(true);
  if (elements.themeColorStatus) elements.themeColorStatus.textContent = 'Salvando cor…';
  try {
    profile.themeColor = await saveThemeColor(theme);
    syncThemeFromProfile(profile, signedInUser);
    if (elements.themeColorStatus) elements.themeColorStatus.textContent = 'Cor salva. Ela vale neste e nos outros aparelhos; a rádio continua na cor padrão.';
  } catch (error) {
    applyThemeColor(previous);
    if (elements.themeColorStatus) elements.themeColorStatus.textContent = error.message || 'Não foi possível salvar a cor.';
  } finally {
    isSavingThemeColor = false;
    pendingThemeColor = '';
    themeColorPickerKey = '';
    renderThemeColorPicker(true);
  }
});

const lyricsCache = new Map();
let lyricsLines = [];
let lyricsVideoId = '';
let lyricsActiveIndex = -2;
// Acompanhamento da letra: a rolagem automática acontece SÓ dentro do
// painel (scrollTop do contêiner), nunca na página. Se a pessoa rolar o
// painel manualmente para ler outra parte, o acompanhamento pausa e um
// botão discreto "Acompanhar letra" aparece para retomar.
let lyricsFollowing = true;
let lyricsFollowButton = null;
// Anúncio antes da faixa: a letra espera a música começar. O tempo do
// anúncio nunca destaca linha, e se o relógio do player continuar
// contando depois dele, o deslocamento é descontado da sincronia.
let lyricsWaitingForTrack = false;
let lyricsLastAdTime = 0;
let lyricsClockOffset = 0;
let lyricsOffsetVideoId = '';

function resetLyricsAdWait() {
  lyricsWaitingForTrack = false;
  lyricsLastAdTime = 0;
  lyricsClockOffset = 0;
  lyricsOffsetVideoId = '';
  elements.lyricsLines?.classList.remove('is-waiting');
}

function lyricsAdActive(entry, player) {
  const playerVideoId = getCurrentVideoData(player)?.video_id || '';
  return isLyricsAdState({ playbackState, entryVideoId: entry?.videoId || '', playerVideoId });
}

function setLyricsFollowing(following) {
  lyricsFollowing = following;
  if (lyricsFollowButton) lyricsFollowButton.hidden = following;
}

function ensureLyricsFollowButton() {
  if (lyricsFollowButton || !elements.lyricsPanel) return lyricsFollowButton;
  lyricsFollowButton = document.createElement('button');
  lyricsFollowButton.type = 'button';
  lyricsFollowButton.className = 'lyrics-follow-button';
  lyricsFollowButton.textContent = 'Acompanhar letra';
  lyricsFollowButton.hidden = true;
  lyricsFollowButton.addEventListener('click', () => {
    setLyricsFollowing(true);
    updateLyricsHighlight(true);
  });
  elements.lyricsPanel.append(lyricsFollowButton);
  return lyricsFollowButton;
}

function pauseLyricsFollowing() {
  if (!lyricsFollowing || !lyricsLines.length) return;
  ensureLyricsFollowButton();
  setLyricsFollowing(false);
}

// Rola apenas o contêiner da letra até centralizar a linha atual. Nada de
// scrollIntoView aqui: ele rola todos os ancestrais, inclusive a página,
// e puxava a tela do usuário até o painel a cada troca de linha.
function scrollLyricsLineIntoPanel(node) {
  const container = elements.lyricsLines;
  if (!container || !node) return;
  const containerRect = container.getBoundingClientRect();
  const nodeRect = node.getBoundingClientRect();
  const top = container.scrollTop
    + (nodeRect.top - containerRect.top)
    - (container.clientHeight - nodeRect.height) / 2;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  container.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? 'auto' : 'smooth' });
}

async function fetchLyricsCandidate(url, query) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    return selectLyricsCandidate(data, query);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function fetchLyrics(entry) {
  const { trackName, artistName } = cleanLyricsQuery(entry?.title, entry?.artist);
  if (!trackName || !entry?.videoId) return null;
  const durationSeconds = Number(entry.durationSeconds) || 0;
  const query = { trackName, artistName, durationSeconds };
  // Cache amarrado ao vídeo (não só título/artista): outra faixa com nome
  // parecido nunca reaproveita a letra errada.
  const key = `${entry.videoId}|${artistName}|${trackName}|${Math.round(durationSeconds)}`.toLowerCase();
  if (lyricsCache.has(key)) return lyricsCache.get(key);
  const params = new URLSearchParams({ track_name: trackName });
  if (artistName) params.set('artist_name', artistName);
  if (durationSeconds > 0) params.set('duration', String(Math.round(durationSeconds)));
  let candidate = await fetchLyricsCandidate(`https://lrclib.net/api/get?${params}`, query);
  if (!candidate) {
    // Busca alternativa uma vez; o candidato ainda precisa passar no
    // casamento rigoroso de título/artista/duração.
    const searchParams = new URLSearchParams({ track_name: trackName });
    if (artistName) searchParams.set('artist_name', artistName);
    candidate = await fetchLyricsCandidate(`https://lrclib.net/api/search?${searchParams}`, query);
  }
  const lines = candidate ? parseLrc(candidate.syncedLyrics || '') : [];
  const result = lines.length
    ? { videoId: entry.videoId, lines, trackName: candidate.trackName || trackName, artistName: candidate.artistName || artistName }
    : null;
  // Só letra validada entra no cache; "não encontrada" pode tentar de novo
  // quando os metadados da faixa melhorarem.
  if (result) lyricsCache.set(key, result);
  return result;
}

function clearLyricsPanel(message = '') {
  lyricsLines = [];
  lyricsActiveIndex = -2;
  resetLyricsAdWait();
  setLyricsFollowing(true);
  if (elements.lyricsLines) elements.lyricsLines.innerHTML = '';
  if (message && elements.lyricsStatus) elements.lyricsStatus.textContent = message;
}

function renderLyricsLines() {
  elements.lyricsLines.innerHTML = lyricsLines.map((line, index) =>
    `<button class="lyrics-line" type="button" data-lyric-index="${index}" data-lyric-time="${line.time}">${escapeHtml(line.text || '♪')}</button>`).join('');
  lyricsActiveIndex = -2;
  setLyricsFollowing(true);
  updateLyricsHighlight(true);
}

function updateLyricsHighlight(force = false) {
  if (!lyricsLines.length || elements.lyricsPanel.hidden) return;
  const entry = activeEntry();
  if (!entry?.videoId || entry.videoId !== lyricsVideoId) return;
  const player = getPlayer();
  const current = Number(player?.getCurrentTime?.() || 0);
  if (lyricsAdActive(entry, player)) {
    // Anúncio tocando: a música ainda não começou, então nenhuma linha
    // destaca e o tempo do anúncio não entra na sincronia.
    lyricsWaitingForTrack = true;
    lyricsLastAdTime = current;
    lyricsActiveIndex = -1;
    elements.lyricsLines.classList.add('is-waiting');
    elements.lyricsLines.querySelectorAll('.lyrics-line.is-current')
      .forEach((node) => node.classList.remove('is-current'));
    if (elements.lyricsStatus) elements.lyricsStatus.textContent = 'Aguardando a música começar…';
    return;
  }
  if (lyricsWaitingForTrack) {
    // A faixa de verdade começou: desconta o anúncio se o relógio do
    // player tiver continuado contando, para não pular versos.
    lyricsClockOffset = lyricsAdOffsetSeconds({ lastAdTime: lyricsLastAdTime, currentTime: current });
    lyricsOffsetVideoId = entry.videoId;
    lyricsWaitingForTrack = false;
    lyricsLastAdTime = 0;
    elements.lyricsLines.classList.remove('is-waiting');
    if (elements.lyricsStatus) elements.lyricsStatus.textContent = 'Toque numa linha para ir até ela.';
    force = true;
  }
  const offset = lyricsOffsetVideoId === entry.videoId ? lyricsClockOffset : 0;
  const index = currentLyricIndex(lyricsLines, lyricsSyncTime(current, offset));
  if (!force && index === lyricsActiveIndex) return;
  lyricsActiveIndex = index;
  elements.lyricsLines.querySelectorAll('.lyrics-line').forEach((node, i) => {
    node.classList.toggle('is-current', i === index);
    if (i === index && lyricsFollowing) scrollLyricsLineIntoPanel(node);
  });
}

async function openLyrics() {
  if (!isVip(profile)) return;
  const entry = activeEntry();
  const token = ++lyricsRequestToken;
  elements.lyricsPanel.hidden = false;
  elements.lyricsButton.setAttribute('aria-expanded', 'true');
  if (!entry || entry.kind !== 'video' || !entry.videoId) {
    lyricsVideoId = '';
    elements.lyricsTitle.textContent = 'Letra da música';
    clearLyricsPanel('Dê play numa música para ver a letra sincronizada.');
    return;
  }
  const request = { token, videoId: entry.videoId };
  lyricsVideoId = entry.videoId;
  elements.lyricsTitle.textContent = entry.title || 'Letra da música';
  const stillCurrent = () => shouldApplyLyricsResponse(request, {
    token: lyricsRequestToken,
    videoId: activeEntry()?.videoId || '',
    panelOpen: !elements.lyricsPanel.hidden,
    vip: isVip(profile),
  });
  // Reabrir na mesma faixa reaproveita a letra já validada dela.
  const cached = [...lyricsCache.values()].find((result) => result?.videoId === entry.videoId);
  if (cached?.lines?.length) {
    lyricsLines = cached.lines;
    elements.lyricsStatus.textContent = 'Toque numa linha para ir até ela.';
    renderLyricsLines();
    return;
  }
  clearLyricsPanel('Buscando letra…');
  const result = await fetchLyrics(entry);
  // Resposta atrasada de outra faixa é descartada: nunca sobrescreve a
  // letra (nem o título) da música que está tocando agora.
  if (!stillCurrent()) return;
  if (!result?.lines?.length) {
    clearLyricsPanel('Letra não encontrada para esta música.');
    return;
  }
  lyricsLines = result.lines;
  lyricsVideoId = entry.videoId;
  elements.lyricsTitle.textContent = entry.title || 'Letra da música';
  elements.lyricsStatus.textContent = 'Toque numa linha para ir até ela.';
  renderLyricsLines();
}

function closeLyricsPanel() {
  lyricsRequestToken += 1;
  elements.lyricsPanel.hidden = true;
  elements.lyricsButton.setAttribute('aria-expanded', 'false');
}

elements.lyricsButton?.addEventListener('click', () => {
  if (!elements.lyricsPanel.hidden) {
    closeLyricsPanel();
    return;
  }
  void openLyrics();
});
elements.lyricsClose?.addEventListener('click', () => {
  closeLyricsPanel();
  // preventScroll: devolver o foco sem puxar a página de volta.
  elements.lyricsButton.focus({ preventScroll: true });
});
// Rolar o painel na mão pausa o acompanhamento automático: a letra para
// de se mexer enquanto a pessoa lê outra parte, e o botão "Acompanhar
// letra" retoma. Rolar a página não pausa nada.
elements.lyricsLines?.addEventListener('wheel', pauseLyricsFollowing, { passive: true });
elements.lyricsLines?.addEventListener('touchmove', pauseLyricsFollowing, { passive: true });
elements.lyricsLines?.addEventListener('keydown', (event) => {
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)
    && !event.target.closest?.('[data-lyric-time]')) pauseLyricsFollowing();
});
elements.lyricsLines?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-lyric-time]');
  const entry = activeEntry();
  if (!button || !entry?.videoId || entry.videoId !== lyricsVideoId) return;
  const player = getPlayer();
  const playerVideoId = getCurrentVideoData(player)?.video_id || '';
  if (!canSeekLyrics({ playbackState, entryVideoId: entry.videoId, playerVideoId })) {
    // Durante o anúncio, tocar numa linha não busca tempo errado.
    if (elements.lyricsStatus) elements.lyricsStatus.textContent = 'Aguardando a música começar…';
    return;
  }
  const offset = lyricsOffsetVideoId === entry.videoId ? lyricsClockOffset : 0;
  if (player?.seekTo) player.seekTo(Number(button.dataset.lyricTime) + offset, true);
  // Tocar numa linha retoma o acompanhamento automático.
  setLyricsFollowing(true);
  window.setTimeout(() => updateLyricsHighlight(true), 350);
});
window.setInterval(() => {
  updateLyricsHighlight();
  if (!elements.partyMode.hidden) renderPartyMode();
  // Música trocou com a letra aberta: limpa a anterior na hora e busca a
  // nova, amarrada ao videoId dela.
  if (!elements.lyricsPanel.hidden && isVip(profile)) {
    const entry = activeEntry();
    if (entry?.kind === 'video' && entry.videoId && entry.videoId !== lyricsVideoId) {
      lyricsVideoId = entry.videoId;
      elements.lyricsTitle.textContent = entry.title || 'Letra da música';
      clearLyricsPanel('Buscando letra…');
      void openLyrics();
    } else if (!entry || entry.kind !== 'video') {
      lyricsVideoId = '';
      elements.lyricsTitle.textContent = 'Letra da música';
      clearLyricsPanel('Dê play numa música para ver a letra sincronizada.');
    }
  }
}, 700);

// Modo festa: só telas grandes (CSS esconde o botão abaixo de 1024px).
let partyClockTimer = 0;
function renderPartyMode() {
  const entry = activeEntry();
  elements.partyTitle.textContent = entry?.title || 'Nada tocando';
  elements.partyArtist.textContent = entry?.artist || '';
  elements.partyCover.src = entry?.thumbnail
    || (entry?.videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(entry.videoId)}/hqdefault.jpg` : './assets/cade-a-musica.webp');
  const index = queue.findIndex((item) => item.queueId === entry?.queueId);
  const next = queue.slice(index + 1, index + 6);
  elements.partyQueue.innerHTML = next.length
    ? next.map((item) => `<li><strong>${escapeHtml(item.title || 'Faixa do YouTube')}</strong><small>${escapeHtml(item.artist || '')}</small></li>`).join('')
    : '<li><strong>Fim da fila</strong><small>Adicione mais músicas para a festa continuar.</small></li>';
  elements.partyClock.textContent = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date());
}
async function openPartyMode() {
  if (!isVip(profile)) return;
  elements.partyMode.hidden = false;
  renderPartyMode();
  partyClockTimer = window.setInterval(renderPartyMode, 15000);
  try { await elements.partyMode.requestFullscreen?.(); } catch { /* tela cheia é bônus */ }
  elements.partyClose.focus();
}
function closePartyMode({ restoreFocus = true } = {}) {
  elements.partyMode.hidden = true;
  window.clearInterval(partyClockTimer);
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  if (restoreFocus && !elements.partyModeButton.hidden) elements.partyModeButton.focus();
}
elements.partyModeButton?.addEventListener('click', () => void openPartyMode());
elements.partyClose?.addEventListener('click', closePartyMode);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !elements.partyMode.hidden) closePartyMode();
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && !elements.partyMode.hidden) {
    elements.partyMode.hidden = true;
    window.clearInterval(partyClockTimer);
  }
});
renderVipFeatureLocks();


const clearableInputObserver = new MutationObserver((records) => {
  records.forEach((record) => {
    if (record.type === 'attributes') {
      if (record.target instanceof HTMLInputElement || record.target instanceof HTMLTextAreaElement) {
        syncClearButton(record.target);
      }
      return;
    }
    record.addedNodes.forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) initializeClearableInputs(node);
    });
  });
});
clearableInputObserver.observe(document.body, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ['disabled', 'readonly'],
});
document.addEventListener('reset', (event) => queueMicrotask(() => initializeClearableInputs(event.target)));
initFourFeatures({
  getProfile: () => profile,
  getFriends: () => friendProfiles,
  getCurrentTrack: () => {
    const entry = queue.find((item) => item.queueId === playerQueueId) || activeEntry();
    return entry?.kind === 'video' ? entry : null;
  },
  addTracks: (tracks, options) => void addFeatureTracksToQueue(tracks, options),
  showToast,
  requestLogin: () => elements.profileLogin.click(),
  getCassetteCatalog: async () => { await cassetteCatalogPromise; return cassetteCatalog; },
});
populateFavoriteGenreOptions();
initializeClearableInputs();
renderShortcutsList();
renderFriendsWeeklyTop();
renderDjSuggestions();
renderInitialQueue();
setArtistVisual([], '');
if (!currentQueueId) setPlaybackState('idle');
window.addEventListener('pagehide', () => persistPlaybackState(true));

window.setInterval(() => {
  const player = getPlayer();
  if (!playerReady || !player) return;
  try {
    if (listeningStartedAt) {
      renderListeningStats();
      if (Date.now() - listeningLastSyncAt >= 30000) void flushListeningSeconds();
    }
    // Sincroniza volume alterado dentro do player incorporado.
    if (document.activeElement !== elements.volume && typeof player.getVolume === 'function') {
      const playerVolume = Math.round(Number(player.getVolume()));
      if (Number.isFinite(playerVolume) && Math.abs(playerVolume - Number(elements.volume.value)) > 1) {
        syncVolumeUi(playerVolume);
        persistPlaybackState();
      }
    }
    const entry = activeEntry();
    const loadedEntry = queue.find((item) => item.queueId === playerQueueId) || null;
    const videoData = typeof player.getVideoData === 'function' ? player.getVideoData() : {};
    const matchesQueue = loadedEntry && (loadedEntry.kind !== 'video' || !videoData.video_id || videoData.video_id === loadedEntry.videoId);
    if (!entry || !matchesQueue || playbackState === 'ad' || playbackState === 'idle' || playbackState === 'error') return;
    const duration = player.getDuration() || 0;
    const current = player.getCurrentTime() || 0;
    if (entry.kind === 'video' && duration > 0 && !entry.durationSeconds) {
      entry.durationSeconds = Math.round(duration);
      persistQueue();
      renderQueue();
    }
    if (!isSeeking && duration > 0) {
      const position = Math.min(1000, Math.max(0, Math.round((current / duration) * 1000)));
      elements.seek.value = String(position);
      elements.seek.style.background = `linear-gradient(90deg, var(--theme) ${position / 10}%, #595376 ${position / 10}%)`;
      elements.seek.setAttribute('aria-valuetext', `${formatTime(current)} de ${formatTime(duration)}`);
    }
    if (!isSeeking) elements.currentTime.textContent = formatTime(current);
    elements.duration.textContent = formatTime(duration);
    updatePlaylistProgress();
    if (playbackState === 'playing') persistPlaybackState(false, current);
  } catch {
    // O player pode ainda estar sendo inicializado entre dois ciclos.
  }
}, 600);
