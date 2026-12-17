import { describe, expect, it } from 'vitest'
import {
  comparar,
  describirPosicion,
  leerMensual,
  mesCorto,
  periodo,
  porcentaje,
  serieAnual,
  variacion,
  type Resumen,
} from './serie'

const RESUMEN: Resumen = {
  alcance: 'departamento',
  anio: 2026,
  hasta_mes: 11,
  acumulado: 87,
  total_mes: 9,
  serie_enero_mes: { '2022': 264, '2023': 242, '2024': 87, '2025': 104, '2026': 87 },
  fuente: { pagina: 'p', pdf: 'x.pdf' },
}

describe('serie mensual', () => {
  it('lee el CSV, filtra el alcance y ordena', () => {
    const csv = [
      'alcance,anio,mes,victimas,infografia',
      'departamento,2026,1,9,2026-11',
      'ciudad,2025,1,3,2025-04',
      'departamento,2025,12,11,2026-11',
    ].join('\n')
    expect(leerMensual(csv)).toEqual([
      { anio: 2025, mes: 12, victimas: 11, infografia: '2026-11' },
      { anio: 2026, mes: 1, victimas: 9, infografia: '2026-11' },
    ])
  })
})

describe('textos', () => {
  it('periodo y meses', () => {
    expect(periodo(1)).toBe('enero')
    expect(periodo(11)).toBe('enero a noviembre')
    expect(mesCorto(2026, 9)).toBe('sep. 2026')
  })

  it('porcentajes con signo menos tipográfico', () => {
    expect(variacion(104, 87)).toBe(-16)
    expect(porcentaje(-16)).toBe('−16\u00a0%')
    expect(porcentaje(5)).toBe('+5\u00a0%')
    expect(porcentaje(0)).toBe('igual')
  })
})

describe('comparar', () => {
  it('con los datos reales de noviembre de 2026: empata el mínimo con 2024', () => {
    const c = comparar(serieAnual(RESUMEN))
    expect(c.actual).toEqual({ anio: 2026, victimas: 87 })
    expect(c.anterior).toEqual({ anio: 2025, victimas: 104 })
    expect(c.pico).toEqual({ anio: 2022, victimas: 264 })
    expect(c.enMinimo).toEqual([2024, 2026])
    expect(describirPosicion(c)).toBe('Es la cifra más baja desde 2014, igual que en 2024.')
  })

  it('mínimo sin empate', () => {
    const c = comparar([
      { anio: 2024, victimas: 90 },
      { anio: 2025, victimas: 80 },
    ])
    expect(describirPosicion(c)).toBe('Es la cifra más baja desde 2014.')
  })

  it('cuando no es el mínimo, cuenta cuántos años tuvieron menos', () => {
    const c = comparar([
      { anio: 2023, victimas: 50 },
      { anio: 2024, victimas: 60 },
      { anio: 2025, victimas: 70 },
    ])
    expect(c.menores).toBe(2)
    expect(describirPosicion(c)).toBe('2 años desde 2014 tuvieron menos.')
  })
})
