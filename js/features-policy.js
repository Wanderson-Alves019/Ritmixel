// Lógica pura do pacote de recursos: atalhos, sugestões da Sala DJ,
// música fixada, semana, Surpreenda-me, rádio, top dos amigos e conquistas.
// Sem Firebase/DOM aqui — quem chama decide gravar e renderizar.

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;
const STATION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function nonNegative(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

// ---------- Atalhos de teclado ----------
export const KEYBOARD_SHORTCUTS = [
  { keys: ['Espaço', 'K'], action: 'play-pause', label: 'Tocar ou pausar' },
  { keys: ['←', 'J'], action: 'previous', label: 'Faixa anterior' },
  { keys: ['→', 'L'], action: 'next', label: 'Próxima faixa' },
  { keys: ['↑'], action: 'volume-up', label: 'Aumentar o volume' },
  { keys: ['↓'], action: 'volume-down', label: 'Diminuir o volume' },
  { keys: ['M'], action: 'mute', label: 'Silenciar ou voltar o som' },
  { keys: ['F'], action: 'favorite', label: 'Favoritar a música atual' },
  { keys: ['Q'], action: 'queue', label: 'Ir para a sua fila' },
  { keys: ['?'], action: 'help', label: 'Abrir esta ajuda de atalhos' },
];

// Decide a ação de uma tecla. Não dispara digitando em campo, com modal
// aberto, com modificadores do navegador, nem repetindo ao segurar a tecla
// (exceto volume, onde repetir é o comportamento esperado).
export function shortcutAction(event = {}, { typing = false, modalOpen = false } = {}) {
  if (typing || modalOpen) return null;
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  const key = String(event.key || '');
  const lower = key.toLowerCase();
  if (event.repeat && key !== 'ArrowUp' && key !== 'ArrowDown') return null;
  if (key === ' ' || lower === 'k') return 'play-pause';
  if (key === 'ArrowLeft' || lower === 'j') return 'previous';
  if (key === 'ArrowRight' || lower === 'l') return 'next';
  if (key === 'ArrowUp') return 'volume-up';
  if (key === 'ArrowDown') return 'volume-down';
  if (lower === 'm') return 'mute';
  if (lower === 'f') return 'favorite';
  if (lower === 'q') return 'queue';
  if (key === '?') return 'help';
  return null;
}

export function isTypingTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  return target.isContentEditable === true || ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);
}

// ---------- Música fixada no perfil ----------
export function sanitizePinnedTrack(value) {
  if (!value || typeof value !== 'object') return null;
  const videoId = text(value.videoId, 30);
  if (!VIDEO_ID_PATTERN.test(videoId)) return null;
  const source = text(value.source, 500) || `https://www.youtube.com/watch?v=${videoId}`;
  if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be|music\.youtube\.com)\//i.test(source)) return null;
  const thumbnail = text(value.thumbnail, 500);
  return {
    kind: 'video',
    videoId,
    source,
    title: text(value.title, 160) || 'Faixa do YouTube',
    artist: text(value.artist, 120),
    thumbnail: /^https:\/\/(i\.ytimg\.com|img\.youtube\.com)\//i.test(thumbnail)
      ? thumbnail
      : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

// ---------- Sugestões de links na Sala DJ ----------
export const DJ_SUGGESTION_LIMIT = 5;

export function sanitizeDjSuggestion(value) {
  if (!value || typeof value !== 'object') return null;
  const track = sanitizePinnedTrack(value);
  const suggestedBy = text(value.suggestedBy, 20);
  if (!track || !/^RIT-[2-9A-HJ-NP-Z]{6}$/.test(suggestedBy)) return null;
  return {
    ...track,
    suggestedBy,
    suggestedByName: text(value.suggestedByName, 120) || 'Ouvinte Ritmixel',
    createdAtMs: Math.floor(nonNegative(value.createdAtMs)),
  };
}

export function sanitizeDjSuggestions(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const clean = {};
  for (const [id, suggestion] of Object.entries(value)) {
    if (!/^[A-Za-z0-9_-]{6,80}$/.test(id)) continue;
    const safe = sanitizeDjSuggestion(suggestion);
    if (safe) clean[id] = safe;
    if (Object.keys(clean).length >= DJ_SUGGESTION_LIMIT) break;
  }
  return clean;
}

export function djSuggestionList(room) {
  return Object.entries(sanitizeDjSuggestions(room?.suggestions))
    .map(([id, suggestion]) => ({ id, ...suggestion }))
    .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
}

// O DJ não sugere; ouvinte sugere até a sala ter 5 pendentes. Link já na
// fila ou já sugerido não entra de novo.
export function canSuggestDjTrack(room, ritmixelId, videoId) {
  if (!room || !ritmixelId) return { ok: false, reason: 'Entre na sala para sugerir uma música.' };
  if (room.hostId === ritmixelId) return { ok: false, reason: 'O DJ adiciona direto na fila; sugestões são dos ouvintes.' };
  if (!(room.memberIds || []).includes(ritmixelId)) return { ok: false, reason: 'Você não está nesta sala.' };
  const suggestions = djSuggestionList(room);
  if (suggestions.length >= DJ_SUGGESTION_LIMIT) {
    return { ok: false, reason: `A sala já tem ${DJ_SUGGESTION_LIMIT} sugestões pendentes. Aguarde o DJ decidir.` };
  }
  if ((room.queue || []).some((entry) => entry?.videoId && entry.videoId === videoId)) {
    return { ok: false, reason: 'Essa música já está na fila da sala.' };
  }
  if (suggestions.some((suggestion) => suggestion.videoId === videoId)) {
    return { ok: false, reason: 'Essa música já foi sugerida e está aguardando o DJ.' };
  }
  return { ok: true, reason: '' };
}

// ---------- Semana (segunda a domingo) ----------
function localDateKey(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function weekStartDate(value = new Date()) {
  const date = value instanceof Date ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  const sinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - sinceMonday);
  return date;
}

export function weekKeyFor(value = new Date()) {
  const start = weekStartDate(value);
  return start ? localDateKey(start) : '';
}

export function weekRangeLabel(weekKey) {
  const start = new Date(`${weekKey}T12:00:00`);
  if (Number.isNaN(start.getTime())) return '';
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const format = (date) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
    .format(date).replace('.', '');
  return `${format(start)} – ${format(end)}`;
}

function sanitizeWeeklyTracks(value) {
  if (!Array.isArray(value)) return [];
  const byVideo = new Map();
  for (const item of value) {
    const track = sanitizePinnedTrack(item);
    const count = Math.floor(nonNegative(item?.count));
    if (!track || count <= 0) continue;
    const previous = byVideo.get(track.videoId);
    byVideo.set(track.videoId, { ...track, count: (previous?.count || 0) + count });
  }
  return [...byVideo.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'pt-BR'));
}

export function sanitizeWeeklyTop(value, currentWeekKey = weekKeyFor()) {
  if (!value || typeof value !== 'object') return null;
  const weekKey = text(value.weekKey, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekKey)) return null;
  if (currentWeekKey && weekKey !== currentWeekKey) return null;
  const tracks = sanitizeWeeklyTracks(value.tracks).slice(0, 5);
  return tracks.length ? { weekKey, tracks } : null;
}

// Resumo de uma semana a partir dos dias de escuta e do documento semanal
// de reproduções. dailyListening: [{date:'YYYY-MM-DD', seconds}].
export function summarizeWeek({ weekKey, dailyListening = [], weekly = null } = {}) {
  const start = new Date(`${weekKey}T12:00:00`);
  const dates = [];
  if (!Number.isNaN(start.getTime())) {
    for (let index = 0; index < 7; index += 1) {
      const day = new Date(start);
      day.setDate(day.getDate() + index);
      dates.push(localDateKey(day));
    }
  }
  const secondsByDate = new Map();
  for (const entry of Array.isArray(dailyListening) ? dailyListening : []) {
    if (entry?.date) secondsByDate.set(entry.date, (secondsByDate.get(entry.date) || 0) + nonNegative(entry.seconds));
  }
  const seconds = dates.reduce((total, date) => total + (secondsByDate.get(date) || 0), 0);
  const activeDays = dates.filter((date) => (secondsByDate.get(date) || 0) >= 60).length;
  const tracks = sanitizeWeeklyTracks(weekly?.tracks);
  const artistCounts = new Map();
  for (const track of tracks) {
    if (track.artist) artistCounts.set(track.artist, (artistCounts.get(track.artist) || 0) + track.count);
  }
  const topArtist = [...artistCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
    .map(([name, count]) => ({ name, count }))[0] || null;
  return {
    weekKey,
    label: weekRangeLabel(weekKey),
    seconds,
    minutes: Math.floor(seconds / 60),
    plays: Math.floor(nonNegative(weekly?.plays)),
    activeDays,
    tracks,
    topTrack: tracks[0] || null,
    topArtist,
    hasData: seconds > 0 || nonNegative(weekly?.plays) > 0,
  };
}

export function currentStreakDays(dailyListening = [], today = new Date()) {
  const active = new Set((Array.isArray(dailyListening) ? dailyListening : [])
    .filter((entry) => nonNegative(entry?.seconds) >= 60)
    .map((entry) => entry.date));
  const cursor = new Date(today);
  cursor.setHours(12, 0, 0, 0);
  // Hoje ainda sem escuta não quebra a sequência de ontem.
  if (!active.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (active.has(localDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// ---------- Surpreenda-me ----------
// pools: [{label, tracks:[{videoId|source,title,artist,thumbnail}]}]
// Não duplica o que já está na fila nem entre si, respeita o limite e
// mistura as fontes (rodízio entre pools embaralhados).
export function selectSurpriseTracks({ pools = [], queue = [], limit = 8, random = Math.random } = {}) {
  const max = Math.max(0, Math.floor(nonNegative(limit)));
  const inQueue = new Set((Array.isArray(queue) ? queue : [])
    .map((entry) => entry?.videoId || '')
    .filter(Boolean));
  const seen = new Set(inQueue);
  const prepared = (Array.isArray(pools) ? pools : [])
    .map((pool) => {
      const tracks = [];
      for (const item of Array.isArray(pool?.tracks) ? pool.tracks : []) {
        const track = sanitizePinnedTrack(item);
        if (!track || seen.has(track.videoId)) continue;
        seen.add(track.videoId);
        tracks.push(track);
      }
      // Embaralha dentro da fonte sem mutar a entrada.
      const shuffled = [...tracks];
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(random() * (index + 1));
        [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
      }
      return { label: text(pool?.label, 60), tracks: shuffled };
    })
    .filter((pool) => pool.tracks.length);
  const selected = [];
  const usedLabels = [];
  let round = 0;
  while (selected.length < max && prepared.some((pool) => pool.tracks.length > round)) {
    for (const pool of prepared) {
      if (selected.length >= max) break;
      const track = pool.tracks[round];
      if (!track) continue;
      selected.push({ ...track, surpriseSource: pool.label });
      if (pool.label && !usedLabels.includes(pool.label)) usedLabels.push(pool.label);
    }
    round += 1;
  }
  return { tracks: selected, sources: usedLabels };
}

export function surpriseExplanation(sources = []) {
  const labels = [...new Set((Array.isArray(sources) ? sources : []).filter(Boolean))];
  if (!labels.length) return '';
  if (labels.length === 1) return `Misturei ${labels[0]} para você.`;
  const last = labels.pop();
  return `Misturei ${labels.join(', ')} e ${last} para você.`;
}

// ---------- Estatísticas de rádio ----------
export function sanitizeRadioStats(value) {
  const source = value && typeof value === 'object' ? value : {};
  const stationSeconds = {};
  const stationInfo = {};
  if (source.stationSeconds && typeof source.stationSeconds === 'object') {
    for (const [stationId, seconds] of Object.entries(source.stationSeconds)) {
      if (!STATION_ID_PATTERN.test(stationId)) continue;
      const safeSeconds = Math.floor(nonNegative(seconds));
      if (safeSeconds > 0) stationSeconds[stationId] = safeSeconds;
    }
  }
  if (source.stationInfo && typeof source.stationInfo === 'object') {
    for (const stationId of Object.keys(stationSeconds)) {
      const info = source.stationInfo[stationId];
      if (!info || typeof info !== 'object') continue;
      stationInfo[stationId] = {
        name: text(info.name, 120) || stationId,
        subtitle: text(info.subtitle, 160),
      };
    }
  }
  const stationsTotal = Object.values(stationSeconds).reduce((total, seconds) => total + seconds, 0);
  return {
    totalSeconds: Math.max(Math.floor(nonNegative(source.totalSeconds)), stationsTotal),
    stationSeconds,
    stationInfo,
  };
}

export function summarizeRadioStats(value, musicSeconds = 0) {
  const stats = sanitizeRadioStats(value);
  const stations = Object.entries(stats.stationSeconds)
    .map(([stationId, seconds]) => ({
      stationId,
      seconds,
      minutes: Math.floor(seconds / 60),
      name: stats.stationInfo[stationId]?.name || stationId,
      subtitle: stats.stationInfo[stationId]?.subtitle || '',
      percent: stats.totalSeconds ? Math.round((seconds / stats.totalSeconds) * 100) : 0,
    }))
    .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name, 'pt-BR'));
  const combined = stats.totalSeconds + nonNegative(musicSeconds);
  return {
    ...stats,
    minutes: Math.floor(stats.totalSeconds / 60),
    stations,
    topStation: stations[0] || null,
    radioSharePercent: combined ? Math.round((stats.totalSeconds / combined) * 100) : 0,
    hasData: stats.totalSeconds > 0,
  };
}

// ---------- Top da semana dos amigos ----------
// Cada amigo publica só o próprio top enxuto da semana no perfil
// (weeklyTop). Aqui agregamos sem expor histórico completo de ninguém.
export function aggregateFriendsWeeklyTop(friendProfiles = [], currentWeekKey = weekKeyFor(), limit = 10) {
  const byVideo = new Map();
  for (const friend of Array.isArray(friendProfiles) ? friendProfiles : []) {
    const weeklyTop = sanitizeWeeklyTop(friend?.weeklyTop, currentWeekKey);
    if (!weeklyTop) continue;
    for (const track of weeklyTop.tracks) {
      const current = byVideo.get(track.videoId) || { ...track, count: 0, listeners: [] };
      current.count += track.count;
      const name = text(friend.displayName, 80) || friend.ritmixelId || 'Amigo';
      if (!current.listeners.includes(name)) current.listeners.push(name);
      byVideo.set(track.videoId, current);
    }
  }
  return [...byVideo.values()]
    .sort((a, b) => b.count - a.count || b.listeners.length - a.listeners.length
      || a.title.localeCompare(b.title, 'pt-BR'))
    .slice(0, Math.max(0, Math.floor(nonNegative(limit))));
}

// ---------- Conquistas e selos ----------
export const ACHIEVEMENTS = [
  { id: 'primeira-musica', name: 'Primeira faixa', icon: 'play', description: 'Ouvir a primeira música', target: 1, unit: 'reprodução' },
  { id: 'cem-reproducoes', name: 'Cem no repeat', icon: 'repeat', description: '100 reproduções', target: 100, unit: 'reproduções' },
  { id: 'quinhentas-reproducoes', name: 'Quinhentas e contando', icon: 'flame', description: '500 reproduções', target: 500, unit: 'reproduções' },
  { id: 'dez-horas', name: 'Maratonista', icon: 'clock', description: '10 horas de escuta', target: 600, unit: 'minutos' },
  { id: 'sete-dias', name: 'Ritmo constante', icon: 'calendar', description: '7 dias seguidos ouvindo', target: 7, unit: 'dias' },
  { id: 'trinta-dias', name: 'Um mês de ritmo', icon: 'calendar-star', description: '30 dias seguidos ouvindo', target: 30, unit: 'dias' },
  { id: 'primeira-sala-dj', name: 'Estreia na Sala DJ', icon: 'headphones', description: 'Criar ou entrar numa Sala DJ', target: 1, unit: 'sala' },
  { id: 'cinco-amigos', name: 'Turma formada', icon: 'people', description: '5 amigos no Ritmixel', target: 5, unit: 'amigos' },
  { id: 'radio-favorita', name: 'Sintonia fina', icon: 'radio', description: 'Favoritar a primeira emissora', target: 1, unit: 'emissora' },
  { id: 'genero-favorito', name: 'Gosto definido', icon: 'tag', description: 'Definir o gênero musical favorito', target: 1, unit: 'gênero' },
  { id: 'musica-fixada', name: 'Cartão de visita', icon: 'pin', description: 'Fixar uma música no perfil', target: 1, unit: 'música' },
  { id: 'explorador', name: 'Explorador', icon: 'compass', description: '50 vídeos diferentes ouvidos', target: 50, unit: 'vídeos' },
];

const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((item) => item.id));

export function sanitizeAchievementIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id) => ACHIEVEMENT_IDS.has(id)))];
}

// Deriva conquistas do que já existe; nada de histórico novo gravado além
// da lista pública de IDs desbloqueados (para os selos do perfil público).
export function deriveAchievements(input = {}) {
  const progress = {
    'primeira-musica': nonNegative(input.videoPlays),
    'cem-reproducoes': nonNegative(input.videoPlays),
    'quinhentas-reproducoes': nonNegative(input.videoPlays),
    'dez-horas': Math.floor(nonNegative(input.listenTotalSeconds) / 60),
    'sete-dias': nonNegative(input.streakDays),
    'trinta-dias': nonNegative(input.streakDays),
    'primeira-sala-dj': input.hasUsedDjRoom ? 1 : 0,
    'cinco-amigos': nonNegative(input.friendCount),
    'radio-favorita': nonNegative(input.radioFavoriteCount),
    'genero-favorito': input.favoriteGenre ? 1 : 0,
    'musica-fixada': input.hasPinnedTrack ? 1 : 0,
    explorador: nonNegative(input.distinctVideos),
  };
  const previouslyEarned = new Set(sanitizeAchievementIds(input.earnedIds));
  return ACHIEVEMENTS.map((achievement) => {
    const current = Math.floor(progress[achievement.id] || 0);
    // Conquista já desbloqueada não volta atrás se o dado do ano zerar.
    const earned = previouslyEarned.has(achievement.id) || current >= achievement.target;
    return {
      ...achievement,
      current: earned ? Math.max(current, achievement.target) : current,
      remaining: earned ? 0 : Math.max(0, achievement.target - current),
      earned,
    };
  });
}
