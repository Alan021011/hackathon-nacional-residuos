// Qué hace el BioCentro CICLO con los residuos orgánicos que recibe. Es una propuesta para la demo:
// el reparto (parte) es de ejemplo hasta tener un centro real con sus propias cifras.
export const CENTRO_NOMBRE = 'BioCentro CICLO'

export const DESTINOS = [
  {
    id: 'compost', icono: 'hoja', parte: 0.45,
    nombre: 'Compost y humus de lombriz',
    como: 'Frutas, verduras, café y hojas se convierten en abono, con o sin lombrices.',
    producto: 'Abono para huertos, parques y viveros',
  },
  {
    id: 'biogas', icono: 'llama', parte: 0.2,
    nombre: 'Biogás y energía',
    como: 'Un biodigestor descompone los restos húmedos sin aire y produce gas.',
    producto: 'Gas para cocinar y electricidad para el centro',
  },
  {
    id: 'biol', icono: 'gota', parte: 0.1,
    nombre: 'Biol, fertilizante líquido',
    como: 'El líquido que sale del biodigestor y del compost se filtra y se diluye.',
    producto: 'Riego con nutrientes para cultivos',
  },
  {
    id: 'larvas', icono: 'gusano', parte: 0.15,
    nombre: 'Alimento animal seguro',
    como: 'Larvas de mosca soldado negra comen los restos aptos; nunca carne en mal estado ni alimentos tóxicos.',
    producto: 'Harina de larva para gallinas y peces',
  },
  {
    id: 'jabon', icono: 'jabon', parte: 0.03,
    nombre: 'Jabones y velas',
    como: 'El aceite de cocina usado de los restaurantes se separa y se procesa de forma segura.',
    producto: 'Jabón de limpieza y velas',
  },
  {
    id: 'fibras', icono: 'fibra', parte: 0.07,
    nombre: 'Fibras y bioconstrucción',
    como: 'Paja, cáscaras duras y fibras vegetales se secan y se prensan.',
    producto: 'Papel artesanal, paneles y adobe mejorado',
  },
]
