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
  'especial-rei-vermelho',
  'especial-rei-solar',
  'especial-rei-mares',
];
const SPECIAL_AVATAR_ID_SET = new Set(SPECIAL_AVATAR_IDS);

export function isVip(profile) {
  return Array.isArray(profile?.badgeIds) && profile.badgeIds.includes(VIP_BADGE_ID);
}

// Lógica geral das opções VIP: quem não tem a badge não vê as opções
// dentro do app (sem cadeado nem espaço vazio). A descoberta dos
// benefícios fica na página VIP; selo/avatar/reações de quem é VIP
// continuam visíveis para todo mundo.
export function vipOptionsVisibility(profile) {
  const vip = isVip(profile);
  return {
    specialAvatars: vip,
    displayName: vip,
    themeColor: vip,
    lyrics: vip,
    party: vip,
    djVipReactions: vip,
    djStats: vip,
    radioVipTimers: vip,
    retrospectiveExtras: vip,
    retrospective120Fps: vip,
  };
}

// Letra e Modo festa só existem na tela para VIP: visitante e logado sem
// badge não veem os botões (a descoberta fica na página VIP). O Modo festa
// ainda depende da largura: só telas grandes (>= 1024px, via CSS).
export function vipTrackActionsVisibility(profile, viewportWidth = 0) {
  const vip = isVip(profile);
  return { lyrics: vip, party: vip && Number(viewportWidth) >= 1024 };
}

// Cor principal do site (benefício VIP): lista fechada de temas. O roxo é
// o padrão atual do Ritmixel; a página de rádio não usa tema (cor própria).
export const DEFAULT_THEME_COLOR = 'roxo';
export const THEME_COLORS = [
  { id: 'roxo', name: 'Roxo', swatch: '#db00c9' },
  { id: 'azul', name: 'Azul', swatch: '#2f7bff' },
  { id: 'verde', name: 'Verde', swatch: '#22c55e' },
  { id: 'laranja', name: 'Laranja', swatch: '#f97316' },
  { id: 'vermelho', name: 'Vermelho', swatch: '#ef4444' },
  { id: 'rosa', name: 'Rosa', swatch: '#ec4899' },
  { id: 'ciano', name: 'Ciano', swatch: '#06b6d4' },
  { id: 'dourado', name: 'Dourado', swatch: '#f59e0b' },
];
const THEME_COLOR_ID_SET = new Set(THEME_COLORS.map((theme) => theme.id));

export function isThemeColor(value) {
  return THEME_COLOR_ID_SET.has(String(value || ''));
}

export function sanitizeThemeColor(value) {
  return isThemeColor(value) ? String(value) : DEFAULT_THEME_COLOR;
}

// Tema que vale na tela: só VIP aplica a cor salva; sem badge (ou visitante)
// volta ao roxo padrão, mesmo com uma escolha guardada no perfil.
export function effectiveThemeColor(profile) {
  return isVip(profile) ? sanitizeThemeColor(profile?.themeColor) : DEFAULT_THEME_COLOR;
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

// O botão "Salvar nome" só habilita com mudança de verdade: VIP, perfil
// carregado, nada salvando, nome válido e diferente do nome salvo atual
// (comparando já limpo de espaços, como ele seria gravado).
export function canSaveDisplayName(value, savedName, { vip = false, profileLoaded = false, isSaving = false } = {}) {
  if (!vip || !profileLoaded || isSaving) return false;
  const verdict = validateDisplayName(value);
  if (!verdict.ok) return false;
  return verdict.name !== validateDisplayName(savedName).name;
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

// --- Letra: anúncio não conta como tempo da música ---
// Durante anúncio (estado 'ad' ou o player mostrando outro vídeo), a
// letra espera: nenhuma linha destaca e clique não busca tempo. Quando a
// faixa de verdade começa, se o relógio do player tiver continuado a
// contar o anúncio, o deslocamento é descontado para a primeira linha
// cair no momento certo.
export function isLyricsAdState({ playbackState = '', entryVideoId = '', playerVideoId = '' } = {}) {
  if (playbackState === 'ad') return true;
  return Boolean(entryVideoId && playerVideoId && playerVideoId !== entryVideoId);
}

// Deslocamento a descontar ao sair do anúncio: só quando o relógio
// continuou de onde o anúncio parou (tempo atual colado no tempo final
// do anúncio). Se o relógio zerou para a faixa ou a pessoa retomou de
// um ponto salvo bem diferente, não desconta nada.
export function lyricsAdOffsetSeconds({ lastAdTime = 0, currentTime = 0 } = {}) {
  const ad = Number(lastAdTime) || 0;
  const current = Number(currentTime) || 0;
  if (ad < 2 || current < 2) return 0;
  return Math.abs(current - ad) <= 3 ? ad : 0;
}

export function lyricsSyncTime(currentTime, offsetSeconds = 0) {
  const current = Number(currentTime) || 0;
  const offset = Number(offsetSeconds) || 0;
  return Math.max(0, current - offset);
}

export function canSeekLyrics(state = {}) {
  return !isLyricsAdState(state);
}

// --- Letra: casamento rigoroso com a faixa e descarte de resposta velha ---
export function normalizeLyricsText(value) {
  return String(value || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(feat|ft|featuring|with)\b.*$/i, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function lyricsTokens(value) {
  return new Set(normalizeLyricsText(value).split(' ').filter((token) => token.length > 1));
}

function lyricsSimilarity(left, right) {
  const a = normalizeLyricsText(left);
  const b = normalizeLyricsText(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.92;
  const leftTokens = lyricsTokens(a);
  const rightTokens = lyricsTokens(b);
  if (!leftTokens.size || !rightTokens.size) return 0;
  let shared = 0;
  leftTokens.forEach((token) => { if (rightTokens.has(token)) shared += 1; });
  return shared / Math.max(leftTokens.size, rightTokens.size);
}

// Um candidato do LRCLIB só serve se título e artista baterem com a faixa
// (e a duração, quando os dois lados informam). Sem isso, letra de outra
// música nunca entra no painel.
export function lyricsCandidateMatches(candidate, query = {}) {
  if (!candidate || typeof candidate !== 'object') return false;
  const trackScore = lyricsSimilarity(candidate.trackName, query.trackName);
  if (trackScore < 0.72) return false;
  const expectedArtist = normalizeLyricsText(query.artistName);
  const candidateArtist = normalizeLyricsText(candidate.artistName);
  if (expectedArtist && candidateArtist) {
    const artistScore = lyricsSimilarity(candidateArtist, expectedArtist);
    // Título idêntico com artista diferente é outra música (cover/homônimo).
    if (artistScore < 0.55) return false;
  } else if (expectedArtist && !candidateArtist && trackScore < 0.98) {
    return false;
  }
  const expectedDuration = Number(query.durationSeconds) || 0;
  const candidateDuration = Number(candidate.duration) || 0;
  if (expectedDuration > 0 && candidateDuration > 0) {
    const tolerance = Math.max(10, expectedDuration * 0.06);
    if (Math.abs(candidateDuration - expectedDuration) > tolerance) return false;
  }
  return true;
}

export function selectLyricsCandidate(candidates, query = {}) {
  const list = (Array.isArray(candidates) ? candidates : [candidates])
    .filter((candidate) => candidate && typeof candidate.syncedLyrics === 'string' && candidate.syncedLyrics.trim());
  const matching = list.filter((candidate) => lyricsCandidateMatches(candidate, query));
  if (!matching.length) return null;
  return matching.sort((a, b) => {
    const score = (candidate) => lyricsSimilarity(candidate.trackName, query.trackName) * 2
      + lyricsSimilarity(candidate.artistName, query.artistName);
    return score(b) - score(a);
  })[0];
}

// Resposta de busca só é aplicada se ainda for a busca vigente, da mesma
// faixa que está tocando e com o painel aberto.
export function shouldApplyLyricsResponse(request, current) {
  return Boolean(request && current
    && request.token === current.token
    && request.videoId
    && request.videoId === current.videoId
    && current.panelOpen
    && current.vip);
}

// --- Retrospectiva VIP: páginas extras e exportação em alta qualidade ---
export const RETROSPECTIVE_VIP_EXTRA_PAGES = [
  { id: 'vip-artist', label: 'Artista do ano' },
  { id: 'vip-evolution', label: 'Evolução mês a mês' },
  { id: 'vip-records', label: 'Seus recordes' },
];

export function retrospectiveExtraPages(data = {}, vip = false) {
  if (!vip) return [];
  const pages = [];
  const tracks = Array.isArray(data.tracks) ? data.tracks : [];
  if (data.topArtist?.name || tracks.some((track) => track?.artist && Number(track.count) > 0)) {
    pages.push(RETROSPECTIVE_VIP_EXTRA_PAGES[0]);
  }
  const months = Array.isArray(data.monthSeconds) ? data.monthSeconds : [];
  const daily = Array.isArray(data.dailyListening) ? data.dailyListening : [];
  if (months.some((seconds) => Number(seconds) > 0) || daily.some((day) => Number(day?.seconds) > 0)) {
    pages.push(RETROSPECTIVE_VIP_EXTRA_PAGES[1]);
  }
  if ((Number(data.minutes) || 0) > 0 || (Number(data.videoPlays) || 0) > 0
    || daily.some((day) => Number(day?.seconds) >= 60)) {
    pages.push(RETROSPECTIVE_VIP_EXTRA_PAGES[2]);
  }
  return pages;
}

// GIF a 20 fps (antes 12,5 fps: 21 quadros de 80 ms por estágio). A
// duração por estágio continua ~1,7 s: 26 quadros de parada (1,3 s) +
// 8 de transição (0,4 s), com abertura/encerramento animados na parada.
export const RETROSPECTIVE_GIF_FPS = 20;
export const RETROSPECTIVE_GIF_FRAME_DELAY_MS = 1000 / RETROSPECTIVE_GIF_FPS;
export const RETROSPECTIVE_GIF_HOLD_FRAMES = 26;
export const RETROSPECTIVE_GIF_TRANSITION_FRAMES = 8;
export const RETROSPECTIVE_GIF_STAGE_FRAMES = RETROSPECTIVE_GIF_HOLD_FRAMES
  + RETROSPECTIVE_GIF_TRANSITION_FRAMES;

export function retrospectiveExportSpec(vip = false) {
  const gif = {
    gifFps: RETROSPECTIVE_GIF_FPS,
    gifFrameDelayMs: RETROSPECTIVE_GIF_FRAME_DELAY_MS,
    gifHoldFrames: RETROSPECTIVE_GIF_HOLD_FRAMES,
    gifTransitionFrames: RETROSPECTIVE_GIF_TRANSITION_FRAMES,
    gifStageFrames: RETROSPECTIVE_GIF_STAGE_FRAMES,
  };
  return vip
    ? { vip: true, pngWidth: 2160, pngHeight: 3840, pngScale: 2, gifWidth: 720, gifHeight: 1280, ...gif }
    : { vip: false, pngWidth: 1080, pngHeight: 1920, pngScale: 1, gifWidth: 540, gifHeight: 960, ...gif };
}

// Animação só da arte inicial (abertura) ou final (encerramento), na
// mesma resolução do PNG (VIP em alta qualidade). Formato principal:
// WebP animado, bem menor que APNG/GIF em resolução cheia e aberto na
// galeria/navegador; onde o canvas não codifica WebP (Safari), sai APNG
// (PNG animado) com menos quadros para o arquivo não explodir. WhatsApp
// e Instagram podem achatar os dois para imagem parada; para rede
// social, o MP4 continua sendo o caminho.
export function retrospectiveArtworkAnimationSpec(vip = false, format = 'webp') {
  const base = retrospectiveExportSpec(vip === true);
  const apng = format === 'apng';
  const fps = apng ? 12 : 20;
  const durationMs = 2000;
  return {
    vip: base.vip,
    format: apng ? 'apng' : 'webp',
    extension: apng ? 'png' : 'webp',
    label: apng ? 'PNG animado' : 'WebP',
    width: base.pngWidth,
    height: base.pngHeight,
    scale: base.pngScale,
    fps,
    durationMs,
    frames: Math.round(durationMs / 1000 * fps),
    frameDelayMs: 1000 / fps,
    quality: base.vip ? 0.85 : 0.8,
  };
}

export function retrospectiveArtworkAnimationFileName(year, kind, vip = false, extension = 'webp') {
  const safeYear = Number.isInteger(Number(year)) ? Number(year) : new Date().getFullYear();
  const safeKind = kind === 'encerramento' ? 'encerramento' : 'abertura';
  const safeExtension = extension === 'png' ? 'png' : 'webp';
  return `ritmixel-retrospectiva-${safeYear}-${safeKind}-animacao${vip ? '-alta-qualidade' : ''}.${safeExtension}`;
}

// --- Retrospectiva em vídeo (MP4 para todo mundo) ---
// O vídeo é para todos: comum em 1080×1920 e VIP em 2160×3840 quando o
// aparelho aguenta (senão cai para o comum, avisando na interface).
// Sem áudio: nada de capturar o som do YouTube.
export const RETROSPECTIVE_VIDEO_HOLD_MS = 2200;
// Transição mais longa e macia (antes 400 ms): 650 ms de crossfade com
// easing quintic e leve escala/deslize no vídeo; a parada encurta de
// 2400 para 2200 ms para a duração total ficar praticamente igual.
export const RETROSPECTIVE_VIDEO_TRANSITION_MS = 650;
// Frames: tenta até 120 fps, mas só onde a cadência real medida do
// aparelho (requestAnimationFrame desenhando na resolução do vídeo)
// sustenta. Tela de 60 Hz entrega 60 fps de verdade, tela de 90/120 Hz
// entrega 90/120 se o desenho acompanhar; aparelho fraco cai para
// 60/30 fps sem perder o download e sem acelerar o vídeo. O status
// final mostra os fps medidos dos quadros gerados, não uma promessa.
export const RETROSPECTIVE_VIDEO_FPS_TIERS = [120, 90, 60, 30];
export const RETROSPECTIVE_VIDEO_FPS = RETROSPECTIVE_VIDEO_FPS_TIERS[0];
export const RETROSPECTIVE_VIDEO_FALLBACK_FPS = 30;

export function pickRetrospectiveVideoFps(measuredFps) {
  const measured = Number(measuredFps) || 0;
  if (measured >= 110) return 120;
  if (measured >= 82) return 90;
  if (measured >= 52) return 60;
  return 30;
}

export function nextRetrospectiveVideoFps(fps) {
  const index = RETROSPECTIVE_VIDEO_FPS_TIERS.indexOf(Number(fps));
  if (index < 0) return pickRetrospectiveVideoFps(fps);
  return RETROSPECTIVE_VIDEO_FPS_TIERS[index + 1] ?? null;
}

// Botão VIP de 120 fps: só quem tem a badge pode pedir o degrau máximo
// sem a sondagem rebaixar antes da tentativa. A entrega continua honesta:
// se a cadência medida não sustentar o degrau, a geração cai para o
// próximo e avisa, em vez de entregar arquivo picotado com nome de 120.
export const RETROSPECTIVE_VIDEO_VIP_120_FPS = 120;
export function forcedRetrospectiveVideoFps(vip = false, force120 = false) {
  return vip === true && force120 === true ? RETROSPECTIVE_VIDEO_VIP_120_FPS : null;
}
export function retrospectiveVideo120Delivered(spec, measuredFps) {
  return Number(spec?.fps) === RETROSPECTIVE_VIDEO_VIP_120_FPS
    && Number(measuredFps) >= 110;
}

// Trava de compatibilidade do botão: forçar 120 fps em 2160×3840
// crashou o celular do Wanderson, então o botão só aparece em aparelho
// que passa em TODOS os sinais, medidos antes de mostrar. Na dúvida,
// não mostra: falso negativo é melhor que crash. Limiares conservadores:
// tela sustentando perto de 120 Hz, pelo menos 6 núcleos, memória
// declarada de 4 GB ou mais quando o navegador informa (sem essa
// informação, a sondagem precisa de margem extra), codificador H.264
// (MP4) e sondagem curta de desenho/codificação em resolução reduzida
// sustentando a cadência. VIP continua obrigatório.
export const RETROSPECTIVE_120_SUPPORT = {
  minRefreshHz: 110,
  minDeviceMemoryGb: 4,
  minHardwareConcurrency: 6,
  minProbeFps: 105,
  minProbeFpsWithoutMemorySignal: 112,
};
export function retrospective120DeviceSupport(signals = {}) {
  const limits = RETROSPECTIVE_120_SUPPORT;
  if (signals.vip !== true) return false;
  if (!(Number(signals.refreshHz) >= limits.minRefreshHz)) return false;
  if (!(Number(signals.hardwareConcurrency) >= limits.minHardwareConcurrency)) return false;
  if (signals.h264Supported !== true) return false;
  if (signals.probeOk !== true) return false;
  const memory = Number(signals.deviceMemory);
  const probeFps = Number(signals.probeFps);
  if (Number.isFinite(memory) && memory > 0) {
    if (memory < limits.minDeviceMemoryGb) return false;
    return probeFps >= limits.minProbeFps;
  }
  // Sem sinal de memória (Safari/Firefox), só libera com margem extra
  // na sondagem; qualquer outro sinal faltando já caiu acima.
  return probeFps >= limits.minProbeFpsWithoutMemorySignal;
}

function sanitizeRetrospectiveVideoFps(fps, smoothSupported) {
  if (fps === undefined && smoothSupported !== undefined) {
    return smoothSupported ? RETROSPECTIVE_VIDEO_FPS : RETROSPECTIVE_VIDEO_FALLBACK_FPS;
  }
  const value = Number(fps);
  if (!Number.isFinite(value) || value <= 0) return RETROSPECTIVE_VIDEO_FPS;
  // Arredonda para o degrau sustentável logo abaixo do pedido.
  return RETROSPECTIVE_VIDEO_FPS_TIERS.find((tier) => value >= tier)
    ?? RETROSPECTIVE_VIDEO_FALLBACK_FPS;
}

// Bitrate alto para o movimento não borrar nem a transição granular:
// comum 1080×1920 a 8 Mbps em 60 fps (antes 4,5) e VIP 2160×3840 a
// 20 Mbps em 60 fps (antes 12), subindo nos degraus de 90/120 fps.
const RETROSPECTIVE_VIDEO_BITRATES = {
  highQuality: { 120: 24_000_000, 90: 22_000_000, 60: 20_000_000, 30: 14_000_000 },
  standard: { 120: 10_000_000, 90: 9_000_000, 60: 8_000_000, 30: 5_000_000 },
};

export function retrospectiveVideoSpec(vip = false, { highResSupported = true, smoothSupported, fps } = {}) {
  const targetFps = sanitizeRetrospectiveVideoFps(fps, smoothSupported);
  if (vip && highResSupported) {
    return {
      vip: true, highQuality: true, width: 2160, height: 3840, scale: 2, fps: targetFps,
      videoBitsPerSecond: RETROSPECTIVE_VIDEO_BITRATES.highQuality[targetFps],
    };
  }
  return {
    vip: vip === true, highQuality: false, width: 1080, height: 1920, scale: 1, fps: targetFps,
    videoBitsPerSecond: RETROSPECTIVE_VIDEO_BITRATES.standard[targetFps],
  };
}

// Duração total do vídeo: capa + páginas + encerramento, cada estágio
// parado por HOLD e transição suave entre eles (o último não transiciona).
export function retrospectiveVideoDurationMs(stageCount) {
  const stages = Math.max(1, Math.floor(Number(stageCount) || 1));
  return stages * RETROSPECTIVE_VIDEO_HOLD_MS
    + (stages - 1) * RETROSPECTIVE_VIDEO_TRANSITION_MS;
}

// Tamanho estimado do arquivo pelo bitrate e pela duração, para a
// interface avisar antes de a pessoa compartilhar um vídeo pesado.
export function retrospectiveVideoEstimatedBytes(spec, stageCount) {
  const bitrate = Number(spec?.videoBitsPerSecond) || 0;
  return Math.round(bitrate * retrospectiveVideoDurationMs(stageCount) / 8000);
}

// Formato honesto: MP4 primeiro; se o navegador só gerar WebM, é WebM
// com nome e extensão certos. Sem nenhum, null (PNG/GIF continuam).
// H.264 High Profile primeiro (níveis 5.2/5.1 para 2160×3840 a
// 90/120 fps, 4.2 para 1080×1920 suave); se o navegador anunciar mas
// o codificador recusar na prática, a geração tenta de novo com menos
// fps/resolução em vez de falhar o download.
export const RETROSPECTIVE_VIDEO_MIME_CANDIDATES = [
  { mimeType: 'video/mp4;codecs="avc1.640034"', extension: 'mp4', label: 'MP4' },
  { mimeType: 'video/mp4;codecs="avc1.640033"', extension: 'mp4', label: 'MP4' },
  { mimeType: 'video/mp4;codecs="avc1.64002A"', extension: 'mp4', label: 'MP4' },
  { mimeType: 'video/mp4;codecs="avc1.42E01E"', extension: 'mp4', label: 'MP4' },
  { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4' },
  { mimeType: 'video/webm;codecs=vp9', extension: 'webm', label: 'WebM' },
  { mimeType: 'video/webm;codecs=vp8', extension: 'webm', label: 'WebM' },
  { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
];

export function pickRetrospectiveVideoFormat(isTypeSupported) {
  if (typeof isTypeSupported !== 'function') return null;
  for (const candidate of RETROSPECTIVE_VIDEO_MIME_CANDIDATES) {
    let supported = false;
    try { supported = isTypeSupported(candidate.mimeType) === true; } catch { supported = false; }
    if (supported) return { ...candidate };
  }
  return null;
}

export function retrospectiveVideoFileName(year, extension, vip = false, deliveredFps = 0) {
  const safeYear = Number.isInteger(Number(year)) ? Number(year) : new Date().getFullYear();
  const safeExtension = extension === 'webm' ? 'webm' : 'mp4';
  // O nome só anuncia 120 fps quando esse degrau foi realmente entregue
  // (cadência medida compatível); na queda para 90/60/30, nome padrão.
  const fpsSuffix = Number(deliveredFps) >= 110 ? '-120fps' : '';
  return `ritmixel-retrospectiva-${safeYear}${vip ? '-alta-qualidade' : ''}${fpsSuffix}.${safeExtension}`;
}
