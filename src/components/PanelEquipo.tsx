import { useState } from 'react'
import { ChevronUp, ChevronDown, Trash2 } from 'lucide-react'
import { formatearRut, normalizarRut, rutValido, type Empleado, type Plan } from '../lib/modelo'

type Props = {
  plan: Plan
  onAgregar: (e: Empleado) => void
  onEliminar: (rut: string) => void
  onMover: (rut: string, delta: number) => void
}

export function PanelEquipo({ plan, onAgregar, onEliminar, onMover }: Props) {
  const [rut, setRut] = useState('')
  const [nombre, setNombre] = useState('')
  const [fechaIngreso, setFechaIngreso] = useState('')
  const [error, setError] = useState('')

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    const limpio = normalizarRut(rut)
    if (!rutValido(limpio)) {
      setError('El RUT no es válido: revisa el dígito verificador.')
      return
    }
    if (plan.empleados.some((x) => x.rut === limpio)) {
      setError('Ese RUT ya está en el plan.')
      return
    }
    if (!nombre.trim()) {
      setError('Falta el nombre.')
      return
    }
    onAgregar({ rut: limpio, nombre: nombre.trim(), fechaIngreso })
    setRut('')
    setNombre('')
    setFechaIngreso('')
    setError('')
  }

  return (
    <>
      <div className="seccion-panel">
        <h3>Agregar colaborador</h3>
        <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="campo">
            <label>RUT con dígito verificador</label>
            <input value={rut} onChange={(e) => setRut(e.target.value)} placeholder="12.345.678-9" />
          </div>
          <div className="campo">
            <label>Nombre y apellido</label>
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="campo">
            <label>Fecha de ingreso</label>
            <input type="date" value={fechaIngreso} onChange={(e) => setFechaIngreso(e.target.value)} />
          </div>
          {error && <div className="aviso-caja">{error}</div>}
          <button className="btn btn-primario" type="submit">
            Agregar al plan
          </button>
        </form>
      </div>

      <div className="seccion-panel">
        <h3>Equipo ({plan.empleados.length})</h3>
        <div className="lista-emp">
          {plan.empleados.map((e, i) => (
            <div className="item-emp" key={e.rut}>
              <div className="info">
                <b title={e.nombre}>{e.nombre}</b>
                <span>
                  {formatearRut(e.rut)}
                  {e.fechaIngreso ? ` · ${e.fechaIngreso}` : ' · sin fecha'}
                </span>
              </div>
              <button
                className="btn btn-sm btn-icono"
                onClick={() => onMover(e.rut, -1)}
                disabled={i === 0}
                title="Subir"
                aria-label="Subir"
              >
                <ChevronUp size={15} />
              </button>
              <button
                className="btn btn-sm btn-icono"
                onClick={() => onMover(e.rut, 1)}
                disabled={i === plan.empleados.length - 1}
                title="Bajar"
                aria-label="Bajar"
              >
                <ChevronDown size={15} />
              </button>
              <button
                className="btn btn-sm btn-icono btn-peligro"
                onClick={() => {
                  if (confirm(`¿Quitar a ${e.nombre} del plan? Se borran sus turnos de este mes.`)) {
                    onEliminar(e.rut)
                  }
                }}
                title="Quitar del plan"
                aria-label="Quitar del plan"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {!plan.empleados.length && <p className="ayuda">Aún no hay colaboradores.</p>}
        </div>
      </div>
    </>
  )
}
