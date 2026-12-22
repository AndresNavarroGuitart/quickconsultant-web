// Reglas del proceso: vencimientos, permisos por rol y control automático del informe.
const cli = id => S.clientes.find(c => c.id === id), psi = id => S.psis.find(p => p.id === id);
const ACTIVO = c => !['Cerrado', 'Cancelado'].includes(c.estado);
const vPsi = c => c.evaluacion && sumarHabiles(c.evaluacion, S.plazos.psi);
const vCli = c => c.evaluacion && sumarHabiles(c.evaluacion, S.plazos.cliente);
const vRev = c => c.borrador && sumarHabiles(c.revDesde || c.borrador, S.plazos.revision);
const ESPERA_INFORME = ['Evaluado', 'A corregir', 'En revisión', 'Listo para enviar'];

// Verde: en plazo. Amarillo: venció un plazo interno. Rojo: venció el plazo del cliente.
function semaforo(c) {
  const h = Date.now(), r = (n, txt, lim) => ({ n, txt, lim });
  switch (c.estado) {
    case 'Recibido': case 'En validación': { const l = sumarJornada(c.recibido, S.plazos.asignar); return h > l ? r('warn', 'Asignación demorada', l) : r('ok', 'En plazo', l); }
    case 'Asignado': { const l = sumarHabiles(c.asignado, S.plazos.contacto); return h > l ? r('warn', 'Sin turno a tiempo', l) : r('ok', 'En plazo', l); }
    case 'Turno confirmado': return h > c.evaluacion + 108e5 ? r('warn', 'Falta registrar la evaluación', c.evaluacion) : r('ok', 'Turno confirmado', c.evaluacion);
    case 'Ausente': return r('warn', 'Definir nueva fecha');
    case 'Evaluado': case 'A corregir': return h > vCli(c) ? r('bad', 'Vencido para el cliente', vCli(c)) : h > vPsi(c) ? r('warn', 'Reclamar informe', vPsi(c)) : r('ok', 'En plazo', vPsi(c));
    case 'En revisión': case 'Listo para enviar': return h > vCli(c) ? r('bad', 'Vencido para el cliente', vCli(c)) : h > vRev(c) ? r('warn', 'Revisión demorada', vRev(c)) : vCli(c) - h < 216e5 ? r('warn', 'Vence en horas', vCli(c)) : r('ok', 'En plazo', vCli(c));
    case 'Cancelado': return r('', 'Cancelado');
    default: return c.entregado <= vCli(c) ? r('ok', 'Entregado en plazo') : r('', 'Entregado fuera de plazo');
  }
}
// Lo que pide el paso 1.3 del SOP antes de asignar
const faltantes = c => [!(c.busca || '').trim() && 'qué busca el cliente', !c.cv && 'CV', c.dp === 'falta' && 'descripción del puesto', !c.competencias.trim() && 'competencias a evaluar', cli(c.cliente).nivel && !c.nivelOk && 'nivel esperado', !c.antec && 'búsqueda de antecedentes'].filter(Boolean);
// Guardado del informe (5.2) y carga en Hiring Room para procesos propios (5.3)
const registroCompleto = c => c.archivado && (c.origen !== 'Proceso de selección' || c.hr);
const requiereDev = c => { const d = cli(c.cliente).dev; return d === 'Siempre' || (d === 'Solo internos' && c.tipo === 'Interno' && !!c.quiereDev) || (d === 'A pedido' && !!c.quiereDev); };

const rol = () => ROLES[S.rol];
const es = (...r) => r.includes(S.rol);
const visible = c => !es('psi') || c.psi === rol().psi;
const visibles = () => S.casos.filter(visible);
const puedeInforme = c => c.versiones.length > 0 && visible(c);

const plano = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// Antecedentes: mismo DNI, o mismo nombre completo con otro DNI (posible error de carga u homónimo).
function antecedentes(dni, ape, nom, salvo) {
  const d = dni.replace(/\D/g, '');
  return S.casos.filter(c => c.id !== salvo && c.estado !== 'Cancelado')
    .map(c => d && c.dni === d ? { c, m: 'Mismo DNI' } : ape && nom && plano(c.apellido) === plano(ape) && plano(c.nombre) === plano(nom) ? { c, m: 'Mismo nombre, otro DNI' } : null).filter(Boolean);
}
const previosDe = c => S.casos.filter(x => x.id !== c.id && x.dni === c.dni && x.entregado && x.entregado < (c.evaluacion || Date.now()));
const vigente = c => c.evaluacion > new Date().setMonth(new Date().getMonth() - S.plazos.validez);

function sugerirPsi(c) {
  const prev = previosDe(c).map(x => x.psi);
  return S.psis.filter(p => p.activa).map(p => {
    const carga = S.casos.filter(x => x.psi === p.id && ['Asignado', 'Turno confirmado', 'Evaluado', 'A corregir', 'Ausente'].includes(x.estado)).length;
    const hab = p.cli.includes(c.cliente), cont = prev.includes(p.id), esp = p.esp.includes(c.nivel);
    return { p, carga, hab, cont, esp, pts: (hab ? 100 : 0) + (esp ? 25 : 0) + (cont ? 15 : 0) - carga * 10 };
  }).sort((a, b) => b.pts - a.pts);
}

const FRASES = [
  ['apt[oa]s?', 'No se puede usar "Apto". Usá uno de los tres resultados definidos.'],
  ['(?:se evidencia|tiene) un perfil', 'Describí la conducta observada, sin hablar de "perfil".'],
  ['su personalidad', 'Reemplazá por la competencia o conducta concreta.'],
  ['es una persona que', 'Empezá directamente por la conducta.'],
  ['(?:su )?modalidad de (?:procesamiento|pensamiento)', 'Usá lenguaje organizacional.'],
  ['flexibilidad cognitiva', 'Sugerencia: "capacidad para adaptar su enfoque ante los cambios".'],
  ['acorde a(?:l| su) (?:nivel de instrucción|edad)', 'Expresión a eliminar.'],
  ['(?:padre|madre) se encuentra fallecid[oa]', 'Dato personal que no corresponde al informe.'],
  ['estilo informal|vestimenta', 'No se describe la vestimenta.'],
  ['subordinad[oa]s?', 'Usá "colaboradores" o "equipo a cargo".'],
  ['observamos|consideramos|evaluamos|concluimos', 'El informe se escribe en singular o impersonal.'],
].map(([x, m]) => ({ re: new RegExp('(?<!\\p{L})(?:' + x + ')(?!\\p{L})', 'giu'), m }));
const APARTADOS = ['HISTORIA LABORAL', 'ASPECTOS INTELECTUALES', 'MODALIDAD RELACIONAL', 'MOTIVACIONES Y EXPECTATIVAS', 'FORTALEZAS Y ÁREAS DE OPORTUNIDAD', 'CONCLUSIONES', 'TÉCNICAS ADMINISTRADAS'];

// Controles de la auditoría (4.1 y 4.2) que necesitan criterio humano
const auditoria = c => ['Carátula, diseño y formato del cliente correctos', ...(cli(c.cliente).foto ? ['Foto nítida, alineada y sin bordes'] : []), 'Técnicas y competencias acordes al puesto', 'Competencias, modalidad relacional, fortalezas y áreas de oportunidad coherentes entre sí', 'La conclusión justifica el resultado', 'Analiza a la persona, no relata la entrevista'];

// Texto de un apartado del informe
function apartado(t, a) {
  const i = t.indexOf(a + '\n'); if (i < 0) return '';
  const r = t.slice(i + a.length + 1), fin = Math.min(r.length, ...APARTADOS.map(x => r.indexOf(x + '\n')).filter(x => x >= 0));
  return r.slice(0, fin).trim();
}
// Copias: compara de a 5 palabras seguidas, sin nombres propios del caso
const plano5 = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zñ ]+/g, ' ');
function tejas(txt, c) {
  const fuera = new Set(plano5(c.nombre + ' ' + c.apellido).split(' ')), w = plano5(txt).split(' ').filter(x => x && !fuera.has(x)), s = new Set();
  for (let i = 0; i + 5 <= w.length; i++) s.add(w.slice(i, i + 5).join(' '));
  return s;
}
const cacheTejas = new Map();
const tejasDe = (x, sec) => { const k = x.id + ':' + x.versiones.length + ':' + sec; if (!cacheTejas.has(k)) cacheTejas.set(k, tejas(apartado(x.versiones.at(-1).texto, sec), x)); return cacheTejas.get(k); };
const A_COMPARAR = ['MODALIDAD RELACIONAL', 'FORTALEZAS Y ÁREAS DE OPORTUNIDAD'];
function copias(c, t) {
  const o = [];
  for (const sec of A_COMPARAR) {
    const a = tejas(apartado(t, sec), c); if (a.size < 12) continue;
    let mejor = null;
    for (const x of S.casos) {
      if (x.id === c.id || !x.versiones.length) continue;
      const b = tejasDe(x, sec); if (b.size < 12) continue;
      let n = 0; for (const z of b) if (a.has(z)) n++;
      const r = n / Math.min(a.size, b.size);
      if (r >= .8 && (!mejor || r > mejor.r)) mejor = { x, r };
    }
    if (mejor) o.push({ sec, ...mejor });
  }
  return o;
}
const RELATO = /(?<!\p{L})(?:refiere|comenta|manifiesta|relata|menciona|expresa|señala|dice)\s+que(?!\p{L})/giu;

function dictamenDe(t) {
  const s = (t.split('CONCLUSIONES')[1] || '').split('TÉCNICAS ADMINISTRADAS')[0];
  return /NO RECOMENDABLE/.test(s) ? 'No recomendable' : /RECOMENDABLE CON OBSERVACIONES/.test(s) ? 'Recomendable con observaciones' : /RECOMENDABLE/.test(s) ? 'Recomendable' : null;
}
function controlar(c, t) {
  const o = [], p = psi(c.psi), error = (m, q) => o.push({ n: 'bad', m, q }), aviso = m => o.push({ n: 'warn', m });
  for (const f of FRASES) for (const m of t.matchAll(f.re)) error(f.m, m[0]);
  for (const a of APARTADOS) if (!t.includes(a)) error('Falta el apartado ' + a + '.');
  if (!dictamenDe(t)) error('Las conclusiones no indican uno de los tres resultados definidos.');
  if (!t.includes(p.n) || !t.includes(p.mat)) error('Falta el nombre o la matrícula de la profesional al pie.');
  if (/["“][^"”]{8,}["”]/.test(t.replace(/MOTIVACIONES Y EXPECTATIVAS[\s\S]*?(?=FORTALEZAS|$)/, ''))) error('Hay citas textuales fuera de Motivaciones y expectativas.');
  for (const k of copias(c, t)) error(`El apartado ${k.sec.charAt(0) + k.sec.slice(1).toLowerCase()} coincide en un ${Math.round(k.r * 100)}% con el informe del caso ${k.x.id} (${new Date(k.x.evaluacion).toLocaleDateString('es-AR')}). Tiene que describir a esta persona.`);
  for (const sec of ['ASPECTOS INTELECTUALES', 'MODALIDAD RELACIONAL', 'FORTALEZAS Y ÁREAS DE OPORTUNIDAD', 'CONCLUSIONES']) for (const m of apartado(t, sec).matchAll(RELATO)) o.push({ n: 'warn', q: m[0], m: 'Relata la entrevista en lugar de analizar. Pasalo a una conclusión sobre la persona y el puesto.' });
  const conc = apartado(t, 'CONCLUSIONES');
  if (conc && !/se sugiere|se recomienda|recomendaci/i.test(conc)) aviso('Las conclusiones no incluyen recomendaciones (por ejemplo, "Se sugiere...").');
  if (/\S {2,}\S/.test(t)) aviso('Hay dobles espacios.');
  if (/•/.test(t)) aviso('Las viñetas deben ser ❑.');
  const rep = previosDe(c).flatMap(x => x.tecnicas).filter(x => c.tecnicas.includes(x) && x !== TECNICAS[0]);
  if (rep.length) aviso('Técnicas ya usadas en una evaluación previa: ' + [...new Set(rep)].join(', ') + '.');
  return o;
}
const nombreArchivo = c => `${cli(c.cliente).inf}_${c.apellido.toUpperCase()}, ${c.nombre}_${cli(c.cliente).n.toUpperCase()}_${new Date(c.evaluacion || Date.now()).getFullYear()}.pdf`;

// ---- Indicadores: mismas definiciones que la solapa Tablero_KPIs ----
// Única diferencia: un informe vencido y sin enviar cuenta como incumplido. slaPlanilla conserva el cálculo original.
const vencidoSinEnviar = c => ESPERA_INFORME.includes(c.estado) && Date.now() > vCli(c);
const cumplio = c => c.entregado ? (c.entregado <= vCli(c) ? 'SI' : 'NO') : vencidoSinEnviar(c) ? 'NO' : 'Pendiente';
function metricas(cs) {
  const pct = (a, b) => b ? a / b : null;
  const ent = cs.filter(c => c.entregado), venc = cs.filter(vencidoSinEnviar), bien = ent.filter(c => cumplio(c) === 'SI').length;
  return {
    total: cs.length, ent: ent.length, pend: cs.length - ent.length, venc: venc.length, sla: pct(bien, ent.length + venc.length), slaPlanilla: pct(bien, ent.length),
    retr: pct(cs.filter(c => c.correcciones.length).length, cs.length), dp: pct(cs.filter(c => c.dp === 'cliente').length, cs.length),
    recl: cs.reduce((s, c) => s + c.reclamos, 0), reprog: cs.reduce((s, c) => s + c.reprog, 0),
  };
}
// ok: null cuando no hay datos para medir. desvio: positivo es a favor.
function kpis(m) {
  const M = S.metas, k = (n, meta, v, desvio, ok, foco, uni) => ({ n, meta, v, desvio: v === null ? null : desvio, ok: v === null ? null : ok, foco, uni });
  return [
    k('Cumplimiento del plazo', '≥ ' + M.sla + '%', m.sla, m.sla * 100 - M.sla, m.sla * 100 >= M.sla, 'Alertar a la psicóloga al vencer la entrega interna', '%'),
    k('Retrabajo de calidad', '≤ ' + M.retr + '%', m.retr, M.retr - m.retr * 100, m.retr * 100 <= M.retr, 'Reforzar criterios de formato, lenguaje y coherencia', '%'),
    k('Pedidos con puesto completo', '≥ ' + M.dp + '%', m.dp, m.dp * 100 - M.dp, m.dp * 100 >= M.dp, 'Pedir la descripción del puesto antes de asignar', '%'),
    k('Reclamos a profesionales', '≤ ' + M.recl, m.total ? m.recl : null, M.recl - m.recl, m.recl <= M.recl, 'Hacer seguimiento preventivo', ''),
  ];
}
// Estado general por profesional, con los cortes de la planilla
function estadoPsi(m) {
  if (!m.total) return { n: '', txt: 'Sin casos' };
  if (m.sla === null) return { n: '', txt: 'Sin entregas aún' };
  return m.sla * 100 >= S.metas.sla && m.retr * 100 <= S.metas.retr ? { n: 'ok', txt: 'Destacado' } : m.sla >= .85 ? { n: '', txt: 'Aceptable' } : { n: 'warn', txt: 'En observación' };
}

// ---- Procedimiento (SOP) y cómo queda en la plataforma ----
const SOP = [
  ['1. Recepción y asignación', [
    ['1.1', 'Confirmar la recepción al cliente', 'Coordinación', '4 h hábiles', 'Acción en el caso, con fecha y usuario', 'ok'],
    ['1.2', 'Revisar si el postulante ya fue evaluado', 'Coordinación', 'Antes de asignar', 'Búsqueda por DNI obligatoria, más aviso por nombre igual', 'ok'],
    ['1.3', 'Validar CV, puesto, competencias y nivel esperado', 'Coordinación', '4 h hábiles', 'No deja asignar si falta algo', 'ok'],
    ['1.4', 'Designar profesional', 'Coordinación', '4 h hábiles', 'Sugiere por habilitación, especialidad, carga y continuidad', 'ok'],
    ['1.5', 'Enviar el legajo a la psicóloga', 'Coordinación', '4 h hábiles', 'El legajo queda en el caso, sin mandar adjuntos', 'sim']]],
  ['2. Convocatoria y agenda', [
    ['2.1', 'Coordinar el turno', 'Psicóloga, o el cliente si cita él', '24 h hábiles', 'Regla por cliente y alerta si no hay turno', 'ok'],
    ['2.2', 'Confirmar y enviar requisitos técnicos', 'Psicóloga', 'Al confirmar el turno', 'Mensaje modelo listo para copiar', 'sim'],
    ['2.3', 'Registrar en agenda y avisar al cliente', 'Coordinación', 'El mismo día', 'La agenda y los vencimientos se cargan solos', 'sim'],
    ['2.4', 'Controlar vencimientos', 'Coordinación', 'Todos los días', 'Alerta automática para la psicóloga, la revisión y el cliente', 'ok']]],
  ['3. Evaluación', [
    ['3.1', 'Entrevistar y administrar técnicas', 'Psicóloga', 'Entrega interna', 'Avisa si una técnica ya se usó antes', 'ok'],
    ['3.2', 'Consultar interés en la devolución', 'Psicóloga', 'Al finalizar', 'Campo en el caso, para postulantes internos', 'ok'],
    ['3.3', 'Enviar agradecimiento', 'Psicóloga', 'Al finalizar', 'Casilla opcional', 'def']]],
  ['4. Auditoría de calidad', [
    ['4.1', 'Auditar forma y diseño', 'Coordinación', '12 h hábiles', 'Nombre de archivo automático y lista de control', 'ok'],
    ['4.2', 'Auditar lenguaje y coherencia', 'Coordinación', '12 h hábiles', 'Control automático de frases, copias de otros informes, relato y recomendaciones. Lo de fondo vuelve a la psicóloga', 'ok']]],
  ['5. Entrega y registro', [
    ['5.1', 'Enviar el informe al cliente', 'Coordinación', '24 h desde el informe', 'Enlace con vencimiento, o plataforma del cliente', 'sim'],
    ['5.2', 'Registrar la entrega y guardar el informe', 'Coordinación', 'En el mismo acto', 'La fecha se registra sola', 'ok'],
    ['5.3', 'Cargar en Hiring Room (procesos propios)', 'Coordinación', 'En el mismo acto', 'No deja cerrar el caso si falta', 'ok']]],
  ['6. Devolución y cierre', [
    ['6.1', 'Coordinar y registrar la devolución', 'Coordinación y psicóloga', 'Según el cliente', 'Pide el OK del cliente y queda en la agenda', 'ok']]],
];
