// Decisão pura de identidade do perfil: recuperar o ID existente sempre que
// ele puder ser confirmado e só gerar um candidato quando índice e legado
// estiverem comprovadamente ausentes/inválidos no servidor.

export const RITMIXEL_ID_PATTERN = /^RIT-[2-9A-HJ-NP-Z]{6}$/;

export function isRitmixelId(value) {
  return typeof value === 'string' && RITMIXEL_ID_PATTERN.test(value);
}

export function decideProfileIdentity({
  indexExists = false,
  indexId = '',
  legacyExists = false,
  legacyUidMatches = false,
  legacyId = '',
} = {}) {
  if (indexExists && isRitmixelId(indexId)) {
    return { action: 'use-index', ritmixelId: indexId };
  }
  if (legacyExists && legacyUidMatches && isRitmixelId(legacyId)) {
    return {
      action: indexExists ? 'repair-index-from-legacy' : 'adopt-legacy',
      ritmixelId: legacyId,
    };
  }
  return {
    action: indexExists ? 'repair-invalid-index-with-candidate' : 'create-candidate',
    ritmixelId: '',
  };
}

const NETWORK_ERROR_CODES = new Set([
  'unavailable',
  'deadline-exceeded',
  'network-request-failed',
  'resource-exhausted',
]);

export function isProfileNetworkError(error) {
  const code = String(error?.code || '').replace(/^firestore\//, '');
  return NETWORK_ERROR_CODES.has(code)
    || /network|offline|failed to fetch|connection/i.test(String(error?.message || ''));
}

export function profileIdentityError(error) {
  if (isProfileNetworkError(error)) {
    const friendly = new Error('Não foi possível confirmar sua conta. Verifique sua conexão e tente de novo — nenhum perfil novo foi criado.');
    friendly.code = 'profile-identity-unconfirmed';
    friendly.cause = error;
    return friendly;
  }
  return error;
}
