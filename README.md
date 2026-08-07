# Planificador de Turnos

Reemplaza el `.xlsm` mensual de planificación de turnos. Corre entero en el navegador: no hay servidor, no hay base de datos y los datos no salen del equipo.

## Cómo se usa

```bash
npm install
npm run dev
```

Un mes típico:

1. **Importar Excel** — carga un `.xlsm` del formato antiguo (hojas `Planificador` y `BD`). Trae sección, jefe, mes, colaboradores, fechas de ingreso y todos los turnos.
2. **Copiar al mes siguiente** — clona la planificación alineando cada turno por día de la semana, así la rotación se mantiene aunque cambien las fechas.
3. Ajustar en la grilla lo que corresponda.
4. **Exportar a Excel** — genera el archivo para RRHH.

Para partir de cero, usa el panel **Equipo** para cargar colaboradores y **Patrones** para estampar semanas tipo.

## La grilla

Una fila por colaborador, una columna por día. Funciona como una planilla: un clic selecciona, y editas con doble clic, `Enter` o empezando a teclear.

| Tecla / gesto | Acción |
| --- | --- |
| Clic | Selecciona la celda |
| Doble clic / `Enter` / `F2` | Abre el buscador de turno |
| Un dígito | Abre el buscador con ese dígito escrito |
| `D` o `0` | Marca descanso y avanza al día siguiente |
| Flechas | Moverse entre celdas |
| `Supr` | Borra la celda |
| **Shift + clic** | **Selecciona un rango rectangular** |
| `Ctrl/Cmd + Z` · `Ctrl/Cmd + Shift + Z` | Deshacer · Rehacer |

**Relleno por rango**: con Shift + clic marcas un bloque de celdas y una barra flotante te deja aplicar un turno, marcar descanso o borrar todo el bloque de una vez. Ideal para cargar una rotación repetida a varias personas.

El buscador acepta el código (`633`), el horario (`07:00-15:30`, o solo `15:30`) o `descanso`. Buscar por horario muestra todos los códigos con ese rango: suelen ser varios, porque cambian en la colación y por lo tanto en las horas teóricas.

Los domingos van en columna destacada. La columna **Horas** suma las teóricas del mes y se pinta si alguna semana completa se pasa o se queda corta. La fila **Cobertura** muestra cuánta gente trabaja cada día.

## Panel de análisis

El botón **Panel** abre una vista visual del mes, sin tocar el Excel:

- **KPIs**: colaboradores, horas del mes, promedio por persona, turnos y cobertura media.
- **Cobertura por día**: barras con la dotación diaria; haz clic en un día para ver su detalle.
- **Detalle horario del día**: una franja de cobertura hora por hora y una línea de tiempo con el turno de cada persona, coloreado por franja (mañana / tarde / noche). Sirve para ver huecos de cobertura dentro del día.
- **Equidad**: reparto de horas, domingos, fines de semana y franjas entre colaboradores, para detectar desbalances.

El botón **Imprimir / PDF** del panel usa la impresión del navegador con un formato dedicado (aísla solo el panel), así puedes guardarlo como PDF o imprimirlo para adjuntar a RRHH.

## Feriados chilenos

Los días feriados se marcan con ★ en el encabezado de la grilla y en el panel, con el nombre del feriado en el tooltip. Se calculan por año e incluyen los de fecha fija, los que dependen de Pascua (Viernes y Sábado Santo) y los trasladables (San Pedro y San Pablo, Encuentro de Dos Mundos, Día de las Iglesias Evangélicas). **Son referenciales**: la normativa cambia y algunos feriados dependen del solsticio, así que confírmalos contra el calendario oficial del año. La lógica está en `src/lib/feriados.ts`; `npm run feriados` los imprime para revisarlos.

## Modo oscuro

El interruptor luna / sol de la barra superior cambia entre tema claro y oscuro, y la preferencia se recuerda en el navegador.

## En el teléfono

La interfaz es responsive. En pantallas angostas la barra superior se vuelve de solo íconos con desplazamiento horizontal, la cabecera y el panel lateral se apilan bajo la grilla, y los modales (Panel, Catálogo, Reglas) ocupan toda la pantalla. En pantallas táctiles un **toque** sobre una celda abre directamente el buscador de turno (que aparece como hoja inferior), sin depender del doble clic ni del teclado. La grilla del mes se desplaza en horizontal manteniendo fijas las columnas de colaborador.

## Validación

El panel derecho revisa la planificación mientras la editas y cada hallazgo es un enlace a la celda que lo provoca. Reglas: jornada semanal, descanso semanal, jornada diaria máxima, días consecutivos, descanso entre turnos y domingos de descanso del personal antiguo.

También avisa **subdotación**: los días con menos gente trabajando que la cobertura mínima configurada (0 = sin control).

**Los parámetros son configurables en «Reglas» y vienen con valores por defecto que debes revisar contra el contrato y la normativa que aplique a tu sección.** El sistema no interpreta la ley: compara contra lo que configures. Los valores iniciales (44 h semanales, 10 h diarias, 6 días consecutivos, 2 domingos de descanso, 12 h entre turnos) son un punto de partida, no una asesoría legal.

La fecha de corte entre personal antiguo y nuevo sale del `.xlsm` original (13-04-2026) y solo afecta la regla de domingos.

## El Excel que se exporta

El archivo exportado **es el `.xlsm` original con los datos cambiados**, no un formato nuevo. Se construye a partir de una plantilla (`src/assets/plantilla.xlsx`) que es tu propio libro vaciado de datos: conserva intactos el formato, las celdas combinadas, los textos legales, las firmas por quincena, el catálogo de turnos y todas las fórmulas. Al exportar, la app solo escribe la cabecera (jefe, sección, mes, año), la hoja `BD` (rut, nombre, fecha de ingreso) y la matriz de códigos por día en `Planificador`.

Las otras tres hojas se calculan solas con las fórmulas originales:

- **Planificador** — la matriz de códigos; nombre, horas teóricas y antigüedad salen por fórmula.
- **CartaHoraria** — la carta masiva quincenal con horarios en texto y firmas, tal cual el original.
- **PG** — RUT + código por día, el formato plano de RRHH.

El libro se marca con `fullCalcOnLoad`, así que Excel recalcula todo al abrirlo y las hojas calculadas se rellenan solas. Se exporta como `.xlsx` (sin macros) para que no pida habilitar contenido al enviarlo a RRHH.

### Actualizar al formato oficial

Cuando llegue un `.xlsm` con el formato nuevo, apunta `FUENTE` en `scripts/construir-plantilla.ts` al archivo y ejecuta:

```bash
npm run plantilla   # regenera src/data/catalogo.json Y src/assets/plantilla.xlsx desde el .xlsm
```

Un mismo comando actualiza el catálogo de turnos y la plantilla de exportación, y guarda una copia base (`formato-base.xlsx`, ya vaciada de datos) para poder regenerar sin el archivo original.

## Catálogo de turnos

`src/data/catalogo.json` tiene los **958 códigos** del formato vigente, extraídos de `Planificador!AK:AO` (ID, entrada, salida, colación, horas teóricas). El código `-1` es descanso; una colación `S-COL` significa turno sin colación. Se usa en la app para el selector y el visor; la plantilla trae su propia copia del catálogo para las fórmulas. El mismo catálogo aparece en la hoja `BuscadorDeHorario` del libro.

## Verificación

```bash
npm run verificar:export  # inyecta un plan de prueba (con códigos nuevos y S-COL) en la plantilla y confirma la ida y vuelta
npm run feriados          # imprime los feriados calculados por año
```

## Dónde se guardan los datos

En el `localStorage` del navegador, con autoguardado. Eso significa que **no se comparten entre equipos ni entre navegadores, y se pierden si limpias los datos del sitio**. El Excel exportado es el respaldo real.
