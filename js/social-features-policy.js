// Regras puras dos quatro recursos sociais: cápsula do tempo, passaporte
// musical, fita colaborativa do ano e prateleira de vinis. Sem Firebase e
// sem DOM, para os testes cobrirem a lógica sem navegador.

export const CAPSULE_PENDING_LIMIT_PER_PAIR = 2;
export const CAPSULE_PENDING_RECEIVED_LIMIT = 20;
export const CAPSULE_MESSAGE_LIMIT = 280;
export const COLLAB_TAPE_ENTRY_LIMIT = 3;
export const COLLAB_TAPE_PARTICIPANT_LIMIT = 20;

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const RITMIXEL_ID_PATTERN = /^RIT-[2-9A-HJ-NP-Z]{6}$/;

function cleanText(value, limit) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, limit);
}

export function sanitizeFeatureTrack(value) {
  if (!value || typeof value !== 'object') return null;
  const videoId = String(value.videoId || '').trim();
  if (!VIDEO_ID_PATTERN.test(videoId)) return null;
  const title = cleanText(value.title, 160) || 'Faixa do YouTube';
  return {
    kind: 'video',
    videoId,
    source: `https://www.youtube.com/watch?v=${videoId}`,
    title,
    artist: cleanText(value.artist, 120),
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

// A cápsula abre 1 ano depois da criação. A opção de teste (1 minuto)
// existe só para conferir o fluxo sem esperar um ano; ela é marcada como
// teste no documento e nas regras, sem virar atalho silencioso.
export function capsuleOpensAt(now = new Date(), { test = false } = {}) {
  const base = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  if (Number.isNaN(base.getTime())) return null;
  if (test) return new Date(base.getTime() + 60 * 1000);
  const opens = new Date(base);
  opens.setFullYear(opens.getFullYear() + 1);
  return opens;
}

function toTime(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

// Lacrada, pronta para abrir ou já aberta. O conteúdo só é buscado quando
// o estado não é "sealed"; as regras do Firestore negam a leitura do
// conteúdo para quem recebe antes da data, mesmo fora da interface.
export function capsuleState(capsule, now = new Date()) {
  const opensAt = toTime(capsule?.opensAt);
  if (!opensAt) return 'sealed';
  if (toTime(capsule?.openedAt)) return 'opened';
  return toTime(now) >= opensAt ? 'ready' : 'sealed';
}

export function capsuleSlotId(senderId, recipientId, slot) {
  if (!RITMIXEL_ID_PATTERN.test(senderId || '') || !RITMIXEL_ID_PATTERN.test(recipientId || '')) return '';
  if (!Number.isInteger(slot) || slot < 0 || slot >= CAPSULE_PENDING_LIMIT_PER_PAIR) return '';
  return `${senderId}__${recipientId}__${slot}`;
}

export function freeCapsuleSlot(existingIds, senderId, recipientId) {
  const taken = new Set(existingIds || []);
  for (let slot = 0; slot < CAPSULE_PENDING_LIMIT_PER_PAIR; slot += 1) {
    const id = capsuleSlotId(senderId, recipientId, slot);
    if (id && !taken.has(id)) return slot;
  }
  return -1;
}

// Decide se uma cápsula nova pode nascer para o par. Cápsulas antigas dos
// slots 2-4 continuam existindo e contam como pendentes enquanto não forem
// abertas: quem ficou acima do limite novo mantém tudo, mas só envia outra
// quando cair para menos de 2 pendentes. Cápsula já aberta não conta no
// limite, embora ainda ocupe o slot até ser apagada por quem recebeu.
export function capsuleCreationDecision(existingCapsules, senderId, recipientId) {
  const pairCapsules = (existingCapsules || []).filter((capsule) => {
    if (!capsule || typeof capsule !== 'object') return false;
    if (capsule.senderId && capsule.senderId !== senderId) return false;
    if (capsule.recipientId && capsule.recipientId !== recipientId) return false;
    return typeof capsule.id === 'string'
      && capsule.id.startsWith(`${senderId}__${recipientId}__`);
  });
  const pendingCount = pairCapsules.filter((capsule) => !toTime(capsule.openedAt)).length;
  if (pendingCount >= CAPSULE_PENDING_LIMIT_PER_PAIR) {
    return { slot: -1, pendingCount, reason: 'pending-limit' };
  }
  const slot = freeCapsuleSlot(pairCapsules.map((capsule) => capsule.id), senderId, recipientId);
  if (slot < 0) return { slot, pendingCount, reason: 'slots-occupied' };
  return { slot, pendingCount, reason: '' };
}

export function validateCapsuleMessage(value) {
  const message = String(value || '').trim().slice(0, CAPSULE_MESSAGE_LIMIT);
  return message;
}

// --- Passaporte musical -------------------------------------------------
// Carimbo só nasce de fonte conhecida: faixa do catálogo das fitas (país,
// década e gênero cadastrados), gênero favorito do perfil e rádio pública
// brasileira ouvida. Música qualquer do YouTube sem metadado não gera
// carimbo inventado.

function splitOrigins(origin) {
  return String(origin || '').split('/').map((part) => part.trim()).filter(Boolean);
}

function decadeLabel(year) {
  const numeric = Number(year);
  if (!Number.isFinite(numeric) || numeric < 1900) return '';
  return `Anos ${Math.floor(numeric / 10) * 10}`;
}

function catalogTrackYear(groupYear, track) {
  if (Number.isFinite(Number(track?.ano_lancamento))) return Number(track.ano_lancamento);
  const match = String(groupYear || '').match(/\d{4}/);
  return match ? Number(match[0]) : 0;
}

export function passportUniverse(catalog = {}) {
  const genres = new Set();
  const countries = new Set();
  const decades = new Set();
  for (const [groupYear, tracks] of Object.entries(catalog || {})) {
    if (!Array.isArray(tracks)) continue;
    for (const track of tracks) {
      if (track?.genero) genres.add(String(track.genero).trim());
      splitOrigins(track?.origem).forEach((country) => countries.add(country));
      const decade = decadeLabel(catalogTrackYear(groupYear, track));
      if (decade) decades.add(decade);
    }
  }
  const sort = (set) => [...set].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return { genres: sort(genres), countries: sort(countries), decades: sort(decades) };
}

export function derivePassport({
  catalog = {},
  listenedVideoIds = [],
  favoriteGenre = '',
  radioSeconds = 0,
} = {}) {
  const universe = passportUniverse(catalog);
  const listened = new Set((listenedVideoIds || []).filter((id) => VIDEO_ID_PATTERN.test(id || '')));
  const earnedGenres = new Set();
  const earnedCountries = new Set();
  const earnedDecades = new Set();
  for (const [groupYear, tracks] of Object.entries(catalog || {})) {
    if (!Array.isArray(tracks)) continue;
    for (const track of tracks) {
      const link = String(track?.youtube_link || '');
      const match = link.match(/[?&]v=([A-Za-z0-9_-]{11})/) || link.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
      if (!match || !listened.has(match[1])) continue;
      if (track.genero) earnedGenres.add(String(track.genero).trim());
      splitOrigins(track.origem).forEach((country) => earnedCountries.add(country));
      const decade = decadeLabel(catalogTrackYear(groupYear, track));
      if (decade) earnedDecades.add(decade);
    }
  }
  const favorite = String(favoriteGenre || '').trim();
  if (favorite && universe.genres.includes(favorite)) earnedGenres.add(favorite);
  if (Number(radioSeconds) > 0 && universe.countries.includes('Brasil')) earnedCountries.add('Brasil');

  const group = (all, earned) => all.map((name) => ({ name, earned: earned.has(name) }));
  const groups = {
    genres: group(universe.genres, earnedGenres),
    countries: group(universe.countries, earnedCountries),
    decades: group(universe.decades, earnedDecades),
  };
  const total = universe.genres.length + universe.countries.length + universe.decades.length;
  const earned = earnedGenres.size + earnedCountries.size + earnedDecades.size;
  return {
    groups,
    earned,
    total,
    percent: total ? Math.round((earned / total) * 100) : 0,
    summary: {
      earned,
      total,
      percent: total ? Math.round((earned / total) * 100) : 0,
      genres: earnedGenres.size,
      countries: earnedCountries.size,
      decades: earnedDecades.size,
    },
  };
}

export function sanitizePassportSummary(value) {
  if (!value || typeof value !== 'object') return null;
  const number = (item, max) => Math.min(max, Math.max(0, Math.floor(Number(item) || 0)));
  const total = number(value.total, 500);
  const earned = Math.min(total, number(value.earned, 500));
  if (!total) return null;
  return {
    earned,
    total,
    percent: Math.min(100, number(value.percent, 100)),
    genres: number(value.genres, 100),
    countries: number(value.countries, 100),
    decades: number(value.decades, 20),
  };
}

// --- Fita colaborativa do ano -------------------------------------------

export function collabEntrySlotId(suggesterId, slot) {
  if (!RITMIXEL_ID_PATTERN.test(suggesterId || '')) return '';
  if (!Number.isInteger(slot) || slot < 0 || slot >= COLLAB_TAPE_ENTRY_LIMIT) return '';
  return `${suggesterId}__${slot}`;
}

export function freeCollabSlot(existingIds, suggesterId) {
  const taken = new Set(existingIds || []);
  for (let slot = 0; slot < COLLAB_TAPE_ENTRY_LIMIT; slot += 1) {
    const id = collabEntrySlotId(suggesterId, slot);
    if (id && !taken.has(id)) return slot;
  }
  return -1;
}

// Ranking ao vivo: votos só de participantes atuais, desempate pela
// indicação mais antiga. Voto na própria música nunca conta.
export function rankCollabEntries(entries = [], participantIds = []) {
  const participants = new Set(participantIds || []);
  return (Array.isArray(entries) ? entries : [])
    .map((entry) => {
      const votes = [...new Set(Array.isArray(entry?.votes) ? entry.votes : [])]
        .filter((id) => participants.has(id) && id !== entry.suggesterId);
      return { ...entry, votes, voteCount: votes.length };
    })
    .sort((a, b) => b.voteCount - a.voteCount
      || toTime(a.createdAt) - toTime(b.createdAt)
      || String(a.id || '').localeCompare(String(b.id || '')));
}

export function canVoteCollabEntry(entry, voterId, participantIds = []) {
  if (!entry || !RITMIXEL_ID_PATTERN.test(voterId || '')) return false;
  if (entry.suggesterId === voterId) return false;
  return (participantIds || []).includes(voterId);
}

// Só o dono exclui a fita da turma, aberta ou encerrada. Participante
// comum sai da fita, mas nunca exclui a fita dos outros.
export function canDeleteCollabTape(tape, userId) {
  return Boolean(tape && RITMIXEL_ID_PATTERN.test(userId || '') && tape.ownerId === userId);
}

// Ordem da limpeza: todas as indicações (com os votos dentro delas)
// primeiro e a fita por último, num lote só. Sem duplicar documento.
export function collabTapeDeletionEntryIds(entries = []) {
  return [...new Set((Array.isArray(entries) ? entries : [])
    .map((entry) => String(entry?.id || (typeof entry === 'string' ? entry : '')).trim())
    .filter(Boolean))];
}

// --- Prateleira de vinis --------------------------------------------------
// Artistas mais ouvidos a partir das estatísticas reais de reprodução.
// Sem artista conhecido, sem vinil inventado.

export function deriveVinylShelf(tracks = [], limit = 6) {
  const byArtist = new Map();
  for (const track of Array.isArray(tracks) ? tracks : []) {
    const artist = cleanText(track?.artist, 120);
    const count = Math.max(0, Math.floor(Number(track?.count) || 0));
    const clean = sanitizeFeatureTrack(track);
    if (!artist || !count || !clean) continue;
    const current = byArtist.get(artist) || { name: artist, count: 0, topTrack: null };
    current.count += count;
    if (!current.topTrack || count > current.topTrack.count) {
      current.topTrack = { ...clean, count };
    }
    byArtist.set(artist, current);
  }
  return [...byArtist.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, Math.max(0, limit))
    .map((item) => ({
      name: item.name,
      count: item.count,
      videoId: item.topTrack.videoId,
      title: item.topTrack.title,
      thumbnail: item.topTrack.thumbnail,
    }));
}

export function sanitizeVinylShelf(value) {
  const list = Array.isArray(value?.artists) ? value.artists : Array.isArray(value) ? value : [];
  const artists = list.slice(0, 6).map((item) => {
    const name = cleanText(item?.name, 120);
    const clean = sanitizeFeatureTrack(item);
    const count = Math.max(0, Math.floor(Number(item?.count) || 0));
    if (!name || !clean || !count) return null;
    return { name, count, videoId: clean.videoId, title: clean.title, thumbnail: clean.thumbnail };
  }).filter(Boolean);
  return artists.length ? { artists } : null;
}
