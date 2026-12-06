// El modelo publicado hace un paso en doble precisión que el motor web (ONNX Runtime Web) no
// implementa. Se pasa a precisión simple editando esos bytes, sin cambiar el tamaño del archivo.
// Es idempotente: sobre un archivo ya corregido no cambia nada.
const texto = (s) => Array.from(s, (c) => c.charCodeAt(0))

const DOBLE = 11
const SIMPLE = 1
// -1000000 como número de precisión doble y simple.
const MENOS_MILLON_DOBLE = [0x00, 0x00, 0x00, 0x00, 0x80, 0x84, 0x2e, 0xc1]
const MENOS_MILLON_SIMPLE = [0x00, 0x24, 0x74, 0xc9]

const CAMBIOS = [
  // Conversión a doble -> conversión a simple.
  {
    ancla: texto('/class_head/Cast"\x04Cast*\x09\x0a\x02to\x18'),
    viejo: [DOBLE],
    nuevo: [SIMPLE],
  },
  // Constante doble -> simple. Los 4 bytes que sobran se llenan con un comentario (doc_string).
  {
    ancla: texto('/class_head/Constant_11"\x08Constant*\x18\x0a\x05value*\x0c'),
    viejo: [0x10, DOBLE, 0x4a, 8, ...MENOS_MILLON_DOBLE],
    nuevo: [0x10, SIMPLE, 0x4a, 4, ...MENOS_MILLON_SIMPLE, 0x62, 2, 0x78, 0x78],
  },
  // Tipos declarados de las salidas afectadas. `null` es un byte cualquiera.
  ...['Cast_output_0', 'Constant_11_output_0', 'Where_output_0'].map((nombre) => ({
    ancla: texto(`/class_head/${nombre}`),
    viejo: [0x12, null, 0x0a, null, 0x08, DOBLE],
    nuevo: [0x12, null, 0x0a, null, 0x08, SIMPLE],
  })),
]

const coincide = (bytes, desde, patron) => patron.every((b, i) => b === null || bytes[desde + i] === b)

// Corrige `bytes` (Uint8Array) en el mismo arreglo y devuelve cuántos cambios hizo.
export function corregirOwlvit(bytes) {
  let hechos = 0
  for (const { ancla, viejo, nuevo } of CAMBIOS) {
    for (let i = bytes.indexOf(ancla[0]); i >= 0; i = bytes.indexOf(ancla[0], i + 1)) {
      const desde = i + ancla.length
      if (!coincide(bytes, i, ancla) || !coincide(bytes, desde, viejo)) continue
      nuevo.forEach((b, k) => { if (b !== null) bytes[desde + k] = b })
      hechos++
    }
  }
  return hechos
}
