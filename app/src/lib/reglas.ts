import {
  DESCANSO,
  hhmmAMinutos,
  minutosAHHMM,
  turnoPorId,
} from './turnos'
import {
  diaSemanaISO,
  diasDelMes,
  esDomingo,
  esPersonalAntiguo,
  type Empleado,
  type Plan,
} from './modelo'

export type Severidad = 'error' | 'aviso'

export type Hallazgo = {
  severidad: Severidad
  /** Identificador estable de la regla, para agrupar y filtrar. */
  regla: string
  rut: string
  nombre: string
  /** Día del mes al que se ancla el hallazgo, si aplica. */
  dia?: number
  mensaje: string
}

export type ResumenEmpleado = {
  rut: string
  nombre: string
  /** Minutos teóricos totales del mes. */
  minutosMes: number
  diasTrabajados: number
  diasDescanso: number
  domingosDescanso: number
  domingosTrabajados: number
  diasSinAsignar: number
  /** Minutos por semana ISO del mes, en orden. */
  semanas: SemanaResumen[]
}

export type SemanaResumen = {
  /** Días del mes que caen en esta semana. */
  dias: number[]
  minutos: number
  /** Diferencia contra la jornada semanal pactada, en minutos. */
  diferencia: number
  /** true si la semana está completa dentro del mes (lunes a domingo). */
  completa: boolean
}

export type Validacion = {
  hallazgos: Hallazgo[]
  resumen: ResumenEmpleado[]
  /** Cobertura por día: cuántas personas trabajan cada día del mes. */
  cobertura: Record<number, number>
}

function codigo(plan: Plan, rut: string, dia: number): number | undefined {
  return plan.asignaciones[rut]?.[dia]
}

/**
 * Agrupa los días del mes en semanas ISO (lunes a domingo). La primera y la
 * última semana pueden quedar incompletas porque el mes las corta.
 */
export function semanasDelMes(mes: number, anio: number): SemanaResumen[] {
  const total = diasDelMes(mes, anio)
  const semanas: SemanaResumen[] = []
  let actual: number[] = []
  for (let d = 1; d <= total; d++) {
    actual.push(d)
    if (diaSemanaISO(d, mes, anio) === 7) {
      semanas.push({ dias: actual, minutos: 0, diferencia: 0, completa: actual.length === 7 })
      actual = []
    }
  }
  if (actual.length) {
    semanas.push({ dias: actual, minutos: 0, diferencia: 0, completa: false })
  }
  return semanas
}

function minutosDeDia(plan: Plan, rut: string, dia: number): number {
  const c = codigo(plan, rut, dia)
  if (c === undefined) return 0
  return turnoPorId(c)?.minutos ?? 0
}

function resumirEmpleado(plan: Plan, e: Empleado): ResumenEmpleado {
  const total = diasDelMes(plan.mes, plan.anio)
  const semanas = semanasDelMes(plan.mes, plan.anio)
  const jornadaMin = plan.reglas.jornadaSemanalHoras * 60

  let minutosMes = 0
  let diasTrabajados = 0
  let diasDescanso = 0
  let domingosDescanso = 0
  let domingosTrabajados = 0
  let diasSinAsignar = 0

  for (let d = 1; d <= total; d++) {
    const c = codigo(plan, e.rut, d)
    if (c === undefined) {
      diasSinAsignar++
      continue
    }
    const dom = esDomingo(d, plan.mes, plan.anio)
    if (c === DESCANSO) {
      diasDescanso++
      if (dom) domingosDescanso++
      continue
    }
    diasTrabajados++
    if (dom) domingosTrabajados++
    minutosMes += minutosDeDia(plan, e.rut, d)
  }

  for (const s of semanas) {
    s.minutos = s.dias.reduce((acc, d) => acc + minutosDeDia(plan, e.rut, d), 0)
    // Solo tiene sentido comparar contra la jornada pactada en semanas completas.
    s.diferencia = s.completa ? s.minutos - jornadaMin : 0
  }

  return {
    rut: e.rut,
    nombre: e.nombre,
    minutosMes,
    diasTrabajados,
    diasDescanso,
    domingosDescanso,
    domingosTrabajados,
    diasSinAsignar,
    semanas,
  }
}

function validarEmpleado(plan: Plan, e: Empleado, res: ResumenEmpleado): Hallazgo[] {
  const h: Hallazgo[] = []
  const r = plan.reglas
  const total = diasDelMes(plan.mes, plan.anio)
  const base = { rut: e.rut, nombre: e.nombre }

  // Días sin asignar.
  if (res.diasSinAsignar > 0) {
    h.push({
      ...base,
      severidad: 'aviso',
      regla: 'sin-asignar',
      mensaje: `${res.diasSinAsignar} día(s) del mes sin turno asignado.`,
    })
  }

  // Jornada semanal.
  for (const s of res.semanas) {
    if (!s.completa) continue
    const diff = s.diferencia
    if (Math.abs(diff) <= r.toleranciaSemanalMin) continue
    const rango = `${s.dias[0]} al ${s.dias[s.dias.length - 1]}`
    h.push({
      ...base,
      severidad: diff > 0 ? 'error' : 'aviso',
      regla: diff > 0 ? 'exceso-semanal' : 'deficit-semanal',
      dia: s.dias[0],
      mensaje:
        diff > 0
          ? `Semana del ${rango}: ${minutosAHHMM(s.minutos)} planificadas, ${minutosAHHMM(diff)} sobre la jornada de ${r.jornadaSemanalHoras} h.`
          : `Semana del ${rango}: ${minutosAHHMM(s.minutos)} planificadas, ${minutosAHHMM(-diff)} bajo la jornada de ${r.jornadaSemanalHoras} h.`,
    })
  }

  // Un descanso por semana como mínimo.
  for (const s of res.semanas) {
    if (!s.completa) continue
    const conDescanso = s.dias.some((d) => codigo(plan, e.rut, d) === DESCANSO)
    if (!conDescanso) {
      h.push({
        ...base,
        severidad: 'error',
        regla: 'sin-descanso-semanal',
        dia: s.dias[0],
        mensaje: `Semana del ${s.dias[0]} al ${s.dias[s.dias.length - 1]}: no tiene ningún día de descanso.`,
      })
    }
  }

  // Jornada diaria máxima.
  for (let d = 1; d <= total; d++) {
    const min = minutosDeDia(plan, e.rut, d)
    if (min > r.jornadaDiariaMaxHoras * 60) {
      h.push({
        ...base,
        severidad: 'error',
        regla: 'jornada-diaria',
        dia: d,
        mensaje: `Día ${d}: jornada de ${minutosAHHMM(min)} supera el máximo diario de ${r.jornadaDiariaMaxHoras} h.`,
      })
    }
  }

  // Días consecutivos trabajados.
  let racha = 0
  let inicioRacha = 0
  for (let d = 1; d <= total + 1; d++) {
    const trabaja = d <= total && codigo(plan, e.rut, d) !== undefined && codigo(plan, e.rut, d) !== DESCANSO
    if (trabaja) {
      if (racha === 0) inicioRacha = d
      racha++
    } else {
      if (racha > r.diasConsecutivosMax) {
        h.push({
          ...base,
          severidad: 'error',
          regla: 'dias-consecutivos',
          dia: inicioRacha,
          mensaje: `${racha} días seguidos trabajados desde el ${inicioRacha}; el máximo es ${r.diasConsecutivosMax}.`,
        })
      }
      racha = 0
    }
  }

  // Descanso mínimo entre turnos.
  const minEntre = r.descansoEntreTurnosHoras * 60
  for (let d = 1; d < total; d++) {
    const a = turnoPorId(codigo(plan, e.rut, d))
    const b = turnoPorId(codigo(plan, e.rut, d + 1))
    if (!a || !b || !a.salida || !b.entrada) continue
    // Salida del día d medida desde su medianoche; entrada del día d+1 cae 24 h después.
    const salida = hhmmAMinutos(a.salida)
    const entrada = hhmmAMinutos(b.entrada) + 24 * 60
    const brecha = entrada - salida
    if (brecha < minEntre) {
      h.push({
        ...base,
        severidad: 'aviso',
        regla: 'descanso-entre-turnos',
        dia: d + 1,
        mensaje: `Entre el día ${d} (sale ${a.salida}) y el ${d + 1} (entra ${b.entrada}) hay ${minutosAHHMM(brecha)} de descanso; el mínimo configurado es ${r.descansoEntreTurnosHoras} h.`,
      })
    }
  }

  // Domingos de descanso.
  const domingosDelMes: number[] = []
  for (let d = 1; d <= total; d++) if (esDomingo(d, plan.mes, plan.anio)) domingosDelMes.push(d)
  const exigidos = Math.min(r.domingosDescansoMin, domingosDelMes.length)
  if (esPersonalAntiguo(e, r) && res.domingosDescanso < exigidos) {
    h.push({
      ...base,
      severidad: 'error',
      regla: 'domingos-descanso',
      mensaje: `Personal antiguo con ${res.domingosDescanso} domingo(s) de descanso; se exigen al menos ${exigidos}.`,
    })
  }

  return h
}

export function validarPlan(plan: Plan): Validacion {
  const resumen = plan.empleados.map((e) => resumirEmpleado(plan, e))
  const porRut = new Map(resumen.map((r) => [r.rut, r]))
  const hallazgos: Hallazgo[] = []
  for (const e of plan.empleados) {
    const r = porRut.get(e.rut)
    if (r) hallazgos.push(...validarEmpleado(plan, e, r))
  }

  const cobertura: Record<number, number> = {}
  const total = diasDelMes(plan.mes, plan.anio)
  for (let d = 1; d <= total; d++) {
    cobertura[d] = plan.empleados.filter((e) => {
      const c = codigo(plan, e.rut, d)
      return c !== undefined && c !== DESCANSO
    }).length
  }

  // Subdotación: días con menos gente trabajando que el mínimo configurado.
  if (plan.reglas.coberturaMinima > 0 && plan.empleados.length) {
    for (let d = 1; d <= total; d++) {
      if (cobertura[d] < plan.reglas.coberturaMinima) {
        hallazgos.push({
          severidad: 'aviso',
          regla: 'cobertura-minima',
          rut: '',
          nombre: `Día ${d}`,
          dia: d,
          mensaje: `Día ${d}: ${cobertura[d]} persona(s) trabajando; el mínimo configurado es ${plan.reglas.coberturaMinima}.`,
        })
      }
    }
  }

  const orden: Record<Severidad, number> = { error: 0, aviso: 1 }
  hallazgos.sort((a, b) => orden[a.severidad] - orden[b.severidad] || a.nombre.localeCompare(b.nombre))

  return { hallazgos, resumen, cobertura }
}
