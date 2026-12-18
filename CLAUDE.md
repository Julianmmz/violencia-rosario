# CLAUDE.md: contexto del proyecto Violencia en Rosario

## Qué es

Proyecto de portfolio de Julián (GitHub: Julianmmz). Homicidios y heridos por arma de fuego
en Rosario con datos públicos oficiales. Diseño en `docs/diseno.md` (borrador, sin aprobar).
Hermano de Mi Bici Pronóstico y Río Rosario: se copian sus convenciones (layout `src/`, uv,
ruff, pytest, recolectores con la biblioteca estándar, Vite + TypeScript en `web/`).

## Convenciones

- Código, comentarios, commits y docs en español. Lógica nueva con tests.
- Autor de commits: `Julian Muñoz <97453263+Julianmmz@users.noreply.github.com>`.
- Fuentes: **solo verificables**. No cargar cifras de memoria ni de notas periodísticas.
- Nada de datos personales de víctimas; solo cifras agregadas (ver "Reglas" en el diseño).
- Fuentes verificadas y cruce SNIC–OSP en `docs/diseno.md`. Las infografías del OSP son
  imágenes: hay que leerlas con visión y validar contra sus propios totales.

## Arquitectura actual (v0.2: datos 02/2024–11/2026 y página)

- `src/violencia_rosario/red.py`: `get_json`, `get_bytes`, `get_text` con User-Agent
  (`VIOLENCIA_USER_AGENT`) y reintentos ante 5xx o errores de red. Solo biblioteca estándar.
- `src/violencia_rosario/osp.py`: `listar()` recorre `ejes/homicidios/` (paginado) y devuelve
  las infografías de Rosario; `url_pdf()` saca el PDF de la página de cada una. Al
  17/12/2026: 23 infografías, 4 de la **ciudad** (enero–abril 2025) y 19 del
  **departamento** (mayo 2025–noviembre 2026). Los alcances no se mezclan.
- `src/violencia_rosario/infografia.py`: `Lectura` (13 meses, acumulado, total del mes,
  serie enero–mes desde 2014) y `validar()`: meses consecutivos, último mes = total del mes,
  meses del año = acumulado, serie 2014–año sin huecos y terminada en el acumulado.
  `diferencias()` compara dos lecturas del mismo alcance: el OSP corrige con atraso, así
  que una diferencia se informa y gana la más nueva.
- `src/violencia_rosario/almacen.py`: lecturas en `data/osp/rosario/<alcance>/AAAA-MM.json`
  (con fuente: página, PDF, sha256, y `leido_por`) y `data/homicidios_mensuales.csv`
  (alcance, año, mes, víctimas, infografía de la que sale; gana la más nueva). `guardar()`
  no guarda una lectura que no pasa `validar()`. `tests/test_datos.py` revalida todo `data/`.
- **Carga inicial (17/12/2026):** las 23 infografías las leyó Claude mirando cada imagen
  (`scripts/cargar_lecturas_iniciales.py`, con las notas de la fuente). Las 23 pasan los
  controles. Contra el SNIC (otra fuente, en CSV) coinciden 21 de 23 meses; los otros 2
  (02/2025 y 10/2025) difieren en 1, como las correcciones que el OSP hace entre informes.
  Las de enero–abril de 2025 figuran como "ciudad" en la web pero la imagen dice
  departamento: se cargaron como departamento. Serie mensual: 02/2024–11/2026.
- `almacen.publicar()` regenera `homicidios_mensuales.csv` y `data/resumen.json` (serie
  enero–mes desde 2014 de la infografía más nueva, con su fuente). Correrlo después de
  guardar una lectura nueva.
- **Ojo:** enero–noviembre de 2026 (87) empata con 2024 (87). Los textos de la página se
  calculan (`describirPosicion` en `web/src/serie.ts`): no escribir "la más baja" a mano.
- Web (`web/`): Vite + TypeScript sin framework, vitest, prettier (como los proyectos
  hermanos), pero con **identidad propia** para no parecerse a Río Rosario: fondo papel,
  títulos con Source Serif 4 (`@fontsource-variable`, OFL) y un acento naranja quemado contra
  un gris de contexto (colores validados con el script de la skill de dataviz; ver la cabecera
  de `style.css`). Formato **relato** con Scrollama (MIT): el gráfico anual queda fijo y cada
  paso resalta y anota años (franja de referencia 2014–2019, flecha con la caída). Antes del
  relato, un bloque de comparación: pico contra hoy con un punto por víctima. Gráficos con Observable Plot (ISC), colores como variables CSS
  (el tema cambia sin redibujar). `relato.ts` arma los pasos **calculando los textos con los
  datos** y verificando las afirmaciones ("subió todos los años", "el máximo") antes de
  escribirlas; no atribuye causas. Después: mes a mes, tablas y método. Lee los datos de
  raw.githubusercontent.com; en desarrollo, `../data`. Se publica con `pages.yml`.
- `scripts/snic_rosario.py` baja el SNIC y publica `data/zonas/`, `data/horarios/` y `data/robos/`.
  Correrlo cuando el SNIC publique un año nuevo.
- `src/violencia_rosario/zonas.py`: víctimas por distrito de la ciudad. Límites: WMS de infomapa (Municipalidad), que solo da SVG; `limites_desde_svg()` lo
  pasa a GeoJSON y nombra cada polígono con su etiqueta (falla si no cierra). datos.rosario y
  datosabiertos.rosario cortan la conexión desde la nube. Cada víctima del SNIC (ciudad,
  localidad 270) va al distrito que contiene el centro de su radio censal. Se publican solo
  conteos (`data/zonas/`). En la web,
  sección "Por distrito": el año con más víctimas contra el último, dos mapas con la misma
  escala y un gráfico de antes → ahora; los textos se calculan (`web/src/zonas.ts`).
- `src/violencia_rosario/horarios.py`: víctimas del departamento por año, día de la semana y
  franja de 3 horas (la hora del SNIC suele estar redondeada). Todas tienen fecha y hora. En la
  web, sección "A qué hora": % por franja de los 4 años altos contra los 2 últimos, y un mapa
  de calor día × franja; textos calculados (`web/src/horarios.ts`).
- `src/violencia_rosario/robos.py`: robos por año del departamento Rosario y del país (suma
  de departamentos), de `snic-departamentos-anual.csv` (otro archivo del SNIC, ~70 MB, `;` y
  coma decimal). Sin zona ni hora: no hay datos públicos de robos más finos. La caída de 2025
  (−38 %) se verificó: el informe SNIC 2025 dice que la tasa de robos cae en todas las
  provincias (−21 % el país) y no anota cambios de metodología para Santa Fe. Son hechos
  registrados (denuncias). En la web, sección "Robos" (`web/src/robos.ts`).
- `src/violencia_rosario/lector.py` + `scripts/leer_infografias.py`: **lector automático**.
  Manda el PDF a Claude (`claude-opus-5-5`, effort high, structured outputs con `ESQUEMA`,
  fallback del servidor si declina) y pide solo la sección "Resumen". Lee **dos veces**: las
  dos lecturas tienen que ser iguales, pasar `validar()`, coincidir en año/mes/alcance con la
  página, y contra la lectura anterior cambiar a lo sumo 2 víctimas por mes y 3 meses. Si no,
  `LecturaRechazada` y no se guarda. El SDK (`anthropic`) está en el grupo `lector` y se
  importa solo al crear el cliente: el resto sigue sin dependencias. `tests/test_lector.py`
  usa un cliente falso. `--pendientes` lista sin API; `--evaluar N` relee N ya cargadas y
  compara sin guardar. No está en uso: no hay secreto cargado y santafe.gob.ar no le
  responde a GitHub Actions (se probó; el workflow se borró).
- **En uso: tarea programada semanal de Claude Code** (esta sesión, lunes) con
  `scripts/tarea_infografias.py`. `bajar DIR` deja cada pendiente en PDF, PNG entero y
  `-resumen.png` (recorte del Resumen a 250 dpi) más `pendientes.json`; Claude mira el
  recorte, escribe `DIR/AAAA-MM.json` con la forma de `ESQUEMA` y `guardar` lo guarda solo si
  pasa `lector.revisar_manual()` (= `controlar()`: los mismos controles que el lector con API,
  salvo las dos lecturas). Si se rechaza, se relee la imagen; si sigue rechazada, no se guarda.
