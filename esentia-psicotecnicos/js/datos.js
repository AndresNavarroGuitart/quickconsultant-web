// Datos inventados: ninguna persona, empresa ni matrícula es real.
const ESTADOS = ['Recibido', 'En validación', 'Asignado', 'Turno confirmado', 'Evaluado', 'En revisión', 'Listo para enviar', 'Entregado', 'Devolución', 'Cerrado'];
const ROLES = {
  coord: { n: 'Coordinación', u: 'Paula Ríos', menu: ['tablero', 'casos', 'candidatos', 'agenda', 'indicadores', 'devolucion', 'cantidad', 'equipo', 'clientes', 'procedimiento'] },
  psi: { n: 'Psicóloga', u: 'Lic. Ana Torres', psi: 'p1', menu: ['tablero', 'cargar', 'casos', 'agenda', 'devolucion', 'procedimiento'] },
  dir: { n: 'Dirección y Administración', u: 'Marta Sosa', menu: ['tablero', 'casos', 'candidatos', 'agenda', 'indicadores', 'devolucion', 'cantidad', 'equipo', 'clientes', 'procedimiento', 'registro'] },
};
const SECCIONES = { tablero: 'Tablero', casos: 'Casos', candidatos: 'Candidatos', agenda: 'Agenda', indicadores: 'Indicadores', cargar: 'Cargar psicotécnico', devolucion: 'Feedback psicólogos', cantidad: 'Cantidad de casos', equipo: 'Profesionales', clientes: 'Clientes y reglas', procedimiento: 'Procedimiento', registro: 'Registro de actividad' };
const MOTIVOS = ['Descriptivo, no analítico', 'Gramática y redacción', 'Coherencia', 'Copia de otro informe', 'Conclusiones y recomendaciones', 'Lenguaje clínico', 'Técnicas', 'Competencias', 'Otro'];
const NIVELES = ['Operativo', 'Administrativo', 'Comercial', 'Mando medio'];
const TECNICAS = ['Entrevista semidirigida', 'Test gráfico A', 'Test gráfico B', 'Cuestionario de personalidad', 'Prueba de razonamiento', 'Prueba de atención'];

let S; // estado de la demo
const HIST = 180; // casos cerrados de ejemplo: unos 60 por mes durante tres meses

// ---- Horas y días hábiles ----
const iso = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const esHabil = t => { const d = new Date(t).getDay(); return d !== 0 && d !== 6 && !S.feriados.includes(iso(t)); };
const correrDia = (t, s) => { const d = new Date(t); d.setDate(d.getDate() + s); return d.getTime(); };
const moverHabil = (t, n) => { const s = n < 0 ? -1 : 1; for (let i = Math.abs(n); i > 0;) { t = correrDia(t, s); if (esHabil(t)) i--; } return t; };
// Suma horas de jornada (9 a 18 h), salteando fines de semana y feriados.
function sumarJornada(t, h) {
  let quedan = h * 36e5;
  for (;;) {
    const ini = new Date(t).setHours(9, 0, 0, 0), fin = new Date(t).setHours(18, 0, 0, 0);
    if (esHabil(t) && t < fin) {
      const desde = Math.max(t, ini);
      if (desde + quedan <= fin) return desde + quedan;
      quedan -= fin - desde;
    }
    t = correrDia(ini, 1);
  }
}
// 24 h hábiles = un día hábil, a la misma hora. El resto se reparte en la jornada.
const sumarHabiles = (t, h) => { const r = moverHabil(t, Math.floor(h / 24)); return h % 24 ? sumarJornada(r, (h % 24) / 24 * 9) : r; };

// Frases de ejemplo para armar informes distintos entre sí
const FRASES_MR = [
  ['Se comunica con claridad y ordena sus ideas antes de exponerlas.', 'Escucha con atención y responde de forma concreta y precisa.', 'Expresa sus opiniones con seguridad y respeta otros puntos de vista.', 'Mantiene un trato cordial y genera vínculos de confianza con facilidad.', 'Se muestra reservado al inicio y gana soltura a medida que avanza el intercambio.', 'Fundamenta sus posiciones con ejemplos concretos de su experiencia laboral.'],
  ['Organiza sus tareas por prioridad y cumple los plazos que asume.', 'Tiende a planificar antes de actuar, lo que le da previsibilidad a su trabajo.', 'Resuelve los imprevistos con calma y busca alternativas viables.', 'Trabaja con autonomía y consulta cuando la situación lo requiere.', 'Se desempeña mejor en entornos con reglas claras y objetivos definidos.', 'Sostiene el ritmo de trabajo bajo presión sin perder precisión en los detalles.'],
  ['Se integra con facilidad a equipos nuevos.', 'Asume un rol de referencia dentro del grupo cuando hace falta.', 'Colabora con sus pares y comparte la información que maneja.', 'Acepta las indicaciones de sus superiores y las incorpora con rapidez.', 'Muestra apertura para recibir devoluciones sobre su desempeño.', 'Puede sostener un desacuerdo sin afectar el vínculo de trabajo.'],
];
const FORT = ['comunicación y orden', 'compromiso y constancia', 'capacidad de análisis y prolijidad', 'orientación al cliente y empatía', 'iniciativa y resolución de problemas', 'responsabilidad y trabajo en equipo'];
const OPOR = ['delegar tareas', 'tolerar la ambigüedad', 'priorizar ante varias demandas', 'expresar desacuerdos a tiempo', 'pedir ayuda cuando la necesita', 'sostener el foco en tareas rutinarias'];
const RECOS = ['Se sugiere acompañar su incorporación con objetivos claros y revisiones periódicas.', 'Se sugiere un período de inducción con un referente del área.', 'Se sugiere asignarle tareas con autonomía creciente.', 'Se sugiere reforzar la delegación con seguimiento de su líder.', 'Se sugiere darle devoluciones frecuentes durante los primeros meses.', 'Se sugiere integrarlo a un equipo con roles bien definidos.'];
const nroCaso = c => (parseInt(c.id.slice(4), 10) - 1) % 216;
const modalidad = v => FRASES_MR.map((l, k) => l[Math.floor(v / 6 ** k) % 6]).join(' ');

// Errores que corrigen las reglas; con errores === true suma otros que necesitan a una persona
const ERR_FORMA = [' Observamos que su personalidad favorece el vínculo con subordinados.', ' Muestra flexibilidad cognitiva  en situaciones nuevas.', ' Es una persona que cumple sus compromisos. Consideramos que puede coordinar  subordinados.'];
function textoInforme(c, errores) {
  const p = S.psis.find(x => x.id === c.psi), v = nroCaso(c);
  return `HISTORIA LABORAL
${c.nombre} cuenta con experiencia en tareas vinculadas al puesto de ${c.puesto}. Participa de la entrevista con buena disposición.

ASPECTOS INTELECTUALES
Nivel intelectual: medio-alto. Tipo de inteligencia: práctica. Índice de realidad: conservado. Nivel de energía disponible: medio. Atención y concentración: normal.

MODALIDAD RELACIONAL
${modalidad(v)}${errores === true ? ' Refiere que le gusta trabajar en equipo y comenta que se lleva bien con sus compañeros.' + ERR_FORMA[0] + ' Muestra flexibilidad cognitiva.' : errores ? ERR_FORMA[v % 3] : ''}

MOTIVACIONES Y EXPECTATIVAS
"Busco un lugar donde pueda crecer y aprender."

FORTALEZAS Y ÁREAS DE OPORTUNIDAD
Fortalezas: ${FORT[(v + Math.floor(v / 36)) % 6]}. Área de oportunidad: ${OPOR[Math.floor(v / 6) % 6]}.

CONCLUSIONES
${errores === true ? 'Se lo considera Apto  para el puesto.' : (c.dictamen || 'Recomendable').toUpperCase() + '. El resultado surge de las competencias relevadas frente a las esperadas para el puesto. ' + RECOS[Math.floor(v / 36) % 6]}

TÉCNICAS ADMINISTRADAS
${c.tecnicas.join(', ')}

${p.n} · Matrícula ${p.mat}`;
}

function sembrar() {
  S = {
    v: 9, rol: 'coord', reglas: reglasBase(), controles: Object.fromEntries(Object.keys(CONTROLES).map(k => [k, true])), umbral: 80, feriados: ['2026-11-23', '2026-12-08', '2026-12-25', '2027-01-01'],
    plazos: { asignar: 4, contacto: 24, psi: 24, revision: 24, cliente: 48, validez: 24, enlace: 72 },
    metas: { sla: 95, retr: 10, dp: 80, recl: 2 },
    clientes: [
      { id: 'c1', n: 'Banco Modelo', rubro: 'Banca', contacto: 'Equipo de Selección', mail: 'seleccion@bancomodelo.test', obs: '', activo: true, inf: 'Informe por Competencias', foto: true, cita: true, nivel: true, dev: 'Solo internos', entrega: 'Enlace seguro' },
      { id: 'c2', n: 'Salud Ejemplo', rubro: 'Salud', contacto: 'Equipo de Selección', mail: 'seleccion@saludejemplo.test', obs: '', activo: true, inf: 'Informe Psicolaboral', foto: true, cita: false, nivel: false, dev: 'Siempre', entrega: 'Enlace seguro' },
      { id: 'c3', n: 'Alimentos Demo', rubro: 'Consumo masivo', contacto: 'Equipo de Selección', mail: 'seleccion@alimentosdemo.test', obs: '', activo: true, inf: 'Informe Psicolaboral', foto: false, cita: false, nivel: false, dev: 'No', entrega: 'Plataforma del cliente' },
      { id: 'c4', n: 'Industria Muestra', rubro: 'Industria', contacto: 'Equipo de Selección', mail: 'seleccion@industriamuestra.test', obs: '', activo: true, inf: 'Informe por Competencias', foto: false, cita: false, nivel: true, dev: 'A pedido', entrega: 'Enlace seguro' },
    ],
    psis: [
      { id: 'p1', n: 'Lic. Ana Torres', mat: '0001', mail: 'profesional1@ejemplo.test', esp: ['Administrativo', 'Comercial', 'Mando medio'], cli: ['c1', 'c2', 'c3', 'c4'], activa: true, devoluciones: [{ t: Date.now() - 12 * 864e5, u: 'Paula Ríos', tema: 'Descriptivo, no analítico', txt: 'Revisamos juntas los últimos informes. Las conclusiones mejoraron; falta pasar Modalidad relacional de relato a análisis: menos "refiere que" y más qué significa para el puesto.' }] },
      { id: 'p2', n: 'Lic. Clara Benítez', mat: '0002', mail: 'profesional2@ejemplo.test', esp: ['Administrativo', 'Comercial'], cli: ['c1', 'c2'], activa: true },
      { id: 'p3', n: 'Lic. Elena Funes', mat: '0003', mail: 'profesional3@ejemplo.test', esp: ['Operativo', 'Mando medio', 'Comercial'], cli: ['c2', 'c3', 'c4'], activa: true },
      { id: 'p4', n: 'Lic. Rocío Medina', mat: '0004', mail: 'profesional4@ejemplo.test', esp: ['Operativo', 'Administrativo'], cli: ['c1', 'c4'], activa: true },
      { id: 'p5', n: 'Lic. Silvia Roldán', mat: '0005', mail: 'profesional5@ejemplo.test', esp: ['Operativo'], cli: ['c3'], activa: false },
    ],
    casos: [], log: [],
  };
  const hoy = Date.now(), base = esHabil(hoy) ? hoy : moverHabil(hoy, -1);
  const a = (n, h, m = 0) => new Date(n ? moverHabil(base, n) : base).setHours(h, m, 0, 0);
  const T3 = TECNICAS.slice(0, 3), nombrePsi = id => S.psis.find(p => p.id === id).n;
  const caso = o => {
    const c = { id: 'PSI-' + String(S.casos.length + 1).padStart(4, '0'), tipo: 'Externo', origen: 'Pedido de cliente', cv: true, dp: 'cliente', antec: true, nivel: 'Administrativo', competencias: 'Comunicación, Organización, Trabajo en equipo', nivelOk: true, profundizar: '', busca: 'Experiencia en el puesto, buena comunicación y estabilidad laboral.', alertas: '', archivado: false, hr: false, consent: false, tecnicas: [], versiones: [], correcciones: [], reclamos: 0, reprog: 0, ...o };
    S.casos.push(c);
    return c;
  };
  const conInforme = (c, errores) => { c.versiones = [{ n: 1, autor: nombrePsi(c.psi), t: c.borrador, texto: textoInforme(c, errores) }]; return c; };

  // Historial, para los indicadores
  const nom = ['Lucía', 'Tomás', 'Irene', 'Bruno', 'Celina', 'Darío', 'Emilia', 'Fabián', 'Gisela', 'Hugo', 'Jimena', 'Leandro', 'Marina', 'Nicolás', 'Olivia', 'Pablo', 'Renata', 'Santiago', 'Tamara', 'Ulises', 'Victoria', 'Joaquín', 'Agustina', 'Martín'];
  const ape = ['Acosta', 'Bravo', 'Campos', 'Duarte', 'Escudero', 'Ferreyra', 'Godoy', 'Herrera', 'Ibarra', 'Juárez', 'Ledesma', 'Molina', 'Núñez', 'Ortiz', 'Peralta', 'Ramos', 'Silva', 'Castro', 'Vera', 'Moreno', 'Cabrera', 'Luna', 'Arias', 'Méndez'];
  const CORR = [['Descriptivo, no analítico', 'Relata lo que dijo el postulante en lugar de concluir sobre su modalidad.'], ['Gramática y redacción', 'Frases largas y errores de concordancia en Modalidad relacional.'], ['Coherencia', 'Las fortalezas no coinciden con lo que dice la conclusión.'], ['Copia de otro informe', 'Un párrafo coincide con el informe de otra persona.'], ['Lenguaje clínico', 'Usa términos clínicos que el cliente no entiende.'], ['Conclusiones y recomendaciones', 'La conclusión no incluye recomendaciones para la incorporación.']];
  const equipos = { c1: ['p1', 'p2', 'p4'], c2: ['p1', 'p2', 'p3'], c3: ['p1', 'p3'], c4: ['p3', 'p4', 'p1'] };
  for (let i = 0; i < HIST; i++) {
    const cliente = 'c' + (i % 4 + 1), ev = a(-66 + Math.floor(i * 63 / HIST), 9 + (i % 4) * 2), tarde = i % 9 === 4, eq = equipos[cliente];
    const c = caso({
      nombre: nom[i % 24], apellido: ape[(i * 5 + Math.floor(i / 24)) % 24], dni: i ? String(80100000 + i * 37131) : '90100000', puesto: ['Analista', 'Asistente', 'Supervisor', 'Técnico'][i % 4],
      nivel: ['Administrativo', 'Administrativo', 'Mando medio', 'Operativo'][i % 4], archivado: true, hr: true, cliente, psi: eq[Math.floor(i / 4) % eq.length], estado: 'Cerrado', recibido: moverHabil(ev, -4), asignado: moverHabil(ev, -3), evaluacion: ev, borrador: moverHabil(ev, 1) - 36e5,
      entregado: moverHabil(ev, tarde ? 3 : 2) - 36e5, dp: i % 5 === 3 ? 'similar' : 'cliente', tipo: i % 7 === 2 ? 'Interno' : 'Externo', origen: i % 10 === 7 ? 'Proceso de selección' : 'Pedido de cliente', consent: true, dictamen: ['Recomendable', 'Recomendable con observaciones', 'Recomendable', 'No recomendable'][i % 4], tecnicas: T3, reclamos: tarde ? 1 : 0,
    });
    if ((i * 7) % 11 < 2) { const [tipo, txt] = CORR[(Math.floor(i / 6) + i % 5) % 6]; c.correcciones.push({ tipo, txt, t: c.borrador + 36e5 }); }
    c.cerrado = Math.min(moverHabil(c.entregado, 1), hoy - 6e4);
    conInforme(c, i % 3 ? 'forma' : false);
    if (c.correcciones.length) c.versiones.push({ n: 2, autor: nombrePsi(c.psi), t: c.borrador + 108e5, texto: textoInforme(c) });
  }

  // Casos en curso: uno por cada situación del circuito
  caso({ busca: '', nombre: 'Mora', apellido: 'Quiroga', dni: '90811204', puesto: 'Analista de Datos', cliente: 'c4', estado: 'Recibido', recibido: hoy - 24e5, antec: false, competencias: '', nivelOk: false, nivel: 'Administrativo', dp: 'falta' });
  caso({ busca: '', nombre: 'Iván', apellido: 'Salinas', dni: '90722318', puesto: 'Cajero', cliente: 'c1', tipo: 'Interno', estado: 'En validación', recibido: a(-1, 11), antec: false, competencias: '', nivelOk: false, nivel: 'Comercial' });
  caso({ busca: 'Supervisor de guardia con experiencia liderando equipos de enfermería.', nombre: 'Lucía', apellido: 'Acosta', dni: '90100000', puesto: 'Supervisor', cliente: 'c2', estado: 'En validación', recibido: hoy - 36e5, antec: false, competencias: '', nivelOk: false, nivel: 'Mando medio', dp: 'falta' });
  caso({ nombre: 'Pilar', apellido: 'Navas', dni: '90633415', puesto: 'Asistente Contable', cliente: 'c3', estado: 'Asignado', psi: 'p1', recibido: a(-1, 9), asignado: hoy - 72e5 });
  caso({ nombre: 'Ramiro', apellido: 'Ojeda', dni: '90544512', puesto: 'Jefe de Planta', nivel: 'Mando medio', cliente: 'c4', estado: 'Asignado', psi: 'p3', recibido: a(-4, 9), asignado: a(-3, 12) });
  caso({ nombre: 'Sol', apellido: 'Paredes', dni: '90455609', puesto: 'Oficial de Negocios', cliente: 'c1', estado: 'Turno confirmado', psi: 'p2', recibido: a(-3, 9), asignado: a(-3, 12), evaluacion: a(1, 10), consent: true });
  caso({ nombre: 'Teo', apellido: 'Rivas', dni: '90366706', puesto: 'Auditor Médico', cliente: 'c2', estado: 'Turno confirmado', psi: 'p1', recibido: a(-3, 9), asignado: a(-2, 12), evaluacion: a(2, 15) });
  caso({ nombre: 'Uma', apellido: 'Sarmiento', dni: '90277803', puesto: 'Analista de Compras', cliente: 'c3', estado: 'Evaluado', psi: 'p1', recibido: a(-5, 9), asignado: a(-4, 12), evaluacion: a(0, 8), consent: true });
  caso({ nombre: 'Valentín', apellido: 'Toledano', dni: '90188900', puesto: 'Comercial', cliente: 'c3', estado: 'Evaluado', psi: 'p3', recibido: a(-6, 9), asignado: a(-5, 12), evaluacion: a(-2, 19), consent: true });
  caso({ nombre: 'Wanda', apellido: 'Urquía', dni: '90199017', puesto: 'Tesorero', cliente: 'c1', tipo: 'Interno', quiereDev: true, estado: 'Evaluado', psi: 'p4', recibido: a(-8, 9), asignado: a(-7, 12), evaluacion: a(-4, 10), consent: true, reclamos: 1 });
  conInforme(caso({ nombre: 'Ximena', apellido: 'Vallejos', dni: '90210114', puesto: 'Coordinador de Turnos', cliente: 'c2', estado: 'En revisión', psi: 'p1', recibido: a(-5, 9), asignado: a(-4, 12), evaluacion: a(-1, 18), borrador: a(0, 8), consent: true, tecnicas: T3 }), true);
  conInforme(caso({ nombre: 'Yago', apellido: 'Zárate', dni: '90321211', puesto: 'Técnico de Mantenimiento', cliente: 'c4', estado: 'A corregir', psi: 'p1', recibido: a(-5, 9), asignado: a(-4, 12), evaluacion: a(-1, 18), borrador: a(0, 8), consent: true, tecnicas: TECNICAS.slice(0, 4), correcciones: [{ tipo: 'Coherencia', txt: 'La conclusión no explica el área de oportunidad señalada.', t: a(0, 8, 30) }] }), 'forma');
  conInforme(caso({ nombre: 'Zoe', apellido: 'Aguirre', dni: '90432308', puesto: 'Recepcionista', cliente: 'c2', origen: 'Proceso de selección', estado: 'Listo para enviar', psi: 'p2', recibido: a(-5, 9), asignado: a(-4, 12), evaluacion: a(-1, 18), borrador: a(0, 8), consent: true, dictamen: 'Recomendable', tecnicas: T3 }), 'forma');
  conInforme(caso({ nombre: 'Abril', apellido: 'Bustos', dni: '90543405', puesto: 'Ejecutivo de Cuentas', cliente: 'c2', origen: 'Proceso de selección', estado: 'Entregado', psi: 'p3', recibido: a(-9, 9), asignado: a(-8, 12), evaluacion: a(-5, 10), borrador: a(-4, 9), entregado: a(-3, 9), consent: true, dictamen: 'Recomendable con observaciones', tecnicas: T3 }), 'forma');
  caso({ nombre: 'Benicio', apellido: 'Cáceres', dni: '90654502', puesto: 'Operario', cliente: 'c4', estado: 'Ausente', psi: 'p4', recibido: a(-5, 9), asignado: a(-4, 12), evaluacion: a(-1, 11) });
  conInforme(caso({ nombre: 'Julián', apellido: 'Ponce', dni: '90765120', puesto: 'Analista de Logística', cliente: 'c3', estado: 'En revisión', psi: 'p2', recibido: a(-5, 9), asignado: a(-4, 12), evaluacion: a(-1, 17), borrador: a(0, 8), consent: true, tecnicas: T3 }), 'forma');

  const xim = S.casos.find(c => c.apellido === 'Vallejos'); xim.versiones[0].texto = xim.versiones[0].texto.replace(modalidad(nroCaso(xim)), modalidad(6));
  S.casos.filter(c => !c.busca).forEach(c => c.busca = '');
  Object.assign(S.casos.find(c => c.apellido === 'Rivas'), { busca: 'Auditor con experiencia en prestadores de salud, criterio propio y trato firme con terceros.', alertas: 'El cliente pide profundizar en manejo de conflictos.' });
  sembrarCandidatos(a);

  for (const c of S.casos) for (const v of c.versiones) v.cambios = curar(v.texto);

  const ej = S.casos.find(c => c.estado === 'A corregir');
  psi(ej.psi).devoluciones.push({ caso: ej.id, t: a(0, 8, 40), u: 'Paula Ríos', tema: 'Coherencia', txt: 'El área de oportunidad está bien identificada. Falta que la conclusión explique cómo impacta en el puesto.' });

  // Registro inicial, a partir de las fechas de cada caso
  for (const c of S.casos) {
    const pn = c.psi && nombrePsi(c.psi), H = 36e5, evaluado = c.evaluacion && !['Turno confirmado', 'Ausente'].includes(c.estado);
    const add = (t, u, r, ac, det = '') => t && S.log.push({ t: Math.min(t, hoy - 6e4), u, r, caso: c.id, ac, det });
    const co = (t, ac, det) => add(t, 'Paula Ríos', 'Coordinación', ac, det), ps = (t, ac, det) => add(t, pn, 'Psicóloga', ac, det);
    co(c.recibido, 'Cargó el caso');
    if (c.estado !== 'Recibido') co(c.recibido + H / 3, 'Confirmó la recepción al cliente');
    if (c.asignado) { co(c.asignado - H, 'Verificó antecedentes por DNI', previosDe(c).length ? 'Con evaluación previa' : 'Sin evaluaciones previas'); co(c.asignado - H / 2, 'Definió las competencias a evaluar', c.competencias); co(c.asignado, 'Asignó profesional', pn); }
    if (c.evaluacion) ps(c.asignado + 2 * H, 'Registró el turno', new Date(c.evaluacion).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }));
    if (c.consent) ps(evaluado ? c.evaluacion : c.asignado + 3 * H, 'Actualizó el consentimiento', 'Sí');
    if (evaluado) ps(c.evaluacion + 2 * H, 'Marcó la evaluación como realizada');
    if (c.estado === 'Ausente') ps(c.evaluacion + H / 2, 'Registró una ausencia');
    for (const v of c.versiones) { ps(v.t, v.n > 1 ? 'Entregó el informe corregido' : 'Entregó el informe', 'Entrega ' + v.n); add(v.t + 6e4, 'Plataforma', 'Automático', 'Aplicó las reglas de curaduría', v.cambios.length + (v.cambios.length === 1 ? ' corrección' : ' correcciones')); }
    for (const k of c.correcciones) co(k.t, 'Pidió una corrección de fondo', k.tipo);
    if (c.dictamen) co(c.entregado ? c.entregado - H : hoy - H / 2, 'Aprobó el informe', 'Resultado: ' + c.dictamen);
    co(c.entregado, 'Envió el informe al cliente', cli(c.cliente).entrega);
    if (c.cerrado) { co(c.entregado + H / 4, 'Actualizó el guardado del informe', 'Sí'); co(c.cerrado, requiereDev(c) ? 'Registró la devolución y cerró el caso' : 'Cerró el caso'); }
  }
  S.log.sort((x, y) => x.t - y.t);
}
