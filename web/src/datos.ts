/**
 * Carga de datos. La web lee los archivos commiteados en el repo, servidos por
 * raw.githubusercontent.com (que permite CORS). En desarrollo, Vite sirve ../data en /data/.
 */
import { leerMensual, type Mes, type Resumen } from './serie'
import type { Horarios } from './horarios'
import type { Robos } from './robos'
import type { Conteos, Limites } from './zonas'

const RAW_BASE = 'https://raw.githubusercontent.com/Julianmmz/violencia-rosario/main/data/'

export const DATA_BASE: string = import.meta.env.VITE_DATA_BASE ?? (import.meta.env.DEV ? '/data/' : RAW_BASE)

async function bajar(ruta: string): Promise<Response> {
  // Los datos cambian una vez por mes: el parámetro cambia cada hora para no quedar con copias viejas.
  const res = await fetch(`${DATA_BASE}${ruta}?t=${Math.floor(Date.now() / 3_600_000)}`)
  if (!res.ok) throw new Error(`${ruta}: HTTP ${res.status}`)
  return res
}

export async function cargarResumen(): Promise<Resumen> {
  return (await (await bajar('resumen.json')).json()) as Resumen
}

export async function cargarMensual(): Promise<Mes[]> {
  return leerMensual(await (await bajar('homicidios_mensuales.csv')).text())
}

export async function cargarZonas(): Promise<[Conteos, Limites]> {
  const [c, l] = await Promise.all([
    bajar('zonas/victimas_por_distrito.json'),
    bajar('zonas/distritos.geojson'),
  ])
  return [(await c.json()) as Conteos, (await l.json()) as Limites]
}

export async function cargarHorarios(): Promise<Horarios> {
  return (await (await bajar('horarios/homicidios_por_horario.json')).json()) as Horarios
}

export async function cargarRobos(): Promise<Robos> {
  return (await (await bajar('robos/robos_anuales.json')).json()) as Robos
}
