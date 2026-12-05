import { useEffect, useState } from 'react'

// Estado que sobrevive a recargas, guardado solo en este dispositivo.
export function useGuardado(clave, inicial) {
  const [valor, setValor] = useState(() => {
    try {
      const texto = localStorage.getItem(clave)
      return texto ? JSON.parse(texto) : inicial
    } catch {
      return inicial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify(valor))
    } catch {
      // Sin almacenamiento disponible: la app sigue funcionando sin guardar.
    }
  }, [clave, valor])
  return [valor, setValor]
}
