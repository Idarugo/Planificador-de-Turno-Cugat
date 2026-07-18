import { useCallback, useRef, useState } from 'react'

type Estado<T> = { pila: T[]; i: number }

/** Profundidad máxima del historial; suficiente para una sesión de edición. */
const MAX = 80
/** Ventana para fusionar cambios seguidos del mismo grupo (ej. tecleo). */
const COALESCE_MS = 700

export type Historial<T> = {
  estado: T
  /** Aplica un cambio y lo registra. `grupo` fusiona cambios seguidos del mismo tipo. */
  set: (next: T | ((prev: T) => T), grupo?: string) => void
  /** Reemplaza el estado reiniciando el historial (para importar / plan nuevo). */
  reemplazar: (valor: T) => void
  deshacer: () => void
  rehacer: () => void
  puedeDeshacer: boolean
  puedeRehacer: boolean
}

export function useHistorial<T>(inicial: T): Historial<T> {
  const [estado, setEstado] = useState<Estado<T>>({ pila: [inicial], i: 0 })
  const ultimo = useRef<{ grupo: string; t: number }>({ grupo: '', t: 0 })

  const set = useCallback((next: T | ((prev: T) => T), grupo = '') => {
    setEstado((prev) => {
      const actual = prev.pila[prev.i]
      const val = typeof next === 'function' ? (next as (p: T) => T)(actual) : next
      if (val === actual) return prev

      const base = prev.pila.slice(0, prev.i + 1)
      const ahora = Date.now()
      const fusiona = grupo !== '' && grupo === ultimo.current.grupo && ahora - ultimo.current.t < COALESCE_MS
      ultimo.current = { grupo, t: ahora }

      if (fusiona) {
        // Sustituye la cima en vez de apilar: el tecleo cuenta como un solo paso.
        const pila = [...base]
        pila[pila.length - 1] = val
        return { pila, i: pila.length - 1 }
      }
      const pila = [...base, val].slice(-MAX)
      return { pila, i: pila.length - 1 }
    })
  }, [])

  const reemplazar = useCallback((valor: T) => {
    ultimo.current = { grupo: '', t: 0 }
    setEstado({ pila: [valor], i: 0 })
  }, [])

  const deshacer = useCallback(() => {
    ultimo.current = { grupo: '', t: 0 }
    setEstado((prev) => (prev.i > 0 ? { ...prev, i: prev.i - 1 } : prev))
  }, [])

  const rehacer = useCallback(() => {
    ultimo.current = { grupo: '', t: 0 }
    setEstado((prev) => (prev.i < prev.pila.length - 1 ? { ...prev, i: prev.i + 1 } : prev))
  }, [])

  return {
    estado: estado.pila[estado.i],
    set,
    reemplazar,
    deshacer,
    rehacer,
    puedeDeshacer: estado.i > 0,
    puedeRehacer: estado.i < estado.pila.length - 1,
  }
}
