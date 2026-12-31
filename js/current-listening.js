// "Ouvindo agora" do perfil: música (YouTube) e rádio compartilham o mesmo
// campo users/{ritmixelId}.currentListening. Este módulo puro concentra a
// serialização e as decisões de interface para os dois lados concordarem.

const KINDS = new Set(['video', 'playlist', 'radio']);

export function serializeCurrentListening(value) {
  if (!value || typeof value !== 'object' || !value.isPlaying || typeof value.source !== 'string' || !value.source) return null;
  const kind = KINDS.has(value.kind) ? value.kind : 'video';
  return {
    kind,
    source: value.source.slice(0, 500),
    title: typeof value.title === 'string' && value.title
      ? value.title.slice(0, 160)
      : (kind === 'radio' ? 'Rádio ao vivo' : 'Faixa do YouTube'),
    artist: typeof value.artist === 'string' ? value.artist.slice(0, 120) : '',
    videoId: kind === 'radio' ? '' : (typeof value.videoId === 'string' ? value.videoId.slice(0, 30) : ''),
    thumbnail: typeof value.thumbnail === 'string' ? value.thumbnail.slice(0, 500) : '',
    isPlaying: true,
    updatedAt: value.updatedAt || null,
  };
}

// Objeto que a página de rádio publica quando uma emissora está tocando.
// updatedAt é preenchido com serverTimestamp() por quem grava.
export function buildRadioCurrentListening(station, artPath) {
  if (!station || typeof station.id !== 'string' || !station.id) return null;
  return {
    kind: 'radio',
    source: `radio:${station.id}`.slice(0, 500),
    title: String(station.name || 'Rádio ao vivo').slice(0, 160),
    artist: String(station.subtitle || 'Rádio pública ao vivo').slice(0, 120),
    videoId: '',
    thumbnail: String(artPath || '').slice(0, 500),
    isPlaying: true,
  };
}

export function isRadioListening(listening) {
  return listening?.kind === 'radio';
}

// Botão ao lado do "Ouvindo agora": rádio leva para a página de rádio;
// música entra na fila do player.
export function currentListeningAction(listening, context = 'friend') {
  if (!listening?.source) return null;
  if (isRadioListening(listening)) {
    return { type: 'radio', label: '＋ Rádio', href: './radio.html' };
  }
  return {
    type: 'queue',
    label: context === 'public' ? '＋ Adicionar na fila' : '＋ Fila',
    source: listening.source,
  };
}
