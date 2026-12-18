# Violencia en Rosario

**¿Bajó de verdad la violencia en Rosario? ¿Cuánto, desde cuándo y comparada con qué?**

Homicidios y heridos por arma de fuego en Rosario, con datos públicos oficiales ordenados en
series que se pueden comparar y descargar.

**Página: [julianmmz.github.io/violencia-rosario](https://julianmmz.github.io/violencia-rosario/)**

> Estado: **datos de febrero de 2024 a noviembre de 2026 y página.** Las infografías nuevas
> las lee Claude una vez por semana, en una tarea programada. Diseño en
> [docs/diseno.md](docs/diseno.md).

## Qué muestra

Un relato que se recorre bajando: el gráfico de cada año desde 2014 queda fijo y va marcando
la suba hasta 2022, la caída de 2024 y dónde está el año actual. Los textos se calculan con
los datos, así que se actualizan solos. Después, un mapa por distrito de la ciudad (el año
con más víctimas contra el último, con datos del SNIC: solo totales por distrito, nunca
puntos), a qué hora y qué día ocurren, los robos registrados por año desde 2000, la serie
mes a mes, las tablas y de dónde sale cada número. Hecho con [Observable
Plot](https://github.com/observablehq/plot) y
[Scrollama](https://github.com/russellsamora/scrollama).

## Datos

| Archivo | Qué tiene |
|---|---|
| `data/homicidios_mensuales.csv` | Víctimas por mes y de qué infografía sale cada dato |
| `data/resumen.json` | El acumulado del año y la serie enero–mes desde 2014, de la última infografía |
| `data/osp/rosario/departamento/AAAA-MM.json` | Cada infografía leída, con el enlace y el sha256 del PDF |

Fuentes: [Observatorio de Seguridad Pública de Santa Fe](https://www.santafe.gob.ar/ms/osp/)
y, para el control, el [SNIC](https://datos.gob.ar/dataset?q=snic) (CC BY 4.0). Solo cifras
agregadas: el proyecto no publica ubicaciones ni datos de las víctimas.

## Cómo funciona

Las infografías del Observatorio son imágenes. Cada lectura se controla contra la misma
infografía (los meses suman el acumulado, el último mes es el total del mes, la serie termina
en el acumulado) y no se guarda si no cierra. Contra el SNIC, 21 de 23 meses coinciden exactos
y 2 difieren en una víctima, por correcciones del Observatorio.

Las infografías nuevas las lee Claude una vez por semana, en una tarea programada de Claude
Code (`scripts/tarea_infografias.py`): baja las pendientes, mira la imagen y escribe lo que
lee. Se guarda solo si pasa los mismos controles y no cambia demasiado los meses de la
infografía anterior; si no, no se guarda y se revisa a mano. El sitio de la provincia no le
responde a GitHub Actions, por eso no corre ahí. `scripts/leer_infografias.py` hace lo mismo
con la API de Anthropic (dos lecturas que tienen que coincidir), por si se quiere usar.

```
uv sync && uv run pytest          # Python: listado, controles y datos
cd web && npm ci && npm run dev   # página, con los datos de ../data
uv run python scripts/tarea_infografias.py bajar /tmp/inf  # baja lo que falta leer
```
