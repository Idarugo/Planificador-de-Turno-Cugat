import ExcelJS from 'exceljs'
import type { Plan } from './modelo'
import { inyectarPlan, nombreArchivo } from './exportar'
// La plantilla es el .xlsm original vaciado de datos: conserva formato, fórmulas,
// catálogo de turnos y textos legales. Vite la sirve como URL para descargarla.
import plantillaUrl from '../assets/plantilla.xlsx?url'

async function cargarPlantilla(): Promise<ExcelJS.Workbook> {
  const resp = await fetch(plantillaUrl)
  if (!resp.ok) throw new Error('No se pudo cargar la plantilla de exportación.')
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await resp.arrayBuffer())
  return wb
}

export async function construirLibro(plan: Plan): Promise<ExcelJS.Buffer> {
  const wb = await cargarPlantilla()
  inyectarPlan(wb, plan)
  return wb.xlsx.writeBuffer()
}

export async function exportarExcel(plan: Plan) {
  const buffer = await construirLibro(plan)
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombreArchivo(plan)
  a.click()
  URL.revokeObjectURL(url)
}
