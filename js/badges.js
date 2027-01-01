const BADGE_ID_PATTERN = /^[a-z0-9-]{1,32}$/;
const IMAGE_PATH_PATTERN = /^(?:\.\/assets\/[\w./-]+\.(?:png|webp|jpe?g|gif)|\/manus-storage\/public\/async-images\/[A-Za-z0-9_-]+\/image-\d+\.webp)$/i;

const BASE_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
export const DEFAULT_PROFILE_BASE_COLOR = '#8A63F5';

export function sanitizeBaseColor(value) {
  const color = typeof value === 'string' ? value.trim() : '';
  return BASE_COLOR_PATTERN.test(color) ? color.toUpperCase() : DEFAULT_PROFILE_BASE_COLOR;
}

export async function loadBadgeCatalog() {
  try {
    const response = await fetch(new URL('../assets/data/badges.json?v=20270101-7', import.meta.url), { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Catálogo de insígnias indisponível (${response.status})`);
    const data = await response.json();
    const badges = Array.isArray(data.badges) ? data.badges : [];
    return badges.map((badge) => {
      const id = typeof badge?.id === 'string' ? badge.id.trim() : '';
      const image = typeof badge?.image === 'string' ? badge.image.trim() : '';
      if (!BADGE_ID_PATTERN.test(id) || !IMAGE_PATH_PATTERN.test(image) || image.includes('..')) return null;
      return {
        id,
        name: String(badge.name || id).trim().slice(0, 50),
        description: String(badge.description || '').trim().slice(0, 140),
        image,
        baseColor: sanitizeBaseColor(badge.baseColor),
      };
    }).filter(Boolean);
  } catch (error) {
    console.warn('Não foi possível carregar o catálogo de insígnias.', error);
    return [];
  }
}

export function getProfileBaseColor(badgeIds, catalog) {
  const ids = new Set(Array.isArray(badgeIds) ? badgeIds.filter((id) => typeof id === 'string') : ['ouvinte']);
  let selectedColor = DEFAULT_PROFILE_BASE_COLOR;
  if (!Array.isArray(catalog)) return selectedColor;
  // A ordem do catálogo define a prioridade; badges posteriores prevalecem.
  for (const badge of catalog) {
    if (ids.has(badge?.id)) selectedColor = sanitizeBaseColor(badge.baseColor);
  }
  return selectedColor;
}

export function renderBadges(badgeIds, catalog) {
  const ids = Array.isArray(badgeIds) ? [...new Set(badgeIds)] : ['ouvinte'];
  const badges = ids
    .map((id) => catalog.find((badge) => badge.id === id))
    .filter(Boolean);
  if (!badges.length) return '<p class="badges-empty">Nenhuma insígnia disponível.</p>';
  return badges.map((badge) => `<span class="profile-badge" title="${escapeHtml(badge.description)}"><img src="${escapeHtml(badge.image)}" alt="" loading="lazy" /><span>${escapeHtml(badge.name)}</span></span>`).join('');
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}
