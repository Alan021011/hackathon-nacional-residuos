// Reportes que los vecinos envían desde CICLO MAPS, para que quien opera el servicio los vea y los atienda.
import Icono from '../components/Icono.jsx'
import { locale, t, useIdioma } from '../i18n/idioma.js'
import { TIPO_REPORTE, useReportes } from './useReportes.js'

const fecha = (iso) => new Date(iso).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function ReportesVecinos({ ir }) {
  useIdioma()
  const reportes = useReportes()
  if (reportes === null) return <p className="g-cargando">{t('Cargando…')}</p>

  const cuenta = (tipo) => reportes.filter((r) => r.tipo === tipo).length

  return (
    <div className="reportes-vecinos">
      <ul className="g-indicadores">
        <li className="azul"><span><Icono nombre="reclamo" tam={24} /></span><div><small>{t('Reportes (30 días)')}</small><strong>{reportes.length}</strong><em>{t('sin datos personales')}</em></div></li>
        {Object.entries(TIPO_REPORTE).map(([tipo, nombre], i) => (
          <li key={tipo} className={['rojo', 'naranja', 'morado'][i]}>
            <span><Icono nombre={['bote', 'alerta', 'camion'][i]} tam={24} /></span>
            <div><small>{t(nombre)}</small><strong>{cuenta(tipo)}</strong><em>{t('sin verificar')}</em></div>
          </li>
        ))}
      </ul>

      <section className="g-caja">
        <h2>{t('Reportes recibidos')}<button type="button" onClick={() => ir('inicio')}>{t('Abrir CICLO MAPS')}</button></h2>
        {reportes.length === 0 ? (
          <p className="r-vacio">{t('Todavía no hay reportes. Los vecinos los envían desde CICLO MAPS, en la sección de su zona.')}</p>
        ) : (
          <table className="g-tabla">
            <thead>
              <tr><th>{t('Tipo')}</th><th>{t('Cuándo')}</th><th>{t('Detalle')}</th><th>{t('Ubicación')}</th><th>{t('Estado')}</th></tr>
            </thead>
            <tbody>
              {reportes.map((r) => (
                <tr key={r.id}>
                  <td><strong>{t(TIPO_REPORTE[r.tipo] ?? r.tipo)}</strong></td>
                  <td>{fecha(r.creado)}</td>
                  <td>{r.nota || '—'}</td>
                  <td>
                    <a href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=18/${r.lat}/${r.lng}`} target="_blank" rel="noreferrer">
                      {r.lat.toFixed(4)}, {r.lng.toFixed(4)}
                    </a>
                  </td>
                  <td><em className="g-etiqueta">{t('Sin verificar')}</em></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="g-nota">{t('Se guarda solo el tipo, la ubicación redondeada (unos 10 m) y una nota opcional. Se muestran los últimos 30 días.')}</p>
      </section>
    </div>
  )
}
