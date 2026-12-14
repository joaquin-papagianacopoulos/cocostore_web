// SEO de Coco Store: páginas con el HTML ya armado en el servidor (Google no tiene que ejecutar JS),
// datos estructurados, sitemap (con imágenes) y robots. Sin dependencias.
const WA_SVG = "<svg viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm5.2 14.1c-.2.6-1.300 1.200-1.800 1.200-.5.100-1 .2-3.300-.7-2.800-1.100-4.600-4-4.800-4.200-.1-.2-1.100-1.500-1.100-2.800s.7-2 1-2.300c.2-.3.500-.3.700-.3h.5c.2 0 .4 0 .6.500l.9 2.100c.1.200.1.400 0 .600l-.4.600c-.2.200-.3.400-.1.700.2.300.8 1.300 1.700 2.100 1.200 1 2.100 1.300 2.400 1.500.3.100.5.100.7-.1l1-1.200c.2-.3.400-.2.700-.1l2 1c.3.100.5.200.5.300.1.200.1.800-.1 1.400Z\"/></svg>";
const NOMBRE = 'Coco Store BA';
const peso = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const FECHA_GUIAS = '2026-12-14';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// JSON dentro de <script>: evita que un "</script>" en un nombre cierre el bloque
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const corta = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
// Quita emojis y espacios de más de un nombre
const conMarca = (t) => (t.length + NOMBRE.length + 3 <= 72 ? `${t} | ${NOMBRE}` : t);
const limpio = (s) => String(s).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').trim();
// "DINNER LADY 50K - GRAPE ICE" -> "Dinner Lady 50K - Grape Ice" (solo si el nombre viene todo en mayúsculas)
function bonito(nombre) {
  const n = limpio(nombre).replace(/\s*\|\s*/g, ' + ');
  const letras = n.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
  if (!letras || letras.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length / letras.length < 0.8) return n;
  return n.toLowerCase().replace(/(^|[\s|(-])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase())
    .replace(/\b(\d+)k\b/gi, '$1K').replace(/\b(edp|edt|ml)\b/gi, (m) => m.toUpperCase()).replace(/\bV400\b/gi, 'V400');
}

function slugify(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'producto';
}

// Agrega p.slug a cada producto. El slug limpio se lo queda el más antiguo, así las URLs no cambian al cargar productos nuevos.
function conSlugs(lista) {
  const usados = new Set(), por = new Map();
  [...lista].sort((a, b) => (a.creado || 0) - (b.creado || 0)).forEach((p) => {
    let s = slugify(p.nombre);
    if (usados.has(s)) s = `${s}-${String(p.id).slice(0, 4)}`;
    usados.add(s); por.set(p.id, s);
  });
  return lista.map((p) => ({ ...p, slug: por.get(p.id) }));
}

const abs = (base, ruta) => (ruta ? (/^https?:/.test(ruta) ? ruta : base + ruta) : base + '/img/mascota.png');

// ---------- Marcas ----------
const MARCAS = [
  [/elf\s?bar/i, 'Elf Bar'], [/ignite/i, 'Ignite'], [/dinner\s?lady/i, 'Dinner Lady'], [/black\s?sheep/i, 'The Black Sheep'],
  [/lattafa|bade.?e al oud|yara|qaed al fursan|jasoor|noble blush/i, 'Lattafa'], [/hawas|rasasi/i, 'Rasasi'],
  [/one million|1 million/i, 'Paco Rabanne'], [/la vie est belle/i, 'Lancôme'], [/jean paul gaultier|scandal/i, 'Jean Paul Gaultier'],
  [/armani|stronger with you/i, 'Giorgio Armani'],
];
const marcaDe = (n) => (MARCAS.find(([r]) => r.test(n)) || [, NOMBRE])[1];

// Texto alternativo de las fotos: describe qué es el producto (lo que Google Imágenes lee)
const altDe = (p) => {
  const n = bonito(p.nombre);
  if (p.categoria === 'Descartables') return `Vape descartable ${n} – Coco Store BA`;
  if (p.categoria === 'Perfumes') return `Perfume ${n} original – Coco Store BA`;
  return `${n} – Coco Store BA`;
};

function ofertaLd(p, base) {
  if (!(p.precio > 0)) return undefined;
  const vence = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  return { '@type': 'Offer', url: `${base}/p/${p.slug}`, priceCurrency: 'ARS', price: String(Math.round(p.precio)), priceValidUntil: vence,
    availability: p.agotado ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
    seller: { '@type': 'Organization', name: NOMBRE },
    shippingDetails: { '@type': 'OfferShippingDetails', shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'AR' },
      deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
        transitTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 5, unitCode: 'DAY' } } } };
}

function waLink(whatsapp, msg) {
  return whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}` : 'https://ig.me/m/cocostoreba';
}

function tarjetaHtml(p, whatsapp) {
  const img = p.imagen ? `<img src="${esc(p.imagen)}" alt="${esc(altDe(p))}" width="400" height="400" loading="lazy" decoding="async">` : '<img class="vacia" src="/img/mascota.svg" alt="" width="200" height="200" loading="lazy">';
  const msg = `Hola ${NOMBRE}! Quiero pedir: ${bonito(p.nombre)}${p.precio > 0 ? ' (' + peso.format(p.precio) + ')' : ''}. ¿Me lo pueden mandar hoy? Mi zona es: `;
  const pedir = p.agotado ? '' : `<a class="btn" href="${esc(waLink(whatsapp, msg))}" target="_blank" rel="noopener">${WA_SVG}<span>Pedir</span></a>`;
  return `<article class="prod${p.agotado ? ' agotado' : ''}"><a class="foto" href="/p/${esc(p.slug)}" tabindex="-1" aria-hidden="true">${img}${p.agotado ? '<span class="cinta">Agotado</span>' : ''}</a>` +
    `<div class="info"><span class="cat-nombre">${esc(p.categoria)}</span><h3><a href="/p/${esc(p.slug)}">${esc(bonito(p.nombre))}</a></h3>` +
    `<div class="precio">${p.precio > 0 ? peso.format(p.precio) : 'Consultar precio'}</div>${pedir}</div></article>`;
}

// ---------- Datos propios de cada producto (texto único para Google y para quien compra) ----------
const PERFUMES = [
  { re: /yara/i, tipo: 'árabe', para: 'mujer', perfil: 'dulce, cremosa y frutal', notas: 'orquídea, frutas tropicales, vainilla y almizcle' },
  { re: /la vie est belle/i, tipo: 'de diseñador', para: 'mujer', perfil: 'floral y gourmand', notas: 'iris, pachulí, vainilla y praliné' },
  { re: /scandal/i, tipo: 'de diseñador', para: 'hombre', perfil: 'dulce y especiada', notas: 'mandarina, miel, cacao y tonka' },
  { re: /stronger with you/i, tipo: 'de diseñador', para: 'hombre', perfil: 'cálida, especiada y dulce', notas: 'pimienta rosa, canela, vainilla y castaña' },
  { re: /hawas ice/i, tipo: 'árabe', para: 'hombre', perfil: 'fresca y acuática, ideal para el calor', notas: '' },
  { re: /hawas/i, tipo: 'árabe', para: 'hombre', perfil: 'fresca y acuática', notas: 'manzana, canela y ámbar' },
  { re: /one million/i, tipo: 'de diseñador', para: 'hombre', perfil: 'intensa y cálida', notas: '' },
  { re: /qaed al fursan/i, tipo: 'árabe', para: 'hombre', perfil: 'oriental, de gran presencia', notas: '' },
  { re: /bade.?e al oud/i, tipo: 'árabe', para: 'unisex', perfil: 'oriental, con el oud como protagonista', notas: '' },
  { re: /jasoor/i, tipo: 'árabe', para: '', perfil: 'oriental e intensa', notas: '' },
  { re: /noble blush/i, tipo: 'árabe', para: '', perfil: 'suave y dulce', notas: '' },
];
const infoPerfume = (n) => PERFUMES.find((x) => x.re.test(n)) || { tipo: /lattafa|rasasi|hawas|oud|yara|qaed/i.test(n) ? 'árabe' : 'de diseñador', para: '', perfil: '', notas: '' };

function vapeInfo(n) {
  const k = (/(\d+)\s?k\b/i.exec(n) || [])[1];
  const resto = (/(?:\d+\s?k|\bmix)\s*[-–]?\s*(.+)$/i.exec(n) || [])[1] || '';
  const sabores = resto.split('|').map((s) => bonito(s).trim()).filter(Boolean);
  return { pitadas: k ? `${k}.000` : '', sabores };
}

// Devuelve { parrafos: [...], datos: [[etiqueta, valor], ...] } para la ficha de cada producto
function detalle(p) {
  const n = bonito(p.nombre), marca = marcaDe(p.nombre);
  const envio = 'Envío en el día en moto por CABA y GBA pidiendo antes de las 18 h, y por correo con seguimiento al resto del país. Pagás en efectivo o transferencia.';
  const stock = p.agotado ? 'Sin stock por el momento' : 'Disponible';
  if (p.categoria === 'Descartables') {
    const v = vapeInfo(limpio(p.nombre));
    const dual = v.sabores.length > 1;
    const sab = dual ? `con dos sabores en un mismo equipo: ${v.sabores[0]} y ${v.sabores[1]}` : v.sabores.length ? `de sabor ${v.sabores[0]}` : '';
    const par = [`${n} es un vape descartable ${marca}${v.pitadas ? ` de hasta ${v.pitadas} pitadas (dato del fabricante)` : ''}${sab ? ', ' + sab : ''}. Viene sellado, es 100% original y está listo para usar: no hay que cargar líquido ni armar nada.`];
    if (/ice king/i.test(p.nombre)) par.push('La línea Ice King se destaca por su pantalla que muestra batería y nivel de líquido y por su carga por USB-C.');
    par.push(envio);
    const datos = [['Marca', marca], ['Tipo', 'Vape descartable']];
    if (v.pitadas) datos.push(['Duración', `Hasta ${v.pitadas} pitadas`]);
    if (v.sabores.length) datos.push([dual ? 'Sabores' : 'Sabor', v.sabores.join(' + ')]);
    datos.push(['Estado', 'Nuevo y sellado'], ['Stock', stock]);
    return { parrafos: par, datos };
  }
  if (p.categoria === 'Perfumes') {
    const f = infoPerfume(limpio(p.nombre));
    const ml = (/(\d+)\s?ml/i.exec(p.nombre) || [])[1];
    const par = [`${n} es un perfume ${f.tipo} de ${marca}${f.para ? ' ' + (f.para === 'unisex' ? 'unisex' : 'para ' + f.para) : ''}.${f.perfil ? ` Es una fragancia ${f.perfil}.` : ''}` +
      `${f.notas ? ` Entre sus notas se destacan ${f.notas}.` : ''} Es original y viene sellado en su caja${/mini decant/i.test(p.nombre) ? ', e incluye un mini decant para llevar siempre con vos' : ''}.`,
      'Si querés regalarlo, te lo preparamos y te lo llevamos en el día. Escribinos por WhatsApp y te asesoramos sin compromiso.', envio];
    const datos = [['Marca', marca], ['Tipo', `Perfume ${f.tipo}`]];
    if (f.para) datos.push(['Para', f.para === 'unisex' ? 'Unisex' : f.para === 'hombre' ? 'Hombre' : 'Mujer']);
    if (ml) datos.push(['Presentación', `${ml} ml`]);
    datos.push(['Estado', 'Nuevo y sellado'], ['Stock', stock]);
    return { parrafos: par, datos };
  }
  return { parrafos: [`${n} en ${NOMBRE}. Producto original. ${envio}`], datos: [['Marca', marca], ['Stock', stock]] };
}

// ---------- Home ----------
function home(html, { base, productos, whatsapp }) {
  const titulo = `Vapes y perfumes en Buenos Aires con envío en el día | ${NOMBRE}`;
  const desc = 'Vapes descartables (Elfbar, Ignite, Dinner Lady) y perfumes importados originales. Ideas de perfumes para regalar en Navidad. Envío en el día en CABA y GBA.';
  const og = base + '/img/logo.png';
  const faq = [
    ['¿Hacen envío en el día en Buenos Aires?', 'Sí. En CABA y GBA enviamos en moto el mismo día si pedís antes de las 18 h. Al resto del país despachamos por correo con número de seguimiento.'],
    ['¿Los productos son originales?', 'Sí, todos los vapes y perfumes son originales y llegan sellados.'],
    ['¿Cómo se paga?', 'En efectivo o por transferencia. Armás el pedido por WhatsApp y confirmamos stock, zona y forma de pago.'],
    ['¿Tienen perfumes para regalar en Navidad?', 'Sí. Tenemos perfumes árabes y de diseñador para todos los presupuestos, y te los llevamos en el día en CABA y GBA.'],
  ];
  const head = `<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${base}/">
<meta name="theme-color" content="#e4252b">
<meta property="og:type" content="website"><meta property="og:locale" content="es_AR"><meta property="og:site_name" content="${NOMBRE}"><meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${base}/"><meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(titulo)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(og)}">
${jsonLd({ '@context': 'https://schema.org', '@type': 'Store', '@id': base + '/#tienda', name: NOMBRE, url: base + '/', image: base + '/img/logo.png', logo: base + '/img/icono-512.png',
    description: desc, areaServed: ['Ciudad Autónoma de Buenos Aires', 'Gran Buenos Aires', 'Argentina'], currenciesAccepted: 'ARS', paymentAccepted: 'Efectivo, Transferencia bancaria',
    ...(whatsapp ? { telephone: '+' + whatsapp } : {}), sameAs: ['https://www.instagram.com/cocostoreba/'] })}
${jsonLd({ '@context': 'https://schema.org', '@type': 'WebSite', name: NOMBRE, url: base + '/', inLanguage: 'es-AR' })}
${jsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}
${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: productos.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${base}/p/${p.slug}`, name: bonito(p.nombre) })) })}`;
  return html
    .replace(/<title>[^<]*<\/title>\s*<meta name="description"[^>]*>/, head)
    .replace('<p class="seo-links" id="seo-links"></p>', `<p class="seo-links chips" id="seo-links">${COLECCIONES.filter((c) => productos.some(c.filtro)).map((c) => `<a class="chip" href="/${c.slug}">${esc(c.nombre)}</a>`).join('')}<a class="chip" href="/guias">Guías</a></p>`)
    .replace('<div class="grilla" id="grilla" aria-live="polite"></div>', `<div class="grilla" id="grilla" aria-live="polite">${[...productos].sort((a, b) => !!a.agotado - !!b.agotado).map((p) => tarjetaHtml(p, whatsapp)).join('')}</div>`);
}

// ---------- Colecciones: una página por cada búsqueda que hace la gente ----------
// Si agregás una, sumá también su ruta a netlify/functions/pages.mjs (config.path).
const lista$ = (arr) => arr.map((p) => `${bonito(p.nombre)} (${peso.format(p.precio)})`).join(', ').replace(/, ([^,]*)$/, ' y $1');
const esArabe = (p) => p.categoria === 'Perfumes' && /lattafa|rasasi|hawas|bade.?e|al oud|yara|qaed|jasoor|armaf|afnan|noble blush/i.test(p.nombre);
const TOPE_ECONOMICO = 70000;

const COLECCIONES = [
  { slug: 'vapes-descartables', nombre: 'Vapes descartables', nav: true, filtro: (p) => p.categoria === 'Descartables',
    titulo: 'Vapes descartables en Buenos Aires con envío en el día',
    h1: 'Vapes descartables en Buenos Aires',
    faq: [
      ['¿Cuánto dura un vape descartable?', 'Depende del modelo: se mide en pitadas. Un Elfbar Ice King 40K llega a unas 40.000 pitadas y un Dinner Lady 50K a unas 50.000. En uso diario, un equipo grande puede durar varias semanas.'],
      ['¿Los vapes descartables se cargan?', 'Los modelos de gran duración como Elfbar Ice King 40K, EBCREATE y Dinner Lady traen batería recargable por USB-C. Cuando se termina el líquido, se tiran.'],
      ['¿Hacen envíos?', 'Sí. En CABA y GBA enviamos en el día en moto si pedís antes de las 18 h, y despachamos al resto del país por correo con número de seguimiento.'],
      ['¿Cómo se paga?', 'En efectivo o por transferencia. Armás el pedido y confirmamos stock, zona y forma de pago por WhatsApp.'],
      ['¿Los productos son originales?', 'Sí, todos son originales y llegan sellados.']],
    intro: 'Comprá vapes descartables originales en CABA y GBA: Elfbar Ice King 40K, Ignite V400, Dinner Lady 50K, The Black Sheep y más. Pedí por WhatsApp antes de las 18 h y lo recibís hoy en moto.',
    texto: ['Todos nuestros vapes descartables son originales y vienen sellados. Trabajamos con las marcas más pedidas en Argentina y sumamos sabores nuevos todas las semanas.',
      'Hacemos envío en el día en moto por toda la Ciudad de Buenos Aires y el Gran Buenos Aires, y despachamos por correo al resto del país con número de seguimiento.'] },
  { slug: 'pods-descartables', nombre: 'Pods descartables', filtro: (p) => p.categoria === 'Descartables',
    titulo: 'Pods descartables en Buenos Aires: Elfbar, Ignite y más',
    h1: 'Pods descartables en Buenos Aires',
    intro: 'Pods descartables originales de Elfbar, Ignite, Dinner Lady y The Black Sheep, con sabores frutales y con hielo. Envío en el día en CABA y GBA y a todo el país.',
    texto: ['Un pod descartable es un vape listo para usar: viene cargado con líquido y batería, sin mantenimiento ni recargas de líquido. Es la forma más simple de empezar o de tener siempre a mano tu sabor favorito.',
      'Elegí por duración (de 30K a 50K pitadas), por marca o por sabor. Tocá “Pedir” y se abre WhatsApp con el pedido listo; si pedís antes de las 18 h lo recibís hoy.'],
    faq: [
      ['¿Qué es un pod descartable?', 'Es un vape de un solo uso que ya trae líquido y batería. No hay que armar ni rellenar nada.'],
      ['¿Cuál es la diferencia entre un pod descartable y un vape recargable?', 'El descartable se usa hasta que se termina el líquido y se tira. El recargable permite cambiar cartuchos o rellenar el líquido.'],
      ['¿Qué marcas de pods descartables tienen?', 'Trabajamos con Elfbar (Ice King 40K y EBCREATE), Ignite V400, Dinner Lady 50K y The Black Sheep.'],
      ['¿Cuánto tarda el envío?', 'En CABA y GBA llega en el día si pedís antes de las 18 h. Al interior, por correo con seguimiento.']] },
  { slug: 'vapes-envio-en-el-dia', nombre: 'Vapes con envío en el día', filtro: (p) => p.categoria === 'Descartables' && !p.agotado,
    titulo: 'Vapes con envío en el día en CABA y GBA',
    h1: 'Vapes con envío en el día en CABA y GBA',
    intro: 'Pedí tu vape descartable antes de las 18 h y lo recibís hoy en moto en la Ciudad de Buenos Aires y el Gran Buenos Aires. Solo productos con stock.',
    texto: ['Estos son los vapes que tenemos disponibles ahora mismo, listos para salir. Elegís el sabor, tocás “Pedir” y se abre WhatsApp con el pedido escrito; confirmamos zona, horario y forma de pago.',
      'Si pedís antes de las 18 h el envío sale en el día. Si pedís más tarde, sale a primera hora del día siguiente. Para el interior del país despachamos por correo con número de seguimiento.'],
    faq: [
      ['¿Hasta qué hora puedo pedir para recibirlo hoy?', 'Hasta las 18 h (hora de Buenos Aires). Después de esa hora sale a primera hora del día siguiente.'],
      ['¿A qué zonas llegan en el día?', 'A toda la Ciudad Autónoma de Buenos Aires y al Gran Buenos Aires. Coordinamos el horario por WhatsApp.'],
      ['¿Tengo que crear una cuenta?', 'No. Pedís por WhatsApp, sin registrarte.']] },
  { slug: 'elfbar', nombre: 'Elfbar', filtro: (p) => /elf\s?bar/i.test(p.nombre),
    titulo: 'Elfbar en Argentina: Ice King 40K y EBCREATE',
    h1: 'Elfbar en Buenos Aires: Ice King 40K y EBCREATE',
    faq: [
      ['¿Cuántas pitadas tiene el Elf Bar Ice King 40K?', 'Hasta 40.000 pitadas, con pantalla que muestra batería y nivel de líquido, y carga por USB-C.'],
      ['¿Qué diferencia hay entre Elfbar Ice King y EBCREATE?', 'Los dos son descartables de larga duración. El Ice King se destaca por sus sabores con hielo; el EBCREATE tiene un catálogo amplio de sabores frutales. Consultanos cuál tenemos en stock.'],
      ['¿Cuánto sale un Elfbar en Argentina?', 'El precio figura en cada producto de esta página y se actualiza con el stock. Pagás en efectivo o transferencia.'],
      ['¿Hacen envío en el día?', 'Sí, en CABA y GBA pidiendo antes de las 18 h. Al resto del país enviamos por correo.']],
    intro: 'Elfbar Ice King 40K y Elfbar EBCREATE originales, con todos los sabores disponibles en stock. Envío en el día en CABA y GBA.',
    texto: ['El Elfbar Ice King 40K es uno de los vapes descartables más vendidos de Argentina: hasta 40.000 pitadas, pantalla de batería y sabores frutales con y sin hielo.',
      'Elegí tu sabor, tocá “Pedir” y se abre WhatsApp con el pedido listo. Si pedís antes de las 18 h te lo llevamos hoy.'] },
  { slug: 'elfbar-ice-king-40k', nombre: 'Elfbar Ice King 40K', nav: false, filtro: (p) => /ice king/i.test(p.nombre),
    titulo: 'Elfbar Ice King 40K: sabores y precio en Buenos Aires',
    h1: 'Elfbar Ice King 40K en Buenos Aires: todos los sabores',
    intro: 'Elfbar Ice King 40K original y sellado, en todos los sabores que tenemos en stock. Envío en el día en CABA y GBA.',
    texto: ['El Ice King 40K de Elf Bar es un vape descartable de hasta 40.000 pitadas según el fabricante, con pantalla que muestra la batería y el nivel de líquido y carga por USB-C.',
      'Los sabores con hielo (Blue Razz Ice, Grape Ice, Strawberry Ice, Watermelon Ice) conviven con opciones frutales como Peach, Cranberry Pineapple Juice o Bubbaloo Tutti Frutti. Los que figuran como agotados vuelven a entrar: consultanos por WhatsApp.'],
    faq: [
      ['¿Cuántas pitadas tiene el Ice King 40K?', 'Hasta 40.000 pitadas, según el fabricante. La duración real depende del uso.'],
      ['¿Es original?', 'Sí. Todos los Elfbar que vendemos son originales y llegan sellados.'],
      ['¿Se puede cargar?', 'Sí, trae batería recargable por USB-C.'],
      ['¿Lo reciben hoy?', 'En CABA y GBA, si pedís antes de las 18 h, te lo llevamos en el día.']] },
  { slug: 'elfbar-ebcreate-40k', nombre: 'Elfbar EBCREATE 40K', filtro: (p) => /ebcreate/i.test(p.nombre),
    titulo: 'Elfbar EBCREATE 40K: sabores y precio en Buenos Aires',
    h1: 'Elfbar EBCREATE 40K en Buenos Aires',
    intro: 'Elfbar EBCREATE 40K original, con sabores frutales. Envío en el día en CABA y GBA. Consultá por WhatsApp los sabores que entran cada semana.',
    texto: ['El EBCREATE 40K es otra de las líneas de descartables de larga duración de Elf Bar. Tiene un catálogo amplio de sabores frutales y un precio más accesible que el Ice King.',
      'Cuando un sabor figura como agotado, escribinos: repetimos los que más se piden.'] },
  { slug: 'ignite', nombre: 'Ignite', filtro: (p) => /ignite/i.test(p.nombre),
    titulo: 'Ignite V400 en Buenos Aires: precio y envío en el día',
    h1: 'Ignite V400 en Buenos Aires',
    intro: 'Vapes Ignite V400 Mix originales con dos sabores en un mismo equipo. Envío en el día en CABA y GBA.',
    texto: ['El Ignite V400 Mix trae dos sabores que podés alternar, ideal si te aburrís de uno solo. Consultanos por WhatsApp los sabores que entraron esta semana.'] },
  { slug: 'dinner-lady', nombre: 'Dinner Lady', filtro: (p) => /dinner\s?lady/i.test(p.nombre),
    titulo: 'Dinner Lady 50K en Buenos Aires: precio y envío en el día',
    h1: 'Dinner Lady 50K en Buenos Aires',
    intro: 'Vapes Dinner Lady 50K originales con doble sabor. Envío en el día en CABA y GBA y a todo el país.',
    texto: ['El Dinner Lady 50K combina dos sabores en un solo descartable de gran duración. Pedilo por WhatsApp y te lo llevamos hoy si pedís antes de las 18 h.'] },
  { slug: 'the-black-sheep', nombre: 'The Black Sheep', filtro: (p) => /black\s?sheep/i.test(p.nombre),
    titulo: 'The Black Sheep 30K e Ice Master en Buenos Aires',
    h1: 'The Black Sheep 30K e Ice Master en Buenos Aires',
    intro: 'Vapes The Black Sheep 30K y The Black Sheep Ice Master originales, con doble sabor. Envío en el día en CABA y GBA.',
    texto: ['La línea The Black Sheep tiene dos sabores por equipo y la versión Ice Master suma un golpe de frío extra. Elegí tu combinación y pedila por WhatsApp.'] },

  // ----- Perfumes -----
  { slug: 'perfumes', nombre: 'Perfumes', nav: true, filtro: (p) => p.categoria === 'Perfumes',
    titulo: 'Perfumes importados en Buenos Aires: árabes y de diseñador',
    h1: 'Perfumes importados en Buenos Aires',
    intro: 'Perfumes originales importados: árabes de Lattafa y Rasasi y de diseñador como Paco Rabanne, Lancôme, Jean Paul Gaultier y Armani. Envío en el día en CABA y GBA.',
    texto: ['Todos los perfumes son originales y vienen sellados en su caja. Si tenés dudas sobre una fragancia, escribinos y te asesoramos por WhatsApp.',
      'Podés buscar por estilo: perfumes árabes, de diseñador, para hombre, para mujer o para regalar. Y si querés elegir bien, leé nuestra guía de cómo elegir un perfume.'],
    faq: [
      ['¿Los perfumes son originales?', 'Sí, todos son originales, importados y sellados en su caja.'],
      ['¿Hacen envío en el día?', 'Sí, en CABA y GBA si pedís antes de las 18 h. Al resto del país por correo con seguimiento.'],
      ['¿Puedo pedir ayuda para elegir?', 'Claro. Escribinos por WhatsApp contando para quién es y qué estilo buscás, y te recomendamos.']] },
  { slug: 'perfumes-para-regalar', nombre: 'Perfumes para regalar', nav: true, filtro: (p) => p.categoria === 'Perfumes',
    titulo: 'Perfumes para regalar en Navidad: ideas por presupuesto',
    h1: 'Perfumes para regalar en Navidad',
    intro: 'Ideas de perfumes originales para regalar en Navidad, ordenadas por presupuesto. Los llevamos en el día en CABA y GBA y a todo el país por correo.',
    texto: ['Un perfume es un regalo seguro cuando no sabés qué elegir: es personal, se usa todos los días y se recuerda. Acá juntamos los perfumes originales que tenemos en stock, para hombre y para mujer, árabes y de diseñador.',
      'Recordá que en Argentina la Navidad cae en pleno verano: para el calor funcionan mejor las fragancias frescas y cítricas, y para la noche las dulces y especiadas. Si no estás seguro, escribinos y te ayudamos a elegir.'],
    bloques: (lista) => {
      const ok = lista.filter((p) => p.precio > 0 && !p.agotado).sort((a, b) => a.precio - b.precio);
      const t1 = ok.filter((p) => p.precio < 70000), t2 = ok.filter((p) => p.precio >= 70000 && p.precio < 150000), t3 = ok.filter((p) => p.precio >= 150000);
      const b = [];
      if (t1.length) b.push(['Regalos de hasta $70.000', `Perfumes árabes con muy buena relación precio-calidad: ${lista$(t1)}.`]);
      if (t2.length) b.push(['Regalos de $70.000 a $150.000', `Una opción intermedia: ${lista$(t2)}.`]);
      if (t3.length) b.push(['Para un regalo especial (más de $150.000)', `Perfumes de diseñador para sorprender: ${lista$(t3)}.`]);
      return b;
    },
    faq: [
      ['¿Qué perfume regalar en Navidad?', 'Si no conocés el gusto de la persona, elegí una fragancia versátil y fácil de usar. Para el verano argentino, una fresca; para salir de noche, una dulce o especiada.'],
      ['¿Llegan antes de Navidad?', 'En CABA y GBA enviamos en el día si pedís antes de las 18 h. Para el interior, despachamos por correo: pedí con anticipación.'],
      ['¿Me lo pueden entregar como regalo?', 'Sí, vienen sellados en su caja. Contanos por WhatsApp si es para regalar y coordinamos la entrega.']] },
  { slug: 'perfumes-arabes', nombre: 'Perfumes árabes', nav: true, filtro: esArabe,
    titulo: 'Perfumes árabes originales en Buenos Aires: Lattafa y Rasasi',
    h1: 'Perfumes árabes en Buenos Aires',
    intro: 'Perfumes árabes originales: Lattafa Yara, Bade’e Al Oud, Qaed Al Fursan, Rasasi Hawas y más. Envío en el día en CABA y GBA.',
    texto: ['Los perfumes árabes se hicieron famosos por su duración y su relación precio-calidad. Tenemos los más buscados de Lattafa y Rasasi, originales y sellados.',
      'Suelen ser más dulces, especiados o amaderados que los perfumes de diseñador, con notas como oud, ámbar, vainilla y almizcle. Si es tu primera vez, mirá nuestra guía para elegir un perfume árabe.'],
    faq: [
      ['¿Los perfumes árabes duran más?', 'Muchos tienen buena fijación y proyección, pero depende de cada fragancia, de tu piel y del clima.'],
      ['¿Son originales?', 'Sí, vendemos perfumes árabes originales y sellados.'],
      ['¿Cuál me conviene si es mi primer perfume árabe?', 'Para empezar suelen funcionar bien las fragancias dulces y fáciles de usar. Escribinos y te recomendamos según tu gusto.']] },
  { slug: 'perfumes-de-disenador', nombre: 'Perfumes de diseñador', filtro: (p) => p.categoria === 'Perfumes' && !esArabe(p),
    titulo: 'Perfumes de diseñador originales en Buenos Aires',
    h1: 'Perfumes de diseñador en Buenos Aires',
    intro: 'Perfumes de diseñador originales y sellados: Paco Rabanne, Giorgio Armani, Lancôme y Jean Paul Gaultier. Envío en el día en CABA y GBA.',
    texto: ['Las grandes casas de moda y perfumería tienen fragancias que ya son clásicos. Los que ves acá son originales, importados y vienen sellados en su caja.',
      'Son ideales para regalar: reconocibles, con packaging cuidado y gustos que agradan a mucha gente.'] },
  { slug: 'perfumes-hombre', nombre: 'Perfumes para hombre', filtro: (p) => p.categoria === 'Perfumes' && /hawas|qaed|scandal|stronger with you|one million/i.test(p.nombre),
    titulo: 'Perfumes para hombre originales en Buenos Aires',
    h1: 'Perfumes para hombre en Buenos Aires',
    intro: 'Perfumes originales para hombre: Paco Rabanne One Million, Jean Paul Gaultier Scandal, Armani Stronger With You, Rasasi Hawas y Lattafa Qaed Al Fursan. Envío en el día en CABA y GBA.',
    texto: ['Elegimos fragancias masculinas para todos los gustos: frescas para el día a día y el calor, y más intensas, dulces o especiadas para la noche.',
      'Todos son originales y vienen sellados. Si buscás un regalo, mirá también nuestros perfumes para regalar en Navidad.'] },
  { slug: 'perfumes-mujer', nombre: 'Perfumes para mujer', filtro: (p) => p.categoria === 'Perfumes' && /yara|la vie est belle/i.test(p.nombre),
    titulo: 'Perfumes para mujer originales en Buenos Aires',
    h1: 'Perfumes para mujer en Buenos Aires',
    intro: 'Perfumes originales para mujer: Lancôme La Vie Est Belle y Lattafa Yara Elixir. Envío en el día en CABA y GBA.',
    texto: ['Una opción de diseñador, elegante y floral, y otra árabe, dulce y fácil de reconocer. Los dos son originales y vienen sellados.',
      'Si buscás otro estilo, escribinos por WhatsApp: sumamos perfumes nuevos seguido y podemos conseguirte el que busques.'] },
  { slug: 'perfumes-economicos', nombre: 'Perfumes económicos', filtro: (p) => p.categoria === 'Perfumes' && p.precio > 0 && p.precio < TOPE_ECONOMICO,
    titulo: 'Perfumes originales a buen precio en Buenos Aires',
    h1: 'Perfumes originales a buen precio',
    intro: 'Perfumes árabes originales y sellados a precios accesibles, con envío en el día en CABA y GBA. Calidad de perfumería sin pagar de más.',
    texto: ['Los perfumes árabes de Lattafa y Rasasi son los favoritos de quienes buscan una fragancia original, con buena duración, sin gastar lo que cuesta un perfume de diseñador.',
      'Son una buena opción también para regalar: se ven bien, se huelen bien y el precio no pesa.'] },
  { slug: 'lattafa', nombre: 'Lattafa', filtro: (p) => marcaDe(p.nombre) === 'Lattafa',
    titulo: 'Perfumes Lattafa originales en Buenos Aires',
    h1: 'Perfumes Lattafa en Buenos Aires',
    intro: 'Perfumes Lattafa originales y sellados: Yara Elixir, Qaed Al Fursan, Bade’e Al Oud, Jasoor y Noble Blush. Envío en el día en CABA y GBA.',
    texto: ['Lattafa es una de las casas de perfumería árabe más conocidas, famosa por sus fragancias intensas y su excelente relación precio-calidad.',
      'Tenemos varias de sus líneas más pedidas. Si no ves la que buscás, escribinos: podemos conseguirla.'],
    faq: [['¿Los Lattafa son originales?', 'Sí. Vendemos perfumes Lattafa originales y sellados.'], ['¿Cuánto cuesta un perfume Lattafa?', 'El precio figura en cada producto y se actualiza con el stock. Hay opciones desde un rango accesible.']] },
  { slug: 'rasasi', nombre: 'Rasasi', filtro: (p) => marcaDe(p.nombre) === 'Rasasi',
    titulo: 'Perfumes Rasasi originales: Hawas y Hawas Ice',
    h1: 'Perfumes Rasasi en Buenos Aires',
    intro: 'Perfumes Rasasi originales: Hawas y Hawas Ice, frescos y de gran presencia. Envío en el día en CABA y GBA.',
    texto: ['Rasasi es una casa de perfumería de Dubái. Su línea Hawas es una de las más buscadas: fragancias frescas y acuáticas que funcionan muy bien en el calor.',
      'Son originales y vienen sellados en su caja.'] },
];

const coleccionesCon = (productos) => COLECCIONES.filter((c) => productos.some(c.filtro));
const slugCategoria = (cat) => (cat === 'Descartables' ? 'vapes-descartables' : cat === 'Perfumes' ? 'perfumes' : '');

// ---------- Guías (contenido para búsquedas informativas) ----------
const GUIAS = [
  { slug: 'como-elegir-un-perfume-para-regalar', titulo: 'Cómo elegir un perfume para regalar (y no fallar)', h1: 'Cómo elegir un perfume para regalar',
    desc: 'Guía práctica para regalar un perfume: cómo elegir según la persona, la época del año y el presupuesto, y qué errores evitar. Incluye ideas para Navidad.',
    resumen: 'Cinco pasos simples para elegir un perfume que guste, incluso si no conocés el gusto de la persona.',
    secciones: [
      { h2: '1. Pensá en la persona, no en vos', p: ['Antes de mirar precios, fijate qué perfumes usa hoy. Si te acordás del aroma que lleva, vas a tener una pista clara: ¿dulce, fresco, amaderado, floral?', 'Si no tenés idea, elegí una fragancia versátil: ni demasiado empalagosa ni demasiado fuerte. Las notas frescas y cítricas, o las dulces suaves con vainilla, gustan a mucha gente.'] },
      { h2: '2. Tené en cuenta la época del año', p: ['En Argentina la Navidad cae en verano. Con el calor, las fragancias frescas, cítricas o acuáticas se sienten mejor durante el día. Para la noche o para el invierno funcionan mejor las dulces, especiadas, ámbar o amaderadas.', 'Si el regalo es para usar todo el año, una fragancia equilibrada entre fresca y dulce es la apuesta más segura.'] },
      { h2: '3. Definí un presupuesto', p: ['Hay buenas opciones en todos los rangos. Los perfumes árabes originales ofrecen mucha duración a precios accesibles. Los perfumes de diseñador son más caros pero tienen packaging y marca muy reconocibles, ideales para un regalo especial.'] },
      { h2: '4. Verificá que sea original y esté sellado', p: ['Un perfume para regalar tiene que llegar en su caja, sellado y con garantía de que es original. Es lo primero que se nota al abrirlo.'] },
      { h2: '5. Pedí ayuda si dudás', p: ['Contanos para quién es, qué edad tiene y qué estilo le gusta, y te recomendamos opciones. Es gratis y sin compromiso.'] },
    ],
    enlaces: [['Ver perfumes para regalar', '/perfumes-para-regalar'], ['Perfumes para hombre', '/perfumes-hombre'], ['Perfumes para mujer', '/perfumes-mujer']] },
  { slug: 'perfumes-arabes-guia-para-elegir', titulo: 'Perfumes árabes: guía para elegir el primero', h1: 'Perfumes árabes: cómo elegir el primero',
    desc: 'Qué son los perfumes árabes, qué notas tienen (oud, ámbar, vainilla), por qué duran tanto y cómo elegir el primero según tu gusto.',
    resumen: 'Todo lo que tenés que saber antes de comprar tu primer perfume árabe.',
    secciones: [
      { h2: '¿Qué es un perfume árabe?', p: ['Son perfumes de casas de Medio Oriente, como Lattafa o Rasasi, con una tradición propia que mezcla ingredientes como oud (una madera aromática), ámbar, almizcle, rosa, vainilla y especias.', 'En los últimos años se hicieron muy populares en Argentina por su buena relación precio-calidad.'] },
      { h2: 'Cómo suelen ser', p: ['Suelen ser más intensos y más dulces o especiados que muchos perfumes de diseñador, y muchos tienen buena duración sobre la piel. Eso sí: la duración depende de cada fragancia, de tu piel y del clima.'] },
      { h2: 'Cómo elegir el primero', p: ['Pensá qué aromas te gustan. Si te gusta lo dulce y cremoso, probá una fragancia con vainilla o frutas. Si preferís lo fresco, hay opciones frescas y acuáticas pensadas para el calor. Y si querés algo más oriental, buscá fragancias con oud o ámbar.', 'Si es para regalar y no conocés el gusto, empezá por una fragancia equilibrada, ni muy suave ni muy intensa.'] },
      { h2: 'Cuántas pulsaciones usar', p: ['Como suelen ser intensos, con 2 o 3 pulsaciones alcanza para empezar. Es mejor que quede de más lejos que invadir.'] },
    ],
    enlaces: [['Ver perfumes árabes', '/perfumes-arabes'], ['Perfumes Lattafa', '/lattafa'], ['Perfumes Rasasi', '/rasasi']] },
  { slug: 'diferencia-eau-de-toilette-eau-de-parfum', titulo: 'Eau de Toilette, Eau de Parfum y Parfum: ¿qué diferencia hay?', h1: 'Eau de Toilette, Eau de Parfum y Parfum: diferencias',
    desc: 'Entendé la diferencia entre EDT, EDP y Parfum: concentración, duración, precio y cuándo conviene usar cada uno.',
    resumen: 'Qué significan las siglas del frasco y cuál te conviene.',
    secciones: [
      { h2: 'La diferencia está en la concentración', p: ['Todos los perfumes mezclan esencia con alcohol. Lo que cambia es cuánta esencia lleva. A mayor concentración de esencia, el aroma suele ser más intenso y durar más.'] },
      { h2: 'Eau de Toilette (EDT)', p: ['Es la más liviana. Tiene una concentración de esencia menor y es ideal para el día a día y para el calor. Suele durar menos y es más económica.'] },
      { h2: 'Eau de Parfum (EDP)', p: ['Tiene más esencia que la EDT, por lo que suele sentirse más intensa y durar más. Es una opción muy usada para todo el año y para la noche.'] },
      { h2: 'Parfum (o Extrait)', p: ['Es la concentración más alta. Se siente más profunda y suele tener la mayor duración. Con pocas pulsaciones alcanza.'] },
      { h2: '¿Cuál elegir?', p: ['Para el verano y el trabajo, una EDT o una EDP fresca. Para la noche o el invierno, una EDP o un Parfum. Y recordá que los valores exactos varían según la marca: las siglas son orientativas.'] },
    ],
    enlaces: [['Ver todos los perfumes', '/perfumes'], ['Perfumes de diseñador', '/perfumes-de-disenador']] },
  { slug: 'como-aplicar-perfume-para-que-dure-mas', titulo: 'Cómo aplicar el perfume para que dure más', h1: 'Cómo aplicar el perfume para que dure más',
    desc: 'Trucos simples para que tu perfume dure más: dónde aplicarlo, cuántas pulsaciones usar, cómo guardarlo y errores que se cometen.',
    resumen: 'Dónde rociarlo, cuánto usar y cómo guardarlo.',
    secciones: [
      { h2: 'Aplicalo sobre la piel hidratada', p: ['La piel seca absorbe más rápido el perfume y lo hace durar menos. Si te ponés una crema sin perfume antes, ayuda a que se fije mejor.'] },
      { h2: 'Puntos de pulso', p: ['Cuello, muñecas, parte interna de los codos y detrás de las orejas son zonas donde la piel está más caliente y el aroma se proyecta mejor.'] },
      { h2: 'No frotes las muñecas', p: ['Es un error muy común. Frotar rompe las moléculas más livianas y cambia cómo se desarrolla el aroma. Dejalo secar solo.'] },
      { h2: 'Cuántas pulsaciones', p: ['Con 2 a 4 pulsaciones suele alcanzar. Con perfumes muy intensos, menos. Con los frescos para el verano, podés usar un poco más.'] },
      { h2: 'Cómo guardarlo', p: ['Lejos del sol, del calor y de la humedad (el baño no es el mejor lugar). Lo ideal es guardarlo en su caja, en un cajón o placard.'] },
    ],
    enlaces: [['Ver perfumes', '/perfumes'], ['Perfumes árabes', '/perfumes-arabes']] },
  { slug: 'cuanto-dura-un-vape-descartable', titulo: '¿Cuánto dura un vape descartable de 30K, 40K o 50K pitadas?', h1: '¿Cuánto dura un vape descartable?',
    desc: 'Qué significan las pitadas de un vape descartable (30K, 40K, 50K), de qué depende la duración real y cómo elegir según tu uso.',
    resumen: 'Qué significan los números en la caja y cuánto dura en la práctica.',
    secciones: [
      { h2: '¿Qué significa 30K, 40K o 50K?', p: ['Es la cantidad estimada de pitadas (caladas) que el fabricante calcula que rinde el equipo. 40K significa unas 40.000 pitadas. Es un dato del fabricante: la duración real puede variar.'] },
      { h2: '¿De qué depende la duración real?', p: ['Del ritmo de uso, de cuánto dura cada pitada y del modelo. Cuanto más usás el equipo por día, antes se termina.', 'En uso diario moderado, un equipo grande puede durar varias semanas.'] },
      { h2: 'Elegir según tu uso', p: ['Si lo usás poco, uno de 30K te va a durar bastante. Si lo usás todos los días, un 40K o un 50K te rinde más. Muchos modelos de gran duración se pueden cargar por USB-C, así que la batería no se termina antes que el líquido.'] },
      { h2: 'Comparación rápida', p: ['The Black Sheep: 30K con doble sabor. Elfbar Ice King y EBCREATE: 40K. Dinner Lady: 50K con doble sabor. Ignite V400 Mix: doble sabor.', 'Venta exclusiva a mayores de 18 años.'] },
    ],
    enlaces: [['Ver vapes descartables', '/vapes-descartables'], ['Elfbar Ice King 40K', '/elfbar-ice-king-40k'], ['Vapes con envío en el día', '/vapes-envio-en-el-dia']] },
  { slug: 'vape-descartable-vs-recargable', titulo: 'Vape descartable vs recargable: diferencias y cuál elegir', h1: 'Vape descartable vs recargable',
    desc: 'Diferencias entre un vape descartable y uno recargable: precio, comodidad, duración y mantenimiento. Cuál conviene según tu caso.',
    resumen: 'Ventajas y desventajas de cada uno para decidir bien.',
    secciones: [
      { h2: 'Descartable: simple y sin mantenimiento', p: ['Viene listo para usar, con líquido y batería. No hay que rellenar ni cambiar nada: se usa hasta que se termina y se tira. Es lo más cómodo para empezar o para quien no quiere complicarse.'] },
      { h2: 'Recargable: más control', p: ['Permite cambiar cartuchos o rellenar el líquido, y elegir el sabor. Requiere un poco más de mantenimiento y de conocimiento.'] },
      { h2: '¿Cuál conviene?', p: ['Si buscás practicidad, el descartable de larga duración (30K a 50K pitadas) es la opción más sencilla. Si te gusta personalizar y no te molesta el mantenimiento, el recargable puede salir más económico a largo plazo.'] },
      { h2: 'Nuestros descartables', p: ['Trabajamos con Elfbar, Ignite, Dinner Lady y The Black Sheep. Todos originales y sellados, con envío en el día en CABA y GBA. Venta exclusiva a mayores de 18 años.'] },
    ],
    enlaces: [['Ver vapes descartables', '/vapes-descartables'], ['Pods descartables', '/pods-descartables']] },
];

// Esqueleto común de las páginas armadas en el servidor
function marco({ titulo, desc, url, img, tipo, ld, cuerpo, whatsapp, msg, productos, fijo }) {
  const enlaces = COLECCIONES.filter((c) => productos.some(c.filtro));
  const nav = enlaces.filter((c) => c.nav).map((c) => `<a href="/${c.slug}">${esc(c.nombre)}</a>`).join('') + '<a href="/guias">Guías</a>';
  const pie = enlaces.map((c) => `<a href="/${c.slug}">${esc(c.nombre)}</a>`).join('');
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#e4252b">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="/img/icono-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="${tipo}"><meta property="og:locale" content="es_AR"><meta property="og:site_name" content="${NOMBRE}"><meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(titulo)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
${ld.map(jsonLd).join('\n')}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/producto.css">
</head>
<body${fijo ? ' class="tiene-fijo"' : ''}>
<div class="edad" id="edad" hidden role="dialog" aria-modal="true" aria-labelledby="edad-t">
  <div>
    <img src="/img/mascota.svg" alt="">
    <h2 id="edad-t">¿Sos mayor de 18?</h2>
    <p>Los productos de esta tienda son solo para adultos.</p>
    <div class="fila">
      <button class="btn negro" id="edad-si">Sí, soy mayor</button>
      <a class="btn blanco" style="background:#fff;color:#000" href="https://www.google.com">No</a>
    </div>
  </div>
</div>
<div class="aviso"><span class="largo"><b>Envío en el día</b> en CABA y GBA pidiendo antes de las 18 h</span><span class="corto"><b>Llega hoy</b> pidiendo antes de las 18 h</span><span class="sep" aria-hidden="true">·</span><span class="extra">Productos <b>100% originales</b></span></div>
<header class="cab"><div class="wrap">
  <a class="logo" href="/" aria-label="${NOMBRE}, inicio"><img src="/img/logo.svg" alt="${NOMBRE}" width="150" height="72"></a>
  <a class="btn" href="${esc(waLink(whatsapp, msg))}" target="_blank" rel="noopener" aria-label="Escribinos por WhatsApp">${WA_SVG}<span>Escribinos</span></a>
</div>
<nav class="nav" aria-label="Categorías"><div class="wrap"><a href="/">Todos</a>${nav}</div></nav></header>
<main class="wrap">
${cuerpo}
</main>
<footer><div class="wrap"><div><img src="/img/logo.svg" alt="${NOMBRE}" width="150" height="90"><p style="margin-top:14px;max-width:26em">Vapes originales y perfumes importados. Envío en el día en CABA y GBA y a todo el país.</p></div>
<div><h4>Categorías</h4>${pie}<a href="/guias">Guías</a></div>
<div><h4>Contacto</h4><a href="${esc(waLink(whatsapp, 'Hola Coco Store! Quería hacer una consulta.'))}" target="_blank" rel="noopener">WhatsApp</a><a href="https://www.instagram.com/cocostoreba/" target="_blank" rel="noopener">Instagram @cocostoreba</a><a href="/">Ver toda la tienda</a></div>
<p class="legal">Venta exclusiva a mayores de 18 años. Los precios y el stock pueden cambiar sin aviso.</p></div></footer>
<script src="/edad.js"></script>
</body>
</html>`;
}

// ---------- Producto ----------
function producto(p, { base, productos, whatsapp }) {
  const url = `${base}/p/${p.slug}`;
  const nombre = bonito(p.nombre);
  const precioTxt = p.precio > 0 ? peso.format(p.precio) : '';
  const tipoTxt = p.categoria === 'Descartables' ? 'Vape descartable ' : p.categoria === 'Perfumes' ? 'Perfume ' : '';
  const base1 = `${tipoTxt}${nombre}${precioTxt ? ' – ' + precioTxt : ''}`;
  const corto = `${nombre}${precioTxt ? ' – ' + precioTxt : ''}`;
  const cands = [`${base1} | Envío en el día | ${NOMBRE}`, `${base1} | ${NOMBRE}`, base1, `${corto} | ${NOMBRE}`, corto].map((t) => t.replace(/\u00a0/g, ' '));
  const titulo = cands.find((t) => t.length <= 66) || cands[cands.length - 1];
  const d = detalle(p);
  const desc = corta(`Comprá ${tipoTxt.toLowerCase()}${nombre}${precioTxt ? ' a ' + precioTxt : ''} en ${NOMBRE}. ${p.agotado ? 'Sin stock por el momento.' : 'Original y en stock.'} Envío en el día en CABA y GBA y a todo el país. Pedilo por WhatsApp.`, 158);
  const img = abs(base, p.imagen);
  const col = COLECCIONES.find((c) => c.slug === slugCategoria(p.categoria));
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: nombre, image: [img], description: d.parrafos[0], sku: String(p.id),
    category: p.categoria, brand: { '@type': 'Brand', name: marcaDe(p.nombre) }, offers: ofertaLd(p, base) };
  const migas = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Inicio', item: base + '/' },
    { '@type': 'ListItem', position: 2, name: col ? col.nombre : p.categoria, item: col ? `${base}/${col.slug}` : base + '/' },
    { '@type': 'ListItem', position: 3, name: nombre, item: url }] };
  const msg = `Hola ${NOMBRE}! Quiero pedir: ${nombre}${precioTxt ? ' (' + precioTxt + ')' : ''}. ¿Me lo pueden mandar hoy? Mi zona es: `;
  const marca = marcaDe(p.nombre);
  const relacionados = productos.filter((x) => x.id !== p.id).sort((a, b) => !!a.agotado - !!b.agotado
    || (marcaDe(b.nombre) === marca) - (marcaDe(a.nombre) === marca) || (b.categoria === p.categoria) - (a.categoria === p.categoria)).slice(0, 8);
  const foto = p.imagen ? `<img src="${esc(p.imagen)}" alt="${esc(altDe(p))}" width="900" height="900" fetchpriority="high">` : '<img class="vacia" src="/img/mascota.svg" alt="">';
  const aun = COLECCIONES.filter((c) => c.slug !== (col && col.slug) && productos.some(c.filtro) && c.filtro(p));
  const chips = [...(col ? [col] : []), ...aun].slice(0, 6).map((c) => `<a class="chip" href="/${c.slug}">${esc(c.nombre)}</a>`).join('');
  const wa = esc(waLink(whatsapp, msg));
  const cuerpo = `  <nav class="migas" aria-label="Ruta"><a href="/">Inicio</a> › <a href="${col ? '/' + col.slug : '/'}">${esc(col ? col.nombre : p.categoria)}</a> › <span>${esc(nombre)}</span></nav>
  <article class="ficha">
    <div class="ficha-foto">${foto}</div>
    <div class="ficha-info">
      <span class="cat-nombre">${esc(p.categoria)} · ${esc(marca)}</span>
      <h1>${esc(nombre)}</h1>
      <div class="precio">${precioTxt || 'Consultar precio'}</div>
      <p class="estado ${p.agotado ? 'no' : 'si'}">${p.agotado ? 'Sin stock por el momento' : 'Disponible'}</p>
      <a class="btn negro" ${p.agotado ? 'aria-disabled="true"' : ''} href="${wa}" target="_blank" rel="noopener">${WA_SVG}${p.agotado ? 'Consultar disponibilidad' : 'Pedir por WhatsApp'}</a>
      ${p.agotado ? '' : '<ul class="garantias"><li><b>Llega hoy</b> en moto a CABA y GBA pidiendo antes de las 18 h</li><li><b>Original</b> y sellado</li><li><b>Pagás fácil:</b> efectivo o transferencia</li><li><b>Envíos a todo el país</b> con seguimiento</li></ul>'}
    </div>
  </article>
  <section class="detalle">
    <h2>Sobre ${esc(nombre)}</h2>
    ${d.parrafos.map((t) => `<p>${esc(t)}</p>`).join('\n    ')}
    <dl class="datos">${d.datos.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${chips ? `<p class="chips">Mirá también: ${chips}</p>` : ''}
  </section>
  ${relacionados.length ? `<section class="otros"><h2>Más productos</h2><div class="grilla">${relacionados.map((x) => tarjetaHtml(x, whatsapp)).join('')}</div></section>` : ''}
  ${p.agotado ? '' : `<div class="pedir-fijo"><div><b>${precioTxt || 'Consultá'}</b><span>Llega hoy si pedís antes de las 18 h</span></div><a class="btn" href="${wa}" target="_blank" rel="noopener">${WA_SVG}<span>Pedir</span></a></div>`}`;
  return marco({ titulo, desc, url, img, tipo: 'product', ld: [ld, migas], cuerpo, whatsapp, msg, productos, fijo: !p.agotado });
}

// ---------- Colección ----------
function coleccion(slug, { base, productos, whatsapp }) {
  const c = COLECCIONES.find((x) => x.slug === slug);
  if (!c) return null;
  const lista = productos.filter(c.filtro).sort((a, b) => !!a.agotado - !!b.agotado);
  if (!lista.length) return null;
  const url = `${base}/${c.slug}`;
  const conPrecio = lista.filter((p) => p.precio > 0 && !p.agotado).map((p) => p.precio);
  const desde = conPrecio.length ? ` Desde ${peso.format(Math.min(...conPrecio))}.` : '';
  const desc = corta(c.intro + desde, 158);
  const img = abs(base, (lista.find((p) => p.imagen) || {}).imagen);
  const msg = `Hola ${NOMBRE}! Quería consultar por ${c.nombre}. ¿Me lo pueden mandar hoy? Mi zona es: `;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: c.h1, url, description: desc,
      mainEntity: { '@type': 'ItemList', itemListElement: lista.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${base}/p/${p.slug}`, name: bonito(p.nombre) })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: base + '/' },
      { '@type': 'ListItem', position: 2, name: c.nombre, item: url }] }];
  if (c.faq) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const bloques = c.bloques ? c.bloques(lista) : [];
  const bloquesHtml = bloques.map(([h, t]) => `<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join('');
  const faqHtml = c.faq ? `<section class="col-texto"><h2>Preguntas frecuentes sobre ${esc(c.nombre.toLowerCase())}</h2>${c.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</section>` : '';
  const otras = coleccionesCon(productos).filter((x) => x.slug !== c.slug).map((x) => `<a class="chip" href="/${x.slug}">${esc(x.nombre)}</a>`).join('');
  const guiasRel = GUIAS.filter((g) => g.enlaces.some(([, h]) => h === '/' + c.slug)).map((g) => `<a class="chip" href="/guias/${g.slug}">${esc(g.h1)}</a>`).join('');
  const cuerpo = `  <nav class="migas" aria-label="Ruta"><a href="/">Inicio</a> › <span>${esc(c.nombre)}</span></nav>
  <header class="col-cab">
    <h1>${esc(c.h1)}</h1>
    <p>${esc(c.intro)}${esc(desde)}</p>
    <a class="btn negro" href="${esc(waLink(whatsapp, msg))}" target="_blank" rel="noopener">${WA_SVG}Pedir por WhatsApp</a>
  </header>
  <section class="col-prod"><h2 class="sr">${lista.length} productos</h2><div class="grilla">${lista.map((p) => tarjetaHtml(p, whatsapp)).join('')}</div></section>
  <section class="col-texto">
    <h2>Sobre ${esc(c.nombre)} en ${NOMBRE}</h2>
    ${c.texto.map((t) => `<p>${esc(t)}</p>`).join('\n    ')}
    ${bloquesHtml}
    ${guiasRel ? `<p class="chips">Guías: ${guiasRel}</p>` : ''}
    ${otras ? `<p class="chips">Mirá también: ${otras}</p>` : ''}
  </section>
  ${faqHtml}`;
  return marco({ titulo: conMarca(c.titulo), desc, url, img, tipo: 'website', ld, cuerpo, whatsapp, msg, productos });
}

// ---------- Guías ----------
function guias({ base, productos, whatsapp }) {
  const url = `${base}/guias`;
  const titulo = `Guías de perfumes y vapes | ${NOMBRE}`;
  const desc = 'Guías para elegir bien: cómo regalar un perfume, perfumes árabes, diferencia entre EDT y EDP, cuánto dura un vape descartable y más.';
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Guías', url, description: desc,
    mainEntity: { '@type': 'ItemList', itemListElement: GUIAS.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${base}/guias/${g.slug}`, name: g.h1 })) } },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Inicio', item: base + '/' }, { '@type': 'ListItem', position: 2, name: 'Guías', item: url }] }];
  const cuerpo = `  <nav class="migas" aria-label="Ruta"><a href="/">Inicio</a> › <span>Guías</span></nav>
  <header class="col-cab"><h1>Guías para elegir bien</h1><p>${esc(desc)}</p></header>
  <section class="guias-lista">${GUIAS.map((g) => `<a class="guia-card" href="/guias/${g.slug}"><b>${esc(g.h1)}</b><span>${esc(g.resumen)}</span><i>Leer guía →</i></a>`).join('')}</section>`;
  return marco({ titulo, desc, url, img: base + '/img/logo.png', tipo: 'website', ld, cuerpo, whatsapp, msg: 'Hola Coco Store! Quería hacer una consulta. ', productos });
}

function guia(slug, { base, productos, whatsapp }) {
  const g = GUIAS.find((x) => x.slug === slug);
  if (!g) return null;
  const url = `${base}/guias/${g.slug}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.desc, inLanguage: 'es-AR', mainEntityOfPage: url,
    datePublished: FECHA_GUIAS, dateModified: FECHA_GUIAS, image: [base + '/img/logo.png'],
    author: { '@type': 'Organization', name: NOMBRE, url: base + '/' },
    publisher: { '@type': 'Organization', name: NOMBRE, logo: { '@type': 'ImageObject', url: base + '/img/icono-512.png' } } },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Inicio', item: base + '/' }, { '@type': 'ListItem', position: 2, name: 'Guías', item: base + '/guias' },
    { '@type': 'ListItem', position: 3, name: g.h1, item: url }] }];
  const otras = GUIAS.filter((x) => x.slug !== g.slug).slice(0, 4).map((x) => `<a class="chip" href="/guias/${x.slug}">${esc(x.h1)}</a>`).join('');
  const cuerpo = `  <nav class="migas" aria-label="Ruta"><a href="/">Inicio</a> › <a href="/guias">Guías</a> › <span>${esc(g.h1)}</span></nav>
  <article class="articulo">
    <h1>${esc(g.h1)}</h1>
    <p class="fecha">Por ${NOMBRE} · <time datetime="${FECHA_GUIAS}">14 de diciembre de 2026</time></p>
    <p class="resumen">${esc(g.resumen)}</p>
    ${g.secciones.map((s) => `<h2>${esc(s.h2)}</h2>${s.p.map((t) => `<p>${esc(t)}</p>`).join('')}`).join('\n    ')}
    <aside class="art-cta"><b>¿Querés verlos?</b><div class="chips">${g.enlaces.map(([t, h]) => `<a class="chip" href="${esc(h)}">${esc(t)}</a>`).join('')}</div>
      <a class="btn negro" href="${esc(waLink(whatsapp, 'Hola Coco Store! Leí la guía "' + g.h1 + '" y quería consultar. '))}" target="_blank" rel="noopener">${WA_SVG}Consultar por WhatsApp</a></aside>
    <p class="chips">Más guías: ${otras}</p>
  </article>`;
  return marco({ titulo: conMarca(g.titulo), desc: corta(g.desc, 158), url, img: base + '/img/logo.png', tipo: 'article', ld, cuerpo, whatsapp, msg: 'Hola Coco Store! Quería hacer una consulta. ', productos });
}

function noEncontrado() {
  return `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex"><title>Página no encontrada | ${NOMBRE}</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/producto.css"></head>
<body><main class="wrap" style="padding-block:60px;text-align:center"><h1>No encontramos esa página</h1><p style="margin:12px 0 24px">Puede que el producto ya no esté disponible.</p><a class="btn negro" href="/">Ver la tienda</a></main></body></html>`;
}

function sitemap(base, productos) {
  const f = (t) => new Date(t || Date.now()).toISOString().slice(0, 10);
  const ultimo = f(Math.max(0, ...productos.map((p) => p.creado || 0)));
  const imagen = (p) => (p.imagen ? `<image:image><image:loc>${esc(abs(base, p.imagen))}</image:loc><image:title>${esc(altDe(p))}</image:title></image:image>` : '');
  const u = [`<url><loc>${base}/</loc><lastmod>${ultimo}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    ...coleccionesCon(productos).map((c) => `<url><loc>${base}/${c.slug}</loc><lastmod>${ultimo}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`),
    `<url><loc>${base}/guias</loc><lastmod>${FECHA_GUIAS}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
    ...GUIAS.map((g) => `<url><loc>${base}/guias/${g.slug}</loc><lastmod>${FECHA_GUIAS}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`),
    ...productos.map((p) => `<url><loc>${esc(base + '/p/' + p.slug)}</loc><lastmod>${f(p.creado)}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority>${imagen(p)}</url>`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${u.join('\n')}\n</urlset>\n`;
}

// ---------- Feed de Google Merchant Center (Google Shopping) ----------
// Solo perfumes: Google Shopping prohíbe cigarrillos electrónicos, vapes y líquidos (política de productos de tabaco).
// Merchant Center lo descarga solo desde /google-merchant.xml, así que los cambios del panel se pasan sin hacer nada.
const enFeed = (p) => p.categoria === 'Perfumes' && p.precio > 0 && p.imagen;

function merchantFeed(base, productos) {
  const items = productos.filter(enFeed).map((p) => {
    const nombre = limpio(p.nombre), brand = marcaDe(nombre);
    const titulo = /perfume/i.test(nombre) ? nombre : `Perfume ${nombre}${brand !== NOMBRE && !nombre.toLowerCase().includes(brand.toLowerCase()) ? ' – ' + brand : ''}`;
    const desc = `${titulo}. Perfume original importado, sellado en su caja. Envío en el día en CABA y GBA y envíos a todo el país. ${NOMBRE}.`;
    const campos = [
      ['g:id', p.id], ['title', titulo.slice(0, 150)], ['description', desc], ['link', `${base}/p/${p.slug}`],
      ['g:image_link', abs(base, p.imagen)], ['g:availability', p.agotado ? 'out_of_stock' : 'in_stock'],
      ['g:price', `${Math.round(p.precio)}.00 ARS`], ['g:brand', brand], ['g:condition', 'new'],
      ['g:identifier_exists', 'no'], ['g:google_product_category', '479'], ['g:product_type', 'Perfumes'],
    ];
    return `<item>\n${campos.map(([k, v]) => `  <${k}>${esc(v)}</${k}>`).join('\n')}\n</item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${NOMBRE}</title>
<link>${base}/</link>
<description>Perfumes importados originales</description>
${items.join('\n')}
</channel>
</rss>
`;
}

const robots = (base) => `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /gestion\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`;

module.exports = { conSlugs, home, producto, coleccion, guias, guia, COLECCIONES, GUIAS, noEncontrado, sitemap, robots, merchantFeed };
