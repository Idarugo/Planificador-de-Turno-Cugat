export type Empleado = {
  /** RUT con dígito verificador, sin puntos ni guión. Es la llave del empleado. */
  rut: string
  nombre: string
  /** Fecha de ingreso en formato ISO yyyy-mm-dd. */
  fechaIngreso: string
}

/** Códigos de turno por día del mes. La llave es el día (1..31). */
export type AsignacionMes = Record<number, number>

export type Reglas = {
  /** Jornada ordinaria semanal en horas (Ley 21.561: 44 h desde 2024, 42 h desde 2026). */
  jornadaSemanalHoras: number
  /** Tolerancia en minutos antes de marcar exceso o déficit semanal. */
  toleranciaSemanalMin: number
  /** Máximo de horas de jornada diaria. */
  jornadaDiariaMaxHoras: number
  /** Máximo de días consecutivos trabajados sin descanso. */
  diasConsecutivosMax: number
  /** Domingos de descanso mínimos en el mes. */
  domingosDescansoMin: number
  /** Descanso mínimo entre el fin de un turno y el inicio del siguiente, en horas. */
  descansoEntreTurnosHoras: number
  /** Personas trabajando por día bajo las cuales se avisa subdotación. 0 = sin control. */
  coberturaMinima: number
  /** Fecha de corte que separa personal antiguo de personal nuevo (ISO). */
  fechaCortePersonal: string
}

export const REGLAS_POR_DEFECTO: Reglas = {
  jornadaSemanalHoras: 44,
  toleranciaSemanalMin: 0,
  jornadaDiariaMaxHoras: 10,
  diasConsecutivosMax: 6,
  domingosDescansoMin: 2,
  descansoEntreTurnosHoras: 12,
  coberturaMinima: 0,
  fechaCortePersonal: '2026-04-13',
}

export type Plan = {
  id: string
  jefeSeccion: string
  seccion: string
  /** 1..12 */
  mes: number
  anio: number
  /** Fecha de notificación al colaborador (ISO), va en la carta horaria. */
  fechaNotificacion: string
  empleados: Empleado[]
  /** rut -> día -> código de turno */
  asignaciones: Record<string, AsignacionMes>
  reglas: Reglas
  actualizado: string
}

export const MESES = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
]

export const DIAS_CORTOS = ['LU', 'MA', 'MI', 'JU', 'VI', 'SA', 'DO']

export function diasDelMes(mes: number, anio: number): number {
  return new Date(anio, mes, 0).getDate()
}

/** Día de la semana en base ISO: 1 = lunes … 7 = domingo (igual que WEEKDAY(fecha;2) de Excel). */
export function diaSemanaISO(dia: number, mes: number, anio: number): number {
  const d = new Date(anio, mes - 1, dia).getDay()
  return d === 0 ? 7 : d
}

export function esDomingo(dia: number, mes: number, anio: number): boolean {
  return diaSemanaISO(dia, mes, anio) === 7
}

/**
 * Re-alinea las asignaciones de un colaborador de un periodo a otro por día de
 * la semana: el 1er lunes del mes viejo pasa al 1er lunes del nuevo, el 2° al 2°,
 * etc. Preserva la rotación semana a semana. Los días que no tienen equivalente
 * en el nuevo mes (p. ej. un 5° lunes que ya no existe) se descartan.
 */
export function realinearPorDiaSemana(
  asignaciones: AsignacionMes,
  mesV: number,
  anioV: number,
  mesN: number,
  anioN: number,
): AsignacionMes {
  const totalV = diasDelMes(mesV, anioV)
  const totalN = diasDelMes(mesN, anioN)
  // Días del nuevo mes agrupados por día de la semana, en orden.
  const porDow: Record<number, number[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] }
  for (let d = 1; d <= totalN; d++) porDow[diaSemanaISO(d, mesN, anioN)].push(d)

  const usados: Record<number, number> = {}
  const nuevas: AsignacionMes = {}
  for (let d = 1; d <= totalV; d++) {
    const codigo = asignaciones[d]
    if (codigo === undefined) continue
    const w = diaSemanaISO(d, mesV, anioV)
    const ocurrencia = usados[w] ?? 0
    usados[w] = ocurrencia + 1
    const destino = porDow[w][ocurrencia]
    if (destino !== undefined) nuevas[destino] = codigo
  }
  return nuevas
}

/**
 * Personal antiguo es quien ingresó antes de la fecha de corte. La distinción
 * viene del planificador original, que la usaba para el trato de los domingos.
 */
export function esPersonalAntiguo(e: Empleado, reglas: Reglas): boolean {
  if (!e.fechaIngreso) return false
  return e.fechaIngreso < reglas.fechaCortePersonal
}

export function planVacio(mes: number, anio: number): Plan {
  return {
    id: crypto.randomUUID(),
    jefeSeccion: '',
    seccion: '',
    mes,
    anio,
    fechaNotificacion: '',
    empleados: [],
    asignaciones: {},
    reglas: { ...REGLAS_POR_DEFECTO },
    actualizado: new Date().toISOString(),
  }
}

/** Normaliza un RUT a mayúsculas sin puntos, guiones ni espacios. */
export function normalizarRut(rut: string): string {
  return rut.replace(/[.\-\s]/g, '').toUpperCase()
}

/** Valida el dígito verificador del RUT chileno (módulo 11). */
export function rutValido(rut: string): boolean {
  const limpio = normalizarRut(rut)
  if (!/^\d{7,8}[0-9K]$/.test(limpio)) return false
  const cuerpo = limpio.slice(0, -1)
  const dv = limpio.slice(-1)
  let suma = 0
  let mult = 2
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * mult
    mult = mult === 7 ? 2 : mult + 1
  }
  const resto = 11 - (suma % 11)
  const esperado = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto)
  return dv === esperado
}

export function formatearRut(rut: string): string {
  const limpio = normalizarRut(rut)
  if (limpio.length < 2) return limpio
  const cuerpo = limpio.slice(0, -1)
  const dv = limpio.slice(-1)
  return `${cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${dv}`
}
