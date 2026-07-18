// Construye la plantilla de exportación a partir del .xlsm original:
// conserva hojas, formato, fórmulas, catálogo AK:AO y textos legales, y borra
// solo los datos de las personas para no distribuir datos reales.
import { readFileSync, writeFileSync } from 'node:fs'
import ExcelJS from 'exceljs'

const ORIG = '/Users/marcelohidalgopinto/React/Planificador de Turno Cugat/planificador de turno panaderia.xlsm'
const DESTINO = process.cwd() + '/src/assets/plantilla.xlsx'

const wb = new ExcelJS.Workbook()
await wb.xlsx.load(readFileSync(ORIG) as any)

const plan = wb.getWorksheet('Planificador')!
const bd = wb.getWorksheet('BD')!

// Cabecera: jefe, sección, mes, año.
for (const c of ['D4', 'D5', 'D6', 'D7']) plan.getCell(c).value = null

// Empleados: filas 10..109. Borrar RUT (B) y códigos por día (D..AH = col 4..34).
// La columna C (nombre) es una fórmula que busca en BD: se conserva.
for (let r = 10; r <= 109; r++) {
  plan.getCell(r, 2).value = null
  for (let c = 4; c <= 34; c++) plan.getCell(r, c).value = null
}

// Hoja BD: rut, nombre, fecha de ingreso. Se vacía por completo.
for (let r = 1; r <= bd.rowCount; r++) {
  for (let c = 1; c <= 3; c++) bd.getCell(r, c).value = null
}

// Recalcular al abrir, para que CartaHoraria/PG/teóricas se actualicen solas.
wb.calcProperties.fullCalcOnLoad = true

const out = await wb.xlsx.writeBuffer()
writeFileSync(DESTINO, Buffer.from(out as ArrayBuffer))
console.log('plantilla escrita en', DESTINO, (Buffer.from(out as ArrayBuffer).length / 1024).toFixed(0), 'KB')
console.log('hojas:', wb.worksheets.map((w) => w.name).join(', '))
