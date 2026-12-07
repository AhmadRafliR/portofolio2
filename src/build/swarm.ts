import { revealLayer, type Layer } from './layers'

/** Crew cursor colours: the HUD tokens plus a few pastels. */
export const COLORS = ['#00d9ff', '#4fe3d6', '#ffb54a', '#ff7a45', '#8f7cff', '#ff9ecb', '#b8f28a']

export interface Agent {
  x: number
  y: number
  vx: number
  vy: number
  color: string
  layer: Layer | null
  mode: 'idle' | 'fly' | 'act'
  /** seconds spent in the current mode */
  t: number
  /** seconds this action takes */
  dur: number
  seed: number
}

export function spawnAgent(i: number, w: number, h: number): Agent {
  // two flocks, entering from the left and the right edge
  const left = i % 2 === 0
  return {
    x: left ? -40 - Math.random() * 160 : w + 40 + Math.random() * 160,
    y: h * (0.25 + Math.random() * 0.5),
    vx: 0,
    vy: 0,
    color: COLORS[i % COLORS.length],
    layer: null,
    mode: 'idle',
    t: 0,
    dur: 0,
    seed: Math.random() * 100,
  }
}

function steer(a: Agent, tx: number, ty: number, stiffness: number, dt: number) {
  const damping = 2 * Math.sqrt(stiffness) * 0.9
  a.vx += ((tx - a.x) * stiffness - a.vx * damping) * dt
  a.vy += ((ty - a.y) * stiffness - a.vy * damping) * dt
  a.x += a.vx * dt
  a.y += a.vy * dt
}

/** Where on the layer the cursor works: text is typed left to right, boxes are dragged from the corner. */
function workPoint(a: Agent, r: DOMRect): [number, number] {
  const p = a.mode === 'act' ? Math.min(1, a.t / a.dur) : 0
  switch (a.layer!.kind) {
    case 'text':
      return [r.left + r.width * p, r.top + r.height * 0.55]
    case 'box':
      return [r.left + r.width * p, r.top + r.height * p]
    default:
      return [r.left + r.width * 0.6, r.top + r.height * 0.6]
  }
}

/** One agent step. `next` hands out the next layer to build, or null when nothing is reachable. */
export function tickAgent(a: Agent, i: number, count: number, time: number, dt: number, next: () => Layer | null) {
  a.t += dt
  if (a.mode === 'idle') {
    a.layer = next()
    if (a.layer) {
      a.mode = 'fly'
      a.t = 0
    } else {
      // drift together while waiting
      const side = i % 2 === 0 ? 0.33 : 0.67
      const tx = innerWidth * side + Math.sin(time * 1.3 + a.seed) * 110
      const ty = innerHeight * 0.5 + Math.cos(time * 1.7 + a.seed * 2) * 90 + ((i / count) * 80 - 40)
      steer(a, tx, ty, 9, dt)
      return
    }
  }
  const l = a.layer!
  const [tx, ty] = workPoint(a, l.el.getBoundingClientRect())
  if (a.mode === 'fly') {
    steer(a, tx, ty, 90, dt)
    if (Math.hypot(tx - a.x, ty - a.y) < 14 || a.t > 0.7) {
      a.mode = 'act'
      a.t = 0
      a.dur = l.kind === 'text' ? Math.min(0.8, 0.2 + (l.el.textContent?.length ?? 0) * 0.006) : l.kind === 'media' ? 0.6 : 0.35
      if (!l.done) revealLayer(l, a.dur * 1000)
    }
  } else {
    steer(a, tx, ty, 400, dt)
    if (a.t >= a.dur) {
      a.mode = 'idle'
      a.layer = null
    }
  }
}

/** Finale: every cursor takes a place on a turning ring. */
export function ringAgent(a: Agent, i: number, count: number, cx: number, cy: number, time: number, dt: number) {
  const r = Math.min(innerWidth, innerHeight) * 0.24
  const angle = (i / count) * Math.PI * 2 + time * 1.6
  steer(a, cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, 70, dt)
}
