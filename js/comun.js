/* Funciones compartidas por la app de estudiantes y el panel de profesores. */
const API = String(window.AURUM_API || '').trim().replace(/\/+$/, '');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const guardado = {
  leer(k, sesion) { try { return (sesion ? sessionStorage : localStorage).getItem(k); } catch { return null; } },
  poner(k, v, sesion) { try { (sesion ? sessionStorage : localStorage).setItem(k, v); } catch { /* modo privado */ } },
  quitar(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* modo privado */ } },
};

async function api(accion, datos = {}, token) {
  if (!API) throw new Error('Falta la dirección del servidor en config.js.');
  let r;
  try {
    r = await fetch(`${API}/api/${accion}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(datos),
    });
  } catch {
    throw new Error('No hay conexión con el servidor. Revisa tu internet.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.error || `El servidor respondió con el error ${r.status}.`);
    e.estado = r.status;
    throw e;
  }
  return j;
}

const TRAZOS = {
  inicio: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  clases: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  tareas: '<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4V3h6v1M8.500 12l2.5 2.500L16 10"/>',
  practicas: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  notas: '<path d="M5 20v-7M12 20V4M19 20v-10"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/>',
  candado: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.500v2"/>',
  codigo: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 12h.01M12 12h.01M17 12h.01"/>',
  ojo: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  ojoNo: '<path d="M3 3l18 18M10.500 5.100A11 11 0 0 1 22 12a17 17 0 0 1-2.600 3.500M6.200 6.700C3.500 8.600 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4.200-.900"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5"/>',
  luna: '<path d="M20 15A8.500 8.500 0 0 1 9 4a8.500 8.500 0 1 0 11 11z"/>',
  salir: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M16 8l4 4-4 4M20 12H9"/>',
  atras: '<path d="m15 5-7 7 7 7"/>',
  ir: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  camara: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.500" r="3.500"/>',
  bajar: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  usuarios: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4.500a4 4 0 0 1 0 7.500M18 15.500c2.500.600 4 2.500 4 5.500"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
};
const icono = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n] || ''}</svg>`;

function aviso(texto, mal = false) {
  let caja = $('#avisos');
  if (!caja) { caja = document.createElement('div'); caja.id = 'avisos'; caja.setAttribute('role', 'status'); }
  // Dentro de una ventana abierta, el aviso debe ir en ella para que se vea.
  (document.querySelector('dialog[open]') || document.body).append(caja);
  const a = document.createElement('div');
  a.className = 'aviso' + (mal ? ' mal' : '');
  a.textContent = texto;
  caja.append(a);
  setTimeout(() => a.remove(), mal ? 6000 : 3500);
}

const temaActual = () => document.documentElement.dataset.tema;
function cambiarTema() {
  const t = temaActual() === 'oscuro' ? 'claro' : 'oscuro';
  document.documentElement.dataset.tema = t;
  guardado.poner('ac_tema', t);
  const m = $('meta[name="theme-color"]');
  if (m) m.content = t === 'claro' ? '#f0f0f0' : '#000000';
}
const botonTema = (clase = 'redondo') =>
  `<button type="button" class="${clase} b-tema" data-act="tema" aria-label="Cambiar entre tema claro y oscuro">${icono('sol')}${icono('luna')}</button>`;

/* Logo, nombre y lema sobre la tarjeta de ingreso. */
const marcaAcceso = lema => `<header class="marca-acceso"><span class="insignia"><span class="logo" aria-hidden="true"></span></span>
  <p class="nombre-app">Aurum<span>Class</span></p><p class="lema">${lema}</p></header>`;

/* Campo de formulario con etiqueta, icono y botón para ver la contraseña. */
function entrada({ id, etiqueta, ico, tipo = 'text', extra = '', ayuda = '' }) {
  const ver = tipo === 'password' ? `<button type="button" class="ver" data-act="ver" aria-label="Mostrar contraseña">${icono('ojo')}</button>` : '';
  return `<div class="campo"><label for="${id}">${etiqueta}</label>
    <div class="caja">${ico ? icono(ico) : ''}<input id="${id}" name="${id.replace(/^.*-/, '')}" type="${tipo}" ${extra}>${ver}</div>
    ${ayuda ? `<p class="ayuda">${ayuda}</p>` : ''}</div>`;
}
const ATR_CODIGO = 'inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="off" title="6 dígitos" placeholder="6 dígitos"';

function verPassword(boton) {
  const i = boton.parentElement.querySelector('input');
  const ver = i.type === 'password';
  i.type = ver ? 'text' : 'password';
  boton.innerHTML = icono(ver ? 'ojoNo' : 'ojo');
  boton.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
}

/* Bloquea el botón mientras se envía y muestra los errores. */
async function ocupado(boton, tarea) {
  if (boton?.disabled) return;
  if (boton) { boton.disabled = true; boton.classList.add('cargando'); }
  try { return await tarea(); }
  catch (e) { aviso(e.message, true); }
  finally { if (boton?.isConnected) { boton.disabled = false; boton.classList.remove('cargando'); } }
}

const hoyISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
function fechaCorta(v) {
  if (!v) return '';
  const d = typeof v === 'number' ? new Date(v) : new Date(`${v}T12:00:00`);
  return d.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' });
}
const num = n => Number(n).toLocaleString('es-PE', { maximumFractionDigits: 1 });

/* Convierte un enlace de Drive o Documentos en vista previa incrustable. */
function vistaDrive(url) {
  let m = /^https:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/.exec(url);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  m = /^https:\/\/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([\w-]+)/.exec(url);
  if (m) return `https://docs.google.com/${m[1]}/d/${m[2]}/preview`;
  return null;
}
const enlaceSeguro = u => /^https:\/\//i.test(u || '') ? esc(u) : '#';
