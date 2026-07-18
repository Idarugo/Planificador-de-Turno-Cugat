import ExcelJS from 'exceljs'
import { MESES, normalizarRut, planVacio, type Empleado, type Plan } from './modelo'
import { turnoPorId } from './turnos'

export type ResultadoImport = {
  plan: Plan
  advertencias: string[]
}

function texto(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'object' && 'result' in v) return String((v as { result: unknown }).result ?? '')
  if (typeof v === 'object' && 'richText' in v) {
    return (v as ExcelJS.CellRichTextValue).richText.map((r) => r.text).join('')
  }
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return String(v).trim()
}

function entero(v: ExcelJS.CellValue): number | undefined {
  if (v === null || v === undefined || v === '') return undefined
  const raw = typeof v === 'object' && 'result' in v ? (v as { result: unknown }).result : v
  const n = Number(raw)
  return Number.isInteger(n) ? n : undefined
}

function fechaISO(v: ExcelJS.CellValue): string {
  if (v instanceof Date) {
    // Excel guarda la fecha en UTC; tomamos los componentes UTC para no correr un día.
    return `${v.getUTCFullYear()}-${String(v.getUTCMonth() + 1).padStart(2, '0')}-${String(v.getUTCDate()).padStart(2, '0')}`
  }
  const t = texto(v)
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(t)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10)
  return ''
}

/**
 * Lee un planificador .xlsm/.xlsx con el formato original (hojas Planificador y BD)
 * y lo convierte al modelo de la aplicación.
 */
export async function importarPlanificador(archivo: File): Promise<ResultadoImport> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await archivo.arrayBuffer())

  const hoja = wb.getWorksheet('Planificador')
  if (!hoja) {
    throw new Error('El archivo no tiene una hoja llamada "Planificador".')
  }

  const advertencias: string[] = []
  const mesTexto = texto(hoja.getCell('D6').value).toUpperCase()
  const mesIdx = MESES.indexOf(mesTexto)
  const anio = Number(texto(hoja.getCell('D7').value)) || new Date().getFullYear()
  if (mesIdx < 0) advertencias.push(`No se reconoció el mes "${mesTexto}"; se usó el mes actual.`)

  const plan = planVacio(mesIdx >= 0 ? mesIdx + 1 : new Date().getMonth() + 1, anio)
  plan.jefeSeccion = texto(hoja.getCell('D4').value)
  plan.seccion = texto(hoja.getCell('D5').value)

  // Fechas de ingreso desde la hoja BD: A=rut, B=nombre, C=fecha de ingreso.
  const ingresos = new Map<string, string>()
  const bd = wb.getWorksheet('BD')
  if (bd) {
    bd.eachRow((fila) => {
      const rut = normalizarRut(texto(fila.getCell(1).value))
      if (!rut) return
      ingresos.set(rut, fechaISO(fila.getCell(3).value))
    })
  } else {
    advertencias.push('El archivo no tiene hoja "BD": los empleados quedaron sin fecha de ingreso.')
  }

  // Filas de empleados: parten en la 10. B=rut, C=nombre, D..AH = días 1..31.
  const PRIMERA_FILA = 10
  const COL_DIA_1 = 4 // columna D
  const empleados: Empleado[] = []
  const codigosDesconocidos = new Set<number>()

  for (let f = PRIMERA_FILA; f <= 200; f++) {
    const fila = hoja.getRow(f)
    const rut = normalizarRut(texto(fila.getCell(2).value))
    const nombre = texto(fila.getCell(3).value)
    // La hoja trae notas al pie en la columna del RUT, así que solo se aceptan
    // filas cuyo RUT tenga la estructura correcta. "Rut erroneo" es lo que
    // devuelve la fórmula original cuando el RUT no está en la hoja BD.
    if (!/^\d{7,8}[0-9K]$/.test(rut)) continue
    if (!nombre || nombre.toLowerCase() === 'rut erroneo') {
      advertencias.push(`Fila ${f}: el RUT ${rut} no tiene nombre en la hoja BD y se omitió.`)
      continue
    }

    empleados.push({ rut, nombre, fechaIngreso: ingresos.get(rut) ?? '' })
    const asignacion: Record<number, number> = {}
    for (let d = 1; d <= 31; d++) {
      const c = entero(fila.getCell(COL_DIA_1 + d - 1).value)
      if (c === undefined) continue
      if (!turnoPorId(c)) {
        codigosDesconocidos.add(c)
        continue
      }
      asignacion[d] = c
    }
    plan.asignaciones[rut] = asignacion
  }

  plan.empleados = empleados
  if (!empleados.length) advertencias.push('No se encontraron empleados en la hoja Planificador.')
  if (codigosDesconocidos.size) {
    advertencias.push(
      `Códigos que no existen en el catálogo y se omitieron: ${[...codigosDesconocidos].join(', ')}.`,
    )
  }

  return { plan, advertencias }
}
