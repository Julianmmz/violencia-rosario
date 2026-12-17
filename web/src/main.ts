import './style.css'
import { dibujarBarras, type Barra } from './barras'
import { cargarMensual, cargarResumen } from './datos'
import {
  comparar,
  describirPosicion,
  mesCorto,
  mesLargo,
  nombreMes,
  periodo,
  porcentaje,
  serieAnual,
  variacion,
  type Anual,
  type Mes,
  type Resumen,
} from './serie'
import { currentTheme, initTheme } from './theme'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

function texto(id: string, valor: string) {
  $(id).textContent = valor
}

function victimas(n: number): string {
  return `${n.toLocaleString('es-AR')} ${n === 1 ? 'víctima' : 'víctimas'}`
}

function botonTema() {
  const oscuro = currentTheme() === 'dark'
  const boton = $('tema')
  boton.textContent = oscuro ? '☀️' : '🌙'
  boton.setAttribute('aria-label', oscuro ? 'Pasar a modo claro' : 'Pasar a modo oscuro')
  boton.title = boton.getAttribute('aria-label')!
}

function filas(cuerpo: string, datos: string[][]) {
  $(cuerpo).replaceChildren(
    ...datos.map((fila) => {
      const tr = document.createElement('tr')
      for (const v of fila) {
        const td = document.createElement('td')
        td.textContent = v
        tr.append(td)
      }
      return tr
    }),
  )
}

function cabecera(r: Resumen, anual: Anual[]) {
  const c = comparar(anual)
  const per = periodo(r.hasta_mes)
  texto('titulo-hoy', `Víctimas de homicidio, ${per} de ${r.anio}`)
  texto('cifra', r.acumulado.toLocaleString('es-AR'))
  texto('fecha', `Departamento Rosario · Infografía del Observatorio de ${mesLargo(r.anio, r.hasta_mes)}`)
  texto('contexto', describirPosicion(c))

  if (c.anterior) {
    texto('anterior-titulo', `Contra ${c.anterior.anio}`)
    texto('anterior', porcentaje(variacion(c.anterior.victimas, c.actual.victimas)))
    texto('anterior-detalle', `${victimas(c.anterior.victimas)} de ${per} de ${c.anterior.anio}`)
  }
  texto('pico-titulo', `Contra el peor año (${c.pico.anio})`)
  texto('pico', porcentaje(variacion(c.pico.victimas, c.actual.victimas)))
  texto('pico-detalle', `${victimas(c.pico.victimas)} de ${per} de ${c.pico.anio}`)
  texto(
    'mes-titulo',
    `${nombreMes(r.hasta_mes)[0].toUpperCase()}${nombreMes(r.hasta_mes).slice(1)} de ${r.anio}`,
  )
  texto('mes', victimas(r.total_mes))
  texto('mes-detalle', 'El último mes publicado')
  const promedio = r.acumulado / r.hasta_mes
  texto('promedio-titulo', `Promedio por mes en ${r.anio}`)
  texto('promedio', promedio.toLocaleString('es-AR', { maximumFractionDigits: 1 }))
  texto(
    'promedio-detalle',
    c.anterior
      ? `En ${c.anterior.anio}: ${(c.anterior.victimas / r.hasta_mes).toLocaleString('es-AR', { maximumFractionDigits: 1 })}`
      : '\u00a0',
  )
  $<HTMLAnchorElement>('fuente-pdf').href = r.fuente.pdf
}

function barrasAnuales(r: Resumen, anual: Anual[]): Barra[] {
  const c = comparar(anual)
  const per = periodo(r.hasta_mes)
  return anual.map((a, i) => {
    const detalle: [string, string][] = [['Víctimas', a.victimas.toLocaleString('es-AR')]]
    if (i > 0)
      detalle.push([`Contra ${anual[i - 1].anio}`, porcentaje(variacion(anual[i - 1].victimas, a.victimas))])
    return {
      valor: a.victimas,
      eje: String(a.anio),
      titulo: `${per[0].toUpperCase()}${per.slice(1)} de ${a.anio}`,
      detalle,
      etiquetada: a === c.pico || a === c.actual,
    }
  })
}

function barrasMensuales(meses: Mes[]): Barra[] {
  const ultimo = meses.length - 1
  return meses.map((m, i) => ({
    valor: m.victimas,
    eje: m.mes === 1 ? String(m.anio) : nombreMes(m.mes).slice(0, 3),
    titulo: `${nombreMes(m.mes)[0].toUpperCase()}${mesLargo(m.anio, m.mes).slice(1)}`,
    detalle: [
      ['Víctimas', m.victimas.toLocaleString('es-AR')],
      ['Infografía', mesCorto(Number(m.infografia.slice(0, 4)), Number(m.infografia.slice(5)))],
    ],
    etiquetada: i === ultimo,
  }))
}

function dibujar(r: Resumen, anual: Anual[], meses: Mes[]) {
  const alto = window.innerWidth < 600 ? 240 : 300
  const c = comparar(anual)
  dibujarBarras($('grafico-anual'), barrasAnuales(r, anual), alto, {
    aria: `Víctimas de homicidio de ${periodo(r.hasta_mes)} de cada año entre ${anual[0].anio} y ${r.anio}. Máximo: ${c.pico.victimas} en ${c.pico.anio}. ${r.anio}: ${r.acumulado}.`,
  })
  if (meses.length) {
    const ultimo = meses[meses.length - 1]
    dibujarBarras($('grafico-mensual'), barrasMensuales(meses), alto, {
      aria: `Víctimas de homicidio por mes, de ${mesLargo(meses[0].anio, meses[0].mes)} a ${mesLargo(ultimo.anio, ultimo.mes)}.`,
      divisores: [1, 3, 6, 12],
      // Las etiquetas caen en los meses múltiplos del paso contando desde enero.
      desplazarEtiquetas: meses[0].mes - 1,
    })
  }
}

async function iniciar() {
  const tema = initTheme(botonTema)
  botonTema()
  $('tema').addEventListener('click', () => tema.toggle())

  try {
    const [r, meses] = await Promise.all([cargarResumen(), cargarMensual()])
    const anual = serieAnual(r)
    cabecera(r, anual)
    texto(
      'anual-nota',
      `Víctimas de ${periodo(r.hasta_mes)} de cada año, para comparar períodos iguales. Según la infografía de ${mesLargo(r.anio, r.hasta_mes)}.`,
    )
    if (meses.length) {
      const p = meses[0]
      const u = meses[meses.length - 1]
      texto(
        'mensual-nota',
        `De ${mesLargo(p.anio, p.mes)} a ${mesLargo(u.anio, u.mes)}. Cada infografía trae los últimos 13 meses; los anteriores a 2024 no están publicados mes a mes.`,
      )
    }
    filas(
      'tabla-anual',
      anual
        .map((a, i) => [
          String(a.anio),
          a.victimas.toLocaleString('es-AR'),
          i > 0 ? porcentaje(variacion(anual[i - 1].victimas, a.victimas)) : '—',
        ])
        .reverse(),
    )
    filas(
      'tabla-mensual',
      meses
        .map((m) => [
          mesLargo(m.anio, m.mes),
          m.victimas.toLocaleString('es-AR'),
          mesCorto(Number(m.infografia.slice(0, 4)), Number(m.infografia.slice(5))),
        ])
        .reverse(),
    )
    dibujar(r, anual, meses)
    let espera = 0
    let anchoPrevio = window.innerWidth
    window.addEventListener('resize', () => {
      if (window.innerWidth === anchoPrevio) return // el celular cambia el alto al hacer scroll
      anchoPrevio = window.innerWidth
      clearTimeout(espera)
      espera = window.setTimeout(() => dibujar(r, anual, meses), 150)
    })
  } catch (e) {
    texto('fecha', '')
    texto('contexto', `No se pudieron cargar los datos (${(e as Error).message}).`)
    $('contexto').classList.add('error')
  }
}

void iniciar()
