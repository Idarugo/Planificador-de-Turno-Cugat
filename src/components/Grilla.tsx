import { useMemo, useRef, useState } from 'react'
import {
  DIAS_CORTOS,
  diaSemanaISO,
  diasDelMes,
  esPersonalAntiguo,
  formatearRut,
  type Plan,
} from '../lib/modelo'
import { DESCANSO, minutosAHHMM, turnoPorId, type Turno } from '../lib/turnos'
import type { Validacion } from '../lib/reglas'
import { feriadosDelMes } from '../lib/feriados'
import { Star, X } from 'lucide-react'
import { SelectorTurno } from './SelectorTurno'

export type Celda = { rut: string; dia: number }
export type Vista = 'codigo' | 'horario'

type Rango = { r0: number; r1: number; d0: number; d1: number }

type Props = {
  plan: Plan
  validacion: Validacion
  seleccion: Celda | null
  /** Qué mostrar en cada celda: el código o el horario (entrada/salida). */
  vista: Vista
  onSeleccionar: (c: Celda | null) => void
  onAsignar: (rut: string, dia: number, codigo: number | null) => void
  /** Aplica un código (o lo borra con null) a varias celdas en un solo paso. */
  onAsignarRango: (celdas: Celda[], codigo: number | null) => void
}

/** Contenido de una celda según la vista elegida. */
function contenidoCelda(codigo: number | undefined, vista: Vista) {
  if (codigo === undefined) return <span className="cel-vacia">·</span>
  if (codigo === DESCANSO) return vista === 'horario' ? <span className="cel-desc">DESC</span> : 'D'
  if (vista === 'codigo') return codigo
  const t = turnoPorId(codigo)
  if (!t || !t.entrada || !t.salida) return codigo
  return (
    <span className="cel-hor">
      <b>{t.entrada}</b>
      <i>{t.salida}</i>
    </span>
  )
}

export function Grilla({
  plan,
  validacion,
  seleccion,
  vista,
  onSeleccionar,
  onAsignar,
  onAsignarRango,
}: Props) {
  const [editando, setEditando] = useState<
    { celda: Celda; ancla: { x: number; y: number }; inicial: string; rango?: Celda[] } | null
  >(null)
  const [rango, setRango] = useState<Rango | null>(null)
  // Ancla de la selección rectangular: última celda pulsada sin Shift.
  const ancla = useRef<Celda | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  // En pantallas táctiles no hay doble clic ni teclado cómodos: un toque edita.
  const esTactil = useRef(
    typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0),
  ).current

  const total = diasDelMes(plan.mes, plan.anio)
  const dias = useMemo(() => Array.from({ length: total }, (_, i) => i + 1), [total])
  const jornadaMin = plan.reglas.jornadaSemanalHoras * 60
  const feriados = useMemo(() => feriadosDelMes(plan.mes, plan.anio), [plan.mes, plan.anio])

  const resumenPorRut = useMemo(
    () => new Map(validacion.resumen.map((r) => [r.rut, r])),
    [validacion.resumen],
  )

  const marcasPorCelda = useMemo(() => {
    const m = new Map<string, 'error' | 'aviso'>()
    for (const h of validacion.hallazgos) {
      if (h.dia === undefined || !h.rut) continue
      const k = `${h.rut}:${h.dia}`
      if (h.severidad === 'error' || !m.has(k)) m.set(k, h.severidad)
    }
    return m
  }, [validacion.hallazgos])

  function indiceDe(rut: string) {
    return plan.empleados.findIndex((e) => e.rut === rut)
  }

  function celdasDelRango(r: Rango): Celda[] {
    const celdas: Celda[] = []
    for (let i = r.r0; i <= r.r1; i++) {
      const e = plan.empleados[i]
      if (!e) continue
      for (let d = r.d0; d <= r.d1; d++) celdas.push({ rut: e.rut, dia: d })
    }
    return celdas
  }

  const rangoActivo = rango && (rango.r0 !== rango.r1 || rango.d0 !== rango.d1) ? rango : null
  const celdasEnRango = useMemo(() => {
    if (!rangoActivo) return new Set<string>()
    return new Set(celdasDelRango(rangoActivo).map((c) => `${c.rut}:${c.dia}`))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangoActivo, plan.empleados])

  function abrirEditor(celda: Celda, el: HTMLElement, inicial = '', celdasRango?: Celda[]) {
    const r = el.getBoundingClientRect()
    setEditando({ celda, ancla: { x: r.left, y: r.bottom + 2 }, inicial, rango: celdasRango })
  }

  function clicCelda(ev: React.MouseEvent, rut: string, dia: number) {
    if (ev.shiftKey && ancla.current) {
      // Selección rectangular desde el ancla hasta esta celda.
      const iA = indiceDe(ancla.current.rut)
      const iB = indiceDe(rut)
      setRango({
        r0: Math.min(iA, iB),
        r1: Math.max(iA, iB),
        d0: Math.min(ancla.current.dia, dia),
        d1: Math.max(ancla.current.dia, dia),
      })
      onSeleccionar({ rut, dia })
      return
    }
    ancla.current = { rut, dia }
    setRango(null)
    onSeleccionar({ rut, dia })
    // En táctil, un toque abre el editor directo. En escritorio el clic simple
    // solo selecciona (para editar: doble clic, Enter o teclear), lo que deja el
    // Shift+clic libre para armar rangos.
    if (esTactil) abrirEditor({ rut, dia }, ev.currentTarget as HTMLElement)
  }

  function mover(rut: string, dia: number, dRut: number, dDia: number) {
    const iEmp = indiceDe(rut)
    const nEmp = Math.min(Math.max(iEmp + dRut, 0), plan.empleados.length - 1)
    const nDia = Math.min(Math.max(dia + dDia, 1), total)
    const destino = { rut: plan.empleados[nEmp].rut, dia: nDia }
    ancla.current = destino
    setRango(null)
    onSeleccionar(destino)
    // Mover el foco a la nueva celda para que las flechas encadenen.
    requestAnimationFrame(() => {
      scrollRef.current
        ?.querySelector<HTMLElement>(`[data-cell="${destino.rut}:${destino.dia}"]`)
        ?.focus()
    })
  }

  function alTeclearCelda(e: React.KeyboardEvent<HTMLButtonElement>, rut: string, dia: number) {
    if (e.key === 'Escape' && rangoActivo) {
      e.preventDefault()
      setRango(null)
      return
    }
    const teclas: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }
    if (teclas[e.key]) {
      e.preventDefault()
      const [dr, dd] = teclas[e.key]
      mover(rut, dia, dr, dd)
      return
    }
    if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault()
      if (rangoActivo) abrirEditor({ rut, dia }, e.currentTarget, '', celdasDelRango(rangoActivo))
      else abrirEditor({ rut, dia }, e.currentTarget)
      return
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      if (rangoActivo) onAsignarRango(celdasDelRango(rangoActivo), null)
      else onAsignar(rut, dia, null)
      return
    }
    if (e.key === 'd' || e.key === 'D' || e.key === '0') {
      e.preventDefault()
      if (rangoActivo) {
        onAsignarRango(celdasDelRango(rangoActivo), DESCANSO)
      } else {
        onAsignar(rut, dia, DESCANSO)
        if (dia < total) onSeleccionar({ rut, dia: dia + 1 })
      }
      return
    }
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault()
      if (rangoActivo) abrirEditor({ rut, dia }, e.currentTarget, e.key, celdasDelRango(rangoActivo))
      else abrirEditor({ rut, dia }, e.currentTarget, e.key)
    }
  }

  function elegirTurno(t: Turno) {
    if (!editando) return
    if (editando.rango) {
      onAsignarRango(editando.rango, t.id)
      setEditando(null)
      return
    }
    const { rut, dia } = editando.celda
    onAsignar(rut, dia, t.id)
    setEditando(null)
    if (dia < total) onSeleccionar({ rut, dia: dia + 1 })
  }

  if (!plan.empleados.length) {
    return (
      <div className="grilla-scroll">
        <div className="vacio-msg" style={{ paddingTop: 60 }}>
          Todavía no hay colaboradores en este plan.
          <br />
          Importa un planificador existente o agrégalos desde el panel «Equipo».
        </div>
      </div>
    )
  }

  return (
    <div className="grilla-scroll" ref={scrollRef}>
      <table className={`grilla ${vista === 'horario' ? 'vista-horario' : ''}`}>
        <thead>
          <tr>
            <th className="col-fija c-num" />
            <th className="col-fija c-nombre">Colaborador</th>
            <th className="col-fija c-tipo">Tipo</th>
            {dias.map((d) => {
              const dow = diaSemanaISO(d, plan.mes, plan.anio)
              const fer = feriados[d]
              return (
                <th
                  key={d}
                  className={`${dow === 7 ? 'dom' : ''} ${fer ? 'feriado' : ''}`.trim() || undefined}
                  title={fer ? `Feriado: ${fer.nombre}${fer.irrenunciable ? ' (irrenunciable)' : ''}` : undefined}
                >
                  {DIAS_CORTOS[dow - 1]}
                </th>
              )
            })}
            <th className="col-total">Horas</th>
          </tr>
          <tr>
            <th className="col-fija c-num" />
            <th className="col-fija c-nombre" />
            <th className="col-fija c-tipo" />
            {dias.map((d) => {
              const dow = diaSemanaISO(d, plan.mes, plan.anio)
              const fer = feriados[d]
              return (
                <th
                  key={d}
                  className={`${dow === 7 ? 'dom' : ''} ${fer ? 'feriado' : ''}`.trim() || undefined}
                  title={fer ? `Feriado: ${fer.nombre}${fer.irrenunciable ? ' (irrenunciable)' : ''}` : undefined}
                >
                  {fer ? <Star className="marca-fer" size={7} fill="currentColor" /> : null}
                  {d}
                </th>
              )
            })}
            <th className="col-total" />
          </tr>
        </thead>
        <tbody>
          {plan.empleados.map((e, i) => {
            const res = resumenPorRut.get(e.rut)
            const antiguo = esPersonalAntiguo(e, plan.reglas)
            const completas = res?.semanas.filter((s) => s.completa) ?? []
            const excede = completas.some((s) => s.diferencia > plan.reglas.toleranciaSemanalMin)
            const falta = completas.some((s) => s.diferencia < -plan.reglas.toleranciaSemanalMin)
            return (
              <tr key={e.rut}>
                <td className="col-fija c-num">{i + 1}</td>
                <td className="col-fija c-nombre">
                  <span className="nombre-txt" title={e.nombre}>
                    {e.nombre}
                  </span>
                  <span className="rut-txt">{formatearRut(e.rut)}</span>
                </td>
                <td className="col-fija c-tipo">
                  <span
                    className={`badge-tipo ${antiguo ? 'badge-ant' : 'badge-nue'}`}
                    title={
                      e.fechaIngreso
                        ? `Ingreso ${e.fechaIngreso} · corte ${plan.reglas.fechaCortePersonal}`
                        : 'Sin fecha de ingreso registrada'
                    }
                  >
                    {antiguo ? 'ANT' : 'NUE'}
                  </span>
                </td>
                {dias.map((d) => {
                  const codigo = plan.asignaciones[e.rut]?.[d]
                  const dow = diaSemanaISO(d, plan.mes, plan.anio)
                  const marca = marcasPorCelda.get(`${e.rut}:${d}`)
                  const sel = seleccion?.rut === e.rut && seleccion.dia === d
                  const enRango = celdasEnRango.has(`${e.rut}:${d}`)
                  const clases = [
                    'celda',
                    dow === 7 ? 'dom' : '',
                    codigo === DESCANSO ? 'descanso' : '',
                    codigo === undefined ? 'vacia' : '',
                    marca === 'error' ? 'con-error' : marca === 'aviso' ? 'con-aviso' : '',
                    enRango ? 'en-rango' : '',
                    sel ? 'seleccionada' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                  return (
                    <td key={d} className={clases}>
                      <button
                        className="celda-btn"
                        data-cell={`${e.rut}:${d}`}
                        onClick={(ev) => clicCelda(ev, e.rut, d)}
                        onDoubleClick={(ev) => {
                          ancla.current = { rut: e.rut, dia: d }
                          setRango(null)
                          onSeleccionar({ rut: e.rut, dia: d })
                          abrirEditor({ rut: e.rut, dia: d }, ev.currentTarget)
                        }}
                        onKeyDown={(ev) => alTeclearCelda(ev, e.rut, d)}
                        tabIndex={sel || (!seleccion && i === 0 && d === 1) ? 0 : -1}
                      >
                        {contenidoCelda(codigo, vista)}
                      </button>
                    </td>
                  )
                })}
                <td
                  className={`col-total ${excede ? 'exceso' : falta ? 'deficit' : ''}`}
                  title={
                    completas
                      .map(
                        (s, k) =>
                          `Semana ${k + 1} (día ${s.dias[0]}–${s.dias[s.dias.length - 1]}): ${minutosAHHMM(s.minutos)} / ${minutosAHHMM(jornadaMin)}`,
                      )
                      .join('\n') || 'Sin semanas completas dentro del mes'
                  }
                >
                  {minutosAHHMM(res?.minutosMes ?? 0)}
                </td>
              </tr>
            )
          })}
          <tr className="fila-cobertura">
            <td className="col-fija c-num" />
            <td className="col-fija c-nombre">Cobertura</td>
            <td className="col-fija c-tipo" />
            {dias.map((d) => (
              <td key={d} title={`${validacion.cobertura[d]} persona(s) trabajando el día ${d}`}>
                {validacion.cobertura[d]}
              </td>
            ))}
            <td className="col-total" />
          </tr>
        </tbody>
      </table>

      {rangoActivo && !editando && (
        <div className="rango-barra">
          <b>{celdasDelRango(rangoActivo).length} celdas</b>
          <button
            onClick={() => {
              onAsignarRango(celdasDelRango(rangoActivo), DESCANSO)
            }}
          >
            Descanso
          </button>
          <button
            className="primario"
            onClick={(ev) => abrirEditor(seleccion ?? { rut: plan.empleados[rangoActivo.r0].rut, dia: rangoActivo.d0 }, ev.currentTarget, '', celdasDelRango(rangoActivo))}
          >
            Turno…
          </button>
          <button onClick={() => onAsignarRango(celdasDelRango(rangoActivo), null)}>Borrar</button>
          <button onClick={() => setRango(null)} aria-label="Cerrar selección">
            <X size={14} />
          </button>
        </div>
      )}

      {editando && (
        <SelectorTurno
          ancla={editando.ancla}
          valorInicial={editando.inicial}
          onElegir={elegirTurno}
          onCerrar={() => setEditando(null)}
        />
      )}
    </div>
  )
}
