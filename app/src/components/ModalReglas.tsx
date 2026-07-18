import { useState } from 'react'
import { X } from 'lucide-react'
import { REGLAS_POR_DEFECTO, type Reglas } from '../lib/modelo'

type Props = {
  reglas: Reglas
  onGuardar: (r: Reglas) => void
  onCerrar: () => void
}

export function ModalReglas({ reglas, onGuardar, onCerrar }: Props) {
  const [r, setR] = useState<Reglas>(reglas)

  function num(campo: keyof Reglas, valor: string) {
    setR({ ...r, [campo]: Number(valor) })
  }

  return (
    <div className="modal-fondo" onMouseDown={onCerrar}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-cab">
          <h2>Reglas de validación</h2>
          <button className="cerrar" onClick={onCerrar} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className="modal-cuerpo">
          <div className="aviso-caja">
            Estos parámetros son los que usa el validador. Ajústalos a lo que aplique a tu sección y contrato: el
            sistema no decide por ti, solo revisa contra lo que configures aquí.
          </div>
          <div className="rejilla-2">
            <div className="campo">
              <label>Jornada semanal (horas)</label>
              <input
                type="number"
                step="0.5"
                value={r.jornadaSemanalHoras}
                onChange={(e) => num('jornadaSemanalHoras', e.target.value)}
              />
            </div>
            <div className="campo">
              <label>Tolerancia semanal (min)</label>
              <input
                type="number"
                value={r.toleranciaSemanalMin}
                onChange={(e) => num('toleranciaSemanalMin', e.target.value)}
              />
            </div>
            <div className="campo">
              <label>Jornada diaria máx. (horas)</label>
              <input
                type="number"
                step="0.5"
                value={r.jornadaDiariaMaxHoras}
                onChange={(e) => num('jornadaDiariaMaxHoras', e.target.value)}
              />
            </div>
            <div className="campo">
              <label>Días consecutivos máx.</label>
              <input
                type="number"
                value={r.diasConsecutivosMax}
                onChange={(e) => num('diasConsecutivosMax', e.target.value)}
              />
            </div>
            <div className="campo">
              <label>Domingos de descanso mín.</label>
              <input
                type="number"
                value={r.domingosDescansoMin}
                onChange={(e) => num('domingosDescansoMin', e.target.value)}
              />
            </div>
            <div className="campo">
              <label>Descanso entre turnos (horas)</label>
              <input
                type="number"
                value={r.descansoEntreTurnosHoras}
                onChange={(e) => num('descansoEntreTurnosHoras', e.target.value)}
              />
            </div>
            <div className="campo">
              <label>Cobertura mínima por día</label>
              <input
                type="number"
                min={0}
                value={r.coberturaMinima}
                onChange={(e) => num('coberturaMinima', e.target.value)}
              />
            </div>
          </div>
          <p className="ayuda">
            Cobertura mínima avisa los días con menos personas trabajando que ese número. Déjalo en 0 para no
            controlarla.
          </p>
          <div className="campo">
            <label>Fecha de corte personal antiguo / nuevo</label>
            <input
              type="date"
              value={r.fechaCortePersonal}
              onChange={(e) => setR({ ...r, fechaCortePersonal: e.target.value })}
            />
          </div>
          <p className="ayuda">
            Quien ingresó antes de esta fecha se marca como personal antiguo. El planificador original usaba esta
            distinción para el trato de los domingos; la regla de domingos de descanso solo se aplica al personal
            antiguo.
          </p>
        </div>
        <div className="modal-pie">
          <button className="btn" onClick={() => setR({ ...REGLAS_POR_DEFECTO })}>
            Restaurar por defecto
          </button>
          <button className="btn" onClick={onCerrar}>
            Cancelar
          </button>
          <button
            className="btn btn-primario"
            onClick={() => {
              onGuardar(r)
              onCerrar()
            }}
          >
            Guardar reglas
          </button>
        </div>
      </div>
    </div>
  )
}
