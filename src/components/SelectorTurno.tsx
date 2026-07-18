import { useEffect, useMemo, useRef, useState } from 'react'
import { buscarTurnos, minutosAHHMM, type Turno } from '../lib/turnos'

type Props = {
  /** Posición en pantalla donde anclar el desplegable. */
  ancla: { x: number; y: number }
  valorInicial: string
  onElegir: (turno: Turno) => void
  onCerrar: () => void
}

export function SelectorTurno({ ancla, valorInicial, onElegir, onCerrar }: Props) {
  const [q, setQ] = useState(valorInicial)
  const [activo, setActivo] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)

  const resultados = useMemo(() => buscarTurnos(q), [q])

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  useEffect(() => {
    setActivo(0)
  }, [q])

  useEffect(() => {
    listaRef.current?.querySelector<HTMLElement>('[data-activo="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [activo])

  // Mantiene el desplegable dentro de la ventana.
  const estilo = useMemo(() => {
    const ancho = 300
    const alto = 320
    const x = Math.min(ancla.x, window.innerWidth - ancho - 8)
    const y = ancla.y + alto > window.innerHeight ? Math.max(8, ancla.y - alto) : ancla.y
    return { left: Math.max(8, x), top: y }
  }, [ancla])

  function alTeclear(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActivo((a) => Math.min(a + 1, resultados.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActivo((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const t = resultados[activo]
      if (t) onElegir(t)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onCerrar()
    }
  }

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 49 }} onMouseDown={onCerrar} />
      <div className="selector" style={estilo}>
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={alTeclear}
          placeholder="Código, horario o «descanso»…"
        />
        <div className="selector-lista" ref={listaRef}>
          {resultados.length === 0 && <div className="selector-vacio">Sin coincidencias</div>}
          {resultados.map((t, i) => (
            <button
              key={t.id}
              className="selector-item"
              data-activo={i === activo}
              onMouseEnter={() => setActivo(i)}
              onMouseDown={(e) => {
                e.preventDefault()
                onElegir(t)
              }}
            >
              <span className="cod">{t.id === -1 ? '—' : t.id}</span>
              <span className="hor">{t.etiqueta}</span>
              <span className="teo">{minutosAHHMM(t.minutos)}</span>
            </button>
          ))}
        </div>
        <div className="selector-pie">↑↓ navegar · Enter elegir · Esc cancelar</div>
      </div>
    </>
  )
}
