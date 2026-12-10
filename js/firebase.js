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
  collection,
  doc,
  deleteDoc,
  getDoc,
  getFirestore,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  getDocs,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDu5arPn3cIcwePvPFQRC6ov2yVIEQEmr8',
  authDomain: 'cavaleiro-1812e.firebaseapp.com',
  projectId: 'cavaleiro-1812e',
  storageBucket: 'cavaleiro-1812e.firebasestorage.app',
  messagingSenderId: '215768049379',
  appId: '1:215768049379:web:401c17b8eb1a26831687d6',
  measurementId: 'G-5QHC9WL3M3',
};

const FAVORITE_GENRES = new Set([
  '', 'Pop', 'MPB', 'Rock', 'Rap e hip-hop', 'Indie', 'Eletrônica', 'Sertanejo', 'Trilhas sonoras', 'Outro',
]);
const PROFILE_BADGES = new Set(['ouvinte', 'artista', 'staff']);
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
export const AVATARS = [
  { id: 'azul', url: './assets/avatars/maguinho_azul.png' },
  { id: 'laranja', url: './assets/avatars/maguinho_laranja.png' },
  { id: 'rosa', url: './assets/avatars/maguinho_rosa.png' },
  { id: 'roxo', url: DEFAULT_AVATAR },
  { id: 'verde', url: './assets/avatars/maguinho_verde.png' },
  { id: 'vermelho', url: './assets/avatars/maguinho_vermelho.png' },
];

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
    photoURL: data.photoURL || DEFAULT_AVATAR,
    avatarId: data.avatarId || 'roxo',
    badgeIds: Array.isArray(data.badgeIds)
      ? [...new Set(data.badgeIds.filter((id) => typeof id === 'string' && PROFILE_BADGES.has(id)))]
      : ['ouvinte'],
    friends: [...new Set(safeFriends)],
    listenSecondsByYear: data.listenSecondsByYear && typeof data.listenSecondsByYear === 'object' ? data.listenSecondsByYear : {},
    listenTotalSeconds: Number(data.listenTotalSeconds) || 0,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
    favoriteGenre: FAVORITE_GENRES.has(data.favoriteGenre) ? data.favoriteGenre : '',
  };
}

async function getMyRitmixelId(user = getCurrentUser()) {
  if (!user) throw new Error('Entre com Google para acessar seu perfil.');
  const snapshot = await getDoc(authIndexDoc(user.uid));
  const id = snapshot.exists() ? snapshot.data().ritmixelId : '';
  if (!RITMIXEL_ID_PATTERN.test(id)) throw new Error('Não foi possível localizar seu ID Ritmixel. Entre novamente.');
  return id;
}

function profileDocument(data, ritmixelId, user) {
  return {
    ritmixelId,
    displayName: data.displayName || user.displayName || 'Ouvinte Ritmixel',
    photoURL: data.photoURL || DEFAULT_AVATAR,
    avatarId: data.avatarId || 'roxo',
    badgeIds: ['ouvinte'],
    friends: Array.isArray(data.friends)
      ? [...new Set(data.friends.filter((id) => typeof id === 'string' && RITMIXEL_ID_PATTERN.test(id)))]
      : [],
    listenSecondsByYear: data.listenSecondsByYear && typeof data.listenSecondsByYear === 'object' ? data.listenSecondsByYear : {},
    listenTotalSeconds: Number(data.listenTotalSeconds) || 0,
    createdAt: data.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
    favoriteGenre: FAVORITE_GENRES.has(data.favoriteGenre) ? data.favoriteGenre : '',
  };
}

export async function loadOrCreateProfile(user) {
  const indexRef = authIndexDoc(user.uid);
  const indexSnapshot = await getDoc(indexRef);
  let hasIndex = indexSnapshot.exists();
  let ritmixelId = indexSnapshot.exists() ? indexSnapshot.data().ritmixelId : '';
  let legacyData = {};

  // Migra o perfil antigo users/{firebaseUid}, se houver, para users/{ritmixelId}.
  if (!ritmixelId) {
    const legacySnapshot = await getDoc(userDoc(user.uid));
    if (legacySnapshot.exists() && legacySnapshot.data().uid === user.uid) {
      legacyData = legacySnapshot.data();
      if (RITMIXEL_ID_PATTERN.test(legacyData.ritmixelId || '')) ritmixelId = legacyData.ritmixelId;
    }
  }

  let profileRef;
  let profileSnapshot;
  if (ritmixelId) {
    profileRef = userDoc(ritmixelId);
    profileSnapshot = await getDoc(profileRef);
    if (!profileSnapshot.exists()) {
      if (!hasIndex) {
        await setDoc(indexRef, { ritmixelId, createdAt: serverTimestamp() });
        hasIndex = true;
      }
      await setDoc(profileRef, profileDocument(legacyData, ritmixelId, user));
      profileSnapshot = await getDoc(profileRef);
    } else if (!hasIndex) {
      // Um ID legado pode já estar ocupado por outra conta; nunca sobrescreva esse perfil.
      ritmixelId = '';
    }
  }

  if (!ritmixelId) {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = makeShortId();
      const candidateRef = userDoc(candidate);
      if ((await getDoc(candidateRef)).exists()) continue;
      if (!hasIndex) {
        await setDoc(indexRef, { ritmixelId: candidate, createdAt: serverTimestamp() });
        hasIndex = true;
      } else if (candidate !== ritmixelId) {
        await updateDoc(indexRef, { ritmixelId: candidate });
      }
      try {
        await setDoc(candidateRef, profileDocument(legacyData, candidate, user));
        ritmixelId = candidate;
        profileRef = candidateRef;
        profileSnapshot = await getDoc(candidateRef);
        break;
      } catch (error) {
        if (attempt === 11) throw error;
      }
    }
  }

  if (!ritmixelId || !profileSnapshot?.exists()) throw new Error('Não foi possível criar seu perfil Ritmixel. Tente novamente.');
  const data = profileSnapshot.data();
  const migration = {};
  if (!data.ritmixelId) migration.ritmixelId = ritmixelId;
  if (!data.avatarId) { migration.photoURL = DEFAULT_AVATAR; migration.avatarId = 'roxo'; }
  if (!Array.isArray(data.friends)) migration.friends = [];
  if (!data.listenSecondsByYear) migration.listenSecondsByYear = {};
  if (typeof data.listenTotalSeconds !== 'number') migration.listenTotalSeconds = 0;
  if (Object.keys(migration).length) {
    await updateDoc(profileRef, { ...migration, updatedAt: serverTimestamp() });
  }
  const serialized = serializeProfile({ ...data, ...migration }, user, ritmixelId);
  if (legacyData.uid === user.uid && user.uid !== ritmixelId) {
    // O perfil canônico já foi gravado/verificado; agora pode remover a cópia antiga por UID.
    await deleteDoc(userDoc(user.uid)).catch((error) => {
      console.warn('A cópia antiga do perfil não foi removida; publique as regras Firestore atualizadas.', error);
    });
  }
  return serialized;
}

export async function saveFavoriteGenre(value) {
  const user = getCurrentUser();
  const genre = typeof value === 'string' ? value.trim() : '';
  if (!user) throw new Error('Entre com Google para salvar seu gênero favorito.');
  if (!FAVORITE_GENRES.has(genre)) throw new Error('Escolha um gênero da lista.');
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), { favoriteGenre: genre, updatedAt: serverTimestamp() });
  return genre;
}

export async function saveAvatar(url) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mudar seu avatar.');
  if (!AVATARS.some((avatar) => avatar.url === url)) throw new Error('Avatar inválido.');
  const ritmixelId = await getMyRitmixelId(user);
  const avatarId = AVATARS.find((avatar) => avatar.url === url).id;
  await updateDoc(userDoc(ritmixelId), { photoURL: url, avatarId, updatedAt: serverTimestamp() });
  return url;
}

export async function getPublicProfile(ritmixelId) {
  if (!getCurrentUser()) throw new Error('Entre com Google para pesquisar perfis.');
  const id = String(ritmixelId || '').trim().toUpperCase();
  if (!RITMIXEL_ID_PATTERN.test(id)) throw new Error('Digite um ID no formato RIT-ABC123.');
  const snapshot = await getDoc(userDoc(id));
  return snapshot.exists() ? { ...snapshot.data(), ritmixelId: id } : null;
}

function friendshipRequestId(idA, idB) { return [idA, idB].sort().join('__'); }

export async function sendFriendRequest(targetId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para adicionar amigos.');
  const myId = await getMyRitmixelId(user);
  const target = await getPublicProfile(targetId);
  if (!target) throw new Error('Não encontramos um perfil com esse ID.');
  if (target.ritmixelId === myId) throw new Error('Você não pode enviar uma solicitação para si mesmo.');
  const ownRef = userDoc(myId);
  const ownSnapshot = await getDoc(ownRef);
  const ownData = ownSnapshot.data() || {};
  if ((ownData.friends || []).includes(target.ritmixelId)) throw new Error('Vocês já são amigos.');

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
  const friendIds = snapshot.exists() && Array.isArray(snapshot.data().friends) ? snapshot.data().friends : [];
  const friends = await Promise.all(friendIds.map(async (ritmixelId) => {
    if (!RITMIXEL_ID_PATTERN.test(ritmixelId)) return null;
    const friendSnapshot = await getDoc(userDoc(ritmixelId));
    return friendSnapshot.exists() ? { ...friendSnapshot.data(), ritmixelId } : null;
  }));
  return friends.filter(Boolean);
}

export async function saveListeningSeconds(seconds, year = new Date().getFullYear()) {
  const user = getCurrentUser();
  const amount = Math.floor(Number(seconds));
  if (!user || !Number.isFinite(amount) || amount <= 0) return;
  const ritmixelId = await getMyRitmixelId(user);
  await updateDoc(userDoc(ritmixelId), {
    [`listenSecondsByYear.${String(year)}`]: increment(amount),
    listenTotalSeconds: increment(amount),
    updatedAt: serverTimestamp(),
  });
}
