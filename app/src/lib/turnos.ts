import catalogoRaw from '../data/catalogo.json'

export const DESCANSO = -1

export type TurnoRaw = {
  id: number
  entrada: string | null
  salida: string | null
  colacion: string | null
  teoricas: string | null
}

export type Turno = {
  id: number
  entrada: string | null
  salida: string | null
  colacion: string | null
  /** Horas teóricas del turno expresadas en minutos. DESCANSO = 0. */
  minutos: number
  /** Etiqueta que se imprime en la carta horaria, ej. "07:00-15:30" o "DESCANSO". */
  etiqueta: string
  /** Texto normalizado para búsqueda por teclado. */
  buscar: string
}

export function hhmmAMinutos(v: string | null | undefined): number {
  if (!v) return 0
  const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim())
  if (!m) return 0
  return Number(m[1]) * 60 + Number(m[2])
}

export function minutosAHHMM(min: number): string {
  const signo = min < 0 ? '-' : ''
  const abs = Math.abs(Math.round(min))
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return `${signo}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function minutosAHorasDecimal(min: number): number {
  return Math.round((min / 60) * 100) / 100
}

function construir(t: TurnoRaw): Turno {
  const esDescanso = t.id === DESCANSO || t.entrada === 'DESCANSO'
  const etiqueta = esDescanso ? 'DESCANSO' : `${t.entrada}-${t.salida}`
  return {
    id: t.id,
    entrada: esDescanso ? null : t.entrada,
    salida: esDescanso ? null : t.salida,
    colacion: t.colacion,
    minutos: esDescanso ? 0 : hhmmAMinutos(t.teoricas),
    etiqueta,
    buscar: `${t.id} ${etiqueta}`.toLowerCase(),
  }
}

export const CATALOGO: Turno[] = (catalogoRaw as TurnoRaw[]).map(construir)

const PORID = new Map<number, Turno>(CATALOGO.map((t) => [t.id, t]))

export function turnoPorId(id: number | null | undefined): Turno | undefined {
  if (id === null || id === undefined) return undefined
  return PORID.get(id)
}

export const TURNO_DESCANSO = PORID.get(DESCANSO)!

/** Códigos ordenados por hora de entrada, para el selector. */
export const CATALOGO_ORDENADO: Turno[] = [...CATALOGO].sort((a, b) => {
  if (a.id === DESCANSO) return -1
  if (b.id === DESCANSO) return 1
  const d = hhmmAMinutos(a.entrada) - hhmmAMinutos(b.entrada)
  if (d !== 0) return d
  return hhmmAMinutos(a.salida) - hhmmAMinutos(b.salida)
})

/**
 * Busca turnos por código o por horario. Acepta "633", "7:00", "07:00-15:30",
 * "15:30" (cualquier extremo) y "descanso".
 */
export function buscarTurnos(query: string, limite = 60): Turno[] {
  const q = query.trim().toLowerCase()
  if (!q) return CATALOGO_ORDENADO.slice(0, limite)
  if ('descanso'.startsWith(q) || q === '-1') return [TURNO_DESCANSO]

  const exacto = Number(q)
  const res: Turno[] = []
  if (Number.isInteger(exacto)) {
    const t = PORID.get(exacto)
    if (t) res.push(t)
  }
  for (const t of CATALOGO_ORDENADO) {
    if (res.length >= limite) break
    if (res.includes(t)) continue
    if (t.buscar.includes(q)) res.push(t)
  }
  return res
}
