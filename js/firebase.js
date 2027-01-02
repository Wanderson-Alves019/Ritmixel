import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteField,
  arrayRemove,
  doc,
  deleteDoc,
  FieldPath,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  where,
  getDocs,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';
import { parseYouTubeLink } from './youtube-player.js?v=20270102-1';
import { buildAnnualListeningComparison, splitListeningInterval } from './listening-interval.js?v=20270102-1';
import { hasCurrentGlobalRankingConsent, isValidGlobalRankingYear, isValidGlobalVideoId, normalizeGlobalRankingTrack } from './global-ranking.js?v=20270102-1';
import {
  CUSTOM_PLAYLIST_SLOTS as ALL_CUSTOM_PLAYLIST_SLOTS,
  MAX_CUSTOM_PLAYLISTS,
  canAddPlaylistItem,
  getNewCustomPlaylistSlot,
  getPlaylistItemLimit,
} from './playlist-policy.js?v=20270102-1';
import { serializeCurrentListening, isInvisibleMode } from './current-listening.js?v=20270102-1';
import { isFavoriteGenre } from './favorite-genres.js?v=20270102-1';
import { acceptsFriendRequests, canSendFriendRequest, canViewProfile, hasBlockedUser, removeFriendId, sanitizeRitmixelIdList, MAX_BLOCKED_USERS, MAX_FAVORITE_FRIENDS } from './friendship-policy.js?v=20270102-1';
import { canJoinDjRoom, canUseDjReaction, djRoomLimit, djRoomLimitForHost, isDjReactionType, pruneDjQueueReactions, removedDjQueueReactionKeys, sanitizeDjListening, sanitizeDjRoomStats } from './dj-room-policy.js?v=20270102-1';
import { effectiveAvatar, isSpecialAvatarId, isThemeColor, isVip, needsAvatarReset, sanitizeThemeColor, sortSuggestionsVipFirst, validateDisplayName } from './vip-policy.js?v=20270102-1';
export { isVip, effectiveAvatar };
import { canSuggestDjTrack, sanitizeAchievementIds, sanitizeDjSuggestions, sanitizePinnedTrack, sanitizeRadioStats, sanitizeWeeklyTop, weekKeyFor } from './features-policy.js?v=20270102-1';
import { decideProfileIdentity, isRitmixelId, profileIdentityError } from './profile-identity-policy.js?v=20270102-1';
import { cleanMetadataText, mergeDjQueueMetadata } from './metadata-policy.js?v=20270102-1';
import { CAPSULE_PENDING_LIMIT_PER_PAIR, CAPSULE_PENDING_RECEIVED_LIMIT, canDeleteCollabTape, capsuleCreationDecision, capsuleOpensAt, capsuleSlotId, collabEntrySlotId, collabTapeDeletionEntryIds, freeCollabSlot, sanitizeFeatureTrack, sanitizePassportSummary, sanitizeVinylShelf, validateCapsuleMessage } from './social-features-policy.js?v=20270102-1';

const firebaseConfig = {
  apiKey: 'AIzaSyDu5arPn3cIcwePvPFQRC6ov2yVIEQEmr8',
  authDomain: 'cavaleiro-1812e.firebaseapp.com',
  projectId: 'cavaleiro-1812e',
  storageBucket: 'cavaleiro-1812e.firebasestorage.app',
  messagingSenderId: '215768049379',
  appId: '1:215768049379:web:401c17b8eb1a26831687d6',
  measurementId: 'G-5QHC9WL3M3',
};

const PROFILE_BADGES = new Set(['ouvinte', 'artista', 'staff', 'vip']);
const RITMIXEL_ID_PATTERN = /^RIT-[2-9A-HJ-NP-Z]{6}$/;
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
const userDoc = (ritmixelId) => doc(db, 'users', ritmixelId);
const authIndexDoc = (uid) => doc(db, 'authUserIndex', uid);
const requestDoc = (requestId) => doc(db, 'friendRequests', requestId);
const notificationCollection = () => collection(db, 'notifications');
const REQUESTS = 'friendRequests';
const NOTIFICATIONS = 'notifications';


export const DEFAULT_AVATAR = './assets/avatars/maguinho_roxo.png';
// Maguinhos organizados por famílias de cor semelhantes (degradê):
// vermelhos/terrosos, laranjas, amarelos, verdes, azuis, roxos, rosas e neutros.
// IDs e URLs antigos intactos; os novos são SVG de texto com WebP embutido.
export const AVATARS = [
  { id: 'vermelho', name: 'Vermelho', url: './assets/avatars/maguinho_vermelho.png' },
  { id: 'coral', name: 'Coral', url: './assets/avatars/maguinho_coral.svg' },
  { id: 'terracota', name: 'Terracota', url: './assets/avatars/maguinho_terracota.svg' },
  { id: 'salmao', name: 'Salmão', url: './assets/avatars/maguinho_salmao.png' },
  { id: 'marrom', name: 'Marrom', url: './assets/avatars/maguinho_marrom.png' },
  { id: 'caramelo', name: 'Caramelo', url: './assets/avatars/maguinho_caramelo.svg' },
  { id: 'laranja', name: 'Laranja', url: './assets/avatars/maguinho_laranja.png' },
  { id: 'pessego', name: 'Pêssego', url: './assets/avatars/maguinho_pessego.svg' },
  { id: 'amarelo', name: 'Amarelo dourado', url: './assets/avatars/maguinho_amarelo_dourado.png' },
  { id: 'amarelo-claro', name: 'Amarelo claro', url: './assets/avatars/maguinho_amarelo_claro.svg' },
  { id: 'oliva', name: 'Oliva', url: './assets/avatars/maguinho_oliva.svg' },
  { id: 'verdelimao', name: 'Verde-limão', url: './assets/avatars/maguinho_verde_limao.png' },
  { id: 'verde', name: 'Verde', url: './assets/avatars/maguinho_verde.png' },
  { id: 'verde-escuro', name: 'Verde escuro', url: './assets/avatars/maguinho_verde_escuro.svg' },
  { id: 'menta', name: 'Menta', url: './assets/avatars/maguinho_menta.png' },
  { id: 'ciano', name: 'Ciano', url: './assets/avatars/maguinho_ciano.png' },
  { id: 'celeste', name: 'Celeste', url: './assets/avatars/maguinho_celeste.svg' },
  { id: 'azul', name: 'Azul', url: './assets/avatars/maguinho_azul.png' },
  { id: 'azulmarinho', name: 'Azul-marinho', url: './assets/avatars/maguinho_azul_marinho.png' },
  { id: 'anil', name: 'Anil', url: './assets/avatars/maguinho_anil.svg' },
  { id: 'lavanda', name: 'Lavanda', url: './assets/avatars/maguinho_lavanda.png' },
  { id: 'roxo', name: 'Roxo', url: DEFAULT_AVATAR },
  { id: 'fucsia', name: 'Fúcsia', url: './assets/avatars/maguinho_fucsia.svg' },
  { id: 'rosa', name: 'Rosa', url: './assets/avatars/maguinho_rosa.png' },
  { id: 'rosa-claro', name: 'Rosa claro', url: './assets/avatars/maguinho_rosa_claro.svg' },
  { id: 'vinho', name: 'Vinho', url: './assets/avatars/maguinho_vinho.png' },
  { id: 'bege', name: 'Bege', url: './assets/avatars/maguinho_bege.svg' },
  { id: 'branco', name: 'Branco', url: './assets/avatars/maguinho_branco.png' },
  { id: 'cinza', name: 'Cinza', url: './assets/avatars/maguinho_cinza.png' },
  { id: 'preto', name: 'Preto', url: './assets/avatars/maguinho_preto.png' },
  // Maguinhos especiais: só quem tem a badge vip escolhe e exibe.
  { id: 'especial-galaxia', name: 'Galáxia', url: './assets/avatars/maguinho_especial_galaxia.svg', vip: true },
  { id: 'especial-holografico', name: 'Holográfico', url: './assets/avatars/maguinho_especial_holografico.svg', vip: true },
  { id: 'especial-neon', name: 'Neon', url: './assets/avatars/maguinho_especial_neon.svg', vip: true },
  { id: 'especial-rei-azul', name: 'Rei azul', url: './assets/avatars/maguinho_especial_rei_roupa_azul.svg', vip: true },
  { id: 'especial-rei-druida', name: 'Rei druida', url: './assets/avatars/maguinho_especial_rei_roupa_druida.svg', vip: true },
  { id: 'especial-rei-natal', name: 'Rei natalino', url: './assets/avatars/maguinho_especial_rei_roupa_natal.svg', vip: true },
  { id: 'especial-rei-pirata', name: 'Rei pirata', url: './assets/avatars/maguinho_especial_rei_roupa_pirata.svg', vip: true },
  { id: 'especial-rei-sombria', name: 'Rei sombrio', url: './assets/avatars/maguinho_especial_rei_roupa_sombria.svg', vip: true },
  { id: 'especial-rei-vermelho', name: 'Rei vermelho', url: './assets/avatars/maguinho_especial_rei_vermelho.svg', vip: true },
  { id: 'especial-rei-solar', name: 'Rei solar', url: './assets/avatars/maguinho_especial_rei_solar.svg', vip: true },
  { id: 'especial-rei-mares', name: 'Rei dos mares', url: './assets/avatars/maguinho_especial_rei_mares.svg', vip: true },
];
export const SPECIAL_AVATARS = AVATARS.filter((avatar) => avatar.vip);
export const COMMON_AVATARS = AVATARS.filter((avatar) => !avatar.vip);

export function getCurrentUser() { return auth.currentUser; }
export function watchAuth(callback) { return onAuthStateChanged(auth, callback); }
export function signInWithGoogle() { return signInWithPopup(auth, googleProvider); }
export function signOutGoogle() { return signOut(auth); }

function makeShortId() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `RIT-${Array.from(bytes, (byte) => chars[byte % chars.length]).join('')}`;
}

function serializeProfile(data, user, ritmixelId) {
  const safeFriends = Array.isArray(data.friends)
    ? data.friends.filter((id) => typeof id === 'string' && RITMIXEL_ID_PATTERN.test(id))
    : [];
  return {
    ritmixelId,
    // O e-mail vem da sessão Google, não do documento público users/{ritmixelId}.
    email: user.email || '',
    displayName: data.displayName || user.displayName || 'Ouvinte Ritmixel',
    // Especial sem badge vip exibe o padrão na hora, sem esperar gravação.
    photoURL: effectiveAvatar(data, AVATARS).url,
    avatarId: effectiveAvatar(data, AVATARS).id,
    badgeIds: Array.isArray(data.badgeIds)
      ? [...new Set(data.badgeIds.filter((id) => typeof id === 'string' && PROFILE_BADGES.has(id)))]
      : ['ouvinte'],
    friends: [...new Set(safeFriends)],
    listenSecondsByYear: data.listenSecondsByYear && typeof data.listenSecondsByYear === 'object' ? data.listenSecondsByYear : {},
    listenTotalSeconds: Number(data.listenTotalSeconds) || 0,
    djRoomId: typeof data.djRoomId === 'string' ? data.djRoomId : '',
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
    favoriteGenre: isFavoriteGenre(data.favoriteGenre) ? data.favoriteGenre : '',
    themeColor: sanitizeThemeColor(data.themeColor),
    acceptFriendRequests: acceptsFriendRequests(data),
    blockedUsers: sanitizeRitmixelIdList(data.blockedUsers, MAX_BLOCKED_USERS),
    favoriteFriendIds: sanitizeRitmixelIdList(data.favoriteFriendIds, MAX_FAVORITE_FRIENDS),
    invisibleMode: isInvisibleMode(data),
    pinnedTrack: sanitizePinnedTrack(data.pinnedTrack),
    weeklyTop: sanitizeWeeklyTop(data.weeklyTop, ''),
    achievementIds: sanitizeAchievementIds(data.achievementIds),
    hasUsedDjRoom: data.hasUsedDjRoom === true || Boolean(data.djRoomId),
    currentListening: serializeCurrentListening(data.currentListening),
    vinylShelf: sanitizeVinylShelf(data.vinylShelf),
    passportSummary: sanitizePassportSummary(data.passportSummary),
  };
}

const profileLoadPromises = new Map();

async function getMyRitmixelId(user = getCurrentUser()) {
  if (!user) throw new Error('Entre com Google para acessar seu perfil.');
  try {
    const snapshot = await getDocFromServer(authIndexDoc(user.uid));
    const id = snapshot.exists() ? snapshot.data().ritmixelId : '';
    if (isRitmixelId(id)) return id;
  } catch (error) {
    throw profileIdentityError(error);
  }
  // Índice ausente/inválido não é sentença de conta nova: a recuperação
  // completa relê do servidor, tenta o legado e só então cria, atomicamente.
  const profile = await loadOrCreateProfile(user);
  return profile.ritmixelId;
}

function profileDocument(data, ritmixelId, user) {
  const badgeIds = Array.isArray(data.badgeIds)
    ? [...new Set(data.badgeIds.filter((id) => PROFILE_BADGES.has(id)))]
    : [];
  const avatar = effectiveAvatar({ ...data, badgeIds }, AVATARS);
  return {
    ritmixelId,
    displayName: data.displayName || user.displayName || 'Ouvinte Ritmixel',
    photoURL: avatar.url,
    avatarId: avatar.id,
    badgeIds: ['ouvinte'], // cliente nunca concede badge; VIP é manual no console
    friends: Array.isArray(data.friends)
      ? [...new Set(data.friends.filter((id) => isRitmixelId(id)))]
      : [],
    listenSecondsByYear: data.listenSecondsByYear && typeof data.listenSecondsByYear === 'object' ? data.listenSecondsByYear : {},
    listenTotalSeconds: Number(data.listenTotalSeconds) || 0,
    // djRoomId fica fora da criação: não está na lista de campos permitidos
    // pelas regras versionadas e fazia a gravação do perfil falhar depois de
    // o índice já ter sido gravado. A leitura continua aceitando o campo.
    createdAt: data.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
    favoriteGenre: isFavoriteGenre(data.favoriteGenre) ? data.favoriteGenre : '',
    acceptFriendRequests: acceptsFriendRequests(data),
    blockedUsers: sanitizeRitmixelIdList(data.blockedUsers, MAX_BLOCKED_USERS),
    favoriteFriendIds: sanitizeRitmixelIdList(data.favoriteFriendIds, MAX_FAVORITE_FRIENDS),
    invisibleMode: isInvisibleMode(data),
    pinnedTrack: sanitizePinnedTrack(data.pinnedTrack),
    weeklyTop: sanitizeWeeklyTop(data.weeklyTop, ''),
    achievementIds: sanitizeAchievementIds(data.achievementIds),
    hasUsedDjRoom: data.hasUsedDjRoom === true,
  };
}

function profileMigration(data, ritmixelId) {
  const migration = {};
  if (!data.ritmixelId) migration.ritmixelId = ritmixelId;
  if (!data.avatarId || needsAvatarReset(data)) { migration.photoURL = DEFAULT_AVATAR; migration.avatarId = 'roxo'; }
  if (!Array.isArray(data.friends)) migration.friends = [];
  if (!data.listenSecondsByYear) migration.listenSecondsByYear = {};
  if (typeof data.listenTotalSeconds !== 'number') migration.listenTotalSeconds = 0;
  return migration;
}

class ProfileCandidateCollision extends Error {}

// Uma transação decide e grava índice + perfil juntos. Se outra aba/aparelho
// venceu a corrida, a transação enxerga o índice válido e usa esse ID; um
// candidato ocupado só gera outra tentativa, sem tocar em índice válido.
async function ensureProfileIdentity(user, candidateId = '') {
  const indexRef = authIndexDoc(user.uid);
  const legacyRef = userDoc(user.uid);
  return runTransaction(db, async (transaction) => {
    const [indexSnapshot, legacySnapshot] = await Promise.all([
      transaction.get(indexRef),
      transaction.get(legacyRef),
    ]);
    const legacyData = legacySnapshot.exists() && legacySnapshot.data().uid === user.uid
      ? legacySnapshot.data()
      : {};
    const decision = decideProfileIdentity({
      indexExists: indexSnapshot.exists(),
      indexId: indexSnapshot.exists() ? indexSnapshot.data().ritmixelId : '',
      legacyExists: legacySnapshot.exists(),
      legacyUidMatches: legacyData.uid === user.uid,
      legacyId: legacyData.ritmixelId,
    });
    const ritmixelId = decision.ritmixelId || candidateId;
    if (!isRitmixelId(ritmixelId)) throw new ProfileCandidateCollision('candidate-required');

    const profileRef = userDoc(ritmixelId);
    const profileSnapshot = await transaction.get(profileRef);
    const indexId = indexSnapshot.exists() ? indexSnapshot.data().ritmixelId : '';
    const indexAlreadyPointsHere = indexSnapshot.exists() && indexId === ritmixelId;

    if (profileSnapshot.exists() && !indexAlreadyPointsHere
      && decision.action !== 'adopt-legacy'
      && decision.action !== 'repair-index-from-legacy') {
      // Candidato gerado agora já pertence a outra pessoa: tentar outro.
      throw new ProfileCandidateCollision('candidate-taken');
    }

    if (!indexAlreadyPointsHere) {
      // Nunca sobrescreve índice válido com outro ID. Só cria o índice ou
      // repara um índice inválido, sempre na mesma transação do perfil.
      if (indexSnapshot.exists() && isRitmixelId(indexId)) {
        throw new ProfileCandidateCollision('index-changed');
      }
      const indexData = { ritmixelId };
      if (!indexSnapshot.exists() || !indexSnapshot.data().createdAt) {
        indexData.createdAt = serverTimestamp();
      }
      transaction.set(indexRef, indexData, { merge: true });
    }

    let data;
    if (!profileSnapshot.exists()) {
      data = profileDocument(legacyData, ritmixelId, user);
      transaction.set(profileRef, data);
    } else {
      data = profileSnapshot.data();
      const migration = profileMigration(data, ritmixelId);
      if (Object.keys(migration).length) {
        transaction.update(profileRef, { ...migration, updatedAt: serverTimestamp() });
        data = { ...data, ...migration };
      }
    }
    return { ritmixelId, data, legacyData };
  });
}

async function loadOrCreateProfileOnce(user) {
  // Leitura decisiva do servidor: cache local dizendo "não existe" nunca
  // autoriza criar outra identidade. Erro de rede vira erro amigável.
  try {
    await getDocFromServer(authIndexDoc(user.uid));
  } catch (error) {
    throw profileIdentityError(error);
  }

  let lastError;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    try {
      const { ritmixelId, data, legacyData } = await ensureProfileIdentity(
        user,
        attempt === 0 ? '' : makeShortId(),
      );
      if (legacyData.uid === user.uid && user.uid !== ritmixelId) {
        await deleteDoc(userDoc(user.uid)).catch((error) => {
          console.warn('A cópia antiga do perfil não foi removida; publique as regras Firestore atualizadas.', error);
        });
      }
      const serialized = serializeProfile(data, user, ritmixelId);
      return {
        ...serialized,
        legalAcceptance: {
          termsVersion: typeof data.termsVersion === 'string' ? data.termsVersion : '',
          privacyVersion: typeof data.privacyVersion === 'string' ? data.privacyVersion : '',
          legalAcceptedAt: data.legalAcceptedAt || null,
        },
      };
    } catch (error) {
      lastError = error;
      if (error instanceof ProfileCandidateCollision) continue;
      throw profileIdentityError(error);
    }
  }
  throw profileIdentityError(lastError || new Error('Não foi possível criar seu perfil Ritmixel. Tente novamente.'));
}

export function loadOrCreateProfile(user) {
  if (!user?.uid) return Promise.reject(new Error('Entre com Google para acessar seu perfil.'));
  const pending = profileLoadPromises.get(user.uid);
  if (pending) return pending;
  const run = async () => {
    // Trava entre abas quando o navegador oferece; a transação continua
    // sendo a garantia principal entre aparelhos.
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request(`ritmixel-profile-${user.uid}`, () => loadOrCreateProfileOnce(user));
    }
    return loadOrCreateProfileOnce(user);
  };
  const promise = run().finally(() => {
    if (profileLoadPromises.get(user.uid) === promise) profileLoadPromises.delete(user.uid);
  });
  profileLoadPromises.set(user.uid, promise);
  return promise;
}

export async function setDjRoomReference(roomId) {
  const user = getCurrentUser();
  if (!user) return;
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) throw new Error('Código de sala inválido.');
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), { djRoomId: safeRoomId, updatedAt: serverTimestamp() });
}

export async function clearDjRoomReference() {
  const user = getCurrentUser();
  if (!user) return;
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), { djRoomId: '', updatedAt: serverTimestamp() });
}

export async function updateCurrentListening(currentListening) {
  const user = getCurrentUser();
  if (!user) return false;
  const ritmixelId = await getMyRitmixelId(user);
  if (currentListening) {
    // Modo invisível: nunca publica o "Ouvindo agora" (música ou rádio).
    // A leitura antes da gravação cobre o interruptor mexido em outra aba.
    const ownSnapshot = await getDoc(userDoc(ritmixelId));
    if (ownSnapshot.exists() && isInvisibleMode(ownSnapshot.data())) return false;
  }
  const next = currentListening ? {
    kind: ['playlist', 'radio'].includes(currentListening.kind) ? currentListening.kind : 'video',
    source: String(currentListening.source || '').slice(0, 500),
    title: String(currentListening.title || (currentListening.kind === 'radio' ? 'Rádio ao vivo' : 'Faixa do YouTube')).slice(0, 160),
    artist: String(currentListening.artist || '').slice(0, 120),
    videoId: currentListening.kind === 'radio' ? '' : String(currentListening.videoId || '').slice(0, 30),
    thumbnail: String(currentListening.thumbnail || '').slice(0, 500),
    isPlaying: true,
    updatedAt: serverTimestamp(),
  } : null;
  await updateDoc(userDoc(ritmixelId), { currentListening: next, updatedAt: serverTimestamp() });
  return true;
}

// Modo invisível do "Ouvindo agora". Ao ligar, limpa na mesma gravação o
// que já estava publicado; ao desligar, quem chama republica o que toca.
export async function saveInvisibleMode(value) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mudar essa preferência.');
  if (typeof value !== 'boolean') throw new Error('Preferência inválida.');
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), {
    invisibleMode: value,
    ...(value ? { currentListening: null } : {}),
    updatedAt: serverTimestamp(),
  });
  return value;
}

export async function saveLegalAcceptance(termsVersion, privacyVersion) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para registrar o aceite.');
  if (typeof termsVersion !== 'string' || typeof privacyVersion !== 'string') throw new Error('Versão dos documentos inválida.');
  const profile = await loadOrCreateProfile(user);
  const ref = userDoc(profile.ritmixelId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('O perfil ainda não está disponível para registrar o aceite.');
    const data = snapshot.data();
    if (data.termsVersion === termsVersion && data.privacyVersion === privacyVersion && data.legalAcceptedAt) return;
    transaction.update(ref, {
      termsVersion,
      privacyVersion,
      legalAcceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function saveFavoriteGenre(value) {
  const user = getCurrentUser();
  const genre = typeof value === 'string' ? value.trim() : '';
  if (!user) throw new Error('Entre com Google para salvar seu gênero favorito.');
  if (!isFavoriteGenre(genre)) throw new Error('Escolha um gênero da lista.');
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), { favoriteGenre: genre, updatedAt: serverTimestamp() });
  return genre;
}

export async function saveAcceptFriendRequests(value) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mudar essa preferência.');
  if (typeof value !== 'boolean') throw new Error('Preferência inválida.');
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), { acceptFriendRequests: value, updatedAt: serverTimestamp() });
  return value;
}

export async function saveAvatar(url) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mudar seu avatar.');
  const avatar = AVATARS.find((item) => item.url === url);
  if (!avatar) throw new Error('Avatar inválido.');
  const ritmixelId = await getMyRitmixelId(user);
  const ref = userDoc(ritmixelId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Seu perfil não foi encontrado.');
    if (avatar.vip && !isVip(snapshot.data())) {
      throw new Error('Esse maguinho especial é exclusivo para VIP.');
    }
    transaction.update(ref, { photoURL: url, avatarId: avatar.id, updatedAt: serverTimestamp() });
  });
  return url;
}

// Mudar o nome é benefício VIP (máx. 20 caracteres). A badge é conferida
// no documento dentro da transação; o cliente nunca concede badge.
export async function saveDisplayName(value) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mudar seu nome.');
  const verdict = validateDisplayName(value);
  if (!verdict.ok) throw new Error(verdict.reason);
  const ritmixelId = await getMyRitmixelId(user);
  const ref = userDoc(ritmixelId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Seu perfil não foi encontrado.');
    if (!isVip(snapshot.data())) throw new Error('Mudar o nome é um benefício VIP.');
    transaction.update(ref, { displayName: verdict.name, updatedAt: serverTimestamp() });
  });
  return verdict.name;
}

// Cor principal do site é benefício VIP: lista fechada de temas, badge
// conferida no documento dentro da transação. A escolha fica guardada no
// perfil mesmo se o VIP acabar (só não aplica sem a badge).
export async function saveThemeColor(value) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mudar a cor do site.');
  if (!isThemeColor(value)) throw new Error('Escolha uma cor da lista.');
  const ritmixelId = await getMyRitmixelId(user);
  const ref = userDoc(ritmixelId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Seu perfil não foi encontrado.');
    if (!isVip(snapshot.data())) throw new Error('Mudar a cor do site é um benefício VIP.');
    transaction.update(ref, { themeColor: value, updatedAt: serverTimestamp() });
  });
  return value;
}

// Música favorita fixada no perfil (pública, objeto fechado validado).
export async function savePinnedTrack(track) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para fixar uma música no perfil.');
  const pinnedTrack = track ? sanitizePinnedTrack(track) : null;
  if (track && !pinnedTrack) throw new Error('Cole um link válido de vídeo do YouTube para fixar.');
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), { pinnedTrack, updatedAt: serverTimestamp() });
  return pinnedTrack;
}

// Selos públicos: só os IDs das conquistas já desbloqueadas.
export async function saveAchievementIds(ids) {
  const user = getCurrentUser();
  if (!user) return [];
  const achievementIds = sanitizeAchievementIds(ids);
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), { achievementIds, updatedAt: serverTimestamp() });
  return achievementIds;
}

// Campos que não vão para a tela de perfil público de outra pessoa. A lista
// de bloqueados só é usada aqui dentro para decidir se o perfil pode abrir.
function publicProfileView(data, ritmixelId) {
  const { blockedUsers, favoriteFriendIds, invisibleMode, themeColor, ...rest } = data || {};
  const badgeIds = Array.isArray(data?.badgeIds)
    ? [...new Set(data.badgeIds.filter((id) => PROFILE_BADGES.has(id)))]
    : ['ouvinte'];
  const avatar = effectiveAvatar({ ...data, badgeIds }, AVATARS);
  return {
    ...rest,
    badgeIds,
    photoURL: avatar.url,
    avatarId: avatar.id,
    currentListening: serializeCurrentListening(data?.currentListening),
    ritmixelId,
  };
}

export async function getPublicProfile(ritmixelId) {
  if (!getCurrentUser()) throw new Error('Entre com Google para pesquisar perfis.');
  const id = String(ritmixelId || '').trim().toUpperCase();
  if (!RITMIXEL_ID_PATTERN.test(id)) throw new Error('Digite um ID no formato RIT-ABC123.');
  const myId = await getMyRitmixelId();
  const [snapshot, ownSnapshot] = await Promise.all([getDoc(userDoc(id)), getDoc(userDoc(myId))]);
  if (!snapshot.exists()) return null;
  const target = { ...snapshot.data(), ritmixelId: id };
  if (id !== myId) {
    const view = canViewProfile({ ownProfile: ownSnapshot.exists() ? ownSnapshot.data() : {}, target, myId });
    if (!view.ok) {
      const error = new Error(view.reason);
      error.code = view.relation === 'blocked-by-target' ? 'blocked-by-user' : 'blocked-user';
      throw error;
    }
  }
  return publicProfileView(snapshot.data(), id);
}

function friendshipRequestId(idA, idB) { return [idA, idB].sort().join('__'); }

export async function sendFriendRequest(targetId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para adicionar amigos.');
  const myId = await getMyRitmixelId(user);
  const target = await getPublicProfile(targetId);
  const ownRef = userDoc(myId);
  const ownSnapshot = await getDoc(ownRef);
  const ownData = ownSnapshot.data() || {};
  // getPublicProfile já recusa com a mensagem de bloqueio nos dois sentidos.
  const permission = canSendFriendRequest({ target, myId, ownFriends: ownData.friends || [], ownProfile: ownData });
  if (!permission.ok) throw new Error(permission.reason);

  const requestId = friendshipRequestId(myId, target.ritmixelId);
  const requestRef = requestDoc(requestId);
  const existing = await getDoc(requestRef);
  if (existing.exists()) {
    const previous = existing.data();
    if (previous.status === 'accepted') throw new Error('Vocês já são amigos.');
    if (previous.status === 'pending') throw new Error('Já existe uma solicitação pendente entre vocês.');
    await updateDoc(requestRef, {
      requesterId: myId,
      recipientId: target.ritmixelId,
      status: 'pending',
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(requestRef, {
      requesterId: myId,
      recipientId: target.ritmixelId,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await addDoc(notificationCollection(), {
    recipientId: target.ritmixelId,
    fromRitmixelId: myId,
    fromDisplayName: ownData.displayName || user.displayName || 'Ouvinte Ritmixel',
    fromPhotoURL: ownData.photoURL || DEFAULT_AVATAR,
    type: 'friend_request',
    requestId,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
  return target;
}

export async function answerFriendRequest(requestId, decision) {
  const user = getCurrentUser();
  if (!user || !['accepted', 'rejected'].includes(decision)) throw new Error('Ação inválida.');
  const myId = await getMyRitmixelId(user);
  const requestRef = requestDoc(requestId);
  const requestSnapshot = await getDoc(requestRef);
  if (!requestSnapshot.exists()) throw new Error('A solicitação não está mais disponível.');
  const request = requestSnapshot.data();
  if (request.recipientId !== myId || request.status !== 'pending') throw new Error('Essa solicitação já foi respondida.');
  const ownRef = userDoc(myId);
  const ownSnapshot = await getDoc(ownRef);
  const ownData = ownSnapshot.data() || {};
  const requesterRef = userDoc(request.requesterId);
  const requesterSnapshot = await getDoc(requesterRef);
  const requester = requesterSnapshot.exists() ? requesterSnapshot.data() : null;
  if (decision === 'accepted'
    && (hasBlockedUser(ownData, request.requesterId) || hasBlockedUser(requester, myId))) {
    throw new Error('Não é possível aceitar: existe um bloqueio entre vocês.');
  }

  await updateDoc(requestRef, { status: decision, updatedAt: serverTimestamp() });
  if (decision === 'accepted') {
    await updateDoc(ownRef, {
      friends: [...new Set([...(ownData.friends || []), request.requesterId])],
      updatedAt: serverTimestamp(),
    });
    if (requester) {
      await updateDoc(requesterRef, {
        friends: [...new Set([...(requester.friends || []), myId])],
        updatedAt: serverTimestamp(),
      });
    }
  }
  await addDoc(notificationCollection(), {
    recipientId: request.requesterId,
    fromRitmixelId: myId,
    fromDisplayName: ownData.displayName || user.displayName || 'Ouvinte Ritmixel',
    fromPhotoURL: ownData.photoURL || DEFAULT_AVATAR,
    type: decision === 'accepted' ? 'friend_accepted' : 'friend_rejected',
    requestId,
    status: decision,
    createdAt: serverTimestamp(),
  });
  return decision;
}

// Remove a amizade dos dois lados numa transação e apaga o documento da
// solicitação aceita, para os dois poderem se adicionar de novo depois.
// Não gera notificação para o outro lado.
export async function removeFriend(friendId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para remover amigos.');
  const targetId = String(friendId || '').trim().toUpperCase();
  if (!RITMIXEL_ID_PATTERN.test(targetId)) throw new Error('Amigo inválido.');
  const myId = await getMyRitmixelId(user);
  if (targetId === myId) throw new Error('Você não pode remover a si mesmo.');
  const ownRef = userDoc(myId);
  const friendRef = userDoc(targetId);
  const requestRef = requestDoc(friendshipRequestId(myId, targetId));
  await runTransaction(db, async (transaction) => {
    const [ownSnapshot, friendSnapshot, requestSnapshot] = await Promise.all([
      transaction.get(ownRef),
      transaction.get(friendRef),
      transaction.get(requestRef),
    ]);
    if (!ownSnapshot.exists()) throw new Error('Seu perfil não foi encontrado.');
    const ownFriends = Array.isArray(ownSnapshot.data().friends) ? ownSnapshot.data().friends : [];
    if (!ownFriends.includes(targetId)) throw new Error('Vocês não são mais amigos.');
    transaction.update(ownRef, {
      friends: removeFriendId(ownFriends, targetId),
      favoriteFriendIds: removeFriendId(sanitizeRitmixelIdList(ownSnapshot.data().favoriteFriendIds, MAX_FAVORITE_FRIENDS), targetId),
      updatedAt: serverTimestamp(),
    });
    if (friendSnapshot.exists()) {
      const friendFriends = Array.isArray(friendSnapshot.data().friends) ? friendSnapshot.data().friends : [];
      const friendFavorites = sanitizeRitmixelIdList(friendSnapshot.data().favoriteFriendIds, MAX_FAVORITE_FRIENDS);
      const friendUpdate = { updatedAt: serverTimestamp() };
      if (friendFriends.includes(myId)) friendUpdate.friends = removeFriendId(friendFriends, myId);
      if (friendFavorites.includes(myId)) friendUpdate.favoriteFriendIds = removeFriendId(friendFavorites, myId);
      if (friendUpdate.friends || friendUpdate.favoriteFriendIds) transaction.update(friendRef, friendUpdate);
    }
    if (requestSnapshot.exists()) transaction.delete(requestRef);
  });
  return targetId;
}


// Bloquear: desfaz a amizade dos dois lados (se houver), apaga a solicitação
// do par em qualquer estado, tira dos favoritos e registra em blockedUsers.
// São duas gravações: primeiro o meu perfil (é o bloqueio gravado que libera
// nas regras apagar a solicitação pendente/rejeitada), depois o perfil do
// outro e a solicitação. Se a segunda falhar, bloquear de novo conclui.
// Não gera notificação para o outro lado.
export async function blockUser(targetIdValue) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para bloquear usuários.');
  const targetId = String(targetIdValue || '').trim().toUpperCase();
  if (!RITMIXEL_ID_PATTERN.test(targetId)) throw new Error('Usuário inválido.');
  const myId = await getMyRitmixelId(user);
  if (targetId === myId) throw new Error('Você não pode bloquear a si mesmo.');
  const ownRef = userDoc(myId);
  const targetRef = userDoc(targetId);
  const requestRef = requestDoc(friendshipRequestId(myId, targetId));
  const targetSnapshot = await getDoc(targetRef);
  if (!targetSnapshot.exists()) throw new Error('Não encontramos um perfil com esse ID.');
  await runTransaction(db, async (transaction) => {
    const ownSnapshot = await transaction.get(ownRef);
    if (!ownSnapshot.exists()) throw new Error('Seu perfil não foi encontrado.');
    const ownData = ownSnapshot.data();
    transaction.update(ownRef, {
      friends: removeFriendId(Array.isArray(ownData.friends) ? ownData.friends : [], targetId),
      favoriteFriendIds: removeFriendId(sanitizeRitmixelIdList(ownData.favoriteFriendIds, MAX_FAVORITE_FRIENDS), targetId),
      blockedUsers: sanitizeRitmixelIdList(
        [...sanitizeRitmixelIdList(ownData.blockedUsers, MAX_BLOCKED_USERS), targetId],
        MAX_BLOCKED_USERS,
      ),
      updatedAt: serverTimestamp(),
    });
  });
  await runTransaction(db, async (transaction) => {
    const [targetNow, requestSnapshot] = await Promise.all([
      transaction.get(targetRef),
      transaction.get(requestRef),
    ]);
    if (targetNow.exists()) {
      const targetData = targetNow.data();
      const targetFriends = Array.isArray(targetData.friends) ? targetData.friends : [];
      const targetFavorites = sanitizeRitmixelIdList(targetData.favoriteFriendIds, MAX_FAVORITE_FRIENDS);
      const targetUpdate = { updatedAt: serverTimestamp() };
      if (targetFriends.includes(myId)) targetUpdate.friends = removeFriendId(targetFriends, myId);
      if (targetFavorites.includes(myId)) targetUpdate.favoriteFriendIds = removeFriendId(targetFavorites, myId);
      if (targetUpdate.friends || targetUpdate.favoriteFriendIds) transaction.update(targetRef, targetUpdate);
    }
    if (requestSnapshot.exists()) transaction.delete(requestRef);
  });
  return targetId;
}

// Desbloquear não restaura a amizade: só libera ver o perfil e solicitar de novo.
export async function unblockUser(targetIdValue) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para desbloquear usuários.');
  const targetId = String(targetIdValue || '').trim().toUpperCase();
  if (!RITMIXEL_ID_PATTERN.test(targetId)) throw new Error('Usuário inválido.');
  const myId = await getMyRitmixelId(user);
  const ownRef = userDoc(myId);
  await runTransaction(db, async (transaction) => {
    const ownSnapshot = await transaction.get(ownRef);
    if (!ownSnapshot.exists()) throw new Error('Seu perfil não foi encontrado.');
    transaction.update(ownRef, {
      blockedUsers: removeFriendId(sanitizeRitmixelIdList(ownSnapshot.data().blockedUsers, MAX_BLOCKED_USERS), targetId),
      updatedAt: serverTimestamp(),
    });
  });
  return targetId;
}

// Amigo favorito/fixado: fica no topo da lista, salvo no perfil.
export async function setFavoriteFriend(friendIdValue, favorite) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para favoritar amigos.');
  const friendId = String(friendIdValue || '').trim().toUpperCase();
  if (!RITMIXEL_ID_PATTERN.test(friendId)) throw new Error('Amigo inválido.');
  const myId = await getMyRitmixelId(user);
  const ownRef = userDoc(myId);
  let nextFavorites = [];
  await runTransaction(db, async (transaction) => {
    const ownSnapshot = await transaction.get(ownRef);
    if (!ownSnapshot.exists()) throw new Error('Seu perfil não foi encontrado.');
    const ownData = ownSnapshot.data();
    const ownFriends = Array.isArray(ownData.friends) ? ownData.friends : [];
    if (favorite && !ownFriends.includes(friendId)) throw new Error('Só dá para favoritar quem é seu amigo.');
    const current = sanitizeRitmixelIdList(ownData.favoriteFriendIds, MAX_FAVORITE_FRIENDS);
    nextFavorites = favorite
      ? sanitizeRitmixelIdList([...current, friendId], MAX_FAVORITE_FRIENDS)
      : removeFriendId(current, friendId);
    transaction.update(ownRef, { favoriteFriendIds: nextFavorites, updatedAt: serverTimestamp() });
  });
  return nextFavorites;
}

// Lista de bloqueados para o Meu perfil: só nome, foto e ID de cada um.
export async function loadBlockedUserProfiles() {
  const user = getCurrentUser();
  if (!user) return [];
  const myId = await getMyRitmixelId(user);
  const ownSnapshot = await getDoc(userDoc(myId));
  const blockedIds = ownSnapshot.exists()
    ? sanitizeRitmixelIdList(ownSnapshot.data().blockedUsers, MAX_BLOCKED_USERS)
    : [];
  const profiles = await Promise.all(blockedIds.map(async (ritmixelId) => {
    const snapshot = await getDoc(userDoc(ritmixelId));
    if (!snapshot.exists()) return { ritmixelId, displayName: 'Perfil não encontrado', photoURL: DEFAULT_AVATAR };
    const data = snapshot.data();
    return {
      ritmixelId,
      displayName: typeof data.displayName === 'string' && data.displayName ? data.displayName : 'Ouvinte Ritmixel',
      photoURL: effectiveAvatar(data, AVATARS).url,
      badgeIds: Array.isArray(data.badgeIds) ? data.badgeIds.filter((id) => PROFILE_BADGES.has(id)) : [],
    };
  }));
  return profiles;
}

export async function markFriendRequestNotification(requestId, decision) {
  const user = getCurrentUser();
  if (!user) return;
  const myId = await getMyRitmixelId(user);
  const snapshots = await getDocs(query(collection(db, NOTIFICATIONS), where('recipientId', '==', myId)));
  const notification = snapshots.docs.find((item) => item.data().type === 'friend_request' && item.data().requestId === requestId && item.data().status === 'pending');
  if (notification) await updateDoc(notification.ref, { status: decision });
}

export async function loadNotifications() {
  const user = getCurrentUser();
  if (!user) return [];
  const myId = await getMyRitmixelId(user);
  const snapshots = await getDocs(query(collection(db, NOTIFICATIONS), where('recipientId', '==', myId)));
  return snapshots.docs.map((item) => ({ id: item.id, ...item.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function loadFriendProfiles() {
  const user = getCurrentUser();
  if (!user) return [];
  const myId = await getMyRitmixelId(user);
  const snapshot = await getDoc(userDoc(myId));
  const ownData = snapshot.exists() ? snapshot.data() : {};
  const friendIds = Array.isArray(ownData.friends) ? ownData.friends : [];
  const friends = await Promise.all(friendIds.map(async (ritmixelId) => {
    if (!RITMIXEL_ID_PATTERN.test(ritmixelId)) return null;
    if (hasBlockedUser(ownData, ritmixelId)) return null;
    const friendSnapshot = await getDoc(userDoc(ritmixelId));
    if (!friendSnapshot.exists() || hasBlockedUser(friendSnapshot.data(), myId)) return null;
    return publicProfileView(friendSnapshot.data(), ritmixelId);
  }));
  return friends.filter(Boolean);
}

export async function loadFriendSuggestions(ownerId, knownFriends = []) {
  const user = getCurrentUser();
  if (!user) return [];
  const myId = await getMyRitmixelId(user);
  if (myId !== ownerId) throw new Error('A sessão do usuário mudou.');

  const friends = knownFriends.length
    ? knownFriends.filter((friend) => friend?.ritmixelId)
    : await loadFriendProfiles();
  const directFriendIds = new Set(friends.map((friend) => friend.ritmixelId));
  if (!directFriendIds.size) return [];
  const ownSnapshot = await getDoc(userDoc(myId));
  const ownBlocked = ownSnapshot.exists() ? sanitizeRitmixelIdList(ownSnapshot.data().blockedUsers, MAX_BLOCKED_USERS) : [];

  const [sentRequests, receivedRequests] = await Promise.all([
    getDocs(query(collection(db, REQUESTS), where('requesterId', '==', myId))),
    getDocs(query(collection(db, REQUESTS), where('recipientId', '==', myId))),
  ]);
  const excludedIds = new Set([myId, ...directFriendIds, ...ownBlocked]);
  [...sentRequests.docs, ...receivedRequests.docs].forEach((requestSnapshot) => {
    const request = requestSnapshot.data();
    if (request.status === 'pending' || request.status === 'accepted') {
      if (request.requesterId) excludedIds.add(request.requesterId);
      if (request.recipientId) excludedIds.add(request.recipientId);
    }
  });

  const candidates = new Map();
  friends.forEach((friend) => {
    const mutualName = friend.displayName || friend.ritmixelId;
    const friendIds = Array.isArray(friend.friends) ? friend.friends : [];
    friendIds.forEach((candidateId) => {
      if (!RITMIXEL_ID_PATTERN.test(candidateId) || excludedIds.has(candidateId)) return;
      const candidate = candidates.get(candidateId) || { mutualCount: 0, mutualFriends: [] };
      candidate.mutualCount += 1;
      candidate.mutualFriends.push(mutualName);
      candidates.set(candidateId, candidate);
    });
  });
  const rankedCandidates = [...candidates.entries()]
    .sort(([, a], [, b]) => b.mutualCount - a.mutualCount)
    .slice(0, 20);
  const profiles = await Promise.all(rankedCandidates.map(async ([ritmixelId, metadata]) => {
    const snapshot = await getDoc(userDoc(ritmixelId));
    if (!snapshot.exists()) return null;
    if (hasBlockedUser(snapshot.data(), myId)) return null;
    return {
      ...publicProfileView(snapshot.data(), ritmixelId),
      mutualCount: metadata.mutualCount,
      mutualFriends: metadata.mutualFriends.slice(0, 3),
    };
  }));
  return sortSuggestionsVipFirst(profiles.filter((profile) => profile && acceptsFriendRequests(profile))).slice(0, 8);
}

const DJ_ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{8,40}$/;
const DJ_ROOM_STATUSES = new Set(['idle', 'playing', 'paused']);

function djRoomDoc(roomId) { return doc(db, 'djRooms', roomId); }

function normalizeDjQueue(queue = []) {
  return (Array.isArray(queue) ? queue : []).slice(0, 80).map((entry) => ({
    queueId: String(entry.queueId || '').slice(0, 80),
    kind: entry.kind === 'playlist' ? 'playlist' : 'video',
    videoId: String(entry.videoId || '').slice(0, 30),
    playlistId: String(entry.playlistId || '').slice(0, 120),
    source: String(entry.source || '').slice(0, 500),
    // Placeholder de carregamento nunca é gravado como título/canal.
    title: cleanMetadataText(entry.title, 160),
    artist: cleanMetadataText(entry.artist, 120),
    thumbnail: String(entry.thumbnail || '').slice(0, 500),
  })).filter((entry) => entry.queueId && entry.source);
}

function makeDjRoomId() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => chars[byte % chars.length]).join('');
}

export async function createDjRoom(queue = []) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para criar uma sala DJ.');
  const ownerId = await getMyRitmixelId(user);
  const profile = await getPublicProfile(ownerId);
  const roomId = makeDjRoomId();
  const now = serverTimestamp();
  const hostVip = isVip(profile);
  const participant = {
    displayName: String(profile?.displayName || user.displayName || 'DJ Ritmixel').slice(0, 120),
    photoURL: String(profile?.photoURL || DEFAULT_AVATAR).slice(0, 500),
    badgeIds: Array.isArray(profile?.badgeIds) ? profile.badgeIds : ['ouvinte'],
    isVip: hostVip,
  };
  await setDoc(djRoomDoc(roomId), {
    hostId: ownerId,
    hostName: profile?.displayName || user.displayName || 'DJ Ritmixel',
    hostPhotoURL: profile?.photoURL || DEFAULT_AVATAR,
    hostVip,
    participantLimit: djRoomLimitForHost(hostVip),
    stats: {
      peakParticipants: 1,
      totalReactions: 0,
      reactionCounts: {},
      suggestionsReceived: 0,
      suggestionsAccepted: 0,
      suggestionsIgnored: 0,
      createdAtMs: Date.now(),
    },
    memberIds: [ownerId],
    participants: { [ownerId]: participant },
    queue: normalizeDjQueue(queue),
    queueReactions: {},
    suggestions: {},
    currentIndex: 0,
    status: 'idle',
    startedAt: null,
    positionSeconds: 0,
    createdAt: now,
    updatedAt: now,
  });
  await updateDoc(userDoc(ownerId), { hasUsedDjRoom: true, updatedAt: serverTimestamp() }).catch(() => {});
  return roomId;
}

export async function joinDjRoom(roomId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para entrar em uma sala DJ.');
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) throw new Error('Código de sala inválido.');
  const ownerId = await getMyRitmixelId(user);
  const profile = await getPublicProfile(ownerId);
  // Limite pelo badge ATUAL do anfitrião: DJ VIP 25, normal 20. Se o host
  // perdeu o VIP com a sala aberta, ninguém é expulso; só novas entradas
  // voltam a respeitar 20.
  const roomBefore = await getDoc(djRoomDoc(safeRoomId));
  if (!roomBefore.exists()) throw new Error('Sala DJ não encontrada.');
  const hostProfile = await getPublicProfile(roomBefore.data().hostId).catch(() => null);
  const hostVipNow = isVip(hostProfile);
  const limit = djRoomLimitForHost(hostVipNow);
  // Transação: a última vaga não pode ser furada por duas entradas ao mesmo
  // tempo. Quem já está na sala reconecta sem contar duas vezes e sem
  // perder a reação/presença que já publicou.
  await runTransaction(db, async (transaction) => {
    const roomRef = djRoomDoc(safeRoomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Sala DJ não encontrada.');
    const data = snapshot.data();
    const memberIds = Array.isArray(data.memberIds) ? [...new Set(data.memberIds.filter((id) => typeof id === 'string' && id))] : [];
    if (!canJoinDjRoom(memberIds, ownerId, limit)) {
      throw new Error(`A sala está cheia (${limit}/${limit} participantes).`);
    }
    const nextMembers = memberIds.includes(ownerId) ? memberIds : [...memberIds, ownerId];
    const stats = sanitizeDjRoomStats(data.stats);
    const previous = data.participants?.[ownerId] || {};
    transaction.update(roomRef, {
      memberIds: nextMembers,
      hostVip: hostVipNow,
      participantLimit: limit,
      'stats.peakParticipants': Math.max(stats.peakParticipants, nextMembers.length),
      ...(stats.createdAtMs ? {} : { 'stats.createdAtMs': Date.now() }),
      [`participants.${ownerId}`]: {
        ...previous,
        displayName: String(profile?.displayName || user.displayName || 'Ouvinte Ritmixel').slice(0, 120),
        photoURL: String(profile?.photoURL || DEFAULT_AVATAR).slice(0, 500),
        badgeIds: Array.isArray(profile?.badgeIds) ? profile.badgeIds : ['ouvinte'],
        isVip: isVip(profile),
      },
      updatedAt: serverTimestamp(),
    });
  });
  await updateDoc(userDoc(ownerId), { hasUsedDjRoom: true, updatedAt: serverTimestamp() }).catch(() => {});
  return safeRoomId;
}

// Sugestões de links dos ouvintes: suggestions.{id} no documento da sala,
// no mesmo padrão de escrita das reações. Máximo de 5 pendentes, DJ não
// sugere, duplicado na fila/sugerido não entra. A transação fecha a vaga.
export async function suggestDjTrack(roomId, track) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para sugerir uma música.');
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) throw new Error('Código de sala inválido.');
  const safeTrack = sanitizePinnedTrack(track);
  if (!safeTrack) throw new Error('Cole um link válido de vídeo do YouTube para sugerir.');
  const ownerId = await getMyRitmixelId(user);
  const profile = await getPublicProfile(ownerId);
  const suggestionId = `${ownerId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await runTransaction(db, async (transaction) => {
    const roomRef = djRoomDoc(safeRoomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Sala DJ não encontrada.');
    const data = snapshot.data();
    const room = { ...data, queue: normalizeDjQueue(data.queue), suggestions: sanitizeDjSuggestions(data.suggestions) };
    const verdict = canSuggestDjTrack(room, ownerId, safeTrack.videoId);
    if (!verdict.ok) throw new Error(verdict.reason);
    transaction.update(roomRef, {
      'stats.suggestionsReceived': increment(1),
      [`suggestions.${suggestionId}`]: {
        ...safeTrack,
        suggestedBy: ownerId,
        suggestedByName: String(profile?.displayName || user.displayName || 'Ouvinte Ritmixel').slice(0, 120),
        createdAtMs: Date.now(),
      },
      updatedAt: serverTimestamp(),
    });
  });
  return suggestionId;
}

// DJ ignora/aceita (aceitar adiciona pela fila normal e depois chama isto)
// ou o próprio ouvinte retira a sugestão pendente.
export async function removeDjSuggestion(roomId, suggestionId, outcome = '') {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mexer nas sugestões.');
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  const safeSuggestionId = String(suggestionId || '').slice(0, 80);
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId) || !safeSuggestionId) throw new Error('Sugestão não encontrada.');
  const ownerId = await getMyRitmixelId(user);
  await runTransaction(db, async (transaction) => {
    const roomRef = djRoomDoc(safeRoomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) return;
    const data = snapshot.data();
    const suggestion = sanitizeDjSuggestions(data.suggestions)[safeSuggestionId];
    if (!suggestion) return;
    if (data.hostId !== ownerId && suggestion.suggestedBy !== ownerId) {
      throw new Error('Só o DJ ou quem sugeriu pode retirar essa sugestão.');
    }
    transaction.update(roomRef, {
      [`suggestions.${safeSuggestionId}`]: deleteField(),
      ...(outcome === 'accepted' ? { 'stats.suggestionsAccepted': increment(1) } : {}),
      ...(outcome === 'ignored' ? { 'stats.suggestionsIgnored': increment(1) } : {}),
      updatedAt: serverTimestamp(),
    });
  });
}

// Presença mora dentro do próprio participante
// (participants.{meuId}.listening), no mesmo padrão de escrita que a
// sala já usa para entrar/sair — sem tocar na sincronização.
export async function updateDjParticipantListening(roomId, listening) {
  const user = getCurrentUser();
  if (!user) return;
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) return;
  const ownerId = await getMyRitmixelId(user);
  const safeListening = sanitizeDjListening(listening);
  await updateDoc(djRoomDoc(safeRoomId), {
    [`participants.${ownerId}.listening`]: safeListening || deleteField(),
    updatedAt: serverTimestamp(),
  });
}

// Reação por item da fila: queueReactions.{queueId}.{meuId} = tipo.
// Tocar de novo na mesma retira (type null). A reação antiga do formato
// anterior (participants.{meuId}.reaction) é apagada na mesma escrita,
// para não ressuscitar depois da migração.
export async function updateDjQueueItemReaction(roomId, queueId, type) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para reagir na sala DJ.');
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) throw new Error('Código de sala inválido.');
  const safeQueueId = String(queueId || '').slice(0, 80);
  if (!safeQueueId) throw new Error('Música da fila não encontrada.');
  const ownerId = await getMyRitmixelId(user);
  const ownProfile = await getPublicProfile(ownerId).catch(() => null);
  if (type && !canUseDjReaction(type, isVip(ownProfile))) {
    throw new Error('Essa reação é exclusiva para VIP.');
  }
  const roomRef = djRoomDoc(safeRoomId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Sala DJ não encontrada.');
    const previousVote = snapshot.data().queueReactions?.[safeQueueId]?.[ownerId] || null;
    const args = [
      new FieldPath('queueReactions', safeQueueId, ownerId),
      isDjReactionType(type) ? type : deleteField(),
      new FieldPath('participants', ownerId, 'reaction'),
      deleteField(),
      'updatedAt', serverTimestamp(),
    ];
    // Contadores leves: só voto novo/trocado conta como reação feita.
    if (type && previousVote !== type) {
      args.push('stats.totalReactions', increment(1));
      args.push(new FieldPath('stats', 'reactionCounts', type), increment(1));
    }
    transaction.update(roomRef, ...args);
  });
}

// Limpeza oportunista da reação antiga do próprio participante quando o
// item dela já saiu da fila (órfã de versão anterior).
export async function clearDjLegacyReaction(roomId) {
  const user = getCurrentUser();
  if (!user) return;
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) return;
  const ownerId = await getMyRitmixelId(user);
  await updateDoc(djRoomDoc(safeRoomId), {
    [`participants.${ownerId}.reaction`]: deleteField(),
    updatedAt: serverTimestamp(),
  });
}

export async function leaveDjRoom(roomId) {
  const user = getCurrentUser();
  if (!user) return;
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) return;
  const ownerId = await getMyRitmixelId(user);
  const roomRef = djRoomDoc(safeRoomId);
  const snapshot = await getDoc(roomRef);
  if (!snapshot.exists()) {
    await clearDjRoomReference().catch(() => {});
    return;
  }
  if (snapshot.data().hostId === ownerId) {
    await deleteDoc(roomRef);
    await clearDjRoomReference().catch(() => {});
    return;
  }
  // Sair da sala retira também as reações da pessoa nos itens da fila.
  const ownVoteKeys = Object.keys(snapshot.data().queueReactions || {})
    .filter((queueId) => snapshot.data().queueReactions?.[queueId]?.[ownerId]);
  const ownSuggestionKeys = Object.entries(sanitizeDjSuggestions(snapshot.data().suggestions))
    .filter(([, suggestion]) => suggestion.suggestedBy === ownerId)
    .map(([suggestionId]) => suggestionId);
  const leaveArgs = [
    'memberIds', arrayRemove(ownerId),
    new FieldPath('participants', ownerId), deleteField(),
    'updatedAt', serverTimestamp(),
  ];
  for (const queueId of ownVoteKeys) {
    leaveArgs.push(new FieldPath('queueReactions', queueId, ownerId), deleteField());
  }
  for (const suggestionId of ownSuggestionKeys) {
    leaveArgs.push(new FieldPath('suggestions', suggestionId), deleteField());
  }
  await updateDoc(roomRef, ...leaveArgs);
  await clearDjRoomReference().catch(() => {});
}

export async function updateDjRoom(roomId, patch = {}) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para controlar a sala DJ.');
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) throw new Error('Código de sala inválido.');
  const next = {};
  if (Array.isArray(patch.queue)) next.queue = normalizeDjQueue(patch.queue);
  if (Number.isInteger(patch.currentIndex)) next.currentIndex = Math.max(0, Math.min(79, patch.currentIndex));
  if (DJ_ROOM_STATUSES.has(patch.status)) next.status = patch.status;
  if (patch.startedAt === null || patch.startedAt instanceof Date || typeof patch.startedAt === 'number') next.startedAt = patch.startedAt;
  if (Number.isFinite(patch.positionSeconds)) next.positionSeconds = Math.max(0, Number(patch.positionSeconds));
  next.updatedAt = serverTimestamp();
  if (!Array.isArray(patch.queue)) {
    await updateDoc(djRoomDoc(safeRoomId), next);
    return;
  }
  // Fila nova na mesma escrita apaga as reações dos itens que saíram
  // (remover um item ou limpar a fila apaga só as reações dele/dela).
  // Transação para a poda enxergar as reações gravadas até agora, sem
  // mudar como a fila sincroniza.
  await runTransaction(db, async (transaction) => {
    const roomRef = djRoomDoc(safeRoomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Sala DJ não encontrada.');
    const removedKeys = removedDjQueueReactionKeys(snapshot.data().queueReactions, next.queue);
    const args = [];
    for (const [field, value] of Object.entries(next)) args.push(field, value);
    for (const queueId of removedKeys) {
      args.push(new FieldPath('queueReactions', queueId), deleteField());
    }
    transaction.update(roomRef, ...args);
  });
}

// Metadados resolvidos depois que a fila já sincronizou (título/canal que
// chegaram atrasados no host) são escritos de volta na fila compartilhada
// para todos verem. Transação sobre a fila gravada agora: só completa
// campos vazios, sem sobrescrever título que outra pessoa já resolveu e
// sem tocar em ordem, currentIndex, reações ou sugestões. Não é caminho
// de sincronização — é só completar a exibição.
export async function updateDjQueueMetadata(roomId, resolvedByQueueId) {
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) throw new Error('Código de sala inválido.');
  const resolved = resolvedByQueueId instanceof Map
    ? resolvedByQueueId
    : new Map(Object.entries(resolvedByQueueId || {}));
  if (!resolved.size) return false;
  let wrote = false;
  await runTransaction(db, async (transaction) => {
    const roomRef = djRoomDoc(safeRoomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Sala DJ não encontrada.');
    const currentQueue = normalizeDjQueue(snapshot.data().queue);
    const { queue: nextQueue, changed } = mergeDjQueueMetadata(currentQueue, resolved);
    if (!changed) return;
    transaction.update(roomRef, { queue: normalizeDjQueue(nextQueue), updatedAt: serverTimestamp() });
    wrote = true;
  });
  return wrote;
}

export function subscribeToDjRoom(roomId, onNext, onError) {
  const safeRoomId = String(roomId || '').trim().toUpperCase();
  if (!DJ_ROOM_ID_PATTERN.test(safeRoomId)) throw new Error('Código de sala inválido.');
  const scope = createSubscriptionScope(onError);
  scope.track(onSnapshot(djRoomDoc(safeRoomId), (snapshot) => {
    if (!scope.active) return;
    if (!snapshot.exists()) { onNext(null); return; }
    const data = snapshot.data();
    const participants = {};
    if (data.participants && typeof data.participants === 'object') {
      for (const [id, participant] of Object.entries(data.participants)) {
        if (!participant || typeof participant !== 'object') continue;
        participants[id] = {
          displayName: String(participant.displayName || '').slice(0, 120),
          photoURL: effectiveAvatar(participant, AVATARS).url,
          badgeIds: Array.isArray(participant.badgeIds)
            ? participant.badgeIds.filter((id) => PROFILE_BADGES.has(id))
            : (participant.isVip ? ['ouvinte', 'vip'] : ['ouvinte']),
          isVip: participant.isVip === true || isVip(participant),
          listening: sanitizeDjListening(participant.listening),
          reaction: participant.reaction && isDjReactionType(participant.reaction.type)
            ? { type: participant.reaction.type, trackKey: String(participant.reaction.trackKey || '').slice(0, 160) }
            : null,
        };
      }
    }
    const queue = normalizeDjQueue(data.queue);
    onNext({
      roomId: safeRoomId,
      ...data,
      participants,
      queue,
      queueReactions: pruneDjQueueReactions(data.queueReactions, queue),
      suggestions: sanitizeDjSuggestions(data.suggestions),
      stats: sanitizeDjRoomStats(data.stats),
      hostVip: data.hostVip === true,
      participantLimit: djRoomLimit(data),
      memberIds: Array.isArray(data.memberIds) ? data.memberIds : [],
      currentIndex: Number.isInteger(data.currentIndex) ? data.currentIndex : 0,
      positionSeconds: Number(data.positionSeconds) || 0,
    });
  }, (error) => scope.fail(error)));
  return scope.unsubscribe;
}

const listeningStatsDoc = (ownerId, year) => doc(db, 'users', ownerId, 'listeningStats', String(year));
const listeningDaysCollection = (ownerId, year) => collection(db, 'users', ownerId, 'listeningStats', String(year), 'days');
const listeningDayDoc = (ownerId, year, date) => doc(db, 'users', ownerId, 'listeningStats', String(year), 'days', date);
const listeningWeekDoc = (ownerId, weekKey) => doc(db, 'users', ownerId, 'listeningStats', String(weekKey).slice(0, 4), 'weeks', weekKey);
const radioStatsDoc = (ownerId, year) => doc(db, 'users', ownerId, 'radioStats', String(year));
const LISTENING_PERIODS = ['night', 'morning', 'afternoon', 'evening'];

function emptyPeriodSeconds() {
  return Object.fromEntries(LISTENING_PERIODS.map((period) => [period, 0]));
}

export async function recordVideoPlayback(year, track) {
  const user = getCurrentUser();
  const listenYear = Number(year);
  const videoId = String(track?.videoId || '');
  if (!user) return;
  if (!isValidGlobalRankingYear(listenYear) || !isValidGlobalVideoId(videoId)) throw new Error('Dados de reprodução inválidos.');
  const ownerId = await getMyRitmixelId(user);
  const statsRef = listeningStatsDoc(ownerId, listenYear);
  const metadata = normalizeGlobalRankingTrack(track, videoId);
  await setDoc(statsRef, {
    videoPlays: increment(1),
    trackCounts: { [videoId]: increment(1) },
    trackInfo: { [videoId]: { ...metadata, url: `https://www.youtube.com/watch?v=${videoId}` } },
    updatedAt: serverTimestamp(),
  }, { merge: true });

  // Semana atual (segunda a domingo): documento privado com as reproduções
  // da semana e, no perfil, só o top enxuto publicado para os amigos.
  // Falha aqui (ex.: regras ainda não publicadas) não quebra a escuta.
  try {
    const weekKey = weekKeyFor();
    const weekRef = listeningWeekDoc(ownerId, weekKey);
    await setDoc(weekRef, {
      weekKey,
      plays: increment(1),
      trackCounts: { [videoId]: increment(1) },
      trackInfo: { [videoId]: { ...metadata, url: `https://www.youtube.com/watch?v=${videoId}` } },
      updatedAt: serverTimestamp(),
    }, { merge: true });
    const weekSnapshot = await getDoc(weekRef);
    const weekData = weekSnapshot.exists() ? weekSnapshot.data() : {};
    const weeklyTracks = Object.entries(weekData.trackCounts || {})
      .map(([id, count]) => ({
        kind: 'video',
        videoId: id,
        source: weekData.trackInfo?.[id]?.url || `https://www.youtube.com/watch?v=${id}`,
        title: weekData.trackInfo?.[id]?.title || 'Faixa do YouTube',
        artist: weekData.trackInfo?.[id]?.artist || '',
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        count: Number(count) || 0,
      }))
      .filter((track) => track.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    await updateDoc(userDoc(ownerId), {
      weeklyTop: { weekKey, tracks: weeklyTracks },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Não foi possível atualizar o resumo/top da semana.', error);
  }

  // A retrospectiva pessoal continua salvando mesmo se a publicação das regras
  // do ranking global ainda estiver pendente ou a gravação pública falhar.
  let profileSnapshot;
  try {
    profileSnapshot = await getDoc(userDoc(ownerId));
  } catch (error) {
    console.warn('Estatística pessoal salva; não foi possível verificar o aceite do Top 10 global.', error);
    return { globalRankingUpdated: false };
  }
  if (!hasCurrentGlobalRankingConsent(profileSnapshot.data())) return { globalRankingUpdated: false };

  const rollup = {
    ...metadata,
    playCount: increment(1),
    updatedAt: serverTimestamp(),
    lastEventId: deleteField(),
  };
  const batch = writeBatch(db);
  batch.set(doc(db, 'globalVideoRankings', String(listenYear), 'videos', videoId), rollup, { merge: true });
  batch.set(doc(db, 'globalVideoRankings', 'all-time', 'videos', videoId), rollup, { merge: true });
  try {
    await batch.commit();
    return { globalRankingUpdated: true };
  } catch (error) {
    console.warn('Estatística pessoal salva; não foi possível atualizar o Top 10 global. Verifique se as regras Firestore novas foram publicadas.', error);
    return { globalRankingUpdated: false };
  }
}

export async function loadAnnualListeningStats(year = new Date().getFullYear()) {
  const user = getCurrentUser();
  const emptyStats = {
    videoPlays: 0, distinctVideos: 0, tracks: [], topArtist: null,
    monthSeconds: Array(12).fill(0), peakMonth: null, dailyListening: [],
    periodSeconds: emptyPeriodSeconds(), comparison: null,
  };
  if (!user) return emptyStats;
  const listenYear = Number(year);
  if (!Number.isInteger(listenYear)) throw new Error('Ano inválido.');
  const ownerId = await getMyRitmixelId(user);
  const [snapshot, dailySnapshot, profileSnapshot, radioSnapshot] = await Promise.all([
    getDoc(listeningStatsDoc(ownerId, listenYear)),
    getDocs(listeningDaysCollection(ownerId, listenYear)),
    getDoc(userDoc(ownerId)),
    getDoc(radioStatsDoc(ownerId, listenYear)).catch(() => null),
  ]);
  const data = snapshot.exists() ? snapshot.data() : {};
  const counts = data.trackCounts || {};
  const tracks = Object.entries(counts).map(([videoId, count]) => ({ videoId, count: Number(count) || 0, ...(data.trackInfo?.[videoId] || {}) }))
    .sort((a, b) => b.count - a.count).slice(0, 5);
  const artistCounts = new Map();
  for (const [videoId, rawCount] of Object.entries(counts)) {
    const artist = String(data.trackInfo?.[videoId]?.artist || '').trim();
    const count = Number(rawCount) || 0;
    if (artist && count > 0) artistCounts.set(artist, (artistCounts.get(artist) || 0) + count);
  }
  const topArtist = [...artistCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
    .map(([name, count]) => ({ name, count }))[0] || null;
  const monthSeconds = Array.from({ length: 12 }, (_, index) => {
    const key = `${listenYear}-${String(index + 1).padStart(2, '0')}`;
    return Number(data.listenSecondsByMonth?.[key]) || 0;
  });
  const peakValue = Math.max(...monthSeconds);
  const peakMonth = peakValue > 0 ? { month: monthSeconds.indexOf(peakValue) + 1, seconds: peakValue } : null;
  const distinctVideos = Object.values(counts).filter((count) => Number(count) > 0).length;
  const dailyListening = dailySnapshot.docs
    .map((day) => ({ date: day.id, seconds: Number(day.data().seconds) || 0 }))
    .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day.date) && day.seconds > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const periodSeconds = emptyPeriodSeconds();
  for (const period of LISTENING_PERIODS) periodSeconds[period] = Number(data.listenSecondsByPeriod?.[period]) || 0;

  let comparison = null;
  const now = new Date();
  const currentYear = now.getFullYear();
  if (listenYear < currentYear && snapshot.exists()) {
    const previousYear = listenYear - 1;
    const previousSnapshot = await getDoc(listeningStatsDoc(ownerId, previousYear));
    const previousData = previousSnapshot.exists() ? previousSnapshot.data() : {};
    const yearlySeconds = profileSnapshot.exists() ? profileSnapshot.data().listenSecondsByYear || {} : {};
    comparison = buildAnnualListeningComparison(listenYear, {
      currentYear,
      selectedStats: data,
      previousStats: previousSnapshot.exists() ? previousData : null,
      listenSecondsByYear: yearlySeconds,
    });
  }

  const radio = sanitizeRadioStats(radioSnapshot?.exists() ? radioSnapshot.data() : null);
  return { videoPlays: Number(data.videoPlays) || 0, distinctVideos, tracks, topArtist, monthSeconds, peakMonth, dailyListening, periodSeconds, comparison, radio };
}

// Resumo da semana atual e da anterior: dias de escuta (segundos) +
// documento semanal de reproduções. Semana começa na segunda-feira.
export async function loadWeeklySummary() {
  const empty = { weekKey: weekKeyFor(), dailyListening: [], weekly: null, previousWeekKey: '', previousDailyListening: [], previousWeekly: null };
  const user = getCurrentUser();
  if (!user) return empty;
  const ownerId = await getMyRitmixelId(user);
  const currentWeekKey = weekKeyFor();
  const previousDate = new Date(`${currentWeekKey}T12:00:00`);
  previousDate.setDate(previousDate.getDate() - 7);
  const previousWeekKey = weekKeyFor(previousDate);
  const years = [...new Set([currentWeekKey.slice(0, 4), previousWeekKey.slice(0, 4)].map(Number))];
  const [currentWeek, previousWeek, ...dailySnapshots] = await Promise.all([
    getDoc(listeningWeekDoc(ownerId, currentWeekKey)).catch(() => null),
    getDoc(listeningWeekDoc(ownerId, previousWeekKey)).catch(() => null),
    ...years.map((year) => getDocs(listeningDaysCollection(ownerId, year)).catch(() => null)),
  ]);
  const dailyListening = dailySnapshots.flatMap((snapshot) => (snapshot?.docs || [])
    .map((day) => ({ date: day.id, seconds: Number(day.data().seconds) || 0 })));
  const weeklyFrom = (snapshot) => {
    if (!snapshot?.exists()) return null;
    const data = snapshot.data();
    return {
      plays: Number(data.plays) || 0,
      tracks: Object.entries(data.trackCounts || {}).map(([videoId, count]) => ({
        kind: 'video',
        videoId,
        source: data.trackInfo?.[videoId]?.url || `https://www.youtube.com/watch?v=${videoId}`,
        title: data.trackInfo?.[videoId]?.title || 'Faixa do YouTube',
        artist: data.trackInfo?.[videoId]?.artist || '',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        count: Number(count) || 0,
      })),
    };
  };
  return {
    weekKey: currentWeekKey,
    dailyListening,
    weekly: weeklyFrom(currentWeek),
    previousWeekKey,
    previousDailyListening: dailyListening,
    previousWeekly: weeklyFrom(previousWeek),
  };
}

// Escuta de rádio agregada e privada: tempo por emissora no ano, sem
// histórico minuto a minuto nem localização. Visitante não grava.
export async function recordRadioListening(station, seconds) {
  const user = getCurrentUser();
  const safeSeconds = Math.floor(Number(seconds) || 0);
  const stationId = String(station?.id || '').slice(0, 120);
  if (!user || safeSeconds <= 0 || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(stationId)) return false;
  const ownerId = await getMyRitmixelId(user);
  const year = new Date().getFullYear();
  await setDoc(radioStatsDoc(ownerId, year), {
    totalSeconds: increment(safeSeconds),
    stationSeconds: { [stationId]: increment(safeSeconds) },
    stationInfo: {
      [stationId]: {
        name: String(station?.name || stationId).slice(0, 120),
        subtitle: String(station?.subtitle || '').slice(0, 160),
      },
    },
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return true;
}

// Entradas para derivar conquistas: ano atual + favoritas de rádio.
export async function loadAchievementInputs() {
  const user = getCurrentUser();
  if (!user) return { annual: null, radioFavoriteCount: 0 };
  const ownerId = await getMyRitmixelId(user);
  const [annual, radioPrefs] = await Promise.all([
    loadAnnualListeningStats(new Date().getFullYear()).catch(() => null),
    getDoc(doc(db, 'users', ownerId, 'radio', 'preferences')).catch(() => null),
  ]);
  const favorites = radioPrefs?.exists() ? radioPrefs.data().favorites : [];
  return { annual, radioFavoriteCount: Array.isArray(favorites) ? favorites.length : 0 };
}

export async function loadGlobalVideoRanking(period = 'all-time') {
  const selectedPeriod = period === 'all-time' ? 'all-time' : String(period);
  if (selectedPeriod !== 'all-time' && !/^20\d{2}$/.test(selectedPeriod)) throw new Error('Período do ranking inválido.');
  const rankingCollection = collection(db, 'globalVideoRankings', selectedPeriod, 'videos');
  const snapshot = await getDocs(query(rankingCollection, orderBy('playCount', 'desc'), limit(10)));
  return snapshot.docs.map((item) => {
    const data = item.data();
    const videoId = item.id;
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) return null;
    const playCount = Math.max(0, Math.floor(Number(data.playCount) || 0));
    if (!playCount) return null;
    return {
      videoId,
      title: typeof data.title === 'string' ? data.title.slice(0, 160) : 'Vídeo do YouTube',
      artist: typeof data.artist === 'string' ? data.artist.slice(0, 120) : '',
      playCount,
    };
  }).filter(Boolean);
}

export async function saveListeningInterval(startMs, endMs) {
  const user = getCurrentUser();
  if (!user) return { seconds: 0, byYear: {}, byMonth: {}, byDate: {}, byPeriodByYear: {} };
  const interval = splitListeningInterval(Number(startMs), Number(endMs));
  if (!interval.seconds) return interval;
  const ritmixelId = await getMyRitmixelId(user);
  const profileRef = userDoc(ritmixelId);
  const years = Object.keys(interval.byYear);
  const yearRefs = years.map((year) => listeningStatsDoc(ritmixelId, Number(year)));
  const dayEntries = Object.entries(interval.byDate);
  const dayRefs = dayEntries.map(([date]) => listeningDayDoc(ritmixelId, Number(date.slice(0, 4)), date));

  await runTransaction(db, async (transaction) => {
    // Leia todos os documentos antes de escrever; a transação serializa o marker
    // de cobertura com flushes concorrentes e preserva sua primeira data.
    const [profileSnapshot, ...snapshots] = await Promise.all([
      transaction.get(profileRef),
      ...yearRefs.map((ref) => transaction.get(ref)),
      ...dayRefs.map((ref) => transaction.get(ref)),
    ]);
    if (!profileSnapshot.exists()) throw new Error('O perfil ainda não está disponível para salvar a escuta.');
    const profileUpdates = { listenTotalSeconds: increment(interval.seconds), updatedAt: serverTimestamp() };
    for (const [yearKey, seconds] of Object.entries(interval.byYear)) {
      profileUpdates[`listenSecondsByYear.${yearKey}`] = increment(seconds);
    }
    transaction.update(profileRef, profileUpdates);

    const yearSnapshots = snapshots.slice(0, yearRefs.length);
    years.forEach((year, index) => {
      const snapshot = yearSnapshots[index];
      const listenSecondsByMonth = Object.fromEntries(Object.entries(interval.byMonth)
        .filter(([monthKey]) => monthKey.startsWith(`${year}-`))
        .map(([monthKey, seconds]) => [monthKey, increment(seconds)]));
      const periodIncrements = Object.fromEntries(LISTENING_PERIODS.map((period) => [
        period,
        increment(Number(interval.byPeriodByYear[year]?.[period]) || 0),
      ]));
      const yearData = {
        listenSecondsByMonth,
        listenSecondsByPeriod: periodIncrements,
        updatedAt: serverTimestamp(),
      };
      if (!snapshot.exists() || typeof snapshot.data().metricsCoverageStartDate !== 'string') {
        const firstActivityDate = Object.keys(interval.byDate).find((date) => date.startsWith(`${year}-`));
        if (firstActivityDate) yearData.metricsCoverageStartDate = firstActivityDate;
      }
      transaction.set(yearRefs[index], yearData, { merge: true });
    });

    const daySnapshots = snapshots.slice(yearRefs.length);
    dayEntries.forEach(([date, seconds], index) => {
      const daySnapshot = daySnapshots[index];
      const dayData = { seconds: increment(seconds), updatedAt: serverTimestamp() };
      if (!daySnapshot.exists()) transaction.set(dayRefs[index], { seconds, updatedAt: serverTimestamp() });
      else transaction.update(dayRefs[index], dayData);
    });
  });
  return interval;
}


const PLAYLISTS_SUBCOLLECTION = 'ritmixelPlaylists';
const SAVED_PLAYLISTS_SUBCOLLECTION = 'savedPlaylists';
const playlistCollection = (ownerId) => collection(db, 'users', ownerId, PLAYLISTS_SUBCOLLECTION);
const playlistDoc = (ownerId, playlistId) => doc(db, 'users', ownerId, PLAYLISTS_SUBCOLLECTION, playlistId);
const savedPlaylistCollection = (ownerId) => collection(db, 'users', ownerId, SAVED_PLAYLISTS_SUBCOLLECTION);
const savedPlaylistDoc = (ownerId, saveId) => doc(db, 'users', ownerId, SAVED_PLAYLISTS_SUBCOLLECTION, saveId);

function isPlaylistId(value) {
  return value === 'favorites' || ALL_CUSTOM_PLAYLIST_SLOTS.includes(value);
}

function createPlaylistItem(rawValue, allowYouTubePlaylist = false, knownData = {}) {
  const source = typeof rawValue === 'string' ? rawValue.trim() : String(knownData.source || '').trim();
  const parsed = parseYouTubeLink(source);
  if (!parsed || (parsed.kind === 'playlist' && !allowYouTubePlaylist)) {
    throw new Error(allowYouTubePlaylist
      ? 'Cole um link válido de vídeo ou playlist do YouTube.'
      : 'Playlists do YouTube não podem entrar em playlists Ritmixel comuns; use um link de vídeo.');
  }
  return {
    trackId: String(knownData.trackId || globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`),
    kind: parsed.kind,
    videoId: parsed.videoId,
    playlistId: parsed.playlistId,
    source,
    title: String(knownData.title || '').slice(0, 160),
    artist: String(knownData.artist || '').slice(0, 120),
    thumbnail: parsed.kind === 'video'
      ? (typeof knownData.thumbnail === 'string' && /^https:\/\/(?:i\.ytimg\.com|img\.youtube\.com)\//i.test(knownData.thumbnail)
        ? knownData.thumbnail
        : `https://i.ytimg.com/vi/${encodeURIComponent(parsed.videoId)}/hqdefault.jpg`)
      : '',
    addedAt: Number(knownData.addedAt) || Date.now(),
  };
}

function playlistFromSnapshot(snapshot) {
  const data = snapshot.data();
  const allowYouTubePlaylist = snapshot.id === 'favorites';
  const items = Array.isArray(data.items) ? data.items.map((item) => {
    try { return createPlaylistItem(item, allowYouTubePlaylist, item); } catch { return null; }
  }).filter(Boolean) : [];
  return {
    playlistId: snapshot.id,
    ownerId: data.ownerId,
    title: data.title || (snapshot.id === 'favorites' ? 'Favoritos' : 'Playlist Ritmixel'),
    type: data.type || (snapshot.id === 'favorites' ? 'favorites' : 'custom'),
    visibility: data.visibility === 'public' ? 'public' : 'private',
    items,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function basePlaylistData(ownerId, playlistId, title, visibility) {
  return {
    ownerId,
    playlistId,
    title,
    type: playlistId === 'favorites' ? 'favorites' : 'custom',
    visibility: visibility === 'public' ? 'public' : 'private',
    items: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

async function ensureFavoritesPlaylist(ownerId) {
  const ref = playlistDoc(ownerId, 'favorites');
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) transaction.set(ref, basePlaylistData(ownerId, 'favorites', 'Favoritos', 'private'));
  });
}

export async function loadRitmixelPlaylists(ownerId) {
  if (!getCurrentUser()) throw new Error('Entre com Google para ver playlists Ritmixel.');
  if (typeof ownerId !== 'string' || !RITMIXEL_ID_PATTERN.test(ownerId)) throw new Error('ID Ritmixel inválido.');
  const myId = await getMyRitmixelId();
  if (ownerId === myId) await ensureFavoritesPlaylist(ownerId);
  const ref = playlistCollection(ownerId);
  const snapshot = ownerId === myId
    ? await getDocs(ref)
    : await getDocs(query(ref, where('visibility', '==', 'public')));
  return snapshot.docs.map(playlistFromSnapshot)
    .sort((a, b) => (a.playlistId === 'favorites' ? -1 : b.playlistId === 'favorites' ? 1 : a.title.localeCompare(b.title, 'pt-BR')));
}

export async function loadSavedRitmixelPlaylists(viewerId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para ver playlists salvas.');
  const myId = await getMyRitmixelId(user);
  const targetId = viewerId || myId;
  if (!RITMIXEL_ID_PATTERN.test(targetId)) throw new Error('ID Ritmixel inválido.');
  const ref = savedPlaylistCollection(targetId);
  const refs = targetId === myId
    ? await getDocs(ref)
    : await getDocs(query(ref, where('visibility', '==', 'public')));
  const saved = await Promise.all(refs.docs.map(async (savedSnapshot) => {
    const refData = savedSnapshot.data();
    if (!RITMIXEL_ID_PATTERN.test(refData.sourceOwnerId || '') || !isPlaylistId(refData.sourcePlaylistId)) return null;
    try {
      const sourceSnapshot = await getDoc(playlistDoc(refData.sourceOwnerId, refData.sourcePlaylistId));
      if (!sourceSnapshot.exists() || sourceSnapshot.data().visibility !== 'public') return null;
      return { ...playlistFromSnapshot(sourceSnapshot), saveId: savedSnapshot.id, saved: true };
    } catch { return null; }
  }));
  return saved.filter(Boolean).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}

export async function createRitmixelPlaylist(title, visibility = 'private') {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para criar uma playlist.');
  const ownerId = await getMyRitmixelId(user);
  const safeTitle = String(title || '').trim().slice(0, 50);
  if (!safeTitle) throw new Error('Digite um nome para a playlist.');
  if (!['public', 'private'].includes(visibility)) throw new Error('Escolha uma visibilidade válida.');
  return runTransaction(db, async (transaction) => {
    const snapshots = [];
    for (const slot of ALL_CUSTOM_PLAYLIST_SLOTS) snapshots.push(await transaction.get(playlistDoc(ownerId, slot)));
    const existingSlots = snapshots.filter((snapshot) => snapshot.exists()).map((snapshot) => snapshot.id);
    const playlistId = getNewCustomPlaylistSlot(existingSlots);
    if (!playlistId) throw new Error(`Limite de ${MAX_CUSTOM_PLAYLISTS} playlists criadas atingido. Apague uma para criar outra.`);
    transaction.set(playlistDoc(ownerId, playlistId), basePlaylistData(ownerId, playlistId, safeTitle, visibility));
    return { playlistId, ownerId, title: safeTitle, type: 'custom', visibility, items: [] };
  });
}

export async function updateRitmixelPlaylist(playlistId, updates) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para editar playlists.');
  if (!isPlaylistId(playlistId)) throw new Error('Playlist inválida.');
  const ownerId = await getMyRitmixelId(user);
  const ref = playlistDoc(ownerId, playlistId);
  const safeUpdates = {};
  if (Object.hasOwn(updates, 'title')) {
    const title = String(updates.title || '').trim().slice(0, 50);
    if (playlistId === 'favorites' && title !== 'Favoritos') throw new Error('A playlist Favoritos não pode ser renomeada.');
    if (!title) throw new Error('O nome da playlist não pode ficar vazio.');
    safeUpdates.title = title;
  }
  if (Object.hasOwn(updates, 'visibility')) {
    if (!['public', 'private'].includes(updates.visibility)) throw new Error('Escolha uma visibilidade válida.');
    safeUpdates.visibility = updates.visibility;
  }
  if (!Object.keys(safeUpdates).length) return;
  await updateDoc(ref, { ...safeUpdates, updatedAt: serverTimestamp() });
}

export async function deleteRitmixelPlaylist(playlistId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para apagar playlists.');
  if (!ALL_CUSTOM_PLAYLIST_SLOTS.includes(playlistId)) throw new Error('A playlist Favoritos é fixa e não pode ser apagada.');
  const ownerId = await getMyRitmixelId(user);
  await deleteDoc(playlistDoc(ownerId, playlistId));
}

export async function addRitmixelPlaylistItem(playlistId, rawLink, metadata = {}) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para salvar músicas em playlists.');
  if (!isPlaylistId(playlistId)) throw new Error('Playlist inválida.');
  const ownerId = await getMyRitmixelId(user);
  if (playlistId === 'favorites') await ensureFavoritesPlaylist(ownerId);
  const ref = playlistDoc(ownerId, playlistId);
  const parsed = parseYouTubeLink(String(rawLink || '').trim());
  if (!parsed) throw new Error('Cole um link válido do YouTube.');
  if (parsed.kind === 'playlist' && playlistId !== 'favorites') throw new Error('Playlists do YouTube só podem ser adicionadas aos Favoritos.');
  const item = createPlaylistItem(String(rawLink).trim(), playlistId === 'favorites', metadata);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Essa playlist não existe mais. Atualize a janela.');
    const current = playlistFromSnapshot(snapshot).items;
    if (current.some((entry) => entry.kind === item.kind && (entry.kind === 'video' ? entry.videoId === item.videoId : entry.playlistId === item.playlistId))) {
      throw new Error('Esse link já está nessa playlist.');
    }
    const limit = getPlaylistItemLimit(playlistId);
    if (!canAddPlaylistItem(playlistId, current.length)) throw new Error(`Essa playlist chegou ao limite de ${limit} links.`);
    transaction.update(ref, { items: [...current, item], updatedAt: serverTimestamp() });
  });
  return item;
}

export async function updateRitmixelPlaylistItemsMetadata(playlistId, metadataUpdates = []) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para atualizar os itens da playlist.');
  if (!isPlaylistId(playlistId) || !Array.isArray(metadataUpdates) || !metadataUpdates.length) return;
  const updates = new Map(metadataUpdates.filter((item) => item && typeof item.trackId === 'string').map((item) => [item.trackId, {
    title: typeof item.title === 'string' ? item.title.trim().slice(0, 160) : '',
    artist: typeof item.artist === 'string' ? item.artist.trim().slice(0, 120) : '',
    thumbnail: typeof item.thumbnail === 'string' && /^https:\/\/(?:i\.ytimg\.com|img\.youtube\.com)\//i.test(item.thumbnail) ? item.thumbnail : '',
  }]));
  if (!updates.size) return;
  const ownerId = await getMyRitmixelId(user);
  const ref = playlistDoc(ownerId, playlistId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) return;
    const current = playlistFromSnapshot(snapshot).items;
    let changed = false;
    for (let index = 0; index < current.length; index += 1) {
      const item = current[index];
      const metadata = updates.get(item.trackId);
      if (!metadata || item.kind !== 'video') continue;
      current[index] = { ...item, title: item.title || metadata.title, artist: item.artist || metadata.artist, thumbnail: item.thumbnail || metadata.thumbnail };
      changed ||= current[index].title !== item.title || current[index].artist !== item.artist || current[index].thumbnail !== item.thumbnail;
    }
    if (!changed) return;
    transaction.update(ref, { items: current, updatedAt: serverTimestamp() });
  });
}

export async function removeRitmixelPlaylistItem(playlistId, trackId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para editar playlists.');
  if (!isPlaylistId(playlistId)) throw new Error('Playlist inválida.');
  const ownerId = await getMyRitmixelId(user);
  const ref = playlistDoc(ownerId, playlistId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Essa playlist não existe mais.');
    const items = playlistFromSnapshot(snapshot).items.filter((item) => item.trackId !== trackId);
    transaction.update(ref, { items, updatedAt: serverTimestamp() });
  });
}

export async function savePublicPlaylistToMyProfile(sourceOwnerId, sourcePlaylistId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para adicionar playlists ao seu perfil.');
  const ownerId = await getMyRitmixelId(user);
  if (!RITMIXEL_ID_PATTERN.test(sourceOwnerId || '') || !isPlaylistId(sourcePlaylistId)) throw new Error('Playlist pública inválida.');
  if (ownerId === sourceOwnerId) throw new Error('Essa playlist já está no seu perfil.');
  const sourceSnapshot = await getDoc(playlistDoc(sourceOwnerId, sourcePlaylistId));
  if (!sourceSnapshot.exists() || sourceSnapshot.data().visibility !== 'public') throw new Error('Essa playlist não está mais pública.');
  const saveId = `${sourceOwnerId}__${sourcePlaylistId}`;
  const ref = savedPlaylistDoc(ownerId, saveId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) transaction.set(ref, {
      sourceOwnerId,
      sourcePlaylistId,
      visibility: 'public',
      savedAt: serverTimestamp(),
    });
  });
  return saveId;
}

export async function removeSavedRitmixelPlaylist(saveId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para remover playlists salvas.');
  const ownerId = await getMyRitmixelId(user);
  await deleteDoc(savedPlaylistDoc(ownerId, saveId));
}

// --- Cápsula do tempo, fita colaborativa, passaporte e prateleira ------
// Cápsula: o envelope (quem mandou, para quem, quando abre) fica em
// timeCapsules/{id}; música e recado ficam no documento filho
// content/payload, que as regras só liberam para quem recebe depois da
// data de abertura. Esconder na tela não bastaria.
// Fita colaborativa: collabTapes/{id} + entries/{dono__slot}; o slot
// determinístico garante no máximo 3 indicações por pessoa nas regras.

const capsuleDoc = (capsuleId) => doc(db, 'timeCapsules', capsuleId);
const capsuleContentDoc = (capsuleId) => doc(db, 'timeCapsules', capsuleId, 'content', 'payload');
const collabTapeDoc = (tapeId) => doc(db, 'collabTapes', tapeId);
const collabEntriesCollection = (tapeId) => collection(db, 'collabTapes', tapeId, 'entries');
const collabEntryDoc = (tapeId, entryId) => doc(db, 'collabTapes', tapeId, 'entries', entryId);

function serializeCapsule(snapshot) {
  const data = snapshot.data() || {};
  return {
    id: snapshot.id,
    senderId: data.senderId || '',
    recipientId: data.recipientId || '',
    opensAt: data.opensAt || null,
    createdAt: data.createdAt || null,
    openedAt: data.openedAt || null,
    test: data.test === true,
  };
}

export async function createTimeCapsule({ recipientId, track, message = '', test = false } = {}) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para criar uma cápsula do tempo.');
  const senderId = await getMyRitmixelId(user);
  const recipient = String(recipientId || '').trim().toUpperCase();
  if (!RITMIXEL_ID_PATTERN.test(recipient)) throw new Error('Escolha para quem a cápsula vai.');
  const cleanTrack = sanitizeFeatureTrack(track);
  if (!cleanTrack) throw new Error('Cole um link válido de vídeo do YouTube ou use a música atual.');
  const cleanMessage = validateCapsuleMessage(message);
  const opensAt = capsuleOpensAt(new Date(), { test: test === true });
  if (!opensAt) throw new Error('Não foi possível definir a data de abertura.');

  // Limites anti-spam: no máximo 2 pendentes por par (inclusive para si
  // mesmo) e 20 pendentes recebidas por pessoa. Cápsulas antigas acima do
  // limite novo continuam valendo e contam aqui até abrirem; as regras só
  // aceitam cápsulas novas nos slots 0 e 1.
  const [sentSnapshot, receivedSnapshot] = await Promise.all([
    getDocs(query(collection(db, 'timeCapsules'), where('senderId', '==', senderId), where('recipientId', '==', recipient))),
    getDocs(query(collection(db, 'timeCapsules'), where('recipientId', '==', recipient))),
  ]);
  const pendingReceived = receivedSnapshot.docs.filter((item) => !item.data().openedAt).length;
  if (recipient !== senderId && pendingReceived >= CAPSULE_PENDING_RECEIVED_LIMIT) {
    throw new Error('Essa pessoa já tem muitas cápsulas esperando para abrir. Tente de novo depois.');
  }
  const decision = capsuleCreationDecision(
    sentSnapshot.docs.map(serializeCapsule),
    senderId,
    recipient,
  );
  const { slot } = decision;
  if (slot < 0 && decision.reason === 'pending-limit') {
    const destination = recipient === senderId ? 'para você mesmo' : 'para essa pessoa';
    if (decision.pendingCount > CAPSULE_PENDING_LIMIT_PER_PAIR) {
      throw new Error(`Você já tem ${decision.pendingCount} cápsulas pendentes ${destination}, acima do limite atual de ${CAPSULE_PENDING_LIMIT_PER_PAIR}. As que já existem continuam valendo; espere abrir até ficar com menos de ${CAPSULE_PENDING_LIMIT_PER_PAIR} para enviar outra.`);
    }
    throw new Error(`Você já tem ${CAPSULE_PENDING_LIMIT_PER_PAIR} cápsulas pendentes ${destination}. Espere uma abrir para enviar outra.`);
  }
  if (slot < 0) {
    throw new Error(recipient === senderId
      ? 'Os espaços das suas cápsulas estão ocupados por cápsulas já abertas. Apague uma aberta para lacrar outra.'
      : 'Os espaços de cápsulas para essa pessoa estão ocupados por cápsulas já abertas. Espere a pessoa apagar uma aberta para enviar outra.');
  }
  const capsuleId = capsuleSlotId(senderId, recipient, slot);

  const batch = writeBatch(db);
  batch.set(capsuleDoc(capsuleId), {
    senderId,
    recipientId: recipient,
    opensAt,
    createdAt: serverTimestamp(),
    openedAt: null,
    test: test === true,
  });
  batch.set(capsuleContentDoc(capsuleId), {
    senderId,
    recipientId: recipient,
    track: cleanTrack,
    message: cleanMessage,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
  return { id: capsuleId, opensAt };
}

export async function loadTimeCapsules() {
  const user = getCurrentUser();
  if (!user) return { received: [], sent: [] };
  const myId = await getMyRitmixelId(user);
  const [receivedSnapshot, sentSnapshot] = await Promise.all([
    getDocs(query(collection(db, 'timeCapsules'), where('recipientId', '==', myId))),
    getDocs(query(collection(db, 'timeCapsules'), where('senderId', '==', myId))),
  ]);
  const sortByOpen = (a, b) => (a.opensAt?.toMillis?.() || 0) - (b.opensAt?.toMillis?.() || 0);
  return {
    received: receivedSnapshot.docs.map(serializeCapsule).sort(sortByOpen),
    sent: sentSnapshot.docs.map(serializeCapsule).filter((item) => item.recipientId !== myId).sort(sortByOpen),
  };
}

// Busca o conteúdo e marca a abertura. Antes da data, as regras negam a
// leitura do conteúdo para quem recebe, mesmo chamando direto.
export async function openTimeCapsule(capsuleId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para abrir sua cápsula.');
  const myId = await getMyRitmixelId(user);
  const envelopeSnapshot = await getDoc(capsuleDoc(capsuleId));
  if (!envelopeSnapshot.exists()) throw new Error('Essa cápsula não existe mais.');
  const envelope = serializeCapsule(envelopeSnapshot);
  if (envelope.recipientId !== myId && envelope.senderId !== myId) {
    throw new Error('Essa cápsula não é sua.');
  }
  const contentSnapshot = await getDoc(capsuleContentDoc(capsuleId));
  if (!contentSnapshot.exists()) throw new Error('O conteúdo dessa cápsula não foi encontrado.');
  const content = contentSnapshot.data();
  if (envelope.recipientId === myId && !envelope.openedAt) {
    await updateDoc(capsuleDoc(capsuleId), { openedAt: serverTimestamp() }).catch(() => {});
  }
  return {
    ...envelope,
    track: sanitizeFeatureTrack(content.track),
    message: validateCapsuleMessage(content.message),
  };
}

export async function deleteTimeCapsule(capsuleId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para apagar a cápsula.');
  const batch = writeBatch(db);
  batch.delete(capsuleContentDoc(capsuleId));
  batch.delete(capsuleDoc(capsuleId));
  await batch.commit();
}


// Cápsulas abertas num ano, para a retrospectiva citar. Só títulos e quem
// mandou; o recado continua só na cápsula.
export async function loadOpenedCapsulesForYear(year) {
  const user = getCurrentUser();
  if (!user) return [];
  const myId = await getMyRitmixelId(user);
  const snapshot = await getDocs(query(collection(db, 'timeCapsules'), where('recipientId', '==', myId)));
  const opened = snapshot.docs.map(serializeCapsule).filter((capsule) => {
    const openedAt = capsule.openedAt?.toDate?.();
    return openedAt && openedAt.getFullYear() === Number(year);
  });
  const result = [];
  for (const capsule of opened) {
    try {
      const content = await getDoc(capsuleContentDoc(capsule.id));
      const track = sanitizeFeatureTrack(content.data()?.track);
      result.push({ senderId: capsule.senderId, title: track?.title || '', artist: track?.artist || '' });
    } catch { /* sem conteúdo legível, a retrospectiva só não cita essa */ }
  }
  return result;
}

function serializeCollabTape(snapshot) {
  const data = snapshot.data() || {};
  return {
    id: snapshot.id,
    ownerId: data.ownerId || '',
    year: Number(data.year) || new Date().getFullYear(),
    title: String(data.title || 'Fita da turma').slice(0, 60),
    participantIds: Array.isArray(data.participantIds) ? data.participantIds.filter((id) => RITMIXEL_ID_PATTERN.test(id)) : [],
    status: data.status === 'closed' ? 'closed' : 'open',
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
    closedAt: data.closedAt || null,
  };
}

export async function createCollabTape(title = '') {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para criar a fita da turma.');
  const ownerId = await getMyRitmixelId(user);
  const year = new Date().getFullYear();
  const ref = doc(collection(db, 'collabTapes'));
  await setDoc(ref, {
    ownerId,
    year,
    title: String(title || `Fita da turma ${year}`).trim().slice(0, 60) || `Fita da turma ${year}`,
    participantIds: [ownerId],
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    closedAt: null,
  });
  return ref.id;
}

export async function loadCollabTapes() {
  const user = getCurrentUser();
  if (!user) return [];
  const myId = await getMyRitmixelId(user);
  const snapshot = await getDocs(query(
    collection(db, 'collabTapes'),
    where('participantIds', 'array-contains', myId),
  ));
  return snapshot.docs.map(serializeCollabTape)
    .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
}

export async function loadCollabEntries(tapeId) {
  const snapshot = await getDocs(collabEntriesCollection(tapeId));
  return snapshot.docs.map((item) => {
    const data = item.data() || {};
    return {
      id: item.id,
      suggesterId: data.suggesterId || '',
      track: sanitizeFeatureTrack(data.track),
      votes: Array.isArray(data.votes) ? data.votes.filter((id) => RITMIXEL_ID_PATTERN.test(id)) : [],
      createdAt: data.createdAt || null,
    };
  }).filter((entry) => entry.track);
}

export async function inviteToCollabTape(tapeId, friendId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para convidar para a fita.');
  const target = String(friendId || '').trim().toUpperCase();
  if (!RITMIXEL_ID_PATTERN.test(target)) throw new Error('Escolha um amigo para convidar.');
  await updateDoc(collabTapeDoc(tapeId), {
    participantIds: arrayUnion(target),
    updatedAt: serverTimestamp(),
  });
}

export async function removeFromCollabTape(tapeId, participantId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para sair da fita.');
  const target = String(participantId || '').trim().toUpperCase();
  await updateDoc(collabTapeDoc(tapeId), {
    participantIds: arrayRemove(target),
    updatedAt: serverTimestamp(),
  });
}

export async function closeCollabTape(tapeId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para encerrar a fita.');
  await updateDoc(collabTapeDoc(tapeId), {
    status: 'closed',
    closedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// Exclui a fita inteira: todas as indicações (os votos moram dentro
// delas) e a fita, num lote atômico só. Se o lote falhar, nada some —
// não fica fita sem indicações nem indicação órfã. Só o dono exclui,
// aberta ou encerrada; as regras repetem essa trava no servidor.
export async function deleteCollabTape(tapeId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para excluir a fita.');
  const myId = await getMyRitmixelId(user);
  const tapeSnapshot = await getDoc(collabTapeDoc(tapeId));
  if (!tapeSnapshot.exists()) throw new Error('Essa fita já foi excluída.');
  const tape = serializeCollabTape(tapeSnapshot);
  if (!canDeleteCollabTape(tape, myId)) {
    throw new Error('Só o dono pode excluir esta fita.');
  }
  const entriesSnapshot = await getDocs(collabEntriesCollection(tapeId));
  const entryIds = collabTapeDeletionEntryIds(entriesSnapshot.docs);
  const batch = writeBatch(db);
  for (const entryId of entryIds) batch.delete(collabEntryDoc(tapeId, entryId));
  batch.delete(collabTapeDoc(tapeId));
  await batch.commit();
  return { id: tapeId, deletedEntries: entryIds.length };
}

// Avisa quem está com a fita aberta se ela sumir (excluída pelo dono).
// Depois da exclusão a regra de leitura não encontra mais o documento,
// então o erro de permissão do ouvinte também conta como "sumiu".
export function subscribeCollabTape(tapeId, onGone) {
  if (!tapeId || typeof onGone !== 'function') return () => {};
  let settled = false;
  const notifyGone = () => {
    if (settled) return;
    settled = true;
    onGone();
  };
  return onSnapshot(collabTapeDoc(tapeId), (snapshot) => {
    if (!snapshot.exists()) notifyGone();
  }, () => notifyGone());
}

export async function addCollabEntry(tapeId, track) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para indicar uma música.');
  const myId = await getMyRitmixelId(user);
  const cleanTrack = sanitizeFeatureTrack(track);
  if (!cleanTrack) throw new Error('Cole um link válido de vídeo do YouTube ou use a música atual.');
  const entries = await loadCollabEntries(tapeId);
  if (entries.some((entry) => entry.track.videoId === cleanTrack.videoId)) {
    throw new Error('Essa música já foi indicada nessa fita.');
  }
  const slot = freeCollabSlot(entries.map((entry) => entry.id), myId);
  if (slot < 0) throw new Error('Você já indicou suas 3 músicas nessa fita.');
  const entryId = collabEntrySlotId(myId, slot);
  await setDoc(collabEntryDoc(tapeId, entryId), {
    suggesterId: myId,
    track: cleanTrack,
    votes: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return entryId;
}

export async function removeCollabEntry(tapeId, entryId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para retirar a indicação.');
  await deleteDoc(collabEntryDoc(tapeId, entryId));
}

export async function voteCollabEntry(tapeId, entryId, vote) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para votar.');
  const myId = await getMyRitmixelId(user);
  await updateDoc(collabEntryDoc(tapeId, entryId), {
    votes: vote ? arrayUnion(myId) : arrayRemove(myId),
    updatedAt: serverTimestamp(),
  });
}

// Entradas reais para passaporte e prateleira: reproduções de todos os
// anos guardados e tempo de rádio. Só o dono lê as próprias estatísticas.
export async function loadListeningCatalogInputs() {
  const user = getCurrentUser();
  if (!user) return { tracks: [], radioSeconds: 0 };
  const ownerId = await getMyRitmixelId(user);
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 8 }, (_, index) => currentYear - index);
  const [statsSnapshots, radioSnapshots] = await Promise.all([
    Promise.all(years.map((year) => getDoc(listeningStatsDoc(ownerId, year)).catch(() => null))),
    Promise.all(years.map((year) => getDoc(radioStatsDoc(ownerId, year)).catch(() => null))),
  ]);
  const byVideo = new Map();
  for (const snapshot of statsSnapshots) {
    if (!snapshot?.exists()) continue;
    const data = snapshot.data();
    for (const [videoId, rawCount] of Object.entries(data.trackCounts || {})) {
      const count = Math.max(0, Math.floor(Number(rawCount) || 0));
      if (!count) continue;
      const info = data.trackInfo?.[videoId] || {};
      const current = byVideo.get(videoId) || { videoId, count: 0, title: '', artist: '' };
      current.count += count;
      if (!current.title && info.title) current.title = String(info.title);
      if (!current.artist && info.artist) current.artist = String(info.artist);
      byVideo.set(videoId, current);
    }
  }
  const radioSeconds = radioSnapshots.reduce((sum, snapshot) => (
    sum + (snapshot?.exists() ? Math.max(0, Number(snapshot.data().totalSeconds) || 0) : 0)
  ), 0);
  return { tracks: [...byVideo.values()], radioSeconds };
}

// Resumos públicos enxutos no perfil: prateleira (artistas mais ouvidos)
// e passaporte (só contagem/porcentagem, sem histórico detalhado).
export async function saveProfileShowcase({ vinylShelf, passportSummary } = {}) {
  const user = getCurrentUser();
  if (!user) return false;
  const ownerId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ownerId), {
    vinylShelf: sanitizeVinylShelf(vinylShelf),
    passportSummary: sanitizePassportSummary(passportSummary),
    updatedAt: serverTimestamp(),
  });
  return true;
}

function createSubscriptionScope(onError) {
  let active = true;
  const stops = new Set();
  return {
    get active() { return active; },
    track(stop) {
      if (!active) { stop(); return () => {}; }
      stops.add(stop);
      return () => {
        if (stops.delete(stop)) stop();
      };
    },
    fail(error) {
      if (active && typeof onError === 'function') onError(error);
    },
    unsubscribe() {
      if (!active) return;
      active = false;
      for (const stop of stops) stop();
      stops.clear();
    },
  };
}

function validSubscriptionId(id) {
  if (typeof id !== 'string' || !RITMIXEL_ID_PATTERN.test(id)) throw new Error('ID Ritmixel inválido.');
}

function comparePlaylistNames(a, b) {
  return a.playlistId === 'favorites' ? -1 : b.playlistId === 'favorites' ? 1 : a.title.localeCompare(b.title, 'pt-BR');
}

function compareSavedPlaylistNames(a, b) {
  return a.title.localeCompare(b.title, 'pt-BR');
}

export function subscribeToOwnProfile(ritmixelId, user, onNext, onError) {
  validSubscriptionId(ritmixelId);
  if (!user) throw new Error('Entre com Google para acessar seu perfil.');
  const scope = createSubscriptionScope(onError);
  scope.track(onSnapshot(userDoc(ritmixelId), (snapshot) => {
    if (!scope.active) return;
    if (!snapshot.exists()) { onNext(null); return; }
    const data = snapshot.data();
    onNext({
      ...serializeProfile(data, user, ritmixelId),
      legalAcceptance: {
        termsVersion: typeof data.termsVersion === 'string' ? data.termsVersion : '',
        privacyVersion: typeof data.privacyVersion === 'string' ? data.privacyVersion : '',
        legalAcceptedAt: data.legalAcceptedAt || null,
      },
    });
  }, (error) => scope.fail(error)));
  return scope.unsubscribe;
}

export function subscribeToPublicProfile(ritmixelId, onNext, onError) {
  if (!getCurrentUser()) throw new Error('Entre com Google para pesquisar perfis.');
  const id = String(ritmixelId || '').trim().toUpperCase();
  validSubscriptionId(id);
  const scope = createSubscriptionScope(onError);
  // Se a pessoa bloquear você com o perfil aberto, o perfil fecha com aviso.
  let myId = '';
  getMyRitmixelId().then((value) => { myId = value; }).catch(() => {});
  scope.track(onSnapshot(userDoc(id), (snapshot) => {
    if (!scope.active) return;
    if (!snapshot.exists()) { onNext(null); return; }
    if (myId && id !== myId && hasBlockedUser(snapshot.data(), myId)) {
      onNext({ ritmixelId: id, blockedByTarget: true });
      return;
    }
    onNext(publicProfileView(snapshot.data(), id));
  }, (error) => scope.fail(error)));
  return scope.unsubscribe;
}

export function subscribeToFriendProfiles(ownerId, onNext, onError) {
  validSubscriptionId(ownerId);
  const scope = createSubscriptionScope(onError);
  const friendStops = new Map();
  const friendProfiles = new Map();
  let friendIds = [];
  let ownBlockedIds = [];
  const publish = () => {
    if (scope.active) {
      onNext(friendIds
        .filter((id) => !ownBlockedIds.includes(id))
        .map((id) => friendProfiles.get(id))
        .filter(Boolean));
    }
  };
  scope.track(onSnapshot(userDoc(ownerId), (snapshot) => {
    if (!scope.active) return;
    const rawIds = snapshot.exists() && Array.isArray(snapshot.data().friends) ? snapshot.data().friends : [];
    ownBlockedIds = snapshot.exists() ? sanitizeRitmixelIdList(snapshot.data().blockedUsers, MAX_BLOCKED_USERS) : [];
    friendIds = [...new Set(rawIds.filter((id) => typeof id === 'string' && RITMIXEL_ID_PATTERN.test(id)))];
    for (const [id, stop] of friendStops) {
      if (!friendIds.includes(id)) {
        stop();
        friendStops.delete(id);
        friendProfiles.delete(id);
      }
    }
    for (const id of friendIds) {
      if (friendStops.has(id)) continue;
      const listener = { stop: () => {} };
      friendStops.set(id, listener);
      listener.stop = scope.track(onSnapshot(userDoc(id), (friendSnapshot) => {
        if (!scope.active || friendStops.get(id) !== listener) return;
        friendProfiles.set(id, friendSnapshot.exists() && !hasBlockedUser(friendSnapshot.data(), ownerId)
          ? publicProfileView(friendSnapshot.data(), id)
          : null);
        publish();
      }, (error) => {
        if (friendStops.get(id) === listener) scope.fail(error);
      }));
    }
    publish();
  }, (error) => scope.fail(error)));
  return scope.unsubscribe;
}

export function subscribeToNotifications(ownerId, onNext, onError) {
  validSubscriptionId(ownerId);
  const scope = createSubscriptionScope(onError);
  scope.track(onSnapshot(query(collection(db, NOTIFICATIONS), where('recipientId', '==', ownerId)), (snapshot) => {
    if (!scope.active) return;
    onNext(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
  }, (error) => scope.fail(error)));
  return scope.unsubscribe;
}

export function subscribeToRitmixelPlaylists(ownerId, onNext, onError) {
  validSubscriptionId(ownerId);
  const scope = createSubscriptionScope(onError);
  (async () => {
    try {
      const user = getCurrentUser();
      if (!user) throw new Error('Entre com Google para ver playlists Ritmixel.');
      const myId = await getMyRitmixelId(user);
      if (!scope.active) return;
      if (ownerId === myId) await ensureFavoritesPlaylist(ownerId);
      if (!scope.active) return;
      const ref = playlistCollection(ownerId);
      const source = ownerId === myId ? ref : query(ref, where('visibility', '==', 'public'));
      scope.track(onSnapshot(source, (snapshot) => {
        if (!scope.active) return;
        onNext(snapshot.docs.map(playlistFromSnapshot).sort(comparePlaylistNames));
      }, (error) => scope.fail(error)));
    } catch (error) { scope.fail(error); }
  })();
  return scope.unsubscribe;
}

export function subscribeToSavedRitmixelPlaylists(viewerId, onNext, onError) {
  const scope = createSubscriptionScope(onError);
  const sourceListeners = new Map();
  let saveDocuments = [];
  const publish = () => {
    if (!scope.active) return;
    const saved = [];
    for (const entry of saveDocuments) {
      const key = JSON.stringify([entry.sourceOwnerId, entry.sourcePlaylistId]);
      const source = sourceListeners.get(key)?.playlist;
      if (source) saved.push({ ...source, saveId: entry.saveId, saved: true });
    }
    onNext(saved.sort(compareSavedPlaylistNames));
  };
  (async () => {
    try {
      const user = getCurrentUser();
      if (!user) throw new Error('Entre com Google para ver playlists salvas.');
      const myId = await getMyRitmixelId(user);
      const targetId = viewerId || myId;
      validSubscriptionId(targetId);
      if (!scope.active) return;
      const ref = savedPlaylistCollection(targetId);
      const savedQuery = targetId === myId ? ref : query(ref, where('visibility', '==', 'public'));
      scope.track(onSnapshot(savedQuery, (snapshot) => {
        if (!scope.active) return;
        saveDocuments = snapshot.docs.flatMap((savedSnapshot) => {
          const data = savedSnapshot.data();
          if (!RITMIXEL_ID_PATTERN.test(data.sourceOwnerId || '') || !isPlaylistId(data.sourcePlaylistId)) return [];
          return [{ saveId: savedSnapshot.id, sourceOwnerId: data.sourceOwnerId, sourcePlaylistId: data.sourcePlaylistId }];
        });
        const desired = new Map();
        for (const entry of saveDocuments) {
          const key = JSON.stringify([entry.sourceOwnerId, entry.sourcePlaylistId]);
          if (!desired.has(key)) desired.set(key, entry);
        }
        for (const [key, listener] of sourceListeners) {
          if (!desired.has(key)) {
            listener.stop();
            sourceListeners.delete(key);
          }
        }
        for (const [key, entry] of desired) {
          if (sourceListeners.has(key)) continue;
          const listener = { playlist: null, stop: () => {} };
          sourceListeners.set(key, listener);
          listener.stop = scope.track(onSnapshot(playlistDoc(entry.sourceOwnerId, entry.sourcePlaylistId), (sourceSnapshot) => {
            if (!scope.active || sourceListeners.get(key) !== listener) return;
            listener.playlist = sourceSnapshot.exists() && sourceSnapshot.data().visibility === 'public'
              ? playlistFromSnapshot(sourceSnapshot)
              : null;
            publish();
          }, (error) => {
            if (sourceListeners.get(key) !== listener) return;
            listener.playlist = null;
            scope.fail(error);
            publish();
          }));
        }
        publish();
      }, (error) => scope.fail(error)));
    } catch (error) { scope.fail(error); }
  })();
  return scope.unsubscribe;
}

export function subscribeToGlobalVideoRanking(period = 'all-time', onNext, onError) {
  const selectedPeriod = period === 'all-time' ? 'all-time' : String(period);
  if (selectedPeriod !== 'all-time' && !/^20\d{2}$/.test(selectedPeriod)) throw new Error('Período do ranking inválido.');
  const scope = createSubscriptionScope(onError);
  const rankingCollection = collection(db, 'globalVideoRankings', selectedPeriod, 'videos');
  scope.track(onSnapshot(query(rankingCollection, orderBy('playCount', 'desc'), limit(10)), (snapshot) => {
    if (!scope.active) return;
    const ranking = snapshot.docs.map((item) => {
      const data = item.data();
      const videoId = item.id;
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) return null;
      const playCount = Math.max(0, Math.floor(Number(data.playCount) || 0));
      if (!playCount) return null;
      return {
        videoId,
        title: typeof data.title === 'string' ? data.title.slice(0, 160) : 'Vídeo do YouTube',
        artist: typeof data.artist === 'string' ? data.artist.slice(0, 120) : '',
        playCount,
      };
    }).filter(Boolean);
    onNext(ranking);
  }, (error) => scope.fail(error)));
  return scope.unsubscribe;
}
