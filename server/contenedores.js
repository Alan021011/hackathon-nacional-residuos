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
  // Más puntos para simular una ruta con varias paradas. También son de ejemplo.
  {
    id: 'REST-003', nombre: 'Restaurante de ejemplo 3', tipo: 'restaurante', residuo: 'organico',
    lugar: 'Recoleta (ejemplo)', lat: -17.3812, lng: -66.1476, capacidadKg: 10, umbral: 0.8, kgPorDeposito: 2,
  },
  {
    id: 'REST-004', nombre: 'Restaurante de ejemplo 4', tipo: 'restaurante', residuo: 'organico',
    lugar: 'Sarco (ejemplo)', lat: -17.3776, lng: -66.1718, capacidadKg: 10, umbral: 0.8, kgPorDeposito: 2,
  },
  {
    id: 'REST-005', nombre: 'Restaurante de ejemplo 5', tipo: 'restaurante', residuo: 'organico',
    lugar: 'Muyurina (ejemplo)', lat: -17.3871, lng: -66.1392, capacidadKg: 10, umbral: 0.8, kgPorDeposito: 2,
  },
  {
    id: 'HOT-001', nombre: 'Hotel de ejemplo · cocina', tipo: 'restaurante', residuo: 'organico',
    lugar: 'El Prado (ejemplo)', lat: -17.3866, lng: -66.1597, capacidadKg: 20, umbral: 0.8, kgPorDeposito: 4,
  },
  {
    id: 'COL-001', nombre: 'Colegio de ejemplo · comedor', tipo: 'restaurante', residuo: 'organico',
    lugar: 'Tupuraya (ejemplo)', lat: -17.3861, lng: -66.1318, capacidadKg: 20, umbral: 0.8, kgPorDeposito: 4,
  },
  {
    id: 'MKT-002', nombre: 'Mercado de ejemplo · Calatayud', tipo: 'mercado', residuo: 'organico',
    lugar: 'Calatayud (ejemplo)', lat: -17.4072, lng: -66.1489, capacidadKg: 120, umbral: 0.8, kgPorDeposito: 15,
  },
  {
    id: 'MKT-003', nombre: 'Mercado de ejemplo · 25 de Mayo', tipo: 'mercado', residuo: 'organico',
    lugar: 'Zona Sud (ejemplo)', lat: -17.4118, lng: -66.1637, capacidadKg: 120, umbral: 0.8, kgPorDeposito: 15,
  },
]

// Nivel al que la simulación deja cada contenedor (los que no están aquí quedan como estén).
// Varios pasan el 80% para que haya ruta; otros quedan a medias para que se vea la diferencia.
export const NIVELES_SIMULACION = {
  'MKT-001': 0.9, 'REST-003': 0.8, 'REST-004': 0.6, 'REST-005': 1, 'HOT-001': 0.8,
  'COL-001': 0.3, 'MKT-002': 0.85, 'MKT-003': 0.5,
}

// Cuántos kg hay que sumar a cada contenedor para llegar a su nivel simulado. No resta: si ya está más lleno, no se toca.
export function llenadoSimulado(contenedores, excluir = []) {
  return contenedores
    .filter((c) => NIVELES_SIMULACION[c.id] != null && !excluir.includes(c.id))
    .map((c) => ({ id: c.id, kg: Math.round((NIVELES_SIMULACION[c.id] * c.capacidadKg - c.peso) * 10) / 10 }))
    .filter((x) => x.kg > 0)
}

// BioCentro (centro de valorización orgánica) donde empieza y termina la ruta. Es de ejemplo hasta tener un acuerdo con uno real.
export const CENTRO_DEMO = { id: 'CENTRO-1', nombre: 'BioCentro CICLO · valorización orgánica (ejemplo)', lat: -17.4185, lng: -66.1385 }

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
