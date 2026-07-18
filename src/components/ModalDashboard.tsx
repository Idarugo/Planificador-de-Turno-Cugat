import { useMemo, useState } from 'react'
import { DIAS_CORTOS, MESES, diaSemanaISO, esDomingo, formatearRut, type Plan } from '../lib/modelo'
import { minutosAHHMM } from '../lib/turnos'
import {
  analizarEquidad,
  calcularKpis,
  coberturaPorHora,
  franjaDe,
  turnosDelDia,
} from '../lib/analitica'
import { feriadosDelMes } from '../lib/feriados'
import { X, Printer } from 'lucide-react'

type Props = {
  plan: Plan
  coberturaPorDia: Record<number, number>
  diaInicial: number
  onCerrar: () => void
}

const COLOR_FRANJA: Record<string, string> = {
  manana: 'var(--franja-manana)',
  tarde: 'var(--franja-tarde)',
  noche: 'var(--franja-noche)',
}

function kpi(valor: string, etiqueta: string, tono?: string) {
  return (
    <div className="kpi">
      <div className="kpi-valor" style={tono ? { color: tono } : undefined}>
        {valor}
      </div>
      <div className="kpi-etq">{etiqueta}</div>
    </div>
  )
}

export function ModalDashboard({ plan, coberturaPorDia, diaInicial, onCerrar }: Props) {
  const [dia, setDia] = useState(diaInicial)

  const kpis = useMemo(() => calcularKpis(plan, coberturaPorDia), [plan, coberturaPorDia])
  const equidad = useMemo(() => analizarEquidad(plan), [plan])
  const porHora = useMemo(() => coberturaPorHora(plan, dia), [plan, dia])
  const turnos = useMemo(() => turnosDelDia(plan, dia), [plan, dia])

  const feriados = useMemo(() => feriadosDelMes(plan.mes, plan.anio), [plan.mes, plan.anio])
  const dias = useMemo(
    () => Array.from({ length: kpis.diasDelMes }, (_, i) => i + 1),
    [kpis.diasDelMes],
  )
  const maxCob = Math.max(1, kpis.coberturaMax)
  const maxHora = Math.max(1, ...porHora)
  const maxEqMin = Math.max(1, ...equidad.map((e) => e.minutos))
  const maxDom = Math.max(1, ...equidad.map((e) => e.domingosTrabajados))
  const min = plan.reglas.coberturaMinima

  return (
    <div className="modal-fondo" onMouseDown={onCerrar}>
      <div className="modal modal-ancho" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-cab">
          <h2>Panel de análisis · {MESES[plan.mes - 1]} {plan.anio}</h2>
          <button className="cerrar" onClick={onCerrar} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-cuerpo">
          {!plan.empleados.length ? (
            <div className="vacio-msg">Agrega colaboradores para ver el análisis.</div>
          ) : (
            <>
              {/* KPIs */}
              <div className="kpi-fila">
                {kpi(String(kpis.personas), 'Colaboradores')}
                {kpi(minutosAHHMM(kpis.minutosMes), 'Horas del mes')}
                {kpi(minutosAHHMM(kpis.minutosPromedio), 'Promedio por persona')}
                {kpi(String(kpis.turnos), 'Turnos asignados')}
                {kpi(String(kpis.coberturaProm), 'Cobertura media / día')}
                {kpi(
                  String(kpis.coberturaMin),
                  'Mínimo en un día',
                  min > 0 && kpis.coberturaMin < min ? 'var(--error)' : undefined,
                )}
              </div>

              {/* Cobertura por día */}
              <section className="db-seccion">
                <h3>Cobertura por día</h3>
                <p className="ayuda">
                  Personas trabajando cada día. {min > 0 ? `Rojo = bajo el mínimo de ${min}.` : 'Haz clic en un día para ver su detalle horario.'}
                </p>
                <div className="cob-barras">
                  {dias.map((d) => {
                    const v = coberturaPorDia[d] ?? 0
                    const bajo = min > 0 && v < min
                    const dom = esDomingo(d, plan.mes, plan.anio)
                    const fer = feriados[d]
                    return (
                      <button
                        key={d}
                        className={`cob-col ${dia === d ? 'activa' : ''}`}
                        onClick={() => setDia(d)}
                        title={`Día ${d}: ${v} persona(s)${fer ? ` · Feriado: ${fer.nombre}` : ''}`}
                      >
                        <div className="cob-barra-caja">
                          <div
                            className={`cob-barra ${bajo ? 'baja' : ''}`}
                            style={{ height: `${(v / maxCob) * 100}%` }}
                          />
                        </div>
                        <span className={`cob-num ${bajo ? 'baja' : ''}`}>{v}</span>
                        <span className={`cob-dia ${dom ? 'dom' : ''} ${fer ? 'fer' : ''}`}>
                          {fer ? '★' : d}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>

              {/* Línea de tiempo del día */}
              <section className="db-seccion">
                <h3>
                  Detalle del día {dia} · {DIAS_CORTOS[diaSemanaISO(dia, plan.mes, plan.anio) - 1]}
                  {esDomingo(dia, plan.mes, plan.anio) ? ' (domingo)' : ''} · {turnos.length} trabajando
                </h3>

                {/* Cobertura por hora */}
                <div className="hora-strip">
                  {porHora.map((c, h) => (
                    <div className="hora-cel" key={h} title={`${String(h).padStart(2, '0')}:00 · ${c} persona(s)`}>
                      <div
                        className="hora-fill"
                        style={{ opacity: c === 0 ? 0.08 : 0.25 + 0.75 * (c / maxHora) }}
                      />
                      <span className="hora-num">{c || ''}</span>
                    </div>
                  ))}
                </div>
                <div className="hora-eje">
                  {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
                    <span key={h} style={{ left: `${(h / 24) * 100}%` }}>
                      {String(h).padStart(2, '0')}
                    </span>
                  ))}
                </div>

                {/* Barras por persona */}
                <div className="tl-lista">
                  {turnos.length === 0 && <div className="ayuda">Nadie trabaja este día.</div>}
                  {turnos.map((t) => {
                    const izq = (t.inicio / 1440) * 100
                    const finRecortado = Math.min(t.fin, 1440)
                    const ancho = ((finRecortado - t.inicio) / 1440) * 100
                    const sobra = t.fin > 1440 ? ((t.fin - 1440) / 1440) * 100 : 0
                    const color = COLOR_FRANJA[franjaDe(t.turno)]
                    return (
                      <div className="tl-fila" key={t.rut}>
                        <div className="tl-nombre" title={t.nombre}>
                          {t.nombre}
                        </div>
                        <div className="tl-track">
                          {[6, 12, 18].map((h) => (
                            <div className="tl-guia" key={h} style={{ left: `${(h / 24) * 100}%` }} />
                          ))}
                          <div
                            className="tl-bar"
                            style={{ left: `${izq}%`, width: `${ancho}%`, background: color }}
                            title={t.turno.etiqueta}
                          >
                            <span>{t.turno.etiqueta}</span>
                          </div>
                          {sobra > 0 && (
                            <div className="tl-bar" style={{ left: 0, width: `${sobra}%`, background: color, opacity: 0.6 }} />
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>

              {/* Equidad */}
              <section className="db-seccion">
                <h3>Equidad de carga y fines de semana</h3>
                <p className="ayuda">
                  Compara horas, domingos y el reparto mañana / tarde / noche entre colaboradores.
                </p>
                <div className="tabla-scroll">
                <table className="tabla-equidad">
                  <thead>
                    <tr>
                      <th>Colaborador</th>
                      <th>Horas</th>
                      <th>Turnos</th>
                      <th>Dom.</th>
                      <th>Fin sem.</th>
                      <th>Mañana / Tarde / Noche</th>
                    </tr>
                  </thead>
                  <tbody>
                    {equidad.map((e) => (
                      <tr key={e.rut}>
                        <td className="eq-nombre">
                          <b>{e.nombre}</b>
                          <span>{formatearRut(e.rut)}</span>
                        </td>
                        <td>
                          <div className="eq-h">
                            <span>{minutosAHHMM(e.minutos)}</span>
                            <div className="eq-mini">
                              <div style={{ width: `${(e.minutos / maxEqMin) * 100}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="eq-c">{e.turnos}</td>
                        <td className="eq-c">
                          <span
                            className="pill"
                            style={{
                              background:
                                maxDom > 0 && e.domingosTrabajados === maxDom
                                  ? 'var(--aviso-bg)'
                                  : 'transparent',
                            }}
                          >
                            {e.domingosTrabajados}
                          </span>
                        </td>
                        <td className="eq-c">{e.finesSemana}</td>
                        <td>
                          <div className="eq-franjas" title={`Mañana ${e.manana} · Tarde ${e.tarde} · Noche ${e.noche}`}>
                            <div style={{ flex: e.manana || 0.001, background: 'var(--franja-manana)' }} />
                            <div style={{ flex: e.tarde || 0.001, background: 'var(--franja-tarde)' }} />
                            <div style={{ flex: e.noche || 0.001, background: 'var(--franja-noche)' }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
                <div className="eq-leyenda">
                  <span>
                    <i style={{ background: 'var(--franja-manana)' }} /> Mañana
                  </span>
                  <span>
                    <i style={{ background: 'var(--franja-tarde)' }} /> Tarde
                  </span>
                  <span>
                    <i style={{ background: 'var(--franja-noche)' }} /> Noche
                  </span>
                </div>
              </section>
            </>
          )}
        </div>

        <div className="modal-pie">
          {plan.empleados.length > 0 && (
            <button className="btn" onClick={() => window.print()}>
              <Printer size={15} />
              Imprimir / PDF
            </button>
          )}
          <button className="btn btn-primario" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
