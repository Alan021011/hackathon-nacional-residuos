const TRAZOS = {
  panel: 'M3 11 12 3l9 8v10h-6v-6H9v6H3z',
  mapa: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  camion: 'M2 6h12v11H2zM14 10h4l4 4v3h-8M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  ruta: 'M6 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 18.5H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5',
  recoleccion: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  bote: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  reclamo: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16.5v.5',
  personal: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 5a3.5 3.5 0 0 1 0 6M19 15c2 1 3 3 3 6',
  estadistica: 'M4 21V10h3v11M10.5 21V4h3v17M17 21v-8h3v8',
  alerta: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
  reporte: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8',
  sensor: 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
  ajuste: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1',
  ahorro: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM9 10l2 2 4-4',
  diesel: 'M4 21V4h10v17M3 21h13M4 11h10M14 8h3l2 3v6a1.5 1.5 0 0 0 3 0V8l-3-3',
  listo: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM7.5 12.5l3 3 6-6.5',
  motor: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V6a3 3 0 0 0-3-2zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1',
  hoja: 'M5 21c0-9 5-15 15-17 0 10-6 15-12 14M5 21c2-5 5-8 9-10',
  volver: 'M10 6l-6 6 6 6M4 12h16',
  camara: 'M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  lupa: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5',
  libro: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7',
  candado: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11',
  tienda: 'M3 9l1.5-5h15L21 9M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 13v8h14v-8M10 21v-5h4v5',
  edificio: 'M4 21V4h10v17M14 9h6v12M7 8h4M7 12h4M7 16h4M3 21h18',
  gota: 'M12 3c-4 5-6 8.5-6 11a6 6 0 0 0 12 0c0-2.5-2-6-6-11zM9.5 15a2.5 2.5 0 0 0 2.5 2.5',
  llama: 'M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-1.5-2-1.5-3C7 10 6 12.5 6 15a6 6 0 0 0 6 6zM12 21a2.5 2.5 0 0 1-2.5-2.5c0-1.5 1.5-2.5 2.5-4 1 1.5 2.5 2.5 2.5 4A2.5 2.5 0 0 1 12 21z',
  gusano: 'M4 15c0-3 2.5-5 5-5s3 2 5 2 3-2 3-4M17 8a2 2 0 1 0 0-.1M4 15c0 2 1.5 3.5 3.5 3.5S11 17 13 17s4 1 4 3',
  jabon: 'M5 11h14v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM8 11V8h8v3M12 8V5M10 5h4M9 15h6',
  fibra: 'M6 21c2-6 2-12 0-18M12 21c2-6 2-12 0-18M18 21c2-6 2-12 0-18M4 9h16M4 15h16',
}

export default function Icono({ nombre, tam = 18 }) {
  return (
    <svg viewBox="0 0 24 24" width={tam} height={tam} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRAZOS[nombre]} />
    </svg>
  )
}
