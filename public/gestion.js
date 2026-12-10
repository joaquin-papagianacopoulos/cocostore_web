// Coco Gestión: ventas, stock (depósito y local), clientes, gastos y compras.
// Todo se carga una vez y se muestra al instante; cada acción se guarda en el servidor (/api/g).
const CAT_PRODUCTO = ['Descartables', 'Recargables', 'Pods', 'Líquidos', 'Perfumes', 'Otros'];
const CAT_GASTO = ['Alquiler', 'Envíos', 'Publicidad', 'Sueldos', 'Servicios', 'Impuestos', 'Insumos', 'Otros'];
const PAGOS = ['Efectivo', 'Transferencia', 'Mercado Pago', 'Tarjeta'];
const TZ = 'America/Argentina/Buenos_Aires';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n || 0));
const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const num = (v) => { v = Number(String(v).replace(',', '.')); return Number.isFinite(v) ? v : 0; };

// ---------- Fechas (siempre hora de Argentina, como guarda el servidor) ----------
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
const addDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
const fechaLarga = (f) => new Date(f + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
const fechaCorta = (f) => { const h = hoy(); return f === h ? 'Hoy' : f === addDias(h, -1) ? 'Ayer' : fechaLarga(f); };
const hora = (ts) => new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
const nombreMes = (m) => new Date(m + '-15T12:00:00').toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
function rango(per) {
  const h = hoy();
  if (per === 'hoy') return [h, h];
  if (per === 'semana') return [addDias(h, -((new Date(h + 'T12:00:00').getDay() + 6) % 7)), h];
  if (per === 'mes') return [h.slice(0, 7) + '-01', h];
  return ['0000-00-00', '9999-99-99'];
}

// ---------- Íconos ----------
const I = {
  inicio: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', vender: '<path d="M6 6h15l-2 9H8L6 3H3M9 20a1 1 0 100-2 1 1 0 000 2zM18 20a1 1 0 100-2 1 1 0 000 2z"/>',
  local: '<path d="M3 9l1.5-5h15L21 9M3 9h18M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M5 12v8h14v-8M10 20v-5h4v5"/>',
  stock: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>', clientes: '<path d="M16 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 20v-2a4 4 0 00-3-3.9M16 3.1a3.5 3.5 0 010 6.8"/>',
  gastos: '<path d="M3 7h18v12H3zM3 7l3-4h12l3 4M16 13h2"/>', mas: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', atras: '<path d="M15 5l-7 7 7 7"/>', sig: '<path d="M9 5l7 7-7 7"/>', mover: '<path d="M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4"/>',
};
const ico = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

// ---------- Estado ----------
let token = ''; try { token = localStorage.getItem('cocoGTok') || ''; } catch {}
let D = null; // todos los datos
let ocupado = false, pendientes = 0, ultimoAjuste = Date.now();
const ui = {
  tab: 'inicio', per: 'hoy', q: '', cat: '', bajo: false, soloLoc: false, cq: '', cfil: 'todos', mes: hoy().slice(0, 7), lsub: 'vender', lper: 'hoy',
  carros: { online: [], local: [] }, cli: { online: null, local: null }, desc: { online: '', local: '' }, carroAb: false,
  sel: { pago: 'Efectivo', gcat: 'Alquiler', gpago: 'Efectivo', cpago: 'Efectivo', clugar: 'dep', mde: 'dep' }, compra: [],
};
const TABS = [['inicio', 'Inicio'], ['vender', 'Vender'], ['local', 'Local'], ['stock', 'Stock'], ['clientes', 'Clientes'], ['gastos', 'Gastos']];

// ---------- Servidor ----------
async function api(path, method = 'GET', body) {
  const r = await fetch('/api/g' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { salir(); throw new Error(d.error || 'Ingresá de nuevo'); }
  if (!r.ok) throw new Error(d.error || 'Algo salió mal');
  if (d.datos) D = d.datos;
  return d.r;
}
async function hacer(fn) { // evita doble toque y muestra los errores
  if (ocupado) return; ocupado = true;
  try { return await fn(); } catch (e) { toast(e.message, { mal: true }); } finally { ocupado = false; }
}
let tToast;
function toast(txt, o = {}) {
  const t = $('#toast'); clearTimeout(tToast);
  t.className = 'toast' + (o.mal ? ' mal' : '');
  t.innerHTML = `<span>${esc(txt)}</span>${o.acc ? `<button data-a="toast-acc">${esc(o.acc)}</button>` : ''}`;
  t.hidden = false; toast.fn = o.fn;
  tToast = setTimeout(() => { t.hidden = true; }, o.mal ? 5000 : 7000);
}

// ---------- Ingreso ----------
function mostrarApp(ok) { $('#login').hidden = ok; $('#app').hidden = !ok; if (!ok) $('#clave').focus(); }
function salir() { token = ''; D = null; try { localStorage.removeItem('cocoGTok'); } catch {} mostrarApp(false); }
async function iniciar() {
  if (!token) return mostrarApp(false);
  try { await api(''); mostrarApp(true); render(); } catch { mostrarApp(false); }
}
$('#f-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('#login-msg'); m.textContent = ''; m.className = 'msg';
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('#clave').value }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'No se pudo entrar');
    token = d.token; try { localStorage.setItem('cocoGTok', token); } catch {}
    $('#clave').value = ''; await iniciar();
  } catch (err) { m.textContent = err.message; m.className = 'msg mal'; }
});

// ---------- Cálculos ----------
const item = (id) => D.items.find((i) => i.id === id);
const stockDe = (it, canal) => (canal === 'local' ? it.loc : it.dep) || 0;
const totalStock = (it) => (it.dep || 0) + (it.loc || 0);
const esBajo = (it) => it.minimo > 0 && totalStock(it) <= it.minimo;
const canalActual = () => (ui.tab === 'local' ? 'local' : 'online');
function stats(desde, hasta) {
  const vs = D.ventas.filter((v) => !v.anulada && v.fecha >= desde && v.fecha <= hasta);
  let total = 0, costo = 0, online = 0, local = 0, sinCosto = false;
  for (const v of vs) {
    total += v.total; v.canal === 'local' ? (local += v.total) : (online += v.total);
    for (const l of v.items) { costo += l.cant * l.costo; if (!l.costo) sinCosto = true; }
  }
  const gasto = D.gastos.filter((g) => g.tipo === 'gasto' && g.fecha >= desde && g.fecha <= hasta).reduce((a, g) => a + g.monto, 0);
  return { vs, total, costo, ganancia: total - costo, gasto, resultado: total - costo - gasto, online, local, sinCosto };
}
function datosCliente(c) {
  const vs = D.ventas.filter((v) => !v.anulada && v.clienteId === c.id);
  const total = vs.reduce((a, v) => a + v.total, 0), ultima = vs.reduce((a, v) => (v.fecha > a ? v.fecha : a), '');
  return { vs, n: vs.length, total, ultima, dias: ultima ? diasEntre(ultima, hoy()) : null };
}
const waLink = (tel) => {
  let d = String(tel || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!d) return '';
  if (!d.startsWith('54')) d = '549' + d; else if (!d.startsWith('549') && d.length <= 12) d = '549' + d.slice(2);
  return 'https://wa.me/' + d;
};
const resumenItems = (v) => v.items.map((l) => `${l.cant > 1 ? l.cant + '× ' : ''}${l.nombre}`).join(', ');

// ---------- Pantallas ----------
const nav = () => {
  $('#nav').innerHTML = '<div class="marca"><img src="/img/logo.png" alt="Coco Store"></div>' +
    TABS.map(([k, n]) => `<button data-a="tab" data-v="${k}" class="${ui.tab === k ? 'on' : ''}">${ico(k)}<span>${n}</span></button>`).join('');
};
function render() {
  nav();
  $('#vista').innerHTML = ({ inicio: vInicio, vender: () => vCaja('online'), local: vLocal, stock: vStock, clientes: vClientes, gastos: vGastos })[ui.tab]();
}
function ir(tab) { ui.tab = tab; ui.q = ''; ui.cat = ''; ui.cq = ''; ui.carroAb = false; render(); window.scrollTo(0, 0); }
const vacio = (t, s, btn) => `<div class="vacio"><b>${t}</b>${s}${btn || ''}</div>`;
const chipsSel = (k, lista, actual) => `<div class="chips junta">${lista.map((x) => `<button type="button" class="chip ${actual === x ? 'on' : ''}" data-a="sel" data-k="${k}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;

// ----- Inicio -----
function vInicio() {
  const [d, h] = rango(ui.per), s = stats(d, h);
  const bajos = D.items.filter(esBajo);
  const contactar = D.clientes.filter((c) => c.seguimiento && c.seguimiento.fecha <= hoy()).sort((a, b) => a.seguimiento.fecha.localeCompare(b.seguimiento.fecha));
  const dias = Array.from({ length: 14 }, (_, i) => addDias(hoy(), i - 13));
  const porDia = dias.map((f) => D.ventas.filter((v) => !v.anulada && v.fecha === f).reduce((a, v) => a + v.total, 0));
  const max = Math.max(...porDia, 1);
  const per = [['hoy', 'Hoy'], ['semana', 'Esta semana'], ['mes', 'Este mes'], ['todo', 'Todo']];
  return `<div class="cab"><div><h1>Inicio</h1><small style="text-transform:capitalize">${fechaLarga(hoy())}</small></div></div>
  <div class="grid g2 g4" style="margin-bottom:14px">
    <button class="btn rojo" data-a="tab" data-v="vender">${ico('vender')} Vender</button>
    <button class="btn negro" data-a="local-vender">${ico('local')} Vender en Local</button>
    <button class="btn" data-a="s-gasto">${ico('gastos')} Anotar gasto</button>
    <button class="btn" data-a="s-cliente">${ico('clientes')} Nuevo cliente</button>
  </div>
  <div class="chips">${per.map(([k, n]) => `<button class="chip ${ui.per === k ? 'on' : ''}" data-a="per" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="grid g2 g4">
    <div class="kpi dest"><span>Ventas</span><b>${peso(s.total)}</b><small>${s.vs.length} venta${s.vs.length === 1 ? '' : 's'}</small></div>
    <div class="kpi"><span>Ganancia (ventas − costo)</span><b>${peso(s.ganancia)}</b><small>${s.sinCosto ? 'Faltan costos en algunos productos' : 'Costo de lo vendido ' + peso(s.costo)}</small></div>
    <div class="kpi"><span>Gastos</span><b>${peso(s.gasto)}</b><small>Sin contar compras de mercadería</small></div>
    <div class="kpi"><span>Resultado</span><b class="${s.resultado < 0 ? 'neg' : 'pos'}">${peso(s.resultado)}</b><small>Ganancia − gastos</small></div>
  </div>
  <div class="grid g2" style="margin-top:10px">
    <div class="kpi"><span>Tienda online / envíos</span><b>${peso(s.online)}</b></div>
    <div class="kpi"><span>Local</span><b>${peso(s.local)}</b></div>
  </div>
  <h2>Últimos 14 días</h2>
  <div class="card"><div class="barras">${porDia.map((v, i) => `<div class="${i === 13 ? 'hoy' : ''}" title="${peso(v)}"><i style="height:${Math.max(2, (v / max) * 100)}%"></i>${dias[i].slice(8)}</div>`).join('')}</div></div>
  ${bajos.length ? `<h2>Stock bajo (${bajos.length})</h2><div class="lista">${bajos.slice(0, 8).map((it) => `<button class="fila" data-a="s-item" data-id="${it.id}"><div class="txt"><b>${esc(it.nombre)}</b><small>Depósito ${it.dep || 0} · Local ${it.loc || 0} · mínimo ${it.minimo}</small></div><span class="stock ${totalStock(it) <= 0 ? 'cero' : 'bajo'}">${totalStock(it)}</span></button>`).join('')}</div>` : ''}
  ${contactar.length ? `<h2>Clientes para contactar (${contactar.length})</h2><div class="lista">${contactar.slice(0, 8).map((c) => `<button class="fila" data-a="s-cliente" data-id="${c.id}"><div class="avatar">${esc(c.nombre[0].toUpperCase())}</div><div class="txt"><b>${esc(c.nombre)}</b><small>${esc(c.seguimiento.nota || 'Seguimiento')} · ${fechaCorta(c.seguimiento.fecha)}</small></div></button>`).join('')}</div>` : ''}
  <h2>Ventas</h2>${listaVentas(s.vs.slice(0, 40))}
  <div class="acciones" style="margin-top:26px"><button class="btn" data-a="backup">Descargar copia de seguridad</button><button class="btn fantasma" data-a="salir">Cerrar sesión</button></div>`;
}
function listaVentas(vs) {
  if (!vs.length) return vacio('Todavía no hay ventas', 'Cuando cargues una aparece acá.');
  return `<div class="lista">${vs.map((v) => `<button class="fila" data-a="s-venta" data-id="${v.id}"><div class="txt"><b>${esc(resumenItems(v))}</b><small>#${v.num} · ${fechaCorta(v.fecha)} ${hora(v.ts)} · ${v.canal === 'local' ? 'Local' : 'Online'} · ${esc(v.pago)}${v.cliente ? ' · ' + esc(v.cliente) : ''}</small></div><div class="der">${peso(v.total)}</div></button>`).join('')}</div>`;
}

// ----- Caja (Vender online / Vender en el Local) -----
function vCaja(canal) {
  const cats = [...new Set(D.items.map((i) => i.categoria))];
  const c = ui.carros[canal], n = c.reduce((a, l) => a + l.cant, 0);
  return `${canal === 'online' ? `<div class="cab"><div><h1>Vender</h1><small>Tienda online y envíos · descuenta del depósito</small></div></div>` : ''}
  <div class="caja">
    <div>
      <div class="buscar">${ico('buscar')}<input data-i="q" value="${esc(ui.q)}" placeholder="Buscar producto…" autocomplete="off" enterkeyhint="search"></div>
      <div class="chips"><button class="chip ${ui.cat ? '' : 'on'}" data-a="cat" data-v="">Todos</button>${cats.map((k) => `<button class="chip ${ui.cat === k ? 'on' : ''}" data-a="cat" data-v="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <div id="lista">${listaCaja(canal)}</div>
    </div>
    <section id="carro" class="carro ${ui.carroAb ? 'abierto' : ''}">${htmlCarro(canal)}</section>
  </div>
  <div class="barra-carro" id="barra-carro" ${n ? '' : 'hidden'}><button data-a="carro-abrir"><span id="bc-n">Ver carrito · ${n}</span><span id="bc-t">${peso(totalCarro(canal))}</span></button></div>`;
}
function listaCaja(canal) {
  const q = sinTildes(ui.q), c = ui.carros[canal];
  let l = D.items.filter((i) => (!q || sinTildes(i.nombre).includes(q)) && (!ui.cat || i.categoria === ui.cat));
  if (!D.items.length) return vacio('Todavía no cargaste productos', 'Traé los de la tienda o creá uno nuevo.', '<br><button class="btn rojo" data-a="importar">Traer productos de la tienda</button>');
  if (!l.length) return vacio('No encontré nada', 'Probá con otra palabra.');
  l = l.sort((a, b) => (stockDe(b, canal) > 0) - (stockDe(a, canal) > 0) || a.nombre.localeCompare(b.nombre));
  return `<div class="lista">${l.slice(0, 120).map((it) => {
    const en = c.find((x) => x.id === it.id), st = stockDe(it, canal);
    return `<button class="fila" data-a="add" data-id="${it.id}"><div class="txt"><b>${esc(it.nombre)}</b><small>${peso(it.precio)}</small></div>${en ? `<span class="en-carro">×${en.cant}</span>` : ''}<span class="stock ${st <= 0 ? 'cero' : it.minimo > 0 && st <= it.minimo ? 'bajo' : ''}">${st}</span></button>`;
  }).join('')}</div>${l.length > 120 ? '<p class="suave" style="text-align:center;margin-top:8px">Escribí en el buscador para ver el resto</p>' : ''}`;
}
const totalCarro = (canal) => Math.max(0, ui.carros[canal].reduce((a, l) => a + l.cant * l.precio, 0) - num(ui.desc[canal]));
function htmlCarro(canal) {
  const c = ui.carros[canal], cli = D.clientes.find((x) => x.id === ui.cli[canal]);
  return `<div class="cab-carro"><h2 style="margin:0">Venta${canal === 'local' ? ' en el Local' : ''}</h2><button class="btn chico cerrar" data-a="carro-cerrar">Seguir cargando</button></div>
  ${c.length ? c.map((l) => { const it = item(l.id); return `<div class="linea"><div class="nom">${esc(it ? it.nombre : '?')}</div>
    <div class="paso"><button data-a="menos" data-id="${l.id}" aria-label="Quitar uno">${ico('menos')}</button><b>${l.cant}</b><button data-a="mas" data-id="${l.id}" aria-label="Sumar uno">${ico('mas')}</button></div>
    <div class="precio">$<input data-i="precio" data-id="${l.id}" type="number" inputmode="decimal" min="0" value="${l.precio}"></div><div class="sub" data-sub="${l.id}">${peso(l.cant * l.precio)}</div></div>`; }).join('')
    : vacio('Carrito vacío', 'Tocá un producto para sumarlo.')}
  ${c.length ? `<label class="campo" style="margin-top:10px">Descuento ($)<input data-i="desc" type="number" inputmode="decimal" min="0" placeholder="0" value="${esc(ui.desc[canal])}"></label>
  <div class="suave" style="margin-bottom:4px;font-weight:700">Forma de pago</div>${chipsSel('pago', PAGOS, ui.sel.pago)}
  <button class="btn" style="width:100%;margin-bottom:8px" data-a="s-elegir-cliente">${ico('clientes')} ${cli ? esc(cli.nombre) : 'Agregar cliente (opcional)'}</button>
  <div id="tot">${htmlTot(canal)}</div>
  <button class="btn fantasma chico" style="margin-top:6px;align-self:center" data-a="vaciar">Vaciar carrito</button>` : ''}`;
}
function htmlTot(canal) {
  const sub = ui.carros[canal].reduce((a, l) => a + l.cant * l.precio, 0), d = Math.min(sub, Math.max(0, num(ui.desc[canal])));
  return `${d ? `<div class="total"><span>Subtotal</span><span>${peso(sub)}</span></div><div class="total"><span>Descuento</span><span>− ${peso(d)}</span></div>` : ''}
  <div class="total fin"><span>Total</span><span>${peso(sub - d)}</span></div>
  <button class="btn rojo grande" data-a="cobrar">Cobrar ${peso(sub - d)}</button>`;
}
function actCarro(canal, completo = true) {
  const c = ui.carros[canal], n = c.reduce((a, l) => a + l.cant, 0);
  if (completo) { $('#carro').innerHTML = htmlCarro(canal); $('#carro').classList.toggle('abierto', ui.carroAb); } else $('#tot').innerHTML = htmlTot(canal);
  const b = $('#barra-carro'); b.hidden = !n; $('#bc-n').textContent = `Ver carrito · ${n}`; $('#bc-t').textContent = peso(totalCarro(canal));
  $('#lista').innerHTML = listaCaja(canal);
}

// ----- Local -----
function vLocal() {
  const sub = [['vender', 'Vender'], ['stock', 'Stock'], ['ventas', 'Ventas']];
  return `<div class="cab"><div><h1>Local</h1><small>Stock y ventas del local</small></div></div>
  <div class="seg">${sub.map(([k, n]) => `<button class="${ui.lsub === k ? 'on' : ''}" data-a="lsub" data-v="${k}">${n}</button>`).join('')}</div>
  ${ui.lsub === 'vender' ? vCaja('local') : ui.lsub === 'stock' ? vLocalStock() : vLocalVentas()}`;
}
function vLocalStock() {
  const u = D.items.reduce((a, i) => a + Math.max(0, i.loc || 0), 0), valor = D.items.reduce((a, i) => a + Math.max(0, i.loc || 0) * i.precio, 0);
  const cats = [...new Set(D.items.map((i) => i.categoria))];
  return `<div class="grid g2" style="margin-bottom:12px"><div class="kpi"><span>Unidades en el Local</span><b>${u}</b></div><div class="kpi"><span>Valor a precio de venta</span><b>${peso(valor)}</b></div></div>
  <div class="buscar">${ico('buscar')}<input data-i="q" value="${esc(ui.q)}" placeholder="Buscar producto…" autocomplete="off"></div>
  <div class="chips"><button class="chip rojo ${ui.soloLoc ? 'on' : ''}" data-a="solo-loc">Solo los que hay en el Local</button>${cats.map((k) => `<button class="chip ${ui.cat === k ? 'on' : ''}" data-a="cat" data-v="${esc(k)}">${esc(k)}</button>`).join('')}</div>
  <p class="suave" style="margin:0 2px 8px">Tocá el número para escribir la cantidad exacta que contás en el local.</p>
  <div id="lista">${listaLocalStock()}</div>`;
}
function listaLocalStock() {
  const q = sinTildes(ui.q);
  const l = D.items.filter((i) => (!q || sinTildes(i.nombre).includes(q)) && (!ui.cat || i.categoria === ui.cat) && (!ui.soloLoc || (i.loc || 0) !== 0)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (!D.items.length) return vacio('Todavía no cargaste productos', 'Traé los de la tienda o creá uno nuevo.', '<br><button class="btn rojo" data-a="importar">Traer productos de la tienda</button>');
  if (!l.length) return vacio('No hay productos acá', ui.soloLoc ? 'Sacá el filtro para ver todos y sumarles stock.' : 'Probá con otra palabra.');
  return `<div class="lista">${l.slice(0, 150).map((it) => `<div class="fila"><div class="txt"><b>${esc(it.nombre)}</b><small>Depósito: ${it.dep || 0}</small></div>
    <button class="btn chico" data-a="s-mover" data-id="${it.id}" data-v="dep" aria-label="Pasar del depósito al local" style="padding:0 10px">${ico('mover')}</button>
    <div class="paso"><button data-a="loc-menos" data-id="${it.id}" aria-label="Restar">${ico('menos')}</button><b class="tocar ${(it.loc || 0) < 0 ? 'neg' : ''}" data-a="s-conteo" data-id="${it.id}" data-n="${it.id}">${it.loc || 0}</b><button data-a="loc-mas" data-id="${it.id}" aria-label="Sumar">${ico('mas')}</button></div></div>`).join('')}</div>`;
}
function vLocalVentas() {
  const [d, h] = rango(ui.lper), vs = D.ventas.filter((v) => v.canal === 'local' && !v.anulada && v.fecha >= d && v.fecha <= h);
  const total = vs.reduce((a, v) => a + v.total, 0), ganancia = vs.reduce((a, v) => a + v.items.reduce((x, l) => x + l.cant * (l.precio - l.costo), 0) - v.descuento, 0);
  const por = PAGOS.map((p) => [p, vs.filter((v) => v.pago === p).reduce((a, v) => a + v.total, 0)]).filter((x) => x[1]);
  const per = [['hoy', 'Hoy'], ['semana', 'Esta semana'], ['mes', 'Este mes']];
  return `<div class="chips">${per.map(([k, n]) => `<button class="chip ${ui.lper === k ? 'on' : ''}" data-a="lper" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="grid g2"><div class="kpi dest"><span>Vendido en el Local</span><b>${peso(total)}</b><small>${vs.length} venta${vs.length === 1 ? '' : 's'}</small></div><div class="kpi"><span>Ganancia</span><b>${peso(ganancia)}</b></div></div>
  ${por.length ? `<h2>Cómo te pagaron</h2><div class="lista">${por.map(([p, t]) => `<div class="fila"><div class="txt"><b>${p}</b></div><div class="der">${peso(t)}</div></div>`).join('')}</div>` : ''}
  <h2>Ventas del Local</h2>${listaVentas(vs.slice(0, 60))}`;
}

// ----- Stock -----
function vStock() {
  const cats = [...new Set(D.items.map((i) => i.categoria))];
  const bajos = D.items.filter(esBajo).length, valor = D.items.reduce((a, i) => a + Math.max(0, totalStock(i)) * (i.costo || 0), 0);
  return `<div class="cab"><div><h1>Stock</h1><small>${D.items.length} productos</small></div><div style="display:flex;gap:8px"><button class="btn" data-a="importar">Traer de la tienda</button><button class="btn rojo" data-a="s-item">${ico('mas')} Producto</button></div></div>
  <div class="grid g2" style="margin-bottom:12px"><div class="kpi"><span>Valor del stock (a costo)</span><b>${peso(valor)}</b></div><div class="kpi"><span>Con stock bajo</span><b class="${bajos ? 'neg' : ''}">${bajos}</b></div></div>
  <div class="buscar">${ico('buscar')}<input data-i="q" value="${esc(ui.q)}" placeholder="Buscar producto…" autocomplete="off"></div>
  <div class="chips"><button class="chip rojo ${ui.bajo ? 'on' : ''}" data-a="solo-bajo">Stock bajo</button><button class="chip ${ui.cat ? '' : 'on'}" data-a="cat" data-v="">Todos</button>${cats.map((k) => `<button class="chip ${ui.cat === k ? 'on' : ''}" data-a="cat" data-v="${esc(k)}">${esc(k)}</button>`).join('')}</div>
  <div id="lista">${listaStock()}</div>`;
}
function listaStock() {
  const q = sinTildes(ui.q);
  const l = D.items.filter((i) => (!q || sinTildes(i.nombre).includes(q)) && (!ui.cat || i.categoria === ui.cat) && (!ui.bajo || esBajo(i))).sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (!D.items.length) return vacio('Todavía no cargaste productos', 'Traé de una vez los de tu tienda online y después les cargás el stock.', '<br><button class="btn rojo" data-a="importar">Traer productos de la tienda</button>');
  if (!l.length) return vacio('No encontré nada', 'Probá con otro filtro.');
  return `<div class="lista">${l.slice(0, 200).map((it) => `<button class="fila" data-a="s-item" data-id="${it.id}"><div class="txt"><b>${esc(it.nombre)}</b><small>${peso(it.precio)} · Depósito ${it.dep || 0} · Local ${it.loc || 0}${it.costo ? '' : ' · <span class="neg">sin costo</span>'}</small></div><span class="stock ${totalStock(it) <= 0 ? 'cero' : esBajo(it) ? 'bajo' : ''}">${totalStock(it)}</span></button>`).join('')}</div>`;
}

// ----- Clientes (CRM) -----
function etiquetas(c, k) {
  const t = [];
  if (!k.n) t.push('<span class="etq">Sin compras</span>');
  else { t.push(k.n >= 5 ? '<span class="etq v">VIP</span>' : k.n >= 2 ? '<span class="etq v">Frecuente</span>' : '<span class="etq">Nuevo</span>'); if (k.dias >= 45) t.push('<span class="etq a">Hace tiempo</span>'); }
  if (c.seguimiento && c.seguimiento.fecha <= hoy()) t.push('<span class="etq r">Contactar</span>');
  return t.join('');
}
function vClientes() {
  const f = [['todos', 'Todos'], ['contactar', 'Para contactar'], ['mejores', 'Mejores'], ['inactivos', 'Hace tiempo no compran']];
  return `<div class="cab"><div><h1>Clientes</h1><small>${D.clientes.length} cliente${D.clientes.length === 1 ? '' : 's'}</small></div><button class="btn rojo" data-a="s-cliente">${ico('mas')} Cliente</button></div>
  <div class="buscar">${ico('buscar')}<input data-i="cq" value="${esc(ui.cq)}" placeholder="Buscar por nombre o teléfono…" autocomplete="off"></div>
  <div class="chips">${f.map(([k, n]) => `<button class="chip ${ui.cfil === k ? 'on' : ''}" data-a="cfil" data-v="${k}">${n}</button>`).join('')}</div>
  <div id="lista">${listaClientes()}</div>`;
}
function listaClientes() {
  const q = sinTildes(ui.cq), h = hoy();
  let l = D.clientes.map((c) => ({ c, k: datosCliente(c) })).filter(({ c }) => !q || sinTildes(c.nombre + ' ' + c.tel + ' ' + c.instagram).includes(q));
  if (ui.cfil === 'contactar') l = l.filter(({ c }) => c.seguimiento && c.seguimiento.fecha <= h).sort((a, b) => a.c.seguimiento.fecha.localeCompare(b.c.seguimiento.fecha));
  else if (ui.cfil === 'mejores') l = l.filter(({ k }) => k.n).sort((a, b) => b.k.total - a.k.total);
  else if (ui.cfil === 'inactivos') l = l.filter(({ k }) => k.n && k.dias >= 45).sort((a, b) => b.k.dias - a.k.dias);
  else l.sort((a, b) => (b.k.ultima || String(b.c.creado)).localeCompare(a.k.ultima || String(a.c.creado)) || a.c.nombre.localeCompare(b.c.nombre));
  if (!D.clientes.length) return vacio('Todavía no hay clientes', 'Sumalos acá o directo cuando hagas una venta.', '<br><button class="btn rojo" data-a="s-cliente">Agregar el primero</button>');
  if (!l.length) return vacio('Nadie por acá', 'No hay clientes con ese filtro.');
  return `<div class="lista">${l.map(({ c, k }) => `<div class="fila"><button class="fila" style="padding:0;min-height:0;border:0;flex:1" data-a="s-cliente" data-id="${c.id}"><div class="avatar">${esc(c.nombre[0].toUpperCase())}</div>
    <div class="txt"><b>${esc(c.nombre)} ${etiquetas(c, k)}</b><small>${k.n ? `${k.n} compra${k.n === 1 ? '' : 's'} · ${peso(k.total)} · hace ${k.dias} día${k.dias === 1 ? '' : 's'}` : esc(c.tel || 'Sin teléfono')}</small></div></button>
    ${waLink(c.tel) ? `<a class="btn chico verde" href="${waLink(c.tel)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>`).join('')}</div>`;
}

// ----- Gastos y compras -----
function vGastos() {
  const gs = D.gastos.filter((g) => g.fecha.startsWith(ui.mes)), tG = gs.filter((g) => g.tipo === 'gasto').reduce((a, g) => a + g.monto, 0), tC = gs.filter((g) => g.tipo === 'compra').reduce((a, g) => a + g.monto, 0);
  const porCat = {}; for (const g of gs.filter((x) => x.tipo === 'gasto')) porCat[g.categoria] = (porCat[g.categoria] || 0) + g.monto;
  const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]), mx = cats.length ? cats[0][1] : 1;
  const dias = [...new Set(gs.map((g) => g.fecha))].sort().reverse();
  const esMesActual = ui.mes === hoy().slice(0, 7);
  return `<div class="cab"><h1>Gastos y compras</h1><div class="mes"><button class="btn chico" data-a="mes" data-v="-1" aria-label="Mes anterior">${ico('atras')}</button><b>${nombreMes(ui.mes)}</b><button class="btn chico" data-a="mes" data-v="1" ${esMesActual ? 'disabled' : ''} aria-label="Mes siguiente">${ico('sig')}</button></div></div>
  <div class="grid g2" style="margin-bottom:12px"><button class="btn rojo grande" data-a="s-gasto">${ico('mas')} Gasto</button><button class="btn negro grande" data-a="s-compra">${ico('mas')} Compra de mercadería</button></div>
  <div class="grid g3"><div class="kpi"><span>Gastos</span><b>${peso(tG)}</b></div><div class="kpi"><span>Compras</span><b>${peso(tC)}</b></div><div class="kpi dest"><span>Total salidas</span><b>${peso(tG + tC)}</b></div></div>
  ${cats.length ? `<h2>Gastos por rubro</h2><div class="card">${cats.map(([k, v]) => `<div class="barra-cat"><span>${esc(k)}</span><i style="width:${Math.max(4, v / mx * 100)}%"></i><span>${peso(v)}</span></div>`).join('')}</div>` : ''}
  ${dias.length ? dias.map((f) => `<div class="dia">${fechaCorta(f)}</div><div class="lista">${gs.filter((g) => g.fecha === f).map((g) => `<button class="fila" data-a="s-gasto-det" data-id="${g.id}"><div class="txt"><b>${g.tipo === 'compra' ? 'Compra' + (g.proveedor ? ' · ' + esc(g.proveedor) : '') : esc(g.desc || g.categoria)}</b><small>${g.tipo === 'compra' ? esc(g.items.map((l) => l.cant + '× ' + l.nombre).join(', ')) : esc(g.categoria)} · ${esc(g.pago)}</small></div><div class="der">− ${peso(g.monto)}</div></button>`).join('')}</div>`).join('') : vacio('Sin movimientos este mes', 'Anotá un gasto o una compra con los botones de arriba.')}`;
}

// ---------- Ventanas (hojas) ----------
function hoja(html) { $('#hoja').innerHTML = html; $('#velo').hidden = false; document.body.style.overflow = 'hidden'; setTimeout(() => $('#hoja [autofocus]')?.focus(), 40); }
function cerrarHoja() { $('#velo').hidden = true; $('#hoja').innerHTML = ''; document.body.style.overflow = ''; }
const titulo = (t) => `<h3><span>${t}</span><button type="button" data-a="cerrar" aria-label="Cerrar">${ico('x')}</button></h3>`;

function sVenta(id) {
  const v = D.ventas.find((x) => x.id === id); if (!v) return;
  hoja(`${titulo('Venta #' + v.num)}
  <p class="suave" style="margin-bottom:10px">${fechaCorta(v.fecha)} ${hora(v.ts)} · ${v.canal === 'local' ? 'Local' : 'Tienda online'} · ${esc(v.pago)}${v.cliente ? ' · ' + esc(v.cliente) : ''}</p>
  <div class="lista">${v.items.map((l) => `<div class="fila"><div class="txt"><b>${l.cant}× ${esc(l.nombre)}</b><small>${peso(l.precio)} c/u</small></div><div class="der">${peso(l.cant * l.precio)}</div></div>`).join('')}</div>
  ${v.descuento ? `<div class="total"><span>Descuento</span><span>− ${peso(v.descuento)}</span></div>` : ''}<div class="total fin"><span>Total</span><span>${peso(v.total)}</span></div>
  ${v.anulada ? '<p class="msg mal">Esta venta está anulada</p>' : `<div class="acciones"><button class="btn" data-a="anular" data-id="${v.id}" style="color:var(--rojo)">Anular venta (devuelve el stock)</button></div>`}`);
}
function sItem(id) {
  const it = id ? item(id) : null;
  hoja(`${titulo(it ? 'Producto' : 'Nuevo producto')}<form data-f="item" data-id="${id || ''}">
  <label class="campo">Nombre<input id="i-nombre" value="${esc(it?.nombre)}" required maxlength="120" ${it ? '' : 'autofocus'}></label>
  <label class="campo">Categoría<select id="i-cat">${CAT_PRODUCTO.map((c) => `<option ${(it?.categoria || 'Otros') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
  <div class="dos"><label class="campo">Precio de venta<input id="i-precio" type="number" inputmode="decimal" min="0" value="${it?.precio ?? ''}" placeholder="0"></label>
  <label class="campo">Costo (lo que pagás)<input id="i-costo" type="number" inputmode="decimal" min="0" value="${it?.costo || ''}" placeholder="0"></label></div>
  <div class="dos"><label class="campo">Stock en depósito<input id="i-dep" type="number" inputmode="numeric" value="${it?.dep ?? 0}"></label>
  <label class="campo">Stock en el Local<input id="i-loc" type="number" inputmode="numeric" value="${it?.loc ?? 0}"></label></div>
  <label class="campo">Avisarme cuando queden (o menos)<input id="i-min" type="number" inputmode="numeric" min="0" value="${it?.minimo || ''}" placeholder="0 = no avisar"></label>
  <div class="acciones"><button class="btn rojo grande" type="submit">Guardar</button>
  ${it ? `<button class="btn" type="button" data-a="s-mover" data-id="${it.id}" data-v="dep">${ico('mover')} Mover entre depósito y local</button><button class="btn fantasma" type="button" data-a="borrar-item" data-id="${it.id}">Eliminar producto</button>` : ''}</div></form>`);
}
function sMover(id, de) {
  const it = item(id); ui.sel.mde = de || 'dep';
  hoja(`${titulo('Mover stock')}<p style="font-weight:700;margin-bottom:10px">${esc(it.nombre)}</p>
  <div class="seg" id="mde"><button type="button" class="${ui.sel.mde === 'dep' ? 'on' : ''}" data-a="mde" data-v="dep">Depósito → Local</button><button type="button" class="${ui.sel.mde === 'loc' ? 'on' : ''}" data-a="mde" data-v="loc">Local → Depósito</button></div>
  <p class="suave" style="margin-bottom:8px">Depósito: <b>${it.dep || 0}</b> · Local: <b>${it.loc || 0}</b></p>
  <form data-f="mover" data-id="${id}"><label class="campo mon">Cantidad<input id="m-cant" type="number" inputmode="numeric" min="1" value="1" autofocus></label><button class="btn rojo grande" type="submit">Mover</button></form>`);
  setTimeout(() => $('#m-cant')?.select(), 50);
}
function sConteo(id) {
  const it = item(id);
  hoja(`${titulo('Stock en el Local')}<p style="font-weight:700;margin-bottom:10px">${esc(it.nombre)}</p>
  <form data-f="conteo" data-id="${id}"><label class="campo mon">¿Cuántos hay?<input id="c-n" type="number" inputmode="numeric" value="${it.loc || 0}" autofocus></label><button class="btn rojo grande" type="submit">Guardar</button></form>`);
  setTimeout(() => $('#c-n')?.select(), 50);
}
function sCliente(id) {
  const c = id ? D.clientes.find((x) => x.id === id) : null, k = c ? datosCliente(c) : null, wa = c ? waLink(c.tel) : '';
  hoja(`${titulo(c ? esc(c.nombre) : 'Nuevo cliente')}
  ${c ? `<div class="grid g3" style="margin-bottom:12px"><div class="kpi"><span>Compras</span><b>${k.n}</b></div><div class="kpi"><span>Gastó</span><b style="font-size:17px">${peso(k.total)}</b></div><div class="kpi"><span>Última</span><b style="font-size:17px">${k.ultima ? 'hace ' + k.dias + ' d' : '—'}</b></div></div>${wa ? `<a class="btn verde grande" style="margin-bottom:12px" href="${wa}" target="_blank" rel="noopener">Escribir por WhatsApp</a>` : ''}` : ''}
  <form data-f="cliente" data-id="${id || ''}">
  <label class="campo">Nombre<input id="c-nombre" value="${esc(c?.nombre)}" required maxlength="80" ${c ? '' : 'autofocus'}></label>
  <label class="campo">WhatsApp / teléfono<input id="c-tel" type="tel" inputmode="tel" value="${esc(c?.tel)}" placeholder="11 5555 1234"></label>
  <div class="dos"><label class="campo">Instagram<input id="c-ig" value="${esc(c?.instagram)}" placeholder="@usuario"></label><label class="campo">Dirección / zona<input id="c-dir" value="${esc(c?.direccion)}"></label></div>
  <label class="campo">Notas (gustos, perfume favorito, etc.)<textarea id="c-nota" maxlength="600">${esc(c?.nota)}</textarea></label>
  <div class="suave" style="font-weight:700;margin-bottom:6px">Recordarme contactarlo</div>
  <div class="chips"><button type="button" class="chip" data-a="seg" data-v="1">Mañana</button><button type="button" class="chip" data-a="seg" data-v="7">En 1 semana</button><button type="button" class="chip" data-a="seg" data-v="30">En 1 mes</button><button type="button" class="chip" data-a="seg" data-v="0">Quitar</button></div>
  <div class="dos"><label class="campo">Fecha<input id="c-segf" type="date" value="${esc(c?.seguimiento?.fecha)}"></label><label class="campo">Para qué<input id="c-segn" value="${esc(c?.seguimiento?.nota)}" placeholder="Ej: avisarle que llegó…"></label></div>
  <div class="acciones"><button class="btn rojo grande" type="submit">Guardar</button>${c ? `<button class="btn fantasma" type="button" data-a="borrar-cliente" data-id="${c.id}">Eliminar cliente</button>` : ''}</div></form>
  ${c && k.n ? `<h2>Historial de compras</h2>${listaVentas(k.vs.slice(0, 15))}` : ''}`);
}
function sElegirCliente(q = '') {
  const canal = canalActual(), t = sinTildes(q);
  const l = D.clientes.filter((c) => !t || sinTildes(c.nombre + ' ' + c.tel).includes(t)).slice(0, 30);
  const lista = `<div class="lista">${ui.cli[canal] ? '<button class="fila" data-a="pon-cliente" data-id=""><div class="txt"><b>Sin cliente</b></div></button>' : ''}${l.map((c) => `<button class="fila" data-a="pon-cliente" data-id="${c.id}"><div class="avatar">${esc(c.nombre[0].toUpperCase())}</div><div class="txt"><b>${esc(c.nombre)}</b><small>${esc(c.tel)}</small></div></button>`).join('')}</div>`;
  if (q !== undefined && $('#cli-lista')) { $('#cli-lista').innerHTML = lista; return; }
  hoja(`${titulo('Cliente de la venta')}<div class="buscar">${ico('buscar')}<input data-i="cli-q" placeholder="Buscar cliente…" autocomplete="off" autofocus></div>
  <div id="cli-lista">${lista}</div>
  <h2>O crear uno nuevo</h2><form data-f="cliente-rapido"><div class="dos"><label class="campo">Nombre<input id="n-nombre" required maxlength="80"></label><label class="campo">WhatsApp<input id="n-tel" type="tel" inputmode="tel"></label></div><button class="btn negro grande" type="submit">Crear y usar</button></form>`);
}
function sGasto() {
  hoja(`${titulo('Anotar gasto')}<form data-f="gasto">
  <label class="campo mon">Monto<input id="g-monto" type="number" inputmode="decimal" min="0" required autofocus placeholder="$ 0"></label>
  <div class="suave" style="font-weight:700;margin-bottom:6px">Rubro</div>${chipsSel('gcat', CAT_GASTO, ui.sel.gcat)}
  <label class="campo">Detalle (opcional)<input id="g-desc" maxlength="160" placeholder="Ej: Alquiler de diciembre"></label>
  <div class="suave" style="font-weight:700;margin-bottom:6px">Pagado con</div>${chipsSel('gpago', PAGOS, ui.sel.gpago)}
  <label class="campo">Fecha<input id="g-fecha" type="date" value="${hoy()}"></label>
  <button class="btn rojo grande" type="submit">Guardar gasto</button></form>`);
}
function sCompra() {
  ui.compra = [];
  hoja(`${titulo('Compra de mercadería')}<form data-f="compra">
  <label class="campo">Proveedor (opcional)<input id="p-prov" maxlength="80"></label>
  <div class="suave" style="font-weight:700;margin-bottom:6px">¿Dónde entra la mercadería?</div>
  <div class="seg"><button type="button" class="on" data-a="clugar" data-v="dep">Depósito</button><button type="button" data-a="clugar" data-v="loc">Local</button></div>
  <div class="buscar">${ico('buscar')}<input data-i="compra-q" placeholder="Buscar producto para agregar…" autocomplete="off"></div>
  <div id="compra-res"></div><div id="compra-lineas"></div>
  <label class="campo">Total pagado (se completa solo, podés cambiarlo)<input id="p-monto" type="number" inputmode="decimal" min="0" placeholder="0"></label>
  <div class="suave" style="font-weight:700;margin-bottom:6px">Pagado con</div>${chipsSel('cpago', PAGOS, ui.sel.cpago)}
  <label class="campo">Fecha<input id="p-fecha" type="date" value="${hoy()}"></label>
  <button class="btn rojo grande" type="submit">Guardar compra</button></form>`);
  ui.sel.clugar = 'dep'; lineasCompra();
}
function lineasCompra() {
  $('#compra-lineas').innerHTML = ui.compra.length ? `<div class="lista" style="margin-bottom:12px">${ui.compra.map((l, i) => `<div class="fila" style="flex-wrap:wrap"><div class="txt" style="flex-basis:100%"><b>${esc(item(l.id)?.nombre)}</b></div>
    <label class="suave" style="display:flex;align-items:center;gap:6px">Cant. <input data-i="c-cant" data-n="${i}" type="number" inputmode="numeric" min="1" value="${l.cant}" style="width:70px;height:40px;border:2px solid var(--linea);border-radius:8px;padding:0 8px"></label>
    <label class="suave" style="display:flex;align-items:center;gap:6px">Costo c/u $ <input data-i="c-costo" data-n="${i}" type="number" inputmode="decimal" min="0" value="${l.costo || ''}" style="width:96px;height:40px;border:2px solid var(--linea);border-radius:8px;padding:0 8px"></label>
    <button type="button" class="btn chico fantasma" data-a="c-quitar" data-n="${i}" style="margin-left:auto">Quitar</button></div>`).join('')}</div>` : '<p class="suave" style="margin-bottom:12px">Buscá y tocá los productos que compraste.</p>';
  sumaCompra();
}
function sumaCompra() { const t = ui.compra.reduce((a, l) => a + num(l.cant) * num(l.costo), 0); const m = $('#p-monto'); if (m) m.value = t || ''; }
function sGastoDet(id) {
  const g = D.gastos.find((x) => x.id === id); if (!g) return;
  hoja(`${titulo(g.tipo === 'compra' ? 'Compra' : esc(g.categoria))}<p class="suave" style="margin-bottom:10px">${fechaCorta(g.fecha)} · ${esc(g.pago)}${g.proveedor ? ' · ' + esc(g.proveedor) : ''}${g.desc ? '<br>' + esc(g.desc) : ''}</p>
  ${g.tipo === 'compra' ? `<div class="lista">${g.items.map((l) => `<div class="fila"><div class="txt"><b>${l.cant}× ${esc(l.nombre)}</b><small>${peso(l.costo)} c/u · entró a ${g.lugar === 'loc' ? 'Local' : 'Depósito'}</small></div><div class="der">${peso(l.cant * l.costo)}</div></div>`).join('')}</div>` : ''}
  <div class="total fin"><span>Total</span><span>${peso(g.monto)}</span></div>
  <div class="acciones"><button class="btn fantasma" data-a="borrar-gasto" data-id="${g.id}">Eliminar${g.tipo === 'compra' ? ' (saca ese stock)' : ''}</button></div>`);
}

// ---------- Acciones (toques) ----------
function agregar(id, canal) {
  const c = ui.carros[canal], it = item(id), l = c.find((x) => x.id === id);
  if (l) l.cant++; else c.push({ id, cant: 1, precio: it.precio });
}
const tCont = {}; // conteos del Local esperando a guardarse (se agrupan los toques seguidos)
function contar(id, nuevo) {
  const it = item(id); it.loc = nuevo;
  const b = document.querySelector(`[data-n="${id}"]`); if (b) { b.textContent = nuevo; b.classList.toggle('neg', nuevo < 0); }
  if (tCont[id]) clearTimeout(tCont[id]); else pendientes++;
  tCont[id] = setTimeout(async () => {
    delete tCont[id];
    try { await api(`/item/${id}/stock`, 'POST', { lugar: 'loc', set: item(id).loc }); } catch (e) { toast('No se guardó el conteo: ' + e.message, { mal: true }); } finally { pendientes--; }
  }, 450);
}
async function anular(id) { await hacer(async () => { await api('/venta/' + id, 'DELETE'); cerrarHoja(); render(); toast('Venta anulada y stock devuelto'); }); }

const acciones = {
  tab: (el) => ir(el.dataset.v),
  per: (el) => { ui.per = el.dataset.v; render(); },
  lsub: (el) => { ui.lsub = el.dataset.v; ui.q = ''; ui.cat = ''; ui.carroAb = false; render(); },
  lper: (el) => { ui.lper = el.dataset.v; render(); },
  'local-vender': () => { ui.lsub = 'vender'; ir('local'); },
  cat: (el) => { ui.cat = el.dataset.v === ui.cat ? '' : el.dataset.v; render(); },
  'solo-loc': () => { ui.soloLoc = !ui.soloLoc; render(); },
  'solo-bajo': () => { ui.bajo = !ui.bajo; render(); },
  cfil: (el) => { ui.cfil = el.dataset.v; render(); },
  mes: (el) => { ui.mes = addDias(ui.mes + '-15', 30 * Number(el.dataset.v)).slice(0, 7); render(); },
  cerrar: cerrarHoja,
  'toast-acc': () => { $('#toast').hidden = true; toast.fn?.(); },
  sel: (el) => { ui.sel[el.dataset.k] = el.dataset.v; el.parentElement.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', b === el)); },
  add: (el) => { const canal = canalActual(); agregar(el.dataset.id, canal); actCarro(canal); },
  mas: (el) => { const canal = canalActual(); agregar(el.dataset.id, canal); actCarro(canal); },
  menos: (el) => { const canal = canalActual(), c = ui.carros[canal], l = c.find((x) => x.id === el.dataset.id); if (l && --l.cant <= 0) c.splice(c.indexOf(l), 1); if (!c.length) ui.carroAb = false; actCarro(canal); },
  vaciar: () => { const canal = canalActual(); ui.carros[canal] = []; ui.desc[canal] = ''; ui.cli[canal] = null; ui.carroAb = false; render(); },
  'carro-abrir': () => { ui.carroAb = true; $('#carro').classList.add('abierto'); },
  'carro-cerrar': () => { ui.carroAb = false; $('#carro').classList.remove('abierto'); },
  cobrar: () => hacer(async () => {
    const canal = canalActual(), c = ui.carros[canal];
    const r = await api('/venta', 'POST', { canal, items: c, pago: ui.sel.pago, clienteId: ui.cli[canal], descuento: num(ui.desc[canal]) });
    ui.carros[canal] = []; ui.cli[canal] = null; ui.desc[canal] = ''; ui.carroAb = false; render();
    toast(`Venta #${r.num} guardada · ${peso(r.total)}`, { acc: 'Deshacer', fn: () => anular(r.id) });
  }),
  's-venta': (el) => sVenta(el.dataset.id),
  anular: (el) => { if (confirm('¿Anular esta venta? El stock vuelve a donde estaba.')) anular(el.dataset.id); },
  's-item': (el) => sItem(el.dataset.id),
  's-mover': (el) => sMover(el.dataset.id, el.dataset.v),
  mde: (el) => { ui.sel.mde = el.dataset.v; el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el)); },
  's-conteo': (el) => sConteo(el.dataset.id),
  'loc-mas': (el) => contar(el.dataset.id, (item(el.dataset.id).loc || 0) + 1),
  'loc-menos': (el) => contar(el.dataset.id, (item(el.dataset.id).loc || 0) - 1),
  'borrar-item': (el) => { if (confirm('¿Eliminar este producto? Las ventas ya hechas no cambian.')) hacer(async () => { await api('/item/' + el.dataset.id, 'DELETE'); cerrarHoja(); render(); toast('Producto eliminado'); }); },
  importar: () => hacer(async () => { const r = await api('/importar', 'POST', {}); render(); toast(r.importados ? `Se trajeron ${r.importados} productos. Ahora cargales el stock y el costo.` : 'Ya estaban todos los productos de la tienda'); }),
  's-cliente': (el) => sCliente(el.dataset.id),
  's-elegir-cliente': () => sElegirCliente(),
  'pon-cliente': (el) => { const canal = canalActual(); ui.cli[canal] = el.dataset.id || null; cerrarHoja(); actCarro(canal); },
  seg: (el) => { const n = Number(el.dataset.v); $('#c-segf').value = n ? addDias(hoy(), n) : ''; if (!n) $('#c-segn').value = ''; },
  'borrar-cliente': (el) => { if (confirm('¿Eliminar este cliente? Sus compras quedan registradas sin nombre.')) hacer(async () => { await api('/cliente/' + el.dataset.id, 'DELETE'); cerrarHoja(); render(); toast('Cliente eliminado'); }); },
  's-gasto': () => sGasto(),
  's-compra': () => sCompra(),
  clugar: (el) => { ui.sel.clugar = el.dataset.v; el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el)); },
  'c-add': (el) => { const it = item(el.dataset.id); const l = ui.compra.find((x) => x.id === it.id); if (l) l.cant++; else ui.compra.push({ id: it.id, cant: 1, costo: it.costo || 0 }); $('#compra-res').innerHTML = ''; document.querySelector('[data-i="compra-q"]').value = ''; lineasCompra(); },
  'c-quitar': (el) => { ui.compra.splice(Number(el.dataset.n), 1); lineasCompra(); },
  's-gasto-det': (el) => sGastoDet(el.dataset.id),
  'borrar-gasto': (el) => { if (confirm('¿Eliminar este movimiento?')) hacer(async () => { await api('/gasto/' + el.dataset.id, 'DELETE'); cerrarHoja(); render(); toast('Eliminado'); }); },
  backup: () => hacer(async () => {
    const r = await fetch('/api/g', { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) throw new Error('No se pudo bajar la copia');
    const b = new Blob([JSON.stringify((await r.json()).datos, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `coco-gestion-${hoy()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }),
  salir: () => salir(),
};
document.addEventListener('click', (e) => {
  if (e.target.id === 'velo') return cerrarHoja();
  const el = e.target.closest('[data-a]'); if (!el || !acciones[el.dataset.a]) return;
  if (el.tagName === 'A') return; // links (WhatsApp) siguen su camino
  acciones[el.dataset.a](el, e);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#velo').hidden) cerrarHoja(); });

// ---------- Formularios ----------
const formas = {
  item: (f) => hacer(async () => {
    const id = f.dataset.id, d = { nombre: $('#i-nombre').value, categoria: $('#i-cat').value, precio: num($('#i-precio').value), costo: num($('#i-costo').value), dep: num($('#i-dep').value), loc: num($('#i-loc').value), minimo: num($('#i-min').value) };
    await api(id ? '/item/' + id : '/item', id ? 'PUT' : 'POST', d); cerrarHoja(); render(); toast('Producto guardado');
  }),
  mover: (f) => hacer(async () => {
    await api('/mover', 'POST', { id: f.dataset.id, de: ui.sel.mde, cant: num($('#m-cant').value) }); cerrarHoja(); render(); toast('Stock movido');
  }),
  conteo: (f) => hacer(async () => { await api(`/item/${f.dataset.id}/stock`, 'POST', { lugar: 'loc', set: num($('#c-n').value) }); item(f.dataset.id).loc = Math.round(num($('#c-n').value)); cerrarHoja(); render(); }),
  cliente: (f) => hacer(async () => {
    const id = f.dataset.id, fecha = $('#c-segf').value;
    const d = { nombre: $('#c-nombre').value, tel: $('#c-tel').value, instagram: $('#c-ig').value, direccion: $('#c-dir').value, nota: $('#c-nota').value, seguimiento: fecha ? { fecha, nota: $('#c-segn').value } : null };
    await api(id ? '/cliente/' + id : '/cliente', id ? 'PUT' : 'POST', d); cerrarHoja(); render(); toast('Cliente guardado');
  }),
  'cliente-rapido': () => hacer(async () => {
    const r = await api('/cliente', 'POST', { nombre: $('#n-nombre').value, tel: $('#n-tel').value });
    const canal = canalActual(); ui.cli[canal] = r.id; cerrarHoja(); actCarro(canal);
  }),
  gasto: () => hacer(async () => {
    await api('/gasto', 'POST', { tipo: 'gasto', monto: num($('#g-monto').value), categoria: ui.sel.gcat, desc: $('#g-desc').value, pago: ui.sel.gpago, fecha: $('#g-fecha').value });
    cerrarHoja(); render(); toast('Gasto anotado');
  }),
  compra: () => hacer(async () => {
    await api('/gasto', 'POST', { tipo: 'compra', proveedor: $('#p-prov').value, lugar: ui.sel.clugar, items: ui.compra, monto: $('#p-monto').value, pago: ui.sel.cpago, fecha: $('#p-fecha').value });
    cerrarHoja(); render(); toast('Compra guardada y stock sumado');
  }),
};
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); formas[f.dataset.f]?.(f); });

// ---------- Escritura en cajas (sin perder el foco) ----------
const entradas = {
  q: (t) => { ui.q = t.value; const f = { vender: listaCaja.bind(null, 'online'), local: ui.lsub === 'vender' ? listaCaja.bind(null, 'local') : listaLocalStock, stock: listaStock }[ui.tab]; $('#lista').innerHTML = f(); },
  cq: (t) => { ui.cq = t.value; $('#lista').innerHTML = listaClientes(); },
  'cli-q': (t) => sElegirCliente(t.value),
  precio: (t) => { const canal = canalActual(), l = ui.carros[canal].find((x) => x.id === t.dataset.id); l.precio = Math.max(0, num(t.value)); document.querySelector(`[data-sub="${l.id}"]`).textContent = peso(l.cant * l.precio); actCarro(canal, false); },
  desc: (t) => { const canal = canalActual(); ui.desc[canal] = t.value; actCarro(canal, false); },
  'compra-q': (t) => {
    const q = sinTildes(t.value);
    $('#compra-res').innerHTML = q ? `<div class="lista" style="margin-bottom:10px">${D.items.filter((i) => sinTildes(i.nombre).includes(q)).slice(0, 6).map((i) => `<button type="button" class="fila" data-a="c-add" data-id="${i.id}"><div class="txt"><b>${esc(i.nombre)}</b><small>Costo actual ${i.costo ? peso(i.costo) : 'sin cargar'}</small></div>${ico('mas')}</button>`).join('') || '<div class="fila"><div class="txt"><small>No hay productos con ese nombre. Creálo primero en Stock.</small></div></div>'}</div>` : '';
  },
  'c-cant': (t) => { ui.compra[t.dataset.n].cant = Math.max(0, num(t.value)); sumaCompra(); },
  'c-costo': (t) => { ui.compra[t.dataset.n].costo = Math.max(0, num(t.value)); sumaCompra(); },
};
document.addEventListener('input', (e) => { const k = e.target.dataset?.i; if (k && entradas[k]) entradas[k](e.target); });

// Al volver a la app después de un rato, se actualizan los datos (por si se cargó algo desde otro dispositivo)
let oculto = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { oculto = Date.now(); return; }
  if (!token || !D || Date.now() - oculto < 20000 || !$('#velo').hidden || pendientes || ocupado) return;
  const foco = document.activeElement; if (foco && /INPUT|TEXTAREA|SELECT/.test(foco.tagName)) return;
  try { await api(''); render(); } catch {}
});

iniciar();
