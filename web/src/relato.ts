/**
 * El relato de la página: cada paso resalta unos años del gráfico y dice algo de ellos.
 *
 * Los textos se calculan con los datos (nunca números escritos a mano): si el Observatorio
 * corrige un año, el relato cambia solo. Las afirmaciones que dependen de la forma de la serie
 * ("subió todos los años", "el máximo") se verifican antes de escribirlas.
 * Solo describe lo que muestran los datos: no atribuye causas.
 */
import { comparar, describirPosicion, periodo, porcentaje, variacion, type Anual } from './serie'

export interface Paso {
  cifra: string // el número grande de la tarjeta
  texto: string
  resaltar: number[] // años en color
  anotar: number[] // años con su valor escrito
  flecha?: [number, number] // de un año a otro, con la variación
}

export interface Banda {
  desde: number
  hasta: number
  min: number
  max: number
}

/** El rango de 2014–2019: la referencia que queda dibujada en todo el relato. */
export function bandaInicial(serie: Anual[]): Banda | null {
  const tramo = serie.filter((s) => s.anio >= 2014 && s.anio <= 2019)
  if (tramo.length < 2) return null
  const vals = tramo.map((s) => s.victimas)
  return {
    desde: tramo[0].anio,
    hasta: tramo[tramo.length - 1].anio,
    min: Math.min(...vals),
    max: Math.max(...vals),
  }
}

function valor(serie: Anual[], anio: number): number | undefined {
  return serie.find((s) => s.anio === anio)?.victimas
}

function entre(serie: Anual[], desde: number, hasta: number): Anual[] {
  return serie.filter((s) => s.anio >= desde && s.anio <= hasta)
}

const anios = (tramo: Anual[]) => tramo.map((s) => s.anio)
const n = (v: number) => v.toLocaleString('es-AR')

export function subeTodosLosAnios(tramo: Anual[]): boolean {
  return tramo.every((s, i) => i === 0 || s.victimas > tramo[i - 1].victimas)
}

export function pasos(serie: Anual[], hastaMes: number): Paso[] {
  const c = comparar(serie)
  const resultado: Paso[] = []
  const per = periodo(hastaMes)

  const inicio = entre(serie, 2014, 2019)
  if (inicio.length > 1) {
    const vals = inicio.map((s) => s.victimas)
    resultado.push({
      cifra: `${n(Math.min(...vals))} a ${n(Math.max(...vals))}`,
      texto: `Entre ${inicio[0].anio} y ${inicio[inicio.length - 1].anio}, de ${per} hubo entre ${n(Math.min(...vals))} y ${n(Math.max(...vals))} víctimas de homicidio por año en el departamento Rosario. Esa franja queda marcada en el gráfico.`,
      resaltar: [],
      anotar: [],
    })
  }

  const suba = entre(serie, 2019, 2022)
  if (suba.length > 1) {
    const ultimo = suba[suba.length - 1]
    const esPico = ultimo.anio === c.pico.anio
    const verbo = subeTodosLosAnios(suba) ? 'subió todos los años' : 'creció'
    resultado.push({
      cifra: n(ultimo.victimas),
      texto: `Desde ${suba[0].anio} ${verbo}: de ${n(suba[0].victimas)} a ${n(ultimo.victimas)} en ${ultimo.anio}${esPico ? ', el máximo de la serie' : ''}.`,
      resaltar: anios(suba),
      anotar: [suba[0].anio, ultimo.anio],
    })
  }

  const v2022 = valor(serie, 2022)
  const v2023 = valor(serie, 2023)
  if (v2022 !== undefined && v2023 !== undefined) {
    const puesto = serie.filter((s) => s.victimas > v2023).length + 1
    resultado.push({
      cifra: n(v2023),
      texto: `En 2023 fueron ${n(v2023)} (${porcentaje(variacion(v2022, v2023))} contra 2022)${puesto === 2 ? ': el segundo año más alto' : ''}.`,
      resaltar: [2023],
      anotar: [2022, 2023],
    })
  }

  const v2024 = valor(serie, 2024)
  if (v2023 !== undefined && v2024 !== undefined) {
    const debajo = bandaInicial(serie)
    const bajoRango = debajo && v2024 < debajo.min ? ', muy por debajo de la franja de 2014–2019' : ''
    resultado.push({
      cifra: porcentaje(variacion(v2023, v2024)),
      texto: `En 2024 cayeron a ${n(v2024)}: ${porcentaje(variacion(v2023, v2024))} en un solo año${bajoRango}.`,
      resaltar: [2024],
      anotar: [2023, 2024],
      flecha: [2023, 2024],
    })
  }

  // Un paso por cada año después de 2024, hasta el actual.
  for (const s of serie.filter((x) => x.anio > 2024)) {
    const anterior = valor(serie, s.anio - 1)!
    if (s.anio === c.actual.anio) {
      const empates = c.enMinimo.filter((a) => a !== s.anio)
      resultado.push({
        cifra: n(s.victimas),
        texto: `En ${s.anio} van ${n(s.victimas)} (${porcentaje(variacion(anterior, s.victimas))} contra ${s.anio - 1}). ${describirPosicion(c)}`,
        resaltar: [...empates, s.anio],
        anotar: [...empates, s.anio],
      })
    } else {
      resultado.push({
        cifra: n(s.victimas),
        texto: `En ${s.anio} hubo ${n(s.victimas)}, ${porcentaje(variacion(anterior, s.victimas))} contra ${s.anio - 1}.`,
        resaltar: [s.anio],
        anotar: [s.anio - 1, s.anio],
      })
    }
  }
  return resultado
}
