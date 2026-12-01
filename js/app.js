/* Aurum Class — app de estudiantes */
const raiz = $('#app');
const S = {
  token: guardado.leer('ac_token') || guardado.leer('ac_token', true),
  datos: null, cargado: 0, busqueda: '', prueba: null, ruta: '',
  auth: 'entrar', pregunta: null, recup: null, sinCodigo: true, instalar: null,
  frase: Math.floor(Math.random() * 1000),
};
const PREGUNTAS = [
  '¿Cómo se llama tu mamá?',
  '¿En qué ciudad naciste?',
  '¿Cómo se llamó tu primera mascota?',
  '¿Cómo se llama tu escuela de primaria?',
];
const NAV = [
  ['inicio', 'Inicio'], ['clases', 'Clases'], ['tareas', 'Tareas'], ['practicas', 'Prácticas'], ['notas', 'Notas'],
];
const logo = (clase = '') => `<span class="logo ${clase}" role="img" aria-label="Aurum Pre Academy"></span>`;

/* ------------------------------ acceso ------------------------------ */

function pintarAcceso() {
  const v = S.auth;
  const titulos = {
    entrar: ['Ingresa a tu cuenta', ''],
    crear: ['Crea tu cuenta', 'Solo para estudiantes de la academia'],
    recuperar: ['Recupera tu acceso', S.pregunta ? 'Responde tu pregunta de respaldo' : 'Primero, tu nombre y tu código'],
  };
  let cuerpo = '';
  if (v === 'entrar') {
    cuerpo = `<form data-form="entrar">
      ${entrada({ id: 'e-nombre', etiqueta: 'Nombre', ico: 'perfil', extra: 'required autocomplete="username" maxlength="30" placeholder="Nombre de usuario"' })}
      ${entrada({ id: 'e-codigo', etiqueta: 'Código', ico: 'codigo', extra: ATR_CODIGO.replace('placeholder="6 dígitos"', 'placeholder="Código de 6 dígitos"') })}
      ${entrada({ id: 'e-password', etiqueta: 'Contraseña', ico: 'candado', tipo: 'password', extra: 'required autocomplete="current-password" maxlength="72" placeholder="Contraseña"' })}
      <div class="entre"><label class="marca"><input type="checkbox" name="recordar" checked> Recordarme</label>
      <button type="button" class="enlace" data-act="auth" data-v="recuperar">¿Olvidaste tu contraseña?</button></div>
      <button class="boton ancho">${icono('candado')}Ingresar</button></form>
      <p class="pie">¿Aún no tienes cuenta? <button class="enlace" data-act="auth" data-v="crear">Regístrate</button></p>`;
  } else if (v === 'crear') {
    cuerpo = `<form data-form="crear">
      ${entrada({ id: 'c-nombre', etiqueta: 'Nombre de usuario', ico: 'perfil', extra: 'required minlength="3" maxlength="30" autocomplete="username"' })}
      ${entrada({ id: 'c-codigo', etiqueta: 'Código de verificación', ico: 'codigo', extra: ATR_CODIGO + (S.sinCodigo ? '' : ' required'), ayuda: S.sinCodigo ? 'Te lo da tu profesor. Si no tienes, déjalo vacío y un profesor aprobará tu cuenta.' : 'Te lo da tu profesor.' })}
      ${entrada({ id: 'c-password', etiqueta: 'Contraseña', ico: 'candado', tipo: 'password', extra: 'required minlength="6" maxlength="72" autocomplete="new-password" placeholder="Mínimo 6 caracteres"' })}
      ${entrada({ id: 'c-repetir', etiqueta: 'Repite la contraseña', ico: 'candado', tipo: 'password', extra: 'required maxlength="72" autocomplete="new-password"' })}
      <div class="campo"><label for="c-pregunta">Pregunta de respaldo</label><div class="caja"><select id="c-pregunta" name="pregunta">${PREGUNTAS.map(p => `<option>${p}</option>`).join('')}</select></div></div>
      ${entrada({ id: 'c-respuesta', etiqueta: 'Tu respuesta', extra: 'required minlength="2" maxlength="80" autocomplete="off"', ayuda: 'La necesitarás si olvidas tu contraseña.' })}
      <button class="boton ancho">Crear cuenta</button></form>
      <p class="pie">¿Ya tienes cuenta? <button class="enlace" data-act="auth" data-v="entrar">Ingresa</button></p>`;
  } else if (v === 'recuperar') {
    cuerpo = S.pregunta ? `<form data-form="recuperar2">
      <p class="pregunta-resp">${esc(S.pregunta)}</p>
      ${entrada({ id: 'r-respuesta', etiqueta: 'Tu respuesta', extra: 'required maxlength="80" autocomplete="off"' })}
      ${entrada({ id: 'r-password', etiqueta: 'Contraseña nueva', ico: 'candado', tipo: 'password', extra: 'required minlength="6" maxlength="72" autocomplete="new-password"' })}
      ${entrada({ id: 'r-repetir', etiqueta: 'Repite la contraseña nueva', ico: 'candado', tipo: 'password', extra: 'required maxlength="72" autocomplete="new-password"' })}
      <button class="boton ancho">Guardar contraseña</button></form>
      <p class="pie"><button class="enlace" data-act="auth" data-v="entrar">Volver a ingresar</button></p>`
    : `<form data-form="recuperar1">
      ${entrada({ id: 'r-nombre', etiqueta: 'Nombre', ico: 'perfil', extra: 'required maxlength="30" autocomplete="username"' })}
      ${entrada({ id: 'r-codigo', etiqueta: 'Código', ico: 'codigo', extra: ATR_CODIGO + ' required', ayuda: 'Si no lo recuerdas, pídeselo a tu profesor.' })}
      <button class="boton ancho">Continuar</button></form>
      <p class="pie"><button class="enlace" data-act="auth" data-v="entrar">Volver a ingresar</button></p>`;
  } else {
    cuerpo = `<div class="espera">${icono('check')}<h2>Solicitud enviada</h2>
      <p>Un profesor revisará tu cuenta. Cuando la apruebe te dará tu código de 6 dígitos para ingresar.</p>
      <button class="boton ancho" data-act="auth" data-v="entrar">Entendido</button></div>`;
  }
  const t = titulos[v];
  raiz.innerHTML = `<main class="acceso ${v !== 'entrar' ? 'largo' : ''}">
    ${botonTema('redondo flotante')}
    <img class="banner-acceso" src="assets/banner.jpg" width="1600" height="1036" alt="Aurum Pre Academy: estudiantes trabajando con sus laptops">
    <div class="columna-acceso">
      ${marcaAcceso('Tus clases, prácticas y notas')}
      <section class="vidrio">${t ? `<h1>${t[0]}</h1>${t[1] ? `<p class="sub">${t[1]}</p>` : ''}` : ''}
      ${API ? '' : '<p class="alerta">Falta conectar el servidor: pega la dirección de tu Worker en <b>config.js</b>.</p>'}
      ${cuerpo}</section>
    </div></main>`;
}

async function irAcceso(v) {
  S.auth = v; S.pregunta = null; S.recup = null;
  pintarAcceso();
  window.scrollTo(0, 0);
  if (v === 'crear' && API) {
    try {
      const c = await api('config');
      if (c.sinCodigo !== S.sinCodigo) {
        S.sinCodigo = c.sinCodigo;
        if (S.auth === 'crear' && !$('#c-nombre')?.value) pintarAcceso();
      }
    } catch { /* se avisará al enviar */ }
  }
}

function cerrarSesion(mensaje) {
  guardado.quitar('ac_token');
  S.token = null; S.datos = null; S.prueba = null; S.busqueda = ''; S.cargado = 0;
  history.replaceState(null, '', location.pathname);
  irAcceso('entrar');
  if (mensaje) aviso(mensaje, true);
}

/* Llamadas con sesión: si venció, vuelve al inicio de sesión. */
async function pedir(accion, datos) {
  try { return await api(accion, datos, S.token); }
  catch (e) {
    if (e.estado === 401) { cerrarSesion(); }
    throw e;
  }
}

/* ------------------------------ cálculos ---------------------------- */

const conNota = () => S.datos.practicas.filter(p => p.publicada && p.nota !== undefined);
const promedio = lista => lista.length ? lista.reduce((s, p) => s + p.nota, 0) / lista.length : null;
const pendientes = () => S.datos.practicas.filter(p => !p.publicada && p.usados < p.intentos);
const tareasPend = () => S.datos.tareas.filter(t => !t.hecha);

function estado(p) {
  if (p.publicada) return p.nota !== undefined ? ['listo', `Nota ${num(p.nota)}`] : ['gris', 'Cerrada, no la rendiste'];
  if (p.usados >= p.intentos) return ['gris', 'Enviada, nota por publicar'];
  if (p.usados > 0) return ['oro', `Intento ${p.usados + 1} de ${p.intentos} disponible`];
  return ['oro', 'Pendiente'];
}

/* ------------------------------ piezas ------------------------------ */

const avatar = (clase = '') => S.datos.yo.foto
  ? `<img class="avatar ${clase}" src="${esc(S.datos.yo.foto)}" alt="Tu foto de perfil">`
  : `<span class="avatar ${clase}" aria-hidden="true">${esc([...S.datos.yo.nombre][0].toUpperCase())}</span>`;

const vacio = (texto) => `<p class="vacio">${texto}</p>`;

const tarjetaClase = r => `<article class="ficha clase" data-buscar="${esc(`${r.titulo} ${r.curso}`.toLowerCase())}">
  <a class="portada" href="#clase/${r.id}" tabindex="-1" aria-hidden="true">${icono('clases')}<span>${esc(r.curso)}</span></a>
  <div class="cuerpo"><h3><a href="#clase/${r.id}">${esc(r.titulo)}</a></h3>
  <p class="dato">${esc(fechaCorta(r.fecha))}</p></div></article>`;

function tarjetaPractica(p) {
  const [tono, texto] = estado(p);
  return `<a class="ficha practica" href="#practica/${p.id}" data-buscar="${esc(`${p.titulo} ${p.curso}`.toLowerCase())}">
    <div class="cuerpo"><p class="curso">${esc(p.curso)}</p><h3>${esc(p.titulo)}</h3>
    <p class="dato">${p.total} preguntas</p><span class="pastilla ${tono}">${esc(texto)}</span></div></a>`;
}

function tarjetaTarea(t) {
  const vencida = !t.hecha && t.entrega && t.entrega < hoyISO();
  return `<article class="ficha tarea ${t.hecha ? 'hecha' : ''}" data-buscar="${esc(`${t.titulo} ${t.curso}`.toLowerCase())}">
    <label class="tic"><input type="checkbox" data-tarea="${t.id}" ${t.hecha ? 'checked' : ''}><span class="solo-lector">Marcar «${esc(t.titulo)}» como hecha</span></label>
    <div class="cuerpo"><p class="curso">${esc(t.curso)}</p><h3>${esc(t.titulo)}</h3>
    ${t.descripcion ? `<p class="texto">${esc(t.descripcion)}</p>` : ''}
    <p class="fila">${t.entrega ? `<span class="pastilla ${vencida ? 'mal' : 'gris'}">${vencida ? 'Venció' : 'Entrega'} ${esc(fechaCorta(t.entrega))}</span>` : ''}
    ${t.enlace ? `<a class="enlace" href="${enlaceSeguro(t.enlace)}" target="_blank" rel="noopener">Abrir material</a>` : ''}</p></div></article>`;
}

const seccion = (titulo, destino, contenido) => `<section class="bloque"><div class="entre"><h2>${titulo}</h2>
  ${destino ? `<a class="enlace" href="#${destino}">Ver todo</a>` : ''}</div>${contenido}</section>`;

const cabeza = (titulo, extra = '') => `<header class="cabeza">
  <a class="redondo" href="#inicio" aria-label="Volver al inicio">${icono('atras')}</a><h1>${titulo}</h1>
  <a href="#perfil" aria-label="Mi perfil">${avatar()}</a></header>${extra}`;

const buscador = texto => `<label class="buscador">${icono('buscar')}<span class="solo-lector">Buscar</span>
  <input type="search" id="buscar" placeholder="${texto}" value="${esc(S.busqueda)}"></label>`;

const botonInstalar = () => {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (!S.instalar && !ios) return '';
  return `<div class="instalar ficha"><div class="cuerpo"><h3>Instala Aurum Class</h3>
    <p class="texto">${S.instalar ? 'Ábrela desde tu pantalla de inicio, como cualquier app.' : 'En Safari toca Compartir y luego «Agregar a inicio».'}</p></div>
    ${S.instalar ? `<button class="boton chico" data-act="instalar">${icono('bajar')}Instalar</button>` : ''}</div>`;
};

/* ------------------------- frases de estudio ------------------------ */

const fraseActual = () => FRASES[S.frase % FRASES.length];
const tarjetaFrase = () => `<div class="frase"><p id="frase">${esc(fraseActual())}</p>
  <button type="button" data-act="frase" aria-label="Ver otra frase">${icono('ir')}</button></div>`;
let relojFrase;
function otraFrase() {
  S.frase++;
  const p = $('#frase');
  if (!p) return;
  p.textContent = fraseActual();
  p.classList.remove('entra'); void p.offsetWidth; p.classList.add('entra');
}
/* Cambia sola cada 10 segundos, salvo que el equipo pida menos movimiento. */
function rotarFrases() {
  clearInterval(relojFrase);
  relojFrase = setInterval(() => {
    if (!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches && $('#frase')) otraFrase();
  }, 10000);
}
rotarFrases();

/* ------------------------------ vistas ------------------------------ */

const VISTAS = {
  inicio() {
    const d = S.datos, pend = pendientes(), tp = tareasPend(), prom = promedio(conNota());
    const atajos = [['clases', 'Clases', ''], ['tareas', 'Tareas', tp.length], ['practicas', 'Prácticas', pend.length], ['notas', 'Notas', '']];
    const faltan = [[pend.length, 'práctica', 'prácticas'], [tp.length, 'tarea', 'tareas']]
      .filter(([n]) => n).map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`).join(' y ');
    return `<header class="heroe">
        <img class="banner" src="assets/banner.jpg" width="1600" height="1036" alt="Aurum Pre Academy">
        <div class="saludo entre"><div><p>Hola,</p><h1>${esc(d.yo.nombre)}</h1></div><a href="#perfil" aria-label="Mi perfil">${avatar('medio')}</a></div>
        <p class="resumen-heroe">${faltan ? `Tienes ${faltan} por hacer.` : 'Estás al día. Buen trabajo.'}</p>
        ${tarjetaFrase()}
        ${buscador('Buscar clase, tarea o práctica')}
      </header>
      <nav class="atajos" aria-label="Accesos rápidos">${atajos.map(([r, t, n]) => `<a href="#${r}"><span>${icono(r)}${n ? `<b>${n}</b>` : ''}</span>${t}</a>`).join('')}</nav>
      ${botonInstalar()}
      <p class="vacio oculto" id="sin-resultados">No hay resultados. Prueba con otra palabra.</p>
      ${seccion('Prácticas por rendir', 'practicas', pend.length ? `<div class="rejilla">${(S.busqueda ? d.practicas : pend.slice(0, 4)).map(tarjetaPractica).join('')}</div>` : (S.busqueda ? `<div class="rejilla">${d.practicas.map(tarjetaPractica).join('')}</div>` : vacio('No tienes prácticas pendientes.')))}
      ${seccion('Últimas clases', 'clases', d.resumenes.length ? `<div class="rejilla">${(S.busqueda ? d.resumenes : d.resumenes.slice(0, 4)).map(tarjetaClase).join('')}</div>` : vacio('Aquí aparecerán los resúmenes de las clases.'))}
      ${seccion('Tareas', 'tareas', tp.length || S.busqueda ? `<div class="lista">${(S.busqueda ? d.tareas : tp.slice(0, 3)).map(tarjetaTarea).join('')}</div>` : vacio('No tienes tareas pendientes.'))}
      ${prom !== null ? `<a class="ficha promedio-mini" href="#notas"><div class="cuerpo"><h3>Tu promedio</h3><p class="texto">En ${conNota().length} ${conNota().length === 1 ? 'práctica calificada' : 'prácticas calificadas'}</p></div><strong>${num(prom)}</strong></a>` : ''}`;
  },

  clases() {
    const l = S.datos.resumenes;
    return cabeza('Resúmenes de clases', buscador('Buscar por tema o curso')) +
      (l.length ? `<div class="rejilla">${l.map(tarjetaClase).join('')}</div><p class="vacio oculto" id="sin-resultados">No hay resultados.</p>` : vacio('Todavía no hay resúmenes publicados.'));
  },

  clase(id) {
    const r = S.datos.resumenes.find(x => x.id === Number(id));
    if (!r) return cabeza('Clase') + vacio('Ese resumen ya no está disponible.');
    const marco = vistaDrive(r.enlace);
    return cabeza(esc(r.curso)) + `<article class="detalle ficha"><div class="cuerpo"><h2>${esc(r.titulo)}</h2>
      <p class="dato">${esc(fechaCorta(r.fecha))}</p>${r.descripcion ? `<p class="texto">${esc(r.descripcion)}</p>` : ''}
      ${marco ? `<iframe src="${esc(marco)}" title="${esc(r.titulo)}" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe>` : ''}
      <a class="boton" href="${enlaceSeguro(r.enlace)}" target="_blank" rel="noopener">Abrir en Drive</a></div></article>`;
  },

  tareas() {
    const pend = tareasPend(), listas = S.datos.tareas.filter(t => t.hecha);
    if (!S.datos.tareas.length) return cabeza('Tareas') + vacio('Todavía no hay tareas publicadas.');
    return cabeza('Tareas', buscador('Buscar tarea')) +
      seccion(`Por hacer (${pend.length})`, '', pend.length ? `<div class="lista">${pend.map(tarjetaTarea).join('')}</div>` : vacio('No te falta ninguna.')) +
      (listas.length ? seccion(`Hechas (${listas.length})`, '', `<div class="lista">${listas.map(tarjetaTarea).join('')}</div>`) : '');
  },

  practicas() {
    const l = S.datos.practicas;
    return cabeza('Prácticas', l.length ? buscador('Buscar práctica') : '') +
      (l.length ? `<div class="rejilla">${l.map(tarjetaPractica).join('')}</div><p class="vacio oculto" id="sin-resultados">No hay resultados.</p>` : vacio('Todavía no hay prácticas publicadas.'));
  },

  notas() {
    const l = conNota(), prom = promedio(l), todas = S.datos.practicas, tareas = S.datos.tareas;
    const rendidas = todas.filter(p => p.usados > 0).length, hechas = tareas.filter(t => t.hecha).length;
    const cursos = [...new Set(l.map(p => p.curso))].map(c => [c, promedio(l.filter(p => p.curso === c))]);
    const barra = (nombre, valor, max, texto, href) => `<${href ? `a href="${href}"` : 'div'} class="medida">
      <span class="entre"><span>${esc(nombre)}</span><b>${texto}</b></span>
      <span class="pista"><i style="width:${max ? Math.round(valor / max * 100) : 0}%"></i></span></${href ? 'a' : 'div'}>`;
    return cabeza('Mis resultados') + `<section class="marcador ficha">
        <div class="aro" style="--v:${prom === null ? 0 : prom / 20}"><div><strong>${prom === null ? '–' : num(prom)}</strong><span>de 20</span></div></div>
        <div class="cuerpo"><h2>Promedio general</h2><p class="texto">${l.length ? `Calculado con ${l.length} ${l.length === 1 ? 'práctica publicada' : 'prácticas publicadas'}.` : 'Aparecerá cuando tu profesor publique las notas.'}</p></div></section>
      ${seccion('Tu avance', '', `<div class="ficha"><div class="cuerpo">${barra('Prácticas rendidas', rendidas, todas.length, `${rendidas} de ${todas.length}`)}${barra('Tareas hechas', hechas, tareas.length, `${hechas} de ${tareas.length}`)}</div></div>`)}
      ${cursos.length ? seccion('Promedio por curso', '', `<div class="ficha"><div class="cuerpo">${cursos.map(([c, v]) => barra(c, v, 20, num(v))).join('')}</div></div>`) : ''}
      ${l.length ? seccion('Nota de cada práctica', '', `<div class="ficha"><div class="cuerpo">${l.map(p => barra(p.titulo, p.nota, 20, `${num(p.nota)} · ${p.aciertos}/${p.rendidas}`, `#practica/${p.id}`)).join('')}</div></div>`) : ''}`;
  },

  perfil() {
    return cabeza('Mi perfil') + `<section class="perfil-foto">
        <div class="foto-marco">${avatar('enorme')}<label class="redondo camara" aria-label="Cambiar foto">${icono('camara')}<input type="file" id="foto" accept="image/*" class="solo-lector"></label></div>
        <h2>${esc(S.datos.yo.nombre)}</h2><p class="dato">Toca la cámara para cambiar tu foto</p></section>
      <div class="rejilla ancha">
      <form class="ficha" data-form="nombre"><div class="cuerpo"><h3>Cambiar nombre</h3>
        ${entrada({ id: 'p-nombre', etiqueta: 'Nombre nuevo', ico: 'perfil', extra: 'required minlength="3" maxlength="30"' })}
        ${entrada({ id: 'p-codigo', etiqueta: 'Código de verificación', ico: 'codigo', extra: ATR_CODIGO + ' required' })}
        <button class="boton ancho">Guardar nombre</button></div></form>
      <form class="ficha" data-form="password"><div class="cuerpo"><h3>Cambiar contraseña</h3>
        ${entrada({ id: 'q-password', etiqueta: 'Contraseña nueva', ico: 'candado', tipo: 'password', extra: 'required minlength="6" maxlength="72" autocomplete="new-password"' })}
        ${entrada({ id: 'q-repetir', etiqueta: 'Repite la contraseña', ico: 'candado', tipo: 'password', extra: 'required maxlength="72" autocomplete="new-password"' })}
        ${entrada({ id: 'q-codigo', etiqueta: 'Código de verificación', ico: 'codigo', extra: ATR_CODIGO + ' required' })}
        <button class="boton ancho">Guardar contraseña</button></div></form></div>
      ${botonInstalar()}
      <div class="acciones">
        <button class="boton borde" data-act="tema">Cambiar tema</button>
        <button class="boton borde" data-act="salir">${icono('salir')}Cerrar sesión</button></div>`;
  },
};

/* ------------------------------ práctica ---------------------------- */

const claveBorrador = id => `ac_resp_${S.datos.yo.nombre}_${id}`;

function vistaPractica() {
  const x = S.prueba, p = x.p;
  if (p.modo === 'enviada') {
    return cabeza(esc(p.curso)) + `<div class="espera ficha"><div class="cuerpo">${icono('check')}<h2>Práctica enviada</h2>
      <p>Tu nota de «${esc(p.titulo)}» aparecerá cuando el profesor la publique.</p><a class="boton" href="#practicas">Volver a prácticas</a></div></div>`;
  }
  if (p.modo === 'revision') {
    return cabeza(esc(p.curso)) + `<section class="marcador ficha">
      ${p.nota !== null ? `<div class="aro" style="--v:${p.nota / 20}"><div><strong>${num(p.nota)}</strong><span>de 20</span></div></div>` : ''}
      <div class="cuerpo"><h2>${esc(p.titulo)}</h2><p class="texto">${p.nota !== null ? `${p.aciertos} respuestas correctas de ${p.preguntas.length}.` : 'No rendiste esta práctica. Puedes estudiar las respuestas.'}</p></div></section>
      <ol class="revision">${p.preguntas.map((q, i) => `<li class="ficha"><div class="cuerpo"><h3>${i + 1}. ${esc(q.texto)}</h3>
        <ul>${q.opciones.map((o, j) => {
          const bien = j === q.correcta, mia = p.marcadas[q.id] === j;
          return `<li class="${bien ? 'bien' : mia ? 'mal' : ''}"><span class="letra">${'ABCDE'[j]}</span><span>${esc(o)}</span>
            ${bien || mia ? `<small>${bien && mia ? 'Tu respuesta, correcta' : bien ? 'Correcta' : 'Tu respuesta'}</small>` : ''}</li>`;
        }).join('')}</ul>${q.explicacion ? `<p class="explica">${esc(q.explicacion)}</p>` : ''}</div></li>`).join('')}</ol>`;
  }
  if (!x.empezo) {
    return cabeza(esc(p.curso)) + `<div class="espera ficha"><div class="cuerpo">${icono('practicas')}<h2>${esc(p.titulo)}</h2>
      ${p.descripcion ? `<p>${esc(p.descripcion)}</p>` : ''}
      <p>${p.preguntas.length} preguntas con alternativas. ${p.intentos > 1 ? `Intento ${p.usados + 1} de ${p.intentos}.` : 'Tienes un solo intento.'}</p>
      <button class="boton" data-act="empezar">${Object.keys(x.resp).length ? 'Continuar práctica' : 'Empezar práctica'}</button></div></div>`;
  }
  const q = p.preguntas[x.i], total = p.preguntas.length, listas = p.preguntas.filter(k => x.resp[k.id] !== undefined).length;
  return `<header class="cabeza"><a class="redondo" href="#practicas" aria-label="Salir de la práctica">${icono('atras')}</a>
      <h1>Pregunta ${x.i + 1} de ${total}</h1><span class="contador">${listas}/${total}</span></header>
    <div class="pista grande"><i style="width:${listas / total * 100}%"></i></div>
    <fieldset class="pregunta ficha"><legend class="solo-lector">Pregunta ${x.i + 1}</legend><div class="cuerpo"><h2>${esc(q.texto)}</h2>
      ${q.opciones.map((o, j) => `<label class="opcion"><input type="radio" name="op" value="${j}" ${x.resp[q.id] === j ? 'checked' : ''}><span class="letra">${'ABCDE'[j]}</span><span>${esc(o)}</span></label>`).join('')}</div></fieldset>
    <div class="pasos"><button class="boton borde" data-act="ir" data-i="${x.i - 1}" ${x.i ? '' : 'disabled'}>Anterior</button>
      ${x.i < total - 1 ? `<button class="boton" data-act="ir" data-i="${x.i + 1}">Siguiente</button>` : '<button class="boton" data-act="enviar">Enviar práctica</button>'}</div>
    <nav class="mapa" aria-label="Ir a una pregunta">${p.preguntas.map((k, i) => `<button data-act="ir" data-i="${i}" class="${x.resp[k.id] !== undefined ? 'lista-ok' : ''} ${i === x.i ? 'actual' : ''}" aria-label="Pregunta ${i + 1}${x.resp[k.id] !== undefined ? ', respondida' : ''}">${i + 1}</button>`).join('')}</nav>
    ${x.i < total - 1 ? '<button class="enlace centrado" data-act="enviar">Enviar práctica ahora</button>' : ''}`;
}

async function abrirPractica(id) {
  S.prueba = null;
  pintarMarco(`<div class="cargador" role="status"><span class="solo-lector">Cargando práctica</span></div>`, 'practicas');
  try {
    const p = await pedir('practica', { id: Number(id) });
    if (S.ruta !== `practica/${id}`) return;
    let resp = {};
    if (p.modo === 'rendir') {
      try { resp = JSON.parse(guardado.leer(claveBorrador(p.id)) || '{}'); } catch { resp = {}; }
      resp = Object.fromEntries(Object.entries(resp).filter(([k, v]) => p.preguntas.some(q => q.id === k && v < q.opciones.length)));
    }
    S.prueba = { p, resp, i: 0, empezo: false };
    pintarMarco(vistaPractica(), 'practicas');
  } catch (e) {
    if (S.token) pintarMarco(cabeza('Práctica') + vacio(esc(e.message)), 'practicas');
  }
}

/* ------------------------------ marco ------------------------------- */

function pintarMarco(contenido, activo) {
  let vista = $('#vista');
  if (!vista) {
    raiz.innerHTML = `<div class="marco"><aside class="lateral">${logo()}<nav id="nav-pc"></nav>
      <div class="lateral-pie">${botonTema()}<button class="redondo" data-act="salir" aria-label="Cerrar sesión">${icono('salir')}</button></div></aside>
      <main id="vista" tabindex="-1"></main><nav class="barra" id="nav-movil" aria-label="Principal"></nav></div>`;
    vista = $('#vista');
  }
  const links = lista => lista.map(([r, t]) => `<a href="#${r}" ${r === activo ? 'aria-current="page"' : ''}>${icono(r)}<span>${t}</span></a>`).join('');
  $('#nav-pc').innerHTML = links([...NAV, ['perfil', 'Mi perfil']]);
  $('#nav-movil').innerHTML = links(NAV);
  vista.className = `vista-${S.ruta.split('/')[0] || 'inicio'}`;
  vista.innerHTML = contenido;
  filtrar();
}

function pintar() {
  if (!S.token) return;
  if (!S.datos) return;
  const [r, id] = S.ruta.split('/');
  if (r === 'practica') {
    if (S.prueba && S.prueba.p.id === Number(id)) pintarMarco(vistaPractica(), 'practicas');
    else abrirPractica(id);
    return;
  }
  const v = VISTAS[r] || VISTAS.inicio;
  pintarMarco(v(id), r === 'clase' ? 'clases' : (VISTAS[r] ? r : 'inicio'));
}

function filtrar() {
  const q = S.busqueda.trim().toLowerCase();
  const fichas = $$('[data-buscar]');
  let visibles = 0;
  fichas.forEach(f => { const ok = !q || f.dataset.buscar.includes(q); f.hidden = !ok; if (ok) visibles++; });
  $('#sin-resultados')?.classList.toggle('oculto', !q || visibles > 0);
}

async function cargar(silencioso) {
  if (!S.token) return;
  try {
    const d = await api('datos', {}, S.token);
    if (!S.token) return;
    S.datos = d; S.cargado = Date.now();
    const escribiendo = document.activeElement?.matches('input:not([type="checkbox"]), select, textarea');
    if (!S.ruta.startsWith('practica/') && !(silencioso && escribiendo)) pintar();
    else if (!$('#vista')) pintar();
  } catch (e) {
    if (e.estado === 401) return cerrarSesion(e.message);
    if (silencioso) return;
    raiz.innerHTML = `<div class="sin-red">${logo('grande')}<p>${esc(e.message)}</p>
      <button class="boton" data-act="reintentar">Reintentar</button><button class="enlace" data-act="salir">Cerrar sesión</button></div>`;
  }
}

function navegar() {
  const antes = S.ruta;
  S.ruta = location.hash.slice(1) || 'inicio';
  if (antes.split('/')[0] !== S.ruta.split('/')[0]) S.busqueda = '';
  if (!S.ruta.startsWith('practica/')) S.prueba = null;
  if (S.ruta === 'inicio' && antes && antes !== 'inicio') S.frase++;
  if (!S.token) return;
  pintar();
  window.scrollTo(0, 0);
  if (S.datos && !S.ruta.startsWith('practica/') && S.ruta !== 'perfil' && Date.now() - S.cargado > 20000) cargar(true);
}

/* ------------------------------ acciones ---------------------------- */

const FORMULARIOS = {
  async entrar(f) {
    const r = await api('login', { nombre: f.nombre, codigo: f.codigo, password: f.password, recordar: !!f.recordar });
    S.token = r.token;
    guardado.quitar('ac_token');
    guardado.poner('ac_token', r.token, !f.recordar);
    S.ruta = 'inicio'; S.datos = null;
    history.replaceState(null, '', '#inicio');
    raiz.innerHTML = '<div class="cargador pantalla"></div>';
    await cargar();
  },
  async crear(f) {
    if (f.password !== f.repetir) throw new Error('Las contraseñas no coinciden.');
    const r = await api('registro', f);
    if (r.estado === 'pendiente') { S.auth = 'enviada'; pintarAcceso(); return; }
    await irAcceso('entrar');
    $('#e-nombre').value = f.nombre; $('#e-codigo').value = f.codigo;
    aviso('Cuenta creada. Ya puedes ingresar.');
  },
  async recuperar1(f) {
    const r = await api('recuperar-pregunta', f);
    S.recup = f; S.pregunta = r.pregunta; pintarAcceso();
  },
  async recuperar2(f) {
    if (f.password !== f.repetir) throw new Error('Las contraseñas no coinciden.');
    await api('recuperar-cambiar', { ...S.recup, respuesta: f.respuesta, password: f.password });
    await irAcceso('entrar');
    aviso('Contraseña guardada. Ingresa con la nueva.');
  },
  async nombre(f) {
    const r = await pedir('cambiar-nombre', f);
    S.datos.yo.nombre = r.nombre; pintar(); aviso('Nombre guardado.');
  },
  async password(f, form) {
    if (f.password !== f.repetir) throw new Error('Las contraseñas no coinciden.');
    await pedir('cambiar-password', f);
    form.reset(); aviso('Contraseña guardada.');
  },
};

document.addEventListener('submit', e => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const datos = Object.fromEntries(new FormData(form));
  ocupado(e.submitter || $('button:not([type=button])', form), () => FORMULARIOS[form.dataset.form](datos, form));
});

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  if (a === 'tema') cambiarTema();
  else if (a === 'ver') verPassword(b);
  else if (a === 'frase') { otraFrase(); rotarFrases(); }
  else if (a === 'auth') irAcceso(b.dataset.v);
  else if (a === 'salir') ocupado(b, async () => { await api('salir', {}, S.token).catch(() => {}); cerrarSesion(); });
  else if (a === 'reintentar') ocupado(b, () => cargar());
  else if (a === 'instalar') { S.instalar?.prompt(); S.instalar = null; pintar(); }
  else if (a === 'empezar') { S.prueba.empezo = true; pintar(); }
  else if (a === 'ir') { S.prueba.i = Number(b.dataset.i); pintar(); window.scrollTo(0, 0); }
  else if (a === 'enviar') ocupado(b, async () => {
    const x = S.prueba, faltan = x.p.preguntas.filter(q => x.resp[q.id] === undefined).length;
    const texto = faltan ? `Te faltan ${faltan} ${faltan === 1 ? 'pregunta' : 'preguntas'} por responder. ¿Enviar de todos modos?` : '¿Enviar tus respuestas? Después no podrás cambiarlas.';
    if (!confirm(texto)) return;
    await pedir('enviar', { id: x.p.id, respuestas: x.resp });
    guardado.quitar(claveBorrador(x.p.id));
    await cargar(true);
    aviso('Práctica enviada.');
    S.prueba = null;
    pintar();
    window.scrollTo(0, 0);
  });
});

document.addEventListener('input', e => {
  if (e.target.id === 'buscar') {
    const eraVacia = !S.busqueda;
    S.busqueda = e.target.value;
    // En el inicio, al buscar se muestran todos los elementos y no solo los recientes.
    if (S.ruta === 'inicio' && eraVacia !== !S.busqueda) {
      pintar();
      const i = $('#buscar'); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
    } else filtrar();
  }
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.name === 'op' && S.prueba) {
    const q = S.prueba.p.preguntas[S.prueba.i];
    S.prueba.resp[q.id] = Number(t.value);
    guardado.poner(claveBorrador(S.prueba.p.id), JSON.stringify(S.prueba.resp));
    const listas = Object.keys(S.prueba.resp).length, total = S.prueba.p.preguntas.length;
    $('.contador').textContent = `${listas}/${total}`;
    $('.pista.grande i').style.width = `${listas / total * 100}%`;
    $$('.mapa button')[S.prueba.i].classList.add('lista-ok');
  } else if (t.dataset.tarea) {
    const tarea = S.datos.tareas.find(x => x.id === Number(t.dataset.tarea));
    t.disabled = true;
    try {
      await pedir('tarea-marcar', { id: tarea.id, hecha: t.checked });
      tarea.hecha = t.checked; pintar();
    } catch (err) { t.checked = !t.checked; t.disabled = false; aviso(err.message, true); }
  } else if (t.id === 'foto' && t.files[0]) {
    const marco = $('.foto-marco');
    marco.classList.add('subiendo');
    try {
      const imagen = await recortar(t.files[0]);
      const r = await pedir('foto', { imagen });
      S.datos.yo.foto = r.foto; pintar(); aviso('Foto guardada.');
    } catch (err) { aviso(err.message, true); marco.classList.remove('subiendo'); t.value = ''; }
  }
});

/* Recorta la foto en cuadrado y la reduce antes de subirla. */
async function recortar(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('No se pudo leer esa imagen. Usa una foto JPG o PNG.'); });
    const lado = Math.min(img.naturalWidth, img.naturalHeight);
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = 384;
    const c = lienzo.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 384, 384);
    c.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, 384, 384);
    return lienzo.toDataURL('image/jpeg', 0.82).split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}

window.addEventListener('hashchange', navegar);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.instalar = e; if (S.datos && ['inicio', 'perfil'].includes(S.ruta)) pintar(); });
window.addEventListener('appinstalled', () => { S.instalar = null; aviso('Aurum Class quedó instalada.'); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && S.datos && S.ruta !== 'perfil' && Date.now() - S.cargado > 20000) cargar(true);
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

S.ruta = location.hash.slice(1) || 'inicio';
if (S.token) { raiz.innerHTML = '<div class="cargador pantalla"></div>'; cargar(); }
else irAcceso('entrar');
