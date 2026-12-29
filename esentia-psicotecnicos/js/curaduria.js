// Curaduría del informe (original, corregido y reglas), ficha paso a paso, carga del psicotécnico y cantidad de casos.

// ---- Motor de reglas ----
// Una regla corrige sola (reemplazar o quitar) o avisa para que lo resuelva una persona. Las frases son texto común, no expresiones regulares.
const ACCIONES_REGLA = { reemplazar: 'Reemplazar', quitar: 'Quitar', avisar: 'Avisar' };
const reglasBase = () => [
  ['observamos', 'reemplazar', 'se observa', 'El informe se escribe en singular o impersonal.'],
  ['consideramos', 'reemplazar', 'se considera', 'El informe se escribe en singular o impersonal.'],
  ['concluimos', 'reemplazar', 'se concluye', 'El informe se escribe en singular o impersonal.'],
  ['su personalidad', 'reemplazar', 'su modo de trabajo', 'Se describe la conducta laboral, no la personalidad.'],
  ['subordinados, subordinadas', 'reemplazar', 'colaboradores', 'Se usa "colaboradores".'],
  ['flexibilidad cognitiva', 'reemplazar', 'capacidad para adaptar su enfoque ante los cambios', 'Lenguaje clínico que el cliente no maneja.'],
  ['modalidad de pensamiento, modalidad de procesamiento', 'reemplazar', 'forma de abordar las tareas', 'Se usa lenguaje organizacional.'],
  ['es una persona que', 'quitar', '', 'Se empieza directamente por la conducta.'],
  ['acorde a su edad, acorde a la edad, acorde al nivel de instrucción, acorde a su nivel de instrucción', 'quitar', '', 'Expresión a eliminar.'],
  ['apto, apta, aptos, aptas', 'avisar', '', 'No se usa "Apto". Hay que indicar uno de los tres resultados definidos.', true],
  ['refiere que, comenta que, manifiesta que, relata que, menciona que, expresa que, señala que, dice que', 'avisar', '', 'Relata la entrevista en lugar de analizar. Pasalo a una conclusión sobre la persona y el puesto.', false, 'analisis'],
  ['vestimenta, estilo informal', 'avisar', '', 'No se describe la vestimenta.', true],
  ['padre se encuentra fallecido, madre se encuentra fallecida', 'avisar', '', 'Dato personal que no corresponde al informe.', true],
].map(([busca, accion, pone, motivo, bloquea = false, ambito = 'todo'], i) => ({ id: 'R' + (i + 1), busca, accion, pone, motivo, bloquea, ambito, activa: true }));
const CONTROLES = { espacios: 'Corregir los dobles espacios', vinetas: 'Cambiar las viñetas • por ❑', apartados: 'Que estén todos los apartados', resultado: 'Que las conclusiones indiquen uno de los tres resultados', pie: 'Que figure el nombre y la matrícula al pie', citas: 'Que no haya citas textuales fuera de Motivaciones y expectativas', copias: 'Que no haya apartados copiados de otro informe', recom: 'Que las conclusiones incluyan recomendaciones' };

const frasesDe = r => r.busca.split(',').map(x => x.trim()).filter(Boolean);
const reDe = r => new RegExp('(?<![\\p{L}\\p{N}])(?:' + frasesDe(r).sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')).join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
const mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
const enMayus = s => /^\p{Lu}/u.test(s);
const ANALISIS = ['ASPECTOS INTELECTUALES', 'MODALIDAD RELACIONAL', 'FORTALEZAS Y ÁREAS DE OPORTUNIDAD', 'CONCLUSIONES'];
function enAnalisis(t, i) {
  let sec = '', p = -1;
  for (const a of APARTADOS) { const x = t.lastIndexOf(a + '\n', i); if (x > p) { p = x; sec = a; } }
  return ANALISIS.includes(sec);
}
const aplica = (r, t, i) => r.ambito !== 'analisis' || enAnalisis(t, i);

// Cambios que hacen solas las reglas sobre el texto original. i es la posición en el original.
function curar(t) {
  const o = [];
  for (const r of S.reglas) {
    if (!r.activa || r.accion === 'avisar') continue;
    for (const m of t.matchAll(reDe(r))) {
      if (!aplica(r, t, m.index)) continue;
      let i = m.index, de = m[0], a = r.accion === 'quitar' ? '' : r.pone;
      if (r.accion === 'quitar') {
        const resto = t.slice(i + de.length), inicio = /(^|[.!?:\n❑•])\s*$/.test(t.slice(0, i)), sig = resto.match(inicio ? /^,?[ ]+(\S)?/ : /^[ ]+(\S)?/);
        if (!inicio && /^[.,;:)]/.test(resto) && t[i - 1] === ' ') { i--; de = ' ' + de; }
        else if (sig) { de += sig[0]; a = sig[1] ? (enMayus(m[0]) ? sig[1].toUpperCase() : sig[1]) : ''; }
      } else if (enMayus(de)) a = mayus(a);
      if (a !== de) o.push({ i, de, a, auto: a, r: r.id, m: r.motivo, est: 'auto' });
    }
  }
  if (S.controles.espacios) for (const m of t.matchAll(/(?<=\S) {2,}(?=\S)/g)) o.push({ i: m.index, de: m[0], a: ' ', auto: ' ', r: 'espacios', m: 'Dobles espacios.', est: 'auto' });
  if (S.controles.vinetas) for (const m of t.matchAll(/•/g)) o.push({ i: m.index, de: '•', a: '❑', auto: '❑', r: 'vinetas', m: 'Viñeta del formato de ESENTIA.', est: 'auto' });
  return ordenar(sinCruces(o));
}
const ordenar = l => l.sort((x, y) => x.i - y.i);
const cruza = (x, y) => x.i < y.i + y.de.length && y.i < x.i + x.de.length;
const sinCruces = l => ordenar(l).reduce((o, x) => (o.some(y => cruza(x, y)) ? o : [...o, x]), []);
// Parte el original en tramos sin cambios (texto) y cambios aplicados
function tramos(t, cambios) {
  const o = []; let p = 0;
  for (const k of ordenar(cambios.filter(x => x.est !== 'no'))) { if (k.i > p) o.push({ txt: t.slice(p, k.i), i: p }); o.push({ k, txt: k.a, i: k.i }); p = k.i + k.de.length; }
  if (p < t.length) o.push({ txt: t.slice(p), i: p });
  return o;
}
const corregir = (t, cambios) => tramos(t, cambios).map(x => x.txt).join('');
const corregidoDe = v => corregir(v.texto, v.cambios);

// Diferencias por palabra entre dos textos: [{ s, e, txt }] en posiciones del primero
function diferencias(a, b) {
  const T = s => s.match(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) || [], x = T(a), y = T(b);
  let ini = 0, fx = x.length, fy = y.length;
  while (ini < fx && ini < fy && x[ini] === y[ini]) ini++;
  while (fx > ini && fy > ini && x[fx - 1] === y[fy - 1]) { fx--; fy--; }
  const n = fx - ini, m = fy - ini, pos = [0]; for (const w of x) pos.push(pos.at(-1) + w.length);
  if (!n && !m) return [];
  if (!n || !m || n * m > 2e7) return [{ s: pos[ini], e: pos[fx], txt: y.slice(ini, fy).join('') }];
  const L = new Uint16Array((n + 1) * (m + 1)), W = m + 1;
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = x[ini + i] === y[ini + j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  const o = []; let i = 0, j = 0, h0 = null;
  const cerrar = () => { if (h0) { o.push({ s: pos[ini + h0.i], e: pos[ini + i], txt: y.slice(ini + h0.j, ini + j).join('') }); h0 = null; } };
  while (i < n || j < m) {
    if (i < n && j < m && x[ini + i] === y[ini + j]) { cerrar(); i++; j++; }
    else { h0 ??= { i, j }; if (j >= m || (i < n && L[(i + 1) * W + j] >= L[i * W + j + 1])) i++; else j++; }
  }
  cerrar();
  // Une cambios separados solo por espacios, para que se lean como una frase
  return o.reduce((r, d) => { const u = r.at(-1); if (u && /^\s*$/.test(a.slice(u.e, d.s))) { u.txt += a.slice(u.e, d.s) + d.txt; u.e = d.e; } else r.push({ ...d }); return r; }, []);
}
// Lleva una edición libre del texto corregido a la lista de cambios, sin perder qué regla hizo cada uno
function editarLibre(t, cambios, nuevo, quien) {
  let l = cambios.map(x => ({ ...x }));
  for (const d of diferencias(corregir(t, l), nuevo).reverse()) {
    let p = 0; const seg = tramos(t, l).map(x => ({ ...x, s: p, e: (p += x.txt.length) }));
    const toca = seg.filter(x => x.k && (d.s === d.e ? x.s < d.s && x.e > d.s : x.s < d.e && x.e > d.s));
    const orig = q => { const x = seg.find(z => !z.k && z.s <= q && z.e >= q); if (x) return x.i + q - x.s; const y = seg.find(z => z.k && z.s <= q && z.e >= q); return y ? (q <= y.s ? y.i : y.i + y.k.de.length) : t.length; };
    if (toca.length === 1 && toca[0].s <= d.s && toca[0].e >= d.e) {
      const k = l.find(x => x === toca[0].k); k.a = k.a.slice(0, d.s - toca[0].s) + d.txt + k.a.slice(d.e - toca[0].s); k.est = k.a === k.de ? 'no' : 'edit'; k.por = quien; continue;
    }
    const s = Math.min(d.s, ...toca.map(x => x.s)), e = Math.max(d.e, ...toca.map(x => x.e)), viejo = seg.map(x => x.txt).join('');
    const i = toca.length && toca[0].s === s ? toca[0].i : orig(s), ult = toca.at(-1), fin = ult && ult.e === e ? ult.i + ult.k.de.length : Math.max(i, orig(e));
    const k = { i, de: t.slice(i, fin), a: viejo.slice(s, d.s) + d.txt + viejo.slice(d.e, e), r: 'manual', m: 'Corrección agregada por quien revisa.', est: 'manual', por: quien };
    l = l.filter(x => !toca.some(z => z.k === x) && !(x.est === 'no' && cruza(x, k)));
    if (k.a !== k.de) l.push(k);
  }
  ordenar(l);
  const vivos = l.filter(x => x.est !== 'no');
  if (corregir(t, l) === nuevo && vivos.every((x, i) => !i || vivos[i - 1].i + vivos[i - 1].de.length <= x.i)) return l;
  // Si los cambios se cruzan, se rehace la lista comparando con el original
  return diferencias(t, nuevo).map(d => ({ i: d.s, de: t.slice(d.s, d.e), a: d.txt, r: 'manual', m: 'Corrección agregada por quien revisa.', est: 'manual', por: quien }));
}
function reaplicar(v) {
  const queda = v.cambios.filter(x => x.est !== 'auto');
  v.cambios = ordenar([...queda, ...curar(v.texto).filter(x => !queda.some(y => cruza(x, y)))]);
}
const aCurar = t => curar(t).reduce((o, k) => { const x = o.find(y => y.m === k.m && plano(y.de) === plano(k.de)); x ? x.n++ : o.push({ ...k, n: 1 }); return o; }, []);

// ---- Cantidad de casos ----
const TIPO_CASO = { '': 'Todos los tipos', 'tipo:Externo': 'Postulante externo', 'tipo:Interno': 'Postulante interno', ...Object.fromEntries(NIVELES.map(x => ['nivel:' + x, 'Nivel ' + x.toLowerCase()])), 'origen:Pedido de cliente': 'Pedido de cliente', 'origen:Proceso de selección': 'Proceso de selección propio' };
const cabecera2 = (...a) => cabecera(...a).replace('<h1>', '<h2>').replace('</h1>', '</h2>');
const filtroN = { mes: null, tipo: '', min: '0' };
const mesCierre = c => iso(c.cerrado).slice(0, 7);
const cerrados = () => S.casos.filter(c => c.estado === 'Cerrado' && c.cerrado && c.psi);
function contados() {
  const [k, v] = filtroN.tipo.split(':');
  return cerrados().filter(c => (filtroN.mes === 'todos' || mesCierre(c) === filtroN.mes) && (!k || c[k] === v));
}
function grupoCasos() {
  const cs = contados();
  return S.psis.map(p => ({ p, l: cs.filter(c => c.psi === p.id).sort((a, b) => a.cerrado - b.cerrado) })).filter(x => (x.p.activa || x.l.length) && x.l.length >= +filtroN.min).sort((a, b) => b.l.length - a.l.length);
}
const mesTxt = m => m === 'todos' ? 'todo el período' : nombreMes(m);

// ---- Excel (.xlsx) sin librerías ----
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(archivos) {
  const enc = new TextEncoder(), partes = [], dir = []; let pos = 0;
  const cab = (firma, campos) => { const b = new DataView(new ArrayBuffer(4 + campos.reduce((s, x) => s + x[1], 0))); b.setUint32(0, firma, true); let p = 4; for (const [v, n] of campos) { n === 2 ? b.setUint16(p, v, true) : b.setUint32(p, v, true); p += n; } return new Uint8Array(b.buffer); };
  for (const [nombre, txt] of archivos) {
    const n = enc.encode(nombre), d = enc.encode(txt), com = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5c21, 2], [crc32(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    const l = cab(0x04034b50, com); partes.push(l, n, d);
    dir.push(cab(0x02014b50, [[20, 2], ...com, [0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]]), n); pos += l.length + n.length + d.length;
  }
  const tam = dir.reduce((s, x) => s + x.length, 0);
  return new Blob([...partes, ...dir, cab(0x06054b50, [[0, 2], [0, 2], [archivos.length, 2], [archivos.length, 2], [tam, 4], [pos, 4], [0, 2]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
// hojas: [[nombre, filas]]. La primera fila es el encabezado. Las fechas van como Date y los números como número.
function excel(nombre, hojas) {
  const X = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const celda = (v, f, i) => { const ref = `r="${col(i)}${f + 1}"`; return v instanceof Date ? `<c ${ref} s="2"><v>${Math.round(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) / 864e5) + 25569}</v></c>` : typeof v === 'number' ? `<c ${ref}><v>${v}</v></c>` : `<c ${ref} t="inlineStr"${f ? '' : ' s="1"'}><is><t xml:space="preserve">${X(v)}</t></is></c>`; };
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006';
  const hoja = fs => `${H}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${fs[0].map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(45, 3 + Math.max(...fs.map(f => f[i] instanceof Date ? 10 : String(f[i] ?? '').length)))}" customWidth="1"/>`).join('')}</cols><sheetData>${fs.map((f, i) => `<row r="${i + 1}">${f.map((v, j) => celda(v, i, j)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const b = zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${hojas.map(([n], i) => `<sheet name="${X(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${H}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`],
    ...hojas.map(([, fs], i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(fs)]),
  ]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return b;
}

// ---- Lectura de un Word (.docx) en el navegador: el archivo no sale de esta computadora ----
async function leerWord(f) {
  const b = new Uint8Array(await f.arrayBuffer()), d = new DataView(b.buffer), txt = new TextDecoder(); let e = b.length - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  let p = d.getUint32(e + 16, true);
  for (let n = d.getUint16(e + 10, true); n > 0; n--) {
    const met = d.getUint16(p + 10, true), tam = d.getUint32(p + 20, true), ln = d.getUint16(p + 28, true), nombre = txt.decode(b.subarray(p + 46, p + 46 + ln)), loc = d.getUint32(p + 42, true);
    if (nombre === 'word/document.xml') {
      const ini = loc + 30 + d.getUint16(loc + 26, true) + d.getUint16(loc + 28, true), crudo = b.subarray(ini, ini + tam); let xml = '';
      if (met === 0) xml = txt.decode(crudo);
      else {
        const r = new Blob([crudo]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), dec = new TextDecoder(); let total = 0;
        for (;;) { const { done, value } = await r.read(); if (done) break; if ((total += value.length) > 2e7) { r.cancel(); throw new Error('tamaño'); } xml += dec.decode(value, { stream: true }); }
      }
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      return ordenarTexto([...doc.getElementsByTagName('w:p')].map(q => [...q.getElementsByTagName('*')].map(x => x.nodeName === 'w:t' ? x.textContent : x.nodeName === 'w:tab' && x.parentNode.nodeName === 'w:r' ? ' ' : x.nodeName === 'w:br' ? '\n' : '').join('')).join('\n'));
    }
    p += 46 + ln + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  throw new Error('sin texto');
}
// Reconoce los títulos de los apartados aunque vengan en minúscula o con dos puntos
const ordenarTexto = t => t.replace(/\r/g, '').replace(/\u00a0/g, ' ').split('\n').map(l => { const q = plano(l.replace(/[:.\s]+$/, '')), a = APARTADOS.find(x => plano(x) === q); return a || l.trimEnd(); }).join('\n').replace(/\n{3,}/g, '\n\n').trim();

// ---- Ficha del caso, paso a paso ----
const RUTA = [
  ['Carga del caso', 'Coordinación', 'Se registra el pedido y se confirma la recepción al cliente.'],
  ['Validación y asignación', 'Coordinación', 'Se completan los datos, se buscan antecedentes y se elige a la psicóloga.'],
  ['Turno y evaluación', 'Psicóloga', 'Se coordina el turno, se registra el consentimiento y se hace la evaluación.'],
  ['Carga del psicotécnico', 'Psicóloga', 'La psicóloga sube el informe original.'],
  ['Curaduría y aprobación', 'Coordinación', 'Las reglas corrigen la forma y Coordinación revisa cada cambio.'],
  ['Envío al cliente', 'Coordinación', 'Se envía el informe corregido.'],
  ['Registro, devolución y cierre', 'Coordinación', 'Se guarda el informe, se hace la devolución si corresponde y se cierra el caso.'],
];
const PASO_ESTADO = { 'Recibido': 0, 'En validación': 1, 'Asignado': 2, 'Turno confirmado': 2, 'Ausente': 2, 'Evaluado': 3, 'A corregir': 3, 'En revisión': 4, 'Listo para enviar': 5, 'Entregado': 6, 'Devolución': 6, 'Cerrado': 7 };
const PASO_ACCION = [/^(Cargó el caso|Confirmó la recepción)/, /^(Verificó antecedentes|Definió las competencias|Anotó|Indicó qué|Actualizó (el nivel|el CV|la descripción)|Asignó profesional)/, /^(Registró (el turno|una ausencia|interés)|Reprogramó|Actualizó el consentimiento|Marcó la evaluación)/, /^(Entregó el informe|Reclamó el informe|Actualizó el agradecimiento)/, /^(Aplicó las reglas|Editó una corrección|Editó el informe|Dejó el texto original|Volvió a aplicar|Pidió una corrección|Aprobó el informe|Reabrió la revisión)/, /^Envió el informe/, /^(Actualizó (el guardado|la carga)|Agendó la devolución|Registró la devolución|Cerró el caso)/];
const pasoAccion = ac => PASO_ACCION.findIndex(r => r.test(ac));
const leToca = c => ({ 'Asignado': cli(c.cliente).cita ? 'Coordinación' : 'la psicóloga', 'Turno confirmado': 'la psicóloga', 'Ausente': 'la psicóloga', 'Evaluado': 'la psicóloga', 'A corregir': 'la psicóloga', 'Devolución': 'la psicóloga' }[c.estado] || 'Coordinación');
function rutaCaso(c, prev) {
  const log = S.log.filter(x => x.caso === c.id), act = c.estado === 'Cancelado' ? 1 + Math.max(-1, ...log.map(x => pasoAccion(x.ac))) : PASO_ESTADO[c.estado], fuera = log.filter(x => pasoAccion(x.ac) < 0);
  return `<section class="panel"><h2>Paso a paso</h2><ol class="ruta">${RUTA.map(([t, q, txt], i) => {
    const l = log.filter(x => pasoAccion(x.ac) === i), es1 = i === act && c.estado !== 'Cancelado', cl = i < act ? 'hecho' : es1 ? 'actual' : 'futuro';
    return `<li class="${cl}"${es1 ? ' aria-current="step"' : ''}><span class="bola" aria-hidden="true">${i < act ? '✓' : i + 1}</span><div><h3>${t} <span class="suave">${q}</span>${es1 ? ` <span class="chip actual">Ahora: ${c.estado}</span>` : ''}</h3>
      ${l.length ? `<ul class="hechos">${l.map(x => `<li>${h(x.ac)}${x.det ? ': ' + h(x.det) : ''} <small>${fDT(x.t)}, ${h(x.u)}</small></li>`).join('')}</ul>` : i < act ? '' : `<p class="suave">${txt}</p>`}
      ${es1 ? V._siguiente(c, prev) : ''}${i === 3 && c.versiones.length ? `<p><a href="#/informe/${c.id}">Ver el original y el corregido</a></p>` : ''}</div></li>`;
  }).join('')}</ol></section>
  ${fuera.length ? plegA('otros', 'Otros movimientos', 'Aperturas, archivos y cambios: ' + fuera.length) + listaLog(fuera.slice().reverse()) + plegZ : ''}`;
}
const refCaso = x => { const c = S.casos.find(y => y.id === x.caso); return c ? `Sobre el caso <a href="#/caso/${c.id}">${c.id}, ${nom(c)}</a>` : 'Feedback general'; };
function panelInforme(c) {
  if (!c.versiones.length) return '';
  const v = c.versiones.at(-1), n = v.cambios.filter(x => x.est !== 'no').length, p = controlar(c, corregidoDe(v)).length;
  return `<section class="panel"><h2>Informe</h2><dl><dt>Original</dt><dd>${h(v.autor)}<br><span class="suave">${fDT(v.t)}${v.archivo ? ', ' + h(v.archivo) : ''}</span></dd><dt>Corregido</dt><dd>${n} ${n === 1 ? 'corrección' : 'correcciones'} de forma${p && c.estado === 'En revisión' ? `<br>${chip({ n: 'warn', txt: p + ' por resolver' })}` : ''}</dd><dt>Resultado</dt><dd>${h(c.dictamen || 'Pendiente de aprobación')}</dd></dl>
    ${c.correcciones.length ? `<h3 style="margin-top:16px">Correcciones de fondo pedidas</h3><ul class="log">${c.correcciones.map(x => `<li><b>${h(x.tipo)}:</b> ${h(x.txt)}<small>${fDT(x.t)}</small></li>`).join('')}</ul>` : ''}<div class="acciones"><a class="boton" href="#/informe/${c.id}">Ver original y corregido</a></div></section>` + panelFeedback(c);
}
function panelFeedback(c) {
  const l = (psi(c.psi)?.devoluciones || []).filter(x => x.caso === c.id).sort((a, b) => b.t - a.t);
  if (!l.length && !es('coord')) return '';
  return `<section class="panel"><h2>Feedback a la psicóloga</h2>${l.length ? `<ul class="log">${l.map(x => `<li><b>${h(x.tema)}:</b> ${h(x.txt)}<small>${fDT(x.t)} · ${h(x.u)}</small></li>`).join('')}</ul>` : '<p class="suave">Sin feedback sobre este caso.</p>'}${es('coord') ? `<div class="acciones">${btn('devolucionNota', 'Registrar feedback', c.id)}</div>` : ''}</section>`;
}

// ---- Pantallas ----
const verEsp = s => h(s).replace(/ {2,}/g, m => '␣'.repeat(m.length)) || '<i>(se quitó)</i>';
const EST_CAMBIO = { auto: ['ok', 'Aplicada por regla'], edit: ['', 'Editada'], manual: ['', 'Agregada a mano'], no: ['warn', 'Quedó el original'] };
const nomRegla = r => r === 'manual' ? 'Edición manual' : CONTROLES[r] ? 'Control de formato' : 'Regla ' + r;
let entregaSel = null;
const puedeCurar = c => es('coord') && c && c.estado === 'En revisión';

Object.assign(V, {
  informe(id) {
    const c = S.casos.find(x => x.id === id);
    if (!c || !puedeInforme(c)) return cabecera('Sin acceso', 'Este informe no existe o tu rol no puede verlo.') + '<a class="boton" href="#/casos">Volver a casos</a>';
    const v = c.versiones.find(x => entregaSel === c.id + ':' + x.n) || c.versiones.at(-1), ult = v === c.versiones.at(-1), edita = puedeCurar(c) && ult;
    const texto = corregidoDe(v), av = ult ? controlar(c, texto) : [], frenan = av.filter(x => x.n === 'bad').length, num = new Map(v.cambios.map((k, i) => [k, i + 1]));
    const marca = (k, txt, cl) => `<button type="button" class="mk ${cl}" data-acc="irCambio" data-id="${num.get(k)}" title="Corrección ${num.get(k)}">${txt}<sup>${num.get(k)}</sup></button>`;
    let p = 0, orig = ''; for (const k of v.cambios) { orig += h(v.texto.slice(p, k.i)) + marca(k, verEsp(k.de).replace('<i>(se quitó)</i>', '<i>(se agregó)</i>'), k.est === 'no' ? 'igual' : 'sale'); p = k.i + k.de.length; } orig += h(v.texto.slice(p));
    const avisan = S.reglas.filter(r => r.activa && r.accion === 'avisar' && av.some(x => x.r === r.id));
    const resalta = t => { let o = h(t); for (const r of avisan) o = o.replace(reDe(r), m => `<mark>${m}</mark>`); return o; };
    const corr = tramos(v.texto, v.cambios).map(x => x.k ? marca(x.k, x.txt.trim() ? h(x.txt) : x.txt ? '␣' : '<i>(se quitó)</i>', 'entra') : resalta(x.txt)).join('');
    return cabecera('Informe de ' + nom(c), `<a href="#/caso/${c.id}">${c.id}</a> · ${h(c.puesto)} · ${h(cli(c.cliente).n)} · ${c.estado}`, c.versiones.length > 1 ? `<label>Entrega <select data-entrega="${c.id}">${opciones(c.versiones.map(x => [x.n, `${x.n}, ${fDT(x.t)}`]), v.n)}</select></label>` : '') +
      `<div class="cifras"><div class="cifra"><strong>${v.cambios.filter(k => k.est !== 'no').length}</strong><span>correcciones aplicadas</span></div><div class="cifra"><strong>${v.cambios.filter(k => ['edit', 'manual'].includes(k.est)).length}</strong><span>editadas o agregadas a mano</span></div><div class="cifra"><strong>${av.length}</strong><span>puntos para resolver${frenan ? `<br>${frenan} no ${frenan === 1 ? 'deja' : 'dejan'} aprobar` : ''}</span></div></div>
      <div class="mitad lado"><section class="panel"><h2>Original</h2><p class="suave" style="margin-bottom:10px">Lo que subió ${h(v.autor)}, ${fDT(v.t)}${v.archivo ? `, archivo ${h(v.archivo)}` : ''}. No se modifica.</p><div class="informe">${orig}</div></section>
      <section class="panel"><h2>Corregido</h2><p class="suave" style="margin-bottom:10px">${edita ? 'Es el que se envía al cliente. Tocá una marca para ver qué se corrigió.' : 'Es el que se envía al cliente.'}</p><div class="informe">${corr}</div>${edita ? `<div class="acciones">${btn('editarCorregido', 'Editar el texto corregido', c.id)}${btn('reaplicarReglas', 'Volver a aplicar las reglas', c.id)}</div>` : ''}</section></div>
      ${av.length ? `<section class="panel"><h2>Para resolver</h2><p class="suave" style="margin-bottom:6px">Esto no se corrige solo porque cambia el contenido. ${edita ? 'Editá el texto corregido o devolvelo a la psicóloga.' : ''}</p>${listaControl(av)}</section>` : ''}
      <section class="panel"><h2>Detalle de las correcciones</h2>${v.cambios.length ? `<div class="tabla"><table class="cambios"><thead><tr><th>N.º</th><th>Error</th><th>Decía</th><th>Quedó</th><th>Estado</th>${edita ? '<th></th>' : ''}</tr></thead><tbody>${v.cambios.map((k, i) => `<tr id="cambio-${i + 1}" tabindex="-1"><td class="num">${i + 1}</td><td>${h(k.m)}<small>${nomRegla(k.r)}</small></td><td><span class="sale">${verEsp(k.de).replace('(se quitó)', '(nada)')}</span></td><td>${k.est === 'no' ? '<span class="suave">Sin cambios</span>' : `<span class="entra">${k.a === ' ' ? '␣' : verEsp(k.a)}</span>`}</td><td>${chip({ n: EST_CAMBIO[k.est][0], txt: EST_CAMBIO[k.est][1] })}${k.por ? `<small>${h(k.por)}</small>` : ''}</td>${edita ? `<td><div class="acciones" style="margin:0;flex-wrap:nowrap"><button class="boton chico" data-acc="editarCambio" data-id="${c.id}" data-k="${i}">Editar</button><button class="boton chico" data-acc="alternarCambio" data-id="${c.id}" data-k="${i}">${k.est === 'no' ? 'Corregir' : 'Dejar original'}</button></div></td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<p class="suave">Las reglas no encontraron nada para corregir en la forma.</p>'}</section>
      ${edita ? `<section class="panel"><h2>Decisión</h2><p>${frenan ? `Hay ${frenan} ${frenan === 1 ? 'punto que no deja' : 'puntos que no dejan'} aprobar.` : 'El informe corregido se puede aprobar.'}</p><div class="acciones">${btn('aprobar', 'Aprobar informe', c.id, 'pri')}${btn('pedirCorreccion', 'Devolver a la psicóloga', c.id)}</div></section>` : es('coord') && c.estado === 'Listo para enviar' ? `<section class="panel"><h2>Informe aprobado</h2><p>Para cambiar algo antes de enviarlo, volvé a abrir la revisión.</p><div class="acciones">${btn('reabrir', 'Reabrir la revisión', c.id)}</div></section>` : ''}`;
  },

  // Sección de la psicóloga: qué informes debe y dónde los sube
  cargar(id) {
    const debe = visibles().filter(c => ['Evaluado', 'A corregir'].includes(c.estado)).sort((a, b) => vPsi(a) - vPsi(b));
    if (!id) {
      const hechos = visibles().filter(c => c.versiones.length).sort((a, b) => b.versiones.at(-1).t - a.versiones.at(-1).t).slice(0, 10);
      return cabecera('Cargar psicotécnico', 'Elegí el caso, subí el Word o pegá el texto, y entregalo a revisión.') +
        `<section class="panel"><h2>Informes por entregar</h2>${debe.length ? `<ul class="pend">${debe.map(c => `<li><div><b>${nom(c)}</b><br><span class="suave">${c.id}, ${h(c.puesto)}, ${h(cli(c.cliente).n)}</span></div><div class="acciones" style="margin:0;align-items:center">${chip(c.estado === 'A corregir' ? { n: 'warn', txt: 'Para corregir' } : semaforo(c))}<a class="boton pri" href="#/cargar/${c.id}">${c.estado === 'A corregir' ? 'Corregir' : 'Cargar'}</a></div></li>`).join('')}</ul>` : '<p class="suave">No tenés informes pendientes. Aparecen acá cuando marcás una evaluación como realizada.</p>'}</section>
        <section class="panel"><h2>Últimos entregados</h2>${hechos.length ? `<ul class="pend">${hechos.map(c => `<li><div><b>${nom(c)}</b><br><span class="suave">${c.id}, entregado ${fDT(c.versiones.at(-1).t)}, ${c.estado.toLowerCase()}</span></div><a class="boton chico" href="#/informe/${c.id}">Ver original y corregido</a></li>`).join('')}</ul>` : '<p class="suave">Todavía no entregaste informes.</p>'}</section>`;
    }
    const c = debe.find(x => x.id === id);
    if (!c) return cabecera('No hay nada para cargar', 'Este caso no espera un informe tuyo.') + '<a class="boton" href="#/cargar">Volver</a>';
    const corr = c.estado === 'A corregir', usadas = new Set(previosDe(c).flatMap(x => x.tecnicas)), tx = c.tmp ?? (corr ? corregidoDe(c.versiones.at(-1)) : ''), tec = c.tecnicas.length ? c.tecnicas : TECNICAS.slice(0, 3);
    return cabecera((corr ? 'Corregir psicotécnico: ' : 'Cargar psicotécnico: ') + nom(c), `<a href="#/caso/${c.id}">${c.id}</a> · ${h(c.puesto)} · ${h(cli(c.cliente).n)} · entrega interna ${fDT(vPsi(c))}`, '<a class="boton" href="#/cargar">Volver</a>') +
      (corr ? `<div class="nota warn"><b>${h(c.correcciones.at(-1).tipo)}:</b> ${h(c.correcciones.at(-1).txt)}<br>El texto ya incluye las correcciones de forma de Coordinación.</div>` : '') +
      `<form id="fCargar" data-id="${c.id}"><div class="dos"><div><section class="panel"><h2>1. Subí el informe</h2><label class="campo"><span>Archivo Word (.docx)</span><input type="file" id="docInforme" accept=".docx"></label><p class="suave">Es una demo: usá un archivo de prueba, sin datos reales. También podés pegar el texto abajo${corr ? '' : ` o ${btn('ejemploInforme', 'usar un informe de ejemplo', c.id, 'chico')}`}</p></section>
      <section class="panel"><h2>2. Revisá el texto</h2><textarea id="txtInforme" rows="20" required aria-label="Texto del informe" placeholder="Pegá acá el texto del informe">${h(tx)}</textarea></section></div>
      <div><section class="panel"><h2>3. Técnicas administradas</h2>${TECNICAS.map(t => `<label class="check"><input type="checkbox" name="tec" value="${t}"${tec.includes(t) ? ' checked' : ''}> ${t}${usadas.has(t) && t !== TECNICAS[0] ? ' <span class="chip warn">Ya usada antes</span>' : ''}</label>`).join('')}</section>
      <section class="panel"><h2>4. Antes de entregar</h2><div id="previaCarga">${V._previaCarga(c, tx)}</div></section>
      <button class="boton pri">Entregar a revisión</button></div></div></form>`;
  },
  _previaCarga(c, t) {
    if (!t.trim()) return '<p class="suave">Cuando cargues el informe, acá vas a ver qué detectan las reglas.</p>';
    const l = aCurar(t), o = controlar(c, corregir(t, curar(t)));
    return (o.length ? `<h3>Conviene que lo revises vos</h3>${listaControl(o)}` : '<div class="nota ok">No hay puntos para resolver.</div>') + (l.length ? `<h3 style="margin-top:12px">Se corrige solo</h3><ul class="control">${l.map(k => `<li><span class="sale">${verEsp(k.de)}</span> → <span class="entra">${k.a === ' ' ? '␣' : verEsp(k.a)}</span>${k.n > 1 ? ` (${k.n} veces)` : ''}</li>`).join('')}</ul>` : '');
  },

  cantidad(id) {
    const meses = [...new Set(cerrados().map(mesCierre))].sort().reverse(), act = iso(Date.now()).slice(0, 7);
    if (!filtroN.mes || (filtroN.mes !== 'todos' && !meses.includes(filtroN.mes))) filtroN.mes = meses.includes(act) ? act : meses[0] || 'todos';
    const sel = (k, t, l) => `<label class="campo"><span>${t}</span><select data-fn="${k}">${opciones(l, filtroN[k])}</select></label>`;
    const filtros = `<div class="filtros tres">${sel('mes', 'Mes de cierre', [...meses.map(m => [m, mayus(nombreMes(m))]), ['todos', 'Todo el período']])}${sel('tipo', 'Tipo de caso', Object.entries(TIPO_CASO))}${id ? '' : sel('min', 'Cantidad de casos', [['0', 'Cualquiera'], ['1', '1 o más'], ['5', '5 o más'], ['10', '10 o más'], ['20', '20 o más']])}</div>`;
    const p = psi(id);
    if (id && p) {
      const l = contados().filter(c => c.psi === p.id).sort((a, b) => a.cerrado - b.cerrado);
      return cabecera(h(p.n), `${l.length} ${l.length === 1 ? 'caso cerrado' : 'casos cerrados'} en ${mesTxt(filtroN.mes)}${filtroN.tipo ? ', ' + TIPO_CASO[filtroN.tipo].toLowerCase() : ''}`, `<div class="acciones" style="margin:0"><a class="boton" href="#/equipo/cantidad">Volver a Profesionales</a>${l.length ? btn('exportarCantidad', 'Exportar a Excel', p.id, 'pri') : ''}</div>`) + filtros +
        `<section class="panel"><h2>Casos que se contabilizan</h2>${l.length ? `<div class="tabla"><table><thead><tr><th class="num">N.º</th><th>Caso</th><th>Cliente y puesto</th><th>Tipo</th><th>Evaluación</th><th>Envío</th><th>Cierre</th></tr></thead><tbody>${l.map((c, i) => `<tr class="fila"><td class="num">${i + 1}</td><td><a href="#/caso/${c.id}"><b>${nom(c)}</b></a><small>${c.id}</small></td><td>${h(cli(c.cliente).n)}<small>${h(c.puesto)}</small></td><td>${c.tipo}<small>${c.nivel}. ${c.origen}</small></td><td>${fFecha(c.evaluacion)}</td><td>${fFecha(c.entregado)}</td><td>${fFecha(c.cerrado)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="suave">No hay casos cerrados con esos filtros.</p>'}</section>`;
    }
    const g = grupoCasos(), tot = g.reduce((s, x) => s + x.l.length, 0), max = Math.max(1, ...g.map(x => x.l.length)), cuenta = (l, k, v) => l.filter(c => c[k] === v).length;
    return cabecera2('Cantidad de casos', 'Psicotécnicos cerrados por cada profesional, para saber cuántos hay que abonarle. Cuenta el mes en que se cerró el caso.', g.length ? btn('exportarCantidad', 'Exportar a Excel', '', 'pri') : '') + filtros +
      (g.length ? `<section class="panel tabla"><table><thead><tr><th>Profesional</th><th class="num">Casos cerrados</th><th style="width:22%"></th><th class="num">Externos</th><th class="num">Internos</th>${NIVELES.map(x => `<th class="num">${x}</th>`).join('')}<th></th></tr></thead><tbody>${g.map(({ p: x, l }) => `<tr class="fila"><td><a href="#/cantidad/${x.id}"><b>${h(x.n)}</b></a><small>Matrícula ${h(x.mat)}</small></td><td class="num"><b style="font-size:17px">${l.length}</b></td><td><div class="riel"><i style="width:${l.length / max * 100}%"></i></div></td><td class="num">${cuenta(l, 'tipo', 'Externo')}</td><td class="num">${cuenta(l, 'tipo', 'Interno')}</td>${NIVELES.map(n => `<td class="num">${cuenta(l, 'nivel', n)}</td>`).join('')}<td><a class="boton chico" href="#/cantidad/${x.id}">Ver detalle</a></td></tr>`).join('')}<tr><td><b>Total</b></td><td class="num"><b>${tot}</b></td><td></td><td colspan="${NIVELES.length + 3}"></td></tr></tbody></table></section>` : '<div class="nota">No hay profesionales con esos filtros.</div>') +
      '<p class="suave">No cuenta casos en curso, ausentes ni cancelados.</p>';
  },

  _reglas() {
    const ed = es('coord', 'dir'), dis = ed ? '' : ' disabled';
    return plegA('curaduria', 'Reglas de curaduría del informe', `${S.reglas.filter(r => r.activa).length} reglas activas`, true) +
      `<p style="margin-bottom:12px">Se aplican solas cuando la psicóloga entrega el informe. Son reglas de ejemplo: ESENTIA tiene que definir las suyas.</p>
      <div class="tabla"><table><thead><tr><th>Activa</th><th>Cuando dice</th><th>Qué hace</th><th>Por qué</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${S.reglas.map(r => `<tr><td><input type="checkbox" data-regla="${r.id}" aria-label="Regla ${r.id} activa"${r.activa ? ' checked' : ''}${dis}></td><td>${frasesDe(r).map(x => `“${h(x)}”`).join(', ')}<small>Regla ${r.id}${r.ambito === 'analisis' ? ', solo donde se analiza a la persona' : ''}</small></td><td>${r.accion === 'reemplazar' ? `Pone <span class="entra">${h(r.pone)}</span>` : r.accion === 'quitar' ? 'Lo quita' : 'Avisa para resolverlo a mano' + (r.bloquea ? '<small>No deja aprobar</small>' : '')}</td><td>${h(r.motivo)}</td>${ed ? `<td>${btn('regla', 'Editar', r.id, 'chico')}</td>` : ''}</tr>`).join('')}</tbody></table></div>
      ${ed ? `<div class="acciones">${btn('regla', 'Agregar regla', '', 'pri')}</div>` : ''}
      <h3 style="margin:18px 0 6px">Controles generales</h3>${Object.entries(CONTROLES).map(([k, t]) => `<label class="check"><input type="checkbox" data-control="${k}"${S.controles[k] ? ' checked' : ''}${dis}> ${t}</label>`).join('')}
      <label class="campo" style="margin-top:8px;max-width:340px"><span>Desde qué coincidencia se considera copia (%)</span><input type="number" min="50" max="100" data-umbral value="${S.umbral}"${dis}></label>` + plegZ;
  },
});

// ---- Acciones ----
const ultima = c => c.versiones.at(-1);
Object.assign(AC, {
  irCambio(n) { const f = document.getElementById('cambio-' + n); if (!f) return; f.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); f.classList.add('foco'); f.focus({ preventScroll: true }); setTimeout(() => f.classList.remove('foco'), 1800); },
  editarCambio(id, c, b) {
    if (!puedeCurar(c)) return; const k = ultima(c).cambios[+b.dataset.k]; if (!k) return;
    abrir(`<h2>Editar corrección</h2><dl style="margin-bottom:14px"><dt>Error</dt><dd>${h(k.m)}</dd><dt>Decía</dt><dd><span class="sale">${verEsp(k.de).replace('(se quitó)', '(nada)')}</span></dd></dl>${campo('Cómo tiene que quedar', `<textarea name="a" rows="3" maxlength="2000">${h(k.est === 'no' ? k.de : k.a)}</textarea>`)}<p class="suave">Si lo dejás vacío, esa parte se quita del informe corregido.</p>${pie('Guardar corrección')}`, d => {
      const a = d.a.replace(/\r/g, ''); if (a === k.a && k.est !== 'no') return toast('No hay cambios para guardar');
      k.a = a; k.est = a === k.de ? 'no' : 'edit'; k.por = rol().u;
      listo(c, k.est === 'no' ? 'Dejó el texto original' : 'Editó una corrección', k.m, 'Corrección guardada');
    });
  },
  alternarCambio(id, c, b) {
    if (!puedeCurar(c)) return; const v = ultima(c), k = v.cambios[+b.dataset.k]; if (!k) return;
    if (k.est !== 'no') { k.antes = k.est; k.est = 'no'; k.por = rol().u; return listo(c, 'Dejó el texto original', k.m, 'Queda como lo escribió la psicóloga'); }
    if (k.a === k.de) { if (k.auto === undefined) return A.editarCambio(id, c, b); k.a = k.auto; k.antes = 'auto'; }
    k.est = k.antes || 'edit'; if (k.est === 'auto') delete k.por; delete k.antes;
    listo(c, 'Editó una corrección', k.m, 'Corrección aplicada');
  },
  editarCorregido(id, c) {
    if (!puedeCurar(c)) return; const v = ultima(c);
    abrir(`<h2>Editar el texto corregido</h2><p class="suave" style="margin-bottom:12px">El original no cambia. Lo que edites se suma al detalle de correcciones.</p><textarea name="texto" rows="18" required aria-label="Texto corregido">${h(corregidoDe(v))}</textarea><h3 style="margin-top:12px">Para resolver</h3><div id="control"></div>${pie('Guardar cambios')}`, d => {
      const t = d.texto.replace(/\r/g, ''); if (t === corregidoDe(v)) return toast('No hay cambios para guardar');
      v.cambios = editarLibre(v.texto, v.cambios, t, rol().u); listo(c, 'Editó el informe corregido', '', 'Cambios guardados');
    }, true);
    const ta = modal.querySelector('textarea'), ver = () => { modal.querySelector('#control').innerHTML = listaControl(controlar(c, ta.value)); }; ta.oninput = ver; ver();
  },
  reaplicarReglas(id, c) { if (!puedeCurar(c)) return; const v = ultima(c), a = JSON.stringify(v.cambios); reaplicar(v); listo(c, 'Volvió a aplicar las reglas', '', a === JSON.stringify(v.cambios) ? 'Las reglas dan el mismo resultado' : 'Reglas aplicadas: se conservó lo editado a mano'); },
  aprobar(id, c) {
    if (!puedeCurar(c)) return; const v = ultima(c), t = corregidoDe(v), e = controlar(c, t).filter(x => x.n === 'bad').length;
    if (e) return toast(e === 1 ? 'Queda 1 punto por resolver antes de aprobar' : `Quedan ${e} puntos por resolver antes de aprobar`);
    abrir(`<h2>Aprobar informe</h2><p style="margin-bottom:10px">Se aprueba el texto corregido, con resultado <b>${h(dictamenDe(t) || 'sin indicar')}</b>.</p><fieldset style="border:0;padding:0;margin:0"><legend><b>Lista de control de quien revisa</b></legend>${auditoria(c).map(x => `<label class="check"><input type="checkbox" required> ${x}</label>`).join('')}</fieldset>${pie('Aprobar informe')}`, () => { c.dictamen = dictamenDe(t); c.estado = 'Listo para enviar'; location.hash = '#/caso/' + c.id; listo(c, 'Aprobó el informe', `Resultado: ${c.dictamen || 'sin indicar'}`, 'Informe aprobado'); });
  },
  pedirCorreccion(id, c) {
    if (!puedeCurar(c)) return;
    const av = controlar(c, corregidoDe(ultima(c))), copia = av.some(x => /coincide en un/.test(x.m)), rel = av.some(x => /^Relata/.test(x.m));
    abrir(`<h2>Devolver a la psicóloga</h2><p class="suave" style="margin-bottom:12px">Para lo que cambia el contenido. Va a ver las correcciones de forma ya hechas.</p>${campo('Motivo', `<select name="tipo">${opciones(MOTIVOS.map(x => [x, x]), copia ? 'Copia de otro informe' : rel ? MOTIVOS[0] : '')}</select>`)}${campo('Qué hay que corregir', `<textarea name="txt" rows="4" required maxlength="800"></textarea>`)}${pie('Devolver a la psicóloga')}`, d => {
      if (!d.txt.trim()) return toast('Escribí qué hay que corregir');
      c.correcciones.push({ tipo: d.tipo, txt: d.txt.trim(), t: Date.now() }); c.estado = 'A corregir'; delete c.tmp; location.hash = '#/caso/' + c.id; listo(c, 'Pidió una corrección de fondo', d.tipo, 'Devuelto a la psicóloga');
    });
  },
  reabrir(id, c) { if (!es('coord') || c.estado !== 'Listo para enviar') return; c.estado = 'En revisión'; c.dictamen = null; listo(c, 'Reabrió la revisión', '', 'Ya podés editar las correcciones'); },
  ejemploInforme(id, c) { ponerInforme(c, textoInforme(c, true)); toast('Informe de ejemplo, con errores a propósito'); },
  regla(id) {
    if (!es('coord', 'dir')) return; const r = S.reglas.find(x => x.id === id), k = r || { accion: 'reemplazar', ambito: 'todo', activa: true };
    abrir(`<h2>${r ? 'Editar regla ' + r.id : 'Agregar regla'}</h2>${campo('Cuando el informe dice', `<input name="busca" required maxlength="300" value="${h(k.busca)}" placeholder="Por ejemplo: observamos, vemos que">`)}<p class="suave" style="margin:-8px 0 12px">Varias expresiones, separadas por coma. No distingue mayúsculas.</p>${campo('Qué hacer', `<select name="accion">${opciones([['reemplazar', 'Reemplazarlo por otro texto'], ['quitar', 'Quitarlo'], ['avisar', 'Avisar, para que lo resuelva una persona']], k.accion)}</select>`)}<div data-si="reemplazar">${campo('Reemplazar por', `<input name="pone" maxlength="200" value="${h(k.pone)}">`)}</div><div data-si="avisar"><label class="check" style="margin-bottom:10px"><input type="checkbox" name="bloquea"${k.bloquea ? ' checked' : ''}> No dejar aprobar hasta resolverlo</label></div>${campo('Dónde se aplica', `<select name="ambito">${opciones([['todo', 'En todo el informe'], ['analisis', 'Solo donde se analiza a la persona']], k.ambito)}</select>`)}${campo('Por qué', `<input name="motivo" required maxlength="200" value="${h(k.motivo)}" placeholder="Lo ven quien revisa y la psicóloga">`)}${pie(r ? 'Guardar regla' : 'Agregar regla')}`, d => {
      const n = { busca: d.busca.split(',').map(x => x.trim()).filter(Boolean).join(', '), accion: d.accion, pone: d.accion === 'reemplazar' ? d.pone.trim() : '', motivo: d.motivo.trim(), bloquea: d.accion === 'avisar' && !!d.bloquea, ambito: d.ambito };
      if (!n.busca || !n.motivo) return toast('Completá qué busca la regla y por qué');
      if (n.accion === 'reemplazar' && !n.pone) return toast('Escribí por qué texto se reemplaza');
      const otra = S.reglas.find(x => x !== r && frasesDe(x).some(y => frasesDe(n).some(z => plano(y) === plano(z)))); if (otra) return toast(`Esa expresión ya está en la regla ${otra.id}`);
      if (r) Object.assign(r, n); else S.reglas.push({ id: 'R' + (S.reglas.length + 1), activa: true, ...n });
      listo(null, r ? 'Editó una regla de curaduría' : 'Agregó una regla de curaduría', n.busca, 'Regla guardada: se aplica a los próximos informes');
    });
    const s = modal.querySelector('[name=accion]'), ver = () => modal.querySelectorAll('[data-si]').forEach(x => { x.hidden = x.dataset.si !== s.value; }); s.onchange = ver; ver();
  },
  exportarCantidad(id) {
    if (!es('coord', 'dir')) return;
    const g = id ? [{ p: psi(id), l: contados().filter(c => c.psi === id).sort((a, b) => a.cerrado - b.cerrado) }] : grupoCasos(), n = g.reduce((s, x) => s + x.l.length, 0), D = t => t ? new Date(t) : '', per = mesTxt(filtroN.mes), tipo = TIPO_CASO[filtroN.tipo];
    excel('cantidad-de-casos-' + filtroN.mes + (id ? '-' + plano(psi(id).n).replace(/[^a-z]+/g, '-') : ''), [
      ['Resumen', [['Profesional', 'Matrícula', 'Período', 'Tipo de caso', 'Casos cerrados', 'Externos', 'Internos', ...NIVELES], ...g.map(({ p, l }) => [p.n, p.mat, per, tipo, l.length, l.filter(c => c.tipo === 'Externo').length, l.filter(c => c.tipo === 'Interno').length, ...NIVELES.map(x => l.filter(c => c.nivel === x).length)]), ['Total', '', '', '', n]]],
      ['Detalle', [['Profesional', 'Caso', 'Cliente', 'Puesto', 'Postulante', 'Nivel', 'Origen', 'Fecha evaluación', 'Fecha envío', 'Fecha cierre'], ...g.flatMap(({ p, l }) => l.map(c => [p.n, c.id, cli(c.cliente).n, c.puesto, c.tipo, c.nivel, c.origen, D(c.evaluacion), D(c.entregado), D(c.cerrado)]))]],
    ]);
    listo(null, 'Exportó la cantidad de casos', per + ', ' + n + ' casos', 'Excel exportado, sin nombres ni DNI de postulantes');
  },
});

// ---- Carga del psicotécnico ----
let subido = null, relojPrevia; // { caso, archivo }
function ponerInforme(c, t) { const ta = $('#txtInforme'); if (!ta) return; ta.value = t; c.tmp = t; guardar(); $('#previaCarga').innerHTML = V._previaCarga(c, t); }
const casoCarga = () => { const f = $('#fCargar'); return f && S.casos.find(x => x.id === f.dataset.id); };
document.addEventListener('input', e => { if (e.target.id !== 'txtInforme') return; const c = casoCarga(), t = e.target.value; c.tmp = t; clearTimeout(relojPrevia); relojPrevia = setTimeout(() => { guardar(); const p = $('#previaCarga'); if (p) p.innerHTML = V._previaCarga(c, t); }, 250); });
document.addEventListener('submit', e => {
  if (e.target.id !== 'fCargar') return; e.preventDefault();
  const c = casoCarga(), t = $('#txtInforme').value.replace(/\r/g, '').trim(), tec = [...e.target.querySelectorAll('[name=tec]:checked')].map(x => x.value), corr = c.estado === 'A corregir';
  if (!es('psi') || !visible(c)) return;
  if (!t) return toast('Subí el Word o pegá el texto del informe');
  if (!tec.length) return toast('Marcá al menos una técnica');
  if (corr && t === corregidoDe(ultima(c))) return toast('El informe no tiene cambios');
  const arch = subido?.caso === c.id ? subido.archivo : null; if (arch) guardarArchivo(arch, candDe(c), c, 'Informe original');
  c.tecnicas = tec; c.versiones.push({ n: c.versiones.length + 1, autor: rol().u, t: Date.now(), texto: t, archivo: arch?.name, cambios: curar(t) });
  c.borrador ??= Date.now(); c.revDesde = Date.now(); c.estado = 'En revisión'; delete c.tmp; subido = null;
  const n = ultima(c).cambios.length;
  anotar(c.id, corr ? 'Entregó el informe corregido' : 'Entregó el informe', 'Entrega ' + c.versiones.length);
  S.log.push({ t: Date.now(), u: 'Plataforma', r: 'Automático', caso: c.id, ac: 'Aplicó las reglas de curaduría', det: n + (n === 1 ? ' corrección' : ' correcciones') });
  guardar(); location.hash = '#/caso/' + c.id; toast('Psicotécnico entregado a revisión');
});
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value;
  if (t.id === 'docInforme') {
    const f = t.files[0], c = casoCarga(); if (!f) return;
    if (!/\.docx$/i.test(f.name)) { t.value = ''; return toast('Subí un Word (.docx) o pegá el texto'); }
    const err = await revisarArchivo(f); if (err) { t.value = ''; return toast(err); }
    try { const x = await leerWord(f); if (!x) throw new Error('vacío'); subido = { caso: c.id, archivo: f }; ponerInforme(c, x); toast('Word leído: revisá el texto'); }
    catch { t.value = ''; toast('No se pudo leer el Word: pegá el texto a mano'); }
  }
  else if (d.fn) { filtroN[d.fn] = v; pintar(); }
  else if (d.entrega) { entregaSel = d.entrega + ':' + v; pintar(); }
  else if (d.regla) { const r = S.reglas.find(x => x.id === d.regla); r.activa = v; listo(null, v ? 'Activó una regla de curaduría' : 'Desactivó una regla de curaduría', r.busca, 'Guardado'); }
  else if (d.control) { S.controles[d.control] = v; listo(null, v ? 'Activó un control del informe' : 'Desactivó un control del informe', CONTROLES[d.control], 'Guardado'); }
  else if ('umbral' in d) { const n = Math.round(+v); if (!(n >= 50 && n <= 100)) { toast('Ingresá un número entre 50 y 100'); return pintar(); } const a = S.umbral; S.umbral = n; listo(null, 'Cambió el porcentaje de copia', `de ${a}% a ${n}%`, 'Guardado'); }
});
