// Regenera los artefactos del sistema a partir de un .xlsm del formato oficial:
//  1) src/data/catalogo.json  — catálogo de turnos (Planificador!AK:AO)
//  2) src/assets/plantilla.xlsx — plantilla de exportación (formato completo,
//     vaciada de datos de personas), con recálculo al abrir.
// Cuando cambie el formato, apunta FUENTE al nuevo archivo y ejecuta:
//   npm run plantilla
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import ExcelJS from 'exceljs'

// Preferimos la copia base del repo (reproducible); si no existe, el archivo nuevo.
const BASE_REPO = process.cwd() + '/formato-base.xlsx'
const FUENTE_NUEVA = '/Users/marcelohidalgopinto/Downloads/NUEVO FORMATO SANDRA AROS SEPTIEMBRE 2026.xlsm'
const FUENTE = existsSync(BASE_REPO) ? BASE_REPO : FUENTE_NUEVA

const wb = new ExcelJS.Workbook()
await wb.xlsx.load(readFileSync(FUENTE) as any)
console.log('fuente:', FUENTE)
console.log('hojas:', wb.worksheets.map((w) => w.name).join(', '))

const plan = wb.getWorksheet('Planificador')!
const bd = wb.getWorksheet('BD')!

function raw(v: ExcelJS.CellValue): any {
  if (v && typeof v === 'object' && 'result' in v) return (v as any).result
  return v
}
function celda(v: ExcelJS.CellValue): string | null {
  const r = raw(v)
  if (r === null || r === undefined || r === '') return null
  if (r instanceof Date) return r.toTimeString().slice(0, 5)
  return String(r).trim()
}

// 1) Catálogo desde Planificador!AK:AO (col 37..41).
const catalogo: { id: number; entrada: string | null; salida: string | null; colacion: string | null; teoricas: string | null }[] = []
const vistos = new Set<number>()
for (let r = 2; r <= plan.rowCount; r++) {
  const idv = raw(plan.getCell(r, 37).value)
  if (idv === null || idv === undefined || idv === '') continue
  const id = Number(idv)
  if (!Number.isInteger(id) || vistos.has(id)) continue
  vistos.add(id)
  catalogo.push({
    id,
    entrada: celda(plan.getCell(r, 38).value),
    salida: celda(plan.getCell(r, 39).value),
    colacion: celda(plan.getCell(r, 40).value),
    teoricas: celda(plan.getCell(r, 41).value),
  })
}
writeFileSync(process.cwd() + '/src/data/catalogo.json', JSON.stringify(catalogo))
console.log('catálogo:', catalogo.length, 'turnos ->', 'src/data/catalogo.json')

// 2) Vaciar datos de personas para la plantilla / base.
for (const c of ['D4', 'D5', 'D6', 'D7']) plan.getCell(c).value = null
for (let r = 10; r <= 109; r++) {
  plan.getCell(r, 2).value = null // RUT
  for (let c = 4; c <= 34; c++) plan.getCell(r, c).value = null // días D..AH
}
for (let r = 1; r <= bd.rowCount; r++) {
  for (let c = 1; c <= 3; c++) bd.getCell(r, c).value = null
}
wb.calcProperties.fullCalcOnLoad = true

const out = await wb.xlsx.writeBuffer()
writeFileSync(process.cwd() + '/src/assets/plantilla.xlsx', Buffer.from(out as ArrayBuffer))
console.log('plantilla:', (Buffer.from(out as ArrayBuffer).length / 1024).toFixed(0), 'KB ->', 'src/assets/plantilla.xlsx')

// Guardar copia base reproducible en el repo (ya vaciada de datos).
if (!existsSync(BASE_REPO)) {
  writeFileSync(BASE_REPO, Buffer.from(out as ArrayBuffer))
  console.log('base de formato guardada ->', 'formato-base.xlsx')
}
