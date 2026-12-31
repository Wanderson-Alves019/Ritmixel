import { getCurrentUser, loadOrCreateProfile, signInWithGoogle, signOutGoogle, saveLegalAcceptance, watchAuth, DEFAULT_AVATAR } from './firebase.js';
import { applyBrandLogo, loadMusicArtCatalog } from './music-art.js';
import { requestRitmixelConsent, showAccountTransition, hideAccountTransition, TERMS_VERSION, PRIVACY_VERSION } from './account-ui.js';

const $ = (selector) => document.querySelector(selector);
const authButton = $('#home-auth-action');
const authLabel = $('#home-auth-label');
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
  authButton.classList.toggle('is-signed-in', loggedIn);
  authButton.setAttribute('aria-label', loggedIn ? `Sair da conta de ${profile?.displayName || user.displayName || 'usuário'}` : 'Entrar com Google');
  authLabel.textContent = loggedIn ? 'Sair' : 'Entrar com Google';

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

async function refreshHome(user) {
  if (!user) {
    renderHome(null);
    return;
  }
  renderHome(user);
  try {
    const profile = await loadOrCreateProfile(user);
    if (getCurrentUser()?.uid === user.uid) renderHome(user, profile);
  } catch (error) {
    console.warn('Não foi possível carregar o perfil para a página inicial.', error);
  }
}

authButton.addEventListener('click', () => {
  if (getCurrentUser()) {
    authButton.disabled = true;
    showAccountTransition('exit');
    void (async () => {
      try {
      await signOutGoogle();
      showMessage('Você saiu da sua conta Google.');
      } catch {
        showMessage('Não foi possível atualizar sua conta agora.', true);
      } finally {
        hideAccountTransition();
        authButton.disabled = false;
      }
    })();
    return;
  }

  requestRitmixelConsent(() => {
    authButton.disabled = true;
    showAccountTransition('enter');
    void (async () => {
      try {
      await signInWithGoogle();
        try { await saveLegalAcceptance(TERMS_VERSION, PRIVACY_VERSION); }
        catch (error) { console.warn('Não foi possível salvar o registro de aceite legal.', error); showMessage('Você entrou, mas não foi possível salvar o registro do aceite agora. Tente novamente.', true); }
      } catch (error) {
        showMessage(error.message || 'Não foi possível atualizar sua conta agora.', true);
      } finally {
        hideAccountTransition();
        authButton.disabled = false;
      }
    })();
  });
});

avatar.addEventListener('error', () => { avatar.src = DEFAULT_AVATAR; });
void startArtistRotation();
watchAuth((user) => { void refreshHome(user); });
