import { REGLAS_POR_DEFECTO, type Plan } from './modelo'

const CLAVE_PLANES = 'planificador.planes.v1'
const CLAVE_PATRONES = 'planificador.patrones.v1'

/**
 * Un patrón es una semana tipo (lunes a domingo) que se puede estampar sobre el
 * mes completo. Es el atajo que reemplaza copiar y pegar en Excel.
 */
export type Patron = {
  id: string
  nombre: string
  /** 7 códigos, de lunes a domingo. null = no tocar ese día. */
  dias: (number | null)[]
}

function leer<T>(clave: string, porDefecto: T): T {
  try {
    const raw = localStorage.getItem(clave)
    if (!raw) return porDefecto
    return JSON.parse(raw) as T
  } catch {
    return porDefecto
  }
}

function escribir(clave: string, valor: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor))
  } catch (e) {
    console.warn('No se pudo guardar en localStorage', e)
  }
}

export function cargarPlanes(): Plan[] {
  const planes = leer<Plan[]>(CLAVE_PLANES, [])
  // Los planes guardados antes de agregar una regla no la traen; se completa.
  return planes.map((p) => ({ ...p, reglas: { ...REGLAS_POR_DEFECTO, ...p.reglas } }))
}

export function guardarPlan(plan: Plan) {
  const planes = cargarPlanes()
  const i = planes.findIndex((p) => p.id === plan.id)
  const actualizado = { ...plan, actualizado: new Date().toISOString() }
  if (i >= 0) planes[i] = actualizado
  else planes.push(actualizado)
  escribir(CLAVE_PLANES, planes)
}

export function eliminarPlan(id: string) {
  escribir(
    CLAVE_PLANES,
    cargarPlanes().filter((p) => p.id !== id),
  )
}

export function cargarPatrones(): Patron[] {
  return leer<Patron[]>(CLAVE_PATRONES, [])
}

export function guardarPatron(patron: Patron) {
  const patrones = cargarPatrones()
  const i = patrones.findIndex((p) => p.id === patron.id)
  if (i >= 0) patrones[i] = patron
  else patrones.push(patron)
  escribir(CLAVE_PATRONES, patrones)
}

export function eliminarPatron(id: string) {
  escribir(
    CLAVE_PATRONES,
    cargarPatrones().filter((p) => p.id !== id),
  )
}
