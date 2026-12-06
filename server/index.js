import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { abrirBase } from './db.js'
import { crearApp } from './app.js'
import { CONTENEDORES_DEMO } from './contenedores.js'

const raiz = fileURLToPath(new URL('..', import.meta.url))
const PUERTO = Number(process.env.PORT) || 3001
const db = abrirBase(process.env.DB_PATH || `${raiz}data/cachivache.db`)
db.sembrarContenedores(CONTENEDORES_DEMO)

// Direcciones de la red local: los celulares de la demo (y las etiquetas NFC) entran por aquí.
const direcciones = Object.values(networkInterfaces())
  .flat()
  .filter((red) => red?.family === 'IPv4' && !red.internal)
  .map((red) => `http://${red.address}:${PUERTO}`)
const { app, eventos } = crearApp(db, { estaticos: `${raiz}dist`, direcciones })

const servidor = app.listen(PUERTO, '0.0.0.0', () => {
  console.log(`API de Cachivache en http://localhost:${PUERTO}`)
  for (const d of direcciones) console.log(`  En la red local: ${d}`)
})

function apagar() {
  eventos.cerrarTodos()
  servidor.close(() => {
    db.cerrar()
    process.exit(0)
  })
}
process.on('SIGINT', apagar)
process.on('SIGTERM', apagar)
