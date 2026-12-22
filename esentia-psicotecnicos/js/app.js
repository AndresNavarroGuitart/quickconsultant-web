// Navegación y acciones. El estado vive solo en esta pestaña (sessionStorage).
const $ = s => document.querySelector(s), modal = $('#modal');
const CLAVE = 'esentia-psico-demo-8';
const guardar = () => { try { sessionStorage.setItem(CLAVE, JSON.stringify(S)); } catch { /* sin almacenamiento: sigue en memoria */ } };
const anotar = (caso, ac, det = '') => S.log.push({ t: Date.now(), u: rol().u, r: rol().n, caso, ac, det });
let relojToast;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('ver'); clearTimeout(relojToast); relojToast = setTimeout(() => e.classList.remove('ver'), 3200); }

function pintar() {
  const [, sec = '', id] = location.hash.split('/');
  const base = { caso: 'casos', candidato: 'candidatos', cliente: 'clientes' }[sec] || sec;
  if (!rol().menu.includes(base)) { location.replace('#/' + rol().menu[0]); return; }
  const n = pendientes().length;
  $('#menu').innerHTML = rol().menu.map(m => `<a href="#/${m}"${m === base ? ' aria-current="page"' : ''}>${SECCIONES[m]}${m === 'tablero' && n ? `<b aria-label="${n} pendientes">${n}</b>` : ''}</a>`).join('');
  $('#rol').innerHTML = opciones(Object.entries(ROLES).map(([k, r]) => [k, r.n]), S.rol);
  $('#quien').textContent = rol().u;
  $('#vista').innerHTML = V[sec](id);
}
const listo = (c, ac, det, msg) => { anotar(c && c.id, ac, det); guardar(); if (modal.open) modal.close(); pintar(); toast(msg || ac); };

function abrir(html, alEnviar, ancho) {
  modal.className = ancho ? 'ancho' : '';
  modal.innerHTML = `<form>${html}</form>`;
  modal.querySelector('form').onsubmit = e => { e.preventDefault(); alEnviar?.(Object.fromEntries(new FormData(e.target)), e.target, e.submitter); };
  if (!modal.open) modal.showModal();
}
const pie = (txt, extra = '') => `<div class="acciones">${txt ? `<button class="boton pri">${txt}</button>` : ''}${extra}<button type="button" class="boton" data-acc="cerrarModal">${txt ? 'Volver' : 'Cerrar'}</button></div>`;
const campo = (t, x) => `<label class="campo"><span>${t}</span>${x}</label>`;
const listaControl = o => o.length ? `<ul class="control">${o.map(x => `<li>${chip({ n: x.n, txt: x.n === 'bad' ? 'Corregir' : 'Revisar' })} ${x.q ? `<b>“${h(x.q)}”</b>. ` : ''}${h(x.m)}</li>`).join('')}</ul>` : '<div class="nota ok">El control automático no encontró problemas.</div>';

function editorInforme(c, texto, titulo, botones, alEnviar, previo = '') {
  abrir(`<h2>${titulo}</h2>${previo}${campo('Texto del informe', `<textarea name="texto" rows="15" required>${h(texto)}</textarea>`)}<h3>Control automático</h3><div id="control"></div>${botones}`, alEnviar, true);
  const ta = modal.querySelector('textarea');
  const ver = () => { modal.querySelector('#control').innerHTML = listaControl(controlar(c, ta.value)); };
  ta.oninput = ver; ver();
}
function nuevaVersion(c, texto) {
  if (c.versiones.at(-1)?.texto === texto) return false;
  c.versiones.push({ n: c.versiones.length + 1, autor: rol().u, t: Date.now(), texto });
  return true;
}

const A = {
  reiniciar() { sembrar(); guardar(); location.hash = '#/tablero'; pintar(); toast('Ejemplo reiniciado'); },
  cerrarModal() { modal.close(); },
  semana(id) { semanaOff = +id ? semanaOff + +id : 0; pintar(); },

  nuevo(idCand) {
    const k = S.candidatos.find(x => x.id === idCand), val = x => k ? ` value="${h(k[x])}" readonly` : '';
    abrir(`<h2>Cargar caso</h2><div class="mitad">${campo('Nombre', `<input name="nombre" required maxlength="60"${val('nombre')}>`)}${campo('Apellido', `<input name="apellido" required maxlength="60"${val('apellido')}>`)}</div>
      ${campo('DNI', `<input name="dni" required inputmode="numeric" pattern="[0-9.]{7,10}" title="Entre 7 y 8 números"${val('dni')}>`)}<div id="dup" aria-live="polite"></div>
      <div class="mitad">${campo('Cliente', `<select name="cliente">${opciones(S.clientes.filter(c => c.activo !== false).map(c => [c.id, c.n]))}</select>`)}${campo('Puesto', '<input name="puesto" required maxlength="80">')}${campo('Postulante', `<select name="tipo">${opciones([['Externo', 'Externo'], ['Interno', 'Interno del cliente']])}</select>`)}${campo('Origen', `<select name="origen">${opciones([['Pedido de cliente', 'Pedido de cliente'], ['Proceso de selección', 'Proceso de selección propio']])}</select>`)}${campo('Nivel del puesto', `<select name="nivel">${opciones(NIVELES.map(x => [x, x]), 'Administrativo')}</select>`)}${campo('CV (opcional, solo archivos de prueba)', '<input type="file" name="arch" accept=".pdf,.docx,.jpg,.jpeg,.png">')}</div>
      ${campo('Qué busca el cliente', '<textarea name="busca" rows="2" maxlength="400" placeholder="Perfil, experiencia y lo que más le importa del puesto"></textarea>')}${campo('Alertas o pedidos especiales (opcional)', '<input name="alertas" maxlength="200" placeholder="Por ejemplo: profundizar en manejo de conflictos">')}
      <label class="check"><input type="checkbox" name="dp"> Llegó la descripción del puesto</label><label class="check"><input type="checkbox" name="pot"> Pide evaluar potencial</label><label class="check"><input type="checkbox" name="dev"> Pide devolución</label>${pie('Cargar caso')}`, async (d, f) => {
      const dni = d.dni.replace(/\D/g, ''), arch = f.arch.files[0], ya = S.candidatos.find(x => x.dni === dni);
      if (ya?.estado === 'No contactar') return toast('Esa persona pidió no ser contactada');
      if (ya && plano(ya.apellido + ya.nombre) !== plano(d.apellido + d.nombre)) return toast('Ese DNI está cargado a nombre de ' + ya.apellido + ', ' + ya.nombre);
      if (arch) { const e = await revisarArchivo(arch); if (e) return toast(e); }
      const c = { id: 'PSI-' + String(S.casos.length + 1).padStart(4, '0'), nombre: d.nombre.trim(), apellido: d.apellido.trim(), dni, puesto: d.puesto.trim(), cliente: d.cliente, tipo: d.tipo, origen: d.origen, cv: false, dp: d.dp ? 'cliente' : 'falta', nivel: d.nivel, competencias: '', nivelOk: false, profundizar: '', busca: d.busca.trim(), alertas: d.alertas.trim(), archivado: false, hr: false, potencial: !!d.pot, quiereDev: !!d.dev, antec: false, consent: false, tecnicas: [], versiones: [], correcciones: [], reclamos: 0, reprog: 0, estado: 'Recibido', recibido: Date.now() };
      S.casos.push(c); const cand = asegurarCandidato(c);
      if (!ya) cand.email = '';
      if (arch) guardarArchivo(arch, cand, c, 'CV');
      location.hash = '#/caso/' + c.id; listo(c, 'Cargó el caso', '', 'Caso cargado');
    });
    const f = modal.querySelector('form'), ver = () => {
      const dni = f.dni.value.replace(/\D/g, ''), igual = S.candidatos.find(x => x.dni === dni), o = [];
      if (igual) { const p = previo(igual); o.push(`<b>${nom(igual)} ya está en la base.</b> ` + (p.l.length ? `Tiene ${p.txt}. Lo último: ${ultimoTxt(p.l[0])}.` : 'Sin entrevistas ni psicotécnicos anteriores.') + (enCurso(igual) ? ' Ahora mismo tiene un caso en curso.' : '')); }
      else if (f.nombre.value && f.apellido.value) for (const x of S.candidatos.filter(x => plano(x.apellido) === plano(f.apellido.value) && plano(x.nombre) === plano(f.nombre.value))) o.push(`Hay alguien con el mismo nombre y otro DNI (${dniCorto(x.dni)}). Verificá el documento.`);
      f.querySelector('#dup').innerHTML = o.length ? `<div class="nota warn">${o.join('<br>')}</div>` : '';
    };
    f.oninput = ver; ver();
  },
  confirmar(id, c) { c.estado = 'En validación'; listo(c, 'Confirmó la recepción al cliente'); },
  antecedentes(id, c) { c.antec = true; const n = previosDe(c).length; listo(c, 'Verificó antecedentes por DNI', n ? n + ' evaluación previa' : 'Sin evaluaciones previas'); },
  asignar(id, c, b) { c.psi = b.dataset.psi; c.asignado = Date.now(); c.estado = 'Asignado'; listo(c, 'Asignó profesional', psi(c.psi).n, 'Profesional asignada: ya tiene el legajo en su bandeja'); },
  mensaje(id, c) {
    const conf = c.estado === 'Turno confirmado';
    abrir(`<h2>${conf ? 'Confirmación del turno' : 'Convocatoria'}</h2><div class="nota">${conf ? `Hola ${h(c.nombre)}. Te confirmo la evaluación para el ${fDT(c.evaluacion)}. Conectate desde una computadora con cámara y micrófono, en un lugar silencioso y con auriculares. Tené a mano 4 hojas blancas A4 y un lápiz negro con punta.` : `Hola ${h(c.nombre)}. Me comunico de ESENTIA RH para coordinar tu evaluación. Dura como mínimo una hora y media. ¿Qué día y horario te queda cómodo?`}</div><p class="suave">Texto de ejemplo: falta cargar los mensajes oficiales.</p>${pie('')}`);
  },
  turno(id, c) {
    const re = ['Turno confirmado', 'Ausente'].includes(c.estado), t = moverHabil(Date.now(), 1);
    abrir(`<h2>${re ? 'Reprogramar' : 'Registrar turno'}</h2><div class="mitad">${campo('Fecha', `<input type="date" name="f" required min="${iso(Date.now())}" value="${iso(t)}">`)}${campo('Hora', '<input type="time" name="h" required value="10:00">')}</div>${re ? campo('Motivo', '<input name="motivo" required maxlength="140">') : ''}<div id="venc" class="nota"></div>${pie('Guardar turno')}`, d => {
      const nuevo = new Date(d.f + 'T' + d.h).getTime();
      if (nuevo < Date.now()) return toast('El turno tiene que ser a futuro');
      if (!esHabil(nuevo)) return toast('Ese día no es hábil');
      if (re) c.reprog++;
      c.evaluacion = nuevo; c.estado = 'Turno confirmado';
      listo(c, re ? 'Reprogramó el turno' : 'Registró el turno', fDT(nuevo) + (re ? '. ' + d.motivo : ''), 'Turno guardado');
    });
    const f = modal.querySelector('form'), ver = () => { const x = new Date(f.f.value + 'T' + f.h.value).getTime(); f.querySelector('#venc').textContent = x ? `Entrega interna: ${fDT(sumarHabiles(x, S.plazos.psi))}. Entrega al cliente: ${fDT(sumarHabiles(x, S.plazos.cliente))}.` : 'Completá fecha y hora.'; };
    f.addEventListener('input', ver); ver();
  },
  evaluado(id, c) { if (!c.consent) return; if (c.evaluacion > Date.now()) c.evaluacion = Date.now(); c.estado = 'Evaluado'; listo(c, 'Marcó la evaluación como realizada', '', 'Evaluación registrada: empezaron a correr los plazos'); },
  ausente(id, c) { c.estado = 'Ausente'; listo(c, 'Registró una ausencia'); },
  reclamar(id, c) { c.reclamos++; listo(c, 'Reclamó el informe', psi(c.psi).n, 'Reclamo registrado'); },
  entregar(id, c) {
    const usadas = new Set(previosDe(c).flatMap(x => x.tecnicas)), corr = c.estado === 'A corregir';
    if (!c.tecnicas.length) c.tecnicas = TECNICAS.slice(0, 3);
    editorInforme(c, c.versiones.at(-1)?.texto || textoInforme(c, true), corr ? 'Corregir informe' : 'Entregar informe', pie('Entregar a revisión'), (d, f) => {
      c.tecnicas = [...f.querySelectorAll('[name=tec]:checked')].map(x => x.value);
      if (!c.tecnicas.length) return toast('Marcá al menos una técnica');
      if (corr && c.versiones.at(-1).texto === d.texto) return toast('El informe no tiene cambios');
      nuevaVersion(c, d.texto); c.borrador ??= Date.now(); c.revDesde = Date.now(); c.estado = 'En revisión';
      listo(c, corr ? 'Entregó el informe corregido' : 'Entregó el informe', 'Versión ' + c.versiones.length, 'Informe entregado a revisión');
    }, (corr ? `<div class="nota warn">${h(c.correcciones.at(-1).tipo)}: ${h(c.correcciones.at(-1).txt)}</div>` : '<p class="suave" style="margin-bottom:10px">Texto de ejemplo con errores a propósito, para probar el control.</p>') +
      `<fieldset style="border:0;padding:0;margin:0 0 12px"><legend><b>Técnicas administradas</b></legend>${TECNICAS.map(t => `<label class="check"><input type="checkbox" name="tec" value="${t}"${c.tecnicas.includes(t) ? ' checked' : ''}> ${t}${usadas.has(t) && t !== TECNICAS[0] ? ' <span class="chip warn">Ya usada antes</span>' : ''}</label>`).join('')}</fieldset>`);
  },
  revisar(id, c) {
    anotar(c.id, 'Abrió el informe', 'Versión ' + c.versiones.length); guardar();
    editorInforme(c, c.versiones.at(-1).texto, 'Revisar informe', `<fieldset style="border:0;padding:0;margin:14px 0 0"><legend><b>Lista de control de quien revisa</b></legend>${auditoria(c).map(t => `<label class="check"><input type="checkbox" name="aud"> ${t}</label>`).join('')}</fieldset><p class="suave" style="margin:12px 0">Los cambios de forma se guardan como una versión nueva. Los de fondo vuelven a la psicóloga.</p>
      <details><summary>Pedir una corrección de fondo</summary><div style="margin-top:10px">${campo('Motivo', `<select name="tipo">${opciones(MOTIVOS.map(x => [x, x]))}</select>`)}${campo('Qué hay que corregir', '<textarea name="txt" rows="2"></textarea>')}<button class="boton" value="pedir">Enviar a la psicóloga</button></div></details>
      <div class="acciones"><button class="boton pri" value="aprobar">Aprobar informe</button><button type="button" class="boton" data-acc="cerrarModal">Volver</button></div>`, (d, f, b) => {
      if (b?.value === 'pedir') {
        if (!d.txt.trim()) return toast('Escribí qué hay que corregir');
        nuevaVersion(c, d.texto); c.correcciones.push({ tipo: d.tipo, txt: d.txt.trim(), t: Date.now() }); c.estado = 'A corregir';
        return listo(c, 'Pidió una corrección de fondo', d.tipo, 'Corrección enviada a la psicóloga');
      }
      const errores = controlar(c, d.texto).filter(x => x.n === 'bad').length;
      if (errores) return toast(`Quedan ${errores} puntos por corregir antes de aprobar`);
      if (f.querySelector('[name=aud]:not(:checked)')) return toast('Completá la lista de control antes de aprobar');
      nuevaVersion(c, d.texto); c.dictamen = dictamenDe(d.texto); c.estado = 'Listo para enviar';
      listo(c, 'Aprobó el informe', 'Versión ' + c.versiones.length, 'Informe aprobado');
    });
  },
  verInforme(id, c) {
    if (!puedeInforme(c)) return;
    const v = c.versiones.at(-1); let t = h(v.texto);
    for (const f of FRASES) t = t.replace(f.re, m => `<mark>${m}</mark>`);
    anotar(c.id, 'Abrió el informe', 'Versión ' + v.n); guardar(); pintar();
    abrir(`<h2>${h(cli(c.cliente).inf)}</h2><p class="suave" style="margin-bottom:12px">Versión ${v.n}. Esta apertura quedó registrada a nombre de ${h(rol().u)}.</p><div class="informe">${t}</div>${pie('')}`, null, true);
  },
  enviar(id, c) {
    abrir(`<h2>Enviar al cliente</h2><dl><dt>Cliente</dt><dd>${h(cli(c.cliente).n)}</dd><dt>Asunto</dt><dd>Nuevo informe disponible, ${c.id}</dd><dt>Archivo</dt><dd>${h(nombreArchivo(c))}</dd><dt>Acceso</dt><dd>${cli(c.cliente).entrega === 'Enlace seguro' ? `Enlace con código, vence en ${S.plazos.enlace} horas` : 'Carga en la plataforma del cliente'}</dd><dt>Leyenda</dt><dd>Información confidencial, de uso exclusivo para este proceso. No la reenvíes ni la copies.</dd></dl><p class="suave" style="margin:12px 0">El asunto no incluye el nombre del postulante. Es una propuesta: hoy sí lo lleva.</p><label class="check"><input type="checkbox" required> Verifiqué que el destinatario es el correcto</label>${pie('Enviar informe')}`, () => {
      c.entregado = Date.now(); c.estado = 'Entregado'; listo(c, 'Envió el informe al cliente', cli(c.cliente).entrega, 'Envío simulado: no salió ningún mail');
    });
  },
  devolucion(id, c) {
    abrir(`<h2>Agendar devolución</h2><div class="mitad">${campo('Fecha', `<input type="date" name="f" required min="${iso(Date.now())}" value="${iso(moverHabil(Date.now(), 12))}">`)}${campo('Hora', '<input type="time" name="h" required value="11:00">')}</div><label class="check"><input type="checkbox" required> El cliente dio el OK</label>${pie('Agendar')}`, d => { c.devolucion = new Date(d.f + 'T' + d.h).getTime(); c.estado = 'Devolución'; listo(c, 'Agendó la devolución', fDT(c.devolucion)); });
  },
  cerrar(id, c) { const d = c.estado === 'Devolución'; c.estado = 'Cerrado'; listo(c, d ? 'Registró la devolución y cerró el caso' : 'Cerró el caso'); },
  cancelar(id, c) { abrir(`<h2>Cancelar caso</h2><p style="margin-bottom:12px">El caso no se borra: queda cancelado con su historia.</p>${campo('Motivo', '<input name="m" required maxlength="140">')}${pie('Cancelar caso')}`, d => { c.motivo = d.m; c.estado = 'Cancelado'; listo(c, 'Canceló el caso', d.m); }); },
  exportar() {
    const cs = mesSel === 'todos' ? Object.values(V._mesesKpi()).flat() : V._mesesKpi()[mesSel];
    const celda = x => { x = String(x ?? ''); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
    const filas = [['Mes', 'Cliente', 'Caso', 'Psi asignada', 'Fecha evaluación', 'Vencimiento', 'Fecha envío', '¿Cumplió plazo?', '¿Puesto completo?', '¿Retrabajo?', 'Reclamos'], ...cs.map(c => [iso(c.evaluacion).slice(0, 7), cli(c.cliente).n, c.id, psi(c.psi).n, iso(c.evaluacion), iso(vCli(c)), c.entregado ? iso(c.entregado) : '', cumplio(c), c.dp === 'cliente' ? 'SI' : 'NO', c.correcciones.length ? 'SI' : 'NO', c.reclamos])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + filas.map(f => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'registro-operativo-' + mesSel + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    listo(null, 'Exportó el registro operativo', mesSel + ', ' + cs.length + ' casos', 'Archivo exportado, sin nombres ni DNI');
  },
  feriado() { const f = $('#nuevoFeriado').value; if (!f || S.feriados.includes(f)) return toast('Elegí una fecha que no esté en la lista'); S.feriados.push(f); listo(null, 'Agregó un feriado', f); },
  quitarFeriado(id) { S.feriados = S.feriados.filter(x => x !== id); listo(null, 'Quitó un feriado', id); },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-acc]'); if (!b || b.disabled) return;
  const id = b.dataset.id; A[b.dataset.acc](id, S.casos.find(c => c.id === id), b);
});
document.addEventListener('input', e => { if (e.target.dataset.filtro === 'q') { filtro.q = e.target.value; $('#resultado').innerHTML = V._resultado(); } });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value, si = v === true ? 'Sí' : v === false ? 'No' : v;
  if (t.id === 'rol') { S.rol = v; filtro.psi = ''; guardar(); return pintar(); }
  if ('devpsi' in d) { location.hash = '#/devolucion/' + v; return; }
  if ('mes' in d) { mesSel = v; return pintar(); }
  if (d.filtro && d.filtro !== 'q') { filtro[d.filtro] = v; $('#resultado').innerHTML = V._resultado(); }
  else if (d.val) { const c = S.casos.find(x => x.id === d.id); c[d.val] = v; listo(c, { competencias: 'Definió las competencias a evaluar', busca: 'Anotó qué busca el cliente', alertas: 'Anotó alertas del pedido', profundizar: 'Indicó qué profundizar', nivelOk: 'Actualizó el nivel esperado', gracias: 'Actualizó el agradecimiento', archivado: 'Actualizó el guardado del informe', hr: 'Actualizó la carga en Hiring Room', cv: 'Actualizó el CV', dp: 'Actualizó la descripción del puesto', consent: 'Actualizó el consentimiento', quiereDev: 'Registró interés en la devolución' }[d.val], t.selectedOptions?.[0].text || si, 'Guardado'); }
  else if (d.meta) { const n = +v; if (v === '' || !(n >= 0 && n <= 100)) { toast('Ingresá un número entre 0 y 100'); return pintar(); } const antes = S.metas[d.meta]; S.metas[d.meta] = n; listo(null, 'Cambió una meta', `${d.meta}: de ${antes} a ${n}`, 'Meta guardada'); }
  else if (d.plazo) { const n = Math.round(+v); if (!(n >= 1 && n <= 999)) { toast('Ingresá un número entre 1 y 999'); return pintar(); } const antes = S.plazos[d.plazo]; S.plazos[d.plazo] = n; listo(null, 'Cambió un plazo', `${d.plazo}: de ${antes} a ${n}`, 'Plazo guardado: los vencimientos ya se recalcularon'); }
  else if (d.hab) { const p = psi(d.hab); p.cli = v ? [...p.cli, d.cli] : p.cli.filter(x => x !== d.cli); listo(null, 'Cambió una habilitación', `${p.n}, ${cli(d.cli).n}: ${si}`, 'Guardado'); }
  else if (d.activa) { const p = psi(d.activa); p.activa = v; listo(null, v ? 'Activó una profesional' : 'Desactivó una profesional', p.n, 'Guardado'); }
});
window.addEventListener('hashchange', () => { if (modal.open) modal.close();
  const [, sec, id] = location.hash.split('/');
  if (sec === 'candidato' && rol().menu.includes('candidatos') && S.candidatos.some(k => k.id === id)) { anotar(id, 'Abrió la ficha del candidato'); guardar(); }
  pintar(); scrollTo(0, 0); $('#vista').focus({ preventScroll: true }); });

AC.devolucionNota = id => {
  const p = psi(id);
  abrir(`<h2>Registrar devolución</h2><p class="suave" style="margin-bottom:12px">${h(p.n)} la ve en Devoluciones. Queda registrada con fecha y autor.</p>${campo('Tema', `<select name="tema">${opciones(MOTIVOS.map(x => [x, x]))}</select>`)}${campo('Devolución', '<textarea name="txt" rows="4" required maxlength="800" placeholder="Qué está bien, qué cambiar y un ejemplo"></textarea>')}${pie('Guardar devolución')}`, d => {
    if (!d.txt.trim()) return toast('Escribí la devolución');
    (p.devoluciones ||= []).push({ t: Date.now(), u: rol().u, tema: d.tema, txt: d.txt.trim() });
    listo(null, 'Registró una devolución', p.n + ': ' + d.tema, 'Devolución guardada');
  });
};
Object.assign(A, AC);
try { S = JSON.parse(sessionStorage.getItem(CLAVE)); } catch { S = null; }
if (!S || S.v !== 8) sembrar();
pintar();
