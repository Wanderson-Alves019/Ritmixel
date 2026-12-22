export const MAX_CUSTOM_PLAYLISTS = 3;
export const CUSTOM_PLAYLIST_ITEM_LIMIT = 30;
export const FAVORITE_PLAYLIST_ITEM_LIMIT = 150;

export const CUSTOM_PLAYLIST_SLOTS = Object.freeze(
  Array.from({ length: 9 }, (_, index) => `playlist-${index + 1}`),
);

export const NEW_CUSTOM_PLAYLIST_SLOTS = Object.freeze(
  CUSTOM_PLAYLIST_SLOTS.slice(0, MAX_CUSTOM_PLAYLISTS),
);

export function getNewCustomPlaylistSlot(existingPlaylistIds = []) {
  const existingIds = new Set(existingPlaylistIds);
  const customCount = [...existingIds].filter((id) => CUSTOM_PLAYLIST_SLOTS.includes(id)).length;
  if (customCount >= MAX_CUSTOM_PLAYLISTS) return null;
  return NEW_CUSTOM_PLAYLIST_SLOTS.find((id) => !existingIds.has(id)) || null;
}

export function getPlaylistItemLimit(playlistId) {
  return playlistId === 'favorites' ? FAVORITE_PLAYLIST_ITEM_LIMIT : CUSTOM_PLAYLIST_ITEM_LIMIT;
}

export function canAddPlaylistItem(playlistId, currentCount) {
  return Number.isInteger(currentCount)
    && currentCount >= 0
    && currentCount < getPlaylistItemLimit(playlistId);
}
