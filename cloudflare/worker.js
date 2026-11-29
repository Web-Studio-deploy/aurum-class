/* =====================================================================
   AURUM CLASS — servidor (Cloudflare Worker + D1 + GitHub)
   Pega este archivo completo en tu Worker. No contiene contraseñas.

   Enlaces y variables que se configuran en Cloudflare (ver GUIA.md):
     DB              base de datos D1
     ADMIN_PASSWORD  (secreto) contraseña del panel de profesores
     PEPPER          (secreto) texto largo al azar. No lo cambies después
     GITHUB_TOKEN    (secreto) token con permiso solo sobre el repo de fotos
     GITHUB_REPO     usuario/repositorio donde se guardan las fotos
     ORIGEN          dirección de tu página, p. ej. https://usuario.github.io
   ===================================================================== */

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, clave TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, pregunta TEXT NOT NULL, respuesta TEXT NOT NULL, estado TEXT NOT NULL, foto TEXT, creado INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS codigos (codigo TEXT PRIMARY KEY, usuario_id INTEGER UNIQUE, creado INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sesiones (token TEXT PRIMARY KEY, rol TEXT NOT NULL, usuario_id INTEGER, expira INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS resumenes (id INTEGER PRIMARY KEY AUTOINCREMENT, curso TEXT NOT NULL, titulo TEXT NOT NULL, descripcion TEXT, fecha TEXT, enlace TEXT NOT NULL, creado INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tareas (id INTEGER PRIMARY KEY AUTOINCREMENT, curso TEXT NOT NULL, titulo TEXT NOT NULL, descripcion TEXT, entrega TEXT, enlace TEXT, creado INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tareas_hechas (usuario_id INTEGER NOT NULL, tarea_id INTEGER NOT NULL, PRIMARY KEY (usuario_id, tarea_id))`,
  `CREATE TABLE IF NOT EXISTS practicas (id INTEGER PRIMARY KEY AUTOINCREMENT, curso TEXT NOT NULL, titulo TEXT NOT NULL, descripcion TEXT, preguntas TEXT NOT NULL, intentos INTEGER NOT NULL DEFAULT 1, visible INTEGER NOT NULL DEFAULT 0, publicada INTEGER NOT NULL DEFAULT 0, creado INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS intentos (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER NOT NULL, practica_id INTEGER NOT NULL, numero INTEGER NOT NULL, respuestas TEXT NOT NULL, aciertos INTEGER NOT NULL, total INTEGER NOT NULL, nota REAL NOT NULL, creado INTEGER NOT NULL, UNIQUE (usuario_id, practica_id, numero))`,
  `CREATE TABLE IF NOT EXISTS limites (clave TEXT PRIMARY KEY, cuenta INTEGER NOT NULL, hasta INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL)`,
];

const DIA = 86400000;
const MINUTOS_15 = 15 * 60000;
let esquemaListo = false;

class Fallo extends Error {
  constructor(mensaje, estado = 400) { super(mensaje); this.estado = estado; }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origen = request.headers.get('Origin');
    const permitidos = String(env.ORIGEN || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
    const origenValido = !origen || permitidos.includes('*') || permitidos.includes(origen);
    const cors = origen && origenValido ? {
      'Access-Control-Allow-Origin': origen,
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    } : {};
    const responder = (datos, estado = 200) => new Response(JSON.stringify(datos), {
      status: estado,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors },
    });

    try {
      if (!env.DB) throw new Fallo('Falta enlazar la base de datos D1 con el nombre DB.', 500);
      if (!esquemaListo) {
        await env.DB.batch(ESQUEMA.map(s => env.DB.prepare(s)));
        esquemaListo = true;
      }

      if (request.method === 'GET' && url.pathname.startsWith('/foto/')) {
        return await servirFoto(url, env, ctx);
      }
      if (request.method === 'GET' && url.pathname === '/') {
        return responder({ ok: true, app: 'Aurum Class' });
      }
      if (!origenValido) throw new Fallo('Esta página no tiene permiso. Revisa la variable ORIGEN en Cloudflare.', 403);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (request.method !== 'POST' || !url.pathname.startsWith('/api/')) throw new Fallo('Ruta no encontrada.', 404);
      if (!env.PEPPER || !env.ADMIN_PASSWORD) throw new Fallo('Faltan los secretos PEPPER y ADMIN_PASSWORD en Cloudflare.', 500);

      const accion = url.pathname.slice(5);
      if (Number(request.headers.get('Content-Length') || 0) > 400000) throw new Fallo('El envío es demasiado grande.', 413);
      const texto = await request.text();
      if (texto.length > 400000) throw new Fallo('El envío es demasiado grande.', 413);
      let d = {};
      try { d = texto ? JSON.parse(texto) : {}; } catch { throw new Fallo('Datos no válidos.'); }
      if (!d || typeof d !== 'object') throw new Fallo('Datos no válidos.');

      const ip = request.headers.get('CF-Connecting-IP') || 'local';
      const c = { env, d, ip, url, request, ctx };

      if (Object.hasOwn(PUBLICAS, accion)) return responder(await PUBLICAS[accion](c));

      c.sesion = await leerSesion(env, request);
      if (!c.sesion) throw new Fallo('Tu sesión terminó. Ingresa otra vez.', 401);
      if (accion === 'salir') {
        await env.DB.prepare('DELETE FROM sesiones WHERE token = ?').bind(c.sesion.token).run();
        return responder({ ok: true });
      }
      if (Object.hasOwn(ALUMNO, accion)) {
        if (c.sesion.rol !== 'alumno') throw new Fallo('No tienes permiso.', 403);
        c.yo = await env.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(c.sesion.usuario_id).first();
        if (!c.yo || c.yo.estado !== 'activo') throw new Fallo('Tu cuenta no está activa.', 401);
        return responder(await ALUMNO[accion](c));
      }
      if (Object.hasOwn(ADMIN, accion)) {
        if (c.sesion.rol !== 'admin') throw new Fallo('Solo para profesores.', 403);
        return responder(await ADMIN[accion](c));
      }
      throw new Fallo('Ruta no encontrada.', 404);
    } catch (e) {
      if (e instanceof Fallo) return responder({ error: e.message }, e.estado);
      console.error(e && e.stack || e);
      return responder({ error: 'Ocurrió un error en el servidor. Inténtalo de nuevo.' }, 500);
    }
  },
};

/* ---------------------------- utilidades ---------------------------- */

const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const deHex = s => new Uint8Array(s.match(/../g).map(h => parseInt(h, 16)));
const azar = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

function iguales(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/* Contraseñas y respuestas: HMAC con PEPPER + PBKDF2. Nunca se guardan en texto. */
async function derivar(env, texto, sal, vueltas) {
  const k = await crypto.subtle.importKey('raw', enc.encode(env.PEPPER), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mezcla = await crypto.subtle.sign('HMAC', k, enc.encode(texto));
  const base = await crypto.subtle.importKey('raw', mezcla, 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deHex(sal), iterations: vueltas }, base, 256));
}
async function cifrar(env, texto) {
  const vueltas = 10000; // ajustado al límite de CPU del plan gratuito
  const sal = azar(16);
  return `${vueltas}:${sal}:${await derivar(env, texto, sal, vueltas)}`;
}
async function comprobar(env, texto, guardado) {
  const [vueltas, sal, h] = guardado.split(':');
  return iguales(await derivar(env, texto, sal, Number(vueltas)), h);
}

const limpiar = s => String(s ?? '').trim().replace(/\s+/g, ' ');
const claveDe = s => limpiar(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function validarNombre(v) {
  const n = limpiar(v);
  if (!/^\p{L}[\p{L}\p{M}\p{N} ._-]{2,29}$/u.test(n)) throw new Fallo('El nombre debe tener de 3 a 30 letras o números y empezar con una letra.');
  return n;
}
function validarPassword(v) {
  const p = String(v ?? '');
  if (p.length < 6 || p.length > 72) throw new Fallo('La contraseña debe tener entre 6 y 72 caracteres.');
  return p;
}
function validarCodigo(v) {
  const c = String(v ?? '').trim();
  if (!/^\d{6}$/.test(c)) throw new Fallo('El código tiene 6 dígitos.');
  return c;
}
function campo(v, nombre, max, obligatorio = true) {
  const t = String(v ?? '').trim();
  if (!t && obligatorio) throw new Fallo(`Falta completar: ${nombre}.`);
  if (t.length > max) throw new Fallo(`${nombre}: máximo ${max} caracteres.`);
  return t;
}
function enlace(v, obligatorio) {
  const t = campo(v, 'Enlace', 600, obligatorio);
  if (t && !/^https:\/\/\S+$/i.test(t)) throw new Fallo('El enlace debe empezar con https://');
  return t;
}
function fecha(v) {
  const t = String(v ?? '').trim();
  if (t && !/^\d{4}-\d{2}-\d{2}$/.test(t)) throw new Fallo('Fecha no válida.');
  return t;
}
const entero = v => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new Fallo('Identificador no válido.');
  return n;
};

/* Límite de intentos para que nadie pueda adivinar contraseñas o códigos. */
async function revisarLimite(env, clave, max) {
  const f = await env.DB.prepare('SELECT cuenta, hasta FROM limites WHERE clave = ?').bind(clave).first();
  if (f && f.hasta > Date.now() && f.cuenta >= max) {
    throw new Fallo(`Demasiados intentos. Espera ${Math.ceil((f.hasta - Date.now()) / 60000)} min y vuelve a probar.`, 429);
  }
}
async function sumarLimite(env, clave, ventana = MINUTOS_15) {
  const ahora = Date.now();
  await env.DB.prepare(
    `INSERT INTO limites (clave, cuenta, hasta) VALUES (?1, 1, ?2)
     ON CONFLICT(clave) DO UPDATE SET
       cuenta = CASE WHEN limites.hasta > ?3 THEN limites.cuenta + 1 ELSE 1 END,
       hasta  = CASE WHEN limites.hasta > ?3 THEN limites.hasta ELSE ?2 END`
  ).bind(clave, ahora + ventana, ahora).run();
}
const quitarLimite = (env, clave) => env.DB.prepare('DELETE FROM limites WHERE clave = ?').bind(clave).run();

async function crearSesion(env, rol, usuarioId, duracion) {
  const token = azar(32);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sesiones WHERE expira < ?').bind(Date.now()),
    env.DB.prepare('INSERT INTO sesiones (token, rol, usuario_id, expira) VALUES (?, ?, ?, ?)')
      .bind(await sha256(token), rol, usuarioId, Date.now() + duracion),
  ]);
  return token;
}
async function leerSesion(env, request) {
  const m = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('Authorization') || '');
  if (!m) return null;
  const s = await env.DB.prepare('SELECT * FROM sesiones WHERE token = ? AND expira > ?').bind(await sha256(m[1]), Date.now()).first();
  if (!s) return null;
  // Si cambia la contraseña de profesores, las sesiones de admin anteriores dejan de valer.
  if (s.rol === 'admin') {
    const marca = await ajuste(env, 'marca_admin', '');
    if (marca !== await sha256(env.PEPPER + env.ADMIN_PASSWORD)) return null;
  }
  return s;
}

async function ajuste(env, clave, porDefecto) {
  const f = await env.DB.prepare('SELECT valor FROM ajustes WHERE clave = ?').bind(clave).first();
  return f ? f.valor : porDefecto;
}
const guardarAjuste = (env, clave, valor) =>
  env.DB.prepare('INSERT INTO ajustes (clave, valor) VALUES (?1, ?2) ON CONFLICT(clave) DO UPDATE SET valor = ?2').bind(clave, valor).run();

async function codigoNuevo(env) {
  for (let i = 0; i < 20; i++) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0];
    if (n >= 4294000000) continue;
    const c = String(n % 1000000).padStart(6, '0');
    if (!await env.DB.prepare('SELECT 1 FROM codigos WHERE codigo = ?').bind(c).first()) return c;
  }
  throw new Fallo('No se pudo generar un código. Inténtalo otra vez.', 500);
}

const yoPublico = (c, u) => ({
  nombre: u.nombre,
  foto: u.foto ? `${c.url.origin}/foto/${u.foto.slice(6)}` : null,
});

/* El alumno confirma cambios sensibles con su código de 6 dígitos. */
async function exigirCodigo(c, usuario) {
  const clave = `cod:${usuario.id}`;
  await revisarLimite(c.env, clave, 8);
  const codigo = validarCodigo(c.d.codigo);
  const f = await c.env.DB.prepare('SELECT codigo FROM codigos WHERE usuario_id = ?').bind(usuario.id).first();
  if (!f || f.codigo !== codigo) {
    await sumarLimite(c.env, clave);
    throw new Fallo('El código de verificación no es correcto.');
  }
}

/* ------------------------------ GitHub ------------------------------ */

function github(env, ruta, opciones = {}) {
  return fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/contents/${ruta}`, {
    ...opciones,
    headers: {
      'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'aurum-class',
      ...(opciones.headers || {}),
    },
  });
}

async function borrarFoto(env, ruta) {
  if (!ruta || !env.GITHUB_TOKEN || !env.GITHUB_REPO) return;
  try {
    const r = await github(env, ruta);
    if (!r.ok) return;
    const { sha } = await r.json();
    await github(env, ruta, { method: 'DELETE', body: JSON.stringify({ message: 'Eliminar foto de perfil', sha }) });
  } catch (e) { console.error('No se pudo borrar la foto', e); }
}

async function servirFoto(url, env, ctx) {
  const archivo = url.pathname.slice(6);
  const no = new Response('No encontrada', { status: 404 });
  if (!/^\d+-[a-f0-9]{32}\.jpg$/.test(archivo)) return no;
  if (!await env.DB.prepare('SELECT 1 FROM usuarios WHERE foto = ?').bind(`fotos/${archivo}`).first()) return no;
  const cache = globalThis.caches?.default;
  const guardada = cache && await cache.match(url.toString());
  if (guardada) return guardada;
  const r = await github(env, `fotos/${archivo}`, { headers: { Accept: 'application/vnd.github.raw+json' } });
  if (!r.ok) return no;
  const res = new Response(await r.arrayBuffer(), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
  });
  if (cache) ctx.waitUntil(cache.put(url.toString(), res.clone()));
  return res;
}

/* --------------------------- rutas públicas -------------------------- */

const PUBLICAS = {
  async config({ env }) {
    return { sinCodigo: (await ajuste(env, 'sin_codigo', '1')) === '1' };
  },

  async registro({ env, d, ip }) {
    await revisarLimite(env, `reg:${ip}`, 10);
    await revisarLimite(env, 'reg:global', 200);
    const nombre = validarNombre(d.nombre);
    const password = validarPassword(d.password);
    const pregunta = campo(d.pregunta, 'Pregunta de respaldo', 120);
    const respuesta = claveDe(campo(d.respuesta, 'Respuesta', 80));
    if (respuesta.length < 2) throw new Fallo('La respuesta es muy corta.');

    const conCodigo = String(d.codigo ?? '').trim() !== '';
    let codigo = null;
    if (conCodigo) {
      codigo = validarCodigo(d.codigo);
      const libre = await env.DB.prepare('SELECT 1 FROM codigos WHERE codigo = ? AND usuario_id IS NULL').bind(codigo).first();
      if (!libre) {
        await sumarLimite(env, `reg:${ip}`);
        await sumarLimite(env, 'reg:global', 3600000);
        throw new Fallo('Ese código no existe o ya fue usado. Pídele uno a tu profesor.');
      }
    } else {
      if ((await ajuste(env, 'sin_codigo', '1')) !== '1') throw new Fallo('Necesitas un código de verificación. Pídeselo a tu profesor.');
      await revisarLimite(env, `sol:${ip}`, 5);
      const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'pendiente'`).first();
      if (n >= 200) throw new Fallo('Hay demasiadas solicitudes pendientes. Pide un código a tu profesor.');
    }

    const clave = claveDe(nombre);
    if (await env.DB.prepare('SELECT 1 FROM usuarios WHERE clave = ?').bind(clave).first()) {
      await sumarLimite(env, `reg:${ip}`);
      throw new Fallo('Ese nombre ya está en uso. Agrega tu apellido, por ejemplo.');
    }

    let id;
    try {
      const r = await env.DB.prepare(
        'INSERT INTO usuarios (nombre, clave, pass, pregunta, respuesta, estado, creado) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(nombre, clave, await cifrar(env, password), pregunta, await cifrar(env, respuesta),
        conCodigo ? 'activo' : 'pendiente', Date.now()).run();
      id = r.meta.last_row_id;
    } catch (e) {
      if (/UNIQUE/i.test(String(e))) throw new Fallo('Ese nombre ya está en uso.');
      throw e;
    }

    if (conCodigo) {
      // El código se asigna solo si sigue libre (evita que dos personas usen el mismo).
      const r = await env.DB.prepare('UPDATE codigos SET usuario_id = ? WHERE codigo = ? AND usuario_id IS NULL').bind(id, codigo).run();
      if (!r.meta.changes) {
        await env.DB.prepare('DELETE FROM usuarios WHERE id = ?').bind(id).run();
        throw new Fallo('Ese código acaba de ser usado.');
      }
    } else {
      await sumarLimite(env, `sol:${ip}`, 3600000);
    }
    return { estado: conCodigo ? 'activo' : 'pendiente' };
  },

  async login({ env, d, ip, url }) {
    const clave = claveDe(d.nombre).slice(0, 40);
    const password = String(d.password ?? '').slice(0, 72);
    if (!clave || !password) throw new Fallo('Escribe tu nombre y contraseña.');
    const kPar = `log:${ip}:${clave}`, kIp = `log:${ip}`, kNom = `logn:${clave}`;
    await revisarLimite(env, kPar, 8);
    await revisarLimite(env, kIp, 60);
    await revisarLimite(env, kNom, 40);
    const fallar = async () => {
      await sumarLimite(env, kPar); await sumarLimite(env, kIp); await sumarLimite(env, kNom);
      throw new Fallo('Nombre, código o contraseña incorrectos.');
    };
    const u = await env.DB.prepare('SELECT * FROM usuarios WHERE clave = ?').bind(clave).first();
    if (!u || !await comprobar(env, password, u.pass)) await fallar();
    if (u.estado === 'pendiente') throw new Fallo('Tu cuenta espera la aprobación de un profesor.', 403);
    if (u.estado !== 'activo') throw new Fallo('Tu cuenta está bloqueada. Habla con tu profesor.', 403);
    const f = await env.DB.prepare('SELECT codigo FROM codigos WHERE usuario_id = ?').bind(u.id).first();
    const codigo = String(d.codigo ?? '').trim();
    if (!codigo) throw new Fallo('Escribe tu código de 6 dígitos.');
    if (!f || f.codigo !== codigo) await fallar();
    await quitarLimite(env, kPar);
    const token = await crearSesion(env, 'alumno', u.id, d.recordar ? 30 * DIA : DIA / 2);
    return { token, yo: yoPublico({ url }, u) };
  },

  async 'recuperar-pregunta'(c) {
    const u = await buscarParaRecuperar(c);
    return { pregunta: u.pregunta };
  },

  async 'recuperar-cambiar'(c) {
    const u = await buscarParaRecuperar(c);
    const nueva = validarPassword(c.d.password);
    const respuesta = claveDe(String(c.d.respuesta ?? '').slice(0, 80));
    const k = `rec:${u.id}`;
    await revisarLimite(c.env, k, 5);
    if (!await comprobar(c.env, respuesta, u.respuesta)) {
      await sumarLimite(c.env, k, 3600000);
      throw new Fallo('La respuesta no coincide.');
    }
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE usuarios SET pass = ? WHERE id = ?').bind(await cifrar(c.env, nueva), u.id),
      c.env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(u.id),
      c.env.DB.prepare('DELETE FROM limites WHERE clave = ? OR clave = ?').bind(k, `logn:${u.clave}`),
      c.env.DB.prepare('DELETE FROM limites WHERE clave = ?').bind(`log:${c.ip}:${u.clave}`),
    ]);
    return { ok: true };
  },

  async 'admin-login'({ env, d, ip }) {
    const k = `adm:${ip}`;
    await revisarLimite(env, k, 6);
    const dada = await sha256(env.PEPPER + String(d.password ?? ''));
    const real = await sha256(env.PEPPER + env.ADMIN_PASSWORD);
    if (!iguales(dada, real)) {
      await sumarLimite(env, k);
      throw new Fallo('Contraseña incorrecta.');
    }
    await quitarLimite(env, k);
    await guardarAjuste(env, 'marca_admin', real);
    return { token: await crearSesion(env, 'admin', null, DIA / 2) };
  },
};

async function buscarParaRecuperar({ env, d, ip }) {
  const k = `recip:${ip}`;
  await revisarLimite(env, k, 10);
  const clave = claveDe(d.nombre).slice(0, 40);
  const codigo = validarCodigo(d.codigo);
  const u = await env.DB.prepare(
    `SELECT u.* FROM usuarios u JOIN codigos c ON c.usuario_id = u.id WHERE u.clave = ? AND c.codigo = ? AND u.estado = 'activo'`
  ).bind(clave, codigo).first();
  if (!u) {
    await sumarLimite(env, k);
    throw new Fallo('El nombre y el código no coinciden con una cuenta activa.');
  }
  return u;
}

/* --------------------------- rutas del alumno ------------------------ */

/* Mejor intento de cada práctica para un alumno. */
function mejores(intentos) {
  const m = new Map();
  for (const i of intentos) {
    const a = m.get(i.practica_id);
    if (!a || i.nota > a.nota) m.set(i.practica_id, i);
  }
  return m;
}

async function practicaVisible(c) {
  const p = await c.env.DB.prepare('SELECT * FROM practicas WHERE id = ? AND visible = 1').bind(entero(c.d.id)).first();
  if (!p) throw new Fallo('Esta práctica ya no está disponible.', 404);
  return p;
}

const ALUMNO = {
  async datos(c) {
    const db = c.env.DB, id = c.yo.id;
    const [res, tar, hechas, pra, int] = await db.batch([
      db.prepare('SELECT id, curso, titulo, descripcion, fecha, enlace FROM resumenes ORDER BY fecha DESC, id DESC'),
      db.prepare('SELECT id, curso, titulo, descripcion, entrega, enlace FROM tareas ORDER BY entrega DESC, id DESC'),
      db.prepare('SELECT tarea_id FROM tareas_hechas WHERE usuario_id = ?').bind(id),
      db.prepare('SELECT * FROM practicas WHERE visible = 1 ORDER BY id DESC'),
      db.prepare('SELECT practica_id, nota, aciertos, total, creado FROM intentos WHERE usuario_id = ?').bind(id),
    ]);
    const marcadas = new Set(hechas.results.map(h => h.tarea_id));
    const mejor = mejores(int.results);
    const practicas = pra.results.map(p => {
      const usados = int.results.filter(i => i.practica_id === p.id).length;
      const m = mejor.get(p.id);
      const item = {
        id: p.id, curso: p.curso, titulo: p.titulo, descripcion: p.descripcion,
        total: JSON.parse(p.preguntas).length, intentos: p.intentos, usados, publicada: !!p.publicada,
      };
      // La nota solo viaja al celular cuando el profesor la publica.
      if (p.publicada && m) Object.assign(item, { nota: m.nota, aciertos: m.aciertos, rendidas: m.total, fecha: m.creado });
      return item;
    });
    return {
      yo: yoPublico(c, c.yo),
      resumenes: res.results,
      tareas: tar.results.map(t => ({ ...t, hecha: marcadas.has(t.id) })),
      practicas,
    };
  },

  async practica(c) {
    const p = await practicaVisible(c);
    const preguntas = JSON.parse(p.preguntas);
    const { results } = await c.env.DB.prepare('SELECT * FROM intentos WHERE usuario_id = ? AND practica_id = ?').bind(c.yo.id, p.id).all();
    const base = { id: p.id, curso: p.curso, titulo: p.titulo, descripcion: p.descripcion, intentos: p.intentos, usados: results.length };
    if (p.publicada) {
      const m = mejores(results).get(p.id);
      return {
        ...base, modo: 'revision', nota: m ? m.nota : null, aciertos: m ? m.aciertos : null,
        marcadas: m ? JSON.parse(m.respuestas) : {}, preguntas,
      };
    }
    if (results.length >= p.intentos) return { ...base, modo: 'enviada' };
    return {
      ...base, modo: 'rendir',
      preguntas: preguntas.map(q => ({ id: q.id, texto: q.texto, opciones: q.opciones })),
    };
  },

  async enviar(c) {
    const p = await practicaVisible(c);
    if (p.publicada) throw new Fallo('Las notas ya se publicaron: la práctica está cerrada.');
    const preguntas = JSON.parse(p.preguntas);
    const dadas = c.d.respuestas && typeof c.d.respuestas === 'object' ? c.d.respuestas : {};
    const ids = Object.keys(dadas);
    if (ids.some(k => !preguntas.some(q => q.id === k))) throw new Fallo('El profesor modificó la práctica. Ábrela otra vez.', 409);
    const limpias = {};
    for (const q of preguntas) {
      const r = dadas[q.id];
      if (Number.isInteger(r) && r >= 0 && r < q.opciones.length) limpias[q.id] = r;
    }
    const { n } = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM intentos WHERE usuario_id = ? AND practica_id = ?').bind(c.yo.id, p.id).first();
    if (n >= p.intentos) throw new Fallo('Ya usaste todos tus intentos.');
    const { aciertos, nota } = calificar(preguntas, limpias);
    try {
      await c.env.DB.prepare(
        'INSERT INTO intentos (usuario_id, practica_id, numero, respuestas, aciertos, total, nota, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(c.yo.id, p.id, n + 1, JSON.stringify(limpias), aciertos, preguntas.length, nota, Date.now()).run();
    } catch (e) {
      if (/UNIQUE/i.test(String(e))) throw new Fallo('Esta práctica ya se había enviado.');
      throw e;
    }
    return { ok: true, restantes: p.intentos - n - 1 };
  },

  async 'tarea-marcar'(c) {
    const id = entero(c.d.id);
    if (!await c.env.DB.prepare('SELECT 1 FROM tareas WHERE id = ?').bind(id).first()) throw new Fallo('La tarea ya no existe.', 404);
    const sql = c.d.hecha
      ? 'INSERT OR IGNORE INTO tareas_hechas (usuario_id, tarea_id) VALUES (?, ?)'
      : 'DELETE FROM tareas_hechas WHERE usuario_id = ? AND tarea_id = ?';
    await c.env.DB.prepare(sql).bind(c.yo.id, id).run();
    return { ok: true };
  },

  async 'cambiar-nombre'(c) {
    const nombre = validarNombre(c.d.nombre);
    await exigirCodigo(c, c.yo);
    const clave = claveDe(nombre);
    if (await c.env.DB.prepare('SELECT 1 FROM usuarios WHERE clave = ? AND id <> ?').bind(clave, c.yo.id).first()) {
      throw new Fallo('Ese nombre ya está en uso.');
    }
    await c.env.DB.prepare('UPDATE usuarios SET nombre = ?, clave = ? WHERE id = ?').bind(nombre, clave, c.yo.id).run();
    return { nombre };
  },

  async 'cambiar-password'(c) {
    const nueva = validarPassword(c.d.password);
    await exigirCodigo(c, c.yo);
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE usuarios SET pass = ? WHERE id = ?').bind(await cifrar(c.env, nueva), c.yo.id),
      c.env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ? AND token <> ?').bind(c.yo.id, c.sesion.token),
    ]);
    return { ok: true };
  },

  async foto(c) {
    const { env } = c;
    if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) throw new Fallo('Las fotos todavía no están configuradas. Avisa a tu profesor.', 503);
    const b64 = String(c.d.imagen ?? '');
    if (b64.length > 280000 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new Fallo('La imagen no es válida o pesa demasiado.');
    const k = `foto:${c.yo.id}`;
    await revisarLimite(env, k, 5);
    await sumarLimite(env, k, 3600000);
    const ruta = `fotos/${c.yo.id}-${azar(16)}.jpg`;
    const r = await github(env, ruta, { method: 'PUT', body: JSON.stringify({ message: `Foto de perfil del usuario ${c.yo.id}`, content: b64 }) });
    if (!r.ok) {
      console.error('GitHub', r.status, await r.text());
      throw new Fallo(`GitHub no aceptó la foto (error ${r.status}). Avisa a tu profesor.`, 502);
    }
    const anterior = c.yo.foto;
    await env.DB.prepare('UPDATE usuarios SET foto = ? WHERE id = ?').bind(ruta, c.yo.id).run();
    await borrarFoto(env, anterior);
    return { foto: yoPublico(c, { ...c.yo, foto: ruta }).foto };
  },
};

function calificar(preguntas, respuestas) {
  const aciertos = preguntas.filter(q => respuestas[q.id] === q.correcta).length;
  const nota = Math.round((aciertos / preguntas.length) * 200) / 10; // escala de 0 a 20
  return { aciertos, nota };
}

/* --------------------------- rutas del profesor ---------------------- */

function validarPreguntas(lista) {
  if (!Array.isArray(lista) || !lista.length) throw new Fallo('Agrega al menos una pregunta.');
  if (lista.length > 50) throw new Fallo('Máximo 50 preguntas por práctica.');
  const vistos = new Set();
  return lista.map((q, i) => {
    const n = i + 1;
    const texto = campo(q?.texto, `Pregunta ${n}`, 700);
    if (!Array.isArray(q.opciones) || q.opciones.length < 2 || q.opciones.length > 5) throw new Fallo(`Pregunta ${n}: usa de 2 a 5 alternativas.`);
    const opciones = q.opciones.map(o => campo(o, `Alternativa de la pregunta ${n}`, 300));
    if (!Number.isInteger(q.correcta) || q.correcta < 0 || q.correcta >= opciones.length) throw new Fallo(`Pregunta ${n}: marca la respuesta correcta.`);
    let id = /^[a-z0-9]{6,24}$/.test(q.id || '') && !vistos.has(q.id) ? q.id : azar(6);
    vistos.add(id);
    return { id, texto, opciones, correcta: q.correcta, explicacion: campo(q.explicacion, `Explicación ${n}`, 700, false) };
  });
}

const TABLAS = { resumen: 'resumenes', tarea: 'tareas', practica: 'practicas' };

const ADMIN = {
  async 'admin-datos'({ env }) {
    const db = env.DB;
    const [usu, cod, res, tar, pra] = await db.batch([
      // Solo el nombre de usuario: ni contraseñas ni respuestas salen del servidor.
      db.prepare('SELECT u.id, u.nombre, u.estado, u.creado, c.codigo IS NOT NULL AS conCodigo FROM usuarios u LEFT JOIN codigos c ON c.usuario_id = u.id ORDER BY u.clave'),
      db.prepare('SELECT codigo, creado FROM codigos WHERE usuario_id IS NULL ORDER BY creado DESC, codigo'),
      db.prepare('SELECT * FROM resumenes ORDER BY fecha DESC, id DESC'),
      db.prepare('SELECT * FROM tareas ORDER BY entrega DESC, id DESC'),
      db.prepare('SELECT p.*, (SELECT COUNT(DISTINCT usuario_id) FROM intentos i WHERE i.practica_id = p.id) AS entregas FROM practicas p ORDER BY p.id DESC'),
    ]);
    return {
      estudiantes: usu.results,
      codigos: cod.results,
      resumenes: res.results,
      tareas: tar.results,
      practicas: pra.results.map(p => ({ ...p, preguntas: JSON.parse(p.preguntas) })),
      sinCodigo: (await ajuste(env, 'sin_codigo', '1')) === '1',
      fotos: !!(env.GITHUB_TOKEN && env.GITHUB_REPO),
    };
  },

  async 'admin-estudiante'({ env, d }) {
    const db = env.DB, id = entero(d.id);
    const u = await db.prepare('SELECT id, estado, foto FROM usuarios WHERE id = ?').bind(id).first();
    if (!u) throw new Fallo('El estudiante ya no existe.', 404);
    const actual = async () => (await db.prepare('SELECT codigo FROM codigos WHERE usuario_id = ?').bind(id).first())?.codigo;
    const asignar = async codigo => {
      await db.batch([
        db.prepare('DELETE FROM codigos WHERE usuario_id = ?').bind(id),
        db.prepare('INSERT INTO codigos (codigo, usuario_id, creado) VALUES (?1, ?2, ?3) ON CONFLICT(codigo) DO UPDATE SET usuario_id = ?2').bind(codigo, id, Date.now()),
      ]);
      await db.prepare('DELETE FROM limites WHERE clave = ?').bind(`cod:${id}`).run();
    };
    switch (d.accion) {
      case 'aprobar':
      case 'activar': {
        let codigo = await actual();
        if (!codigo) { codigo = await codigoNuevo(env); await asignar(codigo); }
        await db.prepare(`UPDATE usuarios SET estado = 'activo' WHERE id = ?`).bind(id).run();
        return { codigo };
      }
      case 'bloquear':
        await db.batch([
          db.prepare(`UPDATE usuarios SET estado = 'bloqueado' WHERE id = ?`).bind(id),
          db.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(id),
        ]);
        return { ok: true };
      case 'ver-codigo':
        return { codigo: (await actual()) || null };
      case 'cambiar-codigo': {
        let codigo;
        if (String(d.codigo ?? '').trim()) {
          codigo = validarCodigo(d.codigo);
          const otro = await db.prepare('SELECT usuario_id FROM codigos WHERE codigo = ?').bind(codigo).first();
          if (otro && otro.usuario_id !== null && otro.usuario_id !== id) throw new Fallo('Ese código ya pertenece a otro estudiante.');
        } else codigo = await codigoNuevo(env);
        await asignar(codigo);
        return { codigo };
      }
      case 'borrar':
        await db.batch([
          db.prepare('DELETE FROM codigos WHERE usuario_id = ?').bind(id),
          db.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(id),
          db.prepare('DELETE FROM intentos WHERE usuario_id = ?').bind(id),
          db.prepare('DELETE FROM tareas_hechas WHERE usuario_id = ?').bind(id),
          db.prepare('DELETE FROM usuarios WHERE id = ?').bind(id),
        ]);
        await borrarFoto(env, u.foto);
        return { ok: true };
      case 'quitar-foto':
        await db.prepare('UPDATE usuarios SET foto = NULL WHERE id = ?').bind(id).run();
        await borrarFoto(env, u.foto);
        return { ok: true };
      default:
        throw new Fallo('Acción no reconocida.');
    }
  },

  async 'admin-codigos'({ env, d }) {
    const db = env.DB;
    if (d.accion === 'generar') {
      const n = Math.min(Math.max(Math.trunc(Number(d.cantidad)) || 1, 1), 40);
      const nuevos = new Set();
      while (nuevos.size < n) {
        const c = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
        nuevos.add(c);
      }
      await db.batch([...nuevos].map(c => db.prepare('INSERT OR IGNORE INTO codigos (codigo, creado) VALUES (?, ?)').bind(c, Date.now())));
      return { ok: true };
    }
    const codigo = validarCodigo(d.codigo);
    if (d.accion === 'agregar') {
      const r = await db.prepare('INSERT OR IGNORE INTO codigos (codigo, creado) VALUES (?, ?)').bind(codigo, Date.now()).run();
      if (!r.meta.changes) throw new Fallo('Ese código ya existe.');
      return { ok: true };
    }
    if (d.accion === 'borrar') {
      await db.prepare('DELETE FROM codigos WHERE codigo = ? AND usuario_id IS NULL').bind(codigo).run();
      return { ok: true };
    }
    throw new Fallo('Acción no reconocida.');
  },

  async 'admin-guardar'({ env, d }) {
    const db = env.DB, x = d.datos || {};
    const id = d.id ? entero(d.id) : null;
    const comun = { curso: campo(x.curso, 'Curso', 60), titulo: campo(x.titulo, 'Título', 140), descripcion: campo(x.descripcion, 'Descripción', 1500, false) };
    let fila;
    if (d.tipo === 'resumen') {
      fila = { ...comun, fecha: fecha(x.fecha), enlace: enlace(x.enlace, true) };
    } else if (d.tipo === 'tarea') {
      fila = { ...comun, entrega: fecha(x.entrega), enlace: enlace(x.enlace, false) };
    } else if (d.tipo === 'practica') {
      const preguntas = validarPreguntas(x.preguntas);
      const intentos = Math.min(Math.max(Math.trunc(Number(x.intentos)) || 1, 1), 10);
      fila = { ...comun, preguntas: JSON.stringify(preguntas), intentos, visible: x.visible ? 1 : 0 };
      if (id) {
        const antes = await db.prepare('SELECT preguntas FROM practicas WHERE id = ?').bind(id).first();
        if (!antes) throw new Fallo('La práctica ya no existe.', 404);
        const { results } = await db.prepare('SELECT id, respuestas FROM intentos WHERE practica_id = ?').bind(id).all();
        if (results.length) {
          const viejas = JSON.parse(antes.preguntas);
          const mismas = viejas.length === preguntas.length &&
            viejas.every(v => preguntas.some(q => q.id === v.id && q.opciones.length === v.opciones.length));
          if (!mismas) throw new Fallo('Ya hay estudiantes que la rindieron: puedes corregir textos y la respuesta correcta, pero no agregar ni quitar preguntas o alternativas. Usa «Duplicar» para crear otra.');
          // Si cambió una respuesta correcta, se vuelven a calificar los envíos.
          if (viejas.some(v => preguntas.find(q => q.id === v.id).correcta !== v.correcta)) {
            const cambios = results.map(i => {
              const r = calificar(preguntas, JSON.parse(i.respuestas));
              return db.prepare('UPDATE intentos SET aciertos = ?, nota = ? WHERE id = ?').bind(r.aciertos, r.nota, i.id);
            });
            await db.batch(cambios);
          }
        }
      }
    } else throw new Fallo('Tipo no reconocido.');

    const tabla = TABLAS[d.tipo], cols = Object.keys(fila), vals = Object.values(fila);
    if (id) {
      const r = await db.prepare(`UPDATE ${tabla} SET ${cols.map(k => `${k} = ?`).join(', ')} WHERE id = ?`).bind(...vals, id).run();
      if (!r.meta.changes) throw new Fallo('Ese elemento ya no existe.', 404);
      return { id };
    }
    const r = await db.prepare(`INSERT INTO ${tabla} (${cols.join(', ')}, creado) VALUES (${cols.map(() => '?').join(', ')}, ?)`).bind(...vals, Date.now()).run();
    return { id: r.meta.last_row_id };
  },

  async 'admin-borrar'({ env, d }) {
    if (!Object.hasOwn(TABLAS, d.tipo)) throw new Fallo('Tipo no reconocido.');
    const db = env.DB, id = entero(d.id);
    const pasos = [db.prepare(`DELETE FROM ${TABLAS[d.tipo]} WHERE id = ?`).bind(id)];
    if (d.tipo === 'tarea') pasos.push(db.prepare('DELETE FROM tareas_hechas WHERE tarea_id = ?').bind(id));
    if (d.tipo === 'practica') pasos.push(db.prepare('DELETE FROM intentos WHERE practica_id = ?').bind(id));
    await db.batch(pasos);
    return { ok: true };
  },

  async 'admin-publicar'({ env, d }) {
    await env.DB.prepare('UPDATE practicas SET publicada = ? WHERE id = ?').bind(d.publicada ? 1 : 0, entero(d.id)).run();
    return { ok: true };
  },

  async 'admin-notas'({ env, d }) {
    const db = env.DB;
    const { results: alumnos } = await db.prepare(`SELECT id, nombre FROM usuarios WHERE estado = 'activo' ORDER BY clave`).all();
    if (d.id) {
      const { results } = await db.prepare('SELECT usuario_id, practica_id, nota, aciertos, total, creado FROM intentos WHERE practica_id = ?').bind(entero(d.id)).all();
      return {
        filas: alumnos.map(a => {
          const suyos = results.filter(i => i.usuario_id === a.id);
          const m = suyos.sort((x, y) => y.nota - x.nota)[0];
          return { id: a.id, nombre: a.nombre, usados: suyos.length, nota: m?.nota ?? null, aciertos: m?.aciertos ?? null, total: m?.total ?? null, fecha: m?.creado ?? null };
        }),
      };
    }
    // Promedio general: mejor intento de cada práctica con notas publicadas.
    const { results } = await db.prepare(
      'SELECT i.usuario_id, i.practica_id, MAX(i.nota) AS nota FROM intentos i JOIN practicas p ON p.id = i.practica_id WHERE p.publicada = 1 GROUP BY i.usuario_id, i.practica_id'
    ).all();
    return {
      filas: alumnos.map(a => {
        const n = results.filter(i => i.usuario_id === a.id).map(i => i.nota);
        return { id: a.id, nombre: a.nombre, rendidas: n.length, promedio: n.length ? Math.round(n.reduce((s, v) => s + v, 0) / n.length * 10) / 10 : null };
      }),
    };
  },

  async 'admin-reiniciar'({ env, d }) {
    await env.DB.prepare('DELETE FROM intentos WHERE usuario_id = ? AND practica_id = ?').bind(entero(d.usuario), entero(d.practica)).run();
    return { ok: true };
  },

  async 'admin-ajustes'({ env, d }) {
    await guardarAjuste(env, 'sin_codigo', d.sinCodigo ? '1' : '0');
    return { ok: true };
  },
};
