// Pantallas. Todo texto cargado por el usuario pasa por h() antes de mostrarse.
const h = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const fFecha = t => t ? new Date(t).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }) : '—';
const fHora = t => new Date(t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const fDT = t => t ? fFecha(t) + ', ' + fHora(t) : '—';
const fPct = x => x === null ? '—' : Math.round(x * 100) + '%';
const ICONO = { ok: '✓', warn: '!', bad: '✕', '': '·' };
const chip = s => `<span class="chip ${s.n}"><span aria-hidden="true">${ICONO[s.n]}</span>${h(s.txt)}</span>`;
const nom = c => h(c.apellido + ', ' + c.nombre);
const dniCorto = d => '••.•••.' + h(d.slice(-3));
const opciones = (l, v) => l.map(([a, b]) => `<option value="${h(a)}"${String(a) === String(v) ? ' selected' : ''}>${h(b)}</option>`).join('');
const btn = (acc, txt, id = '', cls = '') => `<button type="button" class="boton ${cls}" data-acc="${acc}" data-id="${h(id)}">${txt}</button>`;
const cabecera = (t, sub, der = '') => `<div class="cab"><div><h1>${t}</h1><p class="sub">${sub}</p></div>${der}</div>`;
const listaLog = l => l.length ? `<ul class="log">${l.map(x => `<li>${h(x.ac)}${x.det ? ': ' + h(x.det) : ''}<small>${fDT(x.t)} · ${h(x.u)} (${h(x.r)})</small></li>`).join('')}</ul>` : '<p class="suave">Sin movimientos.</p>';

const filtro = { q: '', est: 'curso', cli: '', psi: '', modo: 'lista' };
let semanaOff = 0, mesSel = null;
const nombreMes = k => new Date(k + '-15T12:00').toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
const chk = (c, k, txt, puede) => `<label class="check"><input type="checkbox" data-val="${k}" data-id="${c.id}"${c[k] ? ' checked' : ''}${puede ? '' : ' disabled'}> ${txt}</label>`;

// Qué tiene que hacer ahora cada rol
function pendientes() {
  const t = { coord: { 'Recibido': 'Confirmar recepción', 'En validación': 'Completar y asignar', 'En revisión': 'Revisar informe', 'Listo para enviar': 'Enviar al cliente', 'Entregado': 'Gestionar devolución o cierre', 'Ausente': 'Reprogramar' }, psi: { 'Asignado': 'Coordinar turno', 'Turno confirmado': 'Realizar evaluación', 'Evaluado': 'Cargar psicotécnico', 'A corregir': 'Corregir psicotécnico', 'Ausente': 'Reprogramar', 'Devolución': 'Realizar devolución' }}[S.rol] || {};
  const peso = { bad: 0, warn: 1, ok: 2, '': 3 };
  return visibles().filter(c => ACTIVO(c)).map(c => ({ c, s: semaforo(c), que: (es('coord') && c.estado === 'Entregado' && !registroCompleto(c) ? c.archivado ? 'Cargar en Hiring Room' : 'Completar el registro' : t[c.estado]) || (es('coord') && ['bad', 'warn'].includes(semaforo(c).n) ? 'Hacer seguimiento' : es('dir') && semaforo(c).n === 'bad' ? 'Vencido' : '') }))
    .filter(x => x.que).sort((a, b) => peso[a.s.n] - peso[b.s.n] || (a.s.lim || 9e15) - (b.s.lim || 9e15));
}

const V = {
  tablero() {
    const act = visibles().filter(ACTIVO), sem = act.map(semaforo), p = pendientes(), m = metricas(visibles().filter(c => c.evaluacion > Date.now() - 45 * 864e5));
    const hoy = act.filter(c => c.estado === 'Turno confirmado' && c.evaluacion < Date.now() + 7 * 864e5).length;
    const grupos = [...ESTADOS.slice(0, 5), 'A corregir', ...ESTADOS.slice(5, 9), 'Ausente'].map(e => [e, act.filter(c => c.estado === e).length]).filter(x => x[1]);
    const max = Math.max(1, ...grupos.map(x => x[1]));
    return cabecera(es('psi') ? 'Mis evaluaciones' : 'Estado general', es('psi') ? 'Solo ves los casos que tenés asignados.' : 'Todo lo que está en curso y lo que necesita atención.', es('coord') ? btn('nuevo', 'Cargar caso', '', 'pri') : '') +
      `<div class="cifras"><a class="cifra" href="#/casos"><strong>${act.length}</strong><span>casos en curso</span></a><div class="cifra"><strong>${sem.filter(s => s.n === 'bad').length}</strong><span>vencidos para el cliente</span></div><div class="cifra"><strong>${sem.filter(s => s.n === 'warn').length}</strong><span>con alerta interna</span></div><div class="cifra"><strong>${hoy}</strong><span>turnos en los próximos 7 días</span></div><div class="cifra"><strong>${fPct(m.sla)}</strong><span>en plazo, últimos 45 días</span></div></div>
      <div class="dos"><section class="panel"><h2>Para resolver</h2>${p.length ? `<ul class="pend">${p.map(({ c, s, que }) => `<li><div><a href="#/caso/${c.id}"><b>${que}</b></a><br>${nom(c)} <span class="suave">· ${h(cli(c.cliente).n)}${c.psi && !es('psi') ? ' · ' + h(psi(c.psi).n) : ''}</span></div><div style="text-align:right">${chip(s)}<br><span class="suave">${s.lim ? fDT(s.lim) : ''}</span></div></li>`).join('')}</ul>` : '<p class="suave">No hay nada pendiente para este rol.</p>'}</section>
      <section class="panel"><h2>Casos por estado</h2>${grupos.map(([e, n]) => `<div class="barra" title="${e}: ${n}"><span>${e}</span><div class="riel"><i style="width:${n / max * 100}%"></i></div><b class="num">${n}</b></div>`).join('') || '<p class="suave">Sin casos en curso.</p>'}</section></div>`;
  },

  casos() {
    const sel = (k, l) => `<select data-filtro="${k}" aria-label="Filtrar">${opciones(l, filtro[k])}</select>`;
    return cabecera('Casos', 'Buscá por nombre o DNI. Cada caso guarda su historia completa.', es('coord') ? btn('nuevo', 'Cargar caso', '', 'pri') : '') +
      `<div class="filtros"><input type="search" data-filtro="q" value="${h(filtro.q)}" placeholder="Nombre, DNI o número de caso" aria-label="Buscar">${sel('est', [['curso', 'En curso'], ['alerta', 'Con alerta'], ['', 'Todos'], ...[...ESTADOS, 'A corregir', 'Ausente', 'Cancelado'].map(e => [e, e])])}${sel('cli', [['', 'Todos los clientes'], ...S.clientes.map(c => [c.id, c.n])])}${es('psi') ? '' : sel('psi', [['', 'Todas las profesionales'], ...S.psis.map(p => [p.id, p.n])])}${sel('modo', [['lista', 'Ver lista'], ['tablero', 'Ver por estado']])}</div><div id="resultado">${V._resultado()}</div>`;
  },
  _resultado() {
    const q = plano(filtro.q), d = filtro.q.replace(/\D/g, '');
    const l = visibles().filter(c => (filtro.est === 'curso' ? ACTIVO(c) : filtro.est === 'alerta' ? ACTIVO(c) && ['bad', 'warn'].includes(semaforo(c).n) : !filtro.est || c.estado === filtro.est) && (!filtro.cli || c.cliente === filtro.cli) && (!filtro.psi || c.psi === filtro.psi) &&
      (!q || plano(c.apellido + ' ' + c.nombre + ' ' + c.apellido + ' ' + c.id).includes(q.replace(',', '')) || (d.length > 2 && c.dni.includes(d)))).reverse();
    if (!l.length) return '<div class="nota">No hay casos con esos filtros.</div>';
    if (filtro.modo === 'tablero') return `<div class="kanban">${[...ESTADOS, 'A corregir', 'Ausente', 'Cancelado'].map(e => [e, l.filter(c => c.estado === e)]).filter(x => x[1].length).map(([e, cs]) => `<div class="col"><h3>${e}<span class="suave">${cs.length}</span></h3>${cs.map(c => `<a class="tarj" href="#/caso/${c.id}"><b>${nom(c)}</b><br><span class="suave">${h(c.puesto)}, ${h(cli(c.cliente).n)}</span><br>${chip(semaforo(c))}</a>`).join('')}</div>`).join('')}</div>`;
    return `<div class="tabla"><table><thead><tr><th>Postulante</th><th>Cliente y puesto</th><th>Profesional</th><th>Estado</th><th>Evaluación</th><th>Vence cliente</th><th>Alerta</th></tr></thead><tbody>${l.map(c => `<tr class="fila"><td><a href="#/caso/${c.id}"><b>${nom(c)}</b></a><small>${c.id}, DNI ${dniCorto(c.dni)}</small></td><td>${h(cli(c.cliente).n)}<small>${h(c.puesto)}</small></td><td>${c.psi ? h(psi(c.psi).n) : '—'}</td><td>${c.estado}</td><td>${fDT(c.evaluacion)}</td><td>${fDT(vCli(c))}</td><td>${chip(semaforo(c))}</td></tr>`).join('')}</tbody></table></div><p class="suave" style="margin-top:10px">${l.length} casos</p>`;
  },

  caso(id) {
    const c = S.casos.find(x => x.id === id);
    if (!c || !visible(c)) return cabecera('Sin acceso', 'Este caso no existe o tu rol no puede verlo.') + '<a class="boton" href="#/casos">Volver a casos</a>';
    const k = cli(c.cliente), s = semaforo(c), paso = PASO_ESTADO[c.estado], prev = previosDe(c);
    return cabecera(nom(c), `${c.id} · ${h(c.puesto)} · ${h(k.n)}`, `<div>${chip(s)} ${s.lim ? `<span class="suave">límite ${fDT(s.lim)}</span>` : ''}</div>`) +
      (c.estado === 'Cancelado' ? `<div class="nota">Caso cancelado: ${h(c.motivo)}</div>` : c.estado === 'Cerrado' ? '<div class="nota ok"><b>Caso cerrado.</b> Los 7 pasos están completos.</div>' : `<div class="nota ahora"><b>Paso ${paso + 1} de 7: ${RUTA[paso][0]}.</b> Le toca a ${leToca(c)}.</div>`) +
      `<div class="dos"><div>      ${c.estado !== 'En validación' ? `<section class="panel"><h2>Qué pide el cliente</h2>${c.busca ? `<p>${h(c.busca)}</p>` : '<p class="suave">Sin cargar.</p>'}${c.alertas ? `<div class="nota warn" style="margin:10px 0 0">${h(c.alertas)}</div>` : ''}<p class="suave" style="margin-top:8px">Puesto: ${h(c.puesto)}, nivel ${h(c.nivel.toLowerCase())}${c.competencias ? '. Competencias: ' + h(c.competencias) : ''}.</p></section>` : ''}
      ${rutaCaso(c, prev)}</div>
      <div>${panelInforme(c)}${es('coord', 'dir') ? panelCandidato(c) : ''}${panelDocs(candDe(c), c)}${plegA('datos', 'Datos', '', true)}<dl><dt>DNI</dt><dd>${es('coord', 'psi') ? h(c.dni) : dniCorto(c.dni)}</dd><dt>Tipo</dt><dd>${c.tipo}</dd><dt>Nivel</dt><dd>${c.nivel}</dd><dt>Origen</dt><dd>${c.origen}</dd><dt>Profesional</dt><dd>${c.psi ? h(psi(c.psi).n) : 'Sin asignar'}</dd><dt>Evaluación</dt><dd>${fDT(c.evaluacion)}</dd><dt>Entrega interna</dt><dd>${fDT(vPsi(c))}</dd><dt>Entrega cliente</dt><dd>${fDT(vCli(c))}</dd><dt>Enviado</dt><dd>${fDT(c.entregado)}</dd><dt>Consentimiento</dt><dd>${c.consent ? 'Registrado' : 'Pendiente'}</dd><dt>Reclamos</dt><dd>${c.reclamos}</dd><dt>Reprogramaciones</dt><dd>${c.reprog}</dd></dl>${plegZ}
      ${plegA('reglas', 'Reglas de ' + h(k.n))}<dl><dt>Formato</dt><dd>${k.inf}</dd><dt>Foto</dt><dd>${k.foto ? 'Obligatoria' : 'No lleva'}</dd><dt>Quién cita</dt><dd>${k.cita ? 'El cliente' : 'La psicóloga'}</dd><dt>Nivel esperado</dt><dd>${k.nivel ? 'Sí' : 'No'}</dd><dt>Devolución</dt><dd>${k.dev}</dd><dt>Entrega</dt><dd>${k.entrega}</dd></dl>${plegZ}
      ${c.psi ? V._legajo(c, k, prev) : ''}
      ${prev.length ? `<section class="panel"><h2>Evaluaciones previas</h2>${prev.map(x => `<p>${fFecha(x.evaluacion)} ${new Date(x.evaluacion).getFullYear()}<br><span class="suave">Técnicas: ${h(x.tecnicas.join(', '))}.${vigente(x) ? '' : ' Fuera del período de validez.'}</span></p>`).join('')}${prev.some(x => x.cliente !== c.cliente) ? '<div class="nota warn" style="margin:12px 0 0">La pidió otro cliente. Solo se muestran las técnicas, para no repetirlas: compartir el informe queda sujeto a la definición legal.</div>' : ''}</section>` : ''}</div></div>`;
  },

  // Legajo digital del paso 1.5
  _legajo(c, k, prev) {
    const primera = !S.casos.some(x => x.psi === c.psi && x.id !== c.id && x.entregado);
    return `${plegA('legajo', 'Legajo para la psicóloga', '', true)}<dl><dt>Competencias</dt><dd>${h(c.competencias)}${k.nivel ? ' (con nivel esperado)' : ''}</dd>${c.profundizar ? `<dt>Profundizar</dt><dd>${h(c.profundizar)}</dd>` : ''}${c.potencial ? '<dt>Potencial</dt><dd>Evaluarlo e incluirlo en el informe</dd>' : ''}<dt>Documentos</dt><dd>CV<br>${c.dp === 'similar' ? 'Perfil similar validado' : 'Descripción del puesto'}<br>Modelo: ${k.inf}${primera ? '<br>Glosario (primera evaluación)' : ''}${prev.length ? '<br>Técnicas ya administradas' : ''}</dd></dl><p class="suave" style="margin-top:10px">Los CV y consentimientos están en Archivos adjuntos.</p>${plegZ}`;
  },

  // Bloque con la próxima acción posible según estado y rol
  _siguiente(c, prev) {
    const caja = (t, txt, acc = '') => `<section class="panel"><h2>${t}</h2>${txt}${acc || (es('coord') && ACTIVO(c) && !c.entregado) ? `<div class="acciones">${acc}${es('coord') && ACTIVO(c) && !c.entregado ? btn('cancelar', 'Cancelar caso', c.id) : ''}</div>` : ''}</section>`;
    const p = t => `<p>${t}</p>`, k = cli(c.cliente);
    switch (c.estado) {
      case 'Recibido': return caja('Confirmar la recepción', p('Avisá al cliente que el pedido ya está en gestión.'), es('coord') ? btn('confirmar', 'Confirmar recepción', c.id, 'pri') : '');
      case 'En validación': {
        const ed = es('coord'), falta = faltantes(c), ok = !falta.length, sug = sugerirPsi(c).filter(x => x.hab);
        return caja('Validar y asignar', `<label class="campo"><span>Qué busca el cliente</span><textarea data-val="busca" data-id="${c.id}" rows="2" maxlength="400" placeholder="Perfil, experiencia y lo que más le importa del puesto"${ed ? '' : ' disabled'}>${h(c.busca)}</textarea></label>
          <label class="campo"><span>Alertas o pedidos especiales (opcional)</span><input data-val="alertas" data-id="${c.id}" maxlength="200" value="${h(c.alertas)}"${ed ? '' : ' disabled'}></label>
          <label class="check"><input type="checkbox" data-val="cv" data-id="${c.id}"${c.cv ? ' checked' : ''}${ed ? '' : ' disabled'}> CV del postulante recibido</label>
          <label class="campo" style="margin-top:8px"><span>Descripción del puesto</span><select data-val="dp" data-id="${c.id}"${ed ? '' : ' disabled'}>${opciones([['falta', 'Falta'], ['cliente', 'La envió el cliente'], ['similar', 'Perfil similar, validado por el cliente']], c.dp)}</select></label>
          <label class="campo"><span>Competencias a evaluar</span><input data-val="competencias" data-id="${c.id}" maxlength="200" placeholder="Por ejemplo: liderazgo, planificación" value="${h(c.competencias)}"${ed ? '' : ' disabled'}></label>
          <label class="campo"><span>Algo para profundizar (opcional)</span><input data-val="profundizar" data-id="${c.id}" maxlength="200" value="${h(c.profundizar)}"${ed ? '' : ' disabled'}></label>
          ${k.nivel ? chk(c, 'nivelOk', 'Nivel esperado de cada competencia definido', ed) : ''}
          ${c.antec ? `<div class="nota ${prev.length ? 'warn' : 'ok'}">${prev.length ? 'Tiene evaluaciones previas: revisá el panel lateral y no repitas técnicas.' : 'Antecedentes verificados por DNI: no hay evaluaciones previas.'}</div>` : `<p>Falta verificar si ya fue evaluado. ${ed ? btn('antecedentes', 'Buscar por DNI', c.id, 'chico') : ''}</p>`}
          ${ed ? `<h3 style="margin:18px 0 6px">Asignar profesional</h3>${sug.length ? `<p class="suave" style="margin-bottom:8px">Habilitadas para ${h(k.n)}.</p>` : `<div class="nota warn">No hay profesionales habilitadas para ${h(k.n)}. Se habilitan en <a href="#/equipo">Profesionales</a>.</div>`}${ok ? '' : `<div class="nota warn">Para poder asignar, completá: ${falta.join(', ')}.</div>`}<ul class="pend">${sug.map((x, i) => `<li><div><b>${h(x.p.n)}</b>${i === 0 ? ' <span class="chip ok">Sugerida</span>' : ''}<br><span class="suave">${x.esp ? 'Especialista en ' + c.nivel.toLowerCase() + ', ' : ''}${x.carga} ${x.carga === 1 ? 'caso' : 'casos'} a cargo${x.cont ? ', ya lo evaluó antes' : ''}</span></div><button class="boton chico" data-acc="asignar" data-id="${c.id}" data-psi="${x.p.id}"${ok ? '' : ' disabled'} aria-label="Asignar a ${h(x.p.n)}">Asignar</button></li>`).join('')}</ul>` : ''}`);
      }
      case 'Asignado': return caja('Coordinar el turno', p(k.cita ? 'En este cliente, la coordinación envía la disponibilidad y el cliente cita al postulante.' : 'La psicóloga contacta al postulante. La evaluación dura como mínimo una hora y media.'), es('coord', 'psi') ? btn('turno', 'Registrar turno', c.id, 'pri') + btn('mensaje', 'Ver mensaje modelo', c.id) : '');
      case 'Turno confirmado': return caja('Evaluación el ' + fDT(c.evaluacion), `<label class="check"><input type="checkbox" data-val="consent" data-id="${c.id}"${c.consent ? ' checked' : ''}${es('coord', 'psi') ? '' : ' disabled'}> El postulante firmó el consentimiento</label>${requiereDev(c) || c.tipo !== 'Interno' ? '' : `<label class="check"><input type="checkbox" data-val="quiereDev" data-id="${c.id}"${es('psi', 'coord') ? '' : ' disabled'}> Quiere recibir una devolución</label>`}`, es('psi', 'coord') ? `<button class="boton pri" data-acc="evaluado" data-id="${c.id}"${c.consent ? '' : ' disabled'}>Marcar como evaluado</button>` + btn('turno', 'Reprogramar', c.id) + btn('ausente', 'No se presentó', c.id) + btn('mensaje', 'Ver mensaje modelo', c.id) : '');
      case 'Ausente': return caja('El postulante no se presentó', p('Definí una nueva fecha o cancelá el caso. Los vencimientos se recalculan solos.'), es('psi', 'coord') ? btn('turno', 'Reprogramar', c.id, 'pri') : '');
      case 'Evaluado': return caja('Esperando el informe', p('Entrega interna: ' + fDT(vPsi(c)) + '.') + chk(c, 'gracias', 'Mensaje de agradecimiento enviado (opcional)', es('psi', 'coord')), es('psi') ? `<a class="boton pri" href="#/cargar/${c.id}">Cargar psicotécnico</a>` : es('coord') ? btn('reclamar', 'Reclamar informe', c.id, 'pri') : '');
      case 'A corregir': return caja('Corrección pedida a la psicóloga', p(h(c.correcciones.at(-1).tipo + ': ' + c.correcciones.at(-1).txt)), es('psi') ? `<a class="boton pri" href="#/cargar/${c.id}">Corregir psicotécnico</a>` : es('coord') ? btn('reclamar', 'Reclamar corrección', c.id) : '');
      case 'En revisión': return caja('Revisar el informe', p('Las reglas ya corrigieron la forma. Falta revisar cada cambio y decidir si se aprueba.'), es('coord') ? `<a class="boton pri" href="#/informe/${c.id}">Revisar informe</a>` : '');
      case 'Listo para enviar': return caja('Informe aprobado', p(k.entrega === 'Enlace seguro' ? 'Se envía un enlace que vence a las ' + S.plazos.enlace + ' horas, no un adjunto.' : 'Este cliente recibe los informes en su propia plataforma.'), es('coord') ? btn('enviar', 'Enviar al cliente', c.id, 'pri') : '');
      case 'Entregado': return caja('Informe entregado', p(requiereDev(c) ? 'Corresponde hacer una devolución al postulante.' : 'No corresponde devolución.') + chk(c, 'archivado', 'Informe guardado en el archivo central', es('coord')) + (c.origen === 'Proceso de selección' ? chk(c, 'hr', 'Cargado en Hiring Room con comentario', es('coord')) : '') + (registroCompleto(c) ? '' : '<p class="suave">Completá el registro para poder seguir.</p>'), es('coord') && registroCompleto(c) ? requiereDev(c) ? btn('devolucion', 'Agendar devolución', c.id, 'pri') : btn('cerrar', 'Cerrar caso', c.id, 'pri') : '');
      case 'Devolución': return caja('Devolución el ' + fDT(c.devolucion), p('La hace la misma profesional que evaluó.'), es('psi', 'coord') ? btn('cerrar', 'Registrar devolución y cerrar', c.id, 'pri') : '');
    }
    return '';
  },

  agenda() {
    const hoy = new Date(), lun = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (hoy.getDay() + 6) % 7 + semanaOff * 7), ev = [];
    for (const c of visibles()) {
      const add = (t, txt, n = '') => t && ev.push({ t, txt, n, c });
      if (c.estado === 'Turno confirmado') add(c.evaluacion, 'Evaluación');
      if (c.estado === 'Devolución') add(c.devolucion, 'Devolución');
      if (['Evaluado', 'A corregir'].includes(c.estado)) add(vPsi(c), 'Vence entrega interna', Date.now() > vPsi(c) ? 'warn' : '');
      if (ESPERA_INFORME.includes(c.estado)) add(vCli(c), 'Vence entrega al cliente', Date.now() > vCli(c) ? 'bad' : '');
    }
    const dias = [0, 1, 2, 3, 4].map(i => correrDia(lun.getTime(), i));
    return cabecera('Agenda', 'Turnos, devoluciones y vencimientos en un solo lugar. Los vencimientos se calculan solos y saltean fines de semana y feriados.', `<div class="acciones" style="margin:0">${btn('semana', 'Anterior', -1)}${btn('semana', 'Hoy', 0)}${btn('semana', 'Siguiente', 1)}</div>`) +
      `<div class="semana">${dias.map(d => `<section class="dia ${iso(d) === iso(hoy) ? 'hoy' : ''}"><h3>${fFecha(d)}</h3>${S.feriados.includes(iso(d)) ? '<span class="chip">Feriado</span>' : ''}${ev.filter(e => iso(e.t) === iso(d)).sort((a, b) => a.t - b.t).map(e => `<a class="${e.n}" href="#/caso/${e.c.id}"><b>${fHora(e.t)}</b> ${e.txt}<br>${nom(e.c)}</a>`).join('')}</section>`).join('')}</div>`;
  },

  _mesesKpi() {
    const por = {};
    for (const c of S.casos) if (c.evaluacion && c.evaluacion < Date.now() && !['Cancelado', 'Ausente', 'Turno confirmado'].includes(c.estado)) (por[iso(c.evaluacion).slice(0, 7)] ??= []).push(c);
    return por;
  },
  indicadores() {
    const por = V._mesesKpi(), claves = Object.keys(por).sort(), act = iso(Date.now()).slice(0, 7);
    if (!mesSel || (mesSel !== 'todos' && !por[mesSel])) mesSel = por[act] ? act : claves.at(-1);
    const cs = mesSel === 'todos' ? claves.flatMap(k => por[k]) : por[mesSel], m = metricas(cs), K = kpis(m), M = S.metas;
    const val = k => k.v === null ? '—' : k.uni ? fPct(k.v) : k.v, est = k => chip(k.ok === null ? { n: '', txt: 'Sin datos' } : k.ok ? { n: 'ok', txt: 'Cumple' } : { n: 'warn', txt: 'En riesgo' });
    const desv = k => k.desvio === null ? '—' : (k.desvio > 0 ? '+' : '') + k.desvio.toLocaleString('es-AR', { maximumFractionDigits: 1 }) + (k.uni ? ' pts' : '');
    const tipos = {}; cs.forEach(c => c.correcciones.forEach(k => tipos[k.tipo] = (tipos[k.tipo] || 0) + 1)); const mt = Math.max(1, ...Object.values(tipos));
    const eq = S.psis.map(p => [p, metricas(cs.filter(c => c.psi === p.id))]).filter(([p, x]) => p.activa || x.total);
    const fila = (n, x, e) => `<tr><td>${n}</td><td class="num">${x.total}</td><td class="num">${x.ent}</td><td class="num">${fPct(x.sla)}</td><td class="num">${fPct(x.retr)}</td><td class="num">${x.recl}</td><td>${e}</td></tr>`;
    return cabecera('Indicadores', 'Los mismos del tablero de KPIs, calculados con lo que pasa en cada caso. El mes es el de la evaluación.', `<label>Período <select data-mes>${opciones([...claves.slice().reverse().map(k => [k, nombreMes(k)]), ['todos', 'Todo el período']], mesSel)}</select></label>`) +
      `<div class="cifras">${K.map(k => `<div class="cifra"><strong>${val(k)}</strong><span>${k.n}<br>Meta ${k.meta}</span><br>${est(k)}</div>`).join('')}</div>
      <div class="cifras"><div class="cifra"><strong>${m.total}</strong><span>evaluaciones</span></div><div class="cifra"><strong>${m.ent}</strong><span>informes entregados</span></div><div class="cifra"><strong>${m.pend}</strong><span>pendientes</span></div><div class="cifra"><strong>${m.venc}</strong><span>vencidos sin enviar</span></div></div>
      ${m.venc ? `<div class="nota warn">Hay ${m.venc} ${m.venc === 1 ? 'informe vencido' : 'informes vencidos'} sin enviar. Con la fórmula de la planilla, que no los cuenta, el cumplimiento daría ${fPct(m.slaPlanilla)} en lugar de ${fPct(m.sla)}.</div>` : ''}
      <section class="panel"><h2>Resultado contra la meta</h2><div class="tabla"><table><thead><tr><th>Indicador</th><th class="num">Meta</th><th class="num">Resultado</th><th class="num">Desvío</th><th>Estado</th><th>Qué hacer</th></tr></thead><tbody>${K.map(k => `<tr><td><b>${k.n}</b></td><td class="num">${k.meta}</td><td class="num">${val(k)}</td><td class="num">${desv(k)}</td><td>${est(k)}</td><td>${k.ok === false ? k.foco : '—'}</td></tr>`).join('')}</tbody></table></div><p class="suave" style="margin-top:8px">Un desvío positivo es a favor de la meta.</p></section>
      <section class="panel"><h2>Desempeño por profesional</h2><div class="tabla"><table><thead><tr><th>Profesional</th><th class="num">Evaluaciones</th><th class="num">Entregados</th><th class="num">En plazo</th><th class="num">Retrabajo</th><th class="num">Reclamos</th><th>Estado general</th></tr></thead><tbody>${eq.map(([p, x]) => fila(`<a href="#/devolucion/${p.id}">${h(p.n)}</a>`, x, chip(estadoPsi(x)))).join('')}${fila('<b>Total del equipo</b>', m, chip(m.sla === null ? { n: '', txt: 'Sin entregas aún' } : m.sla * 100 >= M.sla ? { n: 'ok', txt: 'Meta global cumplida' } : { n: 'warn', txt: 'En seguimiento' }))}</tbody></table></div><p class="suave" style="margin-top:8px">Destacado: cumple las metas de plazo y retrabajo. Aceptable: 85% o más en plazo. Con pocos casos, un solo atraso cambia mucho el resultado. Tocá un nombre para ver su feedback.</p></section>
      ${V._porCliente(cs, fila)}
      <div class="mitad"><section class="panel"><h2>Cumplimiento por mes</h2>${claves.map(k => { const x = metricas(por[k]), n = nombreMes(k); return `<div class="barra" title="${n}: ${fPct(x.sla)} de ${x.ent + x.venc} informes"><span>${n}</span><div class="riel"><i style="width:${(x.sla || 0) * 100}%"></i><em style="left:${M.sla}%"></em></div><b class="num">${fPct(x.sla)}</b></div>`; }).join('')}<p class="suave" style="margin-top:8px">La línea marca la meta de ${M.sla}%.</p></section>
      <section class="panel"><h2>Motivos de corrección</h2>${Object.entries(tipos).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<div class="barra" title="${h(t)}: ${n}"><span>${h(t)}</span><div class="riel"><i style="width:${n / mt * 100}%"></i></div><b class="num">${n}</b></div>`).join('') || '<p class="suave">Sin correcciones en el período.</p>'}</section></div>
      <section class="panel"><div class="cab" style="margin-bottom:10px"><h2 style="margin:0">Registro operativo</h2>${btn('exportar', 'Exportar a Excel', '', 'chico')}</div><div class="tabla"><table><thead><tr><th>Cliente</th><th>Postulante</th><th>Profesional</th><th>Evaluación</th><th>Vencimiento</th><th>Envío</th><th>¿En plazo?</th><th>¿Puesto completo?</th><th>¿Retrabajo?</th><th class="num">Reclamos</th></tr></thead><tbody>${[...cs].sort((a, b) => b.evaluacion - a.evaluacion).map(c => { const q = cumplio(c); return `<tr class="fila"><td>${h(cli(c.cliente).n)}</td><td><a href="#/caso/${c.id}">${nom(c)}</a><small>DNI ${dniCorto(c.dni)}</small></td><td>${h(psi(c.psi).n)}</td><td>${fFecha(c.evaluacion)}</td><td>${fFecha(vCli(c))}</td><td>${fFecha(c.entregado)}</td><td>${chip(q === 'SI' ? { n: 'ok', txt: 'Sí' } : q === 'NO' ? { n: 'bad', txt: 'No' } : { n: '', txt: 'Pendiente' })}</td><td>${c.dp === 'cliente' ? 'Sí' : 'No'}</td><td>${c.correcciones.length ? 'Sí' : 'No'}</td><td class="num">${c.reclamos}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  },

  _porCliente(cs, fila) {
    const clis = S.clientes.filter(k => k.activo !== false || cs.some(c => c.cliente === k.id)), ps = S.psis.filter(p => p.activa || cs.some(c => c.psi === p.id));
    const n = (k, p) => cs.filter(c => (!k || c.cliente === k) && (!p || c.psi === p)).length;
    return `<section class="panel"><h2>Por cliente</h2><div class="tabla"><table><thead><tr><th>Cliente</th><th class="num">Evaluaciones</th><th class="num">Entregados</th><th class="num">En plazo</th><th class="num">Retrabajo</th><th class="num">Reclamos</th><th>Estado general</th></tr></thead><tbody>${clis.map(k => { const x = metricas(cs.filter(c => c.cliente === k.id)); return fila(`<a href="#/cliente/${k.id}">${h(k.n)}</a>`, x, chip(estadoPsi(x))); }).join('')}</tbody></table></div></section>
      <section class="panel"><h2>Psicotécnicos por profesional y cliente</h2><div class="tabla"><table><thead><tr><th>Profesional</th>${clis.map(k => `<th class="num">${h(k.n)}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>${ps.map(p => `<tr><td>${h(p.n)}</td>${clis.map(k => `<td class="num">${n(k.id, p.id) || '—'}</td>`).join('')}<td class="num"><b>${n(null, p.id)}</b></td></tr>`).join('')}<tr><td><b>Total</b></td>${clis.map(k => `<td class="num"><b>${n(k.id)}</b></td>`).join('')}<td class="num"><b>${cs.length}</b></td></tr></tbody></table></div><p class="suave" style="margin-top:8px">Cuenta las evaluaciones del período elegido arriba.</p></section>`;
  },

  devolucion(id) {
    const propia = es('psi'), activas = S.psis.filter(p => p.activa);
    const p = propia ? psi(rol().psi) : psi(S.psis.some(x => x.id === id) ? id : activas[0].id);
    const suyos = S.casos.filter(c => c.psi === p.id), m = metricas(suyos), eqm = metricas(S.casos);
    const corr = suyos.flatMap(c => c.correcciones.map(k => ({ ...k, c }))).sort((a, b) => b.t - a.t);
    const tipos = {}; corr.forEach(k => tipos[k.tipo] = (tipos[k.tipo] || 0) + 1); const mt = Math.max(1, ...Object.values(tipos)), top = Object.entries(tipos).sort((a, b) => b[1] - a[1])[0];
    const devs = [...(p.devoluciones || [])].sort((a, b) => b.t - a.t);
    const der = propia ? '' : `<label>Profesional <select data-devpsi>${opciones(S.psis.filter(x => x.activa || x.id === p.id).map(x => [x.id, x.n]), p.id)}</select></label>${es('coord') ? ' ' + btn('devolucionNota', 'Registrar feedback', p.id, 'pri') : ''}`;
    return cabecera(propia ? 'Mi feedback' : 'Feedback psicólogos', propia ? 'Cómo vienen tus informes: correcciones pedidas, errores más frecuentes y comentarios de Coordinación.' : 'Cómo presenta los informes cada profesional, para darle un feedback concreto.', der) +
      `<div class="cifras"><div class="cifra"><strong>${m.ent}</strong><span>informes entregados</span></div><div class="cifra"><strong>${fPct(m.retr)}</strong><span>con corrección de fondo<br>Equipo: ${fPct(eqm.retr)}</span></div><div class="cifra"><strong>${fPct(m.sla)}</strong><span>entregados en plazo</span></div><div class="cifra"><strong style="font-size:1.15rem;line-height:1.3">${top ? h(top[0]) : '—'}</strong><span>motivo más frecuente</span></div></div>
      <div class="mitad"><section class="panel"><h2>Motivos de corrección</h2>${Object.entries(tipos).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<div class="barra" title="${h(t)}: ${n}"><span>${h(t)}</span><div class="riel"><i style="width:${n / mt * 100}%"></i></div><b class="num">${n}</b></div>`).join('') || '<p class="suave">Sin correcciones.</p>'}</section>
      <section class="panel"><h2>Feedback de Coordinación</h2>${devs.length ? `<ul class="log">${devs.map(x => `<li><b>${h(x.tema)}:</b> ${h(x.txt)}<small>${refCaso(x)}</small><small>${fDT(x.t)} · ${h(x.u)}</small></li>`).join('')}</ul>` : '<p class="suave">Todavía no hay feedback registrado.</p>'}</section></div>
      <section class="panel"><h2>Errores de forma que corrigieron las reglas</h2>${(() => { const e = {}; for (const c of suyos) for (const v of c.versiones) for (const k of v.cambios) if (k.est !== 'no') e[k.m] = (e[k.m] || 0) + 1; const o = Object.entries(e).sort((a, b) => b[1] - a[1]).slice(0, 6), x = Math.max(1, ...o.map(y => y[1])); return o.map(([t, n]) => `<div class="barra larga"><span>${h(t)}</span><div class="riel"><i style="width:${n / x * 100}%"></i></div><b class="num">${n}</b></div>`).join('') || '<p class="suave">Sin errores de forma.</p>'; })()}</section>
      <section class="panel"><h2>Correcciones de fondo pedidas</h2>${corr.length ? `<div class="tabla"><table><thead><tr><th>Fecha</th><th>Caso</th><th>Cliente</th><th>Motivo</th><th>Qué se pidió</th></tr></thead><tbody>${corr.slice(0, 40).map(k => `<tr><td>${fFecha(k.t)}</td><td><a href="#/caso/${k.c.id}">${k.c.id}</a></td><td>${h(cli(k.c.cliente).n)}</td><td>${h(k.tipo)}</td><td>${h(k.txt)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="suave">Sin correcciones pedidas.</p>'}</section>`;
  },

  procedimiento() {
    const E = { ok: { n: 'ok', txt: 'En el prototipo' }, sim: { n: '', txt: 'Simulado' }, def: { n: 'warn', txt: 'A definir' } };
    return cabecera('Procedimiento', 'Los pasos del SOP y cómo los resuelve la plataforma.') +
      `<section class="panel tabla"><table><thead><tr><th>Paso</th><th>Acción</th><th>Responsable</th><th>Plazo según el SOP</th><th>En la plataforma</th><th>Estado</th></tr></thead><tbody>${SOP.map(([et, ps]) => `<tr><th colspan="6" scope="colgroup" style="color:inherit;background:var(--tint)">${et}</th></tr>${ps.map(p => `<tr><td>${p[0]}</td><td><b>${p[1]}</b></td><td>${p[2]}</td><td>${p[3]}</td><td>${p[4]}</td><td>${chip(E[p[5]])}</td></tr>`).join('')}`).join('')}</tbody></table></section>`;
  },

  equipo() {
    const ed = es('coord', 'dir');
    return cabecera('Profesionales', 'Solo los datos necesarios para trabajar: nombre, matrícula, especialidad y clientes asignados.', ed ? btn('profesional', 'Cargar profesional', '', 'pri') : '') +
      `<div class="panel tabla"><table><thead><tr><th>Profesional</th><th>Matrícula</th><th>Especialidad</th>${S.clientes.map(c => `<th>${h(c.n)}</th>`).join('')}<th class="num">Casos a cargo</th><th>Activa</th>${ed ? "<th></th>" : ""}</tr></thead><tbody>${S.psis.map(p => `<tr><td><b>${h(p.n)}</b><small>${h(p.mail || '')}</small></td><td>${h(p.mat)}</td><td>${p.esp.join(', ') || '—'}</td>${S.clientes.map(c => `<td><input type="checkbox" data-hab="${p.id}" data-cli="${c.id}" aria-label="${h(p.n)} habilitada para ${h(c.n)}"${p.cli.includes(c.id) ? ' checked' : ''}${ed ? '' : ' disabled'}></td>`).join('')}<td class="num">${btn('verCasos', S.casos.filter(c => c.psi === p.id && ACTIVO(c)).length, p.id, 'chico')}</td><td><input type="checkbox" data-activa="${p.id}" aria-label="${h(p.n)} activa"${p.activa ? ' checked' : ''}${ed ? '' : ' disabled'}></td>${ed ? `<td>${btn('profesional', 'Editar', p.id, 'chico')}</td>` : ''}</tr>`).join('')}</tbody></table></div>${ed ? '' : '<p class="suave">Tu rol no puede hacer cambios en esta pantalla.</p>'}<div id="cantidad">${V.cantidad()}</div>`;
  },

  registro() {
    return cabecera('Registro de actividad', 'Quién hizo qué y cuándo, incluidas las aperturas de informes. No se puede editar ni borrar.') +
      `<div class="panel tabla"><table><thead><tr><th>Fecha</th><th>Usuario</th><th>Caso o ficha</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>${[...S.log].reverse().slice(0, 100).map(x => `<tr><td>${fDT(x.t)}</td><td>${h(x.u)}<small>${h(x.r)}</small></td><td>${h(x.caso || '—')}</td><td>${h(x.ac)}</td><td>${h(x.det)}</td></tr>`).join('')}</tbody></table></div><p class="suave">Últimos 100 movimientos de ${S.log.length}.</p>`;
  },
};
