import { describe, expect, it } from 'vitest'
import { caminoBarra, pasoEtiquetas, pasoGrilla } from './barras'

describe('pasoGrilla', () => {
  it('da pasos redondos', () => {
    expect(pasoGrilla(264)).toBe(100)
    expect(pasoGrilla(21)).toBe(10)
    expect(pasoGrilla(14)).toBe(5)
    expect(pasoGrilla(0)).toBe(1)
  })
})

describe('pasoEtiquetas', () => {
  it('todas si entran; si no, cada 2, 3…', () => {
    expect(pasoEtiquetas(1000, 13)).toBe(1)
    expect(pasoEtiquetas(300, 13)).toBe(2)
    expect(pasoEtiquetas(300, 34, [1, 3, 6, 12])).toBe(6)
  })
})

describe('caminoBarra', () => {
  it('una barra baja no se redondea más que su alto', () => {
    expect(caminoBarra(0, 10, 20, 2)).toContain('Q0,10 2,10')
  })
})
