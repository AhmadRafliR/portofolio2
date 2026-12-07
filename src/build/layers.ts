/** What an agent does to a layer: type it, scan it in, click it into place, or drag the box out. */
export type LayerKind = 'text' | 'media' | 'control' | 'box'

export interface Layer {
  el: HTMLElement
  kind: LayerKind
  /** document Y at scan time (viewport Y for fixed chrome) — drives build order and the auto-scroll */
  y: number
  x: number
  fixed: boolean
  /** an agent is already on it */
  taken: boolean
  done: boolean
}

// Marked with data attributes, never classes: React rewrites className on re-render and would drop them.
const SELECTORS: [LayerKind, string][] = [
  ['box', '.panel, .t-body, .telemetry, .dock'],
  ['media', '.page canvas, .page img'],
  ['control', '.btn, .filters button, .socials a, .pager button, .back-btn, .dock button'],
  ['text', 'h1, h2, h3, p, li, dt, dd, .section-nav a, .callsign, .readouts span, .panel-head span, .row-text > span, .card-head > span, .t-year, .dock > span'],
]

/** Every visible HUD element, in reading order. */
export function scanLayers(root: HTMLElement): Layer[] {
  const layers: Layer[] = []
  const seen = new Set<Element>()
  for (const [kind, selector] of SELECTORS) {
    root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      if (seen.has(el)) return
      // closed drawers and the surface HUD live in .page too: only the page content and its two bars are built
      if (!el.closest('main, .telemetry, .dock') || el.checkVisibility?.({ visibilityProperty: true }) === false) return
      // a wrapper (li around a card, p around a button) is covered by its children
      if (kind === 'text' && el.querySelector('h1, h2, h3, p, li, button, a.btn, canvas, .t-body')) return
      const r = el.getBoundingClientRect()
      if (r.width < 8 || r.height < 8) return
      const fixed = el.closest('.telemetry, .dock') != null
      seen.add(el)
      layers.push({ el, kind, x: r.left, y: fixed ? r.top : r.top + scrollY, fixed, taken: false, done: false })
    })
  }
  layers.sort((a, b) => a.y - b.y || a.x - b.x)
  for (const l of layers) l.el.dataset.bl = l.kind
  return layers
}

/** Reveal a layer; `ms` is how long its CSS transition runs. */
export function revealLayer(l: Layer, ms: number) {
  l.el.style.setProperty('--bl-dur', `${Math.round(ms)}ms`)
  l.el.dataset.blDone = ''
  l.done = true
}

/** Hand the page back untouched. */
export function clearLayers(layers: Layer[]) {
  for (const { el } of layers) {
    delete el.dataset.bl
    delete el.dataset.blDone
    el.style.removeProperty('--bl-dur')
  }
}
