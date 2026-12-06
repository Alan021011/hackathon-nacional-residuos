// Genera src/data/lugaresSantaCruz.json con contenedores y puntos de reciclaje de OpenStreetMap
// a 12 km de la plaza 24 de Septiembre (Santa Cruz de la Sierra).
// Uso: node scripts/generar-lugares-scz.mjs            (consulta en línea)
//      node scripts/generar-lugares-scz.mjs datos.json (usa una respuesta ya descargada)
import { readFileSync, writeFileSync } from 'node:fs'
import { lugarDeOsm, lugaresCerca } from '../server/mapas.js'

const archivo = process.argv[2]
const lugares = archivo
  ? JSON.parse(readFileSync(archivo, 'utf8')).elements.map(lugarDeOsm).filter(Boolean)
  : await lugaresCerca(-17.7833, -63.1821, 12000)
const salida = { fuente: 'OpenStreetMap (ODbL)', descargado: new Date().toISOString().slice(0, 10), lugares }
writeFileSync(new URL('../src/data/lugaresSantaCruz.json', import.meta.url), `${JSON.stringify(salida, null, 1)}\n`)
console.log(`${lugares.length} lugares guardados`)
