import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MESES,
  diaSemanaISO,
  diasDelMes,
  planVacio,
  realinearPorDiaSemana,
  type Empleado,
  type Plan,
  type Reglas,
} from './lib/modelo'
import { validarPlan } from './lib/reglas'
import { exportarExcel } from './lib/exportarNavegador'
import { importarPlanificador } from './lib/importar'
import {
  cargarPatrones,
  cargarPlanes,
  eliminarPatron,
  guardarPatron,
  guardarPlan,
  type Patron,
} from './lib/almacenamiento'
import { Grilla, type Celda, type Vista } from './components/Grilla'
import { PanelValidacion } from './components/PanelValidacion'
import { PanelEquipo } from './components/PanelEquipo'
import { PanelPatrones } from './components/PanelPatrones'
import { ModalReglas } from './components/ModalReglas'
import { ModalCatalogo } from './components/ModalCatalogo'
import { ModalDashboard } from './components/ModalDashboard'
import { ModalCartaHoraria } from './components/ModalCartaHoraria'
import { useHistorial } from './lib/useHistorial'
import {
  CalendarDays,
  Undo2,
  Redo2,
  Moon,
  Sun,
  FilePlus2,
  Upload,
  CalendarPlus,
  BarChart3,
  BookOpen,
  SlidersHorizontal,
  Download,
  Clock,
  Hash,
  FileText,
} from 'lucide-react'

type Tab = 'validacion' | 'equipo' | 'patrones'

const HOY = new Date()

function planInicial(): Plan {
  const guardados = cargarPlanes()
  if (guardados.length) {
    return [...guardados].sort((a, b) => b.actualizado.localeCompare(a.actualizado))[0]
  }
  return planVacio(HOY.getMonth() + 1, HOY.getFullYear())
}

/** Re-alinea las asignaciones de todo el equipo al nuevo periodo por día de la semana. */
function periodoRealineado(p: Plan, mesN: number, anioN: number): Plan['asignaciones'] {
  const asignaciones: Plan['asignaciones'] = {}
  for (const e of p.empleados) {
    asignaciones[e.rut] = realinearPorDiaSemana(p.asignaciones[e.rut] ?? {}, p.mes, p.anio, mesN, anioN)
  }
  return asignaciones
}

export default function App() {
  const [semilla] = useState(planInicial)
  const {
    estado: plan,
    set: setPlan,
    reemplazar: reemplazarPlan,
    deshacer,
    rehacer,
    puedeDeshacer,
    puedeRehacer,
  } = useHistorial<Plan>(semilla)
  const [tab, setTab] = useState<Tab>('validacion')
  const [seleccion, setSeleccion] = useState<Celda | null>(null)
  const [patrones, setPatrones] = useState<Patron[]>(cargarPatrones)
  const [verReglas, setVerReglas] = useState(false)
  const [verCatalogo, setVerCatalogo] = useState(false)
  const [verDashboard, setVerDashboard] = useState(false)
  const [verCarta, setVerCarta] = useState(false)
  const [vista, setVista] = useState<Vista>('codigo')
  const [mensaje, setMensaje] = useState<string | null>(null)
  const anioFoco = useRef<number | null>(null)
  const [tema, setTema] = useState<'claro' | 'oscuro'>(
    () => (localStorage.getItem('planificador.tema') as 'claro' | 'oscuro') || 'claro',
  )
  const archivoRef = useRef<HTMLInputElement>(null)

  const validacion = useMemo(() => validarPlan(plan), [plan])
  const errores = validacion.hallazgos.filter((h) => h.severidad === 'error').length
  const avisos = validacion.hallazgos.length - errores

  // Autoguardado local: el plan sobrevive a un cierre accidental del navegador.
  useEffect(() => {
    const t = setTimeout(() => guardarPlan(plan), 400)
    return () => clearTimeout(t)
  }, [plan])

  useEffect(() => {
    document.documentElement.setAttribute('data-tema', tema)
    localStorage.setItem('planificador.tema', tema)
  }, [tema])

  useEffect(() => {
    if (!mensaje) return
    const t = setTimeout(() => setMensaje(null), 6000)
    return () => clearTimeout(t)
  }, [mensaje])

  // Atajos de deshacer / rehacer. Se ignoran dentro de campos de texto para no
  // pisar el deshacer nativo del navegador.
  useEffect(() => {
    function alTeclear(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey
      if (!mod || e.key.toLowerCase() !== 'z' && e.key.toLowerCase() !== 'y') return
      const t = e.target as HTMLElement
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      e.preventDefault()
      const rehace = e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)
      if (rehace) rehacer()
      else deshacer()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [deshacer, rehacer])

  function asignar(rut: string, dia: number, codigo: number | null) {
    setPlan((p) => {
      const actual = { ...(p.asignaciones[rut] ?? {}) }
      if (codigo === null) delete actual[dia]
      else actual[dia] = codigo
      return { ...p, asignaciones: { ...p.asignaciones, [rut]: actual } }
    })
  }

  /** Aplica un código (o lo borra con null) a varias celdas en un solo paso. */
  function asignarRango(celdas: Celda[], codigo: number | null) {
    if (!celdas.length) return
    setPlan((p) => {
      const asignaciones = { ...p.asignaciones }
      for (const { rut, dia } of celdas) {
        const fila = { ...(asignaciones[rut] ?? {}) }
        if (codigo === null) delete fila[dia]
        else fila[dia] = codigo
        asignaciones[rut] = fila
      }
      return { ...p, asignaciones }
    })
  }

  function agregarEmpleado(e: Empleado) {
    setPlan((p) => ({ ...p, empleados: [...p.empleados, e], asignaciones: { ...p.asignaciones, [e.rut]: {} } }))
  }

  function eliminarEmpleado(rut: string) {
    setPlan((p) => {
      const asignaciones = { ...p.asignaciones }
      delete asignaciones[rut]
      return { ...p, empleados: p.empleados.filter((e) => e.rut !== rut), asignaciones }
    })
  }

  function moverEmpleado(rut: string, delta: number) {
    setPlan((p) => {
      const i = p.empleados.findIndex((e) => e.rut === rut)
      const j = i + delta
      if (i < 0 || j < 0 || j >= p.empleados.length) return p
      const empleados = [...p.empleados]
      ;[empleados[i], empleados[j]] = [empleados[j], empleados[i]]
      return { ...p, empleados }
    })
  }

  /** Estampa una semana tipo sobre todos los días del mes, alineada por día de la semana. */
  function aplicarPatron(patron: Patron, ruts: string[]) {
    const total = diasDelMes(plan.mes, plan.anio)
    setPlan((p) => {
      const asignaciones = { ...p.asignaciones }
      for (const rut of ruts) {
        const actual = { ...(asignaciones[rut] ?? {}) }
        for (let d = 1; d <= total; d++) {
          const codigo = patron.dias[diaSemanaISO(d, p.mes, p.anio) - 1]
          if (codigo === null) continue
          actual[d] = codigo
        }
        asignaciones[rut] = actual
      }
      return { ...p, asignaciones }
    })
    setMensaje(`Patrón «${patron.nombre}» aplicado a ${ruts.length} colaborador(es).`)
  }

  async function importar(archivo: File) {
    try {
      const { plan: nuevo, advertencias } = await importarPlanificador(archivo)
      reemplazarPlan(nuevo)
      setSeleccion(null)
      setMensaje(
        advertencias.length
          ? `Importado con observaciones: ${advertencias.join(' ')}`
          : `Importados ${nuevo.empleados.length} colaboradores de ${MESES[nuevo.mes - 1]} ${nuevo.anio}.`,
      )
    } catch (e) {
      setMensaje(`No se pudo importar: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  function nuevoPlan() {
    if (!confirm('¿Crear un plan nuevo y vacío? El actual queda guardado en este navegador.')) return
    reemplazarPlan(planVacio(HOY.getMonth() + 1, HOY.getFullYear()))
    setSeleccion(null)
  }

  /** Duplica el plan actual al mes siguiente, re-alineando los turnos por día de la semana. */
  function copiarAlMesSiguiente() {
    const mes = plan.mes === 12 ? 1 : plan.mes + 1
    const anio = plan.mes === 12 ? plan.anio + 1 : plan.anio

    reemplazarPlan({
      ...plan,
      id: crypto.randomUUID(),
      mes,
      anio,
      fechaNotificacion: '',
      asignaciones: periodoRealineado(plan, mes, anio),
      actualizado: new Date().toISOString(),
    })
    setSeleccion(null)
    setMensaje(`Plan copiado a ${MESES[mes - 1]} ${anio}. Revisa domingos y feriados antes de exportar.`)
  }

  function guardarPatronNuevo(p: Patron) {
    guardarPatron(p)
    setPatrones(cargarPatrones())
  }

  function borrarPatron(id: string) {
    eliminarPatron(id)
    setPatrones(cargarPatrones())
  }

  return (
    <div className="app">
      <header className="barra">
        <div className="marca">
          <div className="logo">
            <CalendarDays size={18} />
          </div>
          <div>
            <h1>Planificador de Turnos</h1>
            <div className="sub">Planificación, validación y carta horaria</div>
          </div>
        </div>
        <div className="acciones">
          <button
            className="btn btn-icono"
            onClick={deshacer}
            disabled={!puedeDeshacer}
            title="Deshacer (Ctrl/Cmd+Z)"
          >
            <Undo2 size={16} />
          </button>
          <button
            className="btn btn-icono"
            onClick={rehacer}
            disabled={!puedeRehacer}
            title="Rehacer (Ctrl/Cmd+Shift+Z)"
          >
            <Redo2 size={16} />
          </button>
          <button
            className="btn btn-icono"
            onClick={() => setTema((t) => (t === 'claro' ? 'oscuro' : 'claro'))}
            title={tema === 'claro' ? 'Modo oscuro' : 'Modo claro'}
          >
            {tema === 'claro' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button className="btn" onClick={nuevoPlan} title="Nuevo plan">
            <FilePlus2 size={15} />
            <span className="rotulo">Nuevo</span>
          </button>
          <button className="btn" onClick={() => archivoRef.current?.click()} title="Importar Excel">
            <Upload size={15} />
            <span className="rotulo">Importar Excel</span>
          </button>
          <button
            className="btn"
            onClick={copiarAlMesSiguiente}
            disabled={!plan.empleados.length}
            title="Copiar al mes siguiente"
          >
            <CalendarPlus size={15} />
            <span className="rotulo">Copiar al mes siguiente</span>
          </button>
          <button
            className="btn"
            onClick={() => setVista((v) => (v === 'codigo' ? 'horario' : 'codigo'))}
            title={vista === 'codigo' ? 'Ver horarios en la grilla' : 'Ver códigos en la grilla'}
          >
            {vista === 'codigo' ? <Clock size={15} /> : <Hash size={15} />}
            <span className="rotulo">{vista === 'codigo' ? 'Ver horarios' : 'Ver códigos'}</span>
          </button>
          <button
            className="btn"
            onClick={() => setVerCarta(true)}
            disabled={!plan.empleados.length}
            title="Carta Horaria (imprimir / PDF)"
          >
            <FileText size={15} />
            <span className="rotulo">Carta Horaria</span>
          </button>
          <button
            className="btn"
            onClick={() => setVerDashboard(true)}
            disabled={!plan.empleados.length}
            title="Panel de análisis"
          >
            <BarChart3 size={15} />
            <span className="rotulo">Panel</span>
          </button>
          <button className="btn" onClick={() => setVerCatalogo(true)} title="Catálogo de turnos">
            <BookOpen size={15} />
            <span className="rotulo">Catálogo</span>
          </button>
          <button className="btn" onClick={() => setVerReglas(true)} title="Reglas de validación">
            <SlidersHorizontal size={15} />
            <span className="rotulo">Reglas</span>
          </button>
          <button
            className="btn btn-primario"
            onClick={() => exportarExcel(plan)}
            disabled={!plan.empleados.length}
            title="Genera el Excel con formato original: Planificador, Carta Horaria y PG"
          >
            <Download size={15} />
            <span className="rotulo">Exportar a Excel</span>
          </button>
        </div>
        <input
          ref={archivoRef}
          type="file"
          accept=".xlsx,.xlsm"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) importar(f)
            e.target.value = ''
          }}
        />
      </header>

      <div className="cabecera-plan">
        <div className="campo">
          <label>Sección</label>
          <input value={plan.seccion} onChange={(e) => setPlan({ ...plan, seccion: e.target.value }, 'seccion')} />
        </div>
        <div className="campo">
          <label>Jefe de sección</label>
          <input
            value={plan.jefeSeccion}
            onChange={(e) => setPlan({ ...plan, jefeSeccion: e.target.value }, 'jefe')}
          />
        </div>
        <div className="campo">
          <label>Mes</label>
          <select
            value={plan.mes}
            onChange={(e) => {
              const m = Number(e.target.value)
              setPlan((p) => ({ ...p, mes: m, asignaciones: periodoRealineado(p, m, p.anio) }))
              setSeleccion(null)
            }}
          >
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label>Año</label>
          <input
            type="number"
            style={{ width: 90 }}
            value={plan.anio}
            onFocus={() => {
              anioFoco.current = plan.anio
            }}
            onChange={(e) => setPlan({ ...plan, anio: Number(e.target.value) }, 'anio')}
            onBlur={() => {
              const viejo = anioFoco.current
              if (viejo != null && viejo !== plan.anio && plan.anio >= 1900 && plan.anio <= 2100) {
                // Al blur, las asignaciones siguen alineadas al año viejo; se re-alinean al nuevo.
                setPlan((p) => ({ ...p, asignaciones: periodoRealineado({ ...p, anio: viejo }, p.mes, p.anio) }))
              }
            }}
          />
        </div>
        <div className="campo">
          <label>Notificación</label>
          <input
            type="date"
            value={plan.fechaNotificacion}
            onChange={(e) => setPlan({ ...plan, fechaNotificacion: e.target.value })}
          />
        </div>
        <div className="indicadores">
          <span className="chip chip-neutro">{plan.empleados.length} colaboradores</span>
          {errores > 0 ? (
            <span className="chip chip-error">{errores} error(es)</span>
          ) : (
            <span className="chip chip-ok">Sin errores</span>
          )}
          {avisos > 0 && <span className="chip chip-aviso">{avisos} aviso(s)</span>}
        </div>
      </div>

      {mensaje && (
        <div className="aviso-caja" style={{ margin: '8px 16px 0', borderRadius: 6 }}>
          {mensaje}
        </div>
      )}

      <div className="cuerpo">
        <div className="zona-grilla">
          <Grilla
            plan={plan}
            validacion={validacion}
            seleccion={seleccion}
            vista={vista}
            onSeleccionar={setSeleccion}
            onAsignar={asignar}
            onAsignarRango={asignarRango}
          />
        </div>

        <aside className="lateral">
          <div className="lateral-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'validacion'} onClick={() => setTab('validacion')}>
              Validación{validacion.hallazgos.length ? ` (${validacion.hallazgos.length})` : ''}
            </button>
            <button role="tab" aria-selected={tab === 'equipo'} onClick={() => setTab('equipo')}>
              Equipo
            </button>
            <button role="tab" aria-selected={tab === 'patrones'} onClick={() => setTab('patrones')}>
              Patrones
            </button>
          </div>
          <div className="lateral-cuerpo">
            {tab === 'validacion' && <PanelValidacion validacion={validacion} onIr={setSeleccion} />}
            {tab === 'equipo' && (
              <PanelEquipo
                plan={plan}
                onAgregar={agregarEmpleado}
                onEliminar={eliminarEmpleado}
                onMover={moverEmpleado}
              />
            )}
            {tab === 'patrones' && (
              <PanelPatrones
                plan={plan}
                patrones={patrones}
                onGuardar={guardarPatronNuevo}
                onEliminar={borrarPatron}
                onAplicar={aplicarPatron}
              />
            )}
          </div>
        </aside>
      </div>

      {verReglas && (
        <ModalReglas
          reglas={plan.reglas}
          onGuardar={(r: Reglas) => setPlan({ ...plan, reglas: r })}
          onCerrar={() => setVerReglas(false)}
        />
      )}

      {verCatalogo && <ModalCatalogo onCerrar={() => setVerCatalogo(false)} />}

      {verCarta && <ModalCartaHoraria plan={plan} onCerrar={() => setVerCarta(false)} />}

      {verDashboard && (
        <ModalDashboard
          plan={plan}
          coberturaPorDia={validacion.cobertura}
          diaInicial={seleccion?.dia ?? 1}
          onCerrar={() => setVerDashboard(false)}
        />
      )}
    </div>
  )
}
