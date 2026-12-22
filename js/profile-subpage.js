export function setProfileSubpage({ profileView, playlistsView, dialog, playlistsButton }, view = 'profile') {
  const showPlaylists = view === 'playlists';
  profileView.hidden = showPlaylists;
  playlistsView.hidden = !showPlaylists;
  dialog.setAttribute('aria-labelledby', showPlaylists ? 'playlist-modal-title' : 'profile-title');
  playlistsButton.setAttribute('aria-expanded', String(showPlaylists));
}
