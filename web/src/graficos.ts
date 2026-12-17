/**
 * Gráficos con Observable Plot. Los colores son variables CSS (cambian con el tema sin redibujar).
 *
 * - Acento: lo que el relato está contando. Gris: el contexto. Una sola serie: no hace falta leyenda.
 * - Columnas con la punta redondeada (4 px) apoyadas en la base; etiquetas solo en los años anotados.
 * - Tooltip al pasar el mouse o tocar (Plot.tip). Las tablas de abajo tienen todos los valores.
 */
import * as Plot from '@observablehq/plot'
import { mesLargo, nombreMes, porcentaje, variacion, type Anual, type Mes } from './serie'

const ESTILO = {
  background: 'transparent',
  color: 'var(--tenue)',
  fontFamily: 'inherit',
  fontSize: '12px',
  overflow: 'visible',
}

const n = (v: number) => v.toLocaleString('es-AR')

export function graficoAnual(
  serie: Anual[],
  resaltar: number[],
  anotar: number[],
  ancho: number,
  alto: number,
  titulo: string,
): SVGSVGElement | HTMLElement {
  const color = (d: Anual) => (resaltar.includes(d.anio) ? 'var(--acento)' : 'var(--contexto)')
  const angosto = ancho < 480
  return Plot.plot({
    width: ancho,
    height: alto,
    marginLeft: 36,
    marginTop: 24,
    style: ESTILO,
    ariaLabel: titulo,
    x: {
      type: 'band',
      label: null,
      padding: 0.18,
      tickSize: 0,
      tickFormat: (a: number) =>
        angosto && a % 3 !== 2014 % 3 && a !== serie[serie.length - 1].anio ? '' : String(a),
    },
    y: { label: null, grid: true, nice: true, ticks: 5, tickSize: 0, tickFormat: (v: number) => n(v) },
    marks: [
      Plot.barY(serie, { x: 'anio', y: 'victimas', fill: color, ry2: 4 }),
      Plot.ruleY([0], { stroke: 'var(--eje)' }),
      Plot.text(
        serie.filter((d) => anotar.includes(d.anio)),
        {
          x: 'anio',
          y: 'victimas',
          text: (d: Anual) => n(d.victimas),
          dy: -9,
          fill: 'var(--tinta)',
          fontWeight: 600,
          fontSize: 13,
          stroke: 'var(--fondo)',
          strokeWidth: 4,
          paintOrder: 'stroke',
        },
      ),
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
    ],
  })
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
