// Evaluación de la revisión de contaminación: IA (CLIP) contra la regla sin IA, sobre fotos etiquetadas por el equipo.
// La etiqueta correcta sale del nombre del archivo: "limpio_01.jpg", "contaminado-07.png".

export const ETIQUETAS = ['limpio', 'contaminado']

export function etiquetaDeArchivo(nombre) {
  const inicio = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/^[a-z]+/)?.[0]
  return ETIQUETAS.includes(inicio) ? inicio : null
}

const pct = (a, b) => (b ? a / b : null)

// Métricas de un método ('ia' o 'regla') sobre filas { real, ia, regla }.
// "dudoso" (solo la IA) no cuenta como acierto ni como error: queda para la persona y se informa aparte.
export function metricas(filas, campo) {
  const matriz = { limpio: { limpio: 0, contaminado: 0, dudoso: 0 }, contaminado: { limpio: 0, contaminado: 0, dudoso: 0 } }
  for (const f of filas) matriz[f.real][f[campo]]++
  const total = filas.length
  const dudosos = matriz.limpio.dudoso + matriz.contaminado.dudoso
  const decididos = total - dudosos
  const aciertos = matriz.limpio.limpio + matriz.contaminado.contaminado
  const contaminados = matriz.contaminado.limpio + matriz.contaminado.contaminado + matriz.contaminado.dudoso
  const marcadosContaminado = matriz.limpio.contaminado + matriz.contaminado.contaminado
  return {
    total,
    aciertos,
    dudosos,
    // Sobre todas las fotos (un "dudoso" cuenta como no acertado).
    exactitud: pct(aciertos, total),
    // Solo sobre las fotos en las que se animó a decidir.
    exactitudAlDecidir: pct(aciertos, decididos),
    // De los botes contaminados, cuántos detectó. Es lo que más importa: un bote contaminado arruina el compost.
    detectaContaminado: pct(matriz.contaminado.contaminado, contaminados),
    // De los que marcó como contaminados, cuántos lo estaban de verdad.
    aciertaAlMarcar: pct(matriz.contaminado.contaminado, marcadosContaminado),
    // Botes limpios marcados como contaminados (falsa alarma).
    falsasAlarmas: matriz.limpio.contaminado,
    matriz,
  }
}

export function resumen(filas) {
  return {
    fotos: filas.length,
    limpias: filas.filter((f) => f.real === 'limpio').length,
    contaminadas: filas.filter((f) => f.real === 'contaminado').length,
    ia: metricas(filas, 'ia'),
    regla: metricas(filas, 'regla'),
    msPromedio: filas.length ? Math.round(filas.reduce((s, f) => s + (f.ms ?? 0), 0) / filas.length) : null,
  }
}

const celda = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v))

export function aCsv(filas) {
  const cab = ['archivo', 'real', 'ia', 'confianza_ia', 'regla', 'ms_ia']
  const lineas = filas.map((f) => [f.archivo, f.real, f.ia, f.confianza.toFixed(3), f.regla, f.ms].map(celda).join(','))
  return [cab.join(','), ...lineas].join('\n')
}
