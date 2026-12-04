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

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutGoogle() {
  return signOut(auth);
}

export async function loadOrCreateProfile(user) {
  const reference = userDoc(user.uid);
  const snapshot = await getDoc(reference);

  if (!snapshot.exists()) {
    const newProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || 'Ouvinte Ritmixel',
      photoURL: user.photoURL || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(reference, newProfile);
    return { ...newProfile };
  }

  const data = snapshot.data();
  return {
    uid: user.uid,
    email: data.email || user.email || '',
    displayName: data.displayName || user.displayName || 'Ouvinte Ritmixel',
    photoURL: data.photoURL || user.photoURL || '',
  };
}
