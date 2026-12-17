/** Robos por año (SNIC). Los textos se calculan con los datos. */
import { porcentaje, variacion } from './serie'

export interface Robos {
  alcance: string
  delito: string
  rosario: Record<string, { hechos: number; tasa: number }>
  pais: Record<string, number>
  fuente: { nombre: string; url: string; sha256: string; licencia: string }
}

export interface AnioRobos {
  anio: number
  hechos: number
  tasa: number
}

export function serieRobos(r: Robos): AnioRobos[] {
  return Object.entries(r.rosario)
    .map(([a, v]) => ({ anio: Number(a), ...v }))
    .sort((a, b) => a.anio - b.anio)
}

export function textoRobos(r: Robos): string {
  const s = serieRobos(r)
  const u = s[s.length - 1]
  const prev = s[s.length - 2]
  const pico = s.slice(0, -1).reduce((a, b) => (b.hechos > a.hechos ? b : a))
  const n = (v: number) => v.toLocaleString('es-AR')
  let menor: string
  const anterioresMenores = s.slice(0, -1).filter((a) => a.hechos <= u.hechos)
  if (anterioresMenores.length === 0)
    menor = `Es la cifra más baja desde ${s[0].anio}, cuando empieza la serie.`
  else {
    const ultimo = anterioresMenores[anterioresMenores.length - 1]
    menor =
      ultimo.anio === prev.anio
        ? ''
        : `Hay que ir hasta ${ultimo.anio} para encontrar un año con menos (${n(ultimo.hechos)}).`
  }
  const vR = variacion(prev.hechos, u.hechos)
  const vP = variacion(r.pais[String(prev.anio)], r.pais[String(u.anio)])
  let pais: string
  if (vP < 0 && vR < 0)
    pais = `En todo el país bajaron ${porcentaje(vP).slice(1)} el mismo año: la caída no es solo de Rosario${vR < vP ? ', aunque acá fue más grande' : ''}.`
  else if (vP >= 0 && vR < 0)
    pais = `En todo el país, en cambio, ${vP === 0 ? 'quedaron igual' : `subieron ${porcentaje(vP).slice(1)}`}.`
  else pais = `En todo el país: ${porcentaje(vP)}.`
  return [
    `En ${u.anio} se registraron ${n(u.hechos)} robos en el departamento Rosario: ${porcentaje(vR)} contra ${prev.anio} y ${porcentaje(variacion(pico.hechos, u.hechos))} contra ${pico.anio}, el año con más.`,
    menor,
    pais,
  ]
    .filter(Boolean)
    .join(' ')
}
