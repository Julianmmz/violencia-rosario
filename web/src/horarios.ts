/**
 * Homicidios por día de la semana y franja horaria (SNIC). Los textos se calculan con los datos.
 */
export interface Horarios {
  alcance: string
  horas_por_franja: number
  dias: string[]
  victimas: Record<string, number[][]> // año → [día][franja]
  sin_horario: Record<string, number>
  fuente: { nombre: string; url: string; sha256: string; licencia: string }
}

export interface Periodo {
  desde: number
  hasta: number
  anios: string[]
}

const suma = (v: number[]) => v.reduce((a, b) => a + b, 0)

export function anios(h: Horarios): string[] {
  return Object.keys(h.victimas).sort()
}

/** Los dos últimos años contra los cuatro anteriores (los años altos, antes de la caída). */
export function periodos(h: Horarios): [Periodo, Periodo] {
  const a = anios(h)
  const ultimos = a.slice(-2)
  const previos = a.slice(-6, -2)
  const p = (l: string[]): Periodo => ({ desde: Number(l[0]), hasta: Number(l[l.length - 1]), anios: l })
  return [p(previos), p(ultimos)]
}

export function etiquetaPeriodo(p: Periodo): string {
  return p.desde === p.hasta ? String(p.desde) : `${p.desde}–${p.hasta}`
}

/** Suma de las tablas día × franja de los años dados. */
export function tabla(h: Horarios, lista: string[]): number[][] {
  const t = h.dias.map(() => Array<number>(24 / h.horas_por_franja).fill(0))
  for (const a of lista) h.victimas[a].forEach((dia, d) => dia.forEach((v, f) => (t[d][f] += v)))
  return t
}

export function porFranja(t: number[][]): number[] {
  return t[0].map((_, f) => suma(t.map((dia) => dia[f])))
}

export function porDia(t: number[][]): number[] {
  return t.map(suma)
}

export function etiquetaFranja(f: number, horas: number): string {
  return `${f * horas}–${(f + 1) * horas} h`
}

const pct = (parte: number, total: number) => Math.round((parte / total) * 100)
/** Con espacio duro: el número y el % no se separan al cortar la línea. */
const p100 = (v: number) => `${v}\u00a0%`

/** Parte de los casos entre las 18 y la medianoche. */
export function deNoche(franjas: number[], horas: number): number {
  const desde = 18 / horas
  return pct(suma(franjas.slice(desde)), suma(franjas))
}

export function textoHorarios(h: Horarios): string {
  const todos = anios(h)
  const t = tabla(h, todos)
  const franjas = porFranja(t)
  const total = suma(franjas)
  const horas = h.horas_por_franja
  const [antes, ahora] = periodos(h)
  const nAntes = deNoche(porFranja(tabla(h, antes.anios)), horas)
  const nAhora = deNoche(porFranja(tabla(h, ahora.anios)), horas)
  const cambio =
    Math.abs(nAhora - nAntes) <= 5
      ? `Eso no cambió con la caída: ${p100(nAntes)} en ${etiquetaPeriodo(antes)} y ${p100(nAhora)} en ${etiquetaPeriodo(ahora)}.`
      : `Pasó de ${p100(nAntes)} en ${etiquetaPeriodo(antes)} a ${p100(nAhora)} en ${etiquetaPeriodo(ahora)}.`
  const maxF = franjas.indexOf(Math.max(...franjas))
  const dias = porDia(t)
  const maxD = dias.indexOf(Math.max(...dias))
  const minD = dias.indexOf(Math.min(...dias))
  return (
    `De ${todos[0]} a ${todos[todos.length - 1]} hubo ${total.toLocaleString('es-AR')} víctimas de homicidio en el departamento Rosario. ` +
    `El ${p100(deNoche(franjas, horas))} de los casos fue entre las 18 y la medianoche, y la franja con más casos es la de ${etiquetaFranja(maxF, horas)}. ${cambio} ` +
    `Por día de la semana la diferencia es menor: el ${h.dias[maxD]} tiene el ${p100(pct(dias[maxD], total))} y el ${h.dias[minD]}, el día con menos, el ${p100(pct(dias[minD], total))}.`
  )
}
