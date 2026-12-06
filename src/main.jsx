import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './styles.css'
import App from './App.jsx'
import VistaContenedor, { esPaginaDeContenedor } from './views/VistaContenedor.jsx'

window.addEventListener(
  'wheel',
  (event) => {
    const mapa = document.querySelector('.leaflet-container')
    if (!mapa || event.ctrlKey || !mapa.contains(event.target)) return
    const destino = window.scrollY + event.deltaY
    event.preventDefault()
    requestAnimationFrame(() => {
      document.scrollingElement.scrollTop = destino
    })
  },
  { passive: false, capture: true },
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {esPaginaDeContenedor ? <VistaContenedor /> : <App />}
  </StrictMode>,
)
