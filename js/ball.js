// Voetbal met vijf- en zeshoeken, als SVG. "id" moet uniek zijn per pagina (clipPath/gradient).
const SEAMS = "M50.0 37.5 L50.0 20.6 M61.4 14.0 L80.7 28.0 M57.1 3.2 L58.9 -9.3 M42.9 3.2 L41.1 -9.3 M61.9 46.1 L78.0 40.9 M87.8 49.7 L80.4 72.4 M96.7 42.3 L109.2 40.2 M92.3 28.8 L103.7 23.2 M57.3 60.1 L67.3 73.8 M61.9 85.9 L38.1 85.9 M71.8 92.0 L77.6 103.3 M83.2 83.7 L92.1 92.7 M42.7 60.1 L32.7 73.8 M19.6 72.4 L12.2 49.7 M16.8 83.7 L7.9 92.7 M28.2 92.0 L22.4 103.3 M38.1 46.1 L22.0 40.9 M19.3 28.0 L38.6 14.0 M7.7 28.8 L-3.7 23.2 M3.3 42.3 L-9.2 40.2";
const PANELS = "M50.0 37.5 L61.9 46.1 L57.3 60.1 L42.7 60.1 L38.1 46.1Z M50.0 20.6 L61.4 14.0 L57.1 3.2 L42.9 3.2 L38.6 14.0Z M78.0 40.9 L87.8 49.7 L96.7 42.3 L92.3 28.8 L80.7 28.0Z M67.3 73.8 L61.9 85.9 L71.8 92.0 L83.2 83.7 L80.4 72.4Z M32.7 73.8 L19.6 72.4 L16.8 83.7 L28.2 92.0 L38.1 85.9Z M22.0 40.9 L19.3 28.0 L7.7 28.8 L3.3 42.3 L12.2 49.7Z";

export function ballSvg(id, cls = "") {
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">
  <defs>
    <clipPath id="${id}-clip"><circle cx="50" cy="50" r="47"/></clipPath>
    <radialGradient id="${id}-shade" cx="35%" cy="30%" r="75%">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.7" stop-color="#000" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.35"/>
    </radialGradient>
  </defs>
  <g clip-path="url(#${id}-clip)"><g class="ball-spin">
    <circle cx="50" cy="50" r="47" fill="#fff"/>
    <path d="${SEAMS}" fill="none" stroke="#9a9a9a" stroke-width="1.4" stroke-linecap="round"/>
    <path d="${PANELS}" fill="#1d1d1d" stroke="#1d1d1d" stroke-width="1.5" stroke-linejoin="round"/>
  </g></g>
  <circle cx="50" cy="50" r="47" fill="url(#${id}-shade)"/>
  <circle cx="50" cy="50" r="47" fill="none" stroke="#1d1d1d" stroke-width="2"/>
</svg>`;
}
