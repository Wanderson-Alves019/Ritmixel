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
    photoURL: data.photoURL || user.photoURL || '',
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
      photoURL: user.photoURL || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      favoriteGenre: '',
    };
    await setDoc(reference, newProfile);
    snapshot = await getDoc(reference);
  }

  if (!snapshot.exists()) throw new Error('O perfil não foi encontrado após a criação.');
  return serializeProfile(snapshot.data(), user);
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
