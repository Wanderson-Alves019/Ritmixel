// Políticas puras das playlists Ritmixel: slots, limites e sanitização de
// itens restaurados.
//
// Semântica existente preservada: até MAX_CUSTOM_PLAYLISTS playlists
// personalizadas novas (slots playlist-1..playlist-3; slots legados
// playlist-4..playlist-9 continuam reconhecidos), CUSTOM_PLAYLIST_ITEM_LIMIT
// itens por playlist comum e FAVORITE_PLAYLIST_ITEM_LIMIT em Favoritos.

import { sanitizeQueueEntries, sanitizePlaybackEntry } from './playback-policy.js?v=20270101-4';

export const MAX_CUSTOM_PLAYLISTS = 3;
export const CUSTOM_PLAYLIST_ITEM_LIMIT = 30;
export const FAVORITE_PLAYLIST_ITEM_LIMIT = 150;
export const FAVORITES_PLAYLIST_ID = 'favorites';

export const CUSTOM_PLAYLIST_SLOTS = Object.freeze(
  Array.from({ length: 9 }, (_, index) => `playlist-${index + 1}`),
);

export const NEW_CUSTOM_PLAYLIST_SLOTS = Object.freeze(
  CUSTOM_PLAYLIST_SLOTS.slice(0, MAX_CUSTOM_PLAYLISTS),
);

export function isCustomPlaylistSlot(playlistId) {
  return CUSTOM_PLAYLIST_SLOTS.includes(playlistId);
}

export function isKnownPlaylistId(playlistId) {
  return playlistId === FAVORITES_PLAYLIST_ID || isCustomPlaylistSlot(playlistId);
}

export function getNewCustomPlaylistSlot(existingPlaylistIds = []) {
  const existingIds = new Set(Array.isArray(existingPlaylistIds) ? existingPlaylistIds : []);
  const customCount = [...existingIds].filter((id) => CUSTOM_PLAYLIST_SLOTS.includes(id)).length;
  if (customCount >= MAX_CUSTOM_PLAYLISTS) return null;
  return NEW_CUSTOM_PLAYLIST_SLOTS.find((id) => !existingIds.has(id)) || null;
}

export function getPlaylistItemLimit(playlistId) {
  return playlistId === FAVORITES_PLAYLIST_ID ? FAVORITE_PLAYLIST_ITEM_LIMIT : CUSTOM_PLAYLIST_ITEM_LIMIT;
}

export function canAddPlaylistItem(playlistId, currentCount) {
  return Number.isInteger(currentCount)
    && currentCount >= 0
    && currentCount < getPlaylistItemLimit(playlistId);
}

function resolveAllowPlaylist(options) {
  if (typeof options.allowYouTubePlaylist === 'boolean') return options.allowYouTubePlaylist;
  // Espelha a regra atual: só Favoritos aceita playlists do YouTube;
  // playlists comuns aceitam apenas vídeos.
  return options.playlistId === FAVORITES_PLAYLIST_ID;
}

/**
 * Sanitiza um item de playlist restaurado (trackId como identidade).
 * Retorna cópia normalizada ou null. Playlists do YouTube só passam com
 * options.allowYouTubePlaylist === true ou options.playlistId ===
 * 'favorites'. Aceita também { generateId, now } de sanitizePlaybackEntry.
 */
export function sanitizePlaylistItem(item, options = {}) {
  return sanitizePlaybackEntry(item, {
    ...options,
    idField: 'trackId',
    allowPlaylist: resolveAllowPlaylist(options),
  });
}

/**
 * Sanitiza a lista de itens restaurada, descartando inválidos e regenerando
 * trackIds duplicados/ausentes. Se options.playlistId for informado, a lista
 * é truncada no limite daquela playlist (options.limit sobrescreve;
 * options.limit === null desliga o truncamento). Sem playlistId nem limit,
 * não há truncamento. Links duplicados são mantidos, salvo
 * options.dedupeLinks === true.
 */
export function sanitizePlaylistItems(items, options = {}) {
  const sanitized = sanitizeQueueEntries(items, {
    ...options,
    idField: 'trackId',
    allowPlaylist: resolveAllowPlaylist(options),
  });
  const limit = options.limit === null
    ? null
    : Number.isInteger(options.limit) && options.limit >= 0
      ? options.limit
      : options.playlistId
        ? getPlaylistItemLimit(options.playlistId)
        : null;
  return limit === null ? sanitized : sanitized.slice(0, limit);
}
