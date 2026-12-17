/**
 * Lógica de datos de la página, sin DOM (con tests).
 *
 * - `resumen.json`: la serie enero–mes de cada año desde 2014, de la infografía más nueva del OSP.
 * - `homicidios_mensuales.csv`: víctimas por mes (vale la infografía más nueva que trae ese mes).
 */

export interface Resumen {
  alcance: string
  anio: number
  hasta_mes: number
  acumulado: number
  total_mes: number
  serie_enero_mes: Record<string, number>
  fuente: { pagina: string; pdf: string }
}

export interface Mes {
  anio: number
  mes: number
  victimas: number
  infografia: string // "AAAA-MM" de la que sale el dato
}

export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

export function nombreMes(mes: number): string {
  return MESES[mes - 1]
}

/** "enero a noviembre", o solo "enero". */
export function periodo(hastaMes: number): string {
  return hastaMes === 1 ? 'enero' : `enero a ${nombreMes(hastaMes)}`
}

/** "nov. 2026" para los ejes y "noviembre de 2026" para el resto. */
export function mesCorto(anio: number, mes: number): string {
  return `${nombreMes(mes).slice(0, 3)}. ${anio}`
}

export function mesLargo(anio: number, mes: number): string {
  return `${nombreMes(mes)} de ${anio}`
}

export function leerMensual(csv: string, alcance = 'departamento'): Mes[] {
  const [encabezado, ...filas] = csv.trim().split(/\r?\n/)
  const cols = encabezado.split(',')
  const i = (nombre: string) => cols.indexOf(nombre)
  return filas
    .map((f) => f.split(','))
    .filter((c) => c[i('alcance')] === alcance)
    .map((c) => ({
      anio: Number(c[i('anio')]),
      mes: Number(c[i('mes')]),
      victimas: Number(c[i('victimas')]),
      infografia: c[i('infografia')],
    }))
    .sort((a, b) => a.anio - b.anio || a.mes - b.mes)
}

export interface Anual {
  anio: number
  victimas: number
}

export function serieAnual(r: Resumen): Anual[] {
  return Object.entries(r.serie_enero_mes)
    .map(([anio, victimas]) => ({ anio: Number(anio), victimas }))
    .sort((a, b) => a.anio - b.anio)
}

export interface Comparacion {
  actual: Anual
  anterior: Anual | null
  pico: Anual // el primero, si hay empate
  /** Años con el valor mínimo de la serie, incluido el actual si empata. */
  enMinimo: number[]
  /** Cuántos años de la serie (sin contar el actual) tuvieron menos víctimas. */
  menores: number
}

export function comparar(serie: Anual[]): Comparacion {
  if (serie.length === 0) throw new Error('serie vacía')
  const actual = serie[serie.length - 1]
  const minimo = Math.min(...serie.map((s) => s.victimas))
  const pico = serie.reduce((a, b) => (b.victimas > a.victimas ? b : a))
  return {
    actual,
    anterior: serie.length > 1 ? serie[serie.length - 2] : null,
    pico,
    enMinimo: serie.filter((s) => s.victimas === minimo).map((s) => s.anio),
    menores: serie.slice(0, -1).filter((s) => s.victimas < actual.victimas).length,
  }
}

/** Variación porcentual redondeada (−24 para una caída del 24 %). */
export function variacion(desde: number, hasta: number): number {
  return Math.round(((hasta - desde) / desde) * 100)
}

export function porcentaje(v: number): string {
  if (v === 0) return 'igual'
  // Espacio duro: el número y el % no se separan al cortar la línea.
  return `${v > 0 ? '+' : '−'}${Math.abs(v).toLocaleString('es-AR')}\u00a0%`
}

/** La frase que acompaña a la cifra principal: dice la verdad también cuando hay empate. */
export function describirPosicion(c: Comparacion): string {
  const primero = c.pico === c.actual ? null : c.pico
  if (c.enMinimo.includes(c.actual.anio)) {
    const otros = c.enMinimo.filter((a) => a !== c.actual.anio)
    if (otros.length === 0) return 'Es la cifra más baja desde 2014.'
    return `Es la cifra más baja desde 2014, igual que en ${otros.join(' y ')}.`
  }
  if (primero && c.menores === 0) return 'Es la cifra más baja desde 2014.'
  return c.menores === 1
    ? 'Solo un año desde 2014 tuvo menos.'
    : `${c.menores} años desde 2014 tuvieron menos.`
}
