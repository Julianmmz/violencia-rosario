/**
 * Gráficos con Observable Plot. Los colores son variables CSS (cambian con el tema sin redibujar).
 *
 * - Acento: lo que el relato está contando. Gris: el contexto. Una sola serie: no hace falta leyenda.
 * - Columnas con la punta redondeada (4 px) apoyadas en la base; etiquetas solo en los años anotados.
 * - Tooltip al pasar el mouse o tocar (Plot.tip). Las tablas de abajo tienen todos los valores.
 */
import * as Plot from '@observablehq/plot'
import type { Banda, Paso } from './relato'
import { mesLargo, nombreMes, porcentaje, variacion, type Anual, type Mes } from './serie'
import { puntoEtiqueta, type FilaDistrito, type Limites } from './zonas'

const ESTILO = {
  background: 'transparent',
  color: 'var(--tenue)',
  fontFamily: 'inherit',
  fontSize: '13px',
  overflow: 'visible',
}

const n = (v: number) => v.toLocaleString('es-AR')

export function graficoAnual(
  serie: Anual[],
  paso: Paso | undefined,
  banda: Banda | null,
  ancho: number,
  alto: number,
  titulo: string,
): SVGSVGElement | HTMLElement {
  const resaltar = paso?.resaltar ?? []
  const anotar = paso?.anotar ?? []
  const color = (d: Anual) => (resaltar.includes(d.anio) ? 'var(--acento)' : 'var(--contexto)')
  const angosto = ancho < 480
  const ultimo = serie[serie.length - 1].anio
  const valor = (a: number) => serie.find((d) => d.anio === a)?.victimas ?? 0
  const marcas: Plot.Markish[] = []

  // Franja de referencia: el rango de 2014–2019, detrás de las columnas. En pantallas
  // angostas la etiqueta choca con las de los años; ahí la explica el primer paso.
  if (banda) {
    marcas.push(
      Plot.rectY([banda], { y1: 'min', y2: 'max', fill: 'var(--acento)', fillOpacity: 0.09 }),
      Plot.ruleY([banda.min, banda.max], {
        stroke: 'var(--acento)',
        strokeOpacity: 0.35,
        strokeDasharray: '4 4',
      }),
    )
  }
  if (banda && ancho >= 560) {
    marcas.push(
      Plot.text([banda], {
        y: 'max',
        frameAnchor: 'right',
        textAnchor: 'end',
        dy: -8,
        text: () => `Franja ${banda.desde}–${banda.hasta}`,
        fill: 'var(--tenue)',
        fontSize: 12,
        stroke: 'var(--fondo)',
        strokeWidth: 4,
        paintOrder: 'stroke',
      }),
    )
  }

  marcas.push(
    Plot.barY(serie, { x: 'anio', y: 'victimas', fill: color, ry2: 4 }),
    Plot.ruleY([0], { stroke: 'var(--eje)' }),
    Plot.text(
      serie.filter((d) => anotar.includes(d.anio)),
      {
        x: 'anio',
        y: 'victimas',
        text: (d: Anual) => n(d.victimas),
        dy: -10,
        fill: 'var(--tinta)',
        fontWeight: 700,
        fontSize: 15,
        stroke: 'var(--fondo)',
        strokeWidth: 4,
        paintOrder: 'stroke',
      },
    ),
  )

  // Flecha de la caída: del año de antes al de después, con la variación al lado.
  if (paso?.flecha) {
    const [a, b] = paso.flecha
    marcas.push(
      Plot.arrow([{}], {
        x1: () => a,
        y1: () => valor(a) * 0.98,
        x2: () => b,
        y2: () => valor(b) + 18,
        stroke: 'var(--acento)',
        strokeWidth: 2.5,
        bend: true,
        headLength: 10,
      }),
      Plot.text([{}], {
        x: () => b,
        y: () => (valor(a) + valor(b)) / 2,
        text: () => porcentaje(variacion(valor(a), valor(b))),
        dx: 14,
        textAnchor: 'start',
        fill: 'var(--acento)',
        fontWeight: 800,
        fontSize: angosto ? 18 : 24,
        stroke: 'var(--fondo)',
        strokeWidth: 5,
        paintOrder: 'stroke',
      }),
    )
  }

  marcas.push(
    Plot.tip(
      serie,
      Plot.pointerX({
        x: 'anio',
        y: 'victimas',
        title: (d: Anual) => {
          const i = serie.indexOf(d)
          const contra =
            i > 0
              ? `\n${porcentaje(variacion(serie[i - 1].victimas, d.victimas))} contra ${serie[i - 1].anio}`
              : ''
          return `${d.anio}: ${n(d.victimas)} víctimas${contra}`
        },
      }),
    ),
  )

  return Plot.plot({
    width: ancho,
    height: alto,
    marginLeft: 36,
    marginTop: 28,
    style: ESTILO,
    ariaLabel: titulo,
    x: {
      type: 'band',
      label: null,
      padding: 0.18,
      tickSize: 0,
      tickFormat: (a: number) => (angosto && a % 3 !== 2014 % 3 && a !== ultimo ? '' : String(a)),
    },
    y: { label: null, grid: true, nice: true, ticks: 5, tickSize: 0, tickFormat: (v: number) => n(v) },
    marks: marcas,
  })
}

/** Posiciones de una grilla de puntos: de izquierda a derecha y de arriba abajo. */
export function grilla(cantidad: number, columnas: number): [number, number][] {
  return Array.from({ length: cantidad }, (_, i) => [i % columnas, Math.floor(i / columnas)])
}

/** Un punto por víctima. Las filas se completan de a `columnas`; el alto depende de la cantidad. */
export function puntos(
  cantidad: number,
  columnas: number,
  ancho: number,
  clase: string,
  aria: string,
): SVGSVGElement {
  const SVG = 'http://www.w3.org/2000/svg'
  const paso = ancho / columnas
  const r = paso * 0.36
  const filas = Math.ceil(cantidad / columnas)
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', `0 0 ${ancho} ${filas * paso}`)
  svg.setAttribute('width', String(ancho))
  svg.setAttribute('height', String(filas * paso))
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', aria)
  svg.classList.add('puntos', clase)
  for (const [c, f] of grilla(cantidad, columnas)) {
    const dot = document.createElementNS(SVG, 'circle')
    dot.setAttribute('cx', String(c * paso + paso / 2))
    dot.setAttribute('cy', String(f * paso + paso / 2))
    dot.setAttribute('r', String(r))
    svg.append(dot)
  }
  return svg
}

export function graficoMensual(meses: Mes[], ancho: number, alto: number): SVGSVGElement | HTMLElement {
  const anioActual = meses[meses.length - 1].anio
  const clave = (m: Mes) => `${m.anio}-${String(m.mes).padStart(2, '0')}`
  const porClave = new Map(meses.map((m) => [clave(m), m]))
  const cada = ancho < 480 ? 6 : 3
  return Plot.plot({
    width: ancho,
    height: alto,
    marginLeft: 36,
    marginTop: 16,
    style: ESTILO,
    ariaLabel: `Víctimas de homicidio por mes, de ${mesLargo(meses[0].anio, meses[0].mes)} a ${mesLargo(anioActual, meses[meses.length - 1].mes)}. En color, ${anioActual}.`,
    x: {
      type: 'band',
      label: null,
      padding: 0.15,
      tickSize: 0,
      domain: meses.map(clave),
      tickFormat: (k: string) => {
        const m = porClave.get(k)!
        if (m.mes === 1) return String(m.anio)
        return (m.mes - 1) % cada === 0 ? nombreMes(m.mes).slice(0, 3) : ''
      },
    },
    y: { label: null, grid: true, nice: true, ticks: 4, tickSize: 0 },
    marks: [
      Plot.barY(meses, {
        x: clave,
        y: 'victimas',
        fill: (m: Mes) => (m.anio === anioActual ? 'var(--acento)' : 'var(--contexto)'),
        ry2: 3,
      }),
      Plot.ruleY([0], { stroke: 'var(--eje)' }),
      Plot.tip(
        meses,
        Plot.pointerX({
          x: clave,
          y: 'victimas',
          title: (m: Mes) => `${mesLargo(m.anio, m.mes)}: ${n(m.victimas)} víctimas`,
        }),
      ),
    ],
  })
}

/**
 * Mapa de distritos de un año: más intenso, más víctimas. Los dos mapas que se comparan usan el
 * mismo máximo, así un tono significa lo mismo en los dos. Cada distrito lleva su número.
 */
export function mapaDistritos(
  geo: Limites,
  valores: Record<string, number>,
  maximo: number,
  ancho: number,
  titulo: string,
): SVGSVGElement | HTMLElement {
  const datos = geo.features.map((f) => {
    const [x, y] = puntoEtiqueta(f.geometry.coordinates[0])
    return { f, nombre: f.properties.nombre, valor: valores[f.properties.nombre] ?? 0, x, y }
  })
  const opacidad = (v: number) => 0.08 + 0.82 * (v / maximo)
  const chico = ancho < 280
  return Plot.plot({
    width: ancho,
    height: Math.round(ancho * 1.05),
    margin: 4,
    style: ESTILO,
    ariaLabel: titulo,
    projection: { type: 'reflect-y', domain: geo }, // y = latitud: el norte arriba
    marks: [
      Plot.geo(datos, {
        geometry: (d: (typeof datos)[number]) => d.f,
        fill: 'var(--acento)',
        fillOpacity: (d: (typeof datos)[number]) => opacidad(d.valor),
        stroke: 'var(--fondo)',
        strokeWidth: 1.5,
      }),
      Plot.text(datos, {
        x: 'x',
        y: 'y',
        text: (d: (typeof datos)[number]) => (chico ? n(d.valor) : `${d.nombre}\n${n(d.valor)}`),
        lineHeight: 1.15,
        fontSize: chico ? 13 : 12,
        fontWeight: 600,
        fill: (d: (typeof datos)[number]) => (opacidad(d.valor) > 0.5 ? '#fff' : 'var(--tinta)'),
      }),
      Plot.tip(
        datos,
        Plot.pointer({
          x: 'x',
          y: 'y',
          title: (d: (typeof datos)[number]) => `Distrito ${d.nombre}: ${n(d.valor)} víctimas`,
        }),
      ),
    ],
  })
}

/** Cada distrito, del año de antes (gris) al de ahora (acento), con el cambio en %. */
export function pesasDistritos(
  filas: FilaDistrito[],
  antes: number,
  ahora: number,
  ancho: number,
): SVGSVGElement | HTMLElement {
  return Plot.plot({
    width: ancho,
    height: 40 + filas.length * 38,
    marginLeft: 82,
    marginRight: 56,
    marginTop: 28,
    style: ESTILO,
    ariaLabel: `Víctimas por distrito en ${antes} y en ${ahora}.`,
    x: {
      label: null,
      grid: true,
      ticks: 4,
      tickSize: 0,
      axis: 'top',
      // Lugar a la derecha para la etiqueta del punto más alto.
      domain: [0, Math.max(...filas.map((f) => Math.max(f.antes, f.ahora))) * 1.15],
    },
    y: { label: null, tickSize: 0, domain: filas.map((f) => f.distrito), padding: 0.4 },
    marks: [
      Plot.link(filas, {
        x1: 'antes',
        x2: 'ahora',
        y: 'distrito',
        stroke: 'var(--contexto)',
        strokeWidth: 3,
      }),
      Plot.dot(filas, { x: 'antes', y: 'distrito', r: 6, fill: 'var(--contexto)' }),
      Plot.dot(filas, { x: 'ahora', y: 'distrito', r: 6, fill: 'var(--acento)' }),
      Plot.text(filas, {
        x: 'antes',
        y: 'distrito',
        text: (f: FilaDistrito) => n(f.antes),
        dx: 10,
        textAnchor: 'start',
        fill: 'var(--tenue)',
      }),
      Plot.text(filas, {
        x: 'ahora',
        y: 'distrito',
        text: (f: FilaDistrito) => n(f.ahora),
        dx: -10,
        textAnchor: 'end',
        fill: 'var(--acento)',
        fontWeight: 700,
      }),
      Plot.text(filas, {
        frameAnchor: 'right',
        y: 'distrito',
        text: (f: FilaDistrito) => porcentaje(f.variacion),
        dx: 52,
        textAnchor: 'end',
        fill: 'var(--tinta)',
        fontWeight: 600,
      }),
      Plot.tip(
        filas,
        Plot.pointerY({
          x: 'ahora',
          y: 'distrito',
          title: (f: FilaDistrito) =>
            `Distrito ${f.distrito}: ${n(f.antes)} en ${antes}, ${n(f.ahora)} en ${ahora} (${porcentaje(f.variacion)})`,
        }),
      ),
    ],
  })
}
