// Regras puras da Sala DJ: lotação e reações por item da fila.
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

// Reações são POR ITEM da fila compartilhada: a identidade é o queueId
// do link, então o mesmo vídeo adicionado de novo como outro item começa
// sem reações, e voltar para uma música que continua na fila restaura as
// porcentagens dela. Formato guardado na sala:
//   queueReactions: { [queueId]: { [ritmixelId]: 'alegre' | ... } }
export function djQueueItemKey(entry) {
  return String(entry?.queueId || '').slice(0, 80);
}

export function djCurrentQueueItemKey(room) {
  const queue = Array.isArray(room?.queue) ? room.queue : [];
  const entry = queue[Number.isInteger(room?.currentIndex) ? room.currentIndex : 0];
  return entry ? djQueueItemKey(entry) : '';
}

// Compatibilidade com a versão anterior (reação única no participante,
// com trackKey). Serve só para migrar/exibir sem quebrar salas abertas.
export function sanitizeDjReaction(reaction, trackKey) {
  if (!reaction || typeof reaction !== 'object') return null;
  if (!isDjReactionType(reaction.type)) return null;
  if (!trackKey || String(reaction.trackKey || '') !== String(trackKey)) return null;
  return { type: reaction.type, trackKey: String(trackKey).slice(0, 160) };
}

function sanitizeReactionVotes(votes) {
  const clean = {};
  if (!votes || typeof votes !== 'object') return clean;
  for (const [ritmixelId, type] of Object.entries(votes)) {
    if (typeof ritmixelId !== 'string' || !ritmixelId || ritmixelId.length > 80) continue;
    if (!isDjReactionType(type)) continue;
    clean[ritmixelId] = type;
  }
  return clean;
}

// Mantém só reações de itens que continuam na fila: remover um item (ou
// limpar a fila) apaga os dados de reações dele, sem tocar nos demais.
export function pruneDjQueueReactions(queueReactions, queue) {
  const validKeys = new Set((Array.isArray(queue) ? queue : []).map(djQueueItemKey).filter(Boolean));
  const clean = {};
  if (!queueReactions || typeof queueReactions !== 'object') return clean;
  for (const [queueId, votes] of Object.entries(queueReactions)) {
    if (!validKeys.has(queueId)) continue;
    const cleanVotes = sanitizeReactionVotes(votes);
    if (Object.keys(cleanVotes).length) clean[queueId] = cleanVotes;
  }
  return clean;
}

// Chaves de reações que deixam de existir com a nova fila (para apagar na
// mesma escrita que atualiza a fila compartilhada).
export function removedDjQueueReactionKeys(queueReactions, queue) {
  const validKeys = new Set((Array.isArray(queue) ? queue : []).map(djQueueItemKey).filter(Boolean));
  if (!queueReactions || typeof queueReactions !== 'object') return [];
  return Object.keys(queueReactions).filter((queueId) => queueId && !validKeys.has(queueId));
}

// Votos efetivos de um item: os guardados por item e, por migração, a
// reação antiga do participante se ela era deste item e a pessoa ainda
// não votou no formato novo.
export function djQueueItemVotes(room, queueId) {
  const votes = sanitizeReactionVotes(room?.queueReactions?.[queueId]);
  const participants = room?.participants;
  if (queueId && participants && typeof participants === 'object') {
    for (const [ritmixelId, participant] of Object.entries(participants)) {
      if (votes[ritmixelId]) continue;
      const legacy = sanitizeDjReaction(participant?.reaction, queueId);
      if (legacy) votes[ritmixelId] = legacy.type;
    }
  }
  return votes;
}

export function getDjQueueItemReaction(room, queueId, ritmixelId) {
  if (!queueId || !ritmixelId) return null;
  const type = djQueueItemVotes(room, queueId)[ritmixelId];
  return isDjReactionType(type) ? type : null;
}

// Conta as reações de um item da fila e devolve contagem + porcentagem.
// As porcentagens somam 100 quando há votos (maior resto); sem votos,
// tudo zero — nunca NaN.
export function summarizeDjQueueItemReactions(room, queueId) {
  const counts = Object.fromEntries(DJ_REACTIONS.map((reaction) => [reaction.type, 0]));
  let total = 0;
  for (const type of Object.values(djQueueItemVotes(room, queueId))) {
    counts[type] += 1;
    total += 1;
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
