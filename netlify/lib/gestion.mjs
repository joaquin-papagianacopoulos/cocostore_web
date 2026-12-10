// Sistema de gestión de Coco Store (stock, ventas, local, clientes, gastos y compras).
// Lógica pura: no sabe dónde se guardan los datos. Quien la use le pasa un `db` con
//   load() -> { data, etag }      save(data, etag) -> true si se guardó (false si otro cambió los datos en el medio)
// Lo usan netlify/functions/api.mjs (Netlify Blobs) y server.js (archivo data/gestion.json).
import crypto from 'node:crypto';

export const CANALES = ['online', 'local'];
export const PAGOS = ['Efectivo', 'Transferencia', 'Mercado Pago', 'Tarjeta'];
export const CAT_PRODUCTO = ['Descartables', 'Recargables', 'Pods', 'Líquidos', 'Perfumes', 'Otros'];
export const CAT_GASTO = ['Alquiler', 'Envíos', 'Publicidad', 'Sueldos', 'Servicios', 'Impuestos', 'Insumos', 'Otros'];

class Falla extends Error { constructor(code, msg) { super(msg); this.code = code; } }

const vacio = () => ({ v: 1, items: [], clientes: [], ventas: [], gastos: [], seq: { venta: 0 } });
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
const num = (v) => { v = Number(v); return Number.isFinite(v) ? v : 0; };
const r2 = (v) => Math.round(num(v) * 100) / 100;
const ent = (v) => Math.round(num(v));
const txt = (v, max) => String(v ?? '').trim().slice(0, max);
const fechaOk = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(f || '') && !Number.isNaN(Date.parse(f)) ? f : hoy());
const lugarDe = (v) => (v === 'loc' ? 'loc' : 'dep');
const nuevoId = () => crypto.randomUUID();

// Lee, cambia y guarda; si otro dispositivo guardó en el medio, reintenta con los datos nuevos.
async function mutar(db, fn) {
  for (let i = 0; i < 6; i++) {
    const { data, etag } = await db.load();
    const d = data || vacio();
    for (const k of ['items', 'clientes', 'ventas', 'gastos']) if (!Array.isArray(d[k])) d[k] = [];
    d.seq = d.seq || { venta: 0 };
    const r = fn(d);
    if (await db.save(d, etag)) return { datos: d, r };
  }
  throw new Falla(409, 'Se estaba guardando otra cosa al mismo tiempo. Probá de nuevo.');
}

const buscar = (lista, id, msg = 'No existe') => {
  const x = lista.find((e) => e.id === id);
  if (!x) throw new Falla(404, msg);
  return x;
};

function datosItem(it, b, nuevo) {
  if (b.nombre !== undefined || nuevo) {
    const n = txt(b.nombre, 120);
    if (!n && nuevo) throw new Falla(400, 'Falta el nombre del producto');
    if (n) it.nombre = n;
  }
  if (b.categoria !== undefined) it.categoria = CAT_PRODUCTO.includes(b.categoria) ? b.categoria : 'Otros';
  if (b.precio !== undefined) it.precio = Math.max(0, r2(b.precio));
  if (b.costo !== undefined) it.costo = Math.max(0, r2(b.costo));
  if (b.minimo !== undefined) it.minimo = Math.max(0, ent(b.minimo));
  if (b.dep !== undefined) it.dep = ent(b.dep);
  if (b.loc !== undefined) it.loc = ent(b.loc);
  return it;
}

export async function gestion({ method, path, body = {}, db, catalogo }) {
  try {
    const partes = path.replace(/^\/api\/g\/?/, '').split('/').filter(Boolean);
    const [recurso, id, sub] = partes;
    const b = body && typeof body === 'object' ? body : {};
    const ok = (res) => ({ code: 200, data: res });

    if (!recurso && method === 'GET') {
      const { data } = await db.load();
      return ok({ datos: data || vacio() });
    }

    // ---------- Ventas ----------
    if (recurso === 'venta' && method === 'POST' && !id) {
      return ok(await mutar(db, (d) => {
        const canal = CANALES.includes(b.canal) ? b.canal : 'online';
        const lugar = canal === 'local' ? 'loc' : 'dep';
        const items = [];
        for (const l of (Array.isArray(b.items) ? b.items : []).slice(0, 100)) {
          const it = d.items.find((x) => x.id === l.id);
          const cant = ent(l.cant);
          if (!it || cant <= 0) continue;
          const precio = Math.max(0, r2(l.precio === undefined ? it.precio : l.precio));
          items.push({ id: it.id, nombre: it.nombre, cant, precio, costo: it.costo || 0 });
          it[lugar] = (it[lugar] || 0) - cant;
        }
        if (!items.length) throw new Falla(400, 'No hay productos en la venta');
        const subtotal = r2(items.reduce((a, x) => a + x.cant * x.precio, 0));
        const descuento = Math.min(subtotal, Math.max(0, r2(b.descuento)));
        const cli = d.clientes.find((c) => c.id === b.clienteId);
        const v = {
          id: nuevoId(), num: ++d.seq.venta, ts: Date.now(), fecha: fechaOk(b.fecha), canal, items, subtotal, descuento,
          total: r2(subtotal - descuento), pago: PAGOS.includes(b.pago) ? b.pago : 'Efectivo',
          clienteId: cli ? cli.id : null, cliente: cli ? cli.nombre : '', nota: txt(b.nota, 200),
        };
        d.ventas.unshift(v);
        return { id: v.id, num: v.num, total: v.total };
      }));
    }
    if (recurso === 'venta' && method === 'DELETE' && id) {
      return ok(await mutar(db, (d) => {
        const v = buscar(d.ventas, id, 'No existe la venta');
        if (v.anulada) return;
        v.anulada = Date.now();
        const lugar = v.canal === 'local' ? 'loc' : 'dep';
        for (const l of v.items) { const it = d.items.find((x) => x.id === l.id); if (it) it[lugar] = (it[lugar] || 0) + l.cant; }
      }));
    }

    // ---------- Productos y stock ----------
    if (recurso === 'item' && method === 'POST' && !id) {
      return ok(await mutar(db, (d) => {
        const it = datosItem({ id: nuevoId(), nombre: '', categoria: 'Otros', precio: 0, costo: 0, minimo: 0, dep: 0, loc: 0, creado: Date.now() }, b, true);
        d.items.unshift(it);
        return { id: it.id };
      }));
    }
    if (recurso === 'item' && id && !sub && method === 'PUT') {
      return ok(await mutar(db, (d) => { datosItem(buscar(d.items, id, 'No existe el producto'), b, false); }));
    }
    if (recurso === 'item' && id && !sub && method === 'DELETE') {
      return ok(await mutar(db, (d) => { buscar(d.items, id, 'No existe el producto'); d.items = d.items.filter((x) => x.id !== id); }));
    }
    // Conteo rápido (botones + y − del Local): devuelve solo "ok" para que sea instantáneo
    if (recurso === 'item' && id && sub === 'stock' && method === 'POST') {
      const res = await mutar(db, (d) => {
        const it = buscar(d.items, id, 'No existe el producto'), l = lugarDe(b.lugar);
        it[l] = b.set !== undefined ? ent(b.set) : (it[l] || 0) + ent(b.delta);
        return { [l]: it[l] };
      });
      return ok({ r: res.r });
    }
    if (recurso === 'mover' && method === 'POST') {
      return ok(await mutar(db, (d) => {
        const it = buscar(d.items, b.id, 'No existe el producto'), de = lugarDe(b.de), a = de === 'dep' ? 'loc' : 'dep', n = ent(b.cant);
        if (n <= 0) throw new Falla(400, 'Poné una cantidad mayor a cero');
        it[de] = (it[de] || 0) - n; it[a] = (it[a] || 0) + n;
      }));
    }
    if (recurso === 'importar' && method === 'POST') {
      const cat = await catalogo();
      return ok(await mutar(db, (d) => {
        const ya = new Set(d.items.map((x) => x.catId).filter(Boolean));
        let n = 0;
        for (const p of [...cat].reverse()) {
          if (ya.has(p.id)) continue;
          d.items.unshift({ id: nuevoId(), catId: p.id, nombre: txt(p.nombre, 120), categoria: CAT_PRODUCTO.includes(p.categoria) ? p.categoria : 'Otros',
            precio: Math.max(0, r2(p.precio)), costo: 0, minimo: 0, dep: 0, loc: 0, imagen: p.imagen || '', creado: Date.now() });
          n++;
        }
        return { importados: n };
      }));
    }

    // ---------- Clientes ----------
    if (recurso === 'cliente' && method === 'POST' && !id) {
      return ok(await mutar(db, (d) => {
        const nombre = txt(b.nombre, 80);
        if (!nombre) throw new Falla(400, 'Falta el nombre del cliente');
        const c = { id: nuevoId(), nombre, tel: txt(b.tel, 30), instagram: txt(b.instagram, 40), direccion: txt(b.direccion, 160), nota: txt(b.nota, 600), seguimiento: null, creado: Date.now() };
        d.clientes.unshift(c);
        return { id: c.id };
      }));
    }
    if (recurso === 'cliente' && id && method === 'PUT') {
      return ok(await mutar(db, (d) => {
        const c = buscar(d.clientes, id, 'No existe el cliente');
        if (b.nombre !== undefined) c.nombre = txt(b.nombre, 80) || c.nombre;
        for (const k of ['tel:30', 'instagram:40', 'direccion:160', 'nota:600']) { const [f, m] = k.split(':'); if (b[f] !== undefined) c[f] = txt(b[f], +m); }
        if (b.seguimiento !== undefined) c.seguimiento = b.seguimiento && b.seguimiento.fecha ? { fecha: fechaOk(b.seguimiento.fecha), nota: txt(b.seguimiento.nota, 160) } : null;
      }));
    }
    if (recurso === 'cliente' && id && method === 'DELETE') {
      return ok(await mutar(db, (d) => {
        buscar(d.clientes, id, 'No existe el cliente');
        d.clientes = d.clientes.filter((c) => c.id !== id);
        for (const v of d.ventas) if (v.clienteId === id) v.clienteId = null;
      }));
    }

    // ---------- Gastos y compras ----------
    if (recurso === 'gasto' && method === 'POST' && !id) {
      return ok(await mutar(db, (d) => {
        const tipo = b.tipo === 'compra' ? 'compra' : 'gasto';
        const g = { id: nuevoId(), ts: Date.now(), fecha: fechaOk(b.fecha), tipo, pago: PAGOS.includes(b.pago) ? b.pago : 'Efectivo', desc: txt(b.desc, 160), monto: 0 };
        if (tipo === 'compra') {
          g.proveedor = txt(b.proveedor, 80); g.lugar = lugarDe(b.lugar); g.categoria = 'Mercadería'; g.items = [];
          for (const l of (Array.isArray(b.items) ? b.items : []).slice(0, 100)) {
            const it = d.items.find((x) => x.id === l.id), cant = ent(l.cant);
            if (!it || cant <= 0) continue;
            const costo = Math.max(0, r2(l.costo));
            g.items.push({ id: it.id, nombre: it.nombre, cant, costo });
            it[g.lugar] = (it[g.lugar] || 0) + cant;
            if (costo > 0) it.costo = costo; // el último costo pagado queda como costo del producto
          }
          if (!g.items.length) throw new Falla(400, 'Agregá al menos un producto a la compra');
          g.monto = b.monto !== undefined && b.monto !== '' ? Math.max(0, r2(b.monto)) : r2(g.items.reduce((a, x) => a + x.cant * x.costo, 0));
        } else {
          g.categoria = CAT_GASTO.includes(b.categoria) ? b.categoria : 'Otros';
          g.monto = Math.max(0, r2(b.monto));
          if (g.monto <= 0) throw new Falla(400, 'Poné el monto del gasto');
        }
        d.gastos.unshift(g);
      }));
    }
    if (recurso === 'gasto' && id && method === 'DELETE') {
      return ok(await mutar(db, (d) => {
        const g = buscar(d.gastos, id, 'No existe');
        if (g.tipo === 'compra') for (const l of g.items || []) { const it = d.items.find((x) => x.id === l.id); if (it) it[g.lugar] = (it[g.lugar] || 0) - l.cant; }
        d.gastos = d.gastos.filter((x) => x.id !== id);
      }));
    }

    return { code: 404, data: { error: 'No encontrado' } };
  } catch (e) {
    if (e instanceof Falla) return { code: e.code, data: { error: e.message } };
    console.error(e);
    return { code: 400, data: { error: 'Pedido inválido' } };
  }
}
