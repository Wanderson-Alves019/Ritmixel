// Navegação lateral das páginas Início e VIP.
// No celular funciona como gaveta (mesmo padrão do player); em telas
// grandes a barra lateral fica sempre visível e este script não interfere.
const toggle = document.querySelector('#page-menu-toggle');
const closeButton = document.querySelector('#page-menu-close');
const nav = document.querySelector('#page-sidebar-nav');
const backdrop = document.querySelector('#page-sidebar-backdrop');
const mobileQuery = window.matchMedia('(max-width: 700px)');

if (toggle && closeButton && nav && backdrop) {
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

  function setOpen(open, restoreFocus = false) {
    if (isOpen() === open) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
    nav.classList.toggle('is-open', open);
    backdrop.hidden = !open;
    document.body.classList.toggle('mobile-sidebar-open', open);
    if (open) closeButton.focus({ preventScroll: true });
    else if (restoreFocus) toggle.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', () => setOpen(!isOpen()));
  closeButton.addEventListener('click', () => setOpen(false, true));
  backdrop.addEventListener('click', () => setOpen(false, true));

  nav.addEventListener('click', (event) => {
    if (mobileQuery.matches && event.target.closest('a[href]')) setOpen(false);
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

  const onBreakpointChange = (event) => {
    if (!event.matches) setOpen(false);
  };
  if (typeof mobileQuery.addEventListener === 'function') {
    mobileQuery.addEventListener('change', onBreakpointChange);
  } else if (typeof mobileQuery.addListener === 'function') {
    mobileQuery.addListener(onBreakpointChange);
  }
}
