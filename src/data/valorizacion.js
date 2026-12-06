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

// Lugares a donde el BioCentro lleva lo que recibe o lo que produce. Solo K'ara K'ara es real (relleno municipal de
// Cochabamba, para lo que se rechaza); los demás son empresas de ejemplo para mostrar cómo funcionaría la red.
export const LUGARES_DESTINO = [
  {
    id: 'bioenergia', real: false, destino: 'biogas', color: '#c2410c',
    nombre: 'BioEnergía Valle', tipo: 'Planta de biogás',
    lat: -17.442, lng: -66.125, frecuencia: 'Todos los días',
    llevamos: 'Restos húmedos de mercados y restaurantes, sin plástico.',
    hace: 'Mete los restos en biodigestores cerrados. Las bacterias los descomponen sin aire y sale biogás; lo que queda líquido es biol.',
    produce: 'Biogás para cocinas y un generador eléctrico; biol para agricultores del valle.',
  },
  {
    id: 'humus', real: false, destino: 'compost', color: '#15803d',
    nombre: 'Humus Tunari', tipo: 'Lombricultura y compostaje',
    lat: -17.356, lng: -66.165, frecuencia: '3 veces por semana',
    llevamos: 'Cáscaras de fruta y verdura, café, hojas y cartón sin tinta.',
    hace: 'Arma pilas de compost que voltea cada semana y camas con lombriz roja californiana que convierten los restos en humus.',
    produce: 'Compost y humus de lombriz en bolsas de 5 y 25 kg.',
  },
  {
    id: 'vivero', real: false, destino: 'compost', color: '#4d7c0f',
    nombre: 'Vivero comunitario de ejemplo', tipo: 'Vivero y huertos urbanos',
    lat: -17.406, lng: -66.172, frecuencia: '1 vez por semana',
    llevamos: 'Compost ya maduro del BioCentro.',
    hace: 'Produce plantines de árboles y hortalizas y los reparte a huertos de barrio y parques.',
    produce: 'Plantines y suelo mejorado para áreas verdes.',
  },
  {
    id: 'larvas', real: false, destino: 'larvas', color: '#a16207',
    nombre: 'Proteína Viva', tipo: 'Larvario de mosca soldado negra',
    lat: -17.43, lng: -66.1, frecuencia: '2 veces por semana',
    llevamos: 'Restos de fruta, verdura y pan aptos; nunca carne en mal estado.',
    hace: 'Las larvas comen los restos en pocos días. Luego se secan y se muelen; el residuo de las larvas también sirve como abono.',
    produce: 'Harina de larva para gallinas y peces, y abono de larva.',
  },
  {
    id: 'aceite', real: false, destino: 'jabon', color: '#7c3aed',
    nombre: 'Aceite Limpio', tipo: 'Jabonera artesanal',
    lat: -17.399, lng: -66.195, frecuencia: 'Cada 15 días',
    llevamos: 'Aceite de cocina usado que los restaurantes juntan en bidones.',
    hace: 'Filtra el aceite y lo mezcla con soda en un proceso controlado, con equipo de protección.',
    produce: 'Jabón de limpieza y velas.',
  },
  {
    id: 'fibra', real: false, destino: 'fibras', color: '#0e7490',
    nombre: 'Fibra Andina', tipo: 'Taller de fibras y bioconstrucción',
    lat: -17.37, lng: -66.12, frecuencia: '1 vez por semana',
    llevamos: 'Paja, cáscaras duras, marlos de choclo y fibras vegetales secas.',
    hace: 'Seca, pica y prensa las fibras; las mezcla con barro o pulpa de papel.',
    produce: 'Papel artesanal, paneles aislantes y adobe mejorado.',
  },
  {
    id: 'kara-kara', real: true, destino: 'rechazo', color: '#57534e',
    nombre: 'Relleno sanitario K’ara K’ara', tipo: 'Relleno municipal (EMSA)',
    lat: -17.47339, lng: -66.12638, frecuencia: 'Solo cuando hay rechazo',
    llevamos: 'Lo que no se puede aprovechar: plástico, vidrio o basura mezclada que llegó con los orgánicos.',
    hace: 'Es el relleno sanitario de Cochabamba. Recibe la basura que no se recicla.',
    produce: 'Nada: por eso CICLO revisa con foto para que llegue lo menos posible.',
  },
]
