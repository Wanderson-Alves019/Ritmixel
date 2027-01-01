// Cor principal do site (VIP): aplica o tema no <html> e mantém o cache
// local que o js/theme-boot.js lê antes da primeira pintura. A escolha
// oficial mora no perfil (themeColor); o cache é só apoio deste aparelho,
// amarrado ao UID para não vazar o tema para outra conta ou visitante.
import { DEFAULT_THEME_COLOR, effectiveThemeColor, isVip, sanitizeThemeColor } from './vip-policy.js?v=20270101-1';

export const THEME_CACHE_KEY = 'ritmixel_theme_cache';

export function applyThemeColor(theme) {
  const value = sanitizeThemeColor(theme);
  if (value === DEFAULT_THEME_COLOR) {
    document.documentElement.removeAttribute('data-theme-color');
  } else {
    document.documentElement.setAttribute('data-theme-color', value);
  }
  return value;
}

export function clearThemeCache() {
  try { window.localStorage.removeItem(THEME_CACHE_KEY); } catch { /* sem cache, sem problema */ }
}

// Sincroniza a tela com o perfil em tempo real: VIP aplica a cor salva e
// renova o cache; sem VIP ou deslogado volta ao roxo na hora. A escolha
// guardada no perfil não é apagada ao perder o VIP — volta a valer se a
// badge voltar. Cache de outra conta é descartado.
export function syncThemeFromProfile(profile, user) {
  // Logado com perfil ainda carregando: mantém o que o boot aplicou do
  // cache, sem piscar o roxo antes de o perfil confirmar o tema.
  if (user && !profile) return sanitizeThemeColor(document.documentElement.getAttribute('data-theme-color'));
  const theme = effectiveThemeColor(profile);
  applyThemeColor(theme);
  if (user?.uid && isVip(profile)) {
    try {
      window.localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({
        uid: user.uid,
        ritmixelId: profile?.ritmixelId || '',
        theme,
      }));
    } catch { /* cache é opcional */ }
  } else {
    // Deslogado ou sem VIP: roxo na tela e cache fora, para o tema não
    // reaparecer para visitante nem para outra conta neste aparelho.
    clearThemeCache();
  }
  return theme;
}
