import { getCurrentUser, loadOrCreateProfile, subscribeToOwnProfile, watchAuth, DEFAULT_AVATAR } from './firebase.js?v=20270101-6';
import { syncThemeFromProfile } from './theme.js?v=20270101-6';
import { applyBrandLogo, loadMusicArtCatalog } from './music-art.js?v=20270101-6';

const $ = (selector) => document.querySelector(selector);
const eyebrow = $('#home-eyebrow');
const title = $('#home-title');
const description = $('#home-description');
const ctaLabel = $('#home-cta-label');
const welcome = $('#home-welcome');
const welcomeLabel = $('#home-welcome-label');
const avatar = $('#home-avatar');
const profileId = $('#home-profile-id');
const toast = $('#home-toast');
const frequencyCard = $('#home-frequency-card');
const frequencyArt = $('#home-frequency-art');
const frequencyName = $('#home-frequency-name');
const artIndex = $('#home-art-index');
let toastTimer;
let artistArts = [];
let artistIndex = 0;

function handleFrequencyArtError() {
  const fallback = frequencyArt.dataset.fallbackSrc || './assets/padrao-poster.webp';
  if (!frequencyArt.src.endsWith(fallback.replace('./', '/'))) {
    frequencyArt.src = fallback;
    return;
  }
  frequencyArt.classList.add('is-artwork-unavailable');
}
frequencyArt?.addEventListener('error', handleFrequencyArtError);
if (frequencyArt?.complete && frequencyArt.naturalWidth === 0) handleFrequencyArtError();

function showMessage(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle('is-error', isError);
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3600);
}

function renderHome(user, profile = null) {
  const loggedIn = Boolean(user);
  welcome.hidden = !loggedIn;
  // Sem botão de conta no topo: entrar/sair fica no Perfil do player.

  if (!loggedIn) {
    eyebrow.textContent = 'SUA PRÓXIMA DESCOBERTA COMEÇA AQUI';
    title.innerHTML = 'Tem música<br />que <span>muda tudo.</span>';
    description.textContent = 'Monte sua fila com links públicos do YouTube, escolha o próximo clima e deixe a música seguir com você.';
    ctaLabel.textContent = 'Abrir o Ritmixel';
    welcomeLabel.textContent = 'UM LUGAR PARA SEU PRÓXIMO RITMO';
    profileId.textContent = 'UM LINK, UM NOVO CLIMA';
    avatar.src = DEFAULT_AVATAR;
    return;
  }

  const name = profile?.displayName || user.displayName || 'de volta';
  eyebrow.textContent = 'SUA SALA MUSICAL ESTÁ PRONTA';
  title.innerHTML = 'Que bom ter você<br /><span>de volta.</span>';
  description.textContent = 'Sua próxima sequência está a um link de distância. Abra o player para continuar ouvindo ou organizar sua fila.';
  ctaLabel.textContent = 'Continuar ouvindo';
  welcomeLabel.textContent = `BEM-VINDO DE VOLTA, ${name}`;
  profileId.textContent = profile?.ritmixelId ? `SEU ID RITMIXEL · ${profile.ritmixelId}` : 'SEU ESPAÇO NO RITMIXEL';
  avatar.src = profile?.photoURL || DEFAULT_AVATAR;
  avatar.alt = `Avatar de ${name}`;
}

function showArtistArt(index) {
  if (!artistArts.length || !frequencyCard || !frequencyArt) return;
  artistIndex = ((index % artistArts.length) + artistArts.length) % artistArts.length;
  const artist = artistArts[artistIndex];
  frequencyCard.classList.add('is-transitioning');
  window.setTimeout(() => {
    frequencyArt.classList.remove('is-artwork-unavailable');
    frequencyArt.src = artist.image;
    frequencyArt.alt = artist.alt || `Arte de ${artist.name}`;
    frequencyName.textContent = artist.name;
    artIndex.textContent = `ARTISTA · ${String(artistIndex + 1).padStart(2, '0')} / ${String(artistArts.length).padStart(2, '0')}`;
    frequencyCard.classList.remove('is-transitioning');
  }, 260);
}

async function startArtistRotation() {
  const catalog = await loadMusicArtCatalog();
  applyBrandLogo(catalog);
  artistArts = (catalog.artists || []).filter((artist) => artist.image && artist.name);
  if (!artistArts.length) {
    frequencyCard.hidden = true;
    return;
  }
  frequencyCard.hidden = false;
  showArtistArt(0);
  if (artistArts.length > 1) window.setInterval(() => showArtistArt(artistIndex + 1), 6500);
}

let homeProfileUnsubscribe = null;

async function refreshHome(user) {
  homeProfileUnsubscribe?.();
  homeProfileUnsubscribe = null;
  if (!user) {
    syncThemeFromProfile(null, null);
    renderHome(null);
    return;
  }
  renderHome(user);
  try {
    const profile = await loadOrCreateProfile(user);
    if (getCurrentUser()?.uid !== user.uid) return;
    syncThemeFromProfile(profile, user);
    renderHome(user, profile);
    // Cor do site segue o perfil em tempo real também no início.
    homeProfileUnsubscribe = subscribeToOwnProfile(profile.ritmixelId, user, (nextProfile) => {
      if (getCurrentUser()?.uid !== user.uid) return;
      syncThemeFromProfile(nextProfile, user);
      if (nextProfile) renderHome(user, nextProfile);
    }, () => {});
  } catch (error) {
    console.warn('Não foi possível carregar o perfil para a página inicial.', error);
  }
}


avatar.addEventListener('error', () => { avatar.src = DEFAULT_AVATAR; });
void startArtistRotation();
watchAuth((user) => { void refreshHome(user); });
