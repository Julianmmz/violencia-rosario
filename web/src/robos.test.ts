import { describe, expect, it } from 'vitest'
import { textoRobos, type Robos } from './robos'

function datos(rosario: number[], pais: number[]): Robos {
  const r: Robos = {
    alcance: '',
    delito: '',
    rosario: {},
    pais: {},
    fuente: { nombre: '', url: '', sha256: '', licencia: '' },
  }
  rosario.forEach((v, i) => {
    r.rosario[String(2000 + i)] = { hechos: v, tasa: v / 10 }
    r.pais[String(2000 + i)] = pais[i]
  })
  return r
}

describe('textoRobos', () => {
  it('compara con el año anterior, el pico y el país', () => {
    const t = textoRobos(datos([90, 300, 200, 120], [1000, 1000, 1000, 800]))
    expect(t).toContain('En 2003 se registraron 120 robos')
    expect(t).toContain('−40\u00a0% contra 2002')
    expect(t).toContain('−60\u00a0% contra 2001, el año con más')
    expect(t).toContain('Hay que ir hasta 2000 para encontrar un año con menos (90).')
    expect(t).toContain(
      'En todo el país bajaron 20\u00a0% el mismo año: la caída no es solo de Rosario, aunque acá fue más grande.',
    )
  })

  it('dice si es la más baja de la serie, y si en el país subieron', () => {
    const t = textoRobos(datos([300, 200, 100], [1000, 1000, 1100]))
    expect(t).toContain('Es la cifra más baja desde 2000, cuando empieza la serie.')
    expect(t).toContain('En todo el país, en cambio, subieron 10\u00a0%.')
  })
})
