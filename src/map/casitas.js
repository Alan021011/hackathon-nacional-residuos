import L from 'leaflet'

function xml(texto) {
  return String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function plantaSvg() {
  return `<svg class="dibujo" viewBox="0 0 88 64" aria-hidden="true">
    <ellipse cx="44" cy="60" rx="28" ry="3.2" fill="rgba(0,0,0,.28)"/>
    <path d="M6 38 L30 24 H78 V58 H6 Z" fill="#f7f1e6" stroke="#1c1612" stroke-width="1.6"/>
    <path d="M6 38 L30 24 H78 L54 38 Z" fill="#1f8f4d" stroke="#1c1612" stroke-width="1.6"/>
    <rect x="14" y="16" width="20" height="42" fill="#fffaf3" stroke="#1c1612" stroke-width="1.6"/>
    <path d="M12 18 L24 6 L36 18 Z" fill="#0d6b38" stroke="#1c1612" stroke-width="1.6"/>
    <rect class="luz" x="18" y="24" width="5" height="6" fill="#ffe56a" stroke="#1c1612" stroke-width="1"/>
    <rect class="luz" x="25" y="24" width="5" height="6" fill="#b9e6ff" stroke="#1c1612" stroke-width="1"/>
    <rect x="18" y="36" width="5" height="6" fill="#b9e6ff" stroke="#1c1612" stroke-width="1"/>
    <rect x="25" y="36" width="5" height="6" fill="#ffe56a" stroke="#1c1612" stroke-width="1"/>
    <rect x="20" y="46" width="8" height="12" fill="#6b3f22" stroke="#1c1612" stroke-width="1"/>
    <rect x="62" y="10" width="6" height="16" fill="#5c5348" stroke="#1c1612" stroke-width="1.2"/>
    <g class="humo">
      <circle cx="65" cy="8" r="2.2" fill="#efe8dc"/>
      <circle cx="69" cy="4" r="1.5" fill="#efe8dc"/>
    </g>
    <rect x="40" y="44" width="14" height="14" rx="1" fill="#16382a" stroke="#1c1612" stroke-width="1"/>
    <rect x="58" y="42" width="12" height="8" fill="#d8f3e2" stroke="#1c1612" stroke-width="1"/>
  </svg>`
}

function tiendaSvg(letrero) {
  return `<svg class="dibujo" viewBox="0 0 64 58" aria-hidden="true">
    <ellipse cx="32" cy="54" rx="18" ry="2.6" fill="rgba(0,0,0,.28)"/>
    <rect x="10" y="28" width="44" height="24" fill="#fffaf3" stroke="#1c1612" stroke-width="1.6"/>
    <path d="M8 28 H56 L52 20 H12 Z" fill="#f3eadc" stroke="#1c1612" stroke-width="1.4"/>
    <path class="toldo" d="M10 28 H54 L51 37 H13 Z" fill="#22a85a" stroke="#1c1612" stroke-width="1.3"/>
    <path class="toldo" d="M18 28 L19.2 37 H13 L10 28 Z" fill="#0d6b38"/>
    <path class="toldo" d="M28 28 L28.6 37 H22.4 L22 28 Z" fill="#0d6b38"/>
    <path class="toldo" d="M38 28 L38.2 37 H32 L32 28 Z" fill="#0d6b38"/>
    <path class="toldo" d="M48 28 L47.6 37 H41.4 L42 28 Z" fill="#0d6b38"/>
    <rect x="16" y="39" width="12" height="9" fill="#c5ecff" stroke="#1c1612" stroke-width="1"/>
    <path d="M22 39 V48 M16 43.5 H28" stroke="#1c1612" stroke-width=".7"/>
    <rect x="38" y="38" width="10" height="14" fill="#6b3f22" stroke="#1c1612" stroke-width="1"/>
    <circle cx="46" cy="45" r=".8" fill="#ffe56a"/>
    <g class="letrero">
      <path d="M32 8 V14" stroke="#1c1612" stroke-width="1.2"/>
      <rect x="14" y="14" width="36" height="12" rx="2" fill="#fff" stroke="#1c1612" stroke-width="1.3"/>
      <text x="32" y="22.5" text-anchor="middle" font-size="6.2" font-family="Outfit, sans-serif" font-weight="700" fill="#07321f">${xml(letrero)}</text>
    </g>
  </svg>`
}

function cajaSvg() {
  return `<svg class="dibujo" viewBox="0 0 40 44" aria-hidden="true">
    <ellipse cx="20" cy="40" rx="12" ry="2.2" fill="rgba(0,0,0,.28)"/>
    <path class="tapa" d="M7 16 H33 L30 12 H10 Z" fill="#b6f25a" stroke="#1c1612" stroke-width="1.4"/>
    <rect x="8" y="16" width="24" height="20" rx="2" fill="#1f8f4d" stroke="#1c1612" stroke-width="1.5"/>
    <path d="M20 20 L24 26 H21.5 V32 H18.5 V26 H16 Z" fill="#f4ffe4"/>
  </svg>`
}

const MEDIDA = {
  planta: { size: [88, 78], anchor: [44, 62] },
  tienda: { size: [64, 74], anchor: [32, 56] },
  caja: { size: [40, 44], anchor: [20, 40] },
}

export function iconoCasa({ escala, rotulo, precio, activo }) {
  const letrero = precio
    ? `${precio.etiqueta} ${precio.precio.toFixed(2).replace('.', ',')}`
    : 'RECICLA'
  const cuerpo = escala === 'planta' ? plantaSvg() : escala === 'caja' ? cajaSvg() : tiendaSvg(letrero)
  const { size, anchor } = MEDIDA[escala]
  return L.divIcon({
    className: 'casa-icon',
    iconSize: size,
    iconAnchor: anchor,
    html: `<div class="casa ${escala}${activo ? ' activa' : ''}">${cuerpo}<b>${xml(rotulo)}</b></div>`,
  })
}

// El mismo dibujo, para mapas que no usan Leaflet.
export function dibujoCasa(escala, letrero = 'RECICLA') {
  return escala === 'planta' ? plantaSvg() : escala === 'caja' ? cajaSvg() : tiendaSvg(letrero)
}

export function altoCasa(escala) {
  return MEDIDA[escala]?.anchor[1] ?? 34
}
