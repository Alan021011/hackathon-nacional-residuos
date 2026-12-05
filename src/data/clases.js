// Clases que reconoce el detector. `prompts` van en inglés porque CLIP fue entrenado en ese idioma.
export const CLASES = [
  {
    id: 'pet',
    nombre: 'Botella PET',
    vendible: true,
    prompts: ['a photo of a plastic PET bottle', 'a photo of empty plastic bottles'],
    pasos: ['Vacía y enjuaga la botella.', 'Aplástala para que ocupe menos.', 'Junta las tapas aparte.'],
  },
  {
    id: 'carton',
    nombre: 'Cartón',
    vendible: true,
    prompts: ['a photo of a cardboard box', 'a photo of flattened brown cardboard'],
    pasos: ['Desarma las cajas.', 'Quita cintas y restos de comida.', 'Guárdalo seco: mojado pierde valor.'],
  },
  {
    id: 'vidrio',
    nombre: 'Vidrio',
    vendible: true,
    prompts: ['a photo of a glass bottle', 'a photo of a glass jar'],
    pasos: ['Enjuaga y quita tapas.', 'No lo mezcles con focos ni espejos.', 'Si está roto, envuélvelo y márcalo.'],
  },
  {
    id: 'papel',
    nombre: 'Papel',
    vendible: true,
    prompts: ['a photo of a stack of paper sheets', 'a photo of old newspapers'],
    pasos: ['Separa el papel limpio del sucio.', 'No incluyas papel higiénico ni servilletas.', 'Amárralo y guárdalo seco.'],
  },
  {
    id: 'metal',
    nombre: 'Metal',
    vendible: true,
    prompts: ['a photo of an aluminum drink can', 'a photo of metal tin cans'],
    pasos: ['Vacía y enjuaga las latas.', 'Aplástalas.', 'Cuidado con los bordes filosos.'],
  },
  {
    id: 'organico',
    nombre: 'Orgánico',
    vendible: false,
    prompts: ['a photo of food scraps and fruit peels', 'a photo of organic kitchen waste'],
    pasos: ['Sepáralo de lo seco desde la cocina.', 'Evita carne y aceite si vas a compostar.', 'Úsalo en compost.'],
  },
  {
    id: 'especial',
    nombre: 'Residuo especial',
    vendible: false,
    prompts: ['a photo of used batteries', 'a photo of broken electronic devices'],
    pasos: ['No lo botes con la basura común.', 'No lo abras ni lo quemes.', 'Guárdalo en un envase cerrado hasta entregarlo en un punto autorizado.'],
  },
  {
    id: 'ninguno',
    nombre: 'No reconocido',
    vendible: false,
    prompts: ['a photo of a person', 'a photo of a room', 'a photo of an animal'],
    pasos: ['Toma otra foto: un solo material, de cerca y con buena luz.'],
  },
]

export const clasePorId = (id) => CLASES.find((c) => c.id === id)
