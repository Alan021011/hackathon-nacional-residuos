// Reglas de los contenedores: nivel, estado y cuándo pedir el recojo. Sin base de datos, para probarlas solas.

export const ADVERTENCIA = 0.5 // desde el 50% el contenedor se marca en amarillo

// Contenedores de la demo. Las ubicaciones son de ejemplo y el peso llega por toques NFC (simulación de la celda de carga).
export const CONTENEDORES_DEMO = [
  {
    id: 'REST-001', nombre: 'Restaurante de ejemplo 1', tipo: 'restaurante', residuo: 'organico',
    lugar: 'Cercado (ejemplo)', lat: -17.3895, lng: -66.1568, capacidadKg: 10, umbral: 0.8, kgPorDeposito: 2,
  },
  {
    id: 'REST-002', nombre: 'Restaurante de ejemplo 2', tipo: 'restaurante', residuo: 'organico',
    lugar: 'Queru Queru (ejemplo)', lat: -17.3752, lng: -66.1531, capacidadKg: 10, umbral: 0.8, kgPorDeposito: 2,
  },
  {
    id: 'MKT-001', nombre: 'Mercado de ejemplo · sector comidas', tipo: 'mercado', residuo: 'organico',
    lugar: 'La Cancha (ejemplo)', lat: -17.4031, lng: -66.1555, capacidadKg: 120, umbral: 0.8, kgPorDeposito: 15,
  },
]

// Centro de compostaje donde termina la ruta. Es de ejemplo hasta tener un acuerdo con uno real.
export const CENTRO_DEMO = { id: 'CENTRO-1', nombre: 'Centro de compostaje de ejemplo', lat: -17.4185, lng: -66.1385 }

export const nivel = (pesoKg, capacidadKg) => (capacidadKg > 0 ? Math.min(pesoKg / capacidadKg, 1.5) : 0)

// normal → advertencia → listo (alcanzó el umbral: hay que recogerlo).
export function estado(pesoKg, capacidadKg, umbral) {
  const n = nivel(pesoKg, capacidadKg)
  if (n >= umbral) return 'listo'
  if (n >= ADVERTENCIA) return 'advertencia'
  return 'normal'
}

// Se pide el recojo una sola vez: al cruzar el umbral y si no hay ya una alerta abierta.
// Las lecturas siguientes (aunque sigan sobre el umbral) no duplican la solicitud.
export const debeAlertar = ({ pesoKg, capacidadKg, umbral, alertaAbierta }) =>
  !alertaAbierta && nivel(pesoKg, capacidadKg) >= umbral
