// Aba lateral fechável das páginas Início e VIP, em qualquer largura:
// abre pelo botão de menu e fecha por ×, backdrop, Escape ou link.
const toggle = document.querySelector('#page-menu-toggle');
const closeButton = document.querySelector('#page-menu-close');
const nav = document.querySelector('#page-sidebar-nav');
const backdrop = document.querySelector('#page-sidebar-backdrop');

if (toggle && closeButton && nav && backdrop) {
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

  function setOpen(open, restoreFocus = false) {
    if (isOpen() === open) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
    nav.classList.toggle('is-open', open);
    nav.setAttribute('aria-hidden', String(!open));
    nav.toggleAttribute('inert', !open);
    backdrop.hidden = !open;
    document.body.classList.toggle('mobile-sidebar-open', open);
    if (open) closeButton.focus({ preventScroll: true });
    else if (restoreFocus) toggle.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', () => setOpen(!isOpen()));
  closeButton.addEventListener('click', () => setOpen(false, true));
  backdrop.addEventListener('click', () => setOpen(false, true));

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a[href]')) setOpen(false);
  });

  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || !isOpen()) return;
    const focusable = [...nav.querySelectorAll('button:not([disabled]), a[href]')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) setOpen(false, true);
  });
}
