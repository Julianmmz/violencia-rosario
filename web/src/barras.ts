/**
 * Gráfico de barras en SVG, sin librerías (mismo criterio que el gráfico del río).
 *
 * - Una sola serie, un solo color. Barras finas (48 px como máximo) con 2 px de aire como mínimo y la punta redondeada (4 px),
 *   apoyadas en la línea de base.
 * - Etiquetas directas solo en las barras marcadas (la última y el pico), nunca en todas.
 * - Hover, toque y teclado: la barra activa se resalta y un tooltip muestra su detalle.
 */

const SVG = 'http://www.w3.org/2000/svg'
const PAD = { left: 36, right: 8, top: 22, bottom: 26 }
const RADIO = 4
const AIRE = 2
const ANCHO_MAXIMO = 48 // columnas finas aunque haya pocas
const ANCHO_ETIQUETA = 46 // píxeles mínimos entre etiquetas del eje X

export interface Barra {
  valor: number
  eje: string // etiqueta del eje X
  titulo: string // título del tooltip
  detalle: [string, string][]
  etiquetada?: boolean // muestra su valor arriba
}

function el<K extends keyof SVGElementTagNameMap>(
  name: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, name)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  return node
}

/** Paso "redondo" de la grilla (1, 2, 5, 10, 20, 50…) para tener unas `lineas` líneas. */
export function pasoGrilla(maximo: number, lineas = 4): number {
  if (maximo <= 0) return 1
  const crudo = maximo / lineas
  const base = 10 ** Math.floor(Math.log10(crudo))
  return [1, 2, 5, 10].map((m) => m * base).find((p) => p >= crudo) ?? 10 * base
}

/** Cada cuántas barras poner etiqueta en el eje para que no se pisen. */
export function pasoEtiquetas(anchoPlot: number, barras: number, divisores = [1, 2, 3, 4, 6, 12]): number {
  const porBarra = anchoPlot / Math.max(barras, 1)
  return divisores.find((p) => porBarra * p >= ANCHO_ETIQUETA) ?? barras
}

/** Camino de una barra con las esquinas de arriba redondeadas. */
export function caminoBarra(x: number, y: number, w: number, h: number): string {
  const r = Math.max(0, Math.min(RADIO, w / 2, h))
  return [
    `M${x},${y + h}`,
    `V${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    `H${x + w - r}`,
    `Q${x + w},${y} ${x + w},${y + r}`,
    `V${y + h}`,
    'Z',
  ].join(' ')
}

export function dibujarBarras(
  contenedor: HTMLElement,
  barras: Barra[],
  alto: number,
  opciones: { aria: string; divisores?: number[]; desplazarEtiquetas?: number },
): void {
  const ancho = Math.max(contenedor.clientWidth, 280)
  const plotW = ancho - PAD.left - PAD.right
  const plotH = alto - PAD.top - PAD.bottom
  const maximo = Math.max(...barras.map((b) => b.valor), 1)
  const paso = pasoGrilla(maximo)
  const yMax = Math.ceil(maximo / paso) * paso
  const banda = plotW / barras.length
  const w = Math.max(Math.min(banda - AIRE, ANCHO_MAXIMO), 1)
  const x = (i: number) => PAD.left + i * banda + (banda - w) / 2
  const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH

  const svg = el('svg', { viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto, role: 'img' })
  svg.setAttribute('aria-label', opciones.aria)

  for (let v = 0; v <= yMax; v += paso) {
    svg.append(el('line', { x1: PAD.left, x2: PAD.left + plotW, y1: y(v), y2: y(v), class: 'grilla' }))
    const t = el('text', { x: PAD.left - 8, y: y(v) + 4, class: 'eje', 'text-anchor': 'end' })
    t.textContent = v.toLocaleString('es-AR')
    svg.append(t)
  }

  const cadaCuantas = pasoEtiquetas(plotW, barras.length, opciones.divisores)
  const desplazar = opciones.desplazarEtiquetas ?? 0
  const rects: SVGPathElement[] = []
  const etiquetas: SVGElement[] = []
  barras.forEach((b, i) => {
    const p = el('path', { d: caminoBarra(x(i), y(b.valor), w, y(0) - y(b.valor)), class: 'columna' })
    rects.push(p)
    svg.append(p)
    if ((i + desplazar) % cadaCuantas === 0) {
      const t = el('text', { x: x(i) + w / 2, y: alto - 8, class: 'eje', 'text-anchor': 'middle' })
      t.textContent = b.eje
      svg.append(t)
    }
    if (b.etiquetada) {
      const t = el('text', {
        x: x(i) + w / 2,
        y: y(b.valor) - 6,
        class: 'valor-columna',
        'text-anchor': 'middle',
      })
      t.textContent = b.valor.toLocaleString('es-AR')
      etiquetas.push(t)
    }
  })
  svg.append(el('line', { x1: PAD.left, x2: PAD.left + plotW, y1: y(0), y2: y(0), class: 'base' }))
  svg.append(...etiquetas)

  // Zona de interacción: más grande que las barras (toda la altura del gráfico).
  const zona = el('rect', {
    x: PAD.left,
    y: PAD.top,
    width: plotW,
    height: plotH,
    class: 'zona',
    tabindex: 0,
  })
  zona.setAttribute('aria-label', 'Recorrer las barras con las flechas')
  svg.append(zona)

  const tooltip = document.createElement('div')
  tooltip.className = 'tooltip'
  tooltip.hidden = true

  let actual = barras.length - 1
  const mostrar = (i: number) => {
    actual = Math.max(0, Math.min(barras.length - 1, i))
    rects.forEach((r, j) => r.classList.toggle('activa', j === actual))
    const b = barras[actual]
    const titulo = document.createElement('strong')
    titulo.textContent = b.titulo
    const lista = document.createElement('dl')
    for (const [k, v] of b.detalle) {
      const dt = document.createElement('dt')
      dt.textContent = k
      const dd = document.createElement('dd')
      dd.textContent = v
      lista.append(dt, dd)
    }
    tooltip.replaceChildren(titulo, lista)
    tooltip.hidden = false
    const centro = x(actual) + w / 2
    const izquierda = centro > ancho / 2
    tooltip.style.left = izquierda ? '' : `${centro + 12}px`
    tooltip.style.right = izquierda ? `${ancho - centro + 12}px` : ''
  }
  const ocultar = () => {
    rects.forEach((r) => r.classList.remove('activa'))
    tooltip.hidden = true
  }
  const seguir = (e: PointerEvent) => {
    const caja = svg.getBoundingClientRect()
    const px = ((e.clientX - caja.left) / caja.width) * ancho
    mostrar(Math.floor((px - PAD.left) / banda))
  }
  zona.addEventListener('pointerdown', seguir)
  zona.addEventListener('pointermove', seguir)
  zona.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') ocultar()
  })
  zona.addEventListener('focus', () => mostrar(actual))
  zona.addEventListener('blur', ocultar)
  zona.addEventListener('keydown', (e) => {
    const saltos: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -1e9, End: 1e9 }
    if (e.key in saltos) {
      e.preventDefault()
      mostrar(actual + saltos[e.key])
    } else if (e.key === 'Escape') ocultar()
  })

  contenedor.replaceChildren(svg, tooltip)
}
