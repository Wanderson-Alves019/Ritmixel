import { parseYouTubeLink } from './youtube-player.js';

const CASSETTE_CATALOG_URL = new URL('../assets/cassettes/musicas_destaque_2020_2026.json', import.meta.url);

export async function loadCassetteCatalog(fetcher = fetch) {
  const response = await fetcher(CASSETTE_CATALOG_URL);
  if (!response.ok) throw new Error('Não foi possível carregar as músicas das fitas cassetes.');
  const data = await response.json();
  if (!data?.musicas_por_ano || typeof data.musicas_por_ano !== 'object') {
    throw new Error('O catálogo das fitas cassetes está em um formato inválido.');
  }
  return data.musicas_por_ano;
}

function validTrackLink(track) {
  return parseYouTubeLink(track?.youtube_link || '')?.kind === 'video';
}

function yearSortValue(year) {
  const match = String(year).match(/\d{4}/);
  return match ? Number(match[0]) : 0;
}

export function getCassetteYears(catalog = {}) {
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) return [];
  return Object.entries(catalog)
    .filter(([, tracks]) => Array.isArray(tracks) && tracks.some(validTrackLink))
    .map(([year]) => year)
    .sort((left, right) => yearSortValue(right) - yearSortValue(left) || left.localeCompare(right, 'pt-BR'));
}

export function getCassetteComingYear(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime()) || date.getMonth() !== 11) return '';
  return String(date.getFullYear() + 1);
}

export function buildCassetteQueue(tracks = [], { createId, now = Date.now } = {}) {
  if (!Array.isArray(tracks)) return [];
  const makeId = createId || (() => globalThis.crypto?.randomUUID?.() || `${now()}-${Math.random().toString(36).slice(2, 9)}`);

  return tracks.flatMap((track) => {
    const parsed = parseYouTubeLink(track?.youtube_link || '');
    if (!parsed || parsed.kind !== 'video') return [];

    const source = String(track.youtube_link).trim();
    const title = String(track.titulo || '').trim();
    const artists = Array.isArray(track.artistas) ? track.artistas : [];
    const artist = artists.map((name) => String(name).trim()).filter(Boolean).join(', ');
    return [{
      queueId: makeId(),
      kind: 'video',
      videoId: parsed.videoId,
      playlistId: '',
      title,
      artist,
      source,
      thumbnail: `https://i.ytimg.com/vi/${encodeURIComponent(parsed.videoId)}/hqdefault.jpg`,
      addedAt: now(),
    }];
  });
}
