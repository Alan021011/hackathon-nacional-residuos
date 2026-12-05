export const MATERIALES = [
  { id: 'pet', nombre: 'PET', corto: 'Botellas', tinta: '#1f6f8a' },
  { id: 'carton', nombre: 'Cartón', corto: 'Cartón', tinta: '#c4622d' },
  { id: 'vidrio', nombre: 'Vidrio', corto: 'Vidrio', tinta: '#2f7d68' },
  { id: 'papel', nombre: 'Papel', corto: 'Papel', tinta: '#8a6232' },
  { id: 'metal', nombre: 'Metal', corto: 'Metal', tinta: '#4e5964' },
]

const ETIQUETA = {
  pet: 'PET',
  carton: 'CRT',
  vidrio: 'VID',
  papel: 'PAP',
  metal: 'MET',
}

export const RECOLECTORES = [
  {
    id: 'valle',
    nombre: 'Acopio Valle',
    zona: 'Cochabamba',
    etiqueta: 'Cercado',
    departamento: 'Cochabamba',
    lat: -17.3936,
    lng: -66.1568,
    transporte: true,
    precios: { pet: 2, carton: 0.7, vidrio: 0.4, papel: 0.5 },
  },
  {
    id: 'norte',
    nombre: 'Yute Norte',
    zona: 'Cochabamba',
    etiqueta: 'Cercado',
    departamento: 'Cochabamba',
    lat: -17.3692,
    lng: -66.1495,
    transporte: false,
    precios: { pet: 1.8, carton: 0.6 },
  },
  {
    id: 'sud',
    nombre: 'Vidrio Sud',
    zona: 'Cochabamba',
    etiqueta: 'Cercado',
    departamento: 'Cochabamba',
    lat: -17.4294,
    lng: -66.1632,
    transporte: true,
    precios: { vidrio: 0.45, pet: 1.5 },
  },
  {
    id: 'cala',
    nombre: 'Cala Cala Seco',
    zona: 'Cochabamba',
    etiqueta: 'Cercado',
    departamento: 'Cochabamba',
    lat: -17.3748,
    lng: -66.1864,
    transporte: false,
    precios: { papel: 0.55, carton: 0.8 },
  },
  {
    id: 'quillacollo',
    nombre: 'Cartón Quillacollo',
    zona: 'Quillacollo',
    etiqueta: 'Quillacollo',
    departamento: 'Cochabamba',
    lat: -17.3972,
    lng: -66.2794,
    transporte: true,
    precios: { carton: 0.75, papel: 0.45, pet: 1.7 },
  },
  {
    id: 'sacaba',
    nombre: 'PET Sacaba',
    zona: 'Sacaba',
    etiqueta: 'Sacaba',
    departamento: 'Cochabamba',
    lat: -17.3988,
    lng: -66.0402,
    transporte: true,
    precios: { pet: 2.1, carton: 0.5 },
  },
  {
    id: 'sacaba-este',
    nombre: 'Sacaba Este',
    zona: 'Sacaba',
    etiqueta: 'Sacaba',
    departamento: 'Cochabamba',
    lat: -17.4165,
    lng: -66.071,
    transporte: false,
    precios: { vidrio: 0.4, carton: 0.55 },
  },
  {
    id: 'colca',
    nombre: 'Colcapirhua Seco',
    zona: 'Colcapirhua',
    etiqueta: 'Colcapirhua',
    departamento: 'Cochabamba',
    lat: -17.3862,
    lng: -66.2278,
    transporte: false,
    precios: { pet: 1.6, vidrio: 0.35, metal: 1.1 },
  },
  {
    id: 'tiqui',
    nombre: 'Tiquipaya Metal',
    zona: 'Tiquipaya',
    etiqueta: 'Tiquipaya',
    departamento: 'Cochabamba',
    lat: -17.3376,
    lng: -66.2162,
    transporte: true,
    precios: { metal: 1.4, pet: 1.9 },
  },
  {
    id: 'vinto',
    nombre: 'Vinto Recoge',
    zona: 'Vinto',
    etiqueta: 'Vinto',
    departamento: 'Cochabamba',
    lat: -17.3974,
    lng: -66.3156,
    transporte: true,
    precios: { carton: 0.65, pet: 1.75, papel: 0.4 },
  },
]

export function bs(n) {
  return Number(n).toFixed(2).replace('.', ',')
}

export function compraAlguno(recolector, activos) {
  return Object.keys(recolector.precios).some((id) => activos.has(id))
}

export function mejorPrecio(recolector, activos) {
  const ids = Object.keys(recolector.precios).filter((id) => activos.has(id))
  if (!ids.length) return null
  const id = ids.sort((a, b) => recolector.precios[b] - recolector.precios[a])[0]
  return { id, etiqueta: ETIQUETA[id], precio: recolector.precios[id] }
}

export function nombreMaterial(id) {
  if (id === 'organico') return 'Orgánico'
  if (id === 'especial') return 'Pilas y electrónicos'
  return MATERIALES.find((m) => m.id === id)?.nombre ?? id
}
