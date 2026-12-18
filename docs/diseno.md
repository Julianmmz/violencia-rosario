# Diseño de Violencia en Rosario

**Borrador, sin aprobar.** Fuentes verificadas el 17/12/2026 (ver abajo).

## La idea

Responder con datos **si bajó la violencia en Rosario, cuánto y desde cuándo**, comparada
con el resto de Santa Fe y con otras ciudades. Series mensuales que se puedan descargar.

## Fuentes (verificadas el 17/12/2026)

| Qué | Fuente | Formato | Cobertura |
|---|---|---|---|
| Homicidios en el departamento Rosario, al día | Observatorio de Seguridad Pública (OSP) de Santa Fe, infografía mensual (`www.santafe.gob.ar/ms/osp/ejes/homicidios/`) | PDF de 1 página, **todo en imagen**: el texto solo trae títulos | Una por mes desde 2025; trae los últimos 13 meses y la serie enero–mes actual desde 2014 |
| Homicidios en la provincia, con contexto | OSP, reportes acumulados trimestrales y anuales | PDF: resumen en texto, series en gráficos (imagen) | Desde 2020 (anual) |
| Homicidios dolosos de todo el país, caso por caso | SNIC, Sistema de Alerta Temprana (`cloud-snic.minseg.gob.ar/Bases/SAT/HD/SAT-HD-BU.csv`), CC BY 4.0 | CSV, una fila por víctima o imputado, con fecha, departamento, arma, lugar | 2017–2025 |

**Cruce de las dos fuentes** (víctimas, departamento Rosario, enero–noviembre):

| | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 |
|---|---|---|---|---|---|---|---|---|---|
| SNIC | 148 | 185 | 153 | 193 | 224 | 265 | 242 | 86 | 102 |
| OSP (infografía 11/2026) | 149 | 185 | 153 | 194 | 226 | 264 | 242 | 87 | 104 |

Diferencias de 0 a 2 casos por año. El SNIC sirve para comparar con otros departamentos y
el OSP para tener 2026 al día.

Descartadas: `snic-departamentos-mes-sexo.csv` (el enlace del catálogo da 404 el 17/12/2026).

## Partes

1. **Recolección.** Bajar los informes y los conjuntos de datos y guardar copia propia.
2. **Extracción de las infografías.** Son imágenes: se leen con un modelo con visión que
   devuelve JSON con esquema fijo (hecho: una tarea programada semanal de Claude Code
   mira la imagen, `tarea_infografias.py`; o `lector.py` con la API, structured outputs y dos
   lecturas que tienen que coincidir). Cada lectura se controla sola: los meses del año
   tienen que sumar el acumulado, y los 12 meses que se repiten entre dos infografías
   seguidas tienen que coincidir. Si no cierra, no se publica y queda para revisar.
3. **Página** (mismo stack que Mi Bici y Río Rosario):
   - Evolución mes a mes y año a año.
   - Comparación con el resto de la provincia y otras ciudades.
   - Por distrito de la ciudad (hecho: `zonas.py`), contando las víctimas del SNIC en los
     seis distritos municipales. Nada más chico que un distrito.
   - Por día de la semana y franja de tres horas (hecho: `horarios.py`), del SNIC.
   - Robos por año del departamento (hecho: `robos.py`), del SNIC: no hay datos públicos por
     zona ni por hora.
   - Cómo se armó cada número, con enlace al informe original.

## Reglas

- **Nada de datos de víctimas:** ni nombres, ni edades sueltas, ni direcciones. Solo cifras
  agregadas, como las publica la fuente.
- **Zonas agregadas, nunca puntos.** El SNIC trae radio censal y coordenadas y la
  infografía un mapa de puntos: no se republican. Las coordenadas del SNIC se usan solo para
  asignar cada víctima a uno de los seis distritos municipales (límites de infomapa, la
  Municipalidad) y se publica la cantidad por distrito y año. Nada más chico que un distrito.
  Cada cifra con su contexto (comparación contra el mismo distrito otro año; no hay tasas
  porque no hay población por distrito de una fuente verificada).
- **Sin reportes de usuarios.** Solo fuentes oficiales, siempre citadas.
- Si dos fuentes no coinciden, se muestran las dos y se explica la diferencia.

## Riesgos

- Los datos son mensuales o anuales, no en vivo: es un análisis, no un monitor.
- Los informes pueden cambiar de formato o dejar de publicarse.
- Las fuentes pueden contar distinto (fecha del hecho o de la muerte, lugar del hecho o
  del fallecimiento).
