import { useMemo, useState } from 'react'
import type { Hallazgo, Validacion } from '../lib/reglas'
import type { Celda } from './Grilla'

type Props = {
  validacion: Validacion
  onIr: (c: Celda) => void
}

const NOMBRES_REGLA: Record<string, string> = {
  'sin-asignar': 'Días sin asignar',
  'exceso-semanal': 'Exceso de jornada semanal',
  'deficit-semanal': 'Déficit de jornada semanal',
  'sin-descanso-semanal': 'Semana sin descanso',
  'jornada-diaria': 'Jornada diaria excedida',
  'dias-consecutivos': 'Días consecutivos',
  'descanso-entre-turnos': 'Descanso entre turnos',
  'domingos-descanso': 'Domingos de descanso',
  'cobertura-minima': 'Subdotación (cobertura mínima)',
}

export function PanelValidacion({ validacion, onIr }: Props) {
  const [soloErrores, setSoloErrores] = useState(false)

  const visibles = useMemo(
    () => (soloErrores ? validacion.hallazgos.filter((h) => h.severidad === 'error') : validacion.hallazgos),
    [validacion.hallazgos, soloErrores],
  )

  const porRegla = useMemo(() => {
    const m = new Map<string, Hallazgo[]>()
    for (const h of visibles) {
      const arr = m.get(h.regla) ?? []
      arr.push(h)
      m.set(h.regla, arr)
    }
    return [...m.entries()]
  }, [visibles])

  if (!validacion.hallazgos.length) {
    return (
      <div className="vacio-msg">
        <div style={{ fontSize: 28, marginBottom: 8 }}>✓</div>
        La planificación cumple todas las reglas configuradas.
      </div>
    )
  }

  return (
    <>
      <div className="seccion-panel">
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
          <input type="checkbox" checked={soloErrores} onChange={(e) => setSoloErrores(e.target.checked)} />
          Mostrar solo errores
        </label>
      </div>
      {porRegla.map(([regla, lista]) => (
        <div className="seccion-panel" key={regla}>
          <h3>
            {NOMBRES_REGLA[regla] ?? regla} ({lista.length})
          </h3>
          {lista.map((h, i) => (
            <button
              key={i}
              className={`hallazgo hallazgo-${h.severidad}`}
              onClick={() => onIr({ rut: h.rut, dia: h.dia ?? 1 })}
            >
              <span className="quien">{h.nombre}</span>
              <span className="detalle">{h.mensaje}</span>
            </button>
          ))}
        </div>
      ))}
    </>
  )
}
