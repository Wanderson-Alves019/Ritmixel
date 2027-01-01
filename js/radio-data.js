// Preferências da página de rádio do Ritmixel.
//
// Visitante: preferências ficam no localStorage deste aparelho, mas
// favoritar é só para quem está logado (sem coração nem aba Favoritas).
// Logado: as mesmas preferências sincronizam com a conta em
// users/{ritmixelId}/radio/preferences (documento privado, fora do perfil
// público). Ao logar, favoritos locais e da conta são unidos; recentes são
// mesclados por emissora; o restante vem da conta quando ela já tem dados.
//
// Este módulo não importa o Firebase no topo: a conexão com a conta é feita
// com import dinâmico em connectRadioAccount(), para a página continuar
// funcionando (só local) se a CDN do Firebase falhar. Nada aqui toca no
// modo DJ/Sala DJ.

import { buildRadioCurrentListening, isInvisibleMode } from './current-listening.js?v=20270101-2';
import { isVip, resolveRadioSleepMinutes } from './vip-policy.js?v=20270101-2';
export { isVip, resolveRadioSleepMinutes };

export { buildRadioCurrentListening };

export const RADIO_PREFS_KEY = 'ritmixel_radio_preferences';
export const RADIO_FILTERS = ['all', 'favorites', 'Legislativo', 'Publica', 'Universitaria'];
export const RADIO_SLEEP_OPTIONS = [0, 15, 30, 60];
export const RADIO_SLEEP_VIP_OPTIONS = [5, 10, 45, 90, 120];
export const RADIO_RECENT_LIMIT = 10;
export const RADIO_FAVORITES_LIMIT = 100;

// Uma cor de rádio para cada emissora: a sequência percorre a paleta sem
// repetir cor em emissoras vizinhas; a repetição só acontece depois de
// esgotar as 13 cores. O preto ficou fora porque some sobre o fundo escuro
// do card e do player.
export const RADIO_COLOR_SEQUENCE = [
  'laranja', 'roxo', 'azul', 'amarelo', 'magenta', 'verde', 'vermelho',
  'ciano', 'rosa', 'verde-lima', 'marrom', 'branco', 'cinza',
];

// Atribui a cor uma única vez, na ordem do catálogo completo, e guarda no
// objeto da emissora: trocar de aba, filtrar ou favoritar não muda a cor.
export function assignRadioStationColors(stations) {
  if (!Array.isArray(stations)) return [];
  return stations.map((station, index) => ({
    ...station,
    color: RADIO_COLOR_SEQUENCE[index % RADIO_COLOR_SEQUENCE.length],
  }));
}

export const DEFAULT_RADIO_PREFS = Object.freeze({
  favorites: [],
  lastStationId: '',
  recent: [],
  volume: 0.7,
  filter: 'all',
  sleepMinutes: 0,
});

const STATION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

function sanitizeStationId(value) {
  return typeof value === 'string' && STATION_ID_PATTERN.test(value) ? value : '';
}

function sanitizeFavorites(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const favorites = [];
  for (const item of value) {
    const id = sanitizeStationId(item);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    favorites.push(id);
    if (favorites.length >= RADIO_FAVORITES_LIMIT) break;
  }
  return favorites;
}

function sanitizeRecent(value) {
  if (!Array.isArray(value)) return [];
  const byStation = new Map();
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const stationId = sanitizeStationId(item.stationId);
    const at = Number(item.at);
    if (!stationId || !Number.isFinite(at) || at <= 0) continue;
    const previous = byStation.get(stationId);
    if (!previous || at > previous) byStation.set(stationId, Math.floor(at));
  }
  return [...byStation.entries()]
    .map(([stationId, at]) => ({ stationId, at }))
    .sort((a, b) => b.at - a.at)
    .slice(0, RADIO_RECENT_LIMIT);
}

// Normaliza qualquer objeto (localStorage, Firestore ou memória) para o
// formato fechado que as regras do Firestore aceitam.
export function sanitizeRadioPrefs(value) {
  const source = value && typeof value === 'object' ? value : {};
  const volume = Number(source.volume);
  return {
    favorites: sanitizeFavorites(source.favorites),
    lastStationId: sanitizeStationId(source.lastStationId),
    recent: sanitizeRecent(source.recent),
    volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT_RADIO_PREFS.volume,
    filter: RADIO_FILTERS.includes(source.filter) ? source.filter : 'all',
    // Aceita 0–240 na leitura (opções VIP/personalizado); quem resolve o
    // que vale para a conta atual é resolveRadioSleepMinutes(min, isVip).
    sleepMinutes: Number.isInteger(source.sleepMinutes) && source.sleepMinutes >= 0 && source.sleepMinutes <= 240
      ? source.sleepMinutes : 0,
  };
}

// Mescla o que está neste aparelho com o que está na conta. Favoritos são
// unidos (nada se perde ao logar), recentes ficam com o registro mais novo
// de cada emissora e as demais preferências vêm da conta, que é a fonte
// sincronizada entre aparelhos.
export function mergeRadioPrefs(localValue, cloudValue) {
  const local = sanitizeRadioPrefs(localValue);
  if (!cloudValue || typeof cloudValue !== 'object') return local;
  const cloud = sanitizeRadioPrefs(cloudValue);
  return sanitizeRadioPrefs({
    favorites: [...cloud.favorites, ...local.favorites],
    lastStationId: cloud.lastStationId || local.lastStationId,
    recent: [...cloud.recent, ...local.recent],
    volume: cloud.volume,
    filter: cloud.filter,
    sleepMinutes: cloud.sleepMinutes,
  });
}

// Favoritar exige conta: visitante não vê coração nem a aba Favoritas.
export function canUseRadioFavorites(signedIn) {
  return Boolean(signedIn);
}

// Filtro efetivo para a tela: deslogado (ou login ainda desconhecido), a
// aba Favoritas cai para "Todas" sem apagar os favoritos guardados.
export function resolveRadioFilter(filter, signedIn) {
  if (filter === 'favorites' && !canUseRadioFavorites(signedIn)) return 'all';
  return RADIO_FILTERS.includes(filter) ? filter : 'all';
}

export function loadLocalRadioPrefs(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(RADIO_PREFS_KEY);
    if (raw) return sanitizeRadioPrefs(JSON.parse(raw));
    // Migra os favoritos do formato antigo (só a lista de IDs).
    const legacy = storage?.getItem('ritmixel_public_radios');
    if (legacy) return sanitizeRadioPrefs({ favorites: JSON.parse(legacy) });
  } catch {
    // localStorage indisponível ou corrompido: segue com o padrão.
  }
  return sanitizeRadioPrefs(null);
}

export function saveLocalRadioPrefs(prefs, storage = globalThis.localStorage) {
  const clean = sanitizeRadioPrefs(prefs);
  try {
    storage?.setItem(RADIO_PREFS_KEY, JSON.stringify(clean));
  } catch {
    // Sem armazenamento local a página continua funcionando na sessão.
  }
  return clean;
}

// Conecta a conta Google existente do Ritmixel às preferências de rádio.
// callbacks: onSignedIn({ profile, prefs }), onSignedOut(), onError(error).
// Retorna { signIn, signOut, save } ou lança se o Firebase não carregar —
// quem chama decide degradar para o modo só local.
export async function connectRadioAccount(callbacks = {}) {
  const [firebaseModule, firestoreModule] = await Promise.all([
    import('./firebase.js?v=20270101-2'),
    import('https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js'),
  ]);
  const { db, watchAuth, loadOrCreateProfile, signInWithGoogle, signOutGoogle, recordRadioListening, AVATARS, effectiveAvatar } = firebaseModule;
  const { doc, getDoc, setDoc, updateDoc, serverTimestamp, onSnapshot } = firestoreModule;

  let ritmixelId = '';
  let authGeneration = 0;
  let stopProfileWatch = null;

  watchAuth(async (user) => {
    const generation = ++authGeneration;
    ritmixelId = '';
    if (stopProfileWatch) { stopProfileWatch(); stopProfileWatch = null; }
    if (!user) {
      callbacks.onSignedOut?.();
      return;
    }
    try {
      const profile = await loadOrCreateProfile(user);
      if (generation !== authGeneration) return;
      ritmixelId = profile.ritmixelId;
      const snapshot = await getDoc(doc(db, 'users', ritmixelId, 'radio', 'preferences'));
      if (generation !== authGeneration) return;
      const cloudPrefs = snapshot.exists() ? snapshot.data() : null;
      const merged = mergeRadioPrefs(loadLocalRadioPrefs(), cloudPrefs);
      saveLocalRadioPrefs(merged);
      // Grava o resultado da mescla (união de favoritos) de volta na conta.
      await setDoc(doc(db, 'users', ritmixelId, 'radio', 'preferences'), {
        ...merged,
        updatedAt: serverTimestamp(),
      });
      if (generation !== authGeneration) return;
      callbacks.onSignedIn?.({ profile, prefs: merged });
      // Acompanha o perfil: se o modo invisível mudar em outra aba/aparelho,
      // a rádio para de publicar (ou volta a publicar) e o painel avisa.
      stopProfileWatch = onSnapshot(doc(db, 'users', ritmixelId), (snapshot) => {
        if (generation !== authGeneration || !snapshot.exists()) return;
        const data = snapshot.data();
        callbacks.onProfileUpdated?.({
          displayName: typeof data.displayName === 'string' && data.displayName ? data.displayName : profile.displayName,
          photoURL: effectiveAvatar(data, AVATARS).url,
          avatarId: effectiveAvatar(data, AVATARS).id,
          badgeIds: Array.isArray(data.badgeIds) ? data.badgeIds : profile.badgeIds,
          invisibleMode: isInvisibleMode(data),
        });
      }, () => {});
    } catch (error) {
      if (generation !== authGeneration) return;
      callbacks.onError?.(error);
    }
  });

  return {
    signIn: () => signInWithGoogle(),
    signOut: () => signOutGoogle(),
    async save(prefs) {
      if (!ritmixelId) return false;
      await setDoc(doc(db, 'users', ritmixelId, 'radio', 'preferences'), {
        ...sanitizeRadioPrefs(prefs),
        updatedAt: serverTimestamp(),
      });
      return true;
    },
    // "Ouvindo agora" da rádio no perfil público (users/{id}.currentListening).
    // Só grava/limpa com conta confirmada; quem chama trata a falha sem
    // quebrar a reprodução.
    async publishListening(station, artPath) {
      const listening = buildRadioCurrentListening(station, artPath);
      if (!ritmixelId || !listening) return false;
      // Modo invisível: a rádio não aparece no "Ouvindo agora" de ninguém.
      const ownSnapshot = await getDoc(doc(db, 'users', ritmixelId));
      if (ownSnapshot.exists() && isInvisibleMode(ownSnapshot.data())) return false;
      await updateDoc(doc(db, 'users', ritmixelId), {
        currentListening: { ...listening, updatedAt: serverTimestamp() },
        updatedAt: serverTimestamp(),
      });
      return true;
    },
    async clearListening() {
      if (!ritmixelId) return false;
      // Só limpa se o "Ouvindo agora" atual for da rádio: nunca apaga a
      // música que o player publicou depois.
      const ownSnapshot = await getDoc(doc(db, 'users', ritmixelId));
      if (!ownSnapshot.exists() || ownSnapshot.data().currentListening?.kind !== 'radio') return false;
      await updateDoc(doc(db, 'users', ritmixelId), {
        currentListening: null,
        updatedAt: serverTimestamp(),
      });
      return true;
    },
    // Tempo de rádio agregado para a retrospectiva (privado, por emissora).
    async recordListening(station, seconds) {
      if (!ritmixelId || typeof recordRadioListening !== 'function') return false;
      return recordRadioListening(station, seconds);
    },
    get signedIn() { return Boolean(ritmixelId); },
  };
}
