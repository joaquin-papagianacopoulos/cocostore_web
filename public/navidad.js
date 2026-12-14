// Banner de Navidad: cuenta regresiva (hora de Buenos Aires, UTC-3) y perfumes que giran.
(function () {
  const reloj = document.getElementById('nv-reloj');
  const giro = document.getElementById('nv-giro');
  if (!reloj || !giro) return;
  const $ = (id) => document.getElementById(id);
  const dos = (n) => String(n).padStart(2, '0');

  // ---- Cuenta regresiva hasta el 25/12 00:00 (Argentina) ----
  function objetivo(ahora) {
    let y = new Date(ahora).getUTCFullYear();
    let t = Date.UTC(y, 11, 25, 3, 0, 0);          // 00:00 en Argentina = 03:00 UTC
    if (ahora > t + 86400000) t = Date.UTC(y + 1, 11, 25, 3, 0, 0); // pasó Navidad: apunta a la próxima
    return t;
  }
  function tic() {
    const ahora = Date.now(), t = objetivo(ahora), resta = t - ahora;
    if (resta <= 0) {
      reloj.classList.add('listo');
      $('nv-reloj-t').textContent = '¡Feliz Navidad! 🎄';
      return;
    }
    reloj.classList.remove('listo');
    $('nv-reloj-t').textContent = 'Faltan para Navidad';
    const s = Math.floor(resta / 1000);
    $('nv-d').textContent = dos(Math.floor(s / 86400));
    $('nv-h').textContent = dos(Math.floor((s % 86400) / 3600));
    $('nv-m').textContent = dos(Math.floor((s % 3600) / 60));
    $('nv-s').textContent = dos(s % 60);
  }
  tic();
  setInterval(tic, 1000);

  // ---- Nieve ----
  const nieve = document.querySelector('.nv-nieve');
  if (nieve && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let i = 0; i < 38; i++) {
      const c = document.createElement('i');
      const t = 2 + Math.random() * 5;
      c.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;--t:${t.toFixed(1)}px;--o:${(0.3 + Math.random() * 0.6).toFixed(2)};--d:${(7 + Math.random() * 9).toFixed(1)}s;--r:-${(Math.random() * 14).toFixed(1)}s;--x:${(Math.random() * 120 - 60).toFixed(0)}px`;
      nieve.append(c);
    }
  }

  // ---- Perfumes en rueda ----
  const imgs = [...giro.querySelectorAll('img')];
  const n = imgs.length;
  const peso = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
  const ficha = $('nv-ficha');
  let actual = 0, productos = [], timer = null;

  function datos(img) {
    const p = productos.find((x) => x.nombre === img.dataset.nombre);
    return p || null;
  }
  function pintarFicha() {
    const img = imgs[actual], p = datos(img);
    $('nv-marca').textContent = img.dataset.marca;
    $('nv-nombre').textContent = img.dataset.corto;
    $('nv-precio').textContent = p && p.precio > 0 ? peso.format(p.precio) : '';
    // con el producto cargado, la ficha lleva a su página; si no, al catálogo de perfumes
    if (p && p.slug) { ficha.href = '/p/' + p.slug; ficha.removeAttribute('data-filtro'); }
    else { ficha.href = '#productos'; ficha.setAttribute('data-filtro', 'Perfumes'); }
    ficha.classList.remove('cambia'); void ficha.offsetWidth; ficha.classList.add('cambia');
  }
  function poner() {
    imgs.forEach((img, i) => {
      let d = (i - actual + n) % n;
      if (d > n / 2) d -= n;
      img.dataset.pos = Math.abs(d) <= 2 ? d : 'x';
    });
    pintarFicha();
  }
  function ir(k) { actual = (k + n) % n; poner(); }
  function auto() {
    clearInterval(timer);
    timer = setInterval(() => {
      const hero = document.getElementById('banner');
      if (document.hidden || (hero && hero.classList.contains('pausa'))) return;
      ir(actual + 1);
    }, 2600);
  }
  // tocar un perfume lateral lo trae al centro
  imgs.forEach((img, i) => { img.style.pointerEvents = 'auto'; img.addEventListener('click', () => { if (i !== actual) { ir(i); auto(); } }); });

  poner(); auto();
  // precios reales de la tienda
  fetch('/api/products').then((r) => r.json()).then((p) => { productos = p; pintarFicha(); }).catch(() => {});
})();
