import { isPlayableQueueEntry } from './playback-policy.js';

let apiPromise;
let playerInstance;
let callbacks = {};

function validVideoId(value) {
  return typeof value === 'string' && /^[\w-]{6,20}$/.test(value);
}

export function parseYouTubeLink(value) {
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

  if (videoId && !validVideoId(videoId)) return null;
  if (playlistId && !/^[\w-]{6,128}$/.test(playlistId)) playlistId = '';
  if (videoId) return { kind: 'video', videoId, playlistId: '' };
  if (playlistId) return { kind: 'playlist', videoId: '', playlistId };
  return null;
}

function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    const timer = window.setTimeout(() => reject(new Error('O YouTube Player API demorou demais para responder.')), 20000);
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousReady === 'function') previousReady();
      window.clearTimeout(timer);
      resolve(window.YT);
    };
    const existing = document.querySelector('script[data-youtube-iframe-api]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.dataset.youtubeIframeApi = 'true';
      script.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Não foi possível carregar a API oficial do YouTube.'));
      };
      document.head.append(script);
    }
  });

  return apiPromise;
}

export async function createYouTubePlayer(elementId, handlers = {}) {
  if (playerInstance) return playerInstance;
  callbacks = handlers;
  const YT = await loadApi();

  return new Promise((resolve, reject) => {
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
          origin: window.location.origin,
        },
        events: {
          onReady(event) {
            callbacks.onReady?.(event.target);
            resolve(event.target);
          },
          onStateChange(event) {
            const data = getCurrentVideoData();
            callbacks.onStateChange?.(event.data, data, event.target);
          },
          onError(event) {
            callbacks.onError?.(event.data);
          },
        },
      });
    } catch (error) {
      playerInstance = undefined;
      reject(error);
    }
  });
}

export function getPlayer() {
  return playerInstance;
}

export function getCurrentVideoData() {
  try {
    return playerInstance?.getVideoData?.() || {};
  } catch {
    return {};
  }
}

export function playEntry(player, entry) {
  if (!player || !isPlayableQueueEntry(entry)) return false;
  if (entry.kind === 'playlist') {
    player.loadPlaylist({ list: entry.playlistId, listType: 'playlist', index: 0, suggestedQuality: 'large' });
    return true;
  } else {
    player.loadVideoById({ videoId: entry.videoId, suggestedQuality: 'large' });
    return true;
  }
}
