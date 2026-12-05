// Capa de MapLibre que dibuja los camiones como modelos 3D con three.js, dentro del mismo WebGL del mapa.
// El camión avanza por la calle, gira en las curvas (con las ruedas delanteras), se inclina en las subidas
// y se ladea un poco al doblar. Modelo: "garbage-truck" del Car Kit de Kenney (CC0).
import {
  AmbientLight,
  CircleGeometry,
  DirectionalLight,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MercatorCoordinate } from 'maplibre-gl'
import { avanceDeMetros, diferencia, interpolarAvance, limitar, metros, metrosPorPixel, puntoYRumbo, suavizar } from './movimiento.js'
import { posicion } from '../lib/recorrido.js'

const MODELO = '/modelos/camion-basura/garbage-truck.glb'
const LARGO_MODELO = 3.45 // unidades del modelo de punta a punta
const LARGO_EN_PANTALLA = 46 // px: el camión se ve del mismo tamaño a cualquier zoom, como un ícono
const RADIO_RUEDA = 0.3 // unidades del modelo
const EXAGERAR_PENDIENTE = 2.5 // las calles de Cochabamba son suaves: se exagera para que la subida se note
const MAX_INCLINACION = (22 * Math.PI) / 180
const RUEDAS_DELANTERAS = ['wheel-front-left', 'wheel-front-right']
const RUEDAS = [...RUEDAS_DELANTERAS, 'wheel-back-left', 'wheel-back-right']

export function crearCapaCamiones({ alCargar, alFallar } = {}) {
  let mapa
  let renderer
  let plantilla = null
  let origen // punto de referencia: todo se dibuja en metros relativos a él (evita temblores por precisión)
  const escena = new Scene()
  const camara = new PerspectiveCamera()
  const camiones = new Map()
  let ultimo = performance.now()

  escena.add(new AmbientLight(0xffffff, 1.6))
  const sol = new DirectionalLight(0xffffff, 2.2)
  sol.position.set(-40, 90, 60)
  escena.add(sol)

  function nuevoCamion(color) {
    const raiz = new Group() // posición en el mapa y rumbo
    const cuerpo = new Group() // inclinación por pendiente y ladeo en curvas
    const modelo = plantilla.clone(true)
    modelo.position.y = 0
    const ruedas = Object.fromEntries(RUEDAS.map((n) => [n, modelo.getObjectByName(n)]))
    // Los ejes de rueda giran alrededor de X; se guarda el giro base para combinarlo con la dirección.
    for (const r of Object.values(ruedas)) if (r) r.rotation.order = 'YXZ'

    const sombra = new Mesh(new CircleGeometry(1, 32), new MeshBasicMaterial({ color: 0x0a1e14, transparent: true, opacity: 0.25, depthWrite: false }))
    sombra.rotation.x = -Math.PI / 2
    sombra.scale.set(1.0, 2.0, 1)
    sombra.position.y = 0.02
    const aro = new Mesh(new RingGeometry(1.75, 2.05, 48), new MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }))
    aro.rotation.x = -Math.PI / 2
    aro.position.y = 0.03

    cuerpo.add(modelo)
    raiz.add(sombra, aro, cuerpo)
    raiz.traverse((o) => { o.frustumCulled = false })
    escena.add(raiz)
    return { raiz, cuerpo, ruedas, aro, rumbo: null, giro: 0, inclinacion: 0, ladeo: 0, rodado: 0, anterior: null }
  }

  // Altura del terreno en metros (0 si el relieve todavía no cargó).
  const altura = (lngLat) => mapa.queryTerrainElevation(lngLat) ?? 0

  function animar(c, ahora, dt, escala) {
    const avance = interpolarAvance(c.tramo, ahora)
    const { lngLat, rumbo } = puntoYRumbo(c.ruta, avance)

    // Giro: el rumbo se acerca suave al de la calle; la velocidad de giro mueve las ruedas y ladea el cuerpo.
    if (c.rumbo === null) c.rumbo = rumbo
    const antes = c.rumbo
    c.rumbo += diferencia(c.rumbo, rumbo) * (1 - Math.exp(-7 * dt))
    const velocidadGiro = dt > 0 ? diferencia(antes, c.rumbo) / dt : 0
    c.giro = suavizar(c.giro, limitar(velocidadGiro * 0.35, -0.55, 0.55), 10, dt)
    c.ladeo = suavizar(c.ladeo, limitar(-velocidadGiro * 0.06, -0.09, 0.09), 6, dt)

    // Pendiente: diferencia de altura entre 30 m adelante y 30 m atrás, sobre la calle.
    const paso = avanceDeMetros(c.ruta, 30)
    const adelante = posicion(c.ruta, Math.min(1, avance + paso)).lngLat
    const atras = posicion(c.ruta, Math.max(0, avance - paso)).lngLat
    const tramo = metros(atras, adelante)
    const pendiente = tramo > 1 ? (altura(adelante) - altura(atras)) / tramo : 0
    c.inclinacion = suavizar(c.inclinacion, limitar(Math.atan(pendiente * EXAGERAR_PENDIENTE), -MAX_INCLINACION, MAX_INCLINACION), 4, dt)

    // Posición en metros respecto al origen: x = este, y = arriba, z = sur.
    const p = MercatorCoordinate.fromLngLat(lngLat, altura(lngLat))
    const metro = origen.meterInMercatorCoordinateUnits()
    c.raiz.position.set((p.x - origen.x) / metro, (p.z - origen.z) / metro, (p.y - origen.y) / metro)
    // Un rumbo de brújula θ se logra girando el modelo (que mira a +z) en π - θ alrededor del eje vertical.
    c.raiz.rotation.y = Math.PI - c.rumbo
    c.raiz.scale.setScalar(escala)

    // Recorrido real para girar las ruedas; un leve traqueteo cuando avanza.
    const movido = c.anterior ? metros(c.anterior, lngLat) : 0
    c.anterior = lngLat
    c.rodado += movido / (RADIO_RUEDA * escala)
    const andando = c.activa && movido > 0.01
    c.cuerpo.rotation.set(-c.inclinacion, 0, c.ladeo, 'YXZ')
    c.cuerpo.position.y = andando ? Math.abs(Math.sin(ahora / 70)) * 0.035 : 0
    for (const [nombre, rueda] of Object.entries(c.ruedas)) {
      if (!rueda) continue
      rueda.rotation.x = c.rodado
      rueda.rotation.y = RUEDAS_DELANTERAS.includes(nombre) ? -c.giro : 0 // giro a la derecha = ruedas a la derecha
    }
    return andando
  }

  return {
    id: 'camiones-3d',
    type: 'custom',
    renderingMode: '3d',

    onAdd(m, gl) {
      mapa = m
      origen = MercatorCoordinate.fromLngLat(m.getCenter(), 0)
      renderer = new WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true })
      renderer.autoClear = false
      new GLTFLoader().load(
        MODELO,
        (gltf) => {
          plantilla = gltf.scene
          alCargar?.()
          m.triggerRepaint()
        },
        undefined,
        (error) => {
          console.warn('No se pudo cargar el camión 3D', error)
          alFallar?.(error)
        },
      )
    },

    onRemove() {
      for (const c of camiones.values()) escena.remove(c.raiz)
      camiones.clear()
      renderer?.dispose()
    },

    // Llega cada ~250 ms desde la simulación: [{ id, ruta, avance, activa, color }].
    actualizar(lista) {
      if (!plantilla) return
      const ahora = performance.now()
      const vivos = new Set()
      for (const t of lista) {
        vivos.add(t.id)
        let c = camiones.get(t.id)
        if (!c) {
          c = nuevoCamion(t.color)
          c.tramo = { desde: t.avance, hasta: t.avance, inicio: ahora, duracion: 250 }
          camiones.set(t.id, c)
        } else {
          const actual = interpolarAvance(c.tramo, ahora)
          const duracion = limitar(ahora - (c.recibido ?? ahora - 250), 100, 1000)
          c.tramo = { desde: actual, hasta: t.avance, inicio: ahora, duracion }
        }
        c.recibido = ahora
        c.ruta = t.ruta
        c.activa = t.activa
        c.aro.material.color.set(t.color)
      }
      for (const [id, c] of camiones) {
        if (vivos.has(id)) continue
        escena.remove(c.raiz)
        camiones.delete(id)
      }
      mapa?.triggerRepaint()
    },

    render(gl, args) {
      if (!plantilla || !camiones.size) return
      const ahora = performance.now()
      const dt = Math.min((ahora - ultimo) / 1000, 0.1)
      ultimo = ahora
      const centro = mapa.getCenter()
      const escala = (LARGO_EN_PANTALLA * metrosPorPixel(centro.lat, mapa.getZoom())) / LARGO_MODELO

      let alguno = false
      for (const c of camiones.values()) alguno = animar(c, ahora, dt, escala) || alguno

      // Matriz del mapa × traslado al origen × metros (con y hacia arriba como en three.js).
      const metro = origen.meterInMercatorCoordinateUnits()
      const local = new Matrix4()
        .makeTranslation(origen.x, origen.y, origen.z)
        .scale({ x: metro, y: -metro, z: metro })
        .multiply(new Matrix4().makeRotationX(Math.PI / 2))
      camara.projectionMatrix = new Matrix4().fromArray(args.defaultProjectionData.mainMatrix).multiply(local)

      renderer.resetState()
      renderer.render(escena, camara)
      // Mientras haya camiones andando (o el giro se esté acomodando) se sigue dibujando cada cuadro.
      if (alguno || [...camiones.values()].some((c) => Math.abs(c.giro) > 0.001)) mapa.triggerRepaint()
    },
  }
}
