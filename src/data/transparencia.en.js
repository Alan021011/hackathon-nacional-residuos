// English version of transparencia.js. Keep both files in step: same items, same order.
// Cost figures and the "who pays" options are imported from the Spanish file, so numbers never drift.
import { COSTO_CONTENEDOR as ES_COSTO } from './transparencia.js'

export const DATOS = [
  { que: 'Deposits into a container', detalle: 'Container, kg, time and how it arrived (simulated NFC, button or sensor).', donde: 'CICLO server (SQLite database)', cuanto: 'Until the demo is reset' },
  { que: 'Operator pickups', detalle: 'Kg removed and the photo check result: what the AI said, what the rule said and what the person confirmed. The photo is not uploaded: it is checked on the phone.', donde: 'CICLO server', cuanto: 'Until the demo is reset' },
  { que: 'Deliveries to the centre', detalle: 'Accepted kg and rejected kg.', donde: 'CICLO server', cuanto: 'Until the demo is reset' },
  { que: 'Neighbour reports', detalle: 'Type of problem, location rounded to about 10 m and an optional note of up to 200 characters.', donde: 'CICLO server', cuanto: 'The map shows the last 30 days' },
  { que: 'The address you search or your location', detalle: 'Not stored. A typed address is looked up in OpenStreetMap; your location is rounded to about 100 m before nearby places are searched.', donde: 'Only in your browser', cuanto: 'While the page is open' },
  { que: 'Live camera video', detalle: 'Goes from the phone to the laptop. If it goes through the server, only the latest frame is kept in memory for a few seconds.', donde: 'Server memory, never on disk', cuanto: 'Seconds' },
  { que: 'Log of foreign objects', detalle: 'A crop of each object that should not be in the lot, with time and confidence.', donde: 'The panel’s browser tab', cuanto: 'Until the tab is closed' },
  { que: 'Material detector photos', detalle: 'Analysed on the device.', donde: 'They never leave the device', cuanto: 'Not stored' },
  { que: 'Requests to waste pickers', detalle: 'Material, approximate kg and zone.', donde: 'CICLO server and the phone (to work offline)', cuanto: 'Not deleted automatically' },
]

export const SERVICIOS = [
  { nombre: 'OpenFreeMap and OpenStreetMap', para: 'Drawing the map', recibe: 'The map area you are looking at.' },
  { nombre: 'Nominatim (OpenStreetMap)', para: 'Finding a typed address', recibe: 'The text you type. The CICLO server sends it, not your browser.' },
  { nombre: 'Overpass (OpenStreetMap)', para: 'Nearby containers and recycling', recibe: 'A position rounded to about 100 m.' },
  { nombre: 'Hugging Face', para: 'Downloading the AI models', recibe: 'Only the download, the first time. Then the models stay cached in the browser.' },
  { nombre: 'Cloudflare (STUN)', para: 'Connecting the phone and the laptop in the live panel', recibe: 'The network addresses of both devices. The video does not go through Cloudflare.' },
  { nombre: 'OSRM', para: 'Drawing the example routes along real streets', recibe: 'Nothing while in use: the routes were computed once and saved.' },
]

export const MODULOS_IA = [
  {
    nombre: 'Contamination check at pickup',
    modelo: 'CLIP (clip-vit-base-patch32), not fine-tuned',
    donde: 'On the operator’s phone',
    decide: 'The person. The AI suggests "clean", "contaminated" or "unsure" (below 60% confidence).',
    compara: 'A no-AI rule: the share of pixels with plastic colours (white, blue, pink).',
    limite: 'Accuracy not yet measured with labelled photos. The dashboard shows live how often the AI, the rule and the person agreed.',
  },
  {
    nombre: 'Lot control camera',
    modelo: 'OWL-ViT (owlvit-base-patch32), detection, not fine-tuned',
    donde: 'In the browser, in a separate thread',
    decide: 'Fixed rules per lot type say what is accepted and what is hazardous; the person can correct or remove every box.',
    compara: 'There is no no-AI rule to compare with.',
    limite: 'Accuracy not yet measured. The model is about 150 MB and is downloaded the first time.',
  },
  {
    nombre: 'Live panel',
    modelo: 'D-FINE nano (fast) and OWL-ViT on demand (detailed)',
    donde: 'On the laptop; the phone only films',
    decide: 'It warns "passes" or "does not pass" per lot with the same fixed rules; the person looks and decides.',
    compara: 'The detailed pass checks what the fast model does not know.',
    limite: 'The fast model does not know cardboard, bags, cans or batteries. Accuracy not yet measured.',
  },
  {
    nombre: 'Material detector',
    modelo: 'CLIP (clip-vit-base-patch32), not fine-tuned',
    donde: 'On the device',
    decide: 'The person. Below 60% no option is preselected.',
    compara: 'An average-colour rule on the same photos.',
    limite: 'There is an evaluation screen with test photos; results with real photos are pending.',
  },
]

export const SIN_IA = [
  { que: 'Route order', por: 'Nearest neighbour and 2-opt: with few stops it gives a reliable result that can be explained.' },
  { que: 'Full-container alert', por: 'A fixed weight threshold (80%). No guessing needed.' },
  { que: 'What each lot accepts', por: 'Rules written by the team, which can be read and discussed.' },
  { que: 'Schedules and map points', por: 'They are sourced data. AI would add errors without adding anything.' },
]

export const PENDIENTE = [
  'Measure the accuracy of the three models with about 40 real photos labelled by the team.',
  'Test with a real load cell: today the weight is simulated with each NFC tap.',
  'Confirm the Santa Cruz schedules with EMACRUZ: the notice used was provisional.',
  'The routes and trucks on the map are examples: there is no GPS for the municipal trucks.',
  'For real use, the public map services have usage limits: we would need our own servers or an agreement.',
]

const NOMBRES_PIEZA = {
  'Etiqueta NFC (NTAG215)': 'NFC tag (NTAG215)',
  'Bote con tapa': 'Bin with lid',
  'Celular reutilizado como pantalla': 'Reused phone as display',
  'Celda de carga y amplificador (HX711)': 'Load cell and amplifier (HX711)',
  'Placa con wifi (ESP32)': 'Wi-Fi board (ESP32)',
  'Batería y cargador': 'Battery and charger',
  'Caja resistente al agua y montaje': 'Waterproof box and mounting',
}
const NOTAS = { 'Uno que el negocio ya tenga': 'One the business already has' }
const traducir = (lista) => lista.map((x) => ({ ...x, item: NOMBRES_PIEZA[x.item] ?? x.item, nota: x.nota && (NOTAS[x.nota] ?? x.nota) }))
export const COSTO_CONTENEDOR = { demo: traducir(ES_COSTO.demo), real: traducir(ES_COSTO.real) }

export const COSTO_OPERACION = [
  { item: 'CICLO server', detalle: 'A small server is enough for a one-city pilot.', costo: 'Estimate: Bs 35 to 70 per month' },
  { item: 'AI', detalle: 'Runs on the phones and the laptop: there is no per-use fee.', costo: 'Bs 0 per use' },
  { item: 'Maps', detalle: 'OpenStreetMap is free within usage limits; at scale, our own server.', costo: 'Bs 0 in the pilot' },
  { item: 'Pickup', detalle: 'Done by the waste company or an operator. CICLO aims for fewer empty trips.', costo: 'To be defined' },
]

export const QUIEN_PAGA = [
  { quien: 'Municipality or waste company', por: 'Takes less organic waste to the landfill and makes fewer empty trips.' },
  { quien: 'Markets and restaurants', por: 'An organic waste pickup service without having to call anyone.' },
  { quien: 'Composting centre', por: 'Receives clean, weighed organic waste, ready to compost.' },
]
