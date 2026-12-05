import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { abrirBase } from './db.js'
import { crearApp } from './app.js'

const raiz = fileURLToPath(new URL('..', import.meta.url))
const PUERTO = Number(process.env.PORT) || 3001
const db = abrirBase(process.env.DB_PATH || `${raiz}data/cachivache.db`)
const { app, eventos } = crearApp(db, { estaticos: `${raiz}dist` })

const servidor = app.listen(PUERTO, '0.0.0.0', () => {
  console.log(`API de Cachivache en http://localhost:${PUERTO}`)
  // Direcciones de la red local: los celulares de la demo entran por aquí.
  for (const lista of Object.values(networkInterfaces())) {
    for (const red of lista ?? []) {
      if (red.family === 'IPv4' && !red.internal) console.log(`  En la red local: http://${red.address}:${PUERTO}`)
    }
  }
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
