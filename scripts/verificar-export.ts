import { readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { inyectarPlan } from '../src/lib/exportar'
import { turnoPorId } from '../src/lib/turnos'
import { planVacio } from '../src/lib/modelo'

// Plan sintético con códigos nuevos del formato 2026
const plan = planVacio(9, 2026)
plan.seccion = 'PRUEBA'
plan.jefeSeccion = 'SANDRA AROS SALINAS'
plan.empleados = [
  { rut: '119511852', nombre: 'SANDRA AROS SALINAS', fechaIngreso: '2008-05-13' },
  { rut: '18049040K', nombre: 'JONATHAN RIVAS', fechaIngreso: '2026-04-17' },
]
// día -> código: incluye 149 (normal), 29 (S-COL), 959 (nuevo), -1 (descanso)
plan.asignaciones['119511852'] = { 1: 149, 2: 29, 3: 959, 4: -1, 5: 636 }
plan.asignaciones['18049040K'] = { 1: 116, 2: 116, 3: -1, 4: 959, 5: 29 }

console.log('Códigos resueltos por el catálogo:')
for (const id of [149, 29, 959, -1, 636, 116]) console.log('  ', id, '->', JSON.stringify(turnoPorId(id)?.etiqueta), turnoPorId(id)?turnoPorId(id)!.colacion:'-')

const wb = new ExcelJS.Workbook()
await wb.xlsx.load(readFileSync(process.cwd()+'/src/assets/plantilla.xlsx') as any)
inyectarPlan(wb, plan)
const buf = await wb.xlsx.writeBuffer()
const rel = new ExcelJS.Workbook(); await rel.xlsx.load(buf as any)

const p = rel.getWorksheet('Planificador')!
console.log('\nPlanificador escrito:')
console.log('  D4/D6/D7:', p.getCell('D4').value, '/', p.getCell('D6').value, '/', p.getCell('D7').value)
console.log('  fila10 B + D..H:', p.getCell(10,2).value, [4,5,6,7,8].map(c=>p.getCell(10,c).value))
console.log('  fila11 B + D..H:', p.getCell(11,2).value, [4,5,6,7,8].map(c=>p.getCell(11,c).value))

// ¿El catálogo AK:AO de la plantilla contiene 959 y 29? (para que la carta resuelva)
function raw(v:any){ return v && typeof v==='object' && 'result' in v ? v.result : v }
const ak = new Map<number,any>()
for (let r=2;r<=p.rowCount;r++){ const id=Number(raw(p.getCell(r,37).value)); if(Number.isInteger(id)) ak.set(id,[raw(p.getCell(r,38).value),raw(p.getCell(r,39).value),raw(p.getCell(r,40).value)]) }
console.log('\nCatálogo AK:AO en plantilla contiene 959:', ak.has(959), JSON.stringify(ak.get(959)))
console.log('Catálogo AK:AO en plantilla contiene 29:', ak.has(29), JSON.stringify(ak.get(29)))
console.log('BD fila1:', rel.getWorksheet('BD')!.getCell(1,1).value, '/', rel.getWorksheet('BD')!.getCell(1,2).value)
console.log('CartaHoraria C11 fórmula intacta:', String(JSON.stringify(rel.getWorksheet('CartaHoraria')!.getCell('C11').value)).includes('VLOOKUP'))
