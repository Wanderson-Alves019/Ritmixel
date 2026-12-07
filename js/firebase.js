import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  increment,
  collection,
  addDoc,
  getDocs,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';

// Reutiliza a configuração web pública presente em Site-exemplo/index.html.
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

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
const userDoc = (uid) => doc(db, 'users', uid);
const directoryDoc = (uid) => doc(db, 'profileDirectory', uid);
const publicIdDoc = (shortId) => doc(db, 'publicIds', shortId);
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

export function getCurrentUser() {
  return auth.currentUser;
}

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function signOutGoogle() {
  return signOut(auth);
}

function serializeProfile(data, user) {
  return {
    uid: user.uid,
    ritmixelId: data.ritmixelId || '',
    email: data.email || user.email || '',
    displayName: data.displayName || user.displayName || 'Ouvinte Ritmixel',
    photoURL: data.photoURL || DEFAULT_AVATAR,
    avatarId: data.avatarId || 'roxo',
    friends: Array.isArray(data.friends) ? data.friends : [],
    listenSecondsByYear: data.listenSecondsByYear && typeof data.listenSecondsByYear === 'object' ? data.listenSecondsByYear : {},
    listenTotalSeconds: Number(data.listenTotalSeconds) || 0,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
    favoriteGenre: FAVORITE_GENRES.has(data.favoriteGenre) ? data.favoriteGenre : '',
  };
}

function makeShortId() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `RIT-${Array.from(bytes, (byte) => chars[byte % chars.length]).join('')}`;
}

async function ensureRitmixelId(user, stored) {
  if (stored.ritmixelId) return stored.ritmixelId;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = makeShortId();
    const reference = publicIdDoc(candidate);
    if ((await getDoc(reference)).exists()) continue;
    try {
      await setDoc(reference, { uid: user.uid, createdAt: serverTimestamp() });
      await updateDoc(userDoc(user.uid), { ritmixelId: candidate, updatedAt: serverTimestamp() });
      return candidate;
    } catch (error) {
      const existing = await getDoc(reference).catch(() => null);
      if (existing?.exists() && existing.data().uid === user.uid) {
        await updateDoc(userDoc(user.uid), { ritmixelId: candidate, updatedAt: serverTimestamp() });
        return candidate;
      }
      if (attempt === 7) throw error;
    }
  }
  throw new Error('Não foi possível gerar seu ID Ritmixel. Tente novamente.');
}

export async function loadOrCreateProfile(user) {
  const reference = userDoc(user.uid);
  let snapshot = await getDoc(reference);
  if (!snapshot.exists()) {
    const newProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || 'Ouvinte Ritmixel',
      photoURL: DEFAULT_AVATAR,
      avatarId: 'roxo',
      friends: [],
      listenSecondsByYear: {},
      listenTotalSeconds: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      favoriteGenre: '',
    };
    await setDoc(reference, newProfile);
    snapshot = await getDoc(reference);
  }
  if (!snapshot.exists()) throw new Error('O perfil não foi encontrado após a criação.');
  let stored = snapshot.data();
  const migration = {};
  if (!stored.avatarId) { migration.photoURL = DEFAULT_AVATAR; migration.avatarId = 'roxo'; }
  if (!Array.isArray(stored.friends)) migration.friends = [];
  if (!stored.listenSecondsByYear) migration.listenSecondsByYear = {};
  if (typeof stored.listenTotalSeconds !== 'number') migration.listenTotalSeconds = 0;
  if (Object.keys(migration).length) {
    await updateDoc(reference, { ...migration, updatedAt: serverTimestamp() });
    stored = { ...stored, ...migration };
  }
  const ritmixelId = await ensureRitmixelId(user, stored);
  const serialized = serializeProfile({ ...stored, ritmixelId }, user);
  await setDoc(directoryDoc(user.uid), {
    uid: user.uid,
    ritmixelId,
    displayName: serialized.displayName,
    photoURL: serialized.photoURL,
    avatarId: serialized.avatarId,
    createdAt: serialized.createdAt,
    favoriteGenre: serialized.favoriteGenre,
    listenSecondsByYear: serialized.listenSecondsByYear,
    listenTotalSeconds: serialized.listenTotalSeconds,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return serialized;
}

export async function saveFavoriteGenre(value) {
  const user = getCurrentUser();
  const genre = typeof value === 'string' ? value.trim() : '';
  if (!user) throw new Error('Entre com Google para salvar seu gênero favorito.');
  if (!FAVORITE_GENRES.has(genre)) throw new Error('Escolha um gênero da lista.');

  await updateDoc(userDoc(user.uid), {
    favoriteGenre: genre,
    updatedAt: serverTimestamp(),
  });
  await setDoc(directoryDoc(user.uid), { favoriteGenre: genre, updatedAt: serverTimestamp() }, { merge: true });
  return genre;
}


export async function saveAvatar(url) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mudar seu avatar.');
  if (!AVATARS.some((avatar) => avatar.url === url)) throw new Error('Avatar inválido.');
  const avatarId = AVATARS.find((avatar) => avatar.url === url).id;
  await updateDoc(userDoc(user.uid), { photoURL: url, avatarId, updatedAt: serverTimestamp() });
  await setDoc(directoryDoc(user.uid), { uid: user.uid, photoURL: url, avatarId, updatedAt: serverTimestamp() }, { merge: true });
  return url;
}

export async function getPublicProfile(shortId) {
  if (!getCurrentUser()) throw new Error('Entre com Google para pesquisar perfis.');
  const id = String(shortId || '').trim().toUpperCase();
  if (!/^RIT-[2-9A-HJ-NP-Z]{6}$/.test(id)) throw new Error('Digite um ID no formato RIT-ABC123.');
  const idSnapshot = await getDoc(publicIdDoc(id));
  if (!idSnapshot.exists()) return null;
  const uid = idSnapshot.data().uid;
  const snapshot = await getDoc(directoryDoc(uid));
  return snapshot.exists() ? { ...snapshot.data(), uid } : null;
}

async function getUserSnapshot(uid) {
  const snapshot = await getDoc(userDoc(uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function sendFriendRequest(shortId) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para adicionar amigos.');
  const target = await getPublicProfile(shortId);
  if (!target) throw new Error('Não encontramos um perfil com esse ID.');
  if (target.uid === user.uid) throw new Error('Você não pode enviar uma solicitação para si mesmo.');
  const ownData = await getUserSnapshot(user.uid);
  const requestId = [user.uid, target.uid].sort().join('__');
  const requestRef = doc(db, REQUESTS, requestId);
  const existing = await getDoc(requestRef);
  if (existing.exists()) {
    const previous = existing.data();
    if (previous.status === 'accepted') throw new Error('Vocês já são amigos.');
    if (previous.status === 'pending') throw new Error('Já existe uma solicitação pendente entre vocês.');
    await updateDoc(requestRef, {
      requesterUid: user.uid,
      recipientUid: target.uid,
      status: 'pending',
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(requestRef, {
      requesterUid: user.uid,
      recipientUid: target.uid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await addDoc(collection(db, NOTIFICATIONS), {
    recipientUid: target.uid,
    fromUid: user.uid,
    fromRitmixelId: ownData?.ritmixelId || '',
    fromDisplayName: ownData?.displayName || user.displayName || 'Ouvinte Ritmixel',
    fromPhotoURL: ownData?.photoURL || DEFAULT_AVATAR,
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
  const requestRef = doc(db, REQUESTS, requestId);
  const requestSnapshot = await getDoc(requestRef);
  if (!requestSnapshot.exists()) throw new Error('A solicitação não está mais disponível.');
  const request = requestSnapshot.data();
  if (request.recipientUid !== user.uid || request.status !== 'pending') throw new Error('Essa solicitação já foi respondida.');
  const ownData = await getUserSnapshot(user.uid);
  await updateDoc(requestRef, { status: decision, updatedAt: serverTimestamp() });
  await addDoc(collection(db, NOTIFICATIONS), {
    recipientUid: request.requesterUid,
    fromUid: user.uid,
    fromRitmixelId: ownData?.ritmixelId || '',
    fromDisplayName: ownData?.displayName || user.displayName || 'Ouvinte Ritmixel',
    fromPhotoURL: ownData?.photoURL || DEFAULT_AVATAR,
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
  const notifications = await loadNotifications();
  const notification = notifications.find((item) => item.type === 'friend_request' && item.requestId === requestId && item.status === 'pending');
  if (notification) await updateDoc(doc(db, NOTIFICATIONS, notification.id), { status: decision });
}

export async function loadNotifications() {
  const user = getCurrentUser();
  if (!user) return [];
  const snapshots = await getDocs(query(collection(db, NOTIFICATIONS), where('recipientUid', '==', user.uid)));
  return snapshots.docs.map((item) => ({ id: item.id, ...item.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function loadFriendProfiles() {
  const user = getCurrentUser();
  if (!user) return [];
  const requests = collection(db, REQUESTS);
  const [sent, received] = await Promise.all([
    getDocs(query(requests, where('requesterUid', '==', user.uid))),
    getDocs(query(requests, where('recipientUid', '==', user.uid))),
  ]);
  const friendIds = new Set([
    ...sent.docs.filter((item) => item.data().status === 'accepted').map((item) => item.data().recipientUid),
    ...received.docs.filter((item) => item.data().status === 'accepted').map((item) => item.data().requesterUid),
  ]);
  return Promise.all([...friendIds].map(async (uid) => {
    const snapshot = await getDoc(directoryDoc(uid));
    return snapshot.exists() ? { ...snapshot.data(), uid } : null;
  })).then((items) => items.filter(Boolean));
}

export async function saveListeningSeconds(seconds, year = new Date().getFullYear()) {
  const user = getCurrentUser();
  const amount = Math.floor(Number(seconds));
  if (!user || !Number.isFinite(amount) || amount <= 0) return;
  const yearKey = String(year);
  await updateDoc(userDoc(user.uid), {
    [`listenSecondsByYear.${yearKey}`]: increment(amount),
    listenTotalSeconds: increment(amount),
    updatedAt: serverTimestamp(),
  });
  const refreshed = await getUserSnapshot(user.uid);
  await setDoc(directoryDoc(user.uid), { listenSecondsByYear: refreshed?.listenSecondsByYear || {}, listenTotalSeconds: refreshed?.listenTotalSeconds || 0, updatedAt: serverTimestamp() }, { merge: true });
}
