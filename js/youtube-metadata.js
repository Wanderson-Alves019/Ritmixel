import { parseYouTubeLink } from './youtube-player.js';

const metadataCache = new Map();

export async function fetchYouTubeMetadata(source) {
  const parsed = parseYouTubeLink(String(source || ''));
  if (!parsed || parsed.kind !== 'video') return null;
  if (metadataCache.has(parsed.videoId)) return metadataCache.get(parsed.videoId);

  const request = (async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6500);
    try {
      const videoUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(parsed.videoId)}`;
      const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`;
      const response = await fetch(endpoint, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!response.ok) return null;
      const data = await response.json();
      const thumbnail = typeof data.thumbnail_url === 'string' && /^https:\/\/(?:[^/]+\.)?ytimg\.com\//i.test(data.thumbnail_url)
        ? data.thumbnail_url
        : `https://i.ytimg.com/vi/${encodeURIComponent(parsed.videoId)}/hqdefault.jpg`;
      return {
        title: typeof data.title === 'string' ? data.title.trim().slice(0, 160) : '',
        artist: typeof data.author_name === 'string' ? data.author_name.trim().slice(0, 120) : '',
        thumbnail,
      };
    } catch {
      return null;
    } finally {
      window.clearTimeout(timeout);
    }
  })();

  metadataCache.set(parsed.videoId, request);
  const result = await request;
  metadataCache.set(parsed.videoId, result);
  return result;
}
