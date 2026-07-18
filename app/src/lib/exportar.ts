import ExcelJS from 'exceljs'
import { MESES, type Plan } from './modelo'

/** Primera fila de datos de empleados en la hoja Planificador. */
const FILA_EMP = 10
/** Última fila que la plantilla tiene preparada con fórmulas (100 empleados). */
const FILA_EMP_MAX = 109
/** Columna del primer día (D). El día d va en la columna COL_DIA_1 + d - 1. */
const COL_DIA_1 = 4

/**
 * RUT tal como lo guarda el archivo original: numérico cuando son solo dígitos,
 * texto cuando termina en K. Se respeta para que los MATCH/VLOOKUP de las hojas
 * calculadas (nombre, carta horaria, PG) encuentren la fila en BD.
 */
function valorRut(rut: string): number | string {
  return /^\d+$/.test(rut) ? Number(rut) : rut
}

function fechaExcel(iso: string): Date | null {
  if (!iso) return null
  const [a, m, d] = iso.split('-').map(Number)
  if (!a || !m || !d) return null
  // Mediodía UTC evita que un desfase horario corra la fecha un día.
  return new Date(Date.UTC(a, m - 1, d, 12))
}

/**
 * Llena una plantilla ya cargada con los datos del plan. No dibuja nada: solo
 * escribe en las celdas de origen (cabecera, hoja BD y matriz de códigos). Las
 * hojas Carta Horaria, PG y las columnas de totales son fórmulas que Excel
 * recalcula al abrir. Separada de la descarga para poder probarla sin navegador.
 */
export function inyectarPlan(wb: ExcelJS.Workbook, plan: Plan): void {
  const hojaPlan = wb.getWorksheet('Planificador')
  const hojaBD = wb.getWorksheet('BD')
  if (!hojaPlan || !hojaBD) throw new Error('La plantilla no tiene las hojas esperadas.')

  // Cabecera. El mes va como nombre en mayúsculas, igual que el original, porque
  // las fórmulas de día de la semana arman la fecha con "día-MES-año".
  hojaPlan.getCell('D4').value = plan.jefeSeccion
  hojaPlan.getCell('D5').value = plan.seccion
  hojaPlan.getCell('D6').value = MESES[plan.mes - 1]
  hojaPlan.getCell('D7').value = plan.anio

  // Hoja BD: rut, nombre y fecha de ingreso. Es la fuente de los nombres y de la
  // antigüedad, ambos resueltos por fórmula en las demás hojas.
  plan.empleados.forEach((e, i) => {
    const fila = i + 1
    hojaBD.getCell(fila, 1).value = valorRut(e.rut)
    hojaBD.getCell(fila, 2).value = e.nombre
    const f = fechaExcel(e.fechaIngreso)
    hojaBD.getCell(fila, 3).value = f
    if (f) hojaBD.getCell(fila, 3).numFmt = 'dd-mm-yyyy'
  })

  // Matriz de la hoja Planificador: RUT y código por día. El nombre (columna C),
  // las teóricas (AI) y la fecha (AJ) ya son fórmulas en la plantilla.
  for (let i = 0; i < FILA_EMP_MAX - FILA_EMP + 1; i++) {
    const fila = FILA_EMP + i
    const e = plan.empleados[i]
    if (e) {
      hojaPlan.getCell(fila, 2).value = valorRut(e.rut)
      for (let d = 1; d <= 31; d++) {
        const codigo = plan.asignaciones[e.rut]?.[d]
        hojaPlan.getCell(fila, COL_DIA_1 + d - 1).value = codigo ?? null
      }
    } else {
      // Filas sobrantes de la plantilla: limpiar por si traían algo.
      hojaPlan.getCell(fila, 2).value = null
      for (let d = 1; d <= 31; d++) hojaPlan.getCell(fila, COL_DIA_1 + d - 1).value = null
    }
  }

  // Fecha de notificación en la Carta Horaria, si el usuario la puso.
  const carta = wb.getWorksheet('CartaHoraria')
  if (carta && plan.fechaNotificacion) {
    const f = fechaExcel(plan.fechaNotificacion)
    for (const celda of ['E6', 'U6']) {
      carta.getCell(celda).value = f
      carta.getCell(celda).numFmt = 'dd-mm-yyyy'
    }
  }

  wb.calcProperties.fullCalcOnLoad = true
}

export function nombreArchivo(plan: Plan): string {
  const seccion = plan.seccion.trim().replace(/\s+/g, '_') || 'Seccion'
  return `Planificacion_${seccion}_${MESES[plan.mes - 1]}_${plan.anio}.xlsx`
}
