// Player oficial do YouTube (IFrame API) e parsing de links.
//
// Contratos para o app.js:
// - createYouTubePlayer(elementId, handlers) -> Promise<player>
//   handlers: onReady(player), onStateChange(state, videoData, player),
//   onError(code, player). Chamadas concorrentes antes do ready retornam a
//   mesma promessa (um único player); os handlers da chamada mais recente
//   valem para os eventos. Depois de pronto, retorna o mesmo player e troca
//   os handlers para eventos futuros, sem redisparar onReady.
//   Se a API ou o construtor falharem, o estado interno é limpo e uma nova
//   chamada tenta de novo sem recarregar a página.
// - playEntry(player, entry, options?) / cueEntry(player, entry, options?)
//   -> boolean, sem lançar para entry/player inválidos.
//   options: { startSeconds?: number >= 0, index?: number >= 0 (playlist) }.
//   cueEntry deixa a faixa pronta/pausada (estado CUED), sem autoplay.
//
// Importar este módulo não acessa window/document (seguro em Node);
// createYouTubePlayer exige navegador e rejeita fora dele.

import { isPlayableQueueEntry, isValidPlaylistId, isValidVideoId } from './playback-policy.js?v=20270101-4';

// O script oficial é pequeno; em 4G instável, 8s por tentativa com esperas
// de 1s/3s limita a rodada automática a ~28s no pior caso (timeout nas três),
// em vez de um minuto silencioso. Erro de rede/bloqueador costuma falhar
// rápido via onerror, então o caminho comum termina bem antes disso.
export const YOUTUBE_API_RETRY_POLICY = Object.freeze({
  attempts: 3,
  timeoutMs: 8000,
  delaysMs: Object.freeze([1000, 3000]),
});
const PLAYER_READY_TIMEOUT_MS = 20000;

/** Espera após a tentativa que falhou (1-based); 0 quando não há próxima. */
export function youtubeApiRetryDelayMs(failedAttempt) {
  const attempt = Number(failedAttempt);
  if (!Number.isInteger(attempt) || attempt < 1 || attempt >= YOUTUBE_API_RETRY_POLICY.attempts) return 0;
  return YOUTUBE_API_RETRY_POLICY.delaysMs[attempt - 1] ?? 0;
}

let apiPromise;
let playerInstance;
let playerCreationPromise;
let playerReady = false;
let callbacks = {};

function parseStartSeconds(url) {
  const raw = url.searchParams.get('t') || url.searchParams.get('start') || '';
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);
  const colon = raw.match(/^(?:(\d+):)?([0-5]?\d):([0-5]\d)$/);
  if (colon) {
    return Number(colon[1] || 0) * 3600 + Number(colon[2]) * 60 + Number(colon[3]);
  }
  const units = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (units && (units[1] || units[2] || units[3])) {
    return Number(units[1] || 0) * 3600 + Number(units[2] || 0) * 60 + Number(units[3] || 0);
  }
  return 0;
}

/**
 * Interpreta um link do YouTube. Retorna
 * { kind: 'video'|'playlist', videoId, playlistId, startSeconds } ou null.
 * Link com vídeo e playlist resolve como vídeo (playlistId ''), como antes.
 * startSeconds vem de ?t=/?start= (0 quando ausente) e pode ser repassado
 * para playEntry/cueEntry.
 */
export function parseYouTubeLink(value) {
  if (typeof value !== 'string') return null;
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase();
  const isShortHost = host === 'youtu.be' || host === 'www.youtu.be';
  const isYouTubeHost = host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtube-nocookie.com' || host.endsWith('.youtube-nocookie.com');
  if (!isShortHost && !isYouTubeHost) return null;

  const parts = url.pathname.split('/').filter(Boolean);
  let videoId = '';
  let playlistId = url.searchParams.get('list') || '';

  if (isShortHost) {
    videoId = parts[0] || '';
  } else if (url.pathname === '/watch') {
    videoId = url.searchParams.get('v') || '';
  } else if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
    videoId = parts[1] || '';
  }

  if (videoId && !isValidVideoId(videoId)) return null;
  if (playlistId && !isValidPlaylistId(playlistId)) playlistId = '';
  const startSeconds = parseStartSeconds(url);
  if (videoId) return { kind: 'video', videoId, playlistId: '', startSeconds };
  if (playlistId) return { kind: 'playlist', videoId: '', playlistId, startSeconds };
  return null;
}

function loadApiAttempt(previousReady) {
  return new Promise((resolve, reject) => {
    let settled = false;
    // Script novo a cada tentativa: um elemento que já falhou (ou ficou
    // pendurado) não volta a disparar load/error de forma confiável.
    document.querySelector('script[data-youtube-iframe-api]')?.remove();
    const script = document.createElement('script');

    const cleanup = () => {
      window.clearTimeout(timer);
      script.onerror = null;
      if (window.onYouTubeIframeAPIReady === onReady) {
        window.onYouTubeIframeAPIReady = previousReady;
      }
    };
    const fail = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      script.remove();
      reject(error);
    };
    const onReady = () => {
      if (settled) return;
      if (!window.YT?.Player) {
        fail(new Error('A API oficial do YouTube respondeu sem o player.'));
        return;
      }
      settled = true;
      cleanup();
      if (typeof previousReady === 'function') {
        try { previousReady(); } catch { /* handler de terceiros não bloqueia o player */ }
      }
      resolve(window.YT);
    };
    const timer = window.setTimeout(
      () => fail(new Error('O YouTube Player API demorou demais para responder.')),
      YOUTUBE_API_RETRY_POLICY.timeoutMs,
    );

    window.onYouTubeIframeAPIReady = onReady;
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.dataset.youtubeIframeApi = 'true';
    script.onerror = () => {
      fail(new Error('Não foi possível carregar a API oficial do YouTube.'));
    };
    document.head.append(script);
  });
}

function loadApi() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('O player do YouTube só pode ser criado no navegador.'));
  }
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  const previousReady = window.onYouTubeIframeAPIReady;
  const promise = (async () => {
    let lastError;
    for (let attempt = 1; attempt <= YOUTUBE_API_RETRY_POLICY.attempts; attempt += 1) {
      // Uma tentativa anterior pode ter carregado tarde, depois do timeout.
      if (window.YT?.Player) return window.YT;
      try {
        return await loadApiAttempt(previousReady);
      } catch (error) {
        lastError = error;
        const delay = youtubeApiRetryDelayMs(attempt);
        if (delay > 0) await new Promise((resolve) => window.setTimeout(resolve, delay));
      }
    }
    const error = new Error(
      'Não foi possível carregar o player do YouTube. Verifique sua conexão e se algum bloqueador de anúncios está ativo, depois tente de novo.',
    );
    error.code = 'youtube-api-load-failed';
    error.attempts = YOUTUBE_API_RETRY_POLICY.attempts;
    error.cause = lastError;
    throw error;
  })();

  apiPromise = promise;
  // Falha não fica em cache: "Tentar de novo" dispara uma rodada nova sem
  // recarregar a página e sem perder a fila.
  promise.catch(() => {
    if (apiPromise === promise) apiPromise = undefined;
  });
  return promise;
}

function updateCallbacks(handlers) {
  if (!handlers || typeof handlers !== 'object') return;
  if (['onReady', 'onStateChange', 'onError'].some((key) => typeof handlers[key] === 'function')) {
    callbacks = handlers;
  }
}

export function createYouTubePlayer(elementId, handlers = {}) {
  updateCallbacks(handlers);
  if (playerInstance && playerReady) return Promise.resolve(playerInstance);
  if (playerCreationPromise) return playerCreationPromise;

  const creation = (async () => {
    if (typeof elementId !== 'string' || !elementId) {
      throw new Error('Informe o elemento onde o player do YouTube deve ser criado.');
    }
    const YT = await loadApi();

    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        // Sem ready, o player não é reutilizável: destrói e limpa para
        // permitir nova tentativa. Atenção: destroy() remove o iframe, então
        // o app pode precisar recriar o elemento alvo antes de tentar de novo.
        try { playerInstance?.destroy?.(); } catch { /* player já inválido */ }
        playerInstance = undefined;
        playerReady = false;
        reject(new Error('O player do YouTube demorou demais para ficar pronto.'));
      }, PLAYER_READY_TIMEOUT_MS);

      try {
        playerInstance = new YT.Player(elementId, {
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 0,
            controls: 1,
            disablekb: 0,
            enablejsapi: 1,
            playsinline: 1,
            hl: 'pt-BR',
            origin: window.location.origin,
          },
          events: {
            onReady(event) {
              if (settled) return; // ready tardio após timeout: player já descartado
              settled = true;
              window.clearTimeout(timer);
              playerReady = true;
              resolve(event.target);
              callbacks.onReady?.(event.target);
            },
            onStateChange(event) {
              callbacks.onStateChange?.(event.data, getCurrentVideoData(event.target), event.target);
            },
            onError(event) {
              callbacks.onError?.(event.data, event.target);
            },
          },
        });
      } catch (error) {
        window.clearTimeout(timer);
        playerInstance = undefined;
        playerReady = false;
        if (!settled) {
          settled = true;
          reject(error);
        }
      }
    });
  })();

  playerCreationPromise = creation;
  creation.catch(() => {
    if (playerCreationPromise === creation) playerCreationPromise = undefined;
    if (!playerReady) playerInstance = undefined;
  });
  return creation;
}

export function getPlayer() {
  return playerInstance;
}

/** Dados do vídeo atual ({ video_id, title, author, ... }) ou {} se indisponível. Nunca lança. */
export function getCurrentVideoData(player = playerInstance) {
  try {
    const data = player?.getVideoData?.();
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function normalizeStartSeconds(options) {
  const value = options?.startSeconds;
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function normalizeIndex(options) {
  const value = options?.index;
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

function loadEntry(player, entry, options, cue) {
  if (!player || !isPlayableQueueEntry(entry)) return false;
  const startSeconds = normalizeStartSeconds(options);
  try {
    if (entry.kind === 'playlist') {
      const method = cue ? 'cuePlaylist' : 'loadPlaylist';
      if (typeof player[method] !== 'function') return false;
      player[method]({
        list: entry.playlistId,
        listType: 'playlist',
        index: normalizeIndex(options),
        suggestedQuality: 'large',
        ...(startSeconds !== undefined ? { startSeconds } : {}),
      });
    } else {
      const method = cue ? 'cueVideoById' : 'loadVideoById';
      if (typeof player[method] !== 'function') return false;
      player[method]({
        videoId: entry.videoId,
        suggestedQuality: 'large',
        ...(startSeconds !== undefined ? { startSeconds } : {}),
      });
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Reproduz a entry (vídeo ou playlist), opcionalmente a partir de
 * options.startSeconds e, para playlist, options.index. Retorna false sem
 * lançar se a entry/player forem inválidos ou a API recusar a chamada.
 */
export function playEntry(player, entry, options = {}) {
  return loadEntry(player, entry, options, false);
}

/**
 * Como playEntry, mas só deixa a faixa pronta/pausada (cueVideoById/
 * cuePlaylist, estado CUED) — para restaurar a fila sem autoplay.
 */
export function cueEntry(player, entry, options = {}) {
  return loadEntry(player, entry, options, true);
}

/**
 * Códigos de erro do player em que o conteúdo em si está indisponível para
 * reprodução incorporada: 100 (não encontrado/privado), 101 e 150
 * (incorporação proibida pelo dono). Os demais são tratados à parte:
 * 2 = parâmetro inválido, 5 = erro do player HTML5, 153 = configuração/
 * origem do player não reconhecida.
 */
export function isUnavailableErrorCode(code) {
  return [100, 101, 150].includes(Number(code));
}

export function getYouTubeErrorKind(code) {
  switch (Number(code)) {
    case 2: return 'invalid-parameter';
    case 5: return 'html5-error';
    case 100: return 'not-found';
    case 101:
    case 150: return 'embed-restricted';
    case 153: return 'player-config';
    default: return 'unknown';
  }
}
