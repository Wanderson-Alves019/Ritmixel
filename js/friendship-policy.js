// Regras puras do sistema de amizades, sem Firebase/DOM, para poder testar.
// Campo ausente no perfil significa solicitações ativadas (padrão histórico).
export function acceptsFriendRequests(profile) {
  return profile?.acceptFriendRequests !== false;
}

export function canSendFriendRequest({ target, myId, ownFriends = [] } = {}) {
  if (!target?.ritmixelId) return { ok: false, reason: 'Não encontramos um perfil com esse ID.' };
  if (target.ritmixelId === myId) return { ok: false, reason: 'Você não pode enviar uma solicitação para si mesmo.' };
  if (Array.isArray(ownFriends) && ownFriends.includes(target.ritmixelId)) {
    return { ok: false, reason: 'Vocês já são amigos.' };
  }
  if (!acceptsFriendRequests(target)) {
    return { ok: false, reason: 'Esta pessoa desativou as solicitações de amizade.' };
  }
  return { ok: true, reason: '' };
}

// Nova lista de amigos sem o ID removido, preservando ordem e os demais IDs.
export function removeFriendId(friends, friendId) {
  if (!Array.isArray(friends)) return [];
  return friends.filter((id) => id !== friendId);
}
