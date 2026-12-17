import { describe, expect, it } from 'vitest'
import {
  centroEtiqueta,
  compararDistritos,
  enAnillo,
  proyectar,
  puntoEtiqueta,
  textoDistritos,
  type Conteos,
} from './zonas'

const base = (victimas: Conteos['victimas']): Conteos => ({
  alcance: 'ciudad de Rosario',
  distritos: ['Norte', 'Sur'],
  victimas,
  fuente: {
    victimas: { nombre: '', url: '', sha256: '', licencia: '' },
    limites: { nombre: '', url: '', bajado: '' },
  },
})

describe('compararDistritos', () => {
  it('compara el año con más víctimas contra el último', () => {
    const c = compararDistritos(
      base({
        '2021': { Norte: 5, Sur: 5, sin_ubicar: 0 },
        '2022': { Norte: 20, Sur: 10, sin_ubicar: 1 },
        '2025': { Norte: 5, Sur: 12, sin_ubicar: 0 },
      }),
    )
    expect([c.antes, c.ahora, c.totalAntes, c.totalAhora]).toEqual([2022, 2025, 31, 17])
    expect(c.filas.map((f) => f.distrito)).toEqual(['Norte', 'Sur'])
    expect(c.bajaron).toBe(1)
    expect(textoDistritos(c)).toContain('Bajó en uno de los dos distritos.')
    expect(textoDistritos(c)).toContain('en el Norte: de 20 a 5')
  })

  it('dice "en los N distritos" solo si bajó en todos', () => {
    const c = compararDistritos(
      base({ '2022': { Norte: 20, Sur: 10, sin_ubicar: 0 }, '2025': { Norte: 5, Sur: 2, sin_ubicar: 0 } }),
    )
    expect(textoDistritos(c)).toContain('Bajó en los dos distritos.')
  })
})

describe('geometría', () => {
  it('proyectar achica x por el coseno de la latitud', () => {
    const p = proyectar({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { nombre: 'A' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [10, 60],
                [20, 60],
                [10, 60],
              ],
            ],
          },
        },
      ],
    })
    const [x, y] = p.features[0].geometry.coordinates[0][1]
    expect(x).toBeCloseTo(10)
    expect(y).toBe(60)
  })

  it('centroEtiqueta da el centroide', () => {
    expect(
      centroEtiqueta([
        [0, 0],
        [4, 0],
        [4, 2],
        [0, 2],
        [0, 0],
      ]),
    ).toEqual([2, 1])
  })
})

describe('puntoEtiqueta', () => {
  it('en una L queda adentro y lejos del borde', () => {
    // L: brazo horizontal abajo (0–10 × 0–2) y vertical a la izquierda (0–2 × 0–10).
    const L = [
      [0, 0],
      [10, 0],
      [10, 2],
      [2, 2],
      [2, 10],
      [0, 10],
      [0, 0],
    ]
    const [x, y] = puntoEtiqueta(L)
    expect(enAnillo(x, y, L)).toBe(true)
    expect(Math.min(x, y)).toBeGreaterThan(0.5)
  })
})
