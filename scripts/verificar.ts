// Verificación end-to-end contra el .xlsm real: importar → validar → contrastar
// cada día de cada colaborador contra la CartaHoraria que genera el Excel original.
import { readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { importarPlanificador } from '../src/lib/importar'
import { validarPlan } from '../src/lib/reglas'
import { minutosAHHMM, turnoPorId } from '../src/lib/turnos'

const RUTA = '/Users/marcelohidalgopinto/React/Planificador de Turno Cugat/planificador de turno panaderia.xlsm'

function txt(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'object' && 'richText' in v) return (v as any).richText.map((r: any) => r.text).join('')
  // Celda con fórmula: solo sirve el resultado cacheado. Sin caché, se trata como vacía.
  if (typeof v === 'object' && ('formula' in v || 'sharedFormula' in v)) {
    return String((v as any).result ?? '').trim()
  }
  if (typeof v === 'object' && 'result' in v) return String((v as any).result ?? '').trim()
  return String(v).trim()
}

const buf = readFileSync(RUTA)
const fakeFile = { arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) } as File

const { plan, advertencias } = await importarPlanificador(fakeFile)
console.log('sección:', plan.seccion, '| jefe:', plan.jefeSeccion, '| mes:', plan.mes, plan.anio)
console.log('empleados:', plan.empleados.length)
console.log('advertencias:', advertencias.length ? advertencias : '(ninguna)')

const v = validarPlan(plan)
console.log('\n--- horas por empleado ---')
for (const r of v.resumen) {
  console.log(`${r.nombre.trim().padEnd(30)} ${minutosAHHMM(r.minutosMes).padStart(7)}  trab=${r.diasTrabajados} desc=${r.diasDescanso} domDesc=${r.domingosDescanso} sinAsig=${r.diasSinAsignar}`)
}

// La CartaHoraria del Excel tiene dos bloques: días 1-15 en C..Q y 16-31 en S..
const wb = new ExcelJS.Workbook()
await wb.xlsx.load(buf as any)
const carta = wb.getWorksheet('CartaHoraria')!

function colDeDia(d: number): number {
  return d <= 15 ? 3 + (d - 1) : 19 + (d - 16)
}

console.log('\n--- contraste app vs CartaHoraria del Excel, día por día ---')
let ok = 0, dif = 0, saltados = 0
for (let f = 11; f <= 40; f++) {
  const nombre = txt(carta.getCell(f, 2).value)
  if (!nombre) continue
  const emp = plan.empleados.find((e) => e.nombre.trim() === nombre.trim())
  if (!emp) { console.log('  no está en la app:', nombre); continue }
  for (let d = 1; d <= 31; d++) {
    const bruto = txt(carta.getCell(f, colDeDia(d)).value)
    if (!bruto || bruto.includes('#') || bruto === '[object Object]') { saltados++; continue }
    const esperado = bruto.replace(/-$/, '')
    const mio = turnoPorId(plan.asignaciones[emp.rut]?.[d])?.etiqueta ?? '—'
    if (mio === esperado) ok++
    else { dif++; if (dif <= 10) console.log(`  DIF ${nombre.trim()} día ${d}: app="${mio}" excel="${esperado}"`) }
  }
}
console.log(`celdas iguales: ${ok} | distintas: ${dif} | sin dato en Excel: ${saltados}`)

const errs = v.hallazgos.filter(h => h.severidad === 'error')
console.log(`\nhallazgos: ${errs.length} errores, ${v.hallazgos.length - errs.length} avisos`)
for (const h of errs) console.log(`  [${h.regla}] ${h.nombre.trim()}: ${h.mensaje}`)
