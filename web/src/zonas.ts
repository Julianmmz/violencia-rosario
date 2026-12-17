/**
 * Víctimas por distrito de la ciudad (SNIC), para el mapa. Los textos se calculan con los datos,
 * como en el relato: "bajó en todos" se escribe solo si es cierto.
 */
import { porcentaje, variacion } from './serie'

export interface Conteos {
  alcance: string
  distritos: string[]
  victimas: Record<string, Record<string, number>>
  fuente: {
    victimas: { nombre: string; url: string; sha256: string; licencia: string }
    limites: { nombre: string; url: string; bajado: string }
  }
}

type Anillo = number[][]
export interface Limites {
  type: 'FeatureCollection'
  features: {
    type: 'Feature'
    properties: { nombre: string }
    geometry: { type: 'Polygon'; coordinates: Anillo[] }
  }[]
}

export interface FilaDistrito {
  distrito: string
  antes: number
  ahora: number
  variacion: number
}

export interface Comparacion {
  antes: number // año
  ahora: number
  totalAntes: number
  totalAhora: number
  filas: FilaDistrito[] // de más víctimas a menos en el año de antes
  bajaron: number
}

const total = (fila: Record<string, number>) => Object.values(fila).reduce((a, b) => a + b, 0)

/** El año con más víctimas en la ciudad contra el último publicado. */
export function compararDistritos(c: Conteos): Comparacion {
  const anios = Object.keys(c.victimas)
    .map(Number)
    .sort((a, b) => a - b)
  if (anios.length < 2) throw new Error('hacen falta al menos dos años')
  const ahora = anios[anios.length - 1]
  const antes = anios.slice(0, -1).reduce((a, b) => (total(c.victimas[b]) > total(c.victimas[a]) ? b : a))
  const filas = c.distritos
    .map((d) => {
      const a = c.victimas[antes][d] ?? 0
      const h = c.victimas[ahora][d] ?? 0
      return { distrito: d, antes: a, ahora: h, variacion: variacion(a, h) }
    })
    .sort((x, y) => y.antes - x.antes)
  return {
    antes,
    ahora,
    totalAntes: total(c.victimas[antes]),
    totalAhora: total(c.victimas[ahora]),
    filas,
    bajaron: filas.filter((f) => f.ahora < f.antes).length,
  }
}

const NUMEROS = ['ninguno', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve']
const enLetras = (v: number) => NUMEROS[v] ?? String(v)

export function textoDistritos(c: Comparacion): string {
  const cant = c.filas.length
  const donde =
    c.bajaron === cant
      ? `Bajó en los ${enLetras(cant)} distritos.`
      : `Bajó en ${enLetras(c.bajaron)} de los ${enLetras(cant)} distritos.`
  const mayor = c.filas.reduce((a, b) => (b.antes - b.ahora > a.antes - a.ahora ? b : a))
  return (
    `En ${c.ahora} hubo ${c.totalAhora.toLocaleString('es-AR')} víctimas de homicidio en la ciudad de Rosario, ` +
    `${porcentaje(variacion(c.totalAntes, c.totalAhora))} contra ${c.antes}, el año con más. ${donde} ` +
    `Donde más bajó fue en el ${mayor.distrito}: de ${mayor.antes} a ${mayor.ahora}.`
  )
}

/**
 * Proyección plana para una ciudad: x = lon · cos(lat media), y = lat. A esta escala la
 * diferencia con Mercator no se ve, y en el plano no importa el sentido de los anillos.
 */
export function proyectar(geo: Limites): Limites {
  const lats = geo.features.flatMap((f) => f.geometry.coordinates.flatMap((a) => a.map((p) => p[1])))
  const k = Math.cos((((Math.min(...lats) + Math.max(...lats)) / 2) * Math.PI) / 180)
  return {
    ...geo,
    features: geo.features.map((f) => ({
      ...f,
      geometry: {
        ...f.geometry,
        coordinates: f.geometry.coordinates.map((a) => a.map(([x, y]) => [x * k, y])),
      },
    })),
  }
}

/** Un punto adentro del polígono para la etiqueta: el centro del recuadro, si cae adentro. */
export function centroEtiqueta(anillo: Anillo): [number, number] {
  const xs = anillo.map((p) => p[0])
  const ys = anillo.map((p) => p[1])
  let area = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < anillo.length - 1; i++) {
    const [x0, y0] = anillo[i]
    const [x1, y1] = anillo[i + 1]
    const c = x0 * y1 - x1 * y0
    area += c
    cx += (x0 + x1) * c
    cy += (y0 + y1) * c
  }
  if (area === 0) return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  return [cx / (3 * area), cy / (3 * area)]
}

function distanciaASegmento(px: number, py: number, a: number[], b: number[]): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2))
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy))
}

export function enAnillo(x: number, y: number, anillo: Anillo): boolean {
  let adentro = false
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i]
    const [xj, yj] = anillo[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) adentro = !adentro
  }
  return adentro
}

/**
 * Dónde poner la etiqueta: el punto de una grilla que queda más lejos del borde. En un distrito
 * con forma de L el centroide puede caer sobre el borde o afuera; este no.
 */
export function puntoEtiqueta(anillo: Anillo, pasos = 40): [number, number] {
  const xs = anillo.map((p) => p[0])
  const ys = anillo.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  let mejor: [number, number] = centroEtiqueta(anillo)
  let distMejor = -1
  for (let i = 0; i <= pasos; i++) {
    for (let j = 0; j <= pasos; j++) {
      const x = x0 + ((x1 - x0) * i) / pasos
      const y = y0 + ((y1 - y0) * j) / pasos
      if (!enAnillo(x, y, anillo)) continue
      let d = Infinity
      for (let k = 0; k < anillo.length - 1; k++)
        d = Math.min(d, distanciaASegmento(x, y, anillo[k], anillo[k + 1]))
      if (d > distMejor) {
        distMejor = d
        mejor = [x, y]
      }
    }
  }
  return mejor
}
