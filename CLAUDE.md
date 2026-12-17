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
