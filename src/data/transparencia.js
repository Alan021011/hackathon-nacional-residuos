// Contenido de la página "Datos, IA y costos". Lo que dice sale del código: si cambia el código, hay que cambiar esto.

// Qué guarda la app, dónde y por cuánto tiempo. Ningún registro pide nombre, teléfono ni correo.
export const DATOS = [
  { que: 'Depósitos en un contenedor', detalle: 'Contenedor, kg, hora y cómo llegó (NFC simulado, botón o sensor).', donde: 'Servidor de CICLO (base SQLite)', cuanto: 'Hasta reiniciar la demo' },
  { que: 'Recojos del operador', detalle: 'Kg retirados y el resultado de la revisión: qué dijo la IA, qué dijo la regla y qué confirmó la persona. La foto no se sube: se revisa en el celular.', donde: 'Servidor de CICLO', cuanto: 'Hasta reiniciar la demo' },
  { que: 'Entregas al centro', detalle: 'Kg aceptados y kg rechazados.', donde: 'Servidor de CICLO', cuanto: 'Hasta reiniciar la demo' },
  { que: 'Reportes de vecinos', detalle: 'Tipo de problema, ubicación redondeada (unos 10 m) y una nota opcional de hasta 200 caracteres.', donde: 'Servidor de CICLO', cuanto: 'El mapa muestra los últimos 30 días' },
  { que: 'Dirección que buscas o tu ubicación', detalle: 'No se guarda. La dirección escrita se consulta en OpenStreetMap; tu ubicación se redondea (unos 100 m) antes de buscar puntos cercanos.', donde: 'Solo en tu navegador', cuanto: 'Mientras tienes la página abierta' },
  { que: 'Video de la cámara en vivo', detalle: 'Pasa del celular a la laptop. Si va por el servidor, solo el último cuadro queda en memoria unos segundos.', donde: 'Memoria del servidor, nunca en disco', cuanto: 'Segundos' },
  { que: 'Registro de objetos extraños', detalle: 'Recorte de cada objeto que no debía estar en el lote, con hora y confianza.', donde: 'Pestaña del navegador del panel', cuanto: 'Hasta cerrar la pestaña' },
  { que: 'Fotos del detector de materiales', detalle: 'Se analizan en el dispositivo.', donde: 'No salen del dispositivo', cuanto: 'No se guardan' },
  { que: 'Solicitudes a recolectores', detalle: 'Material, kg aproximados y zona.', donde: 'Servidor de CICLO y el celular (para funcionar sin conexión)', cuanto: 'No se borran solas' },
]

// Servicios de terceros que se usan y qué reciben.
export const SERVICIOS = [
  { nombre: 'OpenFreeMap y OpenStreetMap', para: 'Dibujar el mapa', recibe: 'La zona del mapa que estás viendo.' },
  { nombre: 'Nominatim (OpenStreetMap)', para: 'Encontrar una dirección escrita', recibe: 'El texto que escribes. Lo pide el servidor de CICLO, no tu navegador.' },
  { nombre: 'Overpass (OpenStreetMap)', para: 'Contenedores y reciclaje cercanos', recibe: 'Una posición redondeada a unos 100 m.' },
  { nombre: 'Hugging Face', para: 'Descargar los modelos de IA', recibe: 'Solo la descarga, la primera vez. Después los modelos quedan guardados en el navegador.' },
  { nombre: 'Cloudflare (STUN)', para: 'Conectar el celular con la laptop en el panel en vivo', recibe: 'Las direcciones de red de los dos equipos. El video no pasa por Cloudflare.' },
  { nombre: 'OSRM', para: 'Trazar las rutas de ejemplo por calles reales', recibe: 'Nada en uso: las rutas se calcularon una vez y quedaron guardadas.' },
]

// Dónde se usa IA: qué hace, dónde corre, quién decide al final y qué no sabemos todavía.
export const MODULOS_IA = [
  {
    nombre: 'Revisión de contaminación al recoger',
    modelo: 'CLIP (clip-vit-base-patch32), sin ajuste fino',
    donde: 'En el celular del operador',
    decide: 'La persona. La IA sugiere "limpio", "contaminado" o "dudoso" (si está por debajo de 60% de confianza).',
    compara: 'Una regla sin IA: el porcentaje de píxeles con colores de plástico (blanco, azul, rosado).',
    limite: 'Precisión sin medir todavía con fotos etiquetadas. El tablero muestra en vivo cuántas veces coincidieron la IA, la regla y la persona.',
  },
  {
    nombre: 'Cámara de control de lotes',
    modelo: 'OWL-ViT (owlvit-base-patch32), detección sin ajuste fino',
    donde: 'En el navegador, en un hilo aparte',
    decide: 'Reglas fijas por tipo de lote dicen qué entra y qué es peligroso; la persona puede corregir o quitar cada recuadro.',
    compara: 'No tiene una regla sin IA de comparación.',
    limite: 'Precisión sin medir todavía. El modelo pesa unos 150 MB y se descarga la primera vez.',
  },
  {
    nombre: 'Panel en vivo',
    modelo: 'D-FINE nano (rápido) y OWL-ViT a pedido (detallado)',
    donde: 'En la laptop; el celular solo filma',
    decide: 'Avisa "pasa" o "no pasa" por lote con las mismas reglas fijas; la persona mira y decide.',
    compara: 'El análisis detallado sirve para revisar lo que el modelo rápido no conoce.',
    limite: 'El modelo rápido no conoce cartón, bolsas, latas ni pilas. Precisión sin medir todavía.',
  },
  {
    nombre: 'Detector de materiales',
    modelo: 'CLIP (clip-vit-base-patch32), sin ajuste fino',
    donde: 'En el dispositivo',
    decide: 'La persona. Por debajo de 60% no se preselecciona ninguna opción.',
    compara: 'Una regla de color promedio sobre las mismas fotos.',
    limite: 'Hay una pantalla de evaluación con fotos de prueba; los resultados con fotos reales están pendientes.',
  },
]

export const SIN_IA = [
  { que: 'Orden de la ruta', por: 'Vecino más cercano y 2-opt: con pocas paradas da un resultado confiable y explicable.' },
  { que: 'Aviso de contenedor lleno', por: 'Un umbral fijo de peso (80%). No hace falta adivinar.' },
  { que: 'Qué acepta cada lote', por: 'Reglas escritas por el equipo, que se pueden leer y discutir.' },
  { que: 'Horarios y puntos del mapa', por: 'Son datos con fuente. La IA agregaría errores sin aportar nada.' },
]

export const PENDIENTE = [
  'Medir la precisión de los tres modelos con unas 40 fotos reales etiquetadas por el equipo.',
  'Probar con una celda de carga real: hoy el peso se simula con cada toque NFC.',
  'Confirmar los horarios de Santa Cruz con EMACRUZ: el comunicado usado era provisional.',
  'Las rutas y los camiones del mapa son de ejemplo: no hay GPS de los camiones municipales.',
  'Para uso real, los servicios públicos de mapas tienen límites de uso: habría que tener servidores propios o un convenio.',
]

// Costos de referencia. Rangos estimados para planificar: NO son cotizaciones; hay que confirmarlos con proveedores locales.
export const COSTO_CONTENEDOR = {
  demo: [
    { item: 'Etiqueta NFC (NTAG215)', min: 5, max: 10 },
    { item: 'Bote con tapa', min: 80, max: 150 },
    { item: 'Celular reutilizado como pantalla', min: 0, max: 0, nota: 'Uno que el negocio ya tenga' },
  ],
  real: [
    { item: 'Celda de carga y amplificador (HX711)', min: 60, max: 120 },
    { item: 'Placa con wifi (ESP32)', min: 50, max: 90 },
    { item: 'Batería y cargador', min: 40, max: 80 },
    { item: 'Caja resistente al agua y montaje', min: 40, max: 80 },
    { item: 'Bote con tapa', min: 80, max: 150 },
  ],
}

export const COSTO_OPERACION = [
  { item: 'Servidor de CICLO', detalle: 'Un servidor pequeño alcanza para un piloto de una ciudad.', costo: 'Estimado: 35 a 70 Bs al mes' },
  { item: 'IA', detalle: 'Corre en los celulares y la laptop: no se paga por cada uso.', costo: '0 Bs por uso' },
  { item: 'Mapas', detalle: 'OpenStreetMap es gratis con límites de uso; a escala, servidor propio.', costo: '0 Bs en el piloto' },
  { item: 'Recojo', detalle: 'Lo hace la empresa de aseo o un operador. CICLO busca que haga menos viajes en vacío.', costo: 'Por definir' },
]

// Quién podría pagar. Está por decidir: son opciones, no acuerdos.
export const QUIEN_PAGA = [
  { quien: 'Municipio o empresa de aseo', por: 'Lleva menos orgánicos al relleno y hace menos viajes en vacío.' },
  { quien: 'Mercados y restaurantes', por: 'Un servicio de recojo de orgánicos sin tener que llamar a nadie.' },
  { quien: 'Centro de compostaje', por: 'Recibe orgánicos limpios y pesados, listos para compostar.' },
]
