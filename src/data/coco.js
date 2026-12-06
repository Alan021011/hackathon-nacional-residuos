// El modelo rápido (D-FINE, entrenado con COCO) solo conoce estas clases útiles para el lote.
// Lo que no está aquí (personas, muebles, etc.) se ignora. No conoce cartón, bolsas, latas ni pilas.
export const DE_COCO = {
  bottle: 'botella',
  'wine glass': 'vidrio',
  cup: 'vaso',
  bowl: 'recipiente',
  fork: 'cubierto',
  knife: 'cubierto',
  spoon: 'cubierto',
  scissors: 'tijera',
  book: 'papel',
  toothbrush: 'plastico',
  backpack: 'bolso',
  handbag: 'bolso',
  suitcase: 'bolso',
  'cell phone': 'electronico',
  laptop: 'electronico',
  mouse: 'electronico',
  remote: 'electronico',
  keyboard: 'electronico',
  tvmonitor: 'electronico',
  banana: 'organico',
  apple: 'organico',
  orange: 'organico',
  broccoli: 'organico',
  carrot: 'organico',
  sandwich: 'organico',
  'hot dog': 'organico',
  pizza: 'organico',
  donut: 'organico',
  cake: 'organico',
}

export const MINIMO_RAPIDO = 0.4
export const SEGURO_RAPIDO = 0.55
