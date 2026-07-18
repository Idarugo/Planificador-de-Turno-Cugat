import { diaSemanaISO, diasDelMes, type Plan } from './modelo'
import { DESCANSO, hhmmAMinutos, turnoPorId, type Turno } from './turnos'

export type Franja = 'manana' | 'tarde' | 'noche'

/** Clasifica un turno por su hora de entrada (o si cruza la medianoche). */
export function franjaDe(t: Turno): Franja {
  if (!t.entrada || !t.salida) return 'manana'
  const ent = hhmmAMinutos(t.entrada)
  const sal = hhmmAMinutos(t.salida)
  const cruzaMedianoche = sal <= ent
  if (cruzaMedianoche || ent >= 18 * 60) return 'noche'
  if (ent >= 12 * 60) return 'tarde'
  return 'manana'
}

export type EquidadEmpleado = {
  rut: string
  nombre: string
  minutos: number
  turnos: number
  domingosTrabajados: number
  sabadosTrabajados: number
  finesSemana: number
  manana: number
  tarde: number
  noche: number
}

function codigo(plan: Plan, rut: string, dia: number): number | undefined {
  return plan.asignaciones[rut]?.[dia]
}

/** Reparto de carga y de turnos por persona, para revisar equidad del mes. */
export function analizarEquidad(plan: Plan): EquidadEmpleado[] {
  const total = diasDelMes(plan.mes, plan.anio)
  return plan.empleados.map((e) => {
    const r: EquidadEmpleado = {
      rut: e.rut,
      nombre: e.nombre,
      minutos: 0,
      turnos: 0,
      domingosTrabajados: 0,
      sabadosTrabajados: 0,
      finesSemana: 0,
      manana: 0,
      tarde: 0,
      noche: 0,
    }
    for (let d = 1; d <= total; d++) {
      const c = codigo(plan, e.rut, d)
      if (c === undefined || c === DESCANSO) continue
      const t = turnoPorId(c)
      if (!t) continue
      r.turnos++
      r.minutos += t.minutos
      const dow = diaSemanaISO(d, plan.mes, plan.anio)
      if (dow === 7) r.domingosTrabajados++
      if (dow === 6) r.sabadosTrabajados++
      if (dow === 6 || dow === 7) r.finesSemana++
      r[franjaDe(t)]++
    }
    return r
  })
}

/**
 * Personas trabajando en cada hora (0..23) de un día. Un turno cubre una hora si
 * hay solape; los turnos que cruzan la medianoche cuentan hasta las 24 h.
 */
export function coberturaPorHora(plan: Plan, dia: number): number[] {
  const horas = new Array(24).fill(0)
  for (const e of plan.empleados) {
    const c = codigo(plan, e.rut, dia)
    if (c === undefined || c === DESCANSO) continue
    const t = turnoPorId(c)
    if (!t || !t.entrada || !t.salida) continue
    const ent = hhmmAMinutos(t.entrada)
    let sal = hhmmAMinutos(t.salida)
    if (sal <= ent) sal += 24 * 60 // cruza medianoche
    for (let h = 0; h < 24; h++) {
      const ini = h * 60
      const fin = ini + 60
      // Solape con [ent, sal) considerando también el tramo desplazado 24 h.
      if ((ent < fin && sal > ini) || (ent < fin + 24 * 60 && sal > ini + 24 * 60)) horas[h]++
    }
  }
  return horas
}

export type TurnoDelDia = {
  rut: string
  nombre: string
  turno: Turno
  /** Inicio y fin en minutos desde medianoche; fin puede pasar de 1440 si cruza. */
  inicio: number
  fin: number
}

/** Turnos trabajados en un día, ordenados por hora de entrada, para la línea de tiempo. */
export function turnosDelDia(plan: Plan, dia: number): TurnoDelDia[] {
  const res: TurnoDelDia[] = []
  for (const e of plan.empleados) {
    const c = codigo(plan, e.rut, dia)
    if (c === undefined || c === DESCANSO) continue
    const t = turnoPorId(c)
    if (!t || !t.entrada || !t.salida) continue
    const inicio = hhmmAMinutos(t.entrada)
    let fin = hhmmAMinutos(t.salida)
    if (fin <= inicio) fin += 24 * 60
    res.push({ rut: e.rut, nombre: e.nombre, turno: t, inicio, fin })
  }
  return res.sort((a, b) => a.inicio - b.inicio || a.fin - b.fin)
}

export type Kpis = {
  personas: number
  minutosMes: number
  minutosPromedio: number
  turnos: number
  diasDelMes: number
  coberturaMin: number
  coberturaMax: number
  coberturaProm: number
}

export function calcularKpis(plan: Plan, coberturaPorDia: Record<number, number>): Kpis {
  const total = diasDelMes(plan.mes, plan.anio)
  const eq = analizarEquidad(plan)
  const minutosMes = eq.reduce((a, e) => a + e.minutos, 0)
  const turnos = eq.reduce((a, e) => a + e.turnos, 0)
  const cobs = Array.from({ length: total }, (_, i) => coberturaPorDia[i + 1] ?? 0)
  return {
    personas: plan.empleados.length,
    minutosMes,
    minutosPromedio: plan.empleados.length ? Math.round(minutosMes / plan.empleados.length) : 0,
    turnos,
    diasDelMes: total,
    coberturaMin: cobs.length ? Math.min(...cobs) : 0,
    coberturaMax: cobs.length ? Math.max(...cobs) : 0,
    coberturaProm: cobs.length ? Math.round((cobs.reduce((a, b) => a + b, 0) / cobs.length) * 10) / 10 : 0,
  }
}
