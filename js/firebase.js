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
    await setDoc(directoryDoc(user.uid), { uid: user.uid, displayName: newProfile.displayName, photoURL: newProfile.photoURL, updatedAt: serverTimestamp() });
    snapshot = await getDoc(reference);
  }

  if (!snapshot.exists()) throw new Error('O perfil não foi encontrado após a criação.');
  let stored = snapshot.data();
  if (!stored.avatarId) {
    await updateDoc(reference, { photoURL: DEFAULT_AVATAR, avatarId: 'roxo', friends: stored.friends || [], listenSecondsByYear: stored.listenSecondsByYear || {}, listenTotalSeconds: stored.listenTotalSeconds || 0, updatedAt: serverTimestamp() });
    stored = { ...stored, photoURL: DEFAULT_AVATAR, avatarId: 'roxo', friends: stored.friends || [], listenSecondsByYear: stored.listenSecondsByYear || {}, listenTotalSeconds: stored.listenTotalSeconds || 0 };
  }
  const serialized = serializeProfile(stored, user);
  await setDoc(directoryDoc(user.uid), { uid: user.uid, displayName: serialized.displayName, photoURL: serialized.photoURL, updatedAt: serverTimestamp() }, { merge: true });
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
  return genre;
}


export async function saveAvatar(url) {
  const user = getCurrentUser();
  if (!user) throw new Error('Entre com Google para mudar seu avatar.');
  if (!AVATARS.some((avatar) => avatar.url === url)) throw new Error('Avatar inválido.');
  const avatarId = AVATARS.find((avatar) => avatar.url === url).id;
  await updateDoc(userDoc(user.uid), { photoURL: url, avatarId, updatedAt: serverTimestamp() });
  await setDoc(directoryDoc(user.uid), { uid: user.uid, photoURL: url, updatedAt: serverTimestamp() }, { merge: true });
  return url;
}

export async function getPublicProfile(uid) {
  const user = getCurrentUser();
  const id = String(uid || '').trim();
  if (!user) throw new Error('Entre com Google para pesquisar perfis.');
  if (!id || id.length > 128) throw new Error('Digite um ID Ritmixel válido.');
  const snapshot = await getDoc(directoryDoc(id));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function addFriend(uid, currentFriends = []) {
  const user = getCurrentUser();
  const id = String(uid || '').trim();
  if (!user) throw new Error('Entre com Google para adicionar amigos.');
  if (!id || id === user.uid || id.length > 128) throw new Error('Esse ID não é válido para adicionar.');
  const friend = await getPublicProfile(id);
  if (!friend) throw new Error('Não encontramos um perfil com esse ID.');
  await updateDoc(userDoc(user.uid), { friends: [...new Set([...currentFriends, id])], updatedAt: serverTimestamp() });
  return friend;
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
}
