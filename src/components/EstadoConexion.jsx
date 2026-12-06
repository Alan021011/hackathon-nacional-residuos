import { t } from '../i18n/idioma.js'

const TEXTOS = {
  conectando: 'Conectando…',
  'en-linea': 'En línea',
  'sin-conexion': 'Sin conexión',
  'solo-local': 'Solo este dispositivo',
}

const AYUDA = {
  conectando: 'Buscando el servidor.',
  'en-linea': 'Los cambios llegan en vivo a los demás celulares.',
  'sin-conexion': 'Puedes seguir usando la app: los cambios se envían solos al volver la señal.',
  'solo-local': 'No hay servidor: los datos se guardan solo en este navegador.',
}

export default function EstadoConexion({ conexion, pendientes }) {
  return (
    <span className={`conexion conexion-${conexion}`} title={t(AYUDA[conexion])} role="status">
      <i aria-hidden="true" />
      {t(TEXTOS[conexion])}
      {pendientes > 0 && ` · ${t('{n} por enviar', { n: pendientes })}`}
    </span>
  )
}
