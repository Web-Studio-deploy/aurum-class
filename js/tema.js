// Se carga antes de pintar la página para que no parpadee el tema.
(function () {
  var t = 'oscuro';
  try { t = localStorage.getItem('ac_tema') || (matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro'); } catch (e) {}
  document.documentElement.dataset.tema = t;
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = t === 'claro' ? '#f0f0f0' : '#000000';
})();
