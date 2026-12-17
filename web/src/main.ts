import '@fontsource-variable/source-serif-4'
import './style.css'
import scrollama from 'scrollama'
import { cargarMensual, cargarResumen } from './datos'
import { graficoAnual, graficoMensual } from './graficos'
import { pasos, type Paso } from './relato'
import {
  comparar,
  mesCorto,
  mesLargo,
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
const n = (v: number) => v.toLocaleString('es-AR')

function texto(id: string, valor: string) {
  $(id).textContent = valor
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

function portada(r: Resumen, anual: Anual[]) {
  const c = comparar(anual)
  const per = periodo(r.hasta_mes)
  const bajada = $('bajada')
  bajada.replaceChildren(
    `De ${per} de ${r.anio} hubo `,
    Object.assign(document.createElement('strong'), {
      textContent: `${n(r.acumulado)} víctimas de homicidio`,
    }),
    ` en el departamento Rosario. En el mismo período de ${c.pico.anio} habían sido ${n(c.pico.victimas)}: ${porcentaje(variacion(c.pico.victimas, r.acumulado))}.`,
  )
  texto(
    'firma',
    `Datos del Observatorio de Seguridad Pública de Santa Fe, actualizados a ${mesLargo(r.anio, r.hasta_mes)}.`,
  )
  texto('titulo-anual', `Víctimas de homicidio de ${per} de cada año`)
  $<HTMLAnchorElement>('fuente-pdf').href = r.fuente.pdf
}

function armarPasos(lista: Paso[]) {
  $('pasos').replaceChildren(
    ...lista.map((p, i) => {
      const div = document.createElement('div')
      div.className = 'paso'
      div.dataset.indice = String(i)
      const parrafo = document.createElement('p')
      parrafo.textContent = p.texto
      div.append(parrafo)
      return div
    }),
  )
}

function tamanio(contenedor: HTMLElement): [number, number] {
  const ancho = Math.max(contenedor.clientWidth, 280)
  const alto = Math.max(Math.min(contenedor.clientHeight || 360, 440), 220)
  return [ancho, alto]
}

async function iniciar() {
  const tema = initTheme(botonTema)
  botonTema()
  $('tema').addEventListener('click', () => tema.toggle())

  let r: Resumen
  let meses: Mes[]
  try {
    ;[r, meses] = await Promise.all([cargarResumen(), cargarMensual()])
  } catch (e) {
    texto('bajada', `No se pudieron cargar los datos (${(e as Error).message}).`)
    $('bajada').classList.add('error')
    return
  }
  const anual = serieAnual(r)
  const relato = pasos(anual, r.hasta_mes)
  portada(r, anual)
  armarPasos(relato)

  let pasoActual = -1
  const dibujarAnual = () => {
    const cont = $('grafico-anual')
    const [ancho, alto] = tamanio(cont)
    const p = relato[pasoActual]
    cont.replaceChildren(
      graficoAnual(
        anual,
        p?.resaltar ?? [],
        p?.anotar ?? [],
        ancho,
        alto,
        $('titulo-anual').textContent ?? '',
      ),
    )
  }
  const dibujarMensual = () => {
    const cont = $('grafico-mensual')
    cont.replaceChildren(graficoMensual(meses, Math.max(cont.clientWidth, 280), cont.clientHeight || 280))
  }

  if (meses.length) {
    const p = meses[0]
    const u = meses[meses.length - 1]
    const delAnio = meses.filter((m) => m.anio === u.anio)
    const maximo = meses.reduce((a, b) => (b.victimas > a.victimas ? b : a))
    texto(
      'mensual-nota',
      `De ${mesLargo(p.anio, p.mes)} a ${mesLargo(u.anio, u.mes)}, en color ${u.anio}. El mes con más víctimas fue ${mesLargo(maximo.anio, maximo.mes)} (${n(maximo.victimas)}); en ${u.anio} el promedio es de ${(delAnio.reduce((s, m) => s + m.victimas, 0) / delAnio.length).toLocaleString('es-AR', { maximumFractionDigits: 1 })} por mes. Las infografías anteriores a 2024 no publican los meses.`,
    )
  }
  filas(
    'tabla-anual',
    anual
      .map((a, i) => [
        String(a.anio),
        n(a.victimas),
        i > 0 ? porcentaje(variacion(anual[i - 1].victimas, a.victimas)) : '—',
      ])
      .reverse(),
  )
  filas(
    'tabla-mensual',
    meses
      .map((m) => [
        mesLargo(m.anio, m.mes),
        n(m.victimas),
        mesCorto(Number(m.infografia.slice(0, 4)), Number(m.infografia.slice(5))),
      ])
      .reverse(),
  )

  dibujarAnual()
  if (meses.length) dibujarMensual()

  const scroller = scrollama()
  scroller
    .setup({ step: '.paso', offset: window.innerWidth < 800 ? 0.8 : 0.6 })
    .onStepEnter(({ element, index }) => {
      document.querySelectorAll('.paso').forEach((el) => el.classList.toggle('activo', el === element))
      pasoActual = index
      dibujarAnual()
    })

  let espera = 0
  let anchoPrevio = window.innerWidth
  window.addEventListener('resize', () => {
    if (window.innerWidth === anchoPrevio) return // el celular cambia el alto al hacer scroll
    anchoPrevio = window.innerWidth
    clearTimeout(espera)
    espera = window.setTimeout(() => {
      scroller.resize()
      dibujarAnual()
      if (meses.length) dibujarMensual()
    }, 150)
  })
}

void iniciar()
