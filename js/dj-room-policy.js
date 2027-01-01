// Regras puras da Sala DJ: lotação e reações por item da fila.
// Sem Firebase aqui — a sincronização da sala continua como sempre foi;
// estes helpers só decidem limite, conta de porcentagens e sanitização.

export const DJ_ROOM_MAX_PARTICIPANTS = 20;
export const DJ_ROOM_VIP_MAX_PARTICIPANTS = 25;

export const DJ_REACTIONS = [
  { type: 'alegre', label: 'Alegre' },
  { type: 'triste', label: 'Triste' },
  { type: 'neutro', label: 'Neutro' },
  { type: 'raiva', label: 'Com raiva' },
  // Exclusivas VIP: só quem tem a badge vip vota nelas; as contagens
  // incluem todas e voto antigo continua válido.
  { type: 'coroa', label: 'Coroa', vip: true },
  { type: 'fogo', label: 'Fogo', vip: true },
  { type: 'estrela', label: 'Estrela', vip: true },
  { type: 'diamante', label: 'Diamante', vip: true },
];

export function isVipDjReaction(type) {
  return DJ_REACTIONS.some((reaction) => reaction.type === type && reaction.vip);
}

// Reação exclusiva só para VIP; retirar voto (null) é sempre permitido,
// inclusive depois de perder o VIP.
export function canUseDjReaction(type, vip) {
  if (!type) return true;
  if (!isDjReactionType(type)) return false;
  return !isVipDjReaction(type) || vip === true;
}

// Limite da sala pelo badge do anfitrião: DJ VIP recebe até 25.
export function djRoomLimitForHost(hostVip) {
  return hostVip ? DJ_ROOM_VIP_MAX_PARTICIPANTS : DJ_ROOM_MAX_PARTICIPANTS;
}

export function djRoomLimit(room) {
  const stored = Number(room?.participantLimit);
  if (stored === DJ_ROOM_VIP_MAX_PARTICIPANTS || stored === DJ_ROOM_MAX_PARTICIPANTS) return stored;
  return djRoomLimitForHost(room?.hostVip === true);
}

// Estatísticas leves da sala (contadores gravados na criação/uso).
// Salas antigas sem o campo leem zeros, sem quebrar.
export function sanitizeDjRoomStats(stats) {
  const source = stats && typeof stats === 'object' ? stats : {};
  const count = (value, max = 100000) => {
    const number = Math.floor(Number(value));
    return Number.isFinite(number) ? Math.min(max, Math.max(0, number)) : 0;
  };
  const reactionCounts = {};
  for (const reaction of DJ_REACTIONS) {
    reactionCounts[reaction.type] = count(source.reactionCounts?.[reaction.type]);
  }
  return {
    peakParticipants: count(source.peakParticipants, DJ_ROOM_VIP_MAX_PARTICIPANTS),
    totalReactions: count(source.totalReactions),
    reactionCounts,
    suggestionsReceived: count(source.suggestionsReceived),
    suggestionsAccepted: count(source.suggestionsAccepted),
    suggestionsIgnored: count(source.suggestionsIgnored),
    createdAtMs: count(source.createdAtMs, Number.MAX_SAFE_INTEGER),
  };
}

// Resumo para o painel: reação mais usada e música mais reagida derivam
// dos votos atuais da fila; o resto vem dos contadores gravados.
export function summarizeDjRoomStats(room) {
  const stats = sanitizeDjRoomStats(room?.stats);
  // Reação mais usada vem dos votos ATUAIS da fila (todas as 8, incluindo
  // as exclusivas VIP), não dos contadores acumulados: trocar ou retirar
  // um voto não pode deixar uma reação antiga vencendo no painel.
  const currentCounts = Object.fromEntries(DJ_REACTIONS.map((reaction) => [reaction.type, 0]));
  let mostReactedTrack = null;
  for (const entry of Array.isArray(room?.queue) ? room.queue : []) {
    const summary = summarizeDjQueueItemReactions(room, djQueueItemKey(entry));
    for (const reaction of DJ_REACTIONS) currentCounts[reaction.type] += summary.counts[reaction.type];
    if (summary.total > 0 && (!mostReactedTrack || summary.total > mostReactedTrack.total)) {
      mostReactedTrack = { title: entry.title || 'Faixa do YouTube', artist: entry.artist || '', total: summary.total };
    }
  }
  let mostUsedReaction = null;
  for (const reaction of DJ_REACTIONS) {
    const total = currentCounts[reaction.type];
    if (total > 0 && (!mostUsedReaction || total > mostUsedReaction.total)) {
      mostUsedReaction = { type: reaction.type, label: reaction.label, total };
    }
  }
  return { ...stats, mostUsedReaction, mostReactedTrack };
}

const DJ_REACTION_TYPES = new Set(DJ_REACTIONS.map((reaction) => reaction.type));

export function isDjReactionType(value) {
  return DJ_REACTION_TYPES.has(value);
}

// Quem já está na sala sempre pode reconectar/reentrar, mesmo com a sala
// cheia; participante novo só entra se ainda houver vaga.
export function canJoinDjRoom(memberIds, ritmixelId, limit = DJ_ROOM_MAX_PARTICIPANTS) {
  const members = Array.isArray(memberIds) ? [...new Set(memberIds.filter((id) => typeof id === 'string' && id))] : [];
  if (!ritmixelId) return false;
  if (members.includes(ritmixelId)) return true;
  const cap = limit === DJ_ROOM_VIP_MAX_PARTICIPANTS ? limit : DJ_ROOM_MAX_PARTICIPANTS;
  return members.length < cap;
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

// Identidade real do ouvinte: o item da fila COMPARTILHADA que corresponde
// ao que está tocando no player da pessoa — que pode estar uma música à
// frente do currentIndex da sala (fim da faixa, anúncio, DJ pausado).
// Casa primeiro pelo queueId; sem queueId válido, pelo videoId, e só
// desempata repetições do mesmo vídeo pela posição na fila local.
// Sem casamento seguro, devolve null: nunca cai no item do currentIndex.
export function resolveDjSharedQueueEntry(room, localEntry, localIndex = -1) {
  const queue = Array.isArray(room?.queue) ? room.queue : [];
  if (!localEntry || !queue.length) return null;
  const localQueueId = djQueueItemKey(localEntry);
  if (localQueueId) {
    const byQueueId = queue.find((entry) => djQueueItemKey(entry) === localQueueId);
    if (byQueueId) return byQueueId;
  }
  const videoId = String(localEntry.videoId || '').slice(0, 30);
  if (!videoId) return null;
  const candidates = queue
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => String(entry?.videoId || '') === videoId);
  if (candidates.length === 1) return candidates[0].entry;
  const atSamePosition = candidates.find(({ index }) => index === localIndex);
  return atSamePosition ? atSamePosition.entry : null;
}

// Alvo da reação: a música que a pessoa está ouvindo de verdade.
// canReact só é true se ela estiver na fila compartilhada.
export function djReactionTarget(room, localEntry, localIndex = -1) {
  const sharedEntry = resolveDjSharedQueueEntry(room, localEntry, localIndex);
  return {
    localEntry: localEntry || null,
    sharedEntry,
    queueId: sharedEntry ? djQueueItemKey(sharedEntry) : '',
    canReact: Boolean(sharedEntry && djQueueItemKey(sharedEntry)),
  };
}

// Presença publicada pelo participante: título/artista reais do player
// dele, com o queueId do item compartilhado correspondente (vazio se a
// música não estiver na fila da sala) e o videoId real.
export function buildDjListeningPresence(room, localEntry, { title = '', artist = '', isPlaying = false, localIndex = -1, videoId = '' } = {}) {
  if (!localEntry) return null;
  const sharedEntry = resolveDjSharedQueueEntry(room, localEntry, localIndex);
  return {
    hidden: false,
    queueId: sharedEntry ? djQueueItemKey(sharedEntry) : '',
    videoId: String(videoId || localEntry.videoId || '').slice(0, 30),
    title: String(title || localEntry.title || 'Faixa do YouTube').slice(0, 160),
    artist: String(artist || localEntry.artist || '').slice(0, 120),
    isPlaying: isPlaying === true,
  };
}

// Rótulo do cartão do participante: só a presença que a própria pessoa
// publicou (ou o item que ela identificou pelo queueId). Sem presença,
// nada de inventar a música atual da sala como se fosse a dela.
// Presença antiga, sem queueId, continua exibindo pelo título.
export function djParticipantListeningLabel(participant, room) {
  const listening = participant?.listening;
  if (listening?.hidden) return { text: '🙈 Ouvindo agora oculto', hidden: true };
  if (listening?.title) {
    const artist = listening.artist ? ` — ${listening.artist}` : '';
    return { text: `${listening.isPlaying ? '♪ Tocando' : 'Pausado'}: ${listening.title}${artist}`, hidden: false };
  }
  const queueId = String(listening?.queueId || '');
  if (queueId && Array.isArray(room?.queue)) {
    const entry = room.queue.find((item) => djQueueItemKey(item) === queueId);
    if (entry?.title) {
      const artist = entry.artist ? ` — ${entry.artist}` : '';
      return { text: `${listening.isPlaying ? '♪ Tocando' : 'Pausado'}: ${entry.title}${artist}`, hidden: false };
    }
  }
  return { text: 'Nada tocando agora', hidden: false };
}

export function sanitizeDjListening(listening) {
  if (!listening || typeof listening !== 'object') return null;
  // Modo invisível não vaza título, artista, queueId nem videoId.
  if (listening.hidden === true) {
    return { hidden: true, queueId: '', videoId: '', title: '', artist: '', isPlaying: false };
  }
  const title = String(listening.title || '').slice(0, 160);
  if (!title) return null;
  return {
    hidden: false,
    queueId: String(listening.queueId || '').slice(0, 80),
    videoId: String(listening.videoId || '').slice(0, 30),
    title,
    artist: String(listening.artist || '').slice(0, 120),
    isPlaying: listening.isPlaying === true,
  };
}
