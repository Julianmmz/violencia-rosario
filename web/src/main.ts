import '@fontsource-variable/source-serif-4'
import './style.css'
import scrollama from 'scrollama'
import { cargarHorarios, cargarMensual, cargarResumen, cargarRobos, cargarZonas } from './datos'
import {
  calorHorarios,
  franjasPeriodos,
  graficoAnual,
  graficoMensual,
  graficoRobos,
  mapaDistritos,
  pesasDistritos,
  puntos,
} from './graficos'
import { bandaInicial, pasos, type Paso } from './relato'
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
import {
  anios as aniosHorarios,
  etiquetaFranja,
  etiquetaPeriodo,
  periodos,
  porFranja,
  tabla,
  textoHorarios,
} from './horarios'
import { serieRobos, textoRobos } from './robos'
import { currentTheme, initTheme } from './theme'
import { compararDistritos, proyectar, textoDistritos } from './zonas'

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

/** Peor año contra el actual: los dos números grandes y un punto por víctima. */
function comparacion(r: Resumen, anual: Anual[]) {
  const c = comparar(anual)
  const per = periodo(r.hasta_mes)
  texto('num-antes', n(c.pico.victimas))
  texto('eti-antes', `${per[0].toUpperCase()}${per.slice(1)} de ${c.pico.anio}, el peor año`)
  texto('num-ahora', n(c.actual.victimas))
  texto('eti-ahora', `${per[0].toUpperCase()}${per.slice(1)} de ${c.actual.anio}`)
  texto('dif', porcentaje(variacion(c.pico.victimas, c.actual.victimas)))
  texto('dif-detalle', `${n(c.pico.victimas - c.actual.victimas)} víctimas menos`)
  const dibujar = () => {
    for (const [id, cant, clase, anio] of [
      ['puntos-antes', c.pico.victimas, 'antes', c.pico.anio],
      ['puntos-ahora', c.actual.victimas, 'ahora', c.actual.anio],
    ] as const) {
      const cont = $(id)
      const ancho = Math.max(cont.clientWidth, 140)
      const columnas = ancho < 260 ? 15 : 22
      cont.replaceChildren(
        puntos(cant, columnas, ancho, clase, `${n(cant)} puntos, uno por víctima de ${per} de ${anio}.`),
      )
    }
  }
  dibujar()
  return dibujar
}

/** Mapas por distrito (SNIC). Si no cargan, la sección se oculta: el resto de la página sigue. */
async function distritos(): Promise<() => void> {
  const seccion = document.querySelector<HTMLElement>('.distritos')!
  let conteos, limites
  try {
    ;[conteos, limites] = await cargarZonas()
  } catch {
    seccion.hidden = true
    return () => {}
  }
  const c = compararDistritos(conteos)
  const geo = proyectar(limites)
  texto('distritos-nota', textoDistritos(c))
  texto('mapa-antes-titulo', `${c.antes}`)
  texto('mapa-ahora-titulo', `${c.ahora}`)
  texto('pesas-titulo', `Víctimas por distrito, ${c.antes} y ${c.ahora}`)
  const maximo = Math.max(...c.filas.map((f) => Math.max(f.antes, f.ahora)))
  const anios = Object.keys(conteos.victimas).sort()
  const cabecera = document.createElement('tr')
  for (const t of ['Distrito', ...anios]) {
    const th = document.createElement('th')
    th.scope = 'col'
    th.textContent = t
    cabecera.append(th)
  }
  $('tabla-distritos-cabecera').replaceChildren(cabecera)
  filas('tabla-distritos', [
    ...conteos.distritos.map((d) => [d, ...anios.map((a) => n(conteos.victimas[a][d]))]),
    ['Sin ubicar', ...anios.map((a) => n(conteos.victimas[a].sin_ubicar ?? 0))],
  ])
  const dibujar = () => {
    for (const [id, anio] of [
      ['mapa-antes', c.antes],
      ['mapa-ahora', c.ahora],
    ] as const) {
      const cont = $(id)
      const valores = conteos.victimas[String(anio)]
      cont.replaceChildren(
        mapaDistritos(
          geo,
          valores,
          maximo,
          Math.max(cont.clientWidth, 150),
          `Víctimas por distrito en ${anio}.`,
        ),
      )
    }
    const p = $('pesas')
    p.replaceChildren(pesasDistritos(c.filas, c.antes, c.ahora, Math.max(p.clientWidth, 280)))
  }
  dibujar()
  return dibujar
}

/** Horarios (SNIC). Si no cargan, la sección se oculta. */
async function horarios(): Promise<() => void> {
  const seccion = document.querySelector<HTMLElement>('.horarios')!
  let h
  try {
    h = await cargarHorarios()
  } catch {
    seccion.hidden = true
    return () => {}
  }
  const todos = aniosHorarios(h)
  const [antes, ahora] = periodos(h)
  const etiquetas = h.victimas[todos[0]][0].map((_, f) => etiquetaFranja(f, h.horas_por_franja))
  const nombres: [string, string] = [etiquetaPeriodo(antes), etiquetaPeriodo(ahora)]
  texto('horarios-nota', textoHorarios(h))
  texto('franjas-titulo', `Qué parte de los homicidios cae en cada franja horaria`)
  texto('franjas-antes', `${nombres[0]} (años altos)`)
  texto('franjas-ahora', `${nombres[1]} (después de la caída)`)
  texto('calor-titulo', `Víctimas por día y hora, ${todos[0]}–${todos[todos.length - 1]}`)
  const fAntes = porFranja(tabla(h, antes.anios))
  const fAhora = porFranja(tabla(h, ahora.anios))
  const t = tabla(h, todos)
  const dibujar = () => {
    const a = $('grafico-franjas')
    a.replaceChildren(franjasPeriodos(fAntes, fAhora, etiquetas, nombres, Math.max(a.clientWidth, 280)))
    const b = $('grafico-calor')
    b.replaceChildren(calorHorarios(t, h.dias, etiquetas, Math.max(b.clientWidth, 280)))
  }
  dibujar()
  return dibujar
}

/** Robos por año (SNIC). Si no cargan, la sección se oculta. */
async function robos(): Promise<() => void> {
  const seccion = document.querySelector<HTMLElement>('.robos')!
  let r
  try {
    r = await cargarRobos()
  } catch {
    seccion.hidden = true
    return () => {}
  }
  const s = serieRobos(r)
  texto('robos-nota', textoRobos(r))
  texto(
    'robos-titulo',
    `Robos registrados por año en el departamento Rosario, ${s[0].anio}–${s[s.length - 1].anio}`,
  )
  filas(
    'tabla-robos',
    s
      .map((a, i) => [
        String(a.anio),
        n(a.hechos),
        a.tasa.toLocaleString('es-AR', { maximumFractionDigits: 0 }),
        i > 0 ? porcentaje(variacion(s[i - 1].hechos, a.hechos)) : '—',
      ])
      .reverse(),
  )
  const dibujar = () => {
    const c = $('grafico-robos')
    c.replaceChildren(graficoRobos(s, Math.max(c.clientWidth, 280), c.clientHeight || 280))
  }
  dibujar()
  return dibujar
}

function armarPasos(lista: Paso[]) {
  $('pasos').replaceChildren(
    ...lista.map((p, i) => {
      const div = document.createElement('div')
      div.className = 'paso'
      div.dataset.indice = String(i)
      const tarjeta = document.createElement('div')
      tarjeta.className = 'tarjeta-paso'
      const cifra = document.createElement('p')
      cifra.className = 'cifra-paso'
      cifra.textContent = p.cifra
      const parrafo = document.createElement('p')
      parrafo.textContent = p.texto
      tarjeta.append(cifra, parrafo)
      div.append(tarjeta)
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
  const banda = bandaInicial(anual)
  portada(r, anual)
  const dibujarPuntos = comparacion(r, anual)
  armarPasos(relato)

  let pasoActual = -1
  const dibujarAnual = () => {
    const cont = $('grafico-anual')
    const [ancho, alto] = tamanio(cont)
    cont.replaceChildren(
      graficoAnual(anual, relato[pasoActual], banda, ancho, alto, $('titulo-anual').textContent ?? ''),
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
  const [dibujarDistritos, dibujarHorarios, dibujarRobos] = await Promise.all([
    distritos(),
    horarios(),
    robos(),
  ])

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
      dibujarPuntos()
      dibujarAnual()
      if (meses.length) dibujarMensual()
      dibujarDistritos()
      dibujarHorarios()
      dibujarRobos()
    }, 150)
  })
}

void iniciar()
