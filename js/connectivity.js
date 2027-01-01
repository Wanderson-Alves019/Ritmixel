const OFFLINE_MESSAGE = 'Você está offline. O Ritmixel continua aberto, mas recursos que dependem da internet podem não funcionar.';
const ONLINE_MESSAGE = 'Conexão restabelecida. Os recursos online já podem ser usados novamente.';

function createConnectionBanner() {
  const banner = document.createElement('div');
  banner.className = 'connection-banner';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.setAttribute('aria-atomic', 'true');

  const icon = document.createElement('span');
  icon.className = 'connection-banner-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '!';

  const message = document.createElement('span');
  message.className = 'connection-banner-message';
  banner.append(icon, message);
  document.body.append(banner);
  return { banner, message };
}

const { banner, message } = createConnectionBanner();
let onlineNoticeTimeout;

function showOfflineNotice() {
  window.clearTimeout(onlineNoticeTimeout);
  banner.classList.remove('is-online');
  message.textContent = OFFLINE_MESSAGE;
  banner.hidden = false;
}

function showOnlineNotice() {
  window.clearTimeout(onlineNoticeTimeout);
  banner.classList.add('is-online');
  message.textContent = ONLINE_MESSAGE;
  banner.hidden = false;
  onlineNoticeTimeout = window.setTimeout(() => {
    banner.hidden = true;
  }, 4500);
}

window.addEventListener('offline', showOfflineNotice);
window.addEventListener('online', showOnlineNotice);
if (!navigator.onLine) showOfflineNotice();

let offlineFallbackRegistered = false;

function registerOfflineFallback() {
  if (offlineFallbackRegistered || !('serviceWorker' in navigator)) return;
  offlineFallbackRegistered = true;
  // O service worker fica na raiz do site (ao lado das páginas) para ter
  // escopo sobre todas elas. O caminho é resolvido a partir deste módulo
  // (js/connectivity.js), não da página atual, então funciona em qualquer
  // página que carregue este script.
  const serviceWorkerUrl = new URL('../service-worker.js?v=20270101-3', import.meta.url);
  navigator.serviceWorker.register(serviceWorkerUrl).catch(() => {
    // A falha de registro não bloqueia o uso online; o aviso de conexão continua funcional.
    offlineFallbackRegistered = false;
  });
}

if (document.readyState === 'complete') registerOfflineFallback();
else window.addEventListener('load', registerOfflineFallback, { once: true });
window.addEventListener('online', registerOfflineFallback);
