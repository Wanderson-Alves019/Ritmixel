// Página de rádio do Ritmixel: catálogo institucional (públicas, educativas
// e universitárias), player de stream oficial e preferências do usuário.
//
// O catálogo parte de duas emissoras fixas (Câmara e Senado) e é completado
// pela API aberta radio-browser, aceitando apenas domínios institucionais da
// lista branca abaixo — rádios comerciais ficam de fora. Nomes vindos da API
// entram no DOM via textContent (nunca innerHTML) e só URLs https são usadas.
//
// Preferências (favoritos só logado, última emissora, recentes, volume, aba e timer)
// vivem em js/radio-data.js: localStorage para visitante e conta Ritmixel
// para quem entra com Google. Nada aqui toca no modo DJ/Sala DJ.

import {
  assignRadioStationColors,
  canUseRadioFavorites,
  connectRadioAccount,
  loadLocalRadioPrefs,
  resolveRadioFilter,
  sanitizeRadioPrefs,
  saveLocalRadioPrefs,
  isVip,
  resolveRadioSleepMinutes,
} from './radio-data.js';

const ART_BY_COLOR = {
  laranja: './assets/radio/radio-laranja.svg',
  roxo: './assets/radio/radio-roxo.svg',
  azul: './assets/radio/radio-azul.svg',
  verde: './assets/radio/radio-verde.svg',
  vermelho: './assets/radio/radio-vermelho.svg',
  ciano: './assets/radio/radio-ciano.svg',
  rosa: './assets/radio/radio-rosa.svg',
  amarelo: './assets/radio/radio-amarelo.svg',
  magenta: './assets/radio/radio-magenta.svg',
  'verde-lima': './assets/radio/radio-verde-lima.svg',
  marrom: './assets/radio/radio-marrom.svg',
  branco: './assets/radio/radio-branco.svg',
  cinza: './assets/radio/radio-cinza.svg',
};
const HERO_ART = './assets/radio/radio-laranja.svg';

// Base fixa institucional garantida, mesmo se a API estiver fora do ar.
const BASE_STATIONS = [
  {
    id: 'camara-oficial',
    name: 'Rádio Câmara',
    category: 'Legislativo',
    subtitle: 'Câmara dos Deputados • Jornalismo & debates',
    url: 'https://stream3.camara.leg.br/radiocamara1t64',
    officialUrl: 'https://www.camara.leg.br/radio',
  },
  {
    id: 'senado-oficial',
    name: 'Rádio Senado FM',
    category: 'Legislativo',
    subtitle: 'Senado Federal • Informação pública',
    url: 'https://www12.senado.leg.br/radiosenado/fmaac/playlist.m3u8',
    officialUrl: 'https://www12.senado.leg.br/radio',
  },
];

// Lista branca de instituições permitidas na busca automática.
const INSTITUTIONAL_RULES = [
  {
    match: (s) => hostText(s).includes('ebc.com.br'),
    category: 'Publica',
    subtitle: 'EBC • Radiodifusão pública',
    fallbackUrl: 'https://radios.ebc.com.br/',
  },
  {
    match: (s) => hostText(s).includes('justica.jus.br') || s.name.toLowerCase().includes('rádio justiça'),
    category: 'Legislativo',
    subtitle: 'STF • Informação & cidadania',
    fallbackUrl: 'https://radioetvjustica.jus.br/',
  },
  {
    match: (s) => hostText(s).includes('usp.br'),
    category: 'Universitaria',
    subtitle: 'Universidade de São Paulo • Educativa',
    fallbackUrl: 'https://jornal.usp.br/radio/',
  },
  {
    match: (s) => hostText(s).includes('ufmg.br'),
    category: 'Universitaria',
    subtitle: 'Universidade Federal de Minas Gerais',
    fallbackUrl: 'https://www.ufmg.br/comunicacao/radio-ufmg-educativa/',
  },
  {
    match: (s) => hostText(s).includes('unb.br'),
    category: 'Universitaria',
    subtitle: 'Universidade de Brasília • Educativa',
    fallbackUrl: 'https://www.unb.br/',
  },
  {
    match: (s) => hostText(s).includes('ufscar.br'),
    category: 'Universitaria',
    subtitle: 'Universidade Federal de São Carlos',
    fallbackUrl: 'https://www.radio.ufscar.br/',
  },
  {
    match: (s) => hostText(s).includes('cultura.uol.com.br') || hostText(s).includes('tvcultura.com.br'),
    category: 'Universitaria',
    subtitle: 'Fundação Padre Anchieta • Pública',
    fallbackUrl: 'https://culturaplay.tvcultura.com.br/',
  },
  {
    match: (s) => hostText(s).includes('inconfidencia.com.br'),
    category: 'Publica',
    subtitle: 'EMC Minas Gerais • Pública',
    fallbackUrl: 'https://www.inconfidencia.com.br/',
  },
];

function hostText(raw) {
  return `${raw.url_resolved || ''} ${raw.homepage || ''}`.toLowerCase();
}

const $ = (selector) => document.querySelector(selector);
const audioEl = $('#radio-audio');
const listEl = $('#radio-station-list');
const emptyEl = $('#radio-empty');
const listCountEl = $('#radio-list-count');
const stationCountEl = $('#radio-station-count');
const playerEl = $('#radio-player');
const livePillEl = $('#radio-live-pill');
const liveTextEl = $('#radio-live-text');
const formatBadgeEl = $('#radio-format-badge');
const nowTitleEl = $('#radio-now-title');
const nowSubtitleEl = $('#radio-now-subtitle');
const playerArtEl = $('#radio-player-art');
const playButton = $('#radio-play');
const volumeRange = $('#radio-volume-range');
const volumeValue = $('#radio-volume-value');
const timerButton = $('#radio-timer-button');
const timerLabel = $('#radio-timer-label');
const timerDialog = $('#radio-timer-dialog');
const legalDialog = $('#radio-legal-dialog');
const syncStatusEl = $('#radio-sync-status');
const toastEl = $('#radio-toast');
const favoritesTabEl = $('#radio-favorites-tab');
const profileButton = $('#radio-profile-button');
const profileFabImg = $('#radio-profile-fab-img');
const profileDialog = $('#radio-profile-dialog');
const profileAvatarEl = $('#radio-profile-avatar');
const profileTitleEl = $('#radio-profile-title');
const profileIdEl = $('#radio-profile-id');
const profileLiveEl = $('#radio-profile-live');
const profileNowArtEl = $('#radio-profile-now-art');
const profileNowNameEl = $('#radio-profile-now-name');
const profileNowSubEl = $('#radio-profile-now-sub');
const profileNoteEl = $('#radio-profile-note');
const profileInvisibleEl = $('#radio-profile-invisible');
const profileLoginButton = $('#radio-profile-login');
const profileLoginLabel = $('#radio-profile-login-label');
const profileVipCrown = $('#radio-profile-vip-crown');
const timerCustomForm = $('#radio-timer-custom');
const timerCustomMinutes = $('#radio-timer-custom-minutes');
const timerCustomSubmit = $('#radio-timer-custom-submit');
const timerNote = $('#radio-timer-note');

let stations = assignRadioStationColors(BASE_STATIONS);
let prefs = loadLocalRadioPrefs();
let currentStation = null;
let isPlaying = false;
let isConnecting = false;
let hlsInstance = null;
let playGeneration = 0;
let reconnectAttempts = 0;
let reconnectTimer = null;
let stallTimer = null;
let sleepInterval = null;
let account = null;
let signedInProfile = null;
let cloudSaveTimer = null;
let toastTimer = null;
let syncErrorShown = false;
let publishedListeningStationId = '';
let listeningWriteChain = Promise.resolve();
let listeningErrorShown = false;
// Tempo de rádio para a retrospectiva: acumula enquanto o stream toca e
// grava em blocos (a cada 30 s, ao parar/trocar e ao sair da página).
let radioStatsStation = null;
let radioStatsStartedAt = 0;
let radioStatsTimer = null;

function flushRadioStats() {
  if (!radioStatsStation || !radioStatsStartedAt) return;
  const station = radioStatsStation;
  const seconds = Math.floor((Date.now() - radioStatsStartedAt) / 1000);
  radioStatsStartedAt = Date.now();
  if (seconds <= 0 || !account?.signedIn) return;
  account.recordListening(station, seconds).catch((error) => {
    console.warn('Não foi possível registrar o tempo de rádio.', error);
  });
}

function startRadioStats(station) {
  if (radioStatsStation?.id === station?.id && radioStatsStartedAt) return;
  flushRadioStats();
  radioStatsStation = station;
  radioStatsStartedAt = Date.now();
  window.clearInterval(radioStatsTimer);
  radioStatsTimer = window.setInterval(flushRadioStats, 30000);
}

function stopRadioStats() {
  flushRadioStats();
  radioStatsStation = null;
  radioStatsStartedAt = 0;
  window.clearInterval(radioStatsTimer);
  radioStatsTimer = null;
}

function showToast(message, isError = false) {
  toastEl.textContent = message;
  toastEl.classList.toggle('is-error', isError);
  toastEl.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), 4200);
}

// Salva neste aparelho na hora e, se estiver logado, sincroniza com a conta
// com um pequeno atraso para agrupar mudanças rápidas (ex.: volume).
function persistPrefs(patch) {
  prefs = saveLocalRadioPrefs({ ...prefs, ...patch });
  if (!account?.signedIn) return;
  window.clearTimeout(cloudSaveTimer);
  cloudSaveTimer = window.setTimeout(() => {
    account.save(prefs).catch(() => {
      if (!syncErrorShown) {
        syncErrorShown = true;
        showToast('Não foi possível sincronizar com a conta agora. Suas preferências seguem salvas neste aparelho.', true);
      }
    });
  }, 800);
}

function stationArtPath(station) {
  return ART_BY_COLOR[station?.color] || HERO_ART;
}

// "Ouvindo agora" no perfil: publica só com stream tocando e conta
// confirmada; falha de rede/permissão não quebra a reprodução.
function enqueueListeningWrite(write) {
  listeningWriteChain = listeningWriteChain.catch(() => {}).then(write).catch((error) => {
    console.warn('Não foi possível atualizar o Ouvindo agora da rádio.', error);
    if (!listeningErrorShown) {
      listeningErrorShown = true;
      showToast('A rádio está tocando, mas não foi possível mostrar no seu perfil agora.', true);
    }
  });
  return listeningWriteChain;
}

function publishRadioListening() {
  if (!signedInProfile || !account?.signedIn || !currentStation || !isPlaying) return;
  if (signedInProfile.invisibleMode === true) {
    // Modo invisível: toca, mas não aparece no perfil para os outros.
    publishedListeningStationId = '';
    renderProfilePanel();
    return;
  }
  const station = currentStation;
  if (publishedListeningStationId === station.id) return;
  publishedListeningStationId = station.id;
  enqueueListeningWrite(async () => {
    const published = await account.publishListening(station, stationArtPath(station));
    if (!published && publishedListeningStationId === station.id) publishedListeningStationId = '';
  });
  renderProfilePanel();
}

function clearRadioListening() {
  if (!publishedListeningStationId) { renderProfilePanel(); return Promise.resolve(); }
  publishedListeningStationId = '';
  const done = enqueueListeningWrite(() => account?.clearListening());
  renderProfilePanel();
  return done;
}

function renderProfilePanel() {
  if (!profileDialog) return;
  const avatar = signedInProfile?.photoURL || './assets/avatars/maguinho_roxo.png';
  profileAvatarEl.src = avatar;
  profileFabImg.src = avatar;
  profileTitleEl.textContent = signedInProfile?.displayName || 'Visitante';
  if (profileVipCrown) profileVipCrown.hidden = !isVip(signedInProfile);
  profileIdEl.textContent = signedInProfile?.ritmixelId || 'Entre para ver seu ID';
  const invisible = signedInProfile?.invisibleMode === true;
  const listening = Boolean(signedInProfile && isPlaying && currentStation);
  // No modo invisível o painel mostra a emissora para você, mas avisa que
  // ela NÃO está aparecendo no seu perfil para os outros (sem selo AO VIVO).
  profileLiveEl.hidden = !listening || invisible;
  profileNowArtEl.hidden = !listening;
  if (profileInvisibleEl) profileInvisibleEl.hidden = !invisible;
  if (listening) {
    profileNowArtEl.src = stationArtPath(currentStation);
    profileNowNameEl.textContent = currentStation.name;
    profileNowSubEl.textContent = invisible
      ? 'Modo invisível: esta emissora não está aparecendo no seu perfil para os outros.'
      : currentStation.subtitle;
  } else {
    profileNowNameEl.textContent = 'Nada tocando agora';
    profileNowSubEl.textContent = invisible
      ? 'Modo invisível ligado: quando você ouvir uma emissora, ela não aparece no seu perfil para os outros.'
      : signedInProfile
        ? 'Quando você ouvir uma emissora, ela aparece aqui e no seu perfil.'
        : 'Quando você ouvir uma emissora logado, ela aparece aqui e no seu perfil.';
  }
  profileNoteEl.textContent = invisible
    ? 'Seu “Ouvindo agora” está oculto: ninguém está vendo o que você está ouvindo. Desligue o modo invisível em Meu perfil para voltar a aparecer.'
    : signedInProfile
      ? 'É assim que sua rádio aparece no seu perfil, para você e seus amigos.'
      : 'Entre com Google para favoritar emissoras, sincronizar preferências e mostrar a rádio no seu perfil.';
  // Entrar/sair mora no perfil flutuante; sem botão de conta fora dele.
  profileLoginButton.hidden = false;
  profileLoginButton.classList.toggle('is-signed-in', Boolean(signedInProfile));
  if (profileLoginLabel) profileLoginLabel.textContent = signedInProfile ? 'Sair da conta' : 'Entrar com Google';
  profileLoginButton.setAttribute('aria-label', signedInProfile ? `Sair da conta de ${signedInProfile.displayName}` : 'Entrar com Google');
}

// Favoritar é só logado: sem conta confirmada, a aba Favoritas some e o
// filtro efetivo volta para "Todas" (favoritos guardados não são apagados).
function effectiveFilter() {
  return resolveRadioFilter(prefs.filter, Boolean(signedInProfile));
}

function visibleStations() {
  const filter = effectiveFilter();
  if (filter === 'favorites') return stations.filter((s) => prefs.favorites.includes(s.id));
  if (filter === 'all') return stations;
  return stations.filter((s) => s.category === filter);
}

function setLiveState(mode, text) {
  liveTextEl.textContent = text;
  livePillEl.classList.toggle('is-live', mode === 'live');
  livePillEl.classList.toggle('is-connecting', mode === 'connecting');
  livePillEl.classList.toggle('is-error', mode === 'error');
  playerEl.classList.toggle('is-playing', isPlaying || isConnecting);
  playButton.setAttribute('aria-label', (isPlaying || isConnecting) ? 'Parar rádio' : 'Tocar rádio');
  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }
}

function heartSvg() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M12 21s-7.5-4.9-10-9.3C.4 8.6 2.3 5 5.7 5c2 0 3.4 1.1 4.3 2.4h4C15 6.1 16.4 5 18.3 5c3.4 0 5.3 3.6 3.7 6.7C19.5 16.1 12 21 12 21z');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('transform', 'scale(0.92) translate(1 0)');
  svg.append(path);
  return svg;
}

function renderList() {
  const list = visibleStations();
  stationCountEl.textContent = String(stations.length);
  listCountEl.textContent = `${list.length} ${list.length === 1 ? 'emissora disponível' : 'emissoras disponíveis'}`;
  listEl.replaceChildren();

  if (!list.length) {
    emptyEl.hidden = false;
    emptyEl.textContent = effectiveFilter() === 'favorites'
      ? 'Nenhuma emissora favorita ainda. Toque no coração de uma emissora para ela aparecer aqui.'
      : 'Nenhuma emissora nesta categoria no momento.';
    return;
  }
  emptyEl.hidden = true;

  for (const station of list) {
    const isCurrent = currentStation?.id === station.id && (isPlaying || isConnecting);
    const isFavorite = prefs.favorites.includes(station.id);

    const item = document.createElement('li');
    item.className = `radio-station${isCurrent ? ' is-playing' : ''}`;

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'radio-station-main';
    main.setAttribute('aria-label', isCurrent ? `Parar ${station.name}` : `Ouvir ${station.name}`);

    const art = document.createElement('span');
    art.className = 'radio-station-art';
    const artImg = document.createElement('img');
    artImg.src = ART_BY_COLOR[station.color] || ART_BY_COLOR.laranja;
    artImg.alt = '';
    artImg.loading = 'lazy';
    artImg.decoding = 'async';
    art.append(artImg);

    const meta = document.createElement('span');
    meta.className = 'radio-station-meta';
    const name = document.createElement('span');
    name.className = 'radio-station-name';
    const nameText = document.createElement('span');
    nameText.className = 'radio-station-name-text';
    nameText.textContent = station.name;
    const live = document.createElement('span');
    live.className = 'radio-station-live';
    live.textContent = 'AO VIVO';
    name.append(nameText, live);
    const sub = document.createElement('span');
    sub.className = 'radio-station-sub';
    sub.textContent = station.subtitle;
    const eq = document.createElement('span');
    eq.className = 'radio-eq';
    eq.setAttribute('aria-hidden', 'true');
    eq.append(document.createElement('span'), document.createElement('span'), document.createElement('span'), document.createElement('span'));
    meta.append(name, sub, eq);
    main.append(art, meta);
    main.addEventListener('click', () => {
      if (isCurrent) stopPlayback();
      else attachAndPlay(station);
    });

    const actions = document.createElement('span');
    actions.className = 'radio-station-actions';
    const official = document.createElement('a');
    official.className = 'radio-official-link';
    official.href = station.officialUrl;
    official.target = '_blank';
    official.rel = 'noopener noreferrer';
    official.textContent = 'Oficial';
    official.setAttribute('aria-label', `Página oficial de ${station.name} (abre em nova aba)`);

    actions.append(official);
    if (canUseRadioFavorites(Boolean(signedInProfile))) {
      const favButton = document.createElement('button');
      favButton.type = 'button';
      favButton.className = 'radio-fav-button';
      favButton.setAttribute('aria-pressed', String(isFavorite));
      favButton.setAttribute('aria-label', isFavorite ? `Remover ${station.name} das favoritas` : `Favoritar ${station.name}`);
      favButton.append(heartSvg());
      favButton.addEventListener('click', () => toggleFavorite(station));
      actions.append(favButton);
    }
    item.append(main, actions);
    listEl.append(item);
  }
}

function toggleFavorite(station) {
  if (!canUseRadioFavorites(Boolean(signedInProfile))) return;
  const favorites = prefs.favorites.includes(station.id)
    ? prefs.favorites.filter((id) => id !== station.id)
    : [...prefs.favorites, station.id];
  persistPrefs({ favorites });
  renderList();
}

function selectStation(station) {
  currentStation = station;
  nowTitleEl.textContent = station.name;
  nowSubtitleEl.textContent = station.subtitle;
  playerArtEl.src = stationArtPath(station);
  formatBadgeEl.textContent = isHlsUrl(station.url) ? 'HLS oficial' : 'stream oficial';
  updateMediaSession(station);
  renderProfilePanel();
}

function isHlsUrl(url) {
  return /\.m3u8($|\?)/i.test(url);
}

function destroyHls() {
  if (hlsInstance) {
    hlsInstance.destroy();
    hlsInstance = null;
  }
}

function resetAudio() {
  destroyHls();
  audioEl.pause();
  audioEl.removeAttribute('src');
  audioEl.load();
}

function attachAndPlay(station, { isRetry = false } = {}) {
  if (!isRetry) reconnectAttempts = 0;
  window.clearTimeout(reconnectTimer);
  window.clearTimeout(stallTimer);
  const generation = ++playGeneration;
  resetAudio();
  selectStation(station);
  persistPrefs({ lastStationId: station.id });
  isPlaying = false;
  isConnecting = true;
  setLiveState('connecting', isRetry ? `Reconectando (${reconnectAttempts}/2)…` : 'Conectando ao stream oficial…');
  renderList();

  const fail = () => {
    if (generation === playGeneration) scheduleReconnect();
  };

  if (isHlsUrl(station.url) && window.Hls?.isSupported()) {
    hlsInstance = new window.Hls({ enableWorker: true });
    hlsInstance.loadSource(station.url);
    hlsInstance.attachMedia(audioEl);
    hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, () => {
      if (generation === playGeneration) startPlayback(generation);
    });
    hlsInstance.on(window.Hls.Events.ERROR, (_event, data) => {
      if (data?.fatal) fail();
    });
  } else {
    // Safari toca HLS nativamente; os demais streams são áudio direto.
    let src = station.url;
    if (isRetry) {
      try {
        const url = new URL(station.url);
        url.searchParams.set('_rt', String(Date.now()));
        src = url.href;
      } catch { /* mantém a URL original */ }
    }
    audioEl.src = src;
    startPlayback(generation);
  }
}

function startPlayback(generation) {
  audioEl.volume = prefs.volume;
  audioEl.play().catch((error) => {
    if (generation !== playGeneration) return;
    if (error?.name === 'NotAllowedError') {
      isConnecting = false;
      isPlaying = false;
      clearRadioListening();
      setLiveState('idle', 'Toque em play para ouvir');
      renderList();
      return;
    }
    scheduleReconnect();
  });
}

function scheduleReconnect() {
  if (!currentStation || (!isPlaying && !isConnecting)) return;
  window.clearTimeout(stallTimer);
  if (reconnectAttempts >= 2) {
    const station = currentStation;
    stopPlayback({ keepStation: true });
    setLiveState('error', 'Transmissão indisponível');
    showToast(`Não foi possível conectar em ${station.name} agora. Tente de novo ou abra a página oficial da emissora.`, true);
    return;
  }
  reconnectAttempts += 1;
  isPlaying = false;
  isConnecting = true;
  setLiveState('connecting', `Reconectando (${reconnectAttempts}/2)…`);
  renderList();
  const station = currentStation;
  window.clearTimeout(reconnectTimer);
  reconnectTimer = window.setTimeout(() => attachAndPlay(station, { isRetry: true }), 2000 * reconnectAttempts);
}

function stopPlayback({ keepStation = false } = {}) {
  stopRadioStats();
  playGeneration += 1;
  window.clearTimeout(reconnectTimer);
  window.clearTimeout(stallTimer);
  reconnectAttempts = 0;
  resetAudio();
  isPlaying = false;
  isConnecting = false;
  clearRadioListening();
  setLiveState('idle', keepStation ? 'Transmissão indisponível' : 'Pronto para ouvir');
  renderList();
}

function zapStation(direction) {
  const list = visibleStations();
  if (!list.length) return;
  const index = list.findIndex((s) => s.id === currentStation?.id);
  if (index === -1) {
    attachAndPlay(direction > 0 ? list[0] : list[list.length - 1]);
    return;
  }
  attachAndPlay(list[(index + direction + list.length) % list.length]);
}

audioEl.addEventListener('playing', () => {
  if (!currentStation) return;
  isPlaying = true;
  isConnecting = false;
  reconnectAttempts = 0;
  window.clearTimeout(stallTimer);
  setLiveState('live', 'AO VIVO');
  const recent = [
    { stationId: currentStation.id, at: Date.now() },
    ...prefs.recent.filter((item) => item.stationId !== currentStation.id),
  ].slice(0, 10);
  persistPrefs({ lastStationId: currentStation.id, recent });
  startRadioStats(currentStation);
  publishRadioListening();
  updateMediaSession(currentStation);
  renderList();
});
audioEl.addEventListener('waiting', () => {
  if (!isPlaying) return;
  stopRadioStats();
  setLiveState('connecting', 'Reconectando…');
  window.clearTimeout(stallTimer);
  stallTimer = window.setTimeout(scheduleReconnect, 9000);
});
audioEl.addEventListener('error', () => {
  if (audioEl.getAttribute('src') || hlsInstance) scheduleReconnect();
});

function updateMediaSession(station) {
  if (!('mediaSession' in navigator) || !station) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: station.name,
      artist: station.subtitle,
      album: 'Ritmixel Rádio — rádios públicas',
      artwork: [{ src: new URL(ART_BY_COLOR[station.color] || HERO_ART, window.location.href).href, sizes: '64x64', type: 'image/svg+xml' }],
    });
  } catch { /* Media Session é um extra; sem ele a página segue igual. */ }
}

if ('mediaSession' in navigator) {
  const setHandler = (action, handler) => {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* ação não suportada */ }
  };
  setHandler('play', () => { if (currentStation) attachAndPlay(currentStation); });
  setHandler('pause', () => stopPlayback());
  setHandler('stop', () => stopPlayback());
  setHandler('previoustrack', () => zapStation(-1));
  setHandler('nexttrack', () => zapStation(1));
}

playButton.addEventListener('click', () => {
  if (isPlaying || isConnecting) stopPlayback();
  else if (currentStation) attachAndPlay(currentStation);
  else if (visibleStations().length) attachAndPlay(visibleStations()[0]);
});
$('#radio-prev').addEventListener('click', () => zapStation(-1));
$('#radio-next').addEventListener('click', () => zapStation(1));

function applyVolume(volume) {
  const percent = Math.round(volume * 100);
  volumeRange.value = String(percent);
  volumeRange.style.setProperty('--volume-percent', `${percent}%`);
  volumeValue.textContent = `${percent}%`;
  audioEl.volume = volume;
}
volumeRange.addEventListener('input', () => {
  const volume = Number(volumeRange.value) / 100;
  applyVolume(volume);
  persistPrefs({ volume });
});

// Abas de categoria
const tabButtons = [...document.querySelectorAll('.radio-tab')];
function applyFilter(filter) {
  const effective = resolveRadioFilter(filter, Boolean(signedInProfile));
  for (const tab of tabButtons) {
    const active = tab.dataset.filter === effective;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-pressed', String(active));
  }
}
for (const tab of tabButtons) {
  tab.addEventListener('click', () => {
    if (tab.dataset.filter === 'favorites' && !canUseRadioFavorites(Boolean(signedInProfile))) return;
    persistPrefs({ filter: tab.dataset.filter });
    applyFilter(prefs.filter);
    renderList();
  });
}

// Timer de desligamento: a preferência fica salva; a contagem é da sessão.
function markPreferredSleep() {
  const vip = isVip(signedInProfile);
  // Perdeu o VIP com timer VIP salvo: volta para uma opção comum.
  const resolved = resolveRadioSleepMinutes(prefs.sleepMinutes, vip);
  if (resolved !== prefs.sleepMinutes) persistPrefs({ sleepMinutes: resolved });
  for (const button of timerDialog.querySelectorAll('[data-sleep-minutes]')) {
    button.classList.toggle('is-preferred', Number(button.dataset.sleepMinutes) === prefs.sleepMinutes && prefs.sleepMinutes > 0);
    const locked = button.dataset.sleepVip === 'true' && !vip;
    button.classList.toggle('is-locked-vip', locked);
    button.setAttribute('aria-label', locked ? `${button.textContent.trim()} — exclusivo para VIP` : button.textContent.trim());
  }
  if (timerCustomMinutes) timerCustomMinutes.disabled = !vip;
  if (timerCustomSubmit) timerCustomSubmit.disabled = !vip;
  if (timerNote) timerNote.textContent = vip
    ? 'Você é VIP: todas as opções e o tempo personalizado estão liberados.'
    : 'Opções com selo VIP são exclusivas para VIP.';
}
function cancelSleepCountdown() {
  window.clearInterval(sleepInterval);
  sleepInterval = null;
  timerButton.classList.remove('is-active');
  timerLabel.textContent = 'Timer';
}
function startSleepCountdown(minutes) {
  cancelSleepCountdown();
  let remaining = minutes * 60;
  const update = () => {
    const m = Math.floor(remaining / 60);
    const s = String(remaining % 60).padStart(2, '0');
    timerLabel.textContent = `${m}:${s}`;
  };
  timerButton.classList.add('is-active');
  update();
  sleepInterval = window.setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      cancelSleepCountdown();
      stopPlayback();
      showToast('Timer encerrado: o rádio foi desligado.');
    } else {
      update();
    }
  }, 1000);
}
timerButton.addEventListener('click', () => {
  markPreferredSleep();
  timerDialog.showModal();
});
for (const button of timerDialog.querySelectorAll('[data-sleep-minutes]')) {
  button.addEventListener('click', () => {
    if (button.dataset.sleepVip === 'true' && !isVip(signedInProfile)) {
      window.location.href = './vip.html';
      return;
    }
    const minutes = Number(button.dataset.sleepMinutes);
    persistPrefs({ sleepMinutes: minutes });
    if (minutes > 0) startSleepCountdown(minutes);
    else cancelSleepCountdown();
    timerDialog.close();
  });
}

timerCustomForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!isVip(signedInProfile)) { window.location.href = './vip.html'; return; }
  const minutes = Math.floor(Number(timerCustomMinutes.value));
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) {
    showToast('Digite um tempo entre 1 e 240 minutos.', true);
    return;
  }
  persistPrefs({ sleepMinutes: minutes });
  startSleepCountdown(minutes);
  timerDialog.close();
});

// Diálogos: fechar pelo botão ou clicando fora (Escape é nativo do <dialog>).
for (const dialog of [timerDialog, legalDialog, profileDialog]) {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside = event.clientX >= rect.left && event.clientX <= rect.right
      && event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (!inside) dialog.close();
  });
  for (const closeButton of dialog.querySelectorAll('[data-close-dialog]')) {
    closeButton.addEventListener('click', () => dialog.close());
  }
}
$('#radio-legal-button').addEventListener('click', () => legalDialog.showModal());
profileButton.addEventListener('click', () => {
  renderProfilePanel();
  profileDialog.showModal();
});

// Conta: sincroniza preferências quando logado; degrada para local se falhar.
function applyPrefsToUi() {
  applyVolume(prefs.volume);
  applyFilter(prefs.filter);
  markPreferredSleep();
  if (!currentStation && prefs.lastStationId) {
    const last = stations.find((s) => s.id === prefs.lastStationId);
    if (last) {
      selectStation(last);
      setLiveState('idle', 'Pronto para ouvir');
    }
  }
  renderList();
}

function syncFavoritesVisibility() {
  const canFavorite = canUseRadioFavorites(Boolean(signedInProfile));
  if (favoritesTabEl) favoritesTabEl.hidden = !canFavorite;
  if (!canFavorite && prefs.filter === 'favorites') {
    // Deslogou (ou abriu deslogado) com Favoritas ativa: volta para Todas
    // e persiste, sem apagar os favoritos guardados.
    persistPrefs({ filter: 'all' });
  }
  applyFilter(prefs.filter);
}

function setVisitorUi(message) {
  signedInProfile = null;
  syncStatusEl.textContent = message
    || 'Você está como visitante: suas preferências ficam neste aparelho. Entre com Google pelo botão Perfil para favoritar emissoras e sincronizar.';
  syncFavoritesVisibility();
  renderProfilePanel();
  renderList();
}

async function ensureAccount() {
  if (account) return account;
  account = await connectRadioAccount({
    onSignedIn: ({ profile, prefs: merged }) => {
      signedInProfile = profile;
      prefs = sanitizeRadioPrefs(merged);
      syncStatusEl.textContent = `Conectado como ${profile.displayName}: favoritos, recentes e preferências sincronizam com a sua conta.`;
      syncFavoritesVisibility();
      markPreferredSleep();
      applyPrefsToUi();
      publishRadioListening();
      renderProfilePanel();
    },
    onProfileUpdated: (patch) => {
      if (!signedInProfile) return;
      const wasInvisible = signedInProfile.invisibleMode === true;
      signedInProfile = { ...signedInProfile, ...patch };
      const invisible = signedInProfile.invisibleMode === true;
      if (invisible && publishedListeningStationId) {
        void clearRadioListening();
      } else if (wasInvisible && !invisible && isPlaying && currentStation) {
        publishedListeningStationId = '';
        publishRadioListening();
      }
      renderProfilePanel();
      markPreferredSleep();
    },
    onSignedOut: () => setVisitorUi(),
    onError: () => {
      setVisitorUi('Não foi possível sincronizar com a conta agora. Suas preferências seguem salvas neste aparelho.');
    },
  });
  return account;
}

async function handleAuthClick() {
  profileLoginButton.disabled = true;
  try {
    const connected = await ensureAccount();
    if (signedInProfile) {
      // Limpa o "ouvindo agora" antes de deslogar (depois não há permissão).
      await clearRadioListening();
      await connected.signOut();
    } else {
      await connected.signIn();
    }
  } catch (error) {
    if (error?.code !== 'auth/popup-closed-by-user' && error?.code !== 'auth/cancelled-popup-request') {
      showToast('Não foi possível entrar agora. Você pode continuar como visitante, com tudo salvo neste aparelho.', true);
    }
  } finally {
    profileLoginButton.disabled = false;
  }
}
profileLoginButton.addEventListener('click', handleAuthClick);

// Sair da página não deixa "ouvindo agora" fantasma no perfil.
window.addEventListener('pagehide', () => { stopRadioStats(); void clearRadioListening(); });

// Catálogo completo via radio-browser, só instituições da lista branca.
function slugifyStationId(name) {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug ? `api-${slug}` : '';
}

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

async function fetchStations(query) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(
      `https://de1.api.radio-browser.info/json/stations/search?countrycode=BR&${query}&is_https=true&hidebroken=true&limit=6`,
      { signal: controller.signal },
    );
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeout);
  }
}

async function syncInstitutionalStations() {
  const queries = [
    'name=Radio%20Nacional',
    'name=Radio%20MEC',
    'name=Radio%20Justica',
    'name=Radio%20USP',
    'name=UFMG',
    'name=UnB',
    'name=UFSCar',
    'name=Radio%20Cultura',
    'name=Inconfidencia',
  ];
  const results = await Promise.all(queries.map(fetchStations));
  const seenIds = new Set(stations.map((s) => s.id));
  const seenUrls = new Set(stations.map((s) => s.url));
  const seenNames = new Set(stations.map((s) => s.name.toLowerCase()));

  for (const raw of results.flat()) {
    if (!raw || typeof raw.name !== 'string') continue;
    const streamUrl = httpsUrl(raw.url_resolved || '');
    const name = raw.name.trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!streamUrl || !name) continue;
    const rule = INSTITUTIONAL_RULES.find((candidate) => candidate.match(raw));
    if (!rule) continue;
    const id = slugifyStationId(name);
    if (!id || seenIds.has(id) || seenUrls.has(streamUrl) || seenNames.has(name.toLowerCase())) continue;
    seenIds.add(id);
    seenUrls.add(streamUrl);
    seenNames.add(name.toLowerCase());
    stations.push({
      id,
      name,
      category: rule.category,
      subtitle: rule.subtitle,
      url: streamUrl,
      officialUrl: httpsUrl(raw.homepage || '') || rule.fallbackUrl,
    });
  }
  // Uma cor para cada emissora, atribuída uma vez na ordem do catálogo
  // completo e guardada no objeto: filtrar/favoritar não muda a cor.
  stations = assignRadioStationColors(stations);
  if (currentStation) {
    const current = stations.find((s) => s.id === currentStation.id);
    if (current) {
      const colorChanged = current.color !== currentStation.color;
      selectStation(current);
      // A arte publicada no perfil acompanha a cor final da emissora.
      if (colorChanged && isPlaying) {
        publishedListeningStationId = '';
        publishRadioListening();
      }
    }
  }
  applyPrefsToUi();
}

// Início: preferências locais primeiro, catálogo e conta em seguida.
applyPrefsToUi();
renderProfilePanel();
syncInstitutionalStations();
ensureAccount().catch(() => {
  setVisitorUi();
});
