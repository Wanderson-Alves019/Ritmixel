// Regras puras do VIP: a badge 'vip' em badgeIds é a única fonte.
// Sem Firebase/DOM aqui, para dar para testar no Node.

export const VIP_BADGE_ID = 'vip';
export const DEFAULT_AVATAR_ID = 'roxo';
export const DEFAULT_AVATAR_URL = './assets/avatars/maguinho_roxo.png';
export const DISPLAY_NAME_MAX = 20;

export const SPECIAL_AVATAR_IDS = [
  'especial-galaxia',
  'especial-holografico',
  'especial-neon',
  'especial-rei-azul',
  'especial-rei-druida',
  'especial-rei-natal',
  'especial-rei-pirata',
  'especial-rei-sombria',
];
const SPECIAL_AVATAR_ID_SET = new Set(SPECIAL_AVATAR_IDS);

export function isVip(profile) {
  return Array.isArray(profile?.badgeIds) && profile.badgeIds.includes(VIP_BADGE_ID);
}

export function isSpecialAvatarId(avatarId) {
  return SPECIAL_AVATAR_ID_SET.has(String(avatarId || ''));
}

// Avatar efetivo para exibição: especial sem badge vip volta ao padrão,
// mesmo antes de a correção ser gravada no perfil do dono.
export function effectiveAvatar(profile, avatars = []) {
  const avatarId = String(profile?.avatarId || '');
  const byId = avatars.find((avatar) => avatar.id === avatarId);
  if (isSpecialAvatarId(avatarId) && !isVip(profile)) {
    return avatars.find((avatar) => avatar.id === DEFAULT_AVATAR_ID)
      || { id: DEFAULT_AVATAR_ID, name: 'Roxo', url: DEFAULT_AVATAR_URL };
  }
  if (byId) return byId;
  const byUrl = avatars.find((avatar) => avatar.url === profile?.photoURL);
  if (byUrl && !(byUrl.vip && !isVip(profile))) return byUrl;
  if (typeof profile?.photoURL === 'string' && profile.photoURL) {
    // Foto antiga fora do catálogo: só mantém se não for um especial.
    if (!profile.photoURL.includes('maguinho_especial_')) {
      return { id: avatarId || DEFAULT_AVATAR_ID, name: '', url: profile.photoURL };
    }
    return { id: DEFAULT_AVATAR_ID, name: 'Roxo', url: DEFAULT_AVATAR_URL };
  }
  return { id: DEFAULT_AVATAR_ID, name: 'Roxo', url: DEFAULT_AVATAR_URL };
}

export function needsAvatarReset(profile) {
  return isSpecialAvatarId(profile?.avatarId) && !isVip(profile);
}

// Nome de exibição VIP: 1–20 caracteres, sem quebras, espaços colapsados.
export function validateDisplayName(value) {
  const name = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return { ok: false, name: '', reason: 'Digite um nome.' };
  if ([...name].length > DISPLAY_NAME_MAX) {
    return { ok: false, name, reason: `O nome pode ter no máximo ${DISPLAY_NAME_MAX} caracteres.` };
  }
  return { ok: true, name, reason: '' };
}

// Sugestões: VIP primeiro (destaque), depois quem tem mais amigos em comum.
export function sortSuggestionsVipFirst(suggestions) {
  return [...(Array.isArray(suggestions) ? suggestions : [])].sort((a, b) =>
    (Number(isVip(b)) - Number(isVip(a)))
    || ((Number(b?.mutualCount) || 0) - (Number(a?.mutualCount) || 0)));
}

// Timers da rádio: comum 15/30/60; VIP ganha mais opções e personalizado.
export const RADIO_SLEEP_COMMON = [0, 15, 30, 60];
export const RADIO_SLEEP_VIP_EXTRA = [5, 10, 45, 90, 120];
export const RADIO_SLEEP_CUSTOM_MAX = 240;

export function isRadioSleepAllowed(minutes, vip) {
  const value = Number(minutes);
  if (!Number.isInteger(value)) return false;
  if (RADIO_SLEEP_COMMON.includes(value)) return true;
  if (!vip) return false;
  return RADIO_SLEEP_VIP_EXTRA.includes(value)
    || (value >= 1 && value <= RADIO_SLEEP_CUSTOM_MAX);
}

// Preferência salva: sem VIP, timer VIP volta para uma opção comum (0).
export function resolveRadioSleepMinutes(minutes, vip) {
  const value = Number(minutes);
  return isRadioSleepAllowed(value, vip) ? value : 0;
}

// Limpa título/artista do YouTube para buscar a letra.
export function cleanLyricsQuery(title, artist) {
  const clean = (value) => String(value || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\((?:official|lyric|audio|video|visualizer|clipe|mv|hd|4k)[^)]*\)/gi, ' ')
    .replace(/\b(?:official\s+(?:music\s+)?video|lyric\s+video|official\s+audio|video\s+oficial|clipe\s+oficial|áudio\s+oficial)\b/gi, ' ')
    .replace(/\s*[-–—|]\s*(?:youtube|vevo)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  let track = clean(title);
  let singer = clean(artist).replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').trim();
  // "Artista - Música" no título: separa quando o canal não ajuda.
  const dash = track.match(/^(.{2,60}?)\s[-–—]\s(.+)$/);
  if (dash && (!singer || /vevo|topic|official/i.test(singer))) {
    singer = clean(dash[1]);
    track = clean(dash[2]);
  } else if (dash && track.toLowerCase().startsWith(singer.toLowerCase())) {
    track = clean(dash[2]);
  }
  return { trackName: track, artistName: singer };
}

// Parse de letra sincronizada LRC: [mm:ss.xx] texto (vários tempos por linha).
export function parseLrc(lrc) {
  const lines = [];
  for (const raw of String(lrc || '').split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if (!stamps.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const stamp of stamps) {
      const fraction = stamp[3] ? Number(`0.${stamp[3]}`) : 0;
      lines.push({ time: Number(stamp[1]) * 60 + Number(stamp[2]) + fraction, text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

// Índice da linha atual para um tempo de reprodução (-1 antes da primeira).
export function currentLyricIndex(lines, seconds) {
  if (!Array.isArray(lines) || !lines.length || !Number.isFinite(seconds)) return -1;
  let index = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].time <= seconds) index = i;
    else break;
  }
  return index;
}
