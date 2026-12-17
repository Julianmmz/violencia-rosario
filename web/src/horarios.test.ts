import { describe, expect, it } from 'vitest'
import {
  deNoche,
  etiquetaFranja,
  periodos,
  porDia,
  porFranja,
  tabla,
  textoHorarios,
  type Horarios,
} from './horarios'

const vacia = () => Array.from({ length: 7 }, () => Array<number>(8).fill(0))

function datos(noche: number[], dia: number[]): Horarios {
  const victimas: Record<string, number[][]> = {}
  noche.forEach((n, i) => {
    const t = vacia()
    t[5][7] = n // sábado, 21–24 h
    t[0][3] = dia[i] // lunes, 9–12 h
    victimas[String(2018 + i)] = t
  })
  return {
    alcance: 'departamento Rosario',
    horas_por_franja: 3,
    dias: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
    victimas,
    sin_horario: {},
    fuente: { nombre: '', url: '', sha256: '', licencia: '' },
  }
}

describe('horarios', () => {
  it('periodos: los dos últimos años contra los cuatro anteriores', () => {
    const [a, b] = periodos(datos([1, 1, 1, 1, 1, 1, 1], [0, 0, 0, 0, 0, 0, 0]))
    expect([a.desde, a.hasta, b.desde, b.hasta]).toEqual([2019, 2022, 2023, 2024])
  })

  it('suma tablas, franjas y días', () => {
    const h = datos([3, 1], [1, 0])
    const t = tabla(h, ['2018', '2019'])
    expect(porFranja(t)[7]).toBe(4)
    expect(porDia(t)).toEqual([1, 0, 0, 0, 0, 4, 0])
    expect(deNoche(porFranja(t), 3)).toBe(80)
    expect(etiquetaFranja(7, 3)).toBe('21–24 h')
  })

  it('el texto dice "no cambió" solo si la parte nocturna se mantiene', () => {
    const igual = textoHorarios(datos([8, 8, 8, 8, 8, 8], [2, 2, 2, 2, 2, 2]))
    expect(igual).toContain('El 80\u00a0% de los casos fue entre las 18 y la medianoche')
    expect(igual).toContain('no cambió')
    expect(igual).toContain('el sábado tiene')
    const distinto = textoHorarios(datos([8, 8, 8, 8, 2, 2], [2, 2, 2, 2, 8, 8]))
    expect(distinto).toContain('Pasó de 80\u00a0% en 2018–2021 a 20\u00a0% en 2022–2023.')
  })
})
