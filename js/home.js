import { getCurrentUser, loadOrCreateProfile, signInWithGoogle, signOutGoogle, watchAuth, DEFAULT_AVATAR } from './firebase.js';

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
let toastTimer;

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

authButton.addEventListener('click', async () => {
  authButton.disabled = true;
  try {
    if (getCurrentUser()) {
      await signOutGoogle();
      showMessage('Você saiu da sua conta Google.');
    } else {
      await signInWithGoogle();
    }
  } catch (error) {
    showMessage(error.message || 'Não foi possível atualizar sua conta agora.', true);
  } finally {
    authButton.disabled = false;
  }
});

avatar.addEventListener('error', () => { avatar.src = DEFAULT_AVATAR; });
watchAuth((user) => { void refreshHome(user); });
