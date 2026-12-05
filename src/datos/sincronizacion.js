// Lógica pura de la sincronización: sin React ni red, para poder probarla sola.

export const VACIO = { solicitudes: [], puntos: [], revisiones: [] }

// randomUUID solo existe en https o localhost; los celulares de la demo entran por http a la IP de la laptop.
export function nuevoId(prefijo) {
  const azar = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  return `${prefijo}-${azar}`
}

// Aplica una operación al estado. Se usa para mostrar al instante lo que todavía no llegó al servidor.
export function aplicar(estado, { tipo, datos }) {
  switch (tipo) {
    case 'solicitud':
      if (estado.solicitudes.some((s) => s.id === datos.id)) return estado
      return { ...estado, solicitudes: [{ ...datos, estado: 'pendiente', creada: datos.creada }, ...estado.solicitudes] }
    case 'responder':
      return {
        ...estado,
        solicitudes: estado.solicitudes.map((s) =>
          s.id === datos.id && s.estado === 'pendiente' ? { ...s, estado: datos.estado } : s,
        ),
      }
    case 'punto':
      if (estado.puntos.some((p) => p.id === datos.id)) return estado
      return { ...estado, puntos: [...estado.puntos, datos] }
    case 'revision':
      if (estado.revisiones.some((r) => r.id === datos.id)) return estado
      return { ...estado, revisiones: [...estado.revisiones, datos] }
    default:
      return estado
  }
}

export const conCola = (estado, cola) => cola.reduce(aplicar, estado)

export function peticion({ tipo, datos }) {
  switch (tipo) {
    case 'solicitud':
      return ['POST', '/api/solicitudes', datos]
    case 'responder':
      return ['PATCH', `/api/solicitudes/${encodeURIComponent(datos.id)}`, { estado: datos.estado }]
    case 'punto':
      return ['POST', '/api/puntos', datos]
    case 'revision':
      return ['POST', '/api/revisiones', datos]
    default:
      throw new Error(`Operación desconocida: ${tipo}`)
  }
}

// Qué hacer con la respuesta del servidor a una operación de la cola.
export function resolver(status, cuerpo) {
  if (status >= 200 && status < 300) return { quitar: true }
  if (status === 409) return { quitar: true, aviso: cuerpo?.error ?? 'Otro recolector respondió primero.' }
  if (status >= 400 && status < 500) return { quitar: true, aviso: cuerpo?.error ?? 'El servidor rechazó un cambio.' }
  return { quitar: false } // 5xx: se reintenta más tarde
}
