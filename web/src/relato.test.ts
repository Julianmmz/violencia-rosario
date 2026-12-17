import { describe, expect, it } from 'vitest'
import { bandaInicial, pasos, subeTodosLosAnios } from './relato'
import type { Anual } from './serie'

// Serie enero–noviembre de la infografía del OSP de noviembre de 2026.
const VALORES = [230, 214, 172, 149, 185, 153, 194, 226, 264, 242, 87, 104, 87]
const SERIE: Anual[] = VALORES.map((victimas, i) => ({ anio: 2014 + i, victimas }))

describe('relato con los datos reales', () => {
  const p = pasos(SERIE, 11)

  it('tiene un paso por tramo y uno por año desde 2025', () => {
    expect(p).toHaveLength(6)
  })

  it('dice lo que muestran los datos', () => {
    expect(p[0].texto).toBe(
      'Entre 2014 y 2019, de enero a noviembre hubo entre 149 y 230 víctimas de homicidio por año en el departamento Rosario. Esa franja queda marcada en el gráfico.',
    )
    expect(p[1].texto).toBe('Desde 2019 subió todos los años: de 153 a 264 en 2022, el máximo de la serie.')
    expect(p[2].texto).toBe('En 2023 fueron 242 (−8\u00a0% contra 2022): el segundo año más alto.')
    expect(p[3].texto).toBe(
      'En 2024 cayeron a 87: −64\u00a0% en un solo año, muy por debajo de la franja de 2014–2019.',
    )
    expect(p[4].texto).toBe('En 2025 hubo 104, +20\u00a0% contra 2024.')
    expect(p[5].texto).toBe(
      'En 2026 van 87 (−16\u00a0% contra 2025). Es la cifra más baja desde 2014, igual que en 2024.',
    )
  })

  it('cifras de las tarjetas, franja de referencia y flecha de la caída', () => {
    expect(p.map((x) => x.cifra)).toEqual(['149 a 230', '264', '242', '−64\u00a0%', '104', '87'])
    expect(bandaInicial(SERIE)).toEqual({ desde: 2014, hasta: 2019, min: 149, max: 230 })
    expect(p[3].flecha).toEqual([2023, 2024])
    expect(p[0].resaltar).toEqual([])
  })

  it('el último paso resalta los dos años empatados', () => {
    expect(p[5].resaltar).toEqual([2024, 2026])
  })
})

describe('afirmaciones verificadas', () => {
  it('si la serie no sube todos los años, no lo dice', () => {
    const otra = SERIE.map((s) => (s.anio === 2021 ? { ...s, victimas: 150 } : s))
    expect(pasos(otra, 11)[1].texto).toMatch(/^Desde 2019 creció/)
    expect(subeTodosLosAnios(otra.slice(5, 9))).toBe(false)
  })

  it('si 2022 deja de ser el máximo, no lo dice', () => {
    const otra = SERIE.map((s) => (s.anio === 2014 ? { ...s, victimas: 300 } : s))
    expect(pasos(otra, 11)[1].texto).not.toContain('máximo')
  })
})
