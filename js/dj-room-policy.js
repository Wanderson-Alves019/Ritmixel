// Regras puras da Sala DJ: lotação, chave da faixa atual e reações.
// Sem Firebase aqui — a sincronização da sala continua como sempre foi;
// estes helpers só decidem limite, conta de porcentagens e sanitização.

export const DJ_ROOM_MAX_PARTICIPANTS = 20;

export const DJ_REACTIONS = [
  { type: 'alegre', label: 'Alegre' },
  { type: 'triste', label: 'Triste' },
  { type: 'neutro', label: 'Neutro' },
  { type: 'raiva', label: 'Com raiva' },
];

const DJ_REACTION_TYPES = new Set(DJ_REACTIONS.map((reaction) => reaction.type));

export function isDjReactionType(value) {
  return DJ_REACTION_TYPES.has(value);
}

// Quem já está na sala sempre pode reconectar/reentrar, mesmo com a sala
// cheia; participante novo só entra se ainda houver vaga.
export function canJoinDjRoom(memberIds, ritmixelId) {
  const members = Array.isArray(memberIds) ? [...new Set(memberIds.filter((id) => typeof id === 'string' && id))] : [];
  if (!ritmixelId) return false;
  if (members.includes(ritmixelId)) return true;
  return members.length < DJ_ROOM_MAX_PARTICIPANTS;
}

// A reação vale para a música atual da sala: a chave é a entrada atual da
// fila, então trocar de faixa recomeça as porcentagens do zero.
export function djCurrentTrackKey(room) {
  const queue = Array.isArray(room?.queue) ? room.queue : [];
  const entry = queue[Number.isInteger(room?.currentIndex) ? room.currentIndex : 0];
  if (!entry) return '';
  return String(entry.queueId || entry.videoId || entry.playlistId || entry.source || '').slice(0, 160);
}

export function sanitizeDjReaction(reaction, trackKey) {
  if (!reaction || typeof reaction !== 'object') return null;
  if (!isDjReactionType(reaction.type)) return null;
  if (!trackKey || String(reaction.trackKey || '') !== String(trackKey)) return null;
  return { type: reaction.type, trackKey: String(trackKey).slice(0, 160) };
}

// Conta as reações dos participantes para a faixa atual e devolve
// contagem + porcentagem de cada uma. As porcentagens somam 100 quando
// há votos (maior resto); sem votos, tudo zero — nunca NaN.
export function summarizeDjReactions(participants, trackKey) {
  const counts = Object.fromEntries(DJ_REACTIONS.map((reaction) => [reaction.type, 0]));
  let total = 0;
  if (trackKey && participants && typeof participants === 'object') {
    for (const participant of Object.values(participants)) {
      const reaction = sanitizeDjReaction(participant?.reaction, trackKey);
      if (!reaction) continue;
      counts[reaction.type] += 1;
      total += 1;
    }
  }
  const percentages = Object.fromEntries(DJ_REACTIONS.map((reaction) => [reaction.type, 0]));
  if (total > 0) {
    const remainders = DJ_REACTIONS.map((reaction) => {
      const exact = (counts[reaction.type] * 100) / total;
      percentages[reaction.type] = Math.floor(exact);
      return { type: reaction.type, remainder: exact - Math.floor(exact) };
    }).sort((a, b) => b.remainder - a.remainder);
    let missing = 100 - Object.values(percentages).reduce((sum, value) => sum + value, 0);
    for (const { type } of remainders) {
      if (missing <= 0) break;
      percentages[type] += 1;
      missing -= 1;
    }
  }
  return { counts, percentages, total };
}

export function sanitizeDjListening(listening) {
  if (!listening || typeof listening !== 'object') return null;
  if (listening.hidden === true) return { hidden: true, title: '', artist: '', isPlaying: false };
  const title = String(listening.title || '').slice(0, 160);
  if (!title) return null;
  return {
    hidden: false,
    title,
    artist: String(listening.artist || '').slice(0, 120),
    isPlaying: listening.isPlaying === true,
  };
}
