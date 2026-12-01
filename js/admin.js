/* Aurum Class — panel de profesores */
const raiz = $('#app');
const A = {
  token: guardado.leer('ac_admin', true), datos: null, vista: 'resumen',
  editor: null, sucio: false, notasId: null, notas: null, buscar: '',
};
const MENU = [
  ['resumen', 'Resumen', 'inicio'], ['estudiantes', 'Estudiantes', 'usuarios'], ['codigos', 'Códigos', 'codigo'],
  ['clases', 'Clases', 'clases'], ['tareas', 'Tareas', 'tareas'], ['practicas', 'Prácticas', 'practicas'],
  ['notas', 'Notas', 'notas'], ['ajustes', 'Ajustes', 'ajustes'],
];
const TIPOS = {
  resumen: { lista: 'resumenes', vista: 'clases', nombre: 'resumen de clase' },
  tarea: { lista: 'tareas', vista: 'tareas', nombre: 'tarea' },
  practica: { lista: 'practicas', vista: 'practicas', nombre: 'práctica' },
};
const logo = (c = '') => `<span class="logo ${c}" role="img" aria-label="Aurum Pre Academy"></span>`;
const vacio = t => `<p class="vacio">${t}</p>`;
const boton = (act, texto, clase = 'borde', extra = '') => `<button type="button" class="boton chico ${clase}" data-act="${act}" ${extra}>${texto}</button>`;

function pintarAcceso() {
  raiz.innerHTML = `<main class="acceso">${botonTema('redondo flotante')}
    <img class="banner-acceso" src="assets/banner.jpg" width="1600" height="1036" alt="Aurum Pre Academy: estudiantes trabajando con sus laptops">
    <div class="columna-acceso">${marcaAcceso('Panel de profesores')}
    <section class="vidrio"><h1>Ingresa al panel</h1>
    ${API ? '' : '<p class="alerta">Falta conectar el servidor: pega la dirección de tu Worker en <b>config.js</b>.</p>'}
    <form data-form="entrar">${entrada({ id: 'a-password', etiqueta: 'Contraseña de profesores', ico: 'candado', tipo: 'password', extra: 'required autocomplete="current-password" placeholder="Contraseña de profesores"' })}
    <button class="boton ancho">${icono('candado')}Ingresar</button></form>
    <p class="pie"><a class="enlace" href="./">Ir a la app de estudiantes</a></p></section></div></main>`;
}

function salir(mensaje) {
  guardado.quitar('ac_admin');
  cerrarModal();
  A.token = null; A.datos = null; A.editor = null; A.sucio = false; A.vista = 'resumen';
  pintarAcceso();
  if (mensaje) aviso(mensaje, true);
}

async function pedir(accion, datos) {
  try { return await api(accion, datos, A.token); }
  catch (e) { if (e.estado === 401) salir(); throw e; }
}

async function cargar() {
  const d = await pedir('admin-datos');
  if (!A.token) return;
  A.datos = d;
  pintar();
}

/* ------------------------------ ventanas ---------------------------- */

function modal(titulo, contenido) {
  cerrarModal();
  const d = document.createElement('dialog');
  d.id = 'modal';
  d.innerHTML = `<div class="entre"><h2>${titulo}</h2><button type="button" class="redondo" data-act="cerrar" aria-label="Cerrar">✕</button></div>${contenido}`;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.showModal();
}
function cerrarModal() { $('#modal')?.remove(); }

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); aviso('Copiado.'); }
  catch { aviso('No se pudo copiar. Selecciónalo y cópialo a mano.', true); }
}

function modalCodigo(id, codigo) {
  const e = A.datos.estudiantes.find(x => x.id === id);
  modal(`Código de ${esc(e?.nombre || 'estudiante')}`, `
    <p class="codigo-grande">${codigo ? esc(codigo) : 'Sin código'}</p>
    <p class="texto">Entrégaselo solo a este estudiante. Lo usa para ingresar y para cambiar su nombre o contraseña.</p>
    ${codigo ? `<div class="acciones">${boton('copiar', 'Copiar código', '', `data-texto="${esc(codigo)}"`)}</div>` : ''}
    <form data-form="codigo-alumno" data-id="${id}">
      ${entrada({ id: 'm-codigo', etiqueta: 'Reemplazar por otro código', ico: 'codigo', extra: ATR_CODIGO, ayuda: 'Déjalo vacío para generar uno al azar. El anterior dejará de servir.' })}
      <button class="boton borde ancho">Cambiar código</button></form>`);
}

/* ------------------------------ vistas ------------------------------ */

const encabezado = (titulo, accion = '') => `<header class="titulo-panel entre"><h1>${titulo}</h1>${accion}</header>`;

function filaEstudiante(e) {
  const estados = { activo: ['listo', 'Activo'], pendiente: ['oro', 'Pendiente'], bloqueado: ['mal', 'Bloqueado'] };
  const [tono, texto] = estados[e.estado] || ['', e.estado];
  const id = `data-id="${e.id}"`;
  return `<li class="ficha fila-admin" data-buscar="${esc(e.nombre.toLowerCase())}">
    <div class="principal"><h3>${esc(e.nombre)}</h3><span class="pastilla ${tono}">${texto}</span></div>
    <div class="fila">${e.estado === 'pendiente'
      ? boton('aprobar', 'Aprobar', '', id) + boton('borrar-alumno', 'Rechazar', 'peligro', id)
      : boton('ver-codigo', 'Ver código', 'borde', id)
        + (e.estado === 'activo' ? boton('bloquear', 'Bloquear', 'borde', id) : boton('activar', 'Desbloquear', '', id))
        + boton('quitar-foto', 'Quitar foto', 'borde', id)
        + boton('borrar-alumno', 'Eliminar', 'peligro', id)}</div></li>`;
}

function filaContenido(tipo, x) {
  const id = `data-id="${x.id}" data-tipo="${tipo}"`;
  let detalle = '', extra = '';
  if (tipo === 'resumen') detalle = fechaCorta(x.fecha);
  if (tipo === 'tarea') detalle = x.entrega ? `Entrega ${fechaCorta(x.entrega)}` : 'Sin fecha';
  if (tipo === 'practica') {
    detalle = `${x.preguntas.length} preguntas · ${x.entregas} ${x.entregas === 1 ? 'estudiante la rindió' : 'estudiantes la rindieron'}`;
    extra = `<span class="pastilla ${x.visible ? 'listo' : ''}">${x.visible ? 'Visible' : 'Borrador'}</span>${x.publicada ? ' <span class="pastilla oro">Notas publicadas</span>' : ''}`;
  }
  return `<li class="ficha fila-admin"><div class="principal"><p class="curso">${esc(x.curso)}</p><h3>${esc(x.titulo)}</h3><p class="dato">${esc(detalle)}</p>${extra}</div>
    <div class="fila">${boton('editar', 'Editar', 'borde', id)}
    ${tipo === 'practica' ? boton('duplicar', 'Duplicar', 'borde', id) + boton('ver-notas', 'Notas', 'borde', id) : ''}
    ${boton('borrar', 'Eliminar', 'peligro', id)}</div></li>`;
}

const vistaContenido = (tipo, titulo, nuevo) => {
  const l = A.datos[TIPOS[tipo].lista];
  return encabezado(titulo, boton('nuevo', `${icono('mas')}${nuevo}`, '', `data-tipo="${tipo}"`)) +
    (l.length ? `<ul class="lista-admin">${l.map(x => filaContenido(tipo, x)).join('')}</ul>` : vacio('Todavía no hay nada aquí.'));
};

const VISTAS = {
  resumen() {
    const d = A.datos, pend = d.estudiantes.filter(e => e.estado === 'pendiente');
    const cifras = [
      ['estudiantes', d.estudiantes.filter(e => e.estado === 'activo').length, 'estudiantes activos'],
      ['codigos', d.codigos.length, 'códigos libres'],
      ['clases', d.resumenes.length, 'resúmenes de clase'],
      ['practicas', d.practicas.filter(p => p.visible).length, 'prácticas visibles'],
    ];
    return '<img class="banner-panel" src="assets/banner.jpg" width="1600" height="1036" alt="Aurum Pre Academy">' + encabezado('Resumen') +
      `<div class="cifras">${cifras.map(([v, n, t]) => `<button class="ficha" data-act="vista" data-v="${v}"><strong>${n}</strong><span>${t}</span></button>`).join('')}</div>` +
      (d.fotos ? '' : '<p class="alerta">Las fotos de perfil están desactivadas: falta GITHUB_TOKEN en Cloudflare.</p>') +
      `<h2 class="sub-titulo">Cuentas por aprobar (${pend.length})</h2>` +
      (pend.length ? `<ul class="lista-admin">${pend.map(filaEstudiante).join('')}</ul>` : vacio('No hay solicitudes pendientes.'));
  },
  estudiantes() {
    const l = [...A.datos.estudiantes].sort((a, b) => (b.estado === 'pendiente') - (a.estado === 'pendiente'));
    return encabezado('Estudiantes') + (l.length ? `<label class="buscador">${icono('buscar')}<span class="solo-lector">Buscar estudiante</span><input type="search" id="buscar" placeholder="Buscar por nombre" value="${esc(A.buscar)}"></label>
      <ul class="lista-admin">${l.map(filaEstudiante).join('')}</ul>` : vacio('Genera códigos y entrégalos a tus estudiantes para que creen su cuenta.'));
  },
  codigos() {
    const l = A.datos.codigos;
    return encabezado('Códigos de verificación') +
      `<div class="rejilla ancha">
        <form class="ficha" data-form="generar"><div class="cuerpo"><h3>Generar códigos al azar</h3>
          ${entrada({ id: 'g-cantidad', etiqueta: '¿Cuántos?', extra: 'type="number" min="1" max="40" value="5" required' })}<button class="boton ancho">Generar</button></div></form>
        <form class="ficha" data-form="agregar"><div class="cuerpo"><h3>Agregar un código propio</h3>
          ${entrada({ id: 'n-codigo', etiqueta: 'Código', ico: 'codigo', extra: ATR_CODIGO + ' required' })}<button class="boton borde ancho">Agregar</button></div></form></div>
      <div class="entre sub-titulo"><h2>Libres (${l.length})</h2>${l.length ? boton('copiar', 'Copiar todos', 'borde', `data-texto="${l.map(c => c.codigo).join('\n')}"`) : ''}</div>
      <p class="texto separado">Cada código sirve para una sola cuenta y queda como código personal de ese estudiante.</p>
      ${l.length ? `<ul class="codigos">${l.map(c => `<li class="ficha"><button data-act="copiar" data-texto="${esc(c.codigo)}" aria-label="Copiar ${esc(c.codigo)}">${esc(c.codigo)}</button><button class="enlace mal" data-act="borrar-codigo" data-codigo="${esc(c.codigo)}">Quitar</button></li>`).join('')}</ul>` : vacio('No hay códigos libres.')}`;
  },
  clases: () => vistaContenido('resumen', 'Resúmenes de clases', 'Nuevo resumen'),
  tareas: () => vistaContenido('tarea', 'Tareas', 'Nueva tarea'),
  practicas: () => vistaContenido('practica', 'Prácticas', 'Nueva práctica'),
  notas() {
    const pr = A.datos.practicas, p = pr.find(x => x.id === A.notasId);
    const selector = `<div class="campo"><label for="sel-notas">Ver</label><div class="caja"><select id="sel-notas">
      <option value="">Promedios generales</option>${pr.map(x => `<option value="${x.id}" ${x.id === A.notasId ? 'selected' : ''}>${esc(x.curso)}: ${esc(x.titulo)}</option>`).join('')}</select></div></div>`;
    if (!A.notas) return encabezado('Notas') + selector + '<div class="cargador"></div>';
    const filas = A.notas.filas;
    let cuerpo;
    if (p) {
      cuerpo = `<div class="ficha publicar"><div class="cuerpo"><h3>${p.publicada ? 'Notas publicadas' : 'Notas sin publicar'}</h3>
          <p class="texto">${p.publicada ? 'Los estudiantes ya ven su nota y las respuestas. La práctica está cerrada.' : 'Los estudiantes todavía no ven su nota. Al publicar, la práctica se cierra y se muestran las respuestas.'}</p></div>
          ${p.publicada ? boton('publicar', 'Ocultar notas', 'borde', 'data-v="0"') : boton('publicar', 'Publicar notas', '', 'data-v="1"')}</div>
        <div class="tabla"><table><thead><tr><th>Estudiante</th><th>Nota</th><th>Aciertos</th><th>Intentos</th><th>Enviada</th><th><span class="solo-lector">Acciones</span></th></tr></thead><tbody>
        ${filas.map(f => `<tr><th scope="row">${esc(f.nombre)}</th><td><b>${f.nota === null ? '–' : num(f.nota)}</b></td><td>${f.nota === null ? 'Sin rendir' : `${f.aciertos}/${f.total}`}</td><td>${f.usados}</td><td>${f.fecha ? esc(fechaCorta(f.fecha)) : ''}</td>
          <td>${f.usados ? `<button class="enlace" data-act="reiniciar" data-id="${f.id}">Permitir de nuevo</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
    } else {
      cuerpo = `<p class="texto separado">Promedio sobre 20 del mejor intento en las prácticas con notas publicadas. Las no rendidas no cuentan.</p>
        <div class="tabla"><table><thead><tr><th>Estudiante</th><th>Promedio</th><th>Prácticas calificadas</th></tr></thead><tbody>
        ${filas.map(f => `<tr><th scope="row">${esc(f.nombre)}</th><td><b>${f.promedio === null ? '–' : num(f.promedio)}</b></td><td>${f.rendidas}</td></tr>`).join('')}</tbody></table></div>`;
    }
    return encabezado('Notas', filas.length ? boton('csv', `${icono('bajar')}Descargar CSV`) : '') + selector + (filas.length ? cuerpo : vacio('Todavía no hay estudiantes activos.'));
  },
  ajustes() {
    return encabezado('Ajustes') + `<div class="ficha"><div class="cuerpo">
      <label class="marca"><input type="checkbox" id="sin-codigo" ${A.datos.sinCodigo ? 'checked' : ''}> Permitir solicitudes de cuenta sin código</label>
      <p class="texto">Activado: quien no tenga código puede pedir una cuenta y tú decides si la apruebas.<br>Desactivado: solo se puede crear una cuenta con un código.</p></div></div>
      <div class="ficha separado-arriba"><div class="cuerpo"><h3>Contraseña de profesores</h3><p class="texto">Se cambia en Cloudflare, en el secreto ADMIN_PASSWORD.</p></div></div>`;
  },
};

/* ------------------------------ editor ------------------------------ */

const preguntaVacia = () => ({ id: '', texto: '', opciones: ['', '', '', ''], correcta: null, explicacion: '' });

function abrirEditor(tipo, item, copia = false) {
  const base = item ? structuredClone(item) : { curso: '', titulo: '', descripcion: '', fecha: hoyISO(), entrega: '', enlace: '', intentos: 1, visible: false, preguntas: [] };
  let id = item && !copia ? item.id : null;
  if (copia) { base.titulo = `${base.titulo} (copia)`.slice(0, 140); base.visible = false; base.preguntas.forEach(q => { q.id = ''; }); }
  if (tipo === 'practica') {
    base.visible = !!base.visible;
    if (!id && !copia) while (base.preguntas.length < 20) base.preguntas.push(preguntaVacia());
  }
  A.editor = { tipo, id, x: base };
  A.sucio = copia;
  // Recupera lo que quedó sin guardar (por ejemplo, si se cerró la pestaña).
  try {
    const b = JSON.parse(guardado.leer('ac_borrador') || 'null');
    if (!copia && b && b.tipo === tipo && b.id === id && confirm('Hay cambios sin guardar de la última vez. ¿Recuperarlos?')) { A.editor.x = b.x; A.sucio = true; }
    else if (b && b.tipo === tipo && b.id === id) guardado.quitar('ac_borrador');
  } catch { /* borrador dañado */ }
  pintar();
  window.scrollTo(0, 0);
}

const area = (id, etiqueta, valor, max, filas = 3, extra = '') => `<div class="campo"><label for="${id}">${etiqueta}</label><div class="caja"><textarea id="${id}" name="${id}" rows="${filas}" maxlength="${max}" ${extra}>${esc(valor)}</textarea></div></div>`;

function bloquePregunta(q, i) {
  return `<fieldset class="ficha edit-pregunta" data-i="${i}"><legend class="solo-lector">Pregunta ${i + 1}</legend><div class="cuerpo">
    <div class="entre"><h3>Pregunta ${i + 1}</h3><button type="button" class="enlace mal" data-act="quitar-pregunta" data-i="${i}">Quitar</button></div>
    <div class="caja"><textarea data-q="texto" rows="2" maxlength="700" aria-label="Enunciado de la pregunta ${i + 1}" placeholder="Escribe la pregunta">${esc(q.texto)}</textarea></div>
    <p class="ayuda">Marca el círculo de la alternativa correcta.</p>
    ${q.opciones.map((o, j) => `<div class="edit-opcion"><input type="radio" name="ok-${i}" value="${j}" ${q.correcta === j ? 'checked' : ''} aria-label="La ${'ABCDE'[j]} es la correcta"><span class="letra">${'ABCDE'[j]}</span>
      <div class="caja"><input data-q="opcion" data-j="${j}" value="${esc(o)}" maxlength="300" aria-label="Alternativa ${'ABCDE'[j]}" placeholder="Alternativa ${'ABCDE'[j]}"></div></div>`).join('')}
    <div class="fila">${q.opciones.length < 5 ? `<button type="button" class="enlace" data-act="mas-opcion" data-i="${i}">Agregar alternativa</button>` : ''}
    ${q.opciones.length > 2 ? `<button type="button" class="enlace" data-act="menos-opcion" data-i="${i}">Quitar la última</button>` : ''}</div>
    <div class="caja"><input data-q="explicacion" value="${esc(q.explicacion)}" maxlength="700" aria-label="Explicación" placeholder="Explicación (opcional, se ve al publicar notas)"></div></div></fieldset>`;
}

const completas = l => l.filter(q => q.texto.trim() && q.opciones.every(o => o.trim()) && q.correcta !== null).length;

function vistaEditor() {
  const { tipo, id, x } = A.editor;
  const cursos = [...new Set([...A.datos.resumenes, ...A.datos.tareas, ...A.datos.practicas].map(i => i.curso))];
  let propios = '';
  if (tipo === 'resumen') propios = entrada({ id: 'f-fecha', etiqueta: 'Fecha de la clase', tipo: 'date', extra: `value="${esc(x.fecha)}"` }) +
    entrada({ id: 'f-enlace', etiqueta: 'Enlace de Google Drive', extra: `type="url" required maxlength="600" value="${esc(x.enlace)}" placeholder="https://drive.google.com/file/d/..."`, ayuda: 'En Drive: Compartir › «Cualquier persona con el enlace» (lector).' });
  if (tipo === 'tarea') propios = entrada({ id: 'f-entrega', etiqueta: 'Fecha de entrega', tipo: 'date', extra: `value="${esc(x.entrega)}"` }) +
    entrada({ id: 'f-enlace', etiqueta: 'Enlace de material (opcional)', extra: `type="url" maxlength="600" value="${esc(x.enlace)}" placeholder="https://..."` });
  if (tipo === 'practica') propios = entrada({ id: 'f-intentos', etiqueta: 'Intentos permitidos', extra: `type="number" min="1" max="10" value="${esc(x.intentos)}"`, ayuda: 'Si hay varios, cuenta la mejor nota.' }) +
    `<label class="marca"><input type="checkbox" name="visible" ${x.visible ? 'checked' : ''}> Visible para los estudiantes</label>`;

  return encabezado(`${id ? 'Editar' : 'Crear'} ${TIPOS[tipo].nombre}`, boton('cancelar', 'Volver')) +
    `<form data-form="guardar" id="editor" novalidate><div class="ficha"><div class="cuerpo">
      ${entrada({ id: 'f-curso', etiqueta: 'Curso', extra: `required maxlength="60" list="cursos" value="${esc(x.curso)}" placeholder="Ej. Historia"` })}
      <datalist id="cursos">${cursos.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      ${entrada({ id: 'f-titulo', etiqueta: 'Título', extra: `required maxlength="140" value="${esc(x.titulo)}"` })}
      ${area('descripcion', tipo === 'tarea' ? 'Indicaciones' : 'Descripción (opcional)', x.descripcion || '', 1500)}
      ${propios}</div></div>
      ${tipo === 'practica' ? `<details class="ficha pegar"><summary>Pegar varias preguntas de una vez</summary><div class="cuerpo">
        <p class="texto">Pega el texto desde Word y marca la correcta con un asterisco (*), o agrega una línea «Respuesta: B».</p>
        <div class="caja"><textarea id="pegado" rows="8" aria-label="Preguntas para importar" placeholder="1. ¿Cuál es la capital del Perú?&#10;a) Cusco&#10;b) Lima *&#10;c) Piura&#10;d) Arequipa&#10;&#10;2. ..."></textarea></div>
        <div class="acciones">${boton('importar', 'Agregar estas preguntas', '')}</div></div></details>
      <div id="preguntas">${x.preguntas.map(bloquePregunta).join('')}</div>
      <div class="acciones">${boton('mas-pregunta', `${icono('mas')}Agregar pregunta`)}</div>` : ''}
      <div class="guardar ficha">${tipo === 'practica' ? `<span id="cuenta">${completas(x.preguntas)} preguntas completas</span>` : '<span></span>'}<button class="boton">Guardar</button></div></form>`;
}

/* Copia lo escrito en pantalla al objeto que se está editando. */
function leerEditor() {
  const f = $('#editor'), x = A.editor.x;
  for (const k of ['curso', 'titulo', 'descripcion', 'fecha', 'entrega', 'enlace', 'intentos']) {
    if (f.elements[k]) x[k] = f.elements[k].value;
  }
  if (A.editor.tipo === 'practica') {
    x.visible = f.elements.visible.checked;
    x.preguntas = $$('.edit-pregunta', f).map((b, i) => {
      const marcada = $('input[type="radio"]:checked', b);
      return {
        id: x.preguntas[i]?.id || '',
        texto: $('[data-q="texto"]', b).value,
        opciones: $$('[data-q="opcion"]', b).map(o => o.value),
        correcta: marcada ? Number(marcada.value) : null,
        explicacion: $('[data-q="explicacion"]', b).value,
      };
    });
  }
}

function cambioEditor() {
  leerEditor();
  A.sucio = true;
  guardado.poner('ac_borrador', JSON.stringify(A.editor));
  const c = $('#cuenta');
  if (c) c.textContent = `${completas(A.editor.x.preguntas)} preguntas completas`;
}

function repintarPreguntas() {
  $('#preguntas').innerHTML = A.editor.x.preguntas.map(bloquePregunta).join('');
  A.sucio = true;
  guardado.poner('ac_borrador', JSON.stringify(A.editor));
  $('#cuenta').textContent = `${completas(A.editor.x.preguntas)} preguntas completas`;
}

/* Lee preguntas pegadas como texto. */
function importar(texto) {
  const lista = [];
  let q = null, donde = null;
  for (const cruda of texto.split(/\r?\n/)) {
    const l = cruda.trim();
    if (!l) continue;
    let m;
    if ((m = /^(?:respuesta|clave|rpta)\.?\s*[:\-]?\s*\(?([a-e])\)?\.?$/i.exec(l)) && q) {
      q.correcta = 'abcde'.indexOf(m[1].toLowerCase()); donde = null;
    } else if ((m = /^explicaci[oó]n\s*:\s*(.+)$/i.exec(l)) && q) {
      q.explicacion = m[1]; donde = 'explicacion';
    } else if ((m = /^\d{1,2}\s*[.)\-]\s*(.+)$/.exec(l))) {
      q = { id: '', texto: m[1], opciones: [], correcta: null, explicacion: '' };
      lista.push(q); donde = 'texto';
    } else if ((m = /^(\*\s*)?\(?([a-eA-E])\s*[).]\s*(.+)$/.exec(l)) && q) {
      let t = m[3];
      const marcada = !!m[1] || /\*\s*$/.test(t) || /^\*/.test(t);
      t = t.replace(/^\*\s*|\s*\*$/g, '');
      if (marcada) q.correcta = q.opciones.length;
      q.opciones.push(t); donde = 'opcion';
    } else if (q) {
      if (donde === 'opcion') q.opciones[q.opciones.length - 1] += ` ${l}`;
      else if (donde) q[donde] += `\n${l}`;
    }
  }
  return lista;
}

async function guardar() {
  leerEditor();
  const { tipo, id, x } = A.editor;
  if (!x.curso.trim() || !x.titulo.trim()) throw new Error('Completa el curso y el título.');
  const datos = structuredClone(x);
  if (tipo === 'practica') {
    // Las preguntas totalmente en blanco se descartan; las incompletas se avisan.
    const llenas = datos.preguntas.map((q, i) => ({ q, n: i + 1 })).filter(({ q }) => q.texto.trim() || q.opciones.some(o => o.trim()));
    for (const { q, n } of llenas) {
      if (!q.texto.trim() || q.opciones.some(o => !o.trim())) throw new Error(`Completa la pregunta ${n} y todas sus alternativas.`);
      if (q.correcta === null || q.correcta >= q.opciones.length) throw new Error(`Marca la respuesta correcta de la pregunta ${n}.`);
    }
    if (!llenas.length) throw new Error('Agrega al menos una pregunta.');
    datos.preguntas = llenas.map(l => l.q);
    if (datos.visible && datos.preguntas.length !== 20 && !confirm(`La práctica tiene ${datos.preguntas.length} preguntas, no 20. ¿Guardarla así?`)) return;
  }
  await pedir('admin-guardar', { tipo, id, datos });
  guardado.quitar('ac_borrador');
  A.editor = null; A.sucio = false;
  await cargar();
  aviso('Guardado.');
  window.scrollTo(0, 0);
}

/* ------------------------------ marco ------------------------------- */

function pintar() {
  if (!A.token || !A.datos) return;
  const pend = A.datos.estudiantes.filter(e => e.estado === 'pendiente').length;
  raiz.innerHTML = `<div class="marco panel"><aside class="lateral">${logo()}
    <nav aria-label="Panel">${MENU.map(([v, t, i]) => `<button data-act="vista" data-v="${v}" ${v === A.vista ? 'aria-current="page"' : ''}>${icono(i)}<span>${t}</span>${v === 'estudiantes' && pend ? `<b>${pend}</b>` : ''}</button>`).join('')}</nav>
    <div class="lateral-pie">${botonTema()}<button class="redondo" data-act="actualizar" aria-label="Actualizar datos" title="Actualizar">↻</button><button class="redondo" data-act="salir" aria-label="Cerrar sesión" title="Cerrar sesión">${icono('salir')}</button></div></aside>
    <main id="vista">${A.editor ? vistaEditor() : VISTAS[A.vista]()}</main></div>`;
  const activo = $('.lateral [aria-current]'), nav = $('.lateral nav');
  if (activo) nav.scrollLeft = activo.offsetLeft - nav.offsetLeft - 12;
  filtrar();
}

function filtrar() {
  const q = A.buscar.trim().toLowerCase();
  $$('[data-buscar]').forEach(f => { f.hidden = A.vista === 'estudiantes' && !!q && !f.dataset.buscar.includes(q); });
}

const puedeSalirDelEditor = () => {
  if (A.editor && A.sucio && !confirm('Tienes cambios sin guardar. ¿Descartarlos?')) return false;
  if (A.editor) guardado.quitar('ac_borrador');
  A.editor = null; A.sucio = false;
  return true;
};

async function cargarNotas(id) {
  A.notasId = id; A.notas = null; pintar();
  try {
    const r = await pedir('admin-notas', { id });
    if (A.notasId !== id || A.vista !== 'notas') return;
    A.notas = r; pintar();
  } catch (e) { aviso(e.message, true); if (A.token) { A.notas = { filas: [] }; pintar(); } }
}

function irVista(v) {
  if (!puedeSalirDelEditor()) return;
  A.vista = v; A.buscar = '';
  window.scrollTo(0, 0);
  if (v === 'notas') cargarNotas(A.notasId); else pintar();
}

function descargarCSV() {
  const p = A.datos.practicas.find(x => x.id === A.notasId);
  // Evita que una celda se interprete como fórmula al abrir en Excel.
  const celda = v => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
  const dec = v => v === null ? '' : String(v).replace('.', ',');
  const filas = p
    ? [['Estudiante', 'Nota', 'Aciertos', 'Total', 'Intentos'], ...A.notas.filas.map(f => [f.nombre, dec(f.nota), f.aciertos, f.total, f.usados])]
    : [['Estudiante', 'Promedio', 'Prácticas calificadas'], ...A.notas.filas.map(f => [f.nombre, dec(f.promedio), f.rendidas])];
  const url = URL.createObjectURL(new Blob(['﻿' + filas.map(f => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `notas-aurum-${p ? p.id : 'promedios'}-${hoyISO()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------ eventos ----------------------------- */

async function alumno(accion, id, extra = {}) {
  const r = await pedir('admin-estudiante', { accion, id, ...extra });
  return r;
}

const ACCIONES = {
  vista: b => irVista(b.dataset.v),
  tema: cambiarTema,
  ver: verPassword,
  cerrar: cerrarModal,
  copiar: b => copiar(b.dataset.texto),
  csv: descargarCSV,
  salir: async () => { if (!puedeSalirDelEditor()) return; await api('salir', {}, A.token).catch(() => {}); salir(); },
  actualizar: async () => { if (!puedeSalirDelEditor()) return; await cargar(); if (A.vista === 'notas') await cargarNotas(A.notasId); aviso('Datos actualizados.'); },
  reintentar: () => cargar(),

  aprobar: async b => { const id = +b.dataset.id; const r = await alumno('aprobar', id); await cargar(); modalCodigo(id, r.codigo); },
  activar: async b => { await alumno('activar', +b.dataset.id); await cargar(); aviso('Cuenta desbloqueada.'); },
  bloquear: async b => { if (!confirm('El estudiante no podrá ingresar. ¿Bloquear?')) return; await alumno('bloquear', +b.dataset.id); await cargar(); aviso('Cuenta bloqueada.'); },
  'ver-codigo': async b => { const id = +b.dataset.id; modalCodigo(id, (await alumno('ver-codigo', id)).codigo); },
  'quitar-foto': async b => { if (!confirm('¿Quitar la foto de perfil de este estudiante?')) return; await alumno('quitar-foto', +b.dataset.id); aviso('Foto quitada.'); },
  'borrar-alumno': async b => {
    const e = A.datos.estudiantes.find(x => x.id === +b.dataset.id);
    if (!confirm(`¿Eliminar a ${e.nombre}? Se borran su cuenta y todas sus notas. No se puede deshacer.`)) return;
    await alumno('borrar', e.id); await cargar(); aviso('Cuenta eliminada.');
  },
  'borrar-codigo': async b => { await pedir('admin-codigos', { accion: 'borrar', codigo: b.dataset.codigo }); await cargar(); },

  nuevo: b => abrirEditor(b.dataset.tipo),
  editar: b => abrirEditor(b.dataset.tipo, A.datos[TIPOS[b.dataset.tipo].lista].find(x => x.id === +b.dataset.id)),
  duplicar: b => abrirEditor('practica', A.datos.practicas.find(x => x.id === +b.dataset.id), true),
  cancelar: () => { if (puedeSalirDelEditor()) pintar(); },
  borrar: async b => {
    const { tipo, id } = b.dataset;
    if (!confirm(tipo === 'practica' ? '¿Eliminar esta práctica y todas sus notas? No se puede deshacer.' : '¿Eliminar? No se puede deshacer.')) return;
    await pedir('admin-borrar', { tipo, id: +id }); await cargar(); aviso('Eliminado.');
  },
  'ver-notas': b => { A.notasId = +b.dataset.id; irVista('notas'); },
  publicar: async b => {
    const si = b.dataset.v === '1';
    if (si && !confirm('Al publicar, los estudiantes verán sus notas y las respuestas, y la práctica se cerrará. ¿Publicar?')) return;
    if (!si && !confirm('Se ocultarán las notas y la práctica volverá a abrirse (quienes ya vieron las respuestas podrían rendirla). ¿Continuar?')) return;
    await pedir('admin-publicar', { id: A.notasId, publicada: si });
    await cargar(); aviso(si ? 'Notas publicadas.' : 'Notas ocultas.');
  },
  reiniciar: async b => {
    if (!confirm('Se borrarán los envíos de este estudiante en esta práctica para que la rinda otra vez. ¿Continuar?')) return;
    await pedir('admin-reiniciar', { usuario: +b.dataset.id, practica: A.notasId });
    await cargar(); await cargarNotas(A.notasId); aviso('Ya puede rendirla de nuevo.');
  },

  'mas-pregunta': () => {
    leerEditor();
    if (A.editor.x.preguntas.length >= 50) return aviso('Máximo 50 preguntas.', true);
    A.editor.x.preguntas.push(preguntaVacia()); repintarPreguntas();
  },
  'quitar-pregunta': b => {
    leerEditor();
    const i = +b.dataset.i, q = A.editor.x.preguntas[i];
    if ((q.texto.trim() || q.opciones.some(o => o.trim())) && !confirm(`¿Quitar la pregunta ${i + 1}?`)) return;
    A.editor.x.preguntas.splice(i, 1); repintarPreguntas();
  },
  'mas-opcion': b => { leerEditor(); A.editor.x.preguntas[+b.dataset.i].opciones.push(''); repintarPreguntas(); },
  'menos-opcion': b => {
    leerEditor();
    const q = A.editor.x.preguntas[+b.dataset.i];
    q.opciones.pop();
    if (q.correcta >= q.opciones.length) q.correcta = null;
    repintarPreguntas();
  },
  importar: () => {
    const nuevas = importar($('#pegado').value);
    if (!nuevas.length) return aviso('No encontré preguntas. Cada una debe empezar con un número, por ejemplo «1.».', true);
    const mal = nuevas.findIndex(q => q.opciones.length < 2 || q.opciones.length > 5);
    if (mal >= 0) return aviso(`La pregunta ${mal + 1} del texto debe tener de 2 a 5 alternativas (a, b, c...).`, true);
    leerEditor();
    const llenas = A.editor.x.preguntas.filter(q => q.texto.trim() || q.opciones.some(o => o.trim()));
    if (llenas.length + nuevas.length > 50) return aviso('Máximo 50 preguntas.', true);
    A.editor.x.preguntas = [...llenas, ...nuevas];
    $('#pegado').value = '';
    $('.pegar').open = false;
    repintarPreguntas();
    const sin = nuevas.filter(q => q.correcta === null || q.correcta >= q.opciones.length).length;
    aviso(`${nuevas.length} preguntas agregadas.${sin ? ` Falta marcar la correcta en ${sin}.` : ''}`, !!sin);
  },
};

const FORMULARIOS = {
  async entrar(f) {
    const r = await api('admin-login', f);
    A.token = r.token; guardado.poner('ac_admin', r.token, true);
    await cargar();
  },
  async generar(f) { await pedir('admin-codigos', { accion: 'generar', cantidad: f.cantidad }); await cargar(); aviso('Códigos generados.'); },
  async agregar(f) { await pedir('admin-codigos', { accion: 'agregar', codigo: f.codigo }); await cargar(); aviso('Código agregado.'); },
  async 'codigo-alumno'(f, form) {
    const id = +form.dataset.id;
    const r = await alumno('cambiar-codigo', id, { codigo: f.codigo });
    await cargar(); modalCodigo(id, r.codigo); aviso('Código cambiado.');
  },
  guardar,
};

document.addEventListener('submit', e => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const datos = Object.fromEntries(new FormData(form));
  // El editor valida por su cuenta; el resto usa la validación del navegador.
  ocupado(e.submitter || $('button:not([type=button])', form), () => FORMULARIOS[form.dataset.form](datos, form));
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  if (['tema', 'ver', 'vista', 'cerrar'].includes(a)) ACCIONES[a](b);
  else ocupado(b, async () => ACCIONES[a](b));
});
document.addEventListener('input', e => {
  if (e.target.id === 'buscar') { A.buscar = e.target.value; filtrar(); }
  else if (A.editor && e.target.closest('#editor') && e.target.id !== 'pegado') cambioEditor();
});
document.addEventListener('change', e => {
  if (e.target.id === 'sel-notas') cargarNotas(e.target.value ? Number(e.target.value) : null);
  if (e.target.id === 'sin-codigo') {
    const v = e.target.checked;
    ocupado(null, async () => {
      try { await pedir('admin-ajustes', { sinCodigo: v }); A.datos.sinCodigo = v; aviso('Ajuste guardado.'); }
      catch (err) { e.target.checked = !v; throw err; }
    });
  }
});
// Enter dentro del editor no debe guardar a medias.
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('#editor input')) e.preventDefault();
});
window.addEventListener('beforeunload', e => { if (A.editor && A.sucio) { e.preventDefault(); e.returnValue = ''; } });

if (A.token) {
  raiz.innerHTML = '<div class="cargador pantalla"></div>';
  cargar().catch(e => {
    if (!A.token) return;
    raiz.innerHTML = `<div class="sin-red">${logo('grande')}<p>${esc(e.message)}</p><button class="boton" data-act="reintentar">Reintentar</button><button class="enlace" data-act="salir">Cerrar sesión</button></div>`;
  });
} else pintarAcceso();
