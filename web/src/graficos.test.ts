import { describe, expect, it } from 'vitest'
import { grilla } from './graficos'

describe('grilla de puntos', () => {
  it('llena las filas de izquierda a derecha', () => {
    expect(grilla(5, 2)).toEqual([
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [0, 2],
    ])
  })

  it('un punto por víctima', () => {
    expect(grilla(264, 24)).toHaveLength(264)
  })
})
