// Página VIP: mantém a cor do site sincronizada com o perfil em tempo real
// (ganhar VIP aplica a cor salva; perder VIP volta ao roxo na hora). O
// js/theme-boot.js já aplicou o cache antes da pintura; aqui só confirma.
import { getCurrentUser, loadOrCreateProfile, subscribeToOwnProfile, watchAuth } from './firebase.js?v=20270101-6';
import { syncThemeFromProfile } from './theme.js?v=20270101-6';

let unsubscribe = null;
let sequence = 0;

watchAuth(async (user) => {
  const current = ++sequence;
  unsubscribe?.();
  unsubscribe = null;
  if (!user) {
    syncThemeFromProfile(null, null);
    return;
  }
  try {
    const profile = await loadOrCreateProfile(user);
    if (current !== sequence || getCurrentUser()?.uid !== user.uid) return;
    syncThemeFromProfile(profile, user);
    unsubscribe = subscribeToOwnProfile(profile.ritmixelId, user, (nextProfile) => {
      if (current !== sequence || getCurrentUser()?.uid !== user.uid) return;
      syncThemeFromProfile(nextProfile, user);
    }, () => {});
  } catch (error) {
    console.warn('Não foi possível confirmar a cor do site nesta página.', error);
  }
});
