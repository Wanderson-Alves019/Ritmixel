// Metadados públicos de vídeo via oEmbed oficial do YouTube.
//
// Limitações da fonte (documentadas para o app.js):
// - O oEmbed não aceita parâmetro de idioma (hl): título e canal voltam como
//   publicados, sem localização pt-BR garantida. A fonte localizada disponível
//   é o próprio player (playerVars hl: 'pt-BR' em youtube-player.js), via
//   getCurrentVideoData() -> { title, author } durante a reprodução.
// - O oEmbed não informa duração: durationSeconds volta sempre null aqui.
//   A duração real vem do player (getDuration()) após o carregamento.
// Esta função só retorna dados; preencher apenas campos vazios da entry
// continua sendo responsabilidade do app.js.

import { parseYouTubeLink } from './youtube-player.js?v=20270101-5';
import { isValidVideoId } from './playback-policy.js?v=20270101-5';
import { METADATA_RETRY_POLICY } from './metadata-policy.js?v=20270101-5';

const metadataCache = new Map();

// Concorrência limitada: uma fila grande entrando de uma vez não dispara
// dezenas de oEmbed ao mesmo tempo disputando a rede (era uma das causas
// de timeout em massa). Buscas do mesmo videoId já são deduplicadas pelo
// cache de promessa abaixo.
let activeMetadataRequests = 0;
const metadataWaiters = [];

function acquireMetadataSlot() {
  if (activeMetadataRequests < METADATA_RETRY_POLICY.concurrency) {
    activeMetadataRequests += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => metadataWaiters.push(resolve));
}

function releaseMetadataSlot() {
  const next = metadataWaiters.shift();
  if (next) next();
  else activeMetadataRequests = Math.max(0, activeMetadataRequests - 1);
}

function resolveVideoId(source) {
  if (source && typeof source === 'object') {
    if (isValidVideoId(source.videoId)) return source.videoId;
    return resolveVideoId(source.source);
  }
  if (typeof source !== 'string') return '';
  const trimmed = source.trim();
  if (isValidVideoId(trimmed)) return trimmed;
  const parsed = parseYouTubeLink(trimmed);
  return parsed?.kind === 'video' ? parsed.videoId : '';
}

/**
 * Busca { videoId, title, artist, thumbnail, durationSeconds } de um vídeo.
 * Aceita URL do YouTube, videoId puro ou objeto com { videoId }/{ source }
 * (ex.: a própria entry da fila). Retorna null para playlist, link inválido
 * ou falha de rede/timeout — sem lançar. Resultados úteis ficam em cache na
 * sessão; falhas não ficam, para uma próxima chamada poder tentar de novo.
 */
export async function fetchYouTubeMetadata(source) {
  const videoId = resolveVideoId(source);
  if (!videoId) return null;
  if (metadataCache.has(videoId)) return metadataCache.get(videoId);

  const request = (async () => {
    await acquireMetadataSlot();
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort(), 6500);
    try {
      const videoUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
      const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`;
      const response = await fetch(endpoint, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!response.ok) return null;
      const data = await response.json();
      const thumbnail = typeof data.thumbnail_url === 'string' && /^https:\/\/(?:[^/]+\.)?ytimg\.com\//i.test(data.thumbnail_url)
        ? data.thumbnail_url
        : `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
      return {
        videoId,
        title: typeof data.title === 'string' ? data.title.trim().slice(0, 160) : '',
        artist: typeof data.author_name === 'string' ? data.author_name.trim().slice(0, 120) : '',
        thumbnail,
        durationSeconds: null,
      };
    } catch {
      return null;
    } finally {
      globalThis.clearTimeout(timeout);
      releaseMetadataSlot();
    }
  })();

  metadataCache.set(videoId, request);
  const result = await request;
  if (result && (result.title || result.artist)) {
    metadataCache.set(videoId, result);
  } else if (metadataCache.get(videoId) === request) {
    // Não cacheia falha/resposta vazia: retry em chamada futura.
    metadataCache.delete(videoId);
  }
  return result;
}
