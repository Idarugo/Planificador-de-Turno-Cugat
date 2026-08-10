import { useMemo } from 'react'
import { Printer, X } from 'lucide-react'
import {
  DIAS_CORTOS,
  MESES,
  diaSemanaISO,
  diasDelMes,
  esDomingo,
  formatearRut,
  type Plan,
} from '../lib/modelo'
import { DESCANSO, turnoPorId } from '../lib/turnos'
import { feriadosDelMes, type Feriado } from '../lib/feriados'

type Props = {
  plan: Plan
  onCerrar: () => void
}

// Textos legales tal cual la CartaHoraria del Excel.
const LEGAL_1 =
  'DE COMÚN ACUERDO CON EL TRABAJADOR Y SEGÚN EL CONTRATO DE TRABAJO Y LO ESTIPULADO EN EL REGLAMENTO INTERNO DE LA EMPRESA, EL HORARIO DE TRABAJO SERÁ EL QUE SE MENCIONA A CONTINUACIÓN'
const LEGAL_2 =
  'ESTOS HORARIOS PODRÁN SER REVISADOS EN WWW.GEOVICTORIA.COM CON EL USUARIO PERSONAL DE CADA COLABORADOR. A CONTINUACIÓN FIRMO CONFORME.'

function horarioDe(codigo: number | undefined): string {
  if (codigo === undefined) return ''
  if (codigo === DESCANSO) return 'DESCANSO'
  return turnoPorId(codigo)?.etiqueta ?? ''
}

/** Un bloque = una quincena, con la misma cabecera del Excel, para que cada página impresa sea autocontenida. */
function Bloque({
  plan,
  dias,
  feriados,
}: {
  plan: Plan
  dias: number[]
  feriados: Record<number, Feriado>
}) {
  return (
    <div className="masiva-bloque">
      <div className="masiva-titulo">CARTA DE HORARIO MASIVA</div>

      <div className="masiva-cab">
        <div className="masiva-info">
          <div>
            <span>JEFE DE SECCIÓN</span>
            <b>{plan.jefeSeccion || '—'}</b>
          </div>
          <div>
            <span>SECCIÓN</span>
            <b>{plan.seccion || '—'}</b>
          </div>
          <div>
            <span>MES PLANIFICADO</span>
            <b>{MESES[plan.mes - 1]}</b>
          </div>
          <div>
            <span>AÑO</span>
            <b>{plan.anio}</b>
          </div>
          <div className="ancho">
            <span>FECHA DE NOTIFICACIÓN A COLABORADORES</span>
            <b>{plan.fechaNotificacion || '____ / ____ / ________'}</b>
          </div>
        </div>
        <div className="masiva-roles">
          <div>JEFE DE SECCIÓN</div>
          <div>GERENTE DE LOCAL</div>
          <div>EQUIPO DE RRHH</div>
        </div>
      </div>

      <p className="masiva-legal">{LEGAL_1}</p>

      <div className="masiva-scroll">
        <table className="masiva-tabla">
          <thead>
            <tr>
              <th className="c-rut" rowSpan={2}>
                RUT
              </th>
              <th className="c-nom" rowSpan={2}>
                NOMBRE Y APELLIDO
              </th>
              {dias.map((d) => {
                const dow = diaSemanaISO(d, plan.mes, plan.anio)
                return (
                  <th key={d} className={dow === 7 || feriados[d] ? 'dom' : undefined}>
                    {DIAS_CORTOS[dow - 1]}
                  </th>
                )
              })}
              <th className="c-firma" rowSpan={2}>
                FIRMA
              </th>
            </tr>
            <tr>
              {dias.map((d) => {
                const dow = diaSemanaISO(d, plan.mes, plan.anio)
                const fer = feriados[d]
                return (
                  <th key={d} className={dow === 7 || fer ? 'dom' : undefined} title={fer?.nombre}>
                    {d}
                    {fer ? <span className="masiva-fer">★</span> : null}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {plan.empleados.map((e) => (
              <tr key={e.rut}>
                <td className="c-rut">{formatearRut(e.rut)}</td>
                <td className="c-nom">{e.nombre}</td>
                {dias.map((d) => {
                  const c = plan.asignaciones[e.rut]?.[d]
                  const dom = esDomingo(d, plan.mes, plan.anio)
                  return (
                    <td key={d} className={c === DESCANSO ? 'desc' : dom || feriados[d] ? 'dom' : undefined}>
                      {horarioDe(c)}
                    </td>
                  )
                })}
                <td className="c-firma" />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="masiva-legal">{LEGAL_2}</p>
    </div>
  )
}

export function ModalCartaHoraria({ plan, onCerrar }: Props) {
  const total = diasDelMes(plan.mes, plan.anio)
  const feriados = useMemo(() => feriadosDelMes(plan.mes, plan.anio), [plan.mes, plan.anio])
  const mitad = Math.ceil(total / 2)
  const q1 = useMemo(() => Array.from({ length: mitad }, (_, i) => i + 1), [mitad])
  const q2 = useMemo(() => Array.from({ length: total - mitad }, (_, i) => mitad + 1 + i), [total, mitad])

  // La CartaHoraria se imprime en horizontal (como el Excel). Inyectamos la
  // orientación solo para esta impresión y la quitamos al terminar.
  function imprimir() {
    const st = document.createElement('style')
    st.id = 'carta-landscape'
    st.textContent = '@page { size: landscape; margin: 8mm; }'
    document.head.appendChild(st)
    const limpiar = () => {
      document.getElementById('carta-landscape')?.remove()
      window.removeEventListener('afterprint', limpiar)
    }
    window.addEventListener('afterprint', limpiar)
    window.print()
    setTimeout(limpiar, 1000)
  }

  return (
    <div className="modal-fondo" onMouseDown={onCerrar}>
      <div className="modal modal-ancho" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-cab">
          <h2>Carta Horaria</h2>
          <button className="cerrar" onClick={onCerrar} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-cuerpo carta-cuerpo">
          {!plan.empleados.length ? (
            <div className="vacio-msg">Agrega colaboradores para generar la carta horaria.</div>
          ) : (
            <>
              <div className="carta-barra no-imprimir">
                <p className="ayuda" style={{ margin: 0 }}>
                  Formato masivo idéntico a la hoja CartaHoraria del Excel. Se imprime en horizontal, una quincena por
                  página.
                </p>
                <button className="btn btn-primario" onClick={imprimir}>
                  <Printer size={15} />
                  Imprimir / PDF
                </button>
              </div>

              <div className="masiva">
                <Bloque plan={plan} dias={q1} feriados={feriados} />
                {q2.length > 0 && <Bloque plan={plan} dias={q2} feriados={feriados} />}
              </div>
            </>
          )}
        </div>

        <div className="modal-pie">
          <button className="btn btn-primario" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
