// If a part of the page fails (for example, its code did not download because the network dropped),
// show a button to reload instead of leaving the screen blank.
import { Component } from 'react'
import { t } from '../i18n/idioma.js'

export default class SiFalla extends Component {
  state = { fallo: false }

  static getDerivedStateFromError() {
    return { fallo: true }
  }

  render() {
    if (!this.state.fallo) return this.props.children
    return (
      <div className="si-falla" role="alert">
        <p>{t('No se pudo cargar esta parte. Puede ser la conexión.')}</p>
        <button type="button" onClick={() => window.location.reload()}>{t('Recargar')}</button>
      </div>
    )
  }
}
