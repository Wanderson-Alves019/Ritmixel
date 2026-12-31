// Regras puras do sistema de amizades, sem Firebase/DOM, para poder testar.
// Campo ausente no perfil significa solicitações ativadas (padrão histórico).
export function acceptsFriendRequests(profile) {
  return profile?.acceptFriendRequests !== false;
}

const RITMIXEL_ID_PATTERN = /^RIT-[2-9A-HJ-NP-Z]{6}$/;
export const MAX_BLOCKED_USERS = 500;
export const MAX_FAVORITE_FRIENDS = 500;

// Lista de IDs Ritmixel limpa: só IDs válidos, sem repetição, com teto.
export function sanitizeRitmixelIdList(value, limit = MAX_BLOCKED_USERS) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const clean = [];
  for (const id of value) {
    if (typeof id !== 'string' || !RITMIXEL_ID_PATTERN.test(id) || seen.has(id)) continue;
    seen.add(id);
    clean.push(id);
    if (clean.length >= limit) break;
  }
  return clean;
}

export function hasBlockedUser(profile, ritmixelId) {
  return Array.isArray(profile?.blockedUsers) && profile.blockedUsers.includes(ritmixelId);
}

// Relação de bloqueio entre eu e outra pessoa, nos dois sentidos.
// 'blocked-by-target': a outra pessoa me bloqueou. 'blocked-target': eu bloqueei.
export function blockRelation({ ownProfile, target, myId } = {}) {
  const targetId = target?.ritmixelId || '';
  if (!targetId || !myId || targetId === myId) return null;
  if (hasBlockedUser(target, myId)) return 'blocked-by-target';
  if (hasBlockedUser(ownProfile, targetId)) return 'blocked-target';
  return null;
}

export const BLOCKED_BY_TARGET_MESSAGE = 'Este usuário bloqueou você. O perfil dele não está disponível para você.';
export const BLOCKED_TARGET_MESSAGE = 'Você bloqueou este usuário. Desbloqueie em Meu perfil para ver o perfil dele.';

// Quem foi bloqueado não vê o perfil de quem bloqueou (nem pesquisando por
// ID) e recebe a mensagem explícita de bloqueio, não um "não encontrado".
export function canViewProfile({ ownProfile, target, myId } = {}) {
  if (!target?.ritmixelId) return { ok: false, reason: 'Não encontramos um perfil com esse ID.', relation: null };
  const relation = blockRelation({ ownProfile, target, myId });
  if (relation === 'blocked-by-target') return { ok: false, reason: BLOCKED_BY_TARGET_MESSAGE, relation };
  if (relation === 'blocked-target') return { ok: false, reason: BLOCKED_TARGET_MESSAGE, relation };
  return { ok: true, reason: '', relation: null };
}

export function canSendFriendRequest({ target, myId, ownFriends = [], ownProfile = null } = {}) {
  if (!target?.ritmixelId) return { ok: false, reason: 'Não encontramos um perfil com esse ID.' };
  if (target.ritmixelId === myId) return { ok: false, reason: 'Você não pode enviar uma solicitação para si mesmo.' };
  const relation = blockRelation({ ownProfile, target, myId });
  if (relation === 'blocked-by-target') return { ok: false, reason: BLOCKED_BY_TARGET_MESSAGE };
  if (relation === 'blocked-target') return { ok: false, reason: BLOCKED_TARGET_MESSAGE };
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

// Amigos favoritos primeiro, preservando a ordem atual dentro de cada grupo.
export function sortFriendsFavoritesFirst(friends, favoriteFriendIds = []) {
  if (!Array.isArray(friends)) return [];
  const favorites = new Set(Array.isArray(favoriteFriendIds) ? favoriteFriendIds : []);
  const pinned = friends.filter((friend) => favorites.has(friend?.ritmixelId));
  const rest = friends.filter((friend) => !favorites.has(friend?.ritmixelId));
  return [...pinned, ...rest];
}

export function toggleFavoriteFriendId(favoriteFriendIds, friendId) {
  const clean = sanitizeRitmixelIdList(favoriteFriendIds, MAX_FAVORITE_FRIENDS);
  if (!RITMIXEL_ID_PATTERN.test(friendId || '')) return clean;
  return clean.includes(friendId)
    ? clean.filter((id) => id !== friendId)
    : sanitizeRitmixelIdList([...clean, friendId], MAX_FAVORITE_FRIENDS);
}

function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// Busca na lista de amigos por nome ou ID, sem diferenciar acento/caixa.
export function filterFriendsBySearch(friends, query) {
  if (!Array.isArray(friends)) return [];
  const needle = normalizeSearchText(query);
  if (!needle) return [...friends];
  return friends.filter((friend) => normalizeSearchText(friend?.displayName).includes(needle)
    || normalizeSearchText(friend?.ritmixelId).includes(needle));
}

// IDs de amigos em comum entre mim e outra pessoa, sem contar nenhum dos dois.
export function mutualFriendIds(ownFriends, otherFriends, myId, otherId) {
  const own = new Set(sanitizeRitmixelIdList(ownFriends, 5000));
  return sanitizeRitmixelIdList(otherFriends, 5000)
    .filter((id) => own.has(id) && id !== myId && id !== otherId);
}
