// Ciclo completo con plantilla: importa el .xlsm real -> inyecta en la plantilla
// -> guarda. Verifica que Planificador (RUT + códigos) y BD queden idénticos al
// original, y que las hojas calculadas conserven sus fórmulas.
import { readFileSync, writeFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { importarPlanificador } from '../src/lib/importar'
import { inyectarPlan, nombreArchivo } from '../src/lib/exportar'
import { diasDelMes } from '../src/lib/modelo'

const ORIG = '/Users/marcelohidalgopinto/React/Planificador de Turno Cugat/planificador de turno panaderia.xlsm'
const PLANTILLA = '/tmp/plantilla.xlsx'

const buf = readFileSync(ORIG)
const file = { arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) } as File
const { plan } = await importarPlanificador(file)
plan.fechaNotificacion = '2026-06-25'

const wb = new ExcelJS.Workbook()
await wb.xlsx.load(readFileSync(PLANTILLA) as any)
inyectarPlan(wb, plan)

const out = await wb.xlsx.writeBuffer()
const destino = `/tmp/${nombreArchivo(plan)}`
writeFileSync(destino, Buffer.from(out as ArrayBuffer))
console.log('exportado:', destino, `(${(Buffer.from(out as ArrayBuffer).length / 1024).toFixed(0)} KB)`)

// Reabrir y comparar contra el .xlsm original.
const rel = new ExcelJS.Workbook()
await rel.xlsx.load(Buffer.from(out as ArrayBuffer) as any)
const orig = new ExcelJS.Workbook()
await orig.xlsx.load(buf as any)

console.log('hojas:', rel.worksheets.map((w) => w.name).join(', '))

const pRel = rel.getWorksheet('Planificador')!
const pOrig = orig.getWorksheet('Planificador')!
const total = diasDelMes(plan.mes, plan.anio)

function num(v: ExcelJS.CellValue): number | null {
  if (v === null || v === undefined || v === '') return null
  const raw = typeof v === 'object' && v && 'result' in v ? (v as any).result : v
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

let ok = 0, dif = 0
plan.empleados.forEach((e, i) => {
  const fila = 10 + i
  for (let d = 1; d <= total; d++) {
    const a = num(pOrig.getCell(fila, 4 + d - 1).value)
    const b = num(pRel.getCell(fila, 4 + d - 1).value)
    if (a === b) ok++
    else { dif++; if (dif <= 8) console.log(`  DIF fila ${fila} día ${d}: orig=${a} export=${b}`) }
  }
})
console.log(`códigos Planificador: ${ok} iguales, ${dif} distintos`)

// Cabecera y fórmulas calculadas siguen presentes.
console.log('D4/D5/D6/D7:', ['D4','D5','D6','D7'].map(c => pRel.getCell(c).value).join(' | '))
const carta = rel.getWorksheet('CartaHoraria')!
console.log('Carta merges:', carta.model.merges?.length, '| E3 fórmula:', JSON.stringify(carta.getCell('E3').value))
console.log('Carta C11 fórmula intacta:', String(JSON.stringify(carta.getCell('C11').value)).includes('VLOOKUP'))
console.log('Carta E6 notificación:', carta.getCell('E6').value)
const bd = rel.getWorksheet('BD')!
console.log('BD fila1:', [1,2,3].map(c => bd.getCell(1,c).value).join(' | '))
console.log('fullCalcOnLoad:', rel.calcProperties?.fullCalcOnLoad)
