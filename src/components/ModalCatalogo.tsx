import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { CATALOGO, CATALOGO_ORDENADO, buscarTurnos, minutosAHHMM } from '../lib/turnos'

type Props = {
  onCerrar: () => void
}

export function ModalCatalogo({ onCerrar }: Props) {
  const [q, setQ] = useState('')

  const filtrados = useMemo(() => (q.trim() ? buscarTurnos(q, 999) : CATALOGO_ORDENADO), [q])

  return (
    <div className="modal-fondo" onMouseDown={onCerrar}>
      <div className="modal" style={{ maxWidth: 640, height: '82vh' }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-cab">
          <h2>Catálogo de turnos</h2>
          <button className="cerrar" onClick={onCerrar} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className="modal-cuerpo" style={{ paddingTop: 12, gap: 10 }}>
          <div className="campo">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por código, horario (07:00-15:30) o «descanso»…"
              style={{
                padding: '9px 10px',
                border: '1px solid var(--linea-2)',
                borderRadius: 'var(--radio)',
                fontFamily: 'var(--mono)',
              }}
            />
          </div>
          <div style={{ fontSize: 12, color: 'var(--tinta-3)' }}>
            {filtrados.length} de {CATALOGO.length} códigos
          </div>
          <div style={{ overflowY: 'auto', flex: 1, border: '1px solid var(--linea)', borderRadius: 'var(--radio)' }}>
            <table className="tabla-catalogo">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Entrada</th>
                  <th>Salida</th>
                  <th>Colación</th>
                  <th>Teóricas</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((t) => (
                  <tr key={t.id}>
                    <td className="cod">{t.id === -1 ? '—' : t.id}</td>
                    <td>{t.entrada ?? 'DESCANSO'}</td>
                    <td>{t.salida ?? ''}</td>
                    <td>{t.colacion ?? ''}</td>
                    <td>{minutosAHHMM(t.minutos)}</td>
                  </tr>
                ))}
                {!filtrados.length && (
                  <tr>
                    <td colSpan={5} style={{ padding: 24, textAlign: 'center', color: 'var(--tinta-3)' }}>
                      Sin coincidencias
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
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
