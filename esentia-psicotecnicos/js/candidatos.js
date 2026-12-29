// Candidatos (CRM), adjuntos y clientes. Los archivos quedan solo en la memoria de esta pestaña.
const ARCHIVOS = new Map();
const TIPOS_DOC = ['CV', 'Consentimiento firmado', 'Descripción del puesto', 'Foto', 'Certificado o título', 'Otro'];
const FORMATOS = { pdf: ['application/pdf', '25504446'], docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '504b0304'], jpg: ['image/jpeg', 'ffd8ff'], jpeg: ['image/jpeg', 'ffd8ff'], png: ['image/png', '89504e47'] };
const MAX_MB = 10;
const SITUACIONES = ['Disponible', 'Contratado', 'No contactar'];
const filtroC = { q: '', ant: '', sit: '' };
const abiertos = {};

// ---- Tarjetas desplegables ----
const plegA = (id, t, resumen = '', abierto = false) => `<details class="panel pleg" data-pleg="${id}"${(abiertos[id] ?? abierto) ? ' open' : ''}><summary><h2>${t}</h2><span class="suave">${resumen}</span></summary><div class="pleg-cuerpo">`;
const plegZ = '</div></details>';

// ---- Datos de ejemplo ----
function sembrarCandidatos(a) {
  S.candidatos = []; S.docs = [];
  for (const c of S.casos) asegurarCandidato(c);
  const extra = (nombre, apellido, dni, etiquetas, estado = 'Disponible') => { const k = nuevoCandidato({ nombre, apellido, dni, etiquetas, estado }); return k; };
  const de = dni => S.candidatos.find(k => k.dni === dni);
  const ent = (k, dias, puesto, cliente, res, txt, tipo = 'Entrevista') => k.contactos.push({ t: a(dias, 15), tipo, puesto, cliente, res, txt, u: 'Paula Ríos' });
  ent(de('90100000'), -70, 'Asistente de Ventas', 'Búsqueda propia', 'No avanza', 'Buen perfil, pero buscaba otra modalidad de trabajo.');
  ent(de('90811204'), -48, 'Analista de Reportes', 'Salud Ejemplo', 'En espera', 'Quedó como segunda opción. Pidió que la tengan en cuenta.');
  ent(de('90811204'), -20, 'Analista de Datos', 'Industria Muestra', 'Avanza', 'Pasa a psicotécnico.');
  ent(de('90432308'), -9, 'Recepcionista', 'Salud Ejemplo', 'Avanza', 'Pasa a psicotécnico.');
  ent(extra('Catalina', 'Domínguez', '90765001', ['Liderazgo', 'Logística']), -35, 'Jefa de Depósito', 'Alimentos Demo', 'En espera', 'Disponible desde el mes próximo.');
  const e = extra('Ernesto', 'Figueroa', '90765002', ['Ventas']);
  ent(e, -80, 'Ejecutivo de Cuentas', 'Banco Modelo', 'No avanza', 'Pretensión fuera de rango.'); ent(e, -12, 'Vendedor', 'Búsqueda propia', 'En espera', 'Mejor ajuste que la vez anterior.');
  extra('Florencio', 'Gálvez', '90765003', ['Administración']);
  ent(extra('Lucía', 'Acosta', '90765004', ['Diseño']), -15, 'Diseñadora', 'Búsqueda propia', 'Avanza', 'Homónima: otro DNI.');
  ent(extra('Norma', 'Heredia', '90765005', [], 'No contactar'), -55, 'Cajera', 'Banco Modelo', 'No avanza', 'Pidió no recibir más propuestas.');
  for (const c of S.casos.slice(HIST)) {
    const k = de(c.dni);
    if (c.cv) S.docs.push({ id: 'DOC-' + (S.docs.length + 1), cand: k.id, caso: c.id, tipo: 'CV', nombre: `CV ejemplo ${c.id}.pdf`, tam: 184e3, t: c.recibido, u: 'Paula Ríos' });
    if (c.consent) S.docs.push({ id: 'DOC-' + (S.docs.length + 1), cand: k.id, caso: c.id, tipo: 'Consentimiento firmado', nombre: `Consentimiento ejemplo ${c.id}.pdf`, tam: 92e3, t: c.asignado, u: 'Paula Ríos' });
  }
  de('90100000').etiquetas = ['Liderazgo', 'Salud']; de('90811204').etiquetas = ['Datos', 'Excel'];
}
function nuevoCandidato(d) {
  const n = S.candidatos.length + 1, k = { id: 'CAN-' + String(n).padStart(4, '0'), email: `candidato${n}@ejemplo.test`, tel: '', localidad: '', etiquetas: [], estado: 'Disponible', autoriza: false, contactos: [], alta: Date.now(), ...d };
  S.candidatos.push(k);
  return k;
}
const candDe = c => S.candidatos.find(k => k.dni === c.dni);
function asegurarCandidato(c) { return candDe(c) || nuevoCandidato({ nombre: c.nombre, apellido: c.apellido, dni: c.dni, autoriza: !!c.consent }); }

// ---- Historia: entrevistas, otros contactos y psicotécnicos en una sola línea ----
function historia(k) {
  const l = k.contactos.map(x => ({ ...x }));
  for (const c of S.casos.filter(c => c.dni === k.dni && c.estado !== 'Cancelado')) {
    const hecho = !!c.evaluacion && !['Turno confirmado', 'Ausente'].includes(c.estado), ve = visible(c);
    l.push({ t: c.evaluacion || c.recibido, tipo: 'Psicotécnico', hecho, curso: ACTIVO(c), puesto: ve ? c.puesto : '', cliente: ve ? cli(c.cliente).n : '', res: ve ? (es('coord', 'dir') && c.dictamen) || c.estado : '', caso: ve ? c.id : null, oculto: !ve, u: ve && c.psi ? psi(c.psi).n : '' });
  }
  return l.sort((x, y) => y.t - x.t);
}
// Lo que ya pasó, sin contar el caso indicado
function previo(k, salvo) {
  const l = historia(k).filter(x => !(salvo && x.caso === salvo) && (x.tipo === 'Entrevista' || (x.tipo === 'Psicotécnico' && x.hecho)));
  const e = l.filter(x => x.tipo === 'Entrevista').length, p = l.length - e, pl = (n, s, q) => n ? `${n} ${n === 1 ? s : q}` : '';
  return { l, e, p, txt: [pl(e, 'entrevista', 'entrevistas'), pl(p, 'psicotécnico', 'psicotécnicos')].filter(Boolean).join(' y ') };
}
const enCurso = k => S.casos.some(c => c.dni === k.dni && ACTIVO(c));
const situacion = k => k.estado === 'No contactar' ? { n: 'bad', txt: 'No contactar' } : enCurso(k) ? { n: 'warn', txt: 'En proceso' } : { n: '', txt: k.estado };
const homonimos = k => S.candidatos.filter(x => x.id !== k.id && plano(x.apellido + x.nombre) === plano(k.apellido + k.nombre));
const dondeFue = x => x.oculto ? 'detalle restringido' : [x.puesto && 'para ' + h(x.puesto), x.cliente && 'en ' + h(x.cliente)].filter(Boolean).join(' ');
const ultimoTxt = x => `${x.tipo} ${dondeFue(x)}, ${fFecha(x.t)} ${new Date(x.t).getFullYear()}`;

// ---- Adjuntos ----
const puedeDoc = d => { const c = d.caso && S.casos.find(x => x.id === d.caso); return c ? visible(c) : es('coord', 'dir') || (es('psi') && S.casos.some(x => visible(x) && candDe(x)?.id === d.cand)); };
const puedeAdjuntar = () => es('coord', 'psi');
const tamTxt = b => b < 1e6 ? Math.max(1, Math.round(b / 1e3)) + ' KB' : (b / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' MB';
async function revisarArchivo(f) {
  const x = FORMATOS[f.name.split('.').pop().toLowerCase()];
  if (!x) return 'Formato no permitido: usá PDF, Word (.docx), JPG o PNG';
  if (!f.size) return 'El archivo está vacío';
  if (f.size > MAX_MB * 1e6) return `El archivo supera los ${MAX_MB} MB`;
  const b = [...new Uint8Array(await f.slice(0, 4).arrayBuffer())].map(n => n.toString(16).padStart(2, '0')).join('');
  return b.startsWith(x[1]) ? null : 'El contenido no coincide con el tipo de archivo';
}
function guardarArchivo(f, k, c, tipo) {
  const d = { id: 'DOC-' + (S.docs.length + 1), cand: k.id, caso: c ? c.id : null, tipo, nombre: f.name, tam: f.size, t: Date.now(), u: rol().u, propio: true };
  S.docs.push(d); ARCHIVOS.set(d.id, f);
  if (c && tipo === 'CV') c.cv = true;
  if (c && tipo === 'Consentimiento firmado') c.consent = true;
  if (c && tipo === 'Descripción del puesto' && c.dp === 'falta') c.dp = 'cliente';
  anotar(c ? c.id : k.id, 'Adjuntó un archivo', tipo);
}
function panelDocs(k, c) {
  const l = S.docs.filter(d => d.cand === k.id && !d.baja && (!c || d.caso === c.id || !d.caso) && puedeDoc(d));
  return plegA('docs', 'Archivos adjuntos', l.length ? l.length + (l.length === 1 ? ' archivo' : ' archivos') : 'Sin archivos', true) +
    (l.length ? `<ul class="pend">${l.map(d => `<li><div><b>${h(d.tipo)}</b><br>${h(d.nombre)}<br><span class="suave">${tamTxt(d.tam)}, ${fFecha(d.t)}, ${h(d.u)}${!c && d.caso ? ', ' + d.caso : ''}</span></div><div class="acciones" style="margin:0">${btn('abrirDoc', 'Abrir', d.id, 'chico')}${puedeAdjuntar() ? btn('quitarDoc', 'Quitar', d.id, 'chico') : ''}</div></li>`).join('')}</ul>` : '<p class="suave">CV, consentimiento, certificados o cualquier dato del candidato.</p>') +
    (puedeAdjuntar() && (!c || ACTIVO(c)) ? `<div class="acciones"><button class="boton" data-acc="adjuntar" data-id="${k.id}" data-caso="${c ? c.id : ''}">Adjuntar archivos</button></div>` : '') + plegZ;
}
// Panel del caso: ¿lo conocíamos de antes?
function panelCandidato(c) {
  const k = candDe(c), p = previo(k, c.id);
  return `<section class="panel"><h2>Candidato</h2>${p.l.length ? `<div class="nota warn" style="margin-bottom:10px"><b>Ya lo conocen:</b> ${p.txt}.</div>${p.l.slice(0, 3).map(x => `<p style="margin-bottom:6px">${ultimoTxt(x)}</p>`).join('')}` : '<p>Es la primera vez: no hay entrevistas ni psicotécnicos anteriores.</p>'}<div class="acciones"><a class="boton chico" href="#/candidato/${k.id}">Abrir ficha</a></div></section>`;
}

// ---- Pantallas ----
Object.assign(V, {
  candidatos() {
    const sel = (k, l) => `<select data-fc="${k}" aria-label="Filtrar">${opciones(l, filtroC[k])}</select>`;
    return cabecera('Candidatos', 'Buscá por nombre o DNI para saber si ya lo entrevistaron, cuándo y para qué puesto.', es('coord') ? btn('candidato', 'Cargar candidato', '', 'pri') : '') +
      `<div class="filtros"><input type="search" data-fc="q" value="${h(filtroC.q)}" placeholder="Nombre, DNI, puesto o etiqueta" aria-label="Buscar candidato">${sel('ant', [['', 'Con o sin antecedentes'], ['si', 'Ya entrevistados o evaluados'], ['mas', 'Más de una vez'], ['no', 'Sin antecedentes']])}${sel('sit', [['', 'Todas las situaciones'], ['curso', 'En proceso'], ...SITUACIONES.map(x => [x, x])])}</div><div id="resCand">${V._candidatos()}</div>`;
  },
  _candidatos() {
    const q = plano(filtroC.q).replace(',', ''), d = filtroC.q.replace(/\D/g, '');
    const l = S.candidatos.map(k => ({ k, p: previo(k), u: historia(k).find(x => x.t <= Date.now() && (x.tipo !== 'Psicotécnico' || x.hecho)) })).filter(({ k, p }) =>
      (!q || plano([k.apellido, k.nombre, k.apellido, ...k.etiquetas, ...historia(k).map(x => x.puesto || '')].join(' ')).includes(q) || (d.length > 2 && k.dni.includes(d))) &&
      (!filtroC.ant || (filtroC.ant === 'no' ? !p.l.length : p.l.length > (filtroC.ant === 'mas' ? 1 : 0))) &&
      (!filtroC.sit || (filtroC.sit === 'curso' ? enCurso(k) : k.estado === filtroC.sit && !(enCurso(k) && k.estado === 'Disponible')))).sort((a, b) => (b.u?.t || b.k.alta) - (a.u?.t || a.k.alta));
    if (!l.length) return `<div class="nota">${q ? 'No aparece en la base: sería la primera vez que se lo contacta. Si buscaste por nombre, probá también con el DNI.' : 'No hay candidatos con esos filtros.'}</div>`;
    return `<div class="tabla"><table><thead><tr><th>Candidato</th><th>¿Ya lo conocen?</th><th>Último contacto</th><th>Etiquetas</th><th>Situación</th></tr></thead><tbody>${l.map(({ k, p, u }) => `<tr class="fila"><td><a href="#/candidato/${k.id}"><b>${nom(k)}</b></a><small>DNI ${dniCorto(k.dni)}</small></td><td>${p.l.length ? `<b>Sí</b><small>${p.txt}</small>` : 'No<small>Sin entrevistas previas</small>'}</td><td>${u ? `${fFecha(u.t)} ${new Date(u.t).getFullYear()}<small>${u.tipo} ${dondeFue(u)}</small>` : '—'}</td><td>${k.etiquetas.map(e => `<span class="chip">${h(e)}</span>`).join(' ') || '—'}</td><td>${chip(situacion(k))}</td></tr>`).join('')}</tbody></table></div><p class="suave" style="margin-top:10px">${l.length} ${l.length === 1 ? "candidato" : "candidatos"}</p>`;
  },
  candidato(id) {
    const k = S.candidatos.find(x => x.id === id);
    if (!k) return cabecera('Ficha no encontrada', 'Ese candidato no existe.') + '<a class="boton" href="#/candidatos">Volver a candidatos</a>';
    const H = historia(k), p = previo(k), hom = homonimos(k), edita = es('coord'), puestos = new Set(p.l.map(x => x.puesto).filter(Boolean));
    return cabecera(nom(k), `${k.id} · DNI ${es('coord') ? h(k.dni) : dniCorto(k.dni)}`, chip(situacion(k))) +
      `<div class="nota ${p.l.length ? 'warn' : 'ok'}">${p.l.length ? `<b>Sí, ya lo conocen:</b> ${p.txt}${puestos.size > 1 ? `, para ${puestos.size} puestos distintos` : ''}. Lo último: ${ultimoTxt(p.l[0])}.` : '<b>No hay entrevistas ni psicotécnicos anteriores.</b>'}</div>
      ${k.estado === 'No contactar' ? '<div class="nota bad">Pidió no ser contactado. No se le pueden cargar casos ni entrevistas.</div>' : ''}
      ${hom.length ? `<div class="nota warn">Hay otra persona con el mismo nombre y distinto DNI: ${hom.map(x => `<a href="#/candidato/${x.id}">${x.id}, DNI ${dniCorto(x.dni)}</a>`).join(', ')}. Verificá que no sea un error de carga.</div>` : ''}
      <div class="dos"><div><section class="panel"><div class="cab" style="margin-bottom:10px"><h2 style="margin:0">Historia</h2>${edita && k.estado !== 'No contactar' ? `<div class="acciones" style="margin:0">${btn('contacto', 'Registrar entrevista', k.id, 'chico')}${es('coord') ? btn('nuevo', 'Cargar caso', k.id, 'chico') : ''}</div>` : ''}</div>
      ${H.length ? `<ul class="log">${H.map(x => `<li><b>${x.tipo}</b> ${dondeFue(x)}${x.res ? ` <span class="chip">${h(x.res)}</span>` : ''}${x.txt ? `<br>${h(x.txt)}` : ''}<small>${fFecha(x.t)} ${new Date(x.t).getFullYear()}${x.u ? ' · ' + h(x.u) : ''}${x.caso ? ` · <a href="#/caso/${x.caso}">${x.caso}</a>` : ''}</small></li>`).join('')}</ul>` : '<p class="suave">Todavía no hay contactos registrados.</p>'}</section>${panelDocs(k)}</div>
      <div>${plegA('cdatos', 'Datos de contacto', '', true)}<dl><dt>Mail</dt><dd>${h(k.email || '—')}</dd><dt>Teléfono</dt><dd>${h(k.tel || '—')}</dd><dt>Localidad</dt><dd>${h(k.localidad || '—')}</dd><dt>Etiquetas</dt><dd>${h(k.etiquetas.join(', ') || '—')}</dd><dt>Autoriza conservar sus datos</dt><dd>${k.autoriza ? 'Sí' : 'Pendiente'}</dd></dl>${edita ? `<div class="acciones">${btn('candidato', 'Editar datos', k.id)}</div>` : ''}${plegZ}</div></div>`;
  },

  clientes() {
    const edP = es('dir') ? '' : ' disabled', puede = es('coord', 'dir'), P = [['asignar', 'Asignar profesional (horas de jornada)'], ['contacto', 'Definir el turno (horas hábiles)'], ['psi', 'Entrega interna de la psicóloga (horas hábiles)'], ['revision', 'Revisión y envío (horas hábiles)'], ['cliente', 'Entrega al cliente, total (horas hábiles)'], ['validez', 'Validez de un informe previo (meses)'], ['enlace', 'Vencimiento del enlace (horas)']];
    const M = [['sla', 'Cumplimiento del plazo, mínimo (%)'], ['retr', 'Retrabajo de calidad, máximo (%)'], ['dp', 'Pedidos con puesto completo, mínimo (%)'], ['recl', 'Reclamos por período, máximo']];
    const choque = S.plazos.psi + S.plazos.revision > S.plazos.cliente, prox = [...S.feriados].sort().find(f => f >= iso(Date.now())), solo = edP ? '<p class="suave" style="margin-bottom:12px">Solo Dirección y Administración puede cambiarlo.</p>' : '';
    return cabecera('Clientes y reglas', 'Cada cliente tiene su configuración. Los nombres son ejemplos.', puede ? btn('cliente', 'Crear cliente', '', 'pri') : '') +
      `<section class="panel tabla"><table><thead><tr><th>Cliente</th><th>Contacto</th><th>Formato</th><th>Entrega</th><th class="num">En curso</th><th class="num">Total</th><th></th></tr></thead><tbody>${S.clientes.map(c => { const cs = S.casos.filter(x => x.cliente === c.id); return `<tr class="fila"><td><a href="#/cliente/${c.id}"><b>${h(c.n)}</b></a><small>${h(c.rubro || 'Sin rubro')}${c.activo === false ? ', inactivo' : ''}</small></td><td>${h(c.contacto || '—')}<small>${h(c.mail || '')}</small></td><td>${c.inf}</td><td>${c.entrega}</td><td class="num">${cs.filter(ACTIVO).length}</td><td class="num">${cs.length}</td><td>${puede ? btn('cliente', 'Editar', c.id, 'chico') : ''}</td></tr>`; }).join('')}</tbody></table></section>` + V._reglas() +
      plegA('plazos', 'Plazos', `Psicóloga ${S.plazos.psi} h, revisión ${S.plazos.revision} h, cliente ${S.plazos.cliente} h${choque ? '. No coinciden' : ''}`) + solo + `<div class="mitad">${P.map(([k, t]) => `<label class="campo"><span>${t}</span><input type="number" min="1" max="999" data-plazo="${k}" value="${S.plazos[k]}"${edP}></label>`).join('')}</div>${choque ? `<div class="nota warn">La entrega interna y la revisión suman ${S.plazos.psi + S.plazos.revision} h, más que las ${S.plazos.cliente} h del cliente.</div>` : ''}` + plegZ +
      plegA('metas', 'Metas de los indicadores', `Plazo ${S.metas.sla}%, retrabajo ${S.metas.retr}%, puesto completo ${S.metas.dp}%, reclamos ${S.metas.recl}`) + solo + `<div class="mitad">${M.map(([k, t]) => `<label class="campo"><span>${t}</span><input type="number" min="0" max="100" data-meta="${k}" value="${S.metas[k]}"${edP}></label>`).join('')}</div>` + plegZ +
      plegA('feriados', 'Feriados', prox ? 'Próximo: ' + fFecha(prox + 'T12:00') : 'Sin próximos feriados cargados') + solo + `<ul class="pend">${[...S.feriados].sort().map(f => `<li>${fFecha(f + 'T12:00')} ${f.slice(0, 4)}${edP ? '' : btn('quitarFeriado', 'Quitar', f, 'chico')}</li>`).join('')}</ul>${edP ? '' : `<div class="acciones"><input type="date" id="nuevoFeriado" aria-label="Nuevo feriado">${btn('feriado', 'Agregar feriado')}</div>`}` + plegZ;
  },
  cliente(id) {
    const c = cli(id);
    if (!c) return cabecera('Cliente no encontrado', 'Ese cliente no existe.') + '<a class="boton" href="#/clientes">Volver a clientes</a>';
    const ver = es('coord', 'dir'), cs = S.casos.filter(x => x.cliente === id).reverse(), m = metricas(cs.filter(x => x.evaluacion && x.evaluacion < Date.now() && !['Cancelado', 'Ausente', 'Turno confirmado'].includes(x.estado)));
    return cabecera(h(c.n), h(c.rubro || 'Sin rubro') + (c.activo === false ? ' · Inactivo: no se le pueden cargar casos' : ''), es('coord', 'dir') ? `<div class="acciones" style="margin:0">${btn('cliente', 'Editar', c.id)}${btn('activarCliente', c.activo === false ? 'Reactivar' : 'Desactivar', c.id)}</div>` : '') +
      `<div class="cifras"><div class="cifra"><strong>${cs.filter(ACTIVO).length}</strong><span>casos en curso</span></div><div class="cifra"><strong>${m.ent}</strong><span>informes entregados</span></div><div class="cifra"><strong>${fPct(m.sla)}</strong><span>en plazo</span></div></div>
      <div class="dos">${ver ? `<section class="panel"><h2>Casos</h2>${cs.length ? `<div class="tabla"><table><thead><tr><th>Postulante</th><th>Puesto</th><th>Estado</th><th>Alerta</th></tr></thead><tbody>${cs.slice(0, 15).map(x => `<tr class="fila"><td><a href="#/caso/${x.id}"><b>${nom(x)}</b></a><small>${x.id}</small></td><td>${h(x.puesto)}</td><td>${x.estado}</td><td>${chip(semaforo(x))}</td></tr>`).join('')}</tbody></table></div>${cs.length > 15 ? `<p class="suave">Últimos 15 de ${cs.length}.</p>` : ''}` : '<p class="suave">Todavía no tiene casos.</p>'}</section>` : '<div class="nota">Tu rol no puede ver los casos de este cliente.</div>'}
      <div>${plegA('clicont', 'Contacto', '', true)}<dl><dt>Nombre</dt><dd>${h(c.contacto || '—')}</dd><dt>Mail para informes</dt><dd>${h(c.mail || '—')}</dd><dt>Observaciones</dt><dd>${h(c.obs || '—')}</dd></dl>${plegZ}
      ${plegA('clireg', 'Reglas', '', true)}<dl><dt>Formato</dt><dd>${c.inf}</dd><dt>Foto</dt><dd>${c.foto ? 'Obligatoria' : 'No lleva'}</dd><dt>Quién cita</dt><dd>${c.cita ? 'El cliente' : 'La psicóloga'}</dd><dt>Nivel esperado</dt><dd>${c.nivel ? 'Sí' : 'No'}</dd><dt>Devolución</dt><dd>${c.dev}</dd><dt>Entrega</dt><dd>${c.entrega}</dd></dl>${plegZ}
      ${plegA('clipsi', 'Profesionales habilitadas', '', true)}<p>${S.psis.filter(p => p.cli.includes(id)).map(p => h(p.n) + (p.activa ? '' : ' (inactiva)')).join('<br>') || 'Ninguna: no se van a poder asignar casos.'}</p>${plegZ}</div></div>`;
  },
});

// ---- Acciones (se suman a las de app.js) ----
const AC = {
  candidato(id) {
    const k = S.candidatos.find(x => x.id === id);
    abrir(`<h2>${k ? 'Editar candidato' : 'Cargar candidato'}</h2><div class="mitad">${campo('Nombre', `<input name="nombre" required maxlength="60" value="${h(k?.nombre)}">`)}${campo('Apellido', `<input name="apellido" required maxlength="60" value="${h(k?.apellido)}">`)}</div>${k ? '' : campo('DNI', '<input name="dni" required inputmode="numeric" pattern="[0-9.]{7,10}" title="Entre 7 y 8 números">')}<div class="mitad">${campo('Mail', `<input type="email" name="email" maxlength="120" value="${h(k?.email)}">`)}${campo('Teléfono', `<input name="tel" maxlength="30" value="${h(k?.tel)}">`)}${campo('Localidad', `<input name="localidad" maxlength="60" value="${h(k?.localidad)}">`)}${campo('Situación', `<select name="estado">${opciones(SITUACIONES.map(x => [x, x]), k?.estado)}</select>`)}</div>${campo('Etiquetas, separadas por coma', `<input name="etiquetas" maxlength="160" placeholder="Ventas, Liderazgo" value="${h(k?.etiquetas.join(', '))}">`)}<label class="check"><input type="checkbox" name="autoriza"${k?.autoriza ? ' checked' : ''}> Autoriza a conservar sus datos para otras búsquedas</label>${pie(k ? 'Guardar cambios' : 'Cargar candidato')}`, d => {
      const datos = { nombre: d.nombre.trim(), apellido: d.apellido.trim(), email: d.email.trim(), tel: d.tel.trim(), localidad: d.localidad.trim(), estado: d.estado, autoriza: !!d.autoriza, etiquetas: [...new Set(d.etiquetas.split(',').map(x => x.trim()).filter(Boolean))].slice(0, 8) };
      if (!datos.nombre || !datos.apellido) return toast('Completá nombre y apellido');
      if (k) {
        Object.assign(k, datos);
        for (const c of S.casos) if (c.dni === k.dni) { c.nombre = k.nombre; c.apellido = k.apellido; }
        return listo({ id: k.id }, 'Editó los datos del candidato', '', 'Datos guardados');
      }
      const dni = d.dni.replace(/\D/g, ''), ya = S.candidatos.find(x => x.dni === dni);
      if (ya) { location.hash = '#/candidato/' + ya.id; modal.close(); return toast('Ese DNI ya está cargado: te abrimos la ficha'); }
      const n = nuevoCandidato({ dni, ...datos }); location.hash = '#/candidato/' + n.id; listo({ id: n.id }, 'Cargó un candidato', '', 'Candidato cargado');
    });
  },
  contacto(id) {
    const k = S.candidatos.find(x => x.id === id);
    abrir(`<h2>Registrar entrevista o contacto</h2><div class="mitad">${campo('Tipo', `<select name="tipo">${opciones(['Entrevista', 'Llamado', 'Mensaje'].map(x => [x, x]))}</select>`)}${campo('Fecha', `<input type="date" name="f" required max="${iso(Date.now())}" value="${iso(Date.now())}">`)}${campo('Puesto', '<input name="puesto" required maxlength="80">')}${campo('Cliente o búsqueda', `<select name="cliente">${opciones([['Búsqueda propia', 'Búsqueda propia'], ...S.clientes.filter(c => c.activo !== false).map(c => [c.n, c.n])])}</select>`)}</div>${campo('Resultado', `<select name="res">${opciones(['Avanza', 'En espera', 'No avanza'].map(x => [x, x]))}</select>`)}${campo('Comentario', '<textarea name="txt" rows="3" maxlength="500"></textarea>')}<p class="suave">Anotá solo lo laboral. Nada sobre salud, familia, religión o política.</p>${pie('Guardar')}`, d => {
      if (new Date(d.f + 'T00:00') > Date.now()) return toast('La fecha no puede ser futura');
      k.contactos.push({ t: new Date(d.f + 'T12:00').getTime(), tipo: d.tipo, puesto: d.puesto.trim(), cliente: d.cliente, res: d.res, txt: d.txt.trim(), u: rol().u });
      listo({ id: k.id }, 'Registró un contacto', d.tipo, d.tipo + ' registrada en la historia'.replace('registrada', d.tipo === 'Entrevista' ? 'registrada' : 'registrado'));
    });
  },
  adjuntar(id, _, b) {
    const k = S.candidatos.find(x => x.id === id), c = S.casos.find(x => x.id === b.dataset.caso);
    abrir(`<h2>Adjuntar archivos</h2><div class="nota warn">Es un prototipo: usá archivos de prueba, sin datos reales. Quedan en la memoria de esta pestaña y se pierden al recargar.</div>${campo('Tipo', `<select name="tipo">${opciones(TIPOS_DOC.map(x => [x, x]))}</select>`)}${campo('Archivos', `<input type="file" name="arch" multiple required accept="${Object.keys(FORMATOS).map(x => '.' + x).join(',')}">`)}<p class="suave">PDF, Word (.docx), JPG o PNG, hasta ${MAX_MB} MB cada uno.</p>${pie('Adjuntar')}`, async (d, f) => {
      const l = [...f.arch.files];
      for (const x of l) { const e = await revisarArchivo(x); if (e) return toast(`${x.name}: ${e}`); }
      l.forEach(x => guardarArchivo(x, k, c, d.tipo));
      guardar(); modal.close(); pintar(); toast(l.length === 1 ? 'Archivo adjuntado' : l.length + ' archivos adjuntados');
    });
  },
  abrirDoc(id) {
    const d = S.docs.find(x => x.id === id); if (!d || d.baja || !puedeDoc(d)) return;
    const f = ARCHIVOS.get(id);
    if (!f) return toast(d.propio ? 'El archivo se perdió al recargar la página: es un prototipo' : 'Es un archivo de ejemplo, sin contenido');
    const ext = d.nombre.split('.').pop().toLowerCase(), url = URL.createObjectURL(new Blob([f], { type: FORMATOS[ext][0] })), a = document.createElement('a');
    a.href = url; if (ext === 'docx') a.download = d.nombre; else { a.target = '_blank'; a.rel = 'noopener'; }
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 6e4);
    anotar(d.caso || d.cand, 'Abrió un adjunto', d.tipo); guardar();
  },
  quitarDoc(id) {
    const d = S.docs.find(x => x.id === id); if (!d || !puedeDoc(d) || !puedeAdjuntar()) return;
    abrir(`<h2>Quitar archivo</h2><p style="margin-bottom:12px">${h(d.nombre)} deja de verse, pero queda registrado quién lo quitó y por qué.</p>${campo('Motivo', '<input name="m" required maxlength="140">')}${pie('Quitar archivo')}`, x => {
      d.baja = { t: Date.now(), u: rol().u, m: x.m };
      const c = S.casos.find(y => y.id === d.caso), queda = S.docs.some(y => y.caso === d.caso && y.tipo === d.tipo && !y.baja);
      if (c && ACTIVO(c) && !c.entregado && !queda) { if (d.tipo === 'CV') c.cv = false; if (d.tipo === 'Consentimiento firmado') c.consent = false; }
      listo({ id: d.caso || d.cand }, 'Quitó un archivo', d.tipo + '. ' + x.m, 'Archivo quitado');
    });
  },
  cliente(id) {
    const c = cli(id), k = c || { inf: 'Informe Psicolaboral', dev: 'No', entrega: 'Enlace seguro' }, sel = (n, l, v) => `<select name="${n}">${opciones(l.map(x => [x, x]), v)}</select>`, ck = (n, t) => `<label class="check"><input type="checkbox" name="${n}"${k[n] ? ' checked' : ''}> ${t}</label>`;
    abrir(`<h2>${c ? 'Editar cliente' : 'Crear cliente'}</h2><div class="mitad">${campo('Nombre', `<input name="n" required maxlength="60" value="${h(k.n)}">`)}${campo('Rubro', `<input name="rubro" maxlength="60" value="${h(k.rubro)}">`)}${campo('Persona de contacto', `<input name="contacto" maxlength="80" value="${h(k.contacto)}">`)}${campo('Mail para recibir informes', `<input type="email" name="mail" required maxlength="120" value="${h(k.mail)}">`)}${campo('Formato del informe', sel('inf', ['Informe Psicolaboral', 'Informe por Competencias'], k.inf))}${campo('Forma de entrega', sel('entrega', ['Enlace seguro', 'Plataforma del cliente'], k.entrega))}${campo('Devolución al postulante', sel('dev', ['No', 'A pedido', 'Solo internos', 'Siempre'], k.dev))}</div>
      ${ck('foto', 'El informe lleva foto')}${ck('cita', 'El cliente cita al postulante')}${ck('nivel', 'Pide nivel esperado de cada competencia')}
      <fieldset style="border:0;padding:0;margin:12px 0"><legend><b>Profesionales habilitadas</b></legend>${S.psis.map(p => `<label class="check"><input type="checkbox" name="psi_${p.id}"${c ? (p.cli.includes(c.id) ? ' checked' : '') : ''}> ${h(p.n)}${p.activa ? '' : ' (inactiva)'}</label>`).join('')}</fieldset>${campo('Observaciones', `<textarea name="obs" rows="2" maxlength="300">${h(k.obs)}</textarea>`)}${pie(c ? 'Guardar cambios' : 'Crear cliente')}`, d => {
      const n = d.n.trim(); if (!n) return toast('Completá el nombre');
      if (S.clientes.some(x => x !== c && plano(x.n) === plano(n))) return toast('Ya existe un cliente con ese nombre');
      const x = c || { id: 'c' + (S.clientes.length + 1), activo: true }; if (!c) S.clientes.push(x);
      const antes = c && { ...c };
      Object.assign(x, { n, rubro: d.rubro.trim(), contacto: d.contacto.trim(), mail: d.mail.trim(), inf: d.inf, entrega: d.entrega, dev: d.dev, foto: !!d.foto, cita: !!d.cita, nivel: !!d.nivel, obs: d.obs.trim() });
      for (const p of S.psis) p.cli = [...p.cli.filter(y => y !== x.id), ...(d['psi_' + p.id] ? [x.id] : [])];
      const E = { n: 'nombre', contacto: 'contacto', mail: 'mail', inf: 'formato', entrega: 'entrega', dev: 'devolución', foto: 'foto', cita: 'citación', nivel: 'nivel esperado' };
      if (!c) location.hash = '#/cliente/' + x.id;
      listo(null, c ? 'Editó el cliente ' + n : 'Creó el cliente ' + n, c ? Object.keys(E).filter(y => antes[y] !== x[y]).map(y => E[y]).join(', ') : '', c ? 'Cambios guardados' : 'Cliente creado');
    }, true);
  },
  profesional(id) {
    const p = psi(id), grupo = (t, l) => `<fieldset style="border:0;padding:0;margin:0 0 13px"><legend><b>${t}</b></legend>${l}</fieldset>`, ck = (n, t, si) => `<label class="check"><input type="checkbox" name="${n}"${si ? ' checked' : ''}> ${t}</label>`;
    const lista = S.clientes.filter(c => c.activo !== false || p?.cli.includes(c.id));
    abrir(`<h2>${p ? 'Editar profesional' : 'Cargar profesional'}</h2>${campo('Nombre y apellido', `<input name="n" required maxlength="80" placeholder="Lic. Nombre Apellido" value="${h(p?.n)}">`)}<div class="mitad">${campo('Matrícula', `<input name="mat" required maxlength="20" value="${h(p?.mat)}">`)}${campo('Mail laboral', `<input type="email" name="mail" required maxlength="120" value="${h(p?.mail)}">`)}</div>
      ${grupo('Clientes asignados', lista.map(c => ck('cli_' + c.id, h(c.n) + (c.activo === false ? ' (inactivo)' : ''), p?.cli.includes(c.id))).join(''))}${grupo('Especialidad', NIVELES.map((x, i) => ck('esp_' + i, x, p?.esp.includes(x))).join(''))}${grupo('Disponibilidad', ck('activa', 'Activa: se le pueden asignar casos', p ? p.activa : true))}${pie(p ? 'Guardar cambios' : 'Cargar profesional')}`, d => {
      const n = d.n.trim(), mat = d.mat.trim(), cl = lista.filter(c => d['cli_' + c.id]).map(c => c.id);
      if (!n || !mat) return toast('Completá el nombre y la matrícula');
      if (S.psis.some(x => x !== p && plano(x.mat) === plano(mat))) return toast('Ya hay una profesional con esa matrícula');
      if (!cl.length && d.activa) return toast('Asignale al menos un cliente');
      const x = p || { id: 'p' + (S.psis.length + 1) }; if (!p) S.psis.push(x);
      Object.assign(x, { n, mat, mail: d.mail.trim(), cli: cl, esp: NIVELES.filter((_, i) => d['esp_' + i]), activa: !!d.activa });
      listo(null, p ? 'Editó una profesional' : 'Cargó una profesional', n + '. Clientes: ' + (cl.map(y => cli(y).n).join(', ') || 'ninguno'), p ? 'Cambios guardados' : 'Profesional cargada');
    });
  },
  activarCliente(id) { const c = cli(id); c.activo = c.activo === false; listo(null, (c.activo ? 'Reactivó' : 'Desactivó') + ' el cliente ' + c.n, '', c.activo ? 'Cliente reactivado' : 'Cliente desactivado: los casos en curso siguen'); },
};

document.addEventListener('toggle', e => { if (e.target.dataset?.pleg) abiertos[e.target.dataset.pleg] = e.target.open; }, true);
document.addEventListener('input', e => { if (e.target.dataset.fc === 'q') { filtroC.q = e.target.value; $('#resCand').innerHTML = V._candidatos(); } });
document.addEventListener('change', e => { const k = e.target.dataset.fc; if (k && k !== 'q') { filtroC[k] = e.target.value; $('#resCand').innerHTML = V._candidatos(); } });
