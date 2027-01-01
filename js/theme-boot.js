// Aplica a cor do site (VIP) antes da primeira pintura, para não piscar o
// roxo padrão. Script clássico no <head> das páginas com tema (player,
// início, VIP e legais) — nunca na rádio, que mantém a cor padrão dela.
// O cache é amarrado ao UID da conta: visitante ou outra conta logada no
// mesmo aparelho não herda o tema de quem escolheu.
(function applyCachedThemeColor() {
  var THEME_IDS = ['azul', 'verde', 'laranja', 'vermelho', 'rosa', 'ciano', 'dourado'];
  try {
    var cache = JSON.parse(window.localStorage.getItem('ritmixel_theme_cache') || 'null');
    if (!cache || THEME_IDS.indexOf(cache.theme) === -1 || !cache.uid) return;
    var authUid = '';
    for (var i = 0; i < window.localStorage.length; i += 1) {
      var key = window.localStorage.key(i) || '';
      if (key.indexOf('firebase:authUser:') !== 0) continue;
      var authUser = JSON.parse(window.localStorage.getItem(key) || 'null');
      if (authUser && authUser.uid) { authUid = authUser.uid; break; }
    }
    if (authUid && authUid === cache.uid) {
      document.documentElement.setAttribute('data-theme-color', cache.theme);
    }
  } catch (error) {
    // Sem cache legível, o site abre no roxo padrão e o perfil corrige depois.
  }
})();
