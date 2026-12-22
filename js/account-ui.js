export const TERMS_VERSION = '2026-12-11';
export const PRIVACY_VERSION = '2026-12-21-v2';

const CONSENT_KEY = 'ritmixel.legal-consent.v1';
let consentDialog;
let transitionLayer;
let transitionTimer;
let transitionStartedAt = 0;

function hasAcceptedCurrentDocuments() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
    return saved?.terms === TERMS_VERSION && saved?.privacy === PRIVACY_VERSION;
  } catch {
    return false;
  }
}

function buildConsentDialog() {
  if (consentDialog) return consentDialog;
  consentDialog = document.createElement('dialog');
  consentDialog.className = 'ritmixel-consent-dialog';
  consentDialog.setAttribute('aria-labelledby', 'ritmixel-consent-title');
  consentDialog.innerHTML = `
    <form class="ritmixel-consent-content" id="ritmixel-consent-form">
      <span class="section-kicker">ANTES DE ENTRAR</span>
      <h2 id="ritmixel-consent-title">Um combinado rápido</h2>
      <p>Para criar ou acessar sua conta Ritmixel, leia os documentos e confirme seu aceite. O player usa o YouTube incorporado e os respectivos Termos do YouTube também se aplicam a esse uso.</p>
      <div class="ritmixel-consent-links">
        <a href="./termos.html" target="_blank" rel="noopener">Ler os Termos do Ritmixel <span aria-hidden="true">↗</span></a>
        <a href="./privacidade.html" target="_blank" rel="noopener">Ler a Política de Privacidade <span aria-hidden="true">↗</span></a>
      </div>
      <label class="ritmixel-consent-check"><input id="ritmixel-consent-checkbox" type="checkbox" required /><span>Li e aceito os <a href="./termos.html" target="_blank" rel="noopener">Termos do Ritmixel</a> e a <a href="./privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>.</span></label>
      <p class="ritmixel-consent-error" id="ritmixel-consent-error" role="alert" hidden>Marque a caixa para continuar.</p>
      <div class="ritmixel-consent-actions"><button class="ritmixel-consent-cancel" type="button" id="ritmixel-consent-cancel">Agora não</button><button class="ritmixel-consent-accept" type="submit" id="ritmixel-consent-accept" disabled>Aceitar e continuar</button></div>
      <p class="ritmixel-consent-version">Termos ${TERMS_VERSION} · Privacidade ${PRIVACY_VERSION}</p>
    </form>`;
  document.body.append(consentDialog);
  const checkbox = consentDialog.querySelector('#ritmixel-consent-checkbox');
  const acceptButton = consentDialog.querySelector('#ritmixel-consent-accept');
  const form = consentDialog.querySelector('#ritmixel-consent-form');
  const error = consentDialog.querySelector('#ritmixel-consent-error');
  let onAccept = null;
  let onCancel = null;
  checkbox.addEventListener('change', () => {
    acceptButton.disabled = !checkbox.checked;
    error.hidden = checkbox.checked;
  });
  consentDialog.querySelector('#ritmixel-consent-cancel').addEventListener('click', () => consentDialog.close('cancel'));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!checkbox.checked) {
      error.hidden = false;
      checkbox.focus();
      return;
    }
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ terms: TERMS_VERSION, privacy: PRIVACY_VERSION })); } catch { /* aceite permanece válido nesta sessão */ }
    const callback = onAccept;
    onAccept = null;
    onCancel = null;
    consentDialog.close('accepted');
    // Executa a ação de autenticação no próprio gesto do botão Aceitar, importante para pop-ups OAuth.
    callback?.();
  });
  consentDialog.addEventListener('close', () => {
    const callback = onCancel;
    onAccept = null;
    onCancel = null;
    checkbox.checked = false;
    acceptButton.disabled = true;
    error.hidden = true;
    callback?.();
  });
  consentDialog._setCallbacks = (accept, cancel) => { onAccept = accept; onCancel = cancel; };
  return consentDialog;
}

export function requestRitmixelConsent(onAccept) {
  if (hasAcceptedCurrentDocuments()) {
    onAccept?.();
    return;
  }
  const dialog = buildConsentDialog();
  dialog._setCallbacks(onAccept, null);
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  dialog.querySelector('#ritmixel-consent-checkbox').focus();
}

export function showAccountTransition(action) {
  if (!transitionLayer) {
    transitionLayer = document.createElement('div');
    transitionLayer.className = 'account-transition';
    transitionLayer.hidden = true;
    transitionLayer.setAttribute('role', 'status');
    transitionLayer.setAttribute('aria-live', 'assertive');
    transitionLayer.setAttribute('aria-atomic', 'true');
    transitionLayer.innerHTML = '<div class="account-transition-card"><span class="account-transition-record" aria-hidden="true"><i></i></span><strong class="account-transition-title"></strong><span class="account-transition-detail">Ritmixel · sua sala musical</span></div>';
    document.body.append(transitionLayer);
  }
  window.clearTimeout(transitionTimer);
  transitionStartedAt = Date.now();
  const entering = action === 'enter';
  transitionLayer.querySelector('.account-transition-title').textContent = entering ? 'Preparando sua sala musical…' : 'Até a próxima, sua música fica por aqui.';
  transitionLayer.dataset.action = action;
  transitionLayer.hidden = false;
  requestAnimationFrame(() => transitionLayer.classList.add('is-visible'));
}

export function hideAccountTransition() {
  if (!transitionLayer) return;
  const wait = Math.max(0, 900 - (Date.now() - transitionStartedAt));
  transitionTimer = window.setTimeout(() => {
    transitionLayer.classList.remove('is-visible');
    transitionTimer = window.setTimeout(() => { transitionLayer.hidden = true; }, 220);
  }, wait);
}
