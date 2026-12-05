// Camión basurero en perspectiva, mirando a la derecha.
export function camionSvg(color) {
  return `<svg class="camion-3d" viewBox="0 0 84 58" aria-hidden="true">
    <ellipse cx="42" cy="51" rx="37" ry="6" fill="rgba(10,30,20,.28)"/>
    <path d="M5 17 L17 7 H55 L45 17 Z" fill="${color}"/><path d="M5 17 L17 7 H55 L45 17 Z" fill="rgba(255,255,255,.28)"/>
    <path d="M45 17 L55 7 V34 L45 44 Z" fill="${color}"/><path d="M45 17 L55 7 V34 L45 44 Z" fill="rgba(0,0,0,.34)"/>
    <path d="M5 17 H45 V44 H9 L5 39 Z" fill="${color}"/>
    <path d="M12 18 V43 M38 18 V43" stroke="rgba(0,0,0,.22)" stroke-width="1.4"/>
    <path d="M5 38 H45 V44 H9 Z" fill="rgba(0,0,0,.22)"/>
    <circle cx="25" cy="28" r="8" fill="#fff"/>
    <path d="M22 27 l3-4.6 l3 4.6 M29 28 l-1.6 5 h-4 M21.6 32 l-1.4-4" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M48 24 L57 16 H74 L65 24 Z" fill="${color}"/><path d="M48 24 L57 16 H74 L65 24 Z" fill="rgba(255,255,255,.45)"/>
    <path d="M65 24 L74 16 L79 27 V37 L70 45 V34 Z" fill="${color}"/><path d="M65 24 L74 16 L79 27 V37 L70 45 V34 Z" fill="rgba(0,0,0,.26)"/>
    <path d="M48 24 H65 L70 34 V45 H48 Z" fill="${color}"/>
    <path d="M51 27 H63.5 L67 34 H51 Z" fill="#bfe3f5" stroke="#1d3442" stroke-width="1"/>
    <path d="M68 26 L73 21 L76.5 28.5 L70.5 33 Z" fill="#7fb4d1" stroke="#1d3442" stroke-width=".8"/>
    <rect x="66" y="39" width="4" height="3" rx="1" fill="#ffe56a"/>
    <path d="M7 44 H72 V47 H9 Z" fill="#2a302d"/>
    <g fill="#171b19"><ellipse cx="17" cy="47" rx="6" ry="6.4"/><ellipse cx="33" cy="47" rx="6" ry="6.4"/><ellipse cx="60" cy="47" rx="6" ry="6.4"/></g>
    <g fill="#cfd6d2"><circle cx="17" cy="47" r="2.4"/><circle cx="33" cy="47" r="2.4"/><circle cx="60" cy="47" r="2.4"/></g>
    <rect class="baliza" x="60" y="13.5" width="7" height="4" rx="2" fill="#ffb020"/>
  </svg>`
}
