// Objetos que busca la cámara. `prompts` van en inglés porque OWL-ViT fue entrenado en ese idioma.
export const OBJETOS = [
  { id: 'pet', nombre: 'Botella de plástico', prompts: ['a plastic bottle'] },
  { id: 'vidrio', nombre: 'Vidrio', prompts: ['a glass bottle', 'a glass jar'] },
  { id: 'lata', nombre: 'Lata', prompts: ['a metal can'] },
  { id: 'carton', nombre: 'Cartón', prompts: ['a cardboard box', 'a milk carton'] },
  { id: 'papel', nombre: 'Papel', prompts: ['a sheet of paper', 'a newspaper'] },
  { id: 'organico', nombre: 'Comida orgánica', prompts: ['a fruit', 'a fruit peel', 'a banana peel', 'a vegetable', 'food scraps', 'leftover food', 'an eggshell'] },
  { id: 'bandeja', nombre: 'Envase plástico de comida', prompts: ['a clear plastic food container'] },
  { id: 'vaso', nombre: 'Vaso o pote plástico', prompts: ['a yogurt cup', 'a plastic cup'] },
  { id: 'bolsa', nombre: 'Bolsa plástica', prompts: ['a plastic bag'] },
  { id: 'tecnopor', nombre: 'Plastoformo', prompts: ['a piece of styrofoam'] },
  // Solo los usa el modo rápido (sin descripciones para el modo detallado).
  { id: 'botella', nombre: 'Botella (plástico o vidrio)', prompts: [] },
  { id: 'recipiente', nombre: 'Recipiente', prompts: [] },
  { id: 'cubierto', nombre: 'Cubierto', prompts: [] },
  { id: 'tijera', nombre: 'Tijera', prompts: [] },
  { id: 'plastico', nombre: 'Objeto plástico', prompts: [] },
  { id: 'bolso', nombre: 'Bolso o mochila', prompts: [] },
  { id: 'pila', nombre: 'Pila o batería', prompts: ['a battery'], peligroso: true },
  { id: 'foco', nombre: 'Foco', prompts: ['a light bulb'], peligroso: true },
  { id: 'electronico', nombre: 'Aparato electrónico', prompts: ['a mobile phone', 'an electronic circuit board'], peligroso: true },
  { id: 'jeringa', nombre: 'Jeringa', prompts: ['a syringe'], peligroso: true },
  { id: 'medicamento', nombre: 'Medicamento', prompts: ['a blister pack of pills'], peligroso: true },
]

// Reglas de ejemplo: cada centro receptor debe confirmar lo que acepta.
export const LOTES = [
  { id: 'organico', nombre: 'Orgánico de mercado', acepta: ['organico'] },
  { id: 'secos', nombre: 'Reciclables secos', acepta: ['pet', 'botella', 'vidrio', 'lata', 'carton', 'papel'] },
  { id: 'pet', nombre: 'Solo botellas', acepta: ['pet', 'botella'] },
  { id: 'papel', nombre: 'Papel y cartón', acepta: ['papel', 'carton'] },
]

export const objetoPorId = (id) => OBJETOS.find((o) => o.id === id)
export const lotePorId = (id) => LOTES.find((l) => l.id === id)
