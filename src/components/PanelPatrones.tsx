import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { DIAS_CORTOS, type Plan } from '../lib/modelo'
import { DESCANSO, turnoPorId } from '../lib/turnos'
import type { Patron } from '../lib/almacenamiento'

type Props = {
  plan: Plan
  patrones: Patron[]
  onGuardar: (p: Patron) => void
  onEliminar: (id: string) => void
  onAplicar: (patron: Patron, ruts: string[]) => void
}

function resumenPatron(p: Patron): string {
  return p.dias
    .map((c) => (c === null ? '·' : c === DESCANSO ? 'D' : String(c)))
    .join(' ')
}

export function PanelPatrones({ plan, patrones, onGuardar, onEliminar, onAplicar }: Props) {
  const [nombre, setNombre] = useState('')
  const [dias, setDias] = useState<string[]>(['', '', '', '', '', '', ''])
  const [error, setError] = useState('')
  const [destino, setDestino] = useState<string[]>([])

  function crear() {
    if (!nombre.trim()) {
      setError('Ponle un nombre al patrón.')
      return
    }
    const parsed: (number | null)[] = []
    for (let i = 0; i < 7; i++) {
      const v = dias[i].trim().toUpperCase()
      if (!v) {
        parsed.push(null)
        continue
      }
      const codigo = v === 'D' ? DESCANSO : Number(v)
      if (!Number.isInteger(codigo) || !turnoPorId(codigo)) {
        setError(`"${v}" no es un código válido (${DIAS_CORTOS[i]}). Usa D para descanso.`)
        return
      }
      parsed.push(codigo)
    }
    if (parsed.every((c) => c === null)) {
      setError('El patrón está vacío.')
      return
    }
    onGuardar({ id: crypto.randomUUID(), nombre: nombre.trim(), dias: parsed })
    setNombre('')
    setDias(['', '', '', '', '', '', ''])
    setError('')
  }

  function alternarDestino(rut: string) {
    setDestino((d) => (d.includes(rut) ? d.filter((x) => x !== rut) : [...d, rut]))
  }

  return (
    <>
      <div className="seccion-panel">
        <h3>Nuevo patrón semanal</h3>
        <p className="ayuda" style={{ marginBottom: 8 }}>
          Define una semana tipo y estámpala sobre todo el mes. Deja un día en blanco para no tocarlo. Usa{' '}
          <b>D</b> para descanso.
        </p>
        <div className="campo" style={{ marginBottom: 8 }}>
          <label>Nombre</label>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Turno mañana panadería" />
        </div>
        <div className="patron-fila">
          {DIAS_CORTOS.map((d, i) => (
            <label className="patron-dia" key={d}>
              <span>{d}</span>
              <input
                value={dias[i]}
                onChange={(e) => {
                  const copia = [...dias]
                  copia[i] = e.target.value
                  setDias(copia)
                }}
                placeholder="—"
              />
            </label>
          ))}
        </div>
        {error && (
          <div className="aviso-caja" style={{ marginTop: 8 }}>
            {error}
          </div>
        )}
        <button className="btn btn-primario" style={{ marginTop: 8, width: '100%' }} onClick={crear}>
          Guardar patrón
        </button>
      </div>

      <div className="seccion-panel">
        <h3>Aplicar a</h3>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          <button className="btn btn-sm" onClick={() => setDestino(plan.empleados.map((e) => e.rut))}>
            Todos
          </button>
          <button className="btn btn-sm" onClick={() => setDestino([])}>
            Ninguno
          </button>
        </div>
        <div className="lista-emp" style={{ maxHeight: 180, overflowY: 'auto' }}>
          {plan.empleados.map((e) => (
            <label className="item-emp" key={e.rut} style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={destino.includes(e.rut)}
                onChange={() => alternarDestino(e.rut)}
              />
              <div className="info">
                <b>{e.nombre}</b>
              </div>
            </label>
          ))}
          {!plan.empleados.length && <p className="ayuda">Agrega colaboradores primero.</p>}
        </div>
      </div>

      <div className="seccion-panel">
        <h3>Patrones guardados ({patrones.length})</h3>
        {patrones.map((p) => (
          <div className="item-patron" key={p.id}>
            <div className="info">
              <b>{p.nombre}</b>
              <span>{resumenPatron(p)}</span>
            </div>
            <button
              className="btn btn-sm btn-primario"
              disabled={!destino.length}
              title={destino.length ? `Aplicar a ${destino.length} colaborador(es)` : 'Selecciona a quién aplicar'}
              onClick={() => onAplicar(p, destino)}
            >
              Aplicar
            </button>
            <button
              className="btn btn-sm btn-icono btn-peligro"
              onClick={() => onEliminar(p.id)}
              aria-label="Eliminar patrón"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        {!patrones.length && <p className="ayuda">Todavía no guardas ningún patrón.</p>}
      </div>
    </>
  )
}
