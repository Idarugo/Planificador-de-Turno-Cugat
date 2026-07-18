// Feriados legales de Chile, calculados por año. Incluye los de fecha fija, los
// que dependen de Pascua (Viernes y Sábado Santo) y los trasladables por la Ley
// 19.973 y la Ley 20.299. Son REFERENCIALES: la normativa cambia y algunos
// feriados (p. ej. el Día de los Pueblos Indígenas) dependen del solsticio.

export type Feriado = {
  /** Mes observado (1..12) tras aplicar traslados. */
  mes: number
  /** Día observado del mes. */
  dia: number
  nombre: string
  /** true si es irrenunciable (comercio cerrado); informativo. */
  irrenunciable?: boolean
}

/** Domingo de Pascua por el algoritmo de Meeus/Butcher. Devuelve mes (1..12) y día. */
function domingoPascua(anio: number): { mes: number; dia: number } {
  const a = anio % 19
  const b = Math.floor(anio / 100)
  const c = anio % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return { mes, dia }
}

function sumarDias(anio: number, mes: number, dia: number, delta: number): { mes: number; dia: number } {
  const d = new Date(anio, mes - 1, dia + delta)
  return { mes: d.getMonth() + 1, dia: d.getDate() }
}

/**
 * Traslado de la Ley 19.973 para el 29 de junio y el 12 de octubre: si cae
 * martes/miércoles/jueves va al lunes de esa semana; si cae viernes, al lunes
 * siguiente; en otro caso se mantiene.
 */
function trasladaALunes(anio: number, mes: number, dia: number): { mes: number; dia: number } {
  const dow = new Date(anio, mes - 1, dia).getDay() // 0 domingo … 6 sábado
  if (dow >= 2 && dow <= 4) return sumarDias(anio, mes, dia, -(dow - 1))
  if (dow === 5) return sumarDias(anio, mes, dia, 3)
  return { mes, dia }
}

/** Día de las Iglesias Evangélicas (31/10): martes → viernes previo; miércoles → viernes siguiente. */
function feriadoIglesias(anio: number): { mes: number; dia: number } {
  const dow = new Date(anio, 9, 31).getDay()
  if (dow === 2) return { mes: 10, dia: 27 }
  if (dow === 3) return { mes: 11, dia: 2 }
  return { mes: 10, dia: 31 }
}

/** Feriados legales de Chile para un año dado, con la fecha ya observada. */
export function feriadosChile(anio: number): Feriado[] {
  const pascua = domingoPascua(anio)
  const viernesSanto = sumarDias(anio, pascua.mes, pascua.dia, -2)
  const sabadoSanto = sumarDias(anio, pascua.mes, pascua.dia, -1)
  const sanPedro = trasladaALunes(anio, 6, 29)
  const dosMundos = trasladaALunes(anio, 10, 12)
  const iglesias = feriadoIglesias(anio)

  return [
    { mes: 1, dia: 1, nombre: 'Año Nuevo', irrenunciable: true },
    { ...viernesSanto, nombre: 'Viernes Santo' },
    { ...sabadoSanto, nombre: 'Sábado Santo' },
    { mes: 5, dia: 1, nombre: 'Día del Trabajador', irrenunciable: true },
    { mes: 5, dia: 21, nombre: 'Día de las Glorias Navales' },
    { mes: 6, dia: 20, nombre: 'Día Nac. de los Pueblos Indígenas' },
    { ...sanPedro, nombre: 'San Pedro y San Pablo' },
    { mes: 7, dia: 16, nombre: 'Virgen del Carmen' },
    { mes: 8, dia: 15, nombre: 'Asunción de la Virgen' },
    { mes: 9, dia: 18, nombre: 'Independencia Nacional', irrenunciable: true },
    { mes: 9, dia: 19, nombre: 'Día de las Glorias del Ejército', irrenunciable: true },
    { ...dosMundos, nombre: 'Encuentro de Dos Mundos' },
    { ...iglesias, nombre: 'Día de las Iglesias Evangélicas' },
    { mes: 11, dia: 1, nombre: 'Día de Todos los Santos' },
    { mes: 12, dia: 8, nombre: 'Inmaculada Concepción' },
    { mes: 12, dia: 25, nombre: 'Navidad', irrenunciable: true },
  ]
}

/** Feriados que caen en un mes concreto: día del mes → nombre. */
export function feriadosDelMes(mes: number, anio: number): Record<number, Feriado> {
  const res: Record<number, Feriado> = {}
  for (const f of feriadosChile(anio)) {
    if (f.mes === mes) res[f.dia] = f
  }
  return res
}
