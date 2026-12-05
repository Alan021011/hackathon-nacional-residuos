// Zonas y calendario de EJEMPLO. No son el cronograma oficial: confirmar con la empresa de aseo.
export const MUNICIPIOS = [
  { id: 'Cochabamba', nombre: 'Cercado (Cochabamba)', centro: [-17.3935, -66.157], zonas: ['norte', 'sur', 'este', 'oeste', 'centro'] },
  { id: 'Colcapirhua', nombre: 'Colcapirhua', centro: [-17.3885, -66.2385], zonas: ['norte', 'sur', 'este', 'oeste', 'centro'] },
  { id: 'Quillacollo', nombre: 'Quillacollo', centro: [-17.3975, -66.2795], zonas: ['norte', 'sur', 'este', 'oeste', 'centro'] },
  { id: 'Sacaba', nombre: 'Sacaba', centro: [-17.3995, -66.0405], zonas: ['norte', 'sur', 'este', 'oeste', 'centro'], ajuste: { norte: [0.011, -0.014] } },
]

// `corrimiento` ubica el centro de cada zona respecto al centro del municipio.
export const ZONAS = {
  norte: { nombre: 'Zona Norte', color: '#257de0', corrimiento: [0.024, 0] },
  sur: { nombre: 'Zona Sur', color: '#f47230', corrimiento: [-0.024, 0] },
  este: { nombre: 'Zona Este', color: '#00b894', corrimiento: [0, 0.027] },
  oeste: { nombre: 'Zona Oeste', color: '#b8337a', corrimiento: [0, -0.027] },
  centro: { nombre: 'Zona Centro', color: '#8a5a00', corrimiento: [0, 0] },
}

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

// Índice = día de la semana de JavaScript (0 es domingo).
export const CALENDARIO = [
  [],
  ['este', 'oeste'],
  ['centro'],
  ['norte', 'sur'],
  ['este', 'oeste'],
  ['centro'],
  ['norte', 'sur'],
]

export const SUPUESTOS = {
  litrosPorKm: 0.5,
  bsPorLitro: 9.8,
  kmPorHora: 12,
  minutosPorParada: 4,
}
